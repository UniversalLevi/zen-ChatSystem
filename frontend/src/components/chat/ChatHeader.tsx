'use client';

import { useChatStore } from '@/stores/chatStore';
import { useAuthStore } from '@/stores/authStore';
import { useState, useRef, useEffect } from 'react';
import { toast } from '@/stores/toastStore';
import { api } from '@/lib/api';
import { getAttachmentUrl } from '@/lib/utils';
import {
  Hash,
  Users,
  Shield,
  GraduationCap,
  Lock,
  Eye,
  MoreHorizontal,
  Search,
  Info,
  X,
  Copy,
  ArrowDown,
  Unlock,
  Trash2,
} from 'lucide-react';
import { clsx } from 'clsx';

interface ChatHeaderProps {
  onScrollToMessage?: (messageId: string) => void;
}

export function ChatHeader({ onScrollToMessage }: ChatHeaderProps) {
  const { currentRoom, messages, rooms, loadRooms } = useChatStore();
  const { user } = useAuthStore();
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [showRoomInfo, setShowRoomInfo] = useState(false);
  const [isLocking, setIsLocking] = useState(false);
  const [lockReason, setLockReason] = useState('');
  const [showLockModal, setShowLockModal] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search input when opened
  useEffect(() => {
    if (showSearch && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [showSearch]);

  // Search results
  const searchResults = searchQuery.trim()
    ? messages.filter((m) =>
        m.content.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  if (!currentRoom) {
    return (
      <div className="h-[72px] surface border-b border-zinc-800/50 flex items-center px-4 sm:px-6">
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
    // Use stored name if available
    if (currentRoom.name) {
      return currentRoom.name;
    }
    // Fallback for rooms without a name field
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

  const handleCopyRoomId = () => {
    navigator.clipboard.writeText(currentRoom._id);
    toast.success('Copied', 'Room ID copied to clipboard');
    setShowMenu(false);
  };

  const handleJumpToMessage = (messageId: string) => {
    if (onScrollToMessage) {
      onScrollToMessage(messageId);
      setShowSearch(false);
      setSearchQuery('');
    }
  };

  const handleLockRoom = async () => {
    if (!lockReason.trim()) {
      toast.error('Error', 'Please provide a reason');
      return;
    }
    setIsLocking(true);
    try {
      await api.lockRoom(currentRoom._id, lockReason);
      toast.success('Locked', 'Room has been locked');
      setShowLockModal(false);
      setLockReason('');
      loadRooms();
    } catch (error) {
      toast.error('Error', 'Failed to lock room');
    } finally {
      setIsLocking(false);
    }
  };

  const handleUnlockRoom = async () => {
    setIsLocking(true);
    try {
      await api.unlockRoom(currentRoom._id);
      toast.success('Unlocked', 'Room has been unlocked');
      loadRooms();
    } catch (error) {
      toast.error('Error', 'Failed to unlock room');
    } finally {
      setIsLocking(false);
    }
    setShowMenu(false);
  };

  // Get unique participants - combine room participants and message senders
  const allParticipants = (() => {
    const participantMap = new Map<string, { _id: string; displayName: string; role?: string; profilePicture?: string }>();
    
    // Add room participants if available
    if (currentRoom.participants && Array.isArray(currentRoom.participants)) {
      currentRoom.participants.forEach((p: any) => {
        if (p && p._id) {
          participantMap.set(p._id, {
            _id: p._id,
            displayName: p.displayName || 'Unknown',
            role: p.role,
            profilePicture: p.profilePicture,
          });
        }
      });
    }
    
    // Add message senders
    messages.forEach((m) => {
      if (m.senderId && m.messageType === 'user') {
        participantMap.set(m.senderId._id, {
          _id: m.senderId._id,
          displayName: m.senderId.displayName || 'Unknown',
          role: m.senderRole,
          profilePicture: m.senderId.profilePicture,
        });
      }
    });
    
    return Array.from(participantMap.values());
  })();

  const isAdmin = user?.role === 'ADMIN';

  return (
    <>
      <div className="h-[72px] surface border-b border-zinc-800/50 flex items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="hidden sm:flex w-11 h-11 rounded-xl surface items-center justify-center text-zinc-400 flex-shrink-0">
            {getRoomIcon()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h2 className="font-semibold text-zinc-100 truncate">{getRoomName()}</h2>
              {currentRoom.isLocked && (
                <span className="badge badge-warning flex items-center gap-1 text-[10px] sm:text-xs">
                  <Lock className="w-3 h-3" />
                  <span className="hidden sm:inline">Locked</span>
                </span>
              )}
              {currentRoom.isMonitored && isAdmin && (
                <span className="badge badge-admin flex items-center gap-1 text-[10px] sm:text-xs">
                  <Eye className="w-3 h-3" />
                  <span className="hidden sm:inline">Monitored</span>
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 truncate">{getRoomDescription()}</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSearch(!showSearch)}
            className={clsx(
              'p-2 sm:p-2.5 rounded-xl transition-colors',
              showSearch 
                ? 'bg-copper-500/20 text-copper-400' 
                : 'hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-300'
            )}
            title="Search messages"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setShowRoomInfo(true)}
            className="p-2 sm:p-2.5 rounded-xl hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-300 transition-colors"
            title="Room info"
          >
            <Info className="w-5 h-5" />
          </button>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setShowMenu(!showMenu)}
              className={clsx(
                'p-2 sm:p-2.5 rounded-xl transition-colors',
                showMenu 
                  ? 'bg-zinc-800/50 text-zinc-300' 
                  : 'hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-300'
              )}
              title="More options"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>

            {/* Dropdown Menu */}
            {showMenu && (
              <div className="absolute right-0 top-full mt-2 w-48 surface-elevated rounded-xl py-1 shadow-xl z-50 animate-fade-in">
                <button
                  type="button"
                  onClick={handleCopyRoomId}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800/50 transition-colors"
                >
                  <Copy className="w-4 h-4" />
                  Copy Room ID
                </button>
                {isAdmin && (
                  <>
                    <div className="h-px bg-zinc-800/50 my-1" />
                    {currentRoom.isLocked ? (
                      <button
                        type="button"
                        onClick={handleUnlockRoom}
                        disabled={isLocking}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-green-400 hover:bg-green-500/10 transition-colors"
                      >
                        <Unlock className="w-4 h-4" />
                        Unlock Room
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowLockModal(true);
                          setShowMenu(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-amber-400 hover:bg-amber-500/10 transition-colors"
                      >
                        <Lock className="w-4 h-4" />
                        Lock Room
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search Panel */}
      {showSearch && (
        <div className="surface border-b border-zinc-800/50 p-4 animate-slide-down">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search in this conversation..."
              className="w-full pl-10 pr-10 py-2.5 rounded-xl input-field text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {searchQuery && (
            <div className="mt-3">
              <p className="text-xs text-zinc-500">
                {searchResults.length} message{searchResults.length !== 1 ? 's' : ''} found
              </p>
              {searchResults.length > 0 && (
                <div className="mt-2 max-h-40 overflow-y-auto space-y-1">
                  {searchResults.slice(0, 10).map((msg) => (
                    <button
                      key={msg._id}
                      type="button"
                      onClick={() => handleJumpToMessage(msg._id)}
                      className="w-full p-2 rounded-lg bg-zinc-800/30 text-sm text-zinc-300 text-left hover:bg-zinc-800/50 flex items-center gap-2"
                    >
                      <ArrowDown className="w-3.5 h-3.5 text-copper-500 flex-shrink-0" />
                      <span className="truncate">
                        <span className="text-copper-500 font-medium">
                          {msg.senderId?.displayName || 'Unknown'}:
                        </span>{' '}
                        {msg.content}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Room Info Modal */}
      {showRoomInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowRoomInfo(false)}
          />
          <div className="relative surface-elevated rounded-2xl p-6 w-full max-w-md animate-slide-up max-h-[80vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setShowRoomInfo(false)}
              className="absolute top-4 right-4 p-2 rounded-lg hover:bg-zinc-800 text-zinc-400"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-4 mb-6">
              <div className="w-14 h-14 rounded-xl surface flex items-center justify-center text-zinc-400">
                {getRoomIcon()}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-zinc-100">{getRoomName()}</h3>
                <p className="text-sm text-zinc-500">{getRoomDescription()}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  Room ID
                </label>
                <p className="text-sm text-zinc-300 font-mono mt-1 break-all">{currentRoom._id}</p>
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  Type
                </label>
                <p className="text-sm text-zinc-300 mt-1 capitalize">{currentRoom.type.replace('_', ' ')}</p>
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  Status
                </label>
                <div className="flex items-center gap-2 mt-1">
                  {currentRoom.isLocked ? (
                    <span className="badge badge-warning">Locked</span>
                  ) : (
                    <span className="badge badge-success">Active</span>
                  )}
                  {currentRoom.isMonitored && (
                    <span className="badge badge-admin">Monitored</span>
                  )}
                </div>
                {currentRoom.isLocked && currentRoom.lockReason && (
                  <p className="text-xs text-zinc-500 mt-2">
                    Reason: {currentRoom.lockReason}
                  </p>
                )}
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  Messages
                </label>
                <p className="text-sm text-zinc-300 mt-1">{messages.length} messages</p>
              </div>

              {/* All Participants */}
              <div>
                <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  Participants ({allParticipants.length})
                </label>
                <div className="mt-2 space-y-2 max-h-48 overflow-y-auto">
                  {allParticipants.length > 0 ? (
                    allParticipants.map((participant) => (
                      <div key={participant._id} className="flex items-center gap-2 p-2 rounded-lg bg-zinc-800/30">
                        {participant.profilePicture ? (
                          <img
                            src={getAttachmentUrl(participant.profilePicture)}
                            alt={participant.displayName}
                            className="w-7 h-7 rounded-full object-cover"
                          />
                        ) : (
                          <div className={clsx(
                            'avatar w-7 h-7 text-xs',
                            participant.role === 'ADMIN' ? 'avatar-admin' : 'avatar-copper'
                          )}>
                            {participant.displayName?.charAt(0).toUpperCase() || '?'}
                          </div>
                        )}
                        <span className="text-sm text-zinc-300 flex-1">{participant.displayName}</span>
                        {participant.role === 'ADMIN' && (
                          <span className="badge badge-admin text-[9px]">ADMIN</span>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-zinc-500">No participants yet</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lock Room Modal */}
      {showLockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowLockModal(false)} />
          <div className="relative surface-elevated rounded-2xl p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-lg font-semibold text-zinc-100 mb-4 flex items-center gap-2">
              <Lock className="w-5 h-5 text-amber-400" />
              Lock Room
            </h3>
            <p className="text-sm text-zinc-400 mb-4">
              Provide a reason for locking this room. Users won't be able to send messages.
            </p>
            <textarea
              value={lockReason}
              onChange={(e) => setLockReason(e.target.value)}
              placeholder="Reason for locking..."
              className="w-full p-3 rounded-xl surface text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-amber-500/30 resize-none mb-4"
              rows={3}
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowLockModal(false)}
                className="flex-1 px-4 py-2.5 rounded-xl font-medium bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleLockRoom}
                disabled={isLocking || !lockReason.trim()}
                className="flex-1 px-4 py-2.5 rounded-xl font-medium bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLocking ? (
                  <div className="w-4 h-4 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    Lock
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
