import axiosInstance from '../../../shared/api/axios';

export const aiChatApi = {
  getConversation: () =>
    axiosInstance.get('/ai/conversations/me'),

  createConversation: () =>
    axiosInstance.post('/ai/conversations'),

  getMessages: conversationId =>
    axiosInstance.get(
      `/ai/conversations/${conversationId}/messages`
    ),

  sendMessage: (conversationId, content) =>
    axiosInstance.post(
      `/ai/conversations/${conversationId}/messages`,
      { content },
      { timeout: 50000 }
    ),

  submitFeedback: (conversationId, messageId, feedback) =>
    axiosInstance.post(
      `/ai/conversations/${conversationId}/messages/${messageId}/feedback`,
      feedback
    ),

  requestHumanHandoff: conversationId =>
    axiosInstance.post(
      `/ai/conversations/${conversationId}/handoff`
    )
};
