import { io, Socket } from 'socket.io-client';
import { api } from './api';
import { Message, Attachment } from '@/types';

/**
 * Get Socket URL dynamically based on environment
 * Supports: localhost, Cloudflare Tunnel, and production VPS deployment
 */
function getSocketUrl(): string {
  // Get env variables
  const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  
  // Server-side (SSR): use env or default
  if (typeof window === 'undefined') {
    return socketUrl || apiUrl || 'http://localhost:5000';
  }
  
  // Client-side: detect environment dynamically
  const currentOrigin = window.location.origin;
  const isLocalhost = currentOrigin.includes('localhost') || currentOrigin.includes('127.0.0.1');
  
  // Priority 1: Explicit socket URL set
  if (socketUrl && socketUrl !== 'http://localhost:5000' && !isLocalhost) {
    return socketUrl;
  }
  
  // Priority 2: Localhost development
  if (isLocalhost) {
    return 'http://localhost:5000';
  }
  
  // Priority 3: Use API URL for socket (common setup)
  if (apiUrl && apiUrl !== 'http://localhost:5000') {
    // Ensure protocol matches (http/https)
    try {
      const apiUrlObj = new URL(apiUrl);
      const originProtocol = window.location.protocol;
      if (apiUrlObj.protocol !== originProtocol) {
        // Update protocol to match current page
        apiUrlObj.protocol = originProtocol.slice(0, -1); // Remove trailing ':'
        return apiUrlObj.toString().replace(/\/$/, ''); // Remove trailing slash
      }
    } catch (e) {
      // If URL parsing fails, use as-is
    }
    return apiUrl;
  }
  
  // Fallback: use current origin (for reverse proxy setups)
  return currentOrigin;
}

// Get Socket URL dynamically
function getSocketUrlDynamic(): string {
  return getSocketUrl();
}

type MessageHandler = (message: Message) => void;
type TypingHandler = (userId: string, displayName: string, roomId: string, isTyping: boolean) => void;

class SocketClient {
  private socket: Socket | null = null;
  private listeners: Map<string, Set<(...args: unknown[]) => void>> = new Map();
  private messageHandler: MessageHandler | null = null;
  private typingHandler: TypingHandler | null = null;

  connect(token?: string): Socket {
    if (this.socket?.connected) {
      return this.socket;
    }

    const authToken = token || api.getAccessToken();
    const socketUrl = getSocketUrlDynamic();
    
    // Parse the URL to determine if we need a specific path
    const url = new URL(socketUrl);
    const isProduction = url.protocol === 'https:' || url.hostname === 'apsox.com';
    
    // Socket.IO configuration
    const socketOptions: any = {
      auth: { token: authToken },
      transports: ['polling', 'websocket'], // Try polling first for better reliability
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 30000,
      forceNew: false,
      path: '/socket.io/',
      upgrade: true, // Allow upgrade from polling to websocket
      rememberUpgrade: false, // Don't remember failed websocket upgrades
    };
    
    this.socket = io(socketUrl, socketOptions);

    this.socket.on('connect', () => {
      console.log('Socket connected');
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message);
      console.error('Socket URL:', socketUrl);
      console.error('Error details:', error);
      
      // For 503 errors or connection refused, try with polling only
      if ((error.message.includes('503') || 
           error.message.includes('ECONNREFUSED') ||
           error.message.includes('websocket') ||
           error.message.includes('timeout')) && 
          this.socket && this.socket.io) {
        setTimeout(() => {
          if (this.socket && !this.socket.connected && this.socket.io) {
            console.log('Retrying connection with polling transport only...');
            // Force polling only if websocket is failing
            this.socket.io.opts.transports = ['polling'];
            this.socket.io.opts.upgrade = false; // Disable upgrade attempts
            this.socket.connect();
          }
        }, 2000);
      }
    });

    // Set up built-in message handlers
    this.socket.on('new_message', (message: Message) => {
      if (this.messageHandler) {
        this.messageHandler(message);
      }
    });

    this.socket.on('system_message', (message: Message) => {
      if (this.messageHandler) {
        this.messageHandler(message);
      }
    });

    this.socket.on('user_typing', (data: { roomId: string; userId: string; displayName: string }) => {
      if (this.typingHandler) {
        this.typingHandler(data.userId, data.displayName, data.roomId, true);
      }
    });

    this.socket.on('user_stopped_typing', (data: { roomId: string; userId: string }) => {
      if (this.typingHandler) {
        this.typingHandler(data.userId, '', data.roomId, false);
      }
    });

    // Re-attach listeners
    this.listeners.forEach((handlers, event) => {
      handlers.forEach((handler) => {
        this.socket?.on(event, handler);
      });
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.messageHandler = null;
    this.typingHandler = null;
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  onNewMessage(handler: MessageHandler) {
    this.messageHandler = handler;
  }

  onTyping(handler: TypingHandler) {
    this.typingHandler = handler;
  }

  on(event: string, handler: (...args: unknown[]) => void) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(handler);
    this.socket?.on(event, handler);
  }

  off(event: string, handler: (...args: unknown[]) => void) {
    this.listeners.get(event)?.delete(handler);
    this.socket?.off(event, handler);
  }

  emit(event: string, data: unknown) {
    this.socket?.emit(event, data);
  }

  // Chat events
  joinRoom(roomId: string) {
    this.emit('join_room', { roomId });
  }

  leaveRoom(roomId: string) {
    this.emit('leave_room', { roomId });
  }

  sendMessage(roomId: string, content: string, replyTo?: string, attachments?: Attachment[]) {
    this.emit('send_message', { roomId, content, replyTo, attachments });
  }

  editMessage(messageId: string, content: string) {
    this.emit('edit_message', { messageId, content });
  }

  startTyping(roomId: string) {
    this.emit('typing_start', { roomId });
  }

  stopTyping(roomId: string) {
    this.emit('typing_stop', { roomId });
  }

  // Admin events
  startMonitoring(roomId: string, silent = true) {
    this.emit('admin:monitor', { roomId, silent });
  }

  stopMonitoring(roomId: string) {
    this.emit('admin:stop_monitor', { roomId });
  }

  forwardMessages(messageIds: string[], targetRoomId: string, note?: string) {
    this.emit('admin:forward', { messageIds, targetRoomId, note });
  }

  deleteMessage(messageId: string, reason: string) {
    this.emit('admin:delete_message', { messageId, reason });
  }

  muteUser(targetUserId: string, reason: string, roomId?: string) {
    this.emit('admin:mute_user', { targetUserId, reason, roomId });
  }

  lockRoom(roomId: string, reason: string) {
    this.emit('admin:lock_room', { roomId, reason });
  }

  unlockRoom(roomId: string) {
    this.emit('admin:unlock_room', { roomId });
  }

  // DM events
  joinDMConversation(conversationId: string) {
    this.emit('dm:join', { conversationId });
  }

  leaveDMConversation(conversationId: string) {
    this.emit('dm:leave', { conversationId });
  }

  sendDM(conversationId: string, content: string, attachments?: Attachment[]) {
    this.emit('dm:send', { conversationId, content, attachments });
  }

  startDMTyping(conversationId: string) {
    this.emit('dm:typing', { conversationId, isTyping: true });
  }

  stopDMTyping(conversationId: string) {
    this.emit('dm:typing', { conversationId, isTyping: false });
  }

  markDMAsRead(conversationId: string) {
    this.emit('dm:read', { conversationId });
  }
}

export const socketClient = new SocketClient();
