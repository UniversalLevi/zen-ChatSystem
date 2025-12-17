import { create } from 'zustand';
import { Message, ChatRoom } from '@/types';
import { api } from '@/lib/api';
import { socketClient } from '@/lib/socket';

interface ChatState {
  rooms: ChatRoom[];
  currentRoom: ChatRoom | null;
  messages: Message[];
  isLoading: boolean;
  typingUsers: Map<string, { userId: string; displayName: string }>;
  
  // Actions
  loadRooms: () => Promise<void>;
  loadPublicRoom: () => Promise<void>;
  setCurrentRoom: (room: ChatRoom | null) => void;
  loadMessages: (roomId: string) => Promise<void>;
  addMessage: (message: Message) => void;
  updateMessage: (messageId: string, updates: Partial<Message>) => void;
  removeMessage: (messageId: string) => void;
  sendMessage: (content: string, replyTo?: string) => void;
  createDM: (targetUserId: string) => Promise<ChatRoom>;
  setTypingUser: (roomId: string, userId: string, displayName: string) => void;
  removeTypingUser: (roomId: string, userId: string) => void;
  updateTypingUser: (userId: string, displayName: string, roomId: string, isTyping: boolean) => void;
  reset: () => void;
  setupSocketListeners: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  rooms: [],
  currentRoom: null,
  messages: [],
  isLoading: false,
  typingUsers: new Map(),

  loadRooms: async () => {
    try {
      set({ isLoading: true });
      const response = await api.getRooms();
      if (response.data) {
        set({ rooms: response.data, isLoading: false });
      }
    } catch (error) {
      console.error('Failed to load rooms:', error);
      set({ isLoading: false });
    }
  },

  loadPublicRoom: async () => {
    try {
      const response = await api.getPublicRoom();
      if (response.data) {
        const room = response.data;
        set((state) => {
          const exists = state.rooms.some((r) => r._id === room._id);
          return {
            rooms: exists ? state.rooms : [room, ...state.rooms],
            currentRoom: room,
          };
        });
        socketClient.joinRoom(room._id);
        await get().loadMessages(room._id);
      }
    } catch (error) {
      console.error('Failed to load public room:', error);
    }
  },

  setCurrentRoom: (room) => {
    const { currentRoom } = get();
    
    // Leave previous room
    if (currentRoom && currentRoom._id !== room?._id) {
      socketClient.leaveRoom(currentRoom._id);
    }
    
    set({ currentRoom: room, messages: [] });
    
    // Join new room
    if (room) {
      socketClient.joinRoom(room._id);
      get().loadMessages(room._id);
    }
  },

  loadMessages: async (roomId: string) => {
    try {
      set({ isLoading: true });
      const response = await api.getRoomMessages(roomId);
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
      // Prevent duplicate messages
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

  sendMessage: (content, replyTo) => {
    const { currentRoom } = get();
    if (!currentRoom) return;
    socketClient.sendMessage(currentRoom._id, content, replyTo);
  },

  createDM: async (targetUserId) => {
    const response = await api.createDM(targetUserId);
    if (response.data) {
      const room = response.data;
      set((state) => ({
        rooms: state.rooms.some((r) => r._id === room._id)
          ? state.rooms
          : [room, ...state.rooms],
      }));
      return room;
    }
    throw new Error('Failed to create DM');
  },

  setTypingUser: (roomId, userId, displayName) => {
    set((state) => {
      const newTyping = new Map(state.typingUsers);
      newTyping.set(`${roomId}:${userId}`, { userId, displayName });
      return { typingUsers: newTyping };
    });
  },

  removeTypingUser: (roomId, userId) => {
    set((state) => {
      const newTyping = new Map(state.typingUsers);
      newTyping.delete(`${roomId}:${userId}`);
      return { typingUsers: newTyping };
    });
  },

  updateTypingUser: (userId, displayName, roomId, isTyping) => {
    if (isTyping) {
      get().setTypingUser(roomId, userId, displayName);
      
      // Auto-remove after 3 seconds
      setTimeout(() => {
        get().removeTypingUser(roomId, userId);
      }, 3000);
    } else {
      get().removeTypingUser(roomId, userId);
    }
  },

  reset: () => {
    set({
      rooms: [],
      currentRoom: null,
      messages: [],
      isLoading: false,
      typingUsers: new Map(),
    });
  },

  setupSocketListeners: () => {
    socketClient.on('new_message', (message: unknown) => {
      const msg = message as Message;
      const { currentRoom } = get();
      if (msg.chatRoomId === currentRoom?._id) {
        get().addMessage(msg);
      }
    });

    socketClient.on('system_message', (message: unknown) => {
      const msg = message as Message;
      const { currentRoom } = get();
      if (msg.chatRoomId === currentRoom?._id) {
        get().addMessage(msg);
      }
    });

    socketClient.on('message_edited', (data: unknown) => {
      const { messageId, content, editedAt } = data as { messageId: string; content: string; editedAt: string };
      get().updateMessage(messageId, { content, editedAt });
    });

    socketClient.on('message_deleted', (data: unknown) => {
      const { messageId } = data as { messageId: string };
      get().removeMessage(messageId);
    });

    socketClient.on('message_pinned', (data: unknown) => {
      const { message } = data as { message: Message };
      const { currentRoom } = get();
      if (message.chatRoomId === currentRoom?._id) {
        get().updateMessage(message._id, {
          pinned: true,
          pinnedAt: message.pinnedAt,
          pinnedBy: message.pinnedBy,
        });
      }
    });

    socketClient.on('message_unpinned', (data: unknown) => {
      const { messageId } = data as { messageId: string };
      get().updateMessage(messageId, {
        pinned: false,
        pinnedAt: undefined,
        pinnedBy: undefined,
      });
    });

    socketClient.on('user_typing', (data: unknown) => {
      const { roomId, userId, displayName } = data as { roomId: string; userId: string; displayName: string };
      get().setTypingUser(roomId, userId, displayName);
      
      // Auto-remove after 3 seconds
      setTimeout(() => {
        get().removeTypingUser(roomId, userId);
      }, 3000);
    });

    socketClient.on('user_stopped_typing', (data: unknown) => {
      const { roomId, userId } = data as { roomId: string; userId: string };
      get().removeTypingUser(roomId, userId);
    });

    socketClient.on('room_locked', (data: unknown) => {
      const { roomId, reason } = data as { roomId: string; reason: string };
      set((state) => ({
        rooms: state.rooms.map((r) =>
          r._id === roomId ? { ...r, isLocked: true, lockReason: reason } : r
        ),
        currentRoom: state.currentRoom?._id === roomId
          ? { ...state.currentRoom, isLocked: true, lockReason: reason }
          : state.currentRoom,
      }));
    });

    socketClient.on('error', (data: unknown) => {
      const { code, message } = data as { code: string; message: string };
      console.error(`Socket error: ${code} - ${message}`);
    });

    // Listen for room creation/updates to refresh room list
    socketClient.on('room_created', async () => {
      // Refresh rooms when a new room is created
      await get().loadRooms();
    });

    socketClient.on('room_updated', async () => {
      // Refresh rooms when a room is updated
      await get().loadRooms();
    });
  },
}));
