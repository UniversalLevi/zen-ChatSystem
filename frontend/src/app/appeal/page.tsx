'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import {
  ArrowLeft,
  Send,
  AlertTriangle,
  Clock,
  Ban,
  MessageSquare,
  Info,
} from 'lucide-react';
import { clsx } from 'clsx';

interface AppealMessage {
  id: string;
  content: string;
  isUser: boolean;
  timestamp: Date;
}

const MAX_APPEAL_MESSAGES = 3;

export default function AppealPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [messages, setMessages] = useState<AppealMessage[]>([]);
  const [content, setContent] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [appealSubmitted, setAppealSubmitted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading && !isAuthenticated) {
      router.push('/auth/login');
    }
  }, [mounted, isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Check if user can appeal (soft ban or timeout > 1 day)
  const canAppeal = (() => {
    if (!user) return false;
    if (user.status === 'active') return false;
    if (user.status === 'banned' && user.banType === 'soft') return true;
    if (user.status === 'timed_out' && user.statusExpiresAt) {
      const expiresAt = new Date(user.statusExpiresAt);
      const now = new Date();
      const hoursRemaining = (expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60);
      return hoursRemaining > 24;
    }
    return false;
  })();

  const userMessageCount = messages.filter((m) => m.isUser).length;
  const canSendMore = userMessageCount < MAX_APPEAL_MESSAGES;

  const handleSend = async () => {
    if (!content.trim() || isSending || !canSendMore) return;

    const newMessage: AppealMessage = {
      id: `msg-${Date.now()}`,
      content: content.trim(),
      isUser: true,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, newMessage]);
    setContent('');
    setIsSending(true);

    // Simulate sending to backend
    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      
      // Add auto-response
      const responseMessage: AppealMessage = {
        id: `msg-${Date.now()}-response`,
        content: userMessageCount === 0
          ? 'Thank you for your appeal. An administrator will review your case shortly. You can provide up to 2 more messages with additional context.'
          : userMessageCount === 1
          ? 'Your message has been recorded. You can send one more message if needed.'
          : 'This is your final message. An administrator will review all your messages and respond via email or in-app notification.',
        isUser: false,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, responseMessage]);

      if (userMessageCount + 1 >= MAX_APPEAL_MESSAGES) {
        setAppealSubmitted(true);
        toast.success('Appeal submitted', 'An administrator will review your case');
      }
    } catch (error) {
      toast.error('Failed to send', 'Please try again');
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!mounted || isLoading || !isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-xl bg-copper-500/20 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-copper-500/30 border-t-copper-500 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  // If user can't appeal, redirect to chat
  if (!canAppeal && user.status === 'active') {
    router.push('/chat');
    return null;
  }

  // If user can't appeal due to restrictions not qualifying
  if (!canAppeal) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="gradient-blur gradient-blur-1 opacity-50" />
        <div className="gradient-blur gradient-blur-2 opacity-50" />
        
        <div className="relative z-10 surface-elevated rounded-2xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/20 flex items-center justify-center mx-auto mb-6">
            <Info className="w-8 h-8 text-amber-400" />
          </div>
          <h1 className="text-xl font-bold text-zinc-100 mb-2">Appeal Not Available</h1>
          <p className="text-zinc-400 mb-6">
            Appeals are only available for soft bans or timeouts longer than 24 hours.
          </p>
          <button
            type="button"
            onClick={() => router.push('/chat')}
            className="px-6 py-3 rounded-xl font-medium bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 transition-colors"
          >
            Back to Chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col relative">
      <div className="gradient-blur gradient-blur-1 opacity-30" />
      <div className="gradient-blur gradient-blur-2 opacity-30" />

      {/* Header */}
      <header className="relative z-10 h-16 surface border-b border-zinc-800/50 flex items-center px-4 sm:px-6">
        <button
          type="button"
          onClick={() => router.push('/chat')}
          className="p-2 rounded-xl hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-300 transition-colors mr-4"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
            {user.status === 'banned' ? (
              <Ban className="w-5 h-5 text-amber-400" />
            ) : (
              <Clock className="w-5 h-5 text-amber-400" />
            )}
          </div>
          <div>
            <h1 className="font-semibold text-zinc-100">Appeal Center</h1>
            <p className="text-xs text-zinc-500">
              {MAX_APPEAL_MESSAGES - userMessageCount} message{MAX_APPEAL_MESSAGES - userMessageCount !== 1 ? 's' : ''} remaining
            </p>
          </div>
        </div>
      </header>

      {/* Status Info */}
      <div className="relative z-10 p-4 sm:p-6 border-b border-zinc-800/50 surface">
        <div className={clsx(
          'rounded-xl p-4 flex items-start gap-3',
          user.status === 'banned'
            ? 'bg-red-500/10 border border-red-500/20'
            : 'bg-amber-500/10 border border-amber-500/20'
        )}>
          <AlertTriangle className={clsx(
            'w-5 h-5 flex-shrink-0 mt-0.5',
            user.status === 'banned' ? 'text-red-400' : 'text-amber-400'
          )} />
          <div>
            <h3 className={clsx(
              'font-semibold',
              user.status === 'banned' ? 'text-red-400' : 'text-amber-400'
            )}>
              {user.status === 'banned' ? 'Soft Ban' : 'Timeout'} Appeal
            </h3>
            <p className="text-sm text-zinc-400 mt-1">
              {user.statusReason || 'No reason provided'}
            </p>
            {user.statusExpiresAt && (
              <p className="text-xs text-zinc-500 mt-1">
                Expires: {new Date(user.statusExpiresAt).toLocaleString()}
              </p>
            )}
            <p className="text-xs text-zinc-500 mt-2">
              You can send up to {MAX_APPEAL_MESSAGES} messages to explain your case. An administrator will review and respond.
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 relative z-10">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <MessageSquare className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <p className="text-zinc-500">Start your appeal by sending a message</p>
              <p className="text-xs text-zinc-600 mt-1">Be polite and provide context</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4 max-w-2xl mx-auto">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={clsx(
                  'flex',
                  msg.isUser ? 'justify-end' : 'justify-start'
                )}
              >
                <div
                  className={clsx(
                    'max-w-[80%] px-4 py-3 rounded-2xl',
                    msg.isUser
                      ? 'message-own rounded-tr-md'
                      : 'message-other rounded-tl-md'
                  )}
                >
                  <p className="text-sm text-zinc-100 whitespace-pre-wrap">
                    {msg.content}
                  </p>
                  <p className="text-[10px] text-zinc-500 mt-1">
                    {msg.timestamp.toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Input */}
      <div className="relative z-10 p-4 sm:p-5 border-t border-zinc-800/50 surface">
        {appealSubmitted ? (
          <div className="text-center py-4">
            <p className="text-zinc-400">
              Your appeal has been submitted. You will be notified when an administrator responds.
            </p>
            <button
              type="button"
              onClick={() => router.push('/chat')}
              className="mt-4 px-6 py-2.5 rounded-xl font-medium bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 transition-colors"
            >
              Return to Chat
            </button>
          </div>
        ) : canSendMore ? (
          <div className="flex items-end gap-3 max-w-2xl mx-auto">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Explain your situation..."
              rows={1}
              className="flex-1 px-4 py-3 rounded-2xl resize-none surface text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-copper-500/30 transition-all"
              style={{ minHeight: '48px', maxHeight: '120px' }}
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={!content.trim() || isSending}
              className={clsx(
                'p-3 rounded-xl transition-all',
                content.trim() && !isSending
                  ? 'bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 shadow-lg shadow-copper-500/20'
                  : 'surface text-zinc-600 cursor-not-allowed'
              )}
            >
              {isSending ? (
                <div className="w-5 h-5 border-2 border-charcoal-950/30 border-t-charcoal-950 rounded-full animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </button>
          </div>
        ) : (
          <div className="text-center py-4 text-zinc-500">
            <p>You have used all your appeal messages.</p>
          </div>
        )}
      </div>
    </div>
  );
}

