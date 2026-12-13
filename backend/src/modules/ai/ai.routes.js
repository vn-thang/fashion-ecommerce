const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');

const aiController = require('./ai.controller');
const aiValidation = require('./ai.validation');
const authMiddleware = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/role.middleware');
const { authorizePermission } = authorize;
const redisClient = require('../../config/redis');

const router = express.Router();

const requireCustomer = (req, res, next) => {
  if (String(req.user?.role).toLowerCase() !== 'customer') {
    return res.status(403).json({
      success: false,
      message: 'Tính năng AI chat chỉ dành cho khách hàng.'
    });
  }

  next();
};

const sendMessageRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: req => req.user.userId,
  store: new RedisStore({
    prefix: 'rate-limit:ai-chat:',
    sendCommand: (...args) => redisClient.sendCommand(args)
  }),
  message: {
    success: false,
    message: 'Bạn gửi tin quá nhanh. Vui lòng thử lại sau một phút.'
  }
});

router.get(
  '/admin/metrics',
  authMiddleware,
  authorize('Admin', 'Staff'),
  authorizePermission('dashboard.read'),
  aiController.getOperationsMetrics
);

router.get(
  '/admin/conversations',
  authMiddleware,
  authorize('Admin'),
  aiValidation.validateAdminConversationList,
  aiController.getAdminConversations
);

router.get(
  '/admin/conversations/:id',
  authMiddleware,
  authorize('Admin'),
  aiValidation.validateConversationId,
  aiController.getAdminConversationDetails
);

router.use(authMiddleware, requireCustomer);

router.get(
  '/privacy/export',
  aiController.exportPrivacyData
);

router.delete(
  '/privacy/data',
  aiController.deletePrivacyData
);

router.get('/conversations/me', aiController.getOrCreateConversation);
router.post(
  '/conversations',
  sendMessageRateLimiter,
  aiController.createConversation
);

router.get(
  '/conversations/:id/messages',
  aiValidation.validateConversationId,
  aiController.getMessages
);

router.post(
  '/conversations/:id/messages',
  aiValidation.validateConversationId,
  aiValidation.validateMessage,
  sendMessageRateLimiter,
  aiController.sendMessage
);

router.post(
  '/conversations/:id/messages/:messageId/feedback',
  aiValidation.validateConversationId,
  aiValidation.validateMessageId,
  aiValidation.validateFeedback,
  sendMessageRateLimiter,
  aiController.submitFeedback
);

router.post(
  '/conversations/:id/handoff',
  aiValidation.validateConversationId,
  sendMessageRateLimiter,
  aiController.requestHumanHandoff
);

module.exports = router;
