const userService = require('../user.service');
const { MESSAGES } = require('../user.constants');
const { sendSuccess, sendError } = require('../../../utils/response');
const auditLogService =
  require('../../auditLog/auditLog.service');

const adminUserController = {
  getAllUsers: async (req, res) => {
    try {
      const result = await userService.getAllUsers(req.query);

      return sendSuccess(
        res,
        200,
        MESSAGES.USER_LIST_SUCCESS,
        result
      );
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  },

  getUserDetail: async (req, res) => {
    try {
      const result = await userService.getUserDetail(
        req.params.userId
      );

      return sendSuccess(
        res,
        200,
        MESSAGES.USER_DETAIL_SUCCESS,
        result
      );
    } catch (err) {
      return sendError(res, 400, err.message);
    }
  },

  updateUserStatus: async (req, res) => {
    try {
      const result = await userService.updateUserStatus(
        req.user.userId,
        req.params.userId,
        req.body.isActive
      );

      return sendSuccess(
        res,
        200,
        MESSAGES.USER_STATUS_UPDATE_SUCCESS,
        result
      );
    } catch (err) {
      return sendError(res, 400, err.message);
    }
  },

    updateUserRole: async (req, res) => {
      try {
        if (req.user.userId === req.params.userId) {
          return sendError(
            res,
            400,
            'Bạn không thể thay đổi role của chính mình.'
          );
        }

        const result =
          await userService.updateUserRole(
            req.params.userId,
            req.body.role
          );

        await auditLogService.createAuditLog({
          userId: req.user.userId,
          action: 'UPDATE_USER_ROLE',
          entityName: 'User',
          entityId: req.params.userId,
          oldValues: { role: result.oldRole },
          newValues: { role: result.role }
        });

        return sendSuccess(
          res,
          200,
          'Cập nhật role người dùng thành công!',
          result
        );
      } catch (err) {
        return sendError(res, 400, err.message);
      }
    }
};

module.exports = adminUserController;