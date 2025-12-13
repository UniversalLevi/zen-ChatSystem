'use client';

import { useChatStore } from '@/stores/chatStore';
import { useAuthStore } from '@/stores/authStore';
import {
  Hash,
  Users,
  Shield,
  GraduationCap,
  Lock,
  Eye,
  MoreHorizontal,
  Search,
  Phone,
  Video,
  Info,
} from 'lucide-react';
import { useState } from 'react';

export function ChatHeader() {
  const { currentRoom } = useChatStore();
  const { user } = useAuthStore();
  const [showSearch, setShowSearch] = useState(false);

  if (!currentRoom) {
    return (
      <div className="h-[72px] surface border-b border-zinc-800/50 flex items-center px-6">
        <p className="text-zinc-500">Select a conversation to begin</p>
      </div>
    );
  }

  const getRoomIcon = () => {
    switch (currentRoom.type) {
      case 'public':
        return <Hash className="w-5 h-5" />;
      case 'user_dm':
        return <Users className="w-5 h-5" />;
      case 'admin_dm':
        return <Shield className="w-5 h-5" />;
      case 'mentorship':
        return <GraduationCap className="w-5 h-5" />;
      case 'admin_internal':
        return <Shield className="w-5 h-5" />;
      default:
        return <Hash className="w-5 h-5" />;
    }
  };

  const getRoomName = () => {
    switch (currentRoom.type) {
      case 'public':
        return 'Public Chat';
      case 'admin_internal':
        return 'Admin Channel';
      case 'mentorship':
        return 'Mentorship Session';
      default:
        return 'Direct Message';
    }
  };

  const getRoomDescription = () => {
    switch (currentRoom.type) {
      case 'public':
        return 'Open to everyone';
      case 'admin_internal':
        return 'Admin-only discussion';
      case 'mentorship':
        return 'Private mentorship session';
      default:
        return 'Private conversation';
    }
  };

  return (
    <div className="h-[72px] surface border-b border-zinc-800/50 flex items-center justify-between px-6">
      <div className="flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl surface flex items-center justify-center text-zinc-400">
          {getRoomIcon()}
        </div>
        <div>
          <div className="flex items-center gap-3">
            <h2 className="font-semibold text-zinc-100">{getRoomName()}</h2>
            {currentRoom.isLocked && (
              <span className="badge badge-warning flex items-center gap-1.5">
                <Lock className="w-3 h-3" />
                Locked
              </span>
            )}
            {currentRoom.isMonitored && user?.role === 'ADMIN' && (
              <span className="badge badge-admin flex items-center gap-1.5">
                <Eye className="w-3 h-3" />
                Monitored
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-500">{getRoomDescription()}</p>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setShowSearch(!showSearch)}
          className="p-2.5 rounded-xl hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-300 transition-colors"
        >
          <Search className="w-5 h-5" />
        </button>
        <button className="p-2.5 rounded-xl hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-300 transition-colors">
          <Info className="w-5 h-5" />
        </button>
        <button className="p-2.5 rounded-xl hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-300 transition-colors">
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
