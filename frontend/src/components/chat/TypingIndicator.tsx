'use client';

import { useChatStore } from '@/stores/chatStore';
import { useAuthStore } from '@/stores/authStore';

interface TypingIndicatorProps {
  roomId: string;
}

export function TypingIndicator({ roomId }: TypingIndicatorProps) {
  const { typingUsers } = useChatStore();
  const { user } = useAuthStore();
  const currentUserId = user?._id;

  const usersTyping = Array.from(typingUsers.entries())
    .filter(([key]) => key.startsWith(`${roomId}:`))
    .map(([, value]) => value)
    .filter((typingUser) => typingUser.userId !== currentUserId); // Filter out current user

  if (usersTyping.length === 0) {
    return null;
  }

  const getTypingText = () => {
    if (usersTyping.length === 1) {
      return `${usersTyping[0].displayName} is typing`;
    }
    if (usersTyping.length === 2) {
      return `${usersTyping[0].displayName} and ${usersTyping[1].displayName} are typing`;
    }
    return 'Several people are typing';
  };

  return (
    <div className="flex items-center gap-3 px-4 py-3 animate-fade-in">
      <div className="typing-dots">
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </div>
      <span className="text-sm text-zinc-500">{getTypingText()}</span>
    </div>
  );
}
