'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { socketClient } from '@/lib/socket';
import { ChatSidebar } from '@/components/chat/ChatSidebar';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { ChatWindow } from '@/components/chat/ChatWindow';
import { MessageSquare } from 'lucide-react';

export default function ChatPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth, accessToken } = useAuthStore();
  const { loadRooms, currentRoom, setCurrentRoom, loadMessages, addMessage, updateTypingUser, reset } = useChatStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading && !isAuthenticated) {
      router.push('/auth/login');
    }
  }, [mounted, isLoading, isAuthenticated, router]);

  // Initialize socket and load rooms
  useEffect(() => {
    if (isAuthenticated && accessToken && user) {
      // Connect socket
      socketClient.connect(accessToken);

      // Load rooms
      loadRooms();

      // Socket event listeners
      socketClient.onNewMessage((message) => {
        addMessage(message);
      });

      socketClient.onTyping((userId, displayName, roomId, isTyping) => {
        updateTypingUser(userId, displayName, roomId, isTyping);
      });

      return () => {
        socketClient.disconnect();
        reset();
      };
    }
  }, [isAuthenticated, accessToken, user, loadRooms, addMessage, updateTypingUser, reset]);

  // Load messages when room changes
  useEffect(() => {
    if (currentRoom) {
      socketClient.joinRoom(currentRoom._id);
      loadMessages(currentRoom._id);
    }
  }, [currentRoom, loadMessages]);

  // Auto-select first room
  useEffect(() => {
    const { rooms } = useChatStore.getState();
    if (!currentRoom && rooms.length > 0) {
      setCurrentRoom(rooms[0]);
    }
  }, [currentRoom, setCurrentRoom]);

  if (!mounted || isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center shadow-glow-copper">
            <MessageSquare className="w-6 h-6 text-charcoal-950" />
          </div>
          <div className="w-6 h-6 border-2 border-copper-500/30 border-t-copper-500 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex overflow-hidden relative">
      {/* Decorative blurs */}
      <div className="gradient-blur gradient-blur-1 opacity-30" />
      <div className="gradient-blur gradient-blur-2 opacity-30" />

      {/* Sidebar */}
      <div className="relative z-10">
        <ChatSidebar />
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col relative z-10 surface">
        <ChatHeader />
        <ChatWindow />
      </div>
    </div>
  );
}
