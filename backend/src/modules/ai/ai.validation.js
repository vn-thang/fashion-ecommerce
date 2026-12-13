const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const aiValidation = {
  validateConversationId: (req, res, next) => {
    if (!UUID_REGEX.test(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Mã cuộc trò chuyện không hợp lệ.'
      });
    }

    next();
  },

  validateAdminConversationList: (req, res, next) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const search =
      typeof req.query.search === 'string'
        ? req.query.search.trim()
        : '';

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      search.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: 'Bộ lọc hội thoại AI không hợp lệ.'
      });
    }

    req.adminConversationFilters = { page, limit, search };
    next();
  },

  validateMessage: (req, res, next) => {
    const { content } = req.body || {};

    if (typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Tin nhắn không được để trống.'
      });
    }

    if (content.trim().length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Tin nhắn không được vượt quá 2000 ký tự.'
      });
    }

    next();
  },

  validateMessageId: (req, res, next) => {
    if (!UUID_REGEX.test(req.params.messageId)) {
      return res.status(400).json({
        success: false,
        message: 'Mã tin nhắn không hợp lệ.'
      });
    }

    next();
  },

  validateFeedback: (req, res, next) => {
    const { rating, comment } = req.body || {};

    if (!['UP', 'DOWN'].includes(rating)) {
      return res.status(400).json({
        success: false,
        message: 'Đánh giá phải là UP hoặc DOWN.'
      });
    }

    if (
      comment !== undefined &&
      comment !== null &&
      typeof comment !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Góp ý phải là văn bản.'
      });
    }

    if (typeof comment === 'string' && comment.trim().length > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Góp ý không được vượt quá 1000 ký tự.'
      });
    }

    next();
  }
};

module.exports = aiValidation;
