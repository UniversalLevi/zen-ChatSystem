'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { useChatStore } from '@/stores/chatStore';
import { useAuthStore } from '@/stores/authStore';
import { MessageList, MessageListRef } from './MessageList';
import { MessageInput } from './MessageInput';
import { TypingIndicator } from './TypingIndicator';
import { MessageSquare, VolumeX, Clock, Ban, ChevronDown, Pin, PinOff, X, Image, Video, FileAudio } from 'lucide-react';
import { clsx } from 'clsx';
import { Message } from '@/types';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';

interface ChatWindowProps {
  onScrollToMessage?: (messageId: string) => void;
}

export function ChatWindow({ onScrollToMessage: parentScrollToMessage }: ChatWindowProps = {}) {
  const router = useRouter();
  const { currentRoom, messages, isLoading, updateMessage } = useChatStore();
  const { user } = useAuthStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  const messageListRef = useRef<MessageListRef>(null);
  const insertTextRef = useRef<((text: string) => void) | null>(null);
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [unpinningMessageId, setUnpinningMessageId] = useState<string | null>(null);

  // Handle scroll and show/hide scroll-to-bottom button
  const handleScroll = useCallback(() => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
    setShowScrollButton(!isNearBottom);
    
    // Update scroll state - if user scrolls up, mark that we've scrolled
    if (isNearBottom) {
      hasScrolledToBottom.current = true;
    }
  }, []);

  // Scroll to bottom
  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, []);

  // Track if this is the initial load for a room
  const lastRoomId = useRef<string | null>(null);
  const hasScrolledToBottom = useRef(false);

  // Auto-scroll to bottom when room changes (initial load)
  useEffect(() => {
    if (currentRoom?._id && currentRoom._id !== lastRoomId.current) {
      lastRoomId.current = currentRoom._id;
      hasScrolledToBottom.current = false;
    }
  }, [currentRoom?._id]);

  // Auto-scroll to bottom when messages finish loading (initial load or room change)
  useEffect(() => {
    if (!isLoading && messages.length > 0 && !hasScrolledToBottom.current) {
      // Wait for DOM to update, then scroll
      const timer = setTimeout(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
          hasScrolledToBottom.current = true;
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isLoading, messages.length]);

  // Auto-scroll on new messages (only if near bottom)
  useEffect(() => {
    if (scrollRef.current && messages.length > 0 && hasScrolledToBottom.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 200;
      
      // Only auto-scroll if user is near bottom (don't interrupt if they scrolled up)
      if (isNearBottom) {
        const timer = setTimeout(() => {
          if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
          }
        }, 50);
        return () => clearTimeout(timer);
      }
    }
  }, [messages]);

  // Clear reply when room changes
  useEffect(() => {
    setReplyToMessage(null);
  }, [currentRoom?._id]);

  // Check if user is restricted
  const isRestricted = user?.status !== 'active';

  // Get restriction details
  const getRestrictionDetails = () => {
    if (!user || user.status === 'active') return null;
    
    const now = new Date();
    let expiresAt: Date | null = null;
    let remainingTime = '';
    
    if (user.statusExpiresAt) {
      expiresAt = new Date(user.statusExpiresAt);
      const diffMs = expiresAt.getTime() - now.getTime();
      if (diffMs > 0) {
        const hours = Math.floor(diffMs / (1000 * 60 * 60));
        const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        if (hours > 24) {
          const days = Math.floor(hours / 24);
          remainingTime = `${days} day${days > 1 ? 's' : ''} remaining`;
        } else if (hours > 0) {
          remainingTime = `${hours}h ${minutes}m remaining`;
        } else {
          remainingTime = `${minutes} minutes remaining`;
        }
      }
    }
    
    return {
      status: user.status,
      reason: user.statusReason || 'No reason provided',
      expiresAt,
      remainingTime,
      banType: user.banType,
    };
  };

  // Calculate if appeal is available (timeout or softban > 1 day)
  const canAppeal = (() => {
    if (!user) return false;
    if (user.status === 'banned' && user.banType === 'soft') return true;
    if (user.status === 'timed_out' && user.statusExpiresAt) {
      const expiresAt = new Date(user.statusExpiresAt);
      const now = new Date();
      const hoursRemaining = (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60);
      return hoursRemaining > 24;
    }
    return false;
  })();

  const handleReply = useCallback((message: Message) => {
    setReplyToMessage(message);
  }, []);

  const handleCancelReply = useCallback(() => {
    setReplyToMessage(null);
  }, []);

  const handleScrollToMessage = useCallback((messageId: string) => {
    // First, scroll the message into view using the MessageList ref
    messageListRef.current?.scrollToMessage(messageId);
    
    // Also scroll the container to ensure the message is visible
    // Wait a bit for the scrollIntoView to complete, then adjust if needed
    setTimeout(() => {
      const element = messageListRef.current?.getMessageElement?.(messageId);
      if (element && scrollRef.current) {
        const containerRect = scrollRef.current.getBoundingClientRect();
        const elementRect = element.getBoundingClientRect();
        
        // Check if element is visible in container
        if (elementRect.top < containerRect.top || elementRect.bottom > containerRect.bottom) {
          const scrollTop = scrollRef.current.scrollTop;
          const elementTop = element.offsetTop;
          const containerHeight = scrollRef.current.clientHeight;
          
          // Scroll to center the message in the container
          scrollRef.current.scrollTo({
            top: elementTop - containerHeight / 2 + element.offsetHeight / 2,
            behavior: 'smooth',
          });
        }
      }
    }, 100);
    
    parentScrollToMessage?.(messageId);
  }, [parentScrollToMessage]);

  const handleUnpinMessage = useCallback(async (messageId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent scrolling to message when clicking unpin
    if (unpinningMessageId) return;
    
    setUnpinningMessageId(messageId);
    try {
      await api.unpinMessage(messageId);
      updateMessage(messageId, { pinned: false, pinnedAt: undefined, pinnedBy: undefined });
      toast.success('Unpinned', 'Message has been unpinned');
    } catch (error) {
      toast.error('Failed to unpin', 'Could not unpin the message');
    } finally {
      setUnpinningMessageId(null);
    }
  }, [unpinningMessageId, updateMessage]);

  const restrictionDetails = getRestrictionDetails();

  if (!currentRoom) {
    return (
      <div className="flex-1 flex flex-col min-h-0">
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
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-gradient-to-b from-charcoal-950/50 to-charcoal-900/50">
      {/* Restriction Banner */}
      {isRestricted && restrictionDetails && (
        <div className={clsx(
          'px-4 py-3 flex items-center gap-3 border-b',
          restrictionDetails.status === 'banned' 
            ? 'bg-red-500/10 border-red-500/20'
            : 'bg-amber-500/10 border-amber-500/20'
        )}>
          <div className={clsx(
            'w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0',
            restrictionDetails.status === 'banned' ? 'bg-red-500/20' : 'bg-amber-500/20'
          )}>
            {restrictionDetails.status === 'muted' && <VolumeX className="w-5 h-5 text-amber-400" />}
            {restrictionDetails.status === 'timed_out' && <Clock className="w-5 h-5 text-amber-400" />}
            {restrictionDetails.status === 'banned' && <Ban className="w-5 h-5 text-red-400" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={clsx(
                'font-semibold text-sm',
                restrictionDetails.status === 'banned' ? 'text-red-400' : 'text-amber-400'
              )}>
                {restrictionDetails.status === 'muted' && 'You are muted'}
                {restrictionDetails.status === 'timed_out' && 'You are timed out'}
                {restrictionDetails.status === 'banned' && (restrictionDetails.banType === 'soft' ? 'Soft Ban' : 'Banned')}
              </span>
              {restrictionDetails.remainingTime && (
                <span className={clsx(
                  'text-xs px-2 py-0.5 rounded-full',
                  restrictionDetails.status === 'banned' ? 'bg-red-500/20 text-red-300' : 'bg-amber-500/20 text-amber-300'
                )}>
                  {restrictionDetails.remainingTime}
                </span>
              )}
            </div>
            <p className={clsx(
              'text-xs mt-0.5',
              restrictionDetails.status === 'banned' ? 'text-red-400/70' : 'text-amber-400/70'
            )}>
              Reason: {restrictionDetails.reason}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {canAppeal && (
              <button
                type="button"
                onClick={() => router.push('/appeal')}
                className={clsx(
                  'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                  restrictionDetails.status === 'banned'
                    ? 'bg-red-500/20 hover:bg-red-500/30 text-red-300'
                    : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300'
                )}
              >
                Appeal
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push('/profile')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
            >
              View Profile
            </button>
          </div>
        </div>
      )}

      {/* Pinned Messages - Fixed at top */}
      {(() => {
        const pinnedMessages = messages.filter((m) => m.pinned).sort((a, b) => {
          if (!a.pinnedAt || !b.pinnedAt) return 0;
          return new Date(b.pinnedAt).getTime() - new Date(a.pinnedAt).getTime();
        });
        
        if (pinnedMessages.length > 0) {
          const isAdmin = user?.role === 'ADMIN';
          
          return (
            <div className="border-b border-zinc-800/50 bg-zinc-900/30 px-4 sm:px-6 py-2 flex-shrink-0">
              <div className="flex items-center gap-2 overflow-x-auto scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
                <Pin className="w-4 h-4 text-copper-500 flex-shrink-0" />
                <div className="flex items-center gap-2 min-w-0">
                  {pinnedMessages.map((message) => {
                    // Get message preview
                    const getMessagePreview = () => {
                      if (message.content && message.content.trim()) {
                        return message.content.length > 50 
                          ? message.content.substring(0, 50) + '...' 
                          : message.content;
                      }
                      if (message.attachments && message.attachments.length > 0) {
                        const attachment = message.attachments[0];
                        if (attachment.type === 'image') return '📷 Image';
                        if (attachment.type === 'video') return '🎥 Video';
                        if (attachment.type === 'voice') return '🎤 Voice note';
                        return '📎 Attachment';
                      }
                      return 'Empty message';
                    };

                    return (
                      <div
                        key={message._id}
                        className="flex-shrink-0 relative group"
                      >
                        <button
                          type="button"
                          onClick={() => handleScrollToMessage(message._id)}
                          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-700/50 hover:border-copper-500/50 transition-colors max-w-[200px] sm:max-w-[300px]"
                        >
                          <div className="flex-1 min-w-0 text-left">
                            <p className="text-xs text-zinc-400 truncate">
                              {message.senderId?.displayName || 'Unknown'}
                            </p>
                            <p className="text-xs text-zinc-300 truncate mt-0.5">
                              {getMessagePreview()}
                            </p>
                          </div>
                          <Pin className="w-3 h-3 text-copper-500/70 flex-shrink-0" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={(e) => handleUnpinMessage(message._id, e)}
                            disabled={unpinningMessageId === message._id}
                            className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500/80 hover:bg-red-500 border border-red-400/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                            title="Unpin message"
                          >
                            {unpinningMessageId === message._id ? (
                              <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                              <X className="w-3 h-3 text-white" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        }
        return null;
      })()}

      {/* Messages Area */}
      <div 
        ref={scrollRef} 
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 relative"
      >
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
          <MessageList
            ref={messageListRef}
            messages={messages}
            currentUserId={user?._id || ''}
            onReply={handleReply}
            onScrollToMessage={handleScrollToMessage}
            onShareProfile={(profileLink: string) => {
              insertTextRef.current?.(profileLink);
            }}
          />
        )}
        
        <TypingIndicator roomId={currentRoom._id} />
      </div>

      {/* Scroll to Bottom Button */}
      {showScrollButton && (
        <button
          type="button"
          onClick={scrollToBottom}
          className="absolute bottom-24 right-6 w-10 h-10 rounded-full bg-zinc-800/90 border border-zinc-700/50 flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-700/90 transition-all shadow-lg animate-fade-in z-20"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
      )}

      {/* Input Area */}
      <MessageInput
        roomId={currentRoom._id}
        isLocked={currentRoom.isLocked}
        lockReason={currentRoom.lockReason}
        isRestricted={isRestricted}
        restrictionType={restrictionDetails?.status}
        replyToMessage={replyToMessage}
        onCancelReply={handleCancelReply}
        insertTextRef={insertTextRef}
      />
    </div>
  );
}
