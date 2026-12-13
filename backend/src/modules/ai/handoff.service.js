const conversationService = require('../chat/conversation.service');
const notificationService = require('../notification/notification.service');
const { TYPE } = require('../notification/notification.constants');
const { SOCKET_EVENTS } = require('../chat/chat.constants');
const socketServer = require('../../sockets/socket.server');

const createHandoffService = ({
  conversations = conversationService,
  notifications = notificationService,
  sockets = socketServer
} = {}) => ({
  requestHandoff: async ({ userId }) => {
    const conversation =
      await conversations.getOrCreateConversation(userId);

    let notificationSent = true;
    try {
      const notificationResult =
        await notifications.notifyOperationalUsers({
          title: 'Khách cần nhân viên hỗ trợ',
          content: 'Có yêu cầu chuyển tiếp từ trợ lý AI trong live chat.',
          type: TYPE.ADMIN_CHAT_HANDOFF,
          data: {
            conversationId: conversation.id
          }
        });
      notificationSent = Boolean(
        notificationResult?.recipientCount > 0 &&
          notificationResult.failedCount === 0
      );
      if (!notificationSent) {
        console.error(
          '[AI] Live chat handoff notification was not delivered to all operators.',
          notificationResult
        );
      }
    } catch (error) {
      notificationSent = false;
      console.error(
        '[AI] Live chat handoff notification failed:',
        error.message
      );
    }

    try {
      sockets.emitToChatOperators?.(
        SOCKET_EVENTS.CHAT_HANDOFF,
        { conversationId: conversation.id }
      );
    } catch (error) {
      console.error(
        '[AI] Live chat handoff socket event failed:',
        error.message
      );
    }

    return {
      conversationId: conversation.id,
      notificationSent
    };
  }
});

module.exports = createHandoffService();
module.exports.createHandoffService = createHandoffService;
