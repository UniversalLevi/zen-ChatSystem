'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { socketClient } from '@/lib/socket';
import { ChatSidebar } from '@/components/chat/ChatSidebar';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { ChatWindow } from '@/components/chat/ChatWindow';
import { MessageSquare, Menu, X } from 'lucide-react';
import { clsx } from 'clsx';

export default function ChatPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth, accessToken } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const socketInitialized = useRef(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading && !isAuthenticated) {
      router.push('/auth/login');
    }
  }, [mounted, isLoading, isAuthenticated, router]);

  // Initialize socket and load rooms - only once when authenticated
  useEffect(() => {
    if (!isAuthenticated || !accessToken || !user) {
      return;
    }

    // Prevent double initialization
    if (socketInitialized.current) {
      return;
    }
    socketInitialized.current = true;

    // Connect socket
    socketClient.connect(accessToken);
    
    // Get store actions (not using hooks to avoid dependency issues)
    const store = useChatStore.getState();
    
    // Load rooms first, then set up listeners
    store.loadRooms().then(() => {
      // Auto-select public room by default
      store.loadPublicRoom();
    });

    // Set up socket listeners for real-time updates
    store.setupSocketListeners();

    // Cleanup on unmount
    return () => {
      socketClient.disconnect();
      useChatStore.getState().reset();
      socketInitialized.current = false;
    };
  }, [isAuthenticated, accessToken, user]);

  // Handle message scroll when searching
  const handleScrollToMessage = (messageId: string) => {
    const messageElement = document.querySelector(`[data-message-id="${messageId}"]`);
    if (messageElement) {
      messageElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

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

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 surface border-b border-zinc-800/50 flex items-center px-4 gap-3">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-xl hover:bg-zinc-800/50 text-zinc-400"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center">
            <MessageSquare className="w-4 h-4 text-charcoal-950" />
          </div>
          <span className="font-semibold text-zinc-100">Apsox</span>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/60 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={clsx(
          'fixed lg:relative z-40 lg:z-10 h-full transition-transform duration-150 ease-in-out',
          'lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="pt-14 lg:pt-0 h-full">
          <ChatSidebar onRoomSelect={() => setSidebarOpen(false)} />
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col relative z-10 surface pt-14 lg:pt-0 min-w-0">
        {/* Header - only one, in the main area */}
        <ChatHeader onScrollToMessage={handleScrollToMessage} />
        {/* Chat Window - no header inside */}
        <ChatWindow />
      </div>
    </div>
  );
}
