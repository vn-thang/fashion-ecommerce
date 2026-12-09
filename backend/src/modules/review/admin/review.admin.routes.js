const express = require('express');
const router = express.Router();

const reviewAdminController = require('./review.admin.controller');

const authenticate = require('../../../middlewares/auth.middleware');
const checkRole = require('../../../middlewares/role.middleware');
const authorizePermission =
  checkRole.authorizePermission;

router.use(authenticate);

router.get(
  '/',
  authorizePermission('reviews.read'),
  reviewAdminController.getAllReviews
);
router.post(
  '/:id/reply',
  authorizePermission('reviews.update'),
  reviewAdminController.replyReview
);
router.patch(
  '/:id/hide',
  authorizePermission('reviews.update'),
  reviewAdminController.hideReview
);
router.patch(
  '/:id/restore',
  authorizePermission('reviews.update'),
  reviewAdminController.restoreReview
);

module.exports = router;