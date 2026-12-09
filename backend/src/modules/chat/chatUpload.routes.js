const express = require('express');
const chatUploadController = require('./chatUpload.controller');
const uploadMiddleware = require('../../middlewares/upload.middleware');
const { uploadChatAttachment } = require('../../config/cloudinary');
const authMiddleware = require('../../middlewares/auth.middleware');
const roleMiddleware = require('../../middlewares/role.middleware');
const authorizePermission =
  roleMiddleware.authorizePermission;

const router = express.Router();

router.post(
  '/',
  authMiddleware,
  authorizePermission('chat.update'),
  uploadMiddleware.single(
    uploadChatAttachment,
    'file'
  ),
  chatUploadController.upload
);

module.exports = router;