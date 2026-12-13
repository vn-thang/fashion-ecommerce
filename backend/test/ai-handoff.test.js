const assert = require('node:assert/strict');
const test = require('node:test');

const {
  createHandoffService
} = require('../src/modules/ai/handoff.service');

test('AI handoff keeps the AI transcript separate and only notifies chat operators', async () => {
  const calls = {};
  const service = createHandoffService({
    conversations: {
      getOrCreateConversation: async userId => {
        calls.userId = userId;
        return { id: 'live-chat-1' };
      }
    },
    notifications: {
      notifyOperationalUsers: async notification => {
        calls.notification = notification;
        return { recipientCount: 1, successfulCount: 1, failedCount: 0 };
      }
    },
    sockets: {
      emitToChatOperators: (...event) => {
        calls.operatorSocketEvent = event;
      }
    }
  });

  const result = await service.requestHandoff({
    userId: 'authenticated-user-id'
  });

  assert.equal(result.conversationId, 'live-chat-1');
  assert.equal(result.notificationSent, true);
  assert.equal(calls.userId, 'authenticated-user-id');
  assert.equal(calls.notification.type, 'ADMIN_CHAT_HANDOFF');
  assert.deepEqual(calls.notification.data, {
    conversationId: 'live-chat-1'
  });
  assert.deepEqual(calls.operatorSocketEvent, [
    'chat:handoff',
    { conversationId: 'live-chat-1' }
  ]);
});

test('AI handoff reports when operator notifications are incomplete', async () => {
  const service = createHandoffService({
    conversations: {
      getOrCreateConversation: async () => ({ id: 'live-chat-1' })
    },
    notifications: {
      notifyOperationalUsers: async () => ({
        recipientCount: 2,
        successfulCount: 1,
        failedCount: 1
      })
    },
    sockets: {}
  });
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    const result = await service.requestHandoff({
      userId: 'authenticated-user-id'
    });

    assert.equal(result.notificationSent, false);
  } finally {
    console.error = originalConsoleError;
  }
});
