import { apiClient } from './apiClient';
import type { Conversation, Message } from '../types/api';

export const messagingService = {
  async getConversations(): Promise<Conversation[]> {
    const res = await apiClient.get<Conversation[]>('/messaging/conversations/');
    return res.data;
  },

  async openConversationWithUser(userId: string): Promise<Conversation> {
    const res = await apiClient.post<Conversation>(`/messaging/conversations/with/${userId}/`, {});
    return res.data;
  },

  async getMessages(conversationId: string): Promise<Message[]> {
    const res = await apiClient.get<Message[]>(`/messaging/conversations/${conversationId}/messages/`);
    return res.data;
  },

  async sendMessage(conversationId: string, body: string): Promise<Message> {
    const res = await apiClient.post<Message>(`/messaging/conversations/${conversationId}/messages/`, {
      body,
    });
    return res.data;
  },
};
