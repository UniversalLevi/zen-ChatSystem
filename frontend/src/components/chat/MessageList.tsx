'use client';

import { Message, User } from '@/types';
import { clsx } from 'clsx';
import { format, isToday, isYesterday } from 'date-fns';
import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Reply, Forward, AlertCircle, CheckCheck, Trash2, Copy, MoreHorizontal, Edit2, X, Check, Loader2, Shield, Image, Video, FileAudio, Play, MessageSquare, Pin, PinOff, Share2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { toast } from '@/stores/toastStore';
import { api } from '@/lib/api';
import { socketClient } from '@/lib/socket';
import { UserProfileModal } from '@/components/UserProfileModal';
import { getAttachmentUrl } from '@/lib/utils';
import { useRouter } from 'next/navigation';

interface MessageListProps {
  messages: Message[];
  currentUserId: string;
  onReply?: (message: Message) => void;
  onScrollToMessage?: (messageId: string) => void;
  onShareProfile?: (profileLink: string) => void;
}

export interface MessageListRef {
  scrollToMessage: (messageId: string) => void;
  getMessageElement: (messageId: string) => HTMLDivElement | undefined;
}

export const MessageList = forwardRef<MessageListRef, MessageListProps>(
  ({ messages, currentUserId, onReply, onScrollToMessage, onShareProfile }, ref) => {
    const messageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
    const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

    useImperativeHandle(ref, () => ({
      scrollToMessage: (messageId: string) => {
        const element = messageRefs.current.get(messageId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setHighlightedMessageId(messageId);
          setTimeout(() => setHighlightedMessageId(null), 2000);
        }
      },
      getMessageElement: (messageId: string) => {
        return messageRefs.current.get(messageId);
      },
    }));

    // Sort messages by createdAt (oldest first for display)
    // Pinned messages appear in both the fixed header and in the chat
    const sortedMessages = [...messages].sort((a, b) => {
      // Pinned messages first, then by date
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    // Group messages by date
    const groupedMessages: { date: string; messages: Message[] }[] = [];
    let currentDate = '';

    sortedMessages.forEach((message) => {
      const messageDate = new Date(message.createdAt);
      const dateKey = format(messageDate, 'yyyy-MM-dd');
      
      if (dateKey !== currentDate) {
        currentDate = dateKey;
        groupedMessages.push({
          date: dateKey,
          messages: [message],
        });
      } else {
        groupedMessages[groupedMessages.length - 1].messages.push(message);
      }
    });

    const formatDateHeader = (dateStr: string) => {
      const date = new Date(dateStr);
      if (isToday(date)) return 'Today';
      if (isYesterday(date)) return 'Yesterday';
      return format(date, 'MMMM d, yyyy');
    };

    const handleReplyClick = (replyToId: string) => {
      if (onScrollToMessage) {
        onScrollToMessage(replyToId);
      }
    };

    return (
      <div className="space-y-6">
        {groupedMessages.map((group) => (
          <div key={group.date}>
            {/* Date separator */}
            <div className="flex items-center gap-4 my-6">
              <div className="flex-1 h-px bg-zinc-800/50" />
              <span className="text-xs font-medium text-zinc-500 px-3 py-1 rounded-full bg-zinc-900/50">
                {formatDateHeader(group.date)}
              </span>
              <div className="flex-1 h-px bg-zinc-800/50" />
            </div>

            {/* Messages */}
            <div className="space-y-1">
              {group.messages.map((message, index) => {
                const isOwn = message.senderId?._id === currentUserId;
                const isSystem = message.messageType === 'system';
                const prevMessage = index > 0 ? group.messages[index - 1] : null;
                const showAvatar = !isOwn && (
                  !prevMessage ||
                  prevMessage.senderId?._id !== message.senderId?._id ||
                  prevMessage.messageType === 'system'
                );

                if (isSystem) {
                  return <SystemMessage key={message._id} message={message} />;
                }

                return (
                  <div
                    key={message._id}
                    ref={(el) => {
                      if (el) messageRefs.current.set(message._id, el);
                    }}
                  >
                    <MessageBubble
                      message={message}
                      isOwn={isOwn}
                      showAvatar={showAvatar}
                      isGrouped={!showAvatar && !isOwn}
                      isHighlighted={highlightedMessageId === message._id}
                      onReply={onReply}
                      onReplyClick={handleReplyClick}
                      onShareProfile={onShareProfile}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }
);

MessageList.displayName = 'MessageList';

function MessageBubble({
  message,
  isOwn,
  showAvatar,
  isGrouped,
  isHighlighted,
  onReply,
  onReplyClick,
  onShareProfile,
}: {
  message: Message;
  isOwn: boolean;
  showAvatar: boolean;
  isGrouped: boolean;
  isHighlighted?: boolean;
  onReply?: (message: Message) => void;
  onReplyClick?: (messageId: string) => void;
  onShareProfile?: (profileLink: string) => void;
}) {
  const router = useRouter();
  const { user } = useAuthStore();
  const { removeMessage, updateMessage, createDM, setCurrentRoom, loadRooms } = useChatStore();
  const [showMenu, setShowMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showAdminUserModal, setShowAdminUserModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isCreatingDM, setIsCreatingDM] = useState(false);
  const [isPinning, setIsPinning] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const editInputRef = useRef<HTMLTextAreaElement>(null);

  const senderName = message.senderDisplayOverride || message.senderId?.displayName || 'Unknown';
  const isAdmin = message.senderRole === 'ADMIN';
  const hasReply = !!message.replyTo;
  const isForwarded = !!message.forwardedFrom;
  const canDelete = isOwn || user?.role === 'ADMIN';
  const canEdit = isOwn;
  const currentUserIsAdmin = user?.role === 'ADMIN';

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    }
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showMenu]);

  // Focus edit input when editing
  useEffect(() => {
    if (isEditing && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.selectionStart = editInputRef.current.value.length;
    }
  }, [isEditing]);

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(message.content);
    toast.success('Copied', 'Message copied to clipboard');
    setShowMenu(false);
  };

  const handleReply = () => {
    if (onReply) {
      onReply(message);
    }
    setShowMenu(false);
  };

  const handleStartEdit = () => {
    setEditContent(message.content);
    setIsEditing(true);
    setShowMenu(false);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditContent(message.content);
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim() || editContent === message.content) {
      handleCancelEdit();
      return;
    }

    setIsSavingEdit(true);
    try {
      socketClient.editMessage(message._id, editContent.trim());
      updateMessage(message._id, { content: editContent.trim(), editedAt: new Date().toISOString() });
      toast.success('Edited', 'Message has been updated');
      setIsEditing(false);
    } catch (error) {
      toast.error('Failed to edit', 'Could not update the message');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteMessage = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    
    try {
      await api.deleteMessage(message._id, 'Deleted by user');
      removeMessage(message._id);
      toast.success('Deleted', 'Message has been deleted');
      setShowDeleteConfirm(false);
      setShowMenu(false);
    } catch (error) {
      toast.error('Failed to delete', 'Could not delete the message');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSaveEdit();
    } else if (e.key === 'Escape') {
      handleCancelEdit();
    }
  };

  const handleAvatarClick = () => {
    if (message.senderId) {
      if (currentUserIsAdmin) {
        // Admin sees full user info modal
        setShowAdminUserModal(true);
      } else {
        // Regular users see public profile
        setSelectedUserId(message.senderId._id);
        setShowUserModal(true);
      }
    }
  };

  const handleStartDM = async (targetUserId: string) => {
    if (isCreatingDM || !targetUserId || targetUserId === user?._id) return;
    
    setIsCreatingDM(true);
    try {
      // Create or get DM room
      const dmRoom = await createDM(targetUserId);
      
      // Set as current room and load messages
      setCurrentRoom(dmRoom);
      await loadRooms(); // Refresh rooms list
      
      toast.success('DM Created', 'Direct message conversation started');
    } catch (error) {
      console.error('Failed to create DM:', error);
      toast.error('Failed', error instanceof Error ? error.message : 'Could not start direct message');
    } finally {
      setIsCreatingDM(false);
    }
  };

  const handlePinMessage = async () => {
    if (isPinning) return;
    setIsPinning(true);
    try {
      await api.pinMessage(message._id);
      updateMessage(message._id, { pinned: true, pinnedAt: new Date().toISOString(), pinnedBy: user ? { _id: user._id, displayName: user.displayName } : undefined });
      toast.success('Pinned', 'Message has been pinned');
      setShowMenu(false);
    } catch (error) {
      toast.error('Failed to pin', 'Could not pin the message');
    } finally {
      setIsPinning(false);
    }
  };

  const handleUnpinMessage = async () => {
    if (isPinning) return;
    setIsPinning(true);
    try {
      await api.unpinMessage(message._id);
      updateMessage(message._id, { pinned: false, pinnedAt: undefined, pinnedBy: undefined });
      toast.success('Unpinned', 'Message has been unpinned');
      setShowMenu(false);
    } catch (error) {
      toast.error('Failed to unpin', 'Could not unpin the message');
    } finally {
      setIsPinning(false);
    }
  };

  return (
    <>
      <div
        className={clsx(
          'flex gap-2 sm:gap-3 message-bubble group relative transition-colors',
          isOwn ? 'flex-row-reverse' : 'flex-row',
          isGrouped && !isOwn && 'pl-10 sm:pl-11',
          isHighlighted && 'bg-copper-500/10 rounded-xl p-2 -m-2'
        )}
      >
        {/* Avatar */}
        {!isOwn && (
          <div className="flex-shrink-0 w-7 sm:w-8">
            {showAvatar && (
              <button
                type="button"
                onClick={handleAvatarClick}
                className={clsx(
                  'w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0',
                  currentUserIsAdmin && 'cursor-pointer hover:ring-2 hover:ring-copper-500/50 transition-all'
                )}
              >
                {message.senderId?.profilePicture ? (
                  <img
                    src={getAttachmentUrl(message.senderId.profilePicture)}
                    alt={senderName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className={clsx(
                    'avatar w-full h-full text-xs sm:text-sm',
                    isAdmin ? 'avatar-admin' : 'avatar-copper'
                  )}>
                    {senderName.charAt(0).toUpperCase()}
                  </div>
                )}
              </button>
            )}
          </div>
        )}

        {/* Message Content */}
        <div className={clsx('max-w-[80%] sm:max-w-[65%] space-y-1', isOwn ? 'items-end' : 'items-start')}>
          {/* Sender Name & Badge */}
          {showAvatar && !isOwn && (
            <div className="flex items-center gap-2 px-1 mb-1">
              <button
                type="button"
                onClick={handleAvatarClick}
                className={clsx(
                  'text-xs sm:text-sm font-medium text-zinc-300',
                  currentUserIsAdmin && 'hover:text-copper-400 transition-colors cursor-pointer'
                )}
              >
                {senderName}
              </button>
              {isAdmin && (
                <span className="badge badge-admin text-[9px] sm:text-[10px]">
                  ADMIN
                </span>
              )}
            </div>
          )}

          {/* Reply Preview - Clickable to jump to original message */}
          {hasReply && message.replyTo && (
            <button
              type="button"
              onClick={() => onReplyClick?.(message.replyTo!._id)}
              className="flex items-center gap-2 px-2 sm:px-3 py-1.5 sm:py-2 surface rounded-lg sm:rounded-xl text-xs sm:text-sm mb-1 border-l-2 border-copper-500/50 hover:bg-zinc-800/50 transition-colors w-full text-left"
            >
              <Reply className="w-3 h-3 text-zinc-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <span className="text-copper-500 font-medium">
                  {message.replyTo.senderId?.displayName || 'Unknown'}
                </span>
                <p className="text-zinc-500 truncate">
                  {message.replyTo.content}
                </p>
              </div>
            </button>
          )}

          {/* Forwarded Label */}
          {isForwarded && (
            <div className="flex items-center gap-1.5 px-1 text-[10px] sm:text-xs text-zinc-500 mb-1">
              <Forward className="w-3 h-3" />
              <span>Forwarded from {message.forwardedFrom?.originalSenderName}</span>
            </div>
          )}

          {/* Bubble with menu trigger */}
          <div className="relative" ref={menuRef}>
            {isEditing ? (
              <div className={clsx(
                'px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl',
                isOwn ? 'message-own rounded-tr-md' : 'message-other rounded-tl-md'
              )}>
                <textarea
                  ref={editInputRef}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full bg-transparent text-xs sm:text-sm text-zinc-100 resize-none focus:outline-none"
                  rows={Math.min(5, editContent.split('\n').length)}
                />
                <div className="flex items-center justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="p-1.5 rounded-lg hover:bg-zinc-700/50 text-zinc-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    disabled={isSavingEdit || !editContent.trim()}
                    className="p-1.5 rounded-lg bg-copper-500/20 text-copper-400 hover:bg-copper-500/30 disabled:opacity-50"
                  >
                    {isSavingEdit ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={clsx(
                  'px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl relative',
                  isOwn
                    ? 'message-own rounded-tr-md'
                    : 'message-other rounded-tl-md'
                )}
              >
                {/* Attachments */}
                {message.attachments && message.attachments.length > 0 && (
                  <div className="mb-2 space-y-2">
                    {message.attachments.map((attachment, idx) => (
                      <div key={idx} className="rounded-lg overflow-hidden">
                        {attachment.type === 'image' ? (
                          <img
                            src={getAttachmentUrl(attachment.url)}
                            alt={attachment.filename}
                            className="max-w-full max-h-96 rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={() => window.open(getAttachmentUrl(attachment.url), '_blank')}
                          />
                        ) : attachment.type === 'video' ? (
                          <video
                            src={getAttachmentUrl(attachment.url)}
                            controls
                            className="max-w-full max-h-96 rounded-lg"
                          >
                            Your browser does not support the video tag.
                          </video>
                        ) : (
                          <div className="flex items-center gap-3 px-4 py-3 bg-zinc-800/50 rounded-lg">
                            <FileAudio className="w-5 h-5 text-copper-500 flex-shrink-0" />
                            <audio 
                              src={getAttachmentUrl(attachment.url)} 
                              controls 
                              className="flex-1 min-w-0"
                              preload="metadata"
                            >
                              Your browser does not support the audio element.
                            </audio>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Pinned indicator */}
                {message.pinned && (
                  <div className="flex items-center gap-1.5 mb-1.5 px-2 py-1 bg-copper-500/10 border border-copper-500/20 rounded-lg">
                    <Pin className="w-3 h-3 text-copper-500 flex-shrink-0" />
                    <span className="text-[10px] text-copper-400 font-medium">Pinned</span>
                    {message.pinnedBy && (
                      <span className="text-[10px] text-zinc-500">by {message.pinnedBy.displayName}</span>
                    )}
                  </div>
                )}
                {message.content && (
                  <p className="text-xs sm:text-sm text-zinc-100 whitespace-pre-wrap break-words leading-relaxed pr-6">
                    {message.content}
                  </p>
                )}

                {/* Menu trigger (appears on hover) */}
                <button
                  ref={menuButtonRef}
                  type="button"
                  onClick={() => setShowMenu(!showMenu)}
                  className={clsx(
                    'absolute top-1 right-1 p-1 rounded-lg transition-all z-10',
                    showMenu
                      ? 'opacity-100 bg-zinc-700/50'
                      : 'opacity-0 group-hover:opacity-100 hover:bg-zinc-700/50'
                  )}
                >
                  <MoreHorizontal className="w-4 h-4 text-zinc-400" />
                </button>
              </div>
            )}

            {/* Context Menu */}
            {showMenu && !isEditing && (
              <div
                ref={menuRef}
                className={clsx(
                  'absolute w-40 surface-elevated rounded-xl py-1 shadow-xl z-50 animate-fade-in',
                  isOwn 
                    ? 'top-8 right-1' 
                    : 'top-8 left-1'
                )}
              >
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="w-full flex items-center gap-3 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800/50 transition-colors"
                >
                  <Copy className="w-4 h-4" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={handleReply}
                  className="w-full flex items-center gap-3 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800/50 transition-colors"
                >
                  <Reply className="w-4 h-4" />
                  Reply
                </button>
                {message.senderId && !isOwn && (
                  <button
                    type="button"
                    onClick={async () => {
                      const senderId = message.senderId?._id;
                      if (!senderId) return;
                      
                      try {
                        // Get user profile to get username
                        const profileResponse = await api.getPublicProfile(senderId);
                        const profile = profileResponse.data;
                        if (profile) {
                          const profileLink = `${window.location.origin}/u/${profile.username || senderId}`;
                          onShareProfile?.(profileLink + ' ');
                          setShowMenu(false);
                          toast.success('Profile link added', 'Profile link inserted into message');
                        }
                      } catch (error) {
                        // Fallback to userId if username not available
                        const profileLink = `${window.location.origin}/u/${senderId}`;
                        onShareProfile?.(profileLink + ' ');
                        setShowMenu(false);
                        toast.success('Profile link added', 'Profile link inserted into message');
                      }
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800/50 transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    Share Profile
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800/50 transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                    Edit
                  </button>
                )}
                {currentUserIsAdmin && (
                  <>
                    <div className="h-px bg-zinc-800/50 my-1" />
                    {message.pinned ? (
                      <button
                        type="button"
                        onClick={handleUnpinMessage}
                        disabled={isPinning}
                        className="w-full flex items-center gap-3 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800/50 transition-colors disabled:opacity-50"
                      >
                        {isPinning ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <PinOff className="w-4 h-4" />
                        )}
                        Unpin
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handlePinMessage}
                        disabled={isPinning}
                        className="w-full flex items-center gap-3 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800/50 transition-colors disabled:opacity-50"
                      >
                        {isPinning ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Pin className="w-4 h-4" />
                        )}
                        Pin
                      </button>
                    )}
                  </>
                )}
                {canDelete && (
                  <>
                    <div className="h-px bg-zinc-800/50 my-1" />
                    <button
                      type="button"
                      onClick={() => {
                        setShowDeleteConfirm(true);
                        setShowMenu(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Timestamp & Status */}
          <div className={clsx('flex items-center gap-2 px-1', isOwn ? 'justify-end' : 'justify-start')}>
            <span className="text-[10px] sm:text-[11px] text-zinc-600">
              {format(new Date(message.createdAt), 'HH:mm')}
            </span>
            {message.editedAt && (
              <span className="text-[10px] sm:text-[11px] text-zinc-600">(edited)</span>
            )}
            {isOwn && (
              <CheckCheck className="w-3 sm:w-3.5 h-3 sm:h-3.5 text-copper-500/70" />
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowDeleteConfirm(false)}
          />
          <div className="relative surface-elevated rounded-2xl p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-lg font-semibold text-zinc-100 mb-2">Delete Message</h3>
            <p className="text-sm text-zinc-400 mb-6">
              Are you sure you want to delete this message? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 px-4 py-2.5 rounded-xl font-medium bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteMessage}
                disabled={isDeleting}
                className="flex-1 px-4 py-2.5 rounded-xl font-medium bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors flex items-center justify-center gap-2"
              >
                {isDeleting ? (
                  <div className="w-4 h-4 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin" />
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Profile Modal (for regular users) */}
      {showUserModal && selectedUserId && (
        <UserProfileModal
          userId={selectedUserId}
          isOpen={showUserModal}
          onClose={() => {
            setShowUserModal(false);
            setSelectedUserId(null);
          }}
          onStartDM={handleStartDM}
        />
      )}

      {/* Admin User Info Modal */}
      {showAdminUserModal && message.senderId && (
        <UserInfoModal
          user={message.senderId as unknown as User}
          onClose={() => setShowAdminUserModal(false)}
          onStartDM={handleStartDM}
        />
      )}
    </>
  );
}

function SystemMessage({ message }: { message: Message }) {
  return (
    <div className="flex justify-center my-4">
      <div className="message-system rounded-full px-3 sm:px-4 py-1.5 sm:py-2 flex items-center gap-2 text-xs sm:text-sm">
        <AlertCircle className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
        <span>{message.content}</span>
      </div>
    </div>
  );
}

// User Info Modal Component for admins
function UserInfoModal({ user, onClose, onStartDM }: { user: User; onClose: () => void; onStartDM?: (userId: string) => void }) {
  const { user: currentUser } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [fullUser, setFullUser] = useState<User | null>(null);
  const canDM = onStartDM && user._id !== currentUser?._id;

  useEffect(() => {
    const loadUser = async () => {
      setIsLoading(true);
      try {
        const response = await api.getUserById(user._id);
        if (response.data) {
          setFullUser(response.data);
        }
      } catch (error) {
        console.error('Failed to load user:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadUser();
  }, [user._id]);

  const handleAction = async (action: string) => {
    // Navigate to admin users page with this user selected
    window.location.href = `/admin/users?userId=${user._id}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative surface-elevated rounded-2xl p-6 w-full max-w-sm animate-slide-up">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg hover:bg-zinc-800 text-zinc-400"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-4 mb-6">
          <div className={clsx(
            'avatar w-14 h-14 text-xl',
            fullUser?.role === 'ADMIN' ? 'avatar-admin' : 'avatar-copper'
          )}>
            {user.displayName?.charAt(0).toUpperCase() || '?'}
          </div>
          <div>
            <h3 className="text-lg font-semibold text-zinc-100">{user.displayName}</h3>
            {fullUser && (
              <div className="flex items-center gap-2 mt-1">
                {fullUser.role === 'ADMIN' && (
                  <span className="badge badge-admin text-[10px]">ADMIN</span>
                )}
                <span className={clsx(
                  'badge text-[10px]',
                  fullUser.status === 'active' ? 'badge-success' :
                  fullUser.status === 'banned' ? 'badge-danger' : 'badge-warning'
                )}>
                  {fullUser.status?.toUpperCase()}
                </span>
              </div>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="py-8 flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-copper-500/30 border-t-copper-500 rounded-full animate-spin" />
          </div>
        ) : fullUser ? (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Email</label>
              <p className="text-sm text-zinc-300 mt-1">{fullUser.email}</p>
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">User ID</label>
              <p className="text-xs text-zinc-400 font-mono mt-1">{fullUser._id}</p>
            </div>
            {fullUser.statusReason && (
              <div>
                <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Status Reason</label>
                <p className="text-sm text-zinc-300 mt-1">{fullUser.statusReason}</p>
              </div>
            )}
            {fullUser.statusExpiresAt && (
              <div>
                <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Status Expires</label>
                <p className="text-sm text-zinc-300 mt-1">{new Date(fullUser.statusExpiresAt).toLocaleString()}</p>
              </div>
            )}

            <div className="pt-4 border-t border-zinc-800/50 space-y-2">
              {canDM && (
                <button
                  type="button"
                  onClick={() => {
                    if (onStartDM) {
                      onStartDM(user._id);
                    }
                    onClose();
                  }}
                  className="w-full px-4 py-2.5 rounded-xl font-medium bg-copper-500/20 text-copper-400 hover:bg-copper-500/30 transition-colors flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  Send Message
                </button>
              )}
              <button
                type="button"
                onClick={() => handleAction('manage')}
                className="w-full px-4 py-2.5 rounded-xl font-medium bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 transition-colors flex items-center justify-center gap-2"
              >
                <Shield className="w-4 h-4" />
                Manage User
              </button>
            </div>
          </div>
        ) : (
          <p className="text-zinc-500 text-center py-4">Failed to load user info</p>
        )}
      </div>
    </div>
  );
}
