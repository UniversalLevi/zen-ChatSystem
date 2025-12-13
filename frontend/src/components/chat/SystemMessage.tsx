'use client';

import { Message } from '@/types';
import { AlertCircle, Lock, UserMinus, UserPlus, Clock } from 'lucide-react';
import { clsx } from 'clsx';

interface SystemMessageProps {
  message: Message;
}

export function SystemMessage({ message }: SystemMessageProps) {
  const getIcon = () => {
    const content = message.content.toLowerCase();
    
    if (content.includes('locked')) {
      return <Lock className="w-4 h-4" />;
    }
    if (content.includes('muted') || content.includes('banned')) {
      return <UserMinus className="w-4 h-4" />;
    }
    if (content.includes('joined')) {
      return <UserPlus className="w-4 h-4" />;
    }
    if (content.includes('session')) {
      return <Clock className="w-4 h-4" />;
    }
    return <AlertCircle className="w-4 h-4" />;
  };

  const getStyle = () => {
    const content = message.content.toLowerCase();
    
    if (content.includes('locked') || content.includes('banned')) {
      return 'bg-red-500/10 text-red-400 border-red-500/20';
    }
    if (content.includes('muted')) {
      return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
    }
    if (content.includes('started')) {
      return 'bg-green-500/10 text-green-400 border-green-500/20';
    }
    return 'bg-white/5 text-white/50 border-white/10';
  };

  return (
    <div className="flex justify-center my-4">
      <div
        className={clsx(
          'flex items-center gap-2 px-4 py-2 rounded-full text-sm border',
          getStyle()
        )}
      >
        {getIcon()}
        <span>{message.content}</span>
      </div>
    </div>
  );
}

