'use client';

import { useState, useRef, useEffect } from 'react';
import { useChatStore } from '@/stores/chatStore';
import { useAuthStore } from '@/stores/authStore';
import { socketClient } from '@/lib/socket';
import { Send, Lock, VolumeX, Clock, Ban, X, Reply } from 'lucide-react';
import { clsx } from 'clsx';
import { Message } from '@/types';

interface MessageInputProps {
  roomId: string;
  isLocked: boolean;
  lockReason?: string;
  isRestricted?: boolean;
  restrictionType?: string;
  replyToMessage?: Message | null;
  onCancelReply?: () => void;
}

export function MessageInput({ roomId, isLocked, lockReason, isRestricted: propRestricted, restrictionType, replyToMessage, onCancelReply }: MessageInputProps) {
  const { sendMessage } = useChatStore();
  const { user } = useAuthStore();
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

  // Focus input when reply is set
  useEffect(() => {
    if (replyToMessage && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [replyToMessage]);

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
    if (!trimmedContent || isLocked || isRestricted) return;

    // Send message with reply reference if exists
    if (replyToMessage) {
      socketClient.sendMessage(roomId, trimmedContent, replyToMessage._id);
    } else {
      sendMessage(trimmedContent);
    }
    
    setContent('');
    setIsTyping(false);
    onCancelReply?.();
    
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
    } else if (e.key === 'Escape' && replyToMessage) {
      onCancelReply?.();
    }
  };

  // Check if user is restricted - use prop or compute from user
  const isRestricted = propRestricted ?? user?.status !== 'active';
  const restrictionInfo = getRestrictionInfo(user?.status, user?.statusExpiresAt, user?.statusReason);

  // Show room lock message
  if (isLocked) {
    return (
      <div className="p-4 sm:p-5 border-t border-zinc-800/50">
        <div className="flex items-center justify-center gap-3 py-4 surface rounded-2xl">
          <Lock className="w-5 h-5 text-amber-500" />
          <span className="text-sm font-medium text-amber-500">
            This conversation is locked{lockReason ? `: ${lockReason}` : ''}
          </span>
        </div>
      </div>
    );
  }

  // Show user restriction message
  if (isRestricted && restrictionInfo) {
    return (
      <div className="p-4 sm:p-5 border-t border-zinc-800/50">
        <div className={clsx(
          'rounded-2xl p-4',
          restrictionInfo.color === 'red' 
            ? 'bg-red-500/10 border border-red-500/20'
            : 'bg-amber-500/10 border border-amber-500/20'
        )}>
          <div className="flex items-start gap-3">
            <div className={clsx(
              'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
              restrictionInfo.color === 'red' 
                ? 'bg-red-500/20 text-red-400'
                : 'bg-amber-500/20 text-amber-400'
            )}>
              {restrictionInfo.icon}
            </div>
            <div className="flex-1">
              <h4 className={clsx(
                'font-semibold mb-1',
                restrictionInfo.color === 'red' ? 'text-red-400' : 'text-amber-400'
              )}>
                {restrictionInfo.title}
              </h4>
              <p className={clsx(
                'text-sm',
                restrictionInfo.color === 'red' ? 'text-red-400/80' : 'text-amber-400/80'
              )}>
                {restrictionInfo.message}
              </p>
              {restrictionInfo.expiresAt && (
                <p className="text-xs text-zinc-500 mt-2">
                  Expires: {new Date(restrictionInfo.expiresAt).toLocaleString()}
                </p>
              )}
              {restrictionInfo.reason && (
                <p className="text-xs text-zinc-500 mt-1">
                  Reason: {restrictionInfo.reason}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5 border-t border-zinc-800/50">
      {/* Reply Preview */}
      {replyToMessage && (
        <div className="mb-3 flex items-center gap-2 px-3 py-2 surface rounded-xl border-l-2 border-copper-500">
          <Reply className="w-4 h-4 text-copper-500 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <span className="text-xs text-copper-500 font-medium">
              Replying to {replyToMessage.senderId?.displayName || 'Unknown'}
            </span>
            <p className="text-xs text-zinc-400 truncate">
              {replyToMessage.content}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-1 rounded hover:bg-zinc-700/50 text-zinc-500 flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-3">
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
            placeholder={replyToMessage ? "Type your reply..." : "Type your message..."}
            rows={1}
            className={clsx(
              'w-full px-4 sm:px-5 py-3 sm:py-3.5 rounded-2xl resize-none',
              'surface text-zinc-100 placeholder-zinc-600',
              'focus:outline-none focus:ring-2 focus:ring-copper-500/30',
              'transition-all text-sm sm:text-base'
            )}
            style={{ minHeight: '48px', maxHeight: '150px' }}
          />
        </div>

        {/* Send button */}
        <button
          type="submit"
          disabled={!content.trim()}
          className={clsx(
            'p-3 sm:p-3.5 rounded-xl transition-all',
            content.trim()
              ? 'bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 shadow-lg shadow-copper-500/20'
              : 'surface text-zinc-600 cursor-not-allowed'
          )}
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}

interface RestrictionInfo {
  title: string;
  message: string;
  icon: React.ReactNode;
  color: 'red' | 'amber';
  expiresAt?: string;
  reason?: string;
}

function getRestrictionInfo(
  status?: string, 
  expiresAt?: string, 
  reason?: string
): RestrictionInfo | null {
  switch (status) {
    case 'muted':
      return {
        title: 'You are muted',
        message: 'You cannot send messages. Please contact an administrator if you believe this is an error.',
        icon: <VolumeX className="w-5 h-5" />,
        color: 'amber',
        reason,
      };
    case 'timed_out':
      return {
        title: 'You are timed out',
        message: 'You have been temporarily restricted from sending messages.',
        icon: <Clock className="w-5 h-5" />,
        color: 'amber',
        expiresAt,
        reason,
      };
    case 'banned':
      return {
        title: 'You are banned',
        message: 'Your account has been suspended. You cannot send messages.',
        icon: <Ban className="w-5 h-5" />,
        color: 'red',
        reason,
      };
    default:
      return null;
  }
}
