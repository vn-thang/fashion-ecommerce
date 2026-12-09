const express = require('express');

const router = express.Router();

const chatAdminController = require('./chatAdmin.controller');

const chatValidation = require('../chat.validation');

const authMiddleware = require('../../../middlewares/auth.middleware');

const roleMiddleware = require('../../../middlewares/role.middleware');
const authorizePermission =
  roleMiddleware.authorizePermission;

const chatUploadRoutes = require('../chatUpload.routes');

router.use(authMiddleware);

router.get(
  '/',
  authorizePermission('chat.read'),
  chatAdminController.getAllConversations
);

router.get(
  '/:id',
  authorizePermission('chat.read'),
  chatValidation.validateConversationId,
  chatAdminController.getConversation
);

router.get(
  '/:id/messages',
  authorizePermission('chat.read'),
  chatValidation.validateConversationId,
  chatAdminController.getMessages
);

router.post(
  '/:id/messages',
  authorizePermission('chat.update'),
  chatValidation.validateConversationId,
  chatValidation.validateCreateMessage,
  chatAdminController.sendMessage
);

router.patch(
  '/:id/read',
  authorizePermission('chat.update'),
  chatValidation.validateConversationId,
  chatAdminController.markAsRead
);

router.patch(
  '/:id/close',
  authorizePermission('chat.delete'),
  chatValidation.validateConversationId,
  chatAdminController.close
);

router.use('/upload', chatUploadRoutes);

module.exports = router;