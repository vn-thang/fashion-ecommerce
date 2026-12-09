const paymentRepository = require('./payment.repository');

const paymentConfig = require('./payment.config');
const paymentUtils = require('./payment.utils');
const axios = require('axios');
const crypto = require('crypto'); 

const { ORDER_STATUS } = require('../../constants/orderStatus.constant');
const paginationHelper = require('../../utils/pagination');
const notificationService = require('../notification/notification.service');
const NOTIFICATION_CONSTANTS = require('../notification/notification.constants');

const {
  PAYMENT_MESSAGES,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  VNPAY_RESPONSE_CODE
} = require('./payment.constants');

const getPaymentResultMessage = status => {
  if (status === PAYMENT_STATUS.SUCCESS) {
    return PAYMENT_MESSAGES.PAYMENT_SUCCESS;
  }
  if (status === PAYMENT_STATUS.CANCELLED) {
    return PAYMENT_MESSAGES.PAYMENT_CANCELLED;
  }
  if (status === PAYMENT_STATUS.FAILED) {
    return PAYMENT_MESSAGES.PAYMENT_FAILED;
  }
  return 'Giao dịch thanh toán đang được xử lý.';
};

const formatPaymentResult = (order, paymentStatus) => ({
  success: paymentStatus === PAYMENT_STATUS.SUCCESS,
  orderId: order.id,
  orderNumber: order.orderNumber,
  receiverName: order.receiverName,
  phoneNumber: order.phoneNumber,
  address: `${order.addressLine}, ${order.ward}, ${order.province}`,
  subtotal: Number(order.subtotal),
  discountAmount: Number(order.discountAmount),
  shippingFee: Number(order.shippingFee),
  totalAmount: Number(order.totalAmount),
  amount: Number(order.payment.amount),
  paymentMethod: order.payment.paymentMethod,
  transactionNo: order.payment.transactionNo,
  paymentStatus,
  message: getPaymentResultMessage(paymentStatus)
});

const paymentService = {

  createPaymentUrl: async ({ orderId, userId, ipAddress }) => {
  const order = await paymentRepository.findOrderByIdAndUser(
    orderId,
    userId
  );

  if (!order)
    throw new Error(PAYMENT_MESSAGES.ORDER_NOT_FOUND);

  if (!order.payment)
    throw new Error(PAYMENT_MESSAGES.PAYMENT_NOT_FOUND);

  if (order.status !== ORDER_STATUS.PENDING)
    throw new Error(PAYMENT_MESSAGES.ORDER_INVALID_STATUS);

  if (order.payment.paymentMethod !== PAYMENT_METHOD.VNPAY)
    throw new Error(PAYMENT_MESSAGES.INVALID_PAYMENT_METHOD);

  if (order.payment.status === PAYMENT_STATUS.SUCCESS)
    throw new Error(PAYMENT_MESSAGES.ORDER_ALREADY_PAID);

  const txnRef = order.orderNumber;
  const clientIp = ipAddress === '::1' ? '127.0.0.1' : ipAddress;

  const params = {
    vnp_Version: paymentConfig.version,
    vnp_Command: paymentConfig.command,
    vnp_TmnCode: paymentConfig.tmnCode,
    vnp_Locale: paymentConfig.locale,
    vnp_CurrCode: paymentConfig.currency,
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: order.orderNumber,
    vnp_OrderType: paymentConfig.orderType,
    vnp_Amount: Math.round(Number(order.totalAmount) * 100),
    vnp_ReturnUrl: paymentConfig.returnUrl,
    vnp_IpAddr: clientIp,
    vnp_CreateDate: paymentUtils.createDate(),
    vnp_ExpireDate: paymentUtils.createExpireDate()
  };
const paymentUrl = paymentUtils.buildPaymentUrl(params);

return {
  paymentUrl,
  orderId: order.id,
  orderNumber: order.orderNumber,
  amount: Number(order.totalAmount),
  expiredAt: params.vnp_ExpireDate
};
},

handleReturn: async query => {
  if (!paymentUtils.verifySecureHash(query)) {
    throw new Error(PAYMENT_MESSAGES.INVALID_SIGNATURE);
  }

  const txnRef = query.vnp_TxnRef;
  const responseCode = query.vnp_ResponseCode;
  const transactionNo = query.vnp_TransactionNo || null;
  const order = await paymentRepository.findOrderByOrderNumber(txnRef);
  if (!order) {
    throw new Error(PAYMENT_MESSAGES.ORDER_NOT_FOUND);
  }
  if (!order.payment) {
    throw new Error(PAYMENT_MESSAGES.PAYMENT_NOT_FOUND);
  }

  if (order.payment.paymentMethod !== PAYMENT_METHOD.VNPAY) {
    throw new Error(PAYMENT_MESSAGES.INVALID_PAYMENT_METHOD);
  }

  const gatewayAmount = Number(query.vnp_Amount);
  const expectedAmount = Math.round(Number(order.payment.amount) * 100);

  if (
    !Number.isSafeInteger(gatewayAmount) ||
    gatewayAmount !== expectedAmount
  ) {
    throw new Error(PAYMENT_MESSAGES.INVALID_AMOUNT);
  }

  if (order.payment.status !== PAYMENT_STATUS.PENDING) {
    return formatPaymentResult(order, order.payment.status);
  }

  const paymentStatus =
    responseCode === VNPAY_RESPONSE_CODE.SUCCESS
      ? PAYMENT_STATUS.SUCCESS
      : responseCode === VNPAY_RESPONSE_CODE.USER_CANCEL
        ? PAYMENT_STATUS.CANCELLED
        : PAYMENT_STATUS.FAILED;

  const orderStatus =
    paymentStatus === PAYMENT_STATUS.SUCCESS
      ? ORDER_STATUS.PROCESSING
      : ORDER_STATUS.CANCELLED;
      
      console.log('[VNPAY] Before update:', {
  paymentId: order.payment.id,
  orderId: order.id,
  paymentStatus,
  transactionRef: txnRef,
  transactionNo,
  transactionDate: query.vnp_PayDate || null
});

  const updateResult = await paymentRepository.updatePaymentAndOrderTransaction({
    paymentId: order.payment.id,
    orderId: order.id,
    orderStatus,
    restoreResources: paymentStatus !== PAYMENT_STATUS.SUCCESS,
    paymentData: {
      status: paymentStatus,
      transactionRef: txnRef,
      transactionNo,
      // transactionDate: query.vnp_CreateDate || null,
      transactionDate: query.vnp_PayDate || null,
      gatewayResponseCode: responseCode,
      paidAt:
        paymentStatus === PAYMENT_STATUS.SUCCESS
          ? new Date()
          : null
    }
  });

  if (!updateResult.processed) {
    if (!updateResult.order?.payment) {
      throw new Error(PAYMENT_MESSAGES.PAYMENT_NOT_FOUND);
    }
    return formatPaymentResult(
      updateResult.order,
      updateResult.order.payment.status
    );
  }

  try {
    if (paymentStatus === PAYMENT_STATUS.SUCCESS) {
      await notificationService.createNotification({
        userId: order.userId,
        title: 'Thanh toán thành công',
        content: `Thanh toán đơn hàng ${order.orderNumber} thành công.`,
        type: NOTIFICATION_CONSTANTS.TYPE.PAYMENT_SUCCESS,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber
        }
      });

      await notificationService.notifyOperationalUsers({
        title:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_SUCCESS_TITLE,
        content:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_SUCCESS_CONTENT(
              order.orderNumber
            ),
        type:
          NOTIFICATION_CONSTANTS.TYPE
            .ADMIN_PAYMENT_SUCCESS,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          paymentStatus
        }
      });
    } else if (
      paymentStatus === PAYMENT_STATUS.CANCELLED
    ) {
      await notificationService.createNotification({
        userId: order.userId,
        title: 'Thanh toán đã bị hủy',
        content:
          `Thanh toán đơn hàng ${order.orderNumber} đã bị hủy.`,
        type:
          NOTIFICATION_CONSTANTS.TYPE.PAYMENT_FAILED,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber
        }
      });

      await notificationService.notifyOperationalUsers({
        title:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_CANCELLED_TITLE,
        content:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_CANCELLED_CONTENT(
              order.orderNumber
            ),
        type:
          NOTIFICATION_CONSTANTS.TYPE
            .ADMIN_PAYMENT_CANCELLED,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          paymentStatus
        }
      });
    } else {
      await notificationService.createNotification({
        userId: order.userId,
        title: 'Thanh toán thất bại',
        content:
          `Thanh toán đơn hàng ${order.orderNumber} không thành công.`,
        type:
          NOTIFICATION_CONSTANTS.TYPE.PAYMENT_FAILED,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber
        }
      });

      await notificationService.notifyOperationalUsers({
        title:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_FAILED_TITLE,
        content:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_FAILED_CONTENT(
              order.orderNumber
            ),
        type:
          NOTIFICATION_CONSTANTS.TYPE
            .ADMIN_PAYMENT_FAILED,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          paymentStatus
        }
      });
    }
  } catch (notificationError) {
    console.error(
      '[NOTIFICATION] Payment notification failed:',
      notificationError
    );
  }
  return formatPaymentResult(
    updateResult.order,
    updateResult.order.payment.status
  );
},

handleIpn: async query => {
  if (!paymentUtils.verifySecureHash(query)) {
    return {
      RspCode: '97',
      Message: 'Invalid Checksum'
    };
  }
  const txnRef = query.vnp_TxnRef;
  const responseCode = query.vnp_ResponseCode;
  const transactionNo = query.vnp_TransactionNo || null;
  const order =
    await paymentRepository.findOrderByOrderNumber(
      txnRef
    );

  if (!order) {
    return {
      RspCode: '01',
      Message: 'Order not Found'
    };
  }
  if (!order.payment) {
    return {
      RspCode: '01',
      Message: 'Payment not Found'
    };
  }
  if (order.payment.paymentMethod !== PAYMENT_METHOD.VNPAY) {
    return {
      RspCode: '01',
      Message: 'Invalid payment method'
    };
  }
  const gatewayAmount = Number(query.vnp_Amount);
  const expectedAmount = Math.round(Number(order.payment.amount) * 100);

  if (
    !Number.isSafeInteger(gatewayAmount) ||
    gatewayAmount !== expectedAmount
  ) {
    return {
      RspCode: '04',
      Message: 'Invalid Amount'
    };
  }
  if (order.payment.status !== PAYMENT_STATUS.PENDING) {
    return {
      RspCode: '00',
      Message: 'Confirm Success'
    };
  }
  const paymentStatus =
    responseCode === VNPAY_RESPONSE_CODE.SUCCESS
      ? PAYMENT_STATUS.SUCCESS
      : responseCode === VNPAY_RESPONSE_CODE.USER_CANCEL
        ? PAYMENT_STATUS.CANCELLED
        : PAYMENT_STATUS.FAILED;

  const orderStatus =
    paymentStatus === PAYMENT_STATUS.SUCCESS
      ? ORDER_STATUS.PROCESSING
      : ORDER_STATUS.CANCELLED;

  const updateResult = await paymentRepository.updatePaymentAndOrderTransaction({
    paymentId: order.payment.id,
    orderId: order.id,
    orderStatus,
    restoreResources: paymentStatus !== PAYMENT_STATUS.SUCCESS,
    paymentData: {
      status: paymentStatus,
      transactionRef: txnRef,
      transactionNo,
      // transactionDate: query.vnp_CreateDate || null,
      transactionDate: query.vnp_PayDate || null,
      gatewayResponseCode: responseCode,
      paidAt:  paymentStatus === PAYMENT_STATUS.SUCCESS
          ? new Date()
          : null
    }
  });

  if (!updateResult.processed) {
    if (!updateResult.order?.payment) {
      return {
        RspCode: '01',
        Message: 'Payment not Found'
      };
    }
    return {
      RspCode: '00',
      Message: 'Confirm Success'
    };
  }
  try {
    if (paymentStatus === PAYMENT_STATUS.SUCCESS) {
      await notificationService.createNotification({
        userId: order.userId,
        title: 'Thanh toán thành công',
        content:
          `Thanh toán đơn hàng ${order.orderNumber} thành công.`,
        type:
          NOTIFICATION_CONSTANTS.TYPE.PAYMENT_SUCCESS,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber
        }
      });

      await notificationService.notifyOperationalUsers({
        title:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_SUCCESS_TITLE,
        content:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_SUCCESS_CONTENT(
              order.orderNumber
            ),
        type:
          NOTIFICATION_CONSTANTS.TYPE
            .ADMIN_PAYMENT_SUCCESS,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          paymentStatus
        }
      });
    } else if (
      paymentStatus === PAYMENT_STATUS.CANCELLED
    ) {
      await notificationService.createNotification({
        userId: order.userId,
        title: 'Thanh toán đã bị hủy',
        content:
          `Thanh toán đơn hàng ${order.orderNumber} đã bị hủy.`,
        type:
          NOTIFICATION_CONSTANTS.TYPE.PAYMENT_FAILED,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber
        }
      });

      await notificationService.notifyOperationalUsers({
        title:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_CANCELLED_TITLE,
        content:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_CANCELLED_CONTENT(
              order.orderNumber
            ),
        type:
          NOTIFICATION_CONSTANTS.TYPE
            .ADMIN_PAYMENT_CANCELLED,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          paymentStatus
        }
      });
    } else {
      await notificationService.createNotification({
        userId: order.userId,
        title: 'Thanh toán thất bại',
        content:
          `Thanh toán đơn hàng ${order.orderNumber} không thành công.`,
        type:
          NOTIFICATION_CONSTANTS.TYPE.PAYMENT_FAILED,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber
        }
      });

      await notificationService.notifyOperationalUsers({
        title:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_FAILED_TITLE,
        content:
          NOTIFICATION_CONSTANTS.ADMIN
            .PAYMENT_FAILED_CONTENT(
              order.orderNumber
            ),
        type:
          NOTIFICATION_CONSTANTS.TYPE
            .ADMIN_PAYMENT_FAILED,
        data: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          paymentStatus
        }
      });
    }
  } catch (notificationError) {
    console.error(
      '[NOTIFICATION] Payment notification failed:',
      notificationError
    );
  }
  return {
    RspCode: '00',
    Message: 'Confirm Success'
  };
},

getPayments: async (query) => {
    const {
        page,
        limit,
        keyword,
        paymentMethod,
        status,
        orderStatus,
        fromDate,
        toDate
    } = query;

    const {
        page: currentPage,
        limit: pageSize,
        skip
    } = paginationHelper.getPagination(page, limit);

    const where = {};

    if (status) {
        where.status = status;
    }

    if (paymentMethod) {
        where.paymentMethod = paymentMethod;
    }

    if (fromDate || toDate) {
        where.createdAt = {};

        if (fromDate) {
            where.createdAt.gte = new Date(fromDate);
        }

        if (toDate) {
            where.createdAt.lte = new Date(toDate);
        }
    }

    if (orderStatus) {
        where.order = {
            ...(where.order || {}),
            status: orderStatus
        };
    }

    if (keyword) {
        where.OR = [
            {
                transactionRef: {
                    contains: keyword,
                    mode: 'insensitive'
                }
            },
            {
                transactionNo: {
                    contains: keyword,
                    mode: 'insensitive'
                }
            },
            {
                order: {
                    orderNumber: {
                        contains: keyword,
                        mode: 'insensitive'
                    }
                }
            },
            {
                order: {
                    receiverName: {
                        contains: keyword,
                        mode: 'insensitive'
                    }
                }
            },
            {
                order: {
                    phoneNumber: {
                        contains: keyword
                    }
                }
            },
            {
                order: {
                    user: {
                        email: {
                            contains: keyword,
                            mode: 'insensitive'
                        }
                    }
                }
            }
        ];
    }
    const { payments, totalItems } = await paymentRepository.findPayments({
        skip,
        limit: pageSize,
        where
    });
    return {
        items: payments,
        meta: paginationHelper.getPaginationMetadata(
            totalItems,
            currentPage,
            pageSize
        )
    };
},

getPaymentDetail: async (paymentId) => {
    const payment =
        await paymentRepository.findPaymentDetail(paymentId);

    if (!payment) {
        throw new Error(
            PAYMENT_MESSAGES.PAYMENT_NOT_FOUND
        );
    }

    return payment;
},

refundPayment: async ({
  orderId,
  amount,
  ipAddress,
  createdBy
}) => {
  const order = await paymentRepository.findOrderById(orderId);

  if (!order) {
    throw new Error(PAYMENT_MESSAGES.INVALID_ORDER);
  }

  if (!order.payment) {
    throw new Error(PAYMENT_MESSAGES.PAYMENT_NOT_FOUND);
  }

  const payment = order.payment;

  if (payment.paymentMethod !== PAYMENT_METHOD.VNPAY) {
    throw new Error(PAYMENT_MESSAGES.REFUND_INVALID_PAYMENT);
  }

if (payment.status !== PAYMENT_STATUS.SUCCESS) {
  throw new Error(PAYMENT_MESSAGES.REFUND_INVALID_PAYMENT);
}

  if (
    !payment.transactionRef ||
    !payment.transactionNo ||
    !payment.transactionDate
  ) {
    throw new Error(PAYMENT_MESSAGES.REFUND_INVALID_PAYMENT);
  }

  const refundAmount = Number(amount);

  if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
    throw new Error(PAYMENT_MESSAGES.REFUND_INVALID_PAYMENT);
  }

  const originalAmount = Number(payment.amount);
  const refundedAmount = Number(payment.refundedAmount || 0);
  const remainingAmount = originalAmount - refundedAmount;

  if (refundAmount > remainingAmount) {
    throw new Error(PAYMENT_MESSAGES.REFUND_INVALID_PAYMENT);
  }

  const transactionType =
    refundAmount === remainingAmount ? '02' : '03';

  const requestId =
    `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  const createDate = paymentUtils.createDate();

  const vnpAmount = Math.round(refundAmount * 100);

  const orderInfo =
    `Hoan tien don hang ${order.orderNumber}`;

  const refundParams = {
    vnp_RequestId: requestId,
    vnp_Version: paymentConfig.version,
    vnp_Command: 'refund',
    vnp_TmnCode: paymentConfig.tmnCode,
    vnp_TransactionType: transactionType,
    vnp_TxnRef: payment.transactionRef,
    vnp_Amount: vnpAmount,
    vnp_TransactionNo: payment.transactionNo,
    vnp_TransactionDate: payment.transactionDate,
    vnp_CreateBy: createdBy,
    vnp_CreateDate: createDate,
    vnp_IpAddr: ipAddress,
    vnp_OrderInfo: orderInfo
  };

  const secureHash =
    paymentUtils.createRefundSecureHash(refundParams);

  const requestBody = {
    ...refundParams,
    vnp_SecureHash: secureHash
  };

  let response;

  try {
    response = await axios.post(
      paymentConfig.apiUrl,
      requestBody,
      {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );
  } catch (error) {
  console.error(
    '[VNPAY REFUND] REQUEST ERROR:',
    {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status
    }
  );

    throw new Error(PAYMENT_MESSAGES.REFUND_FAILED);
  }

const result = response.data;

if (result?.vnp_ResponseCode !== '00') {
  console.error(
    '[VNPAY REFUND] Failed:',
    result
  );

  throw new Error(
    result?.vnp_Message ||
    PAYMENT_MESSAGES.REFUND_FAILED
  );
}

const newRefundedAmount =
  refundedAmount + refundAmount;

const newPaymentStatus =
  newRefundedAmount >= originalAmount
    ? PAYMENT_STATUS.REFUNDED
    : PAYMENT_STATUS.SUCCESS;

await paymentRepository.updateRefundAmount(
  payment.id,
  newRefundedAmount,
  newPaymentStatus
);

return {
  success: true,
  amount: refundAmount,
  refundedAmount: newRefundedAmount,
  remainingAmount: originalAmount - newRefundedAmount,
  transactionType,
  responseCode: result.vnp_ResponseCode,
  message: result.vnp_Message,
  transactionNo: result.vnp_TransactionNo || null,
  transactionStatus: result.vnp_TransactionStatus || null
};
},
};

module.exports = paymentService;
