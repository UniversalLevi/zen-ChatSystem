'use client';

import { useRef, useEffect } from 'react';
import { useChatStore } from '@/stores/chatStore';
import { useAuthStore } from '@/stores/authStore';
import { MessageList } from './MessageList';
import { MessageInput } from './MessageInput';
import { TypingIndicator } from './TypingIndicator';
import { MessageSquare } from 'lucide-react';

export function ChatWindow() {
  const { currentRoom, messages, isLoading } = useChatStore();
  const { user } = useAuthStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  if (!currentRoom) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="empty-state animate-fade-in">
          <div className="empty-state-icon">
            <MessageSquare className="w-8 h-8 text-zinc-600" />
          </div>
          <h3 className="text-xl font-semibold text-zinc-300 mb-2">
            No conversation selected
          </h3>
          <p className="text-zinc-500 max-w-sm">
            Choose a channel or conversation from the sidebar to start messaging
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-gradient-to-b from-charcoal-950/50 to-charcoal-900/50">
      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 rounded-lg bg-copper-500/20 flex items-center justify-center">
              <div className="w-4 h-4 border-2 border-copper-500/30 border-t-copper-500 rounded-full animate-spin" />
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <MessageSquare className="w-8 h-8 text-zinc-600" />
            </div>
            <h3 className="text-lg font-medium text-zinc-300 mb-2">
              Start the conversation
            </h3>
            <p className="text-zinc-500">
              Be the first to send a message
            </p>
          </div>
        ) : (
          <MessageList messages={messages} currentUserId={user?._id || ''} />
        )}
        
        <TypingIndicator roomId={currentRoom._id} />
      </div>

      {/* Input Area */}
      <MessageInput
        roomId={currentRoom._id}
        isLocked={currentRoom.isLocked}
        lockReason={currentRoom.lockReason}
      />
    </div>
  );
}
