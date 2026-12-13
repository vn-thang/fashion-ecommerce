const aiService = require('./ai.service');
const { sendSuccess, sendError } = require('../../utils/response');

const sendServiceError = (res, error) =>
  sendError(
    res,
    error.statusCode || 500,
    error.statusCode
      ? error.message
      : 'Đã xảy ra lỗi khi xử lý cuộc trò chuyện AI.'
  );

const aiController = {
  getOperationsMetrics: async (req, res) => {
    try {
      const to = req.query.to
        ? new Date(req.query.to)
        : new Date();
      const from = req.query.from
        ? new Date(req.query.from)
        : new Date(to.getTime() - 24 * 60 * 60 * 1000);

      const data = await aiService.getOperationsMetrics({
        from,
        to
      });

      return sendSuccess(
        res,
        200,
        'Lấy thống kê vận hành AI thành công.',
        data
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  getAdminConversations: async (req, res) => {
    try {
      const data = await aiService.getAdminConversations(
        req.adminConversationFilters
      );
      return sendSuccess(
        res,
        200,
        'Lấy danh sách hội thoại AI thành công.',
        data
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  getAdminConversationDetails: async (req, res) => {
    try {
      const data = await aiService.getAdminConversationDetails(
        req.params.id
      );
      return sendSuccess(
        res,
        200,
        'Lấy nội dung hội thoại AI thành công.',
        data
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  exportPrivacyData: async (req, res) => {
    try {
      const data = await aiService.exportPrivacyData(
        req.user.userId
      );
      return sendSuccess(
        res,
        200,
        'Xuất dữ liệu AI của bạn thành công.',
        data
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  deletePrivacyData: async (req, res) => {
    try {
      const result = await aiService.deletePrivacyData(
        req.user.userId
      );
      return sendSuccess(
        res,
        200,
        'Đã xóa dữ liệu hội thoại và đánh giá AI.',
        { deletedConversations: result.count }
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  getOrCreateConversation: async (req, res) => {
    try {
      const conversation =
        await aiService.getOrCreateConversation(req.user.userId);

      return sendSuccess(
        res,
        200,
        'Lấy cuộc trò chuyện AI thành công.',
        conversation
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  createConversation: async (req, res) => {
    try {
      const conversation =
        await aiService.createConversation(req.user.userId);

      return sendSuccess(
        res,
        201,
        'Tạo cuộc trò chuyện AI thành công.',
        conversation
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  getMessages: async (req, res) => {
    try {
      const messages = await aiService.getMessages({
        userId: req.user.userId,
        conversationId: req.params.id
      });

      return sendSuccess(
        res,
        200,
        'Lấy lịch sử AI thành công.',
        messages
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  sendMessage: async (req, res) => {
    try {
      const result = await aiService.sendMessage({
        userId: req.user.userId,
        conversationId: req.params.id,
        content: req.body.content
      });

      return sendSuccess(
        res,
        200,
        'AI đã trả lời thành công.',
        result
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  submitFeedback: async (req, res) => {
    try {
      const feedback = await aiService.submitFeedback({
        userId: req.user.userId,
        conversationId: req.params.id,
        messageId: req.params.messageId,
        rating: req.body.rating,
        comment: req.body.comment
      });

      return sendSuccess(
        res,
        200,
        'Cảm ơn bạn đã đánh giá câu trả lời.',
        feedback
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  },

  requestHumanHandoff: async (req, res) => {
    try {
      const handoff = await aiService.requestHumanHandoff({
        userId: req.user.userId,
        conversationId: req.params.id
      });

      return sendSuccess(
        res,
        201,
        'Đã chuyển yêu cầu sang live chat.',
        handoff
      );
    } catch (error) {
      return sendServiceError(res, error);
    }
  }
};

module.exports = aiController;
