'use client';

import { Message } from '@/types';
import { clsx } from 'clsx';
import { format, isToday, isYesterday } from 'date-fns';
import { Shield, Reply, Forward, AlertCircle, Check, CheckCheck } from 'lucide-react';

interface MessageListProps {
  messages: Message[];
  currentUserId: string;
}

export function MessageList({ messages, currentUserId }: MessageListProps) {
  // Group messages by date
  const groupedMessages: { date: string; messages: Message[] }[] = [];
  let currentDate = '';

  messages.forEach((message) => {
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
                <MessageBubble
                  key={message._id}
                  message={message}
                  isOwn={isOwn}
                  showAvatar={showAvatar}
                  isGrouped={!showAvatar && !isOwn}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function MessageBubble({
  message,
  isOwn,
  showAvatar,
  isGrouped,
}: {
  message: Message;
  isOwn: boolean;
  showAvatar: boolean;
  isGrouped: boolean;
}) {
  const senderName = message.senderDisplayOverride || message.senderId?.displayName || 'Unknown';
  const isAdmin = message.senderRole === 'ADMIN';
  const hasReply = !!message.replyTo;
  const isForwarded = !!message.forwardedFrom;

  return (
    <div
      className={clsx(
        'flex gap-3 message-bubble',
        isOwn ? 'flex-row-reverse' : 'flex-row',
        isGrouped && !isOwn && 'pl-11'
      )}
    >
      {/* Avatar */}
      {!isOwn && (
        <div className="flex-shrink-0 w-8">
          {showAvatar && (
            <div
              className={clsx(
                'avatar w-8 h-8 text-sm',
                isAdmin ? 'avatar-admin' : 'avatar-copper'
              )}
            >
              {senderName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      )}

      {/* Message Content */}
      <div className={clsx('max-w-[65%] space-y-1', isOwn ? 'items-end' : 'items-start')}>
        {/* Sender Name & Badge */}
        {showAvatar && !isOwn && (
          <div className="flex items-center gap-2 px-1 mb-1">
            <span className="text-sm font-medium text-zinc-300">{senderName}</span>
            {isAdmin && (
              <span className="badge badge-admin text-[10px]">
                ADMIN
              </span>
            )}
          </div>
        )}

        {/* Reply Preview */}
        {hasReply && (
          <div className="flex items-center gap-2 px-3 py-2 surface rounded-xl text-sm mb-1 border-l-2 border-copper-500/50">
            <Reply className="w-3 h-3 text-zinc-500" />
            <span className="text-zinc-500 truncate">
              {message.replyTo?.senderId?.displayName}: {message.replyTo?.content?.slice(0, 40)}...
            </span>
          </div>
        )}

        {/* Forwarded Label */}
        {isForwarded && (
          <div className="flex items-center gap-1.5 px-1 text-xs text-zinc-500 mb-1">
            <Forward className="w-3 h-3" />
            <span>Forwarded from {message.forwardedFrom?.originalSenderName}</span>
          </div>
        )}

        {/* Bubble */}
        <div
          className={clsx(
            'px-4 py-2.5 rounded-2xl',
            isOwn
              ? 'message-own rounded-tr-md'
              : 'message-other rounded-tl-md'
          )}
        >
          <p className="text-sm text-zinc-100 whitespace-pre-wrap break-words leading-relaxed">
            {message.content}
          </p>
        </div>

        {/* Timestamp & Status */}
        <div className={clsx('flex items-center gap-2 px-1', isOwn ? 'justify-end' : 'justify-start')}>
          <span className="text-[11px] text-zinc-600">
            {format(new Date(message.createdAt), 'HH:mm')}
          </span>
          {message.editedAt && (
            <span className="text-[11px] text-zinc-600">(edited)</span>
          )}
          {isOwn && (
            <CheckCheck className="w-3.5 h-3.5 text-copper-500/70" />
          )}
        </div>
      </div>
    </div>
  );
}

function SystemMessage({ message }: { message: Message }) {
  return (
    <div className="flex justify-center my-4">
      <div className="message-system rounded-full px-4 py-2 flex items-center gap-2 text-sm">
        <AlertCircle className="w-4 h-4" />
        <span>{message.content}</span>
      </div>
    </div>
  );
}
