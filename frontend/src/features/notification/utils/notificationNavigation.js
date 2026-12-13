const ADMIN_DESTINATIONS = {
  ADMIN_NEW_ORDER: '/admin/sales/orders',
  ADMIN_ORDER_CANCELLED: '/admin/sales/orders',
  ADMIN_PAYMENT_SUCCESS: '/admin/sales/payments',
  ADMIN_PAYMENT_CANCELLED: '/admin/sales/payments',
  ADMIN_PAYMENT_FAILED: '/admin/sales/payments',
  ADMIN_LOW_STOCK: '/admin/inventory',
  ADMIN_NEW_REVIEW: '/admin/reviews',
  ADMIN_RETURN_REQUESTED: '/admin/sales/returns',
  ADMIN_CHAT_HANDOFF: '/admin/chat'
};

const CUSTOMER_DESTINATIONS = {
  ORDER_CREATED: '/account/orders',
  ORDER_CONFIRMED: '/account/orders',
  ORDER_SHIPPING: '/account/orders',
  ORDER_SUCCESS: '/account/orders',
  ORDER_CANCELLED: '/account/orders',
  ORDER_PAYMENT_PENDING: '/account/orders',
  PAYMENT_SUCCESS: '/account/orders',
  PAYMENT_FAILED: '/account/orders',
  RETURN_APPROVED: '/account/returns',
  RETURN_REJECTED: '/account/returns',
  RETURN_COMPLETED: '/account/returns',
  ACCOUNT_LOCKED: '/account/profile',
  ACCOUNT_ACTIVATED: '/account/profile',
  PASSWORD_CHANGED: '/account/profile',
  FLASH_SALE: '/flashSales',
  COUPON: '/products'
};

export const getNotificationDestination = (notification, role) => {
  const destinations =
    ['ADMIN', 'STAFF'].includes(role?.toUpperCase())
      ? ADMIN_DESTINATIONS
      : CUSTOMER_DESTINATIONS;

  return destinations[notification?.type] || null;
};
