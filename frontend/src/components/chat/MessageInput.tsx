'use client';

import { useState, useRef, useEffect } from 'react';
import { useChatStore } from '@/stores/chatStore';
import { socketClient } from '@/lib/socket';
import { Send, Smile, Paperclip, Lock, Plus } from 'lucide-react';
import { clsx } from 'clsx';

interface MessageInputProps {
  roomId: string;
  isLocked: boolean;
  lockReason?: string;
}

export function MessageInput({ roomId, isLocked, lockReason }: MessageInputProps) {
  const { sendMessage } = useChatStore();
  const [content, setContent] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  }, [content]);

  const handleTyping = () => {
    if (!isTyping) {
      setIsTyping(true);
      socketClient.startTyping(roomId);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      socketClient.stopTyping(roomId);
    }, 2000);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    
    const trimmedContent = content.trim();
    if (!trimmedContent || isLocked) return;

    sendMessage(trimmedContent);
    setContent('');
    setIsTyping(false);
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    socketClient.stopTyping(roomId);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  if (isLocked) {
    return (
      <div className="p-5 border-t border-zinc-800/50">
        <div className="flex items-center justify-center gap-3 py-4 surface rounded-2xl text-amber-500">
          <Lock className="w-5 h-5" />
          <span className="text-sm font-medium">
            This conversation is locked{lockReason ? `: ${lockReason}` : ''}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 border-t border-zinc-800/50">
      <form onSubmit={handleSubmit} className="flex items-end gap-3">
        {/* Attachment button */}
        <button
          type="button"
          className="p-3 rounded-xl surface hover:bg-zinc-700/50 text-zinc-400 hover:text-zinc-300 transition-all"
        >
          <Plus className="w-5 h-5" />
        </button>

        {/* Input */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              handleTyping();
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            rows={1}
            className={clsx(
              'w-full px-5 py-3.5 rounded-2xl resize-none',
              'surface text-zinc-100 placeholder-zinc-600',
              'focus:outline-none focus:ring-2 focus:ring-copper-500/30',
              'transition-all duration-200'
            )}
            style={{ minHeight: '52px', maxHeight: '150px' }}
          />
        </div>

        {/* Send button */}
        <button
          type="submit"
          disabled={!content.trim()}
          className={clsx(
            'p-3.5 rounded-xl transition-all duration-300',
            content.trim()
              ? 'btn-copper shadow-glow-copper'
              : 'surface text-zinc-600 cursor-not-allowed'
          )}
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}
