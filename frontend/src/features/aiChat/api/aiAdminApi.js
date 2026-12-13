import axiosInstance from '../../../shared/api/axios';

export const aiAdminApi = {
  getMetrics: params =>
    axiosInstance.get('/ai/admin/metrics', { params }),

  getConversations: params =>
    axiosInstance.get('/ai/admin/conversations', { params }),

  getConversation: conversationId =>
    axiosInstance.get(`/ai/admin/conversations/${conversationId}`)
};
