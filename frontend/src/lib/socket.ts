import { io, Socket } from 'socket.io-client';
import { api } from './api';
import { Message } from '@/types';

/**
 * Get Socket URL dynamically based on environment
 * Works automatically for both localhost and Cloudflare Tunnel
 */
function getSocketUrl(): string {
  // Get env variable (set by update-cloudflared-env.js or .env.local)
  const envUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
  
  // Server-side (SSR): use env or default
  if (typeof window === 'undefined') {
    return envUrl || 'http://localhost:5000';
  }
  
  // Client-side: detect environment dynamically
  const currentOrigin = window.location.origin;
  const isCloudflare = currentOrigin.includes('trycloudflare.com');
  const isLocalhost = currentOrigin.includes('localhost') || currentOrigin.includes('127.0.0.1');
  
  // Priority 1: If env variable is set and points to Cloudflare or custom URL, use it
  // (This is set by update-cloudflared-env.js when using Cloudflare Tunnel)
  if (envUrl && (envUrl.includes('trycloudflare.com') || envUrl.includes('https://'))) {
    return envUrl;
  }
  
  // Priority 2: Auto-detect localhost
  if (isLocalhost) {
    // On localhost, always use localhost backend (ignore env if it's set to Cloudflare)
    return 'http://localhost:5000';
  }
  
  // Priority 3: On Cloudflare but env not configured properly
  if (isCloudflare) {
    if (!envUrl || envUrl === 'http://localhost:5000' || !envUrl.includes('trycloudflare.com')) {
      console.error('❌ ERROR: Cloudflare Tunnel detected but NEXT_PUBLIC_SOCKET_URL not configured correctly!');
      console.error(`Current origin: ${currentOrigin}`);
      console.error(`Configured Socket URL: ${envUrl || 'NOT SET'}`);
      console.error('\n📋 To fix this:');
      console.error('  1. Get your backend Cloudflare Tunnel URL (from the port 5000 tunnel window)');
      console.error('  2. Run: node scripts/update-cloudflared-env.js <frontend-url> <backend-url>');
      console.error('  3. Stop and restart your frontend server (Next.js requires restart for env vars)');
      console.error('\nExample:');
      console.error('  node scripts/update-cloudflared-env.js https://abc-123.trycloudflare.com https://def-456.trycloudflare.com');
      throw new Error('Socket URL not configured for Cloudflare Tunnel. Please see console for instructions.');
    }
    return envUrl;
  }
  
  // Fallback: use env or default
  return envUrl || 'http://localhost:5000';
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
    
    this.socket = io(socketUrl, {
      auth: { token: authToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      console.log('Socket connected');
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message);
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

  sendMessage(roomId: string, content: string, replyTo?: string) {
    this.emit('send_message', { roomId, content, replyTo });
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
}

export const socketClient = new SocketClient();
