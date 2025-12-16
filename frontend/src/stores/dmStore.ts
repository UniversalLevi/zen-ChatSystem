import { create } from 'zustand';
import { api } from '@/lib/api';
import { socketClient } from '@/lib/socket';

interface Conversation {
  _id: string;
  participants: Array<{ _id: string; displayName: string; username?: string; profilePicture?: string }>;
  lastMessage?: any;
  lastMessageAt?: string;
  unreadCount?: number;
}

interface DirectMessage {
  _id: string;
  conversationId: string;
  senderId: { _id: string; displayName: string; username?: string; profilePicture?: string; role: string };
  content: string;
  attachments?: Array<{ uploadId: string; type: string; url: string; filename: string; size: number }>;
  replyTo?: any;
  readAt?: string;
  editedAt?: string;
  createdAt: string;
}

interface DMState {
  conversations: Conversation[];
  currentConversation: Conversation | null;
  messages: DirectMessage[];
  unreadCount: number;
  isLoading: boolean;

  loadConversations: () => Promise<void>;
  createConversation: (username: string) => Promise<Conversation>;
  setCurrentConversation: (conversation: Conversation | null) => void;
  loadMessages: (conversationId: string) => Promise<void>;
  addMessage: (message: DirectMessage) => void;
  updateMessage: (messageId: string, updates: Partial<DirectMessage>) => void;
  removeMessage: (messageId: string) => void;
  sendMessage: (conversationId: string, content: string, attachments?: any[]) => void;
  markAsRead: (conversationId: string) => Promise<void>;
  setupSocketListeners: () => void;
  reset: () => void;
}

export const useDMStore = create<DMState>((set, get) => ({
  conversations: [],
  currentConversation: null,
  messages: [],
  unreadCount: 0,
  isLoading: false,

  loadConversations: async () => {
    try {
      set({ isLoading: true });
      const response = await api.getDMConversations();
      if (response.data) {
        const totalUnread = response.data.reduce((sum: number, conv: Conversation) => sum + (conv.unreadCount || 0), 0);
        set({ conversations: response.data, unreadCount: totalUnread, isLoading: false });
      }
    } catch (error) {
      console.error('Failed to load conversations:', error);
      set({ isLoading: false });
    }
  },

  createConversation: async (username: string) => {
    const response = await api.createDMConversation(username);
    if (response.data) {
      const conversation = { ...response.data, unreadCount: 0 };
      set((state) => ({
        conversations: [conversation, ...state.conversations],
        currentConversation: conversation,
      }));
      return conversation;
    }
    throw new Error('Failed to create conversation');
  },

  setCurrentConversation: (conversation) => {
    const { currentConversation } = get();
    
    if (currentConversation && currentConversation._id !== conversation?._id) {
      socketClient.emit('dm:leave', { conversationId: currentConversation._id });
    }
    
    set({ currentConversation: conversation, messages: [] });
    
    if (conversation) {
      socketClient.emit('dm:join', { conversationId: conversation._id });
      get().loadMessages(conversation._id);
      get().markAsRead(conversation._id);
    }
  },

  loadMessages: async (conversationId: string) => {
    try {
      set({ isLoading: true });
      const response = await api.getDMMessages(conversationId);
      if (response.data) {
        set({ messages: response.data, isLoading: false });
      }
    } catch (error) {
      console.error('Failed to load messages:', error);
      set({ isLoading: false });
    }
  },

  addMessage: (message) => {
    set((state) => {
      const exists = state.messages.some((m) => m._id === message._id);
      if (exists) {
        return state;
      }
      return {
        messages: [...state.messages, message],
      };
    });
  },

  updateMessage: (messageId, updates) => {
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg._id === messageId ? { ...msg, ...updates } : msg
      ),
    }));
  },

  removeMessage: (messageId) => {
    set((state) => ({
      messages: state.messages.filter((msg) => msg._id !== messageId),
    }));
  },

  sendMessage: (conversationId, content, attachments) => {
    socketClient.emit('dm:send', { conversationId, content, attachments });
  },

  markAsRead: async (conversationId: string) => {
    try {
      await api.markDMAsRead(conversationId);
      // Update local state
      set((state) => ({
        conversations: state.conversations.map((conv) =>
          conv._id === conversationId ? { ...conv, unreadCount: 0 } : conv
        ),
      }));
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  },

  setupSocketListeners: () => {
    socketClient.on('dm:new_message', (message: unknown) => {
      const dmMessage = message as DirectMessage;
      const { currentConversation } = get();
      if (currentConversation && dmMessage.conversationId === currentConversation._id) {
        get().addMessage(dmMessage);
        get().markAsRead(currentConversation._id);
      } else {
        // Update conversation list
        get().loadConversations();
      }
    });

    socketClient.on('notification:dm', (data: unknown) => {
      get().loadConversations();
    });

    socketClient.on('notification:unread_count', (data: unknown) => {
      const unreadData = data as { count: number };
      set({ unreadCount: unreadData.count });
    });
  },

  reset: () => {
    set({
      conversations: [],
      currentConversation: null,
      messages: [],
      unreadCount: 0,
      isLoading: false,
    });
  },
}));

