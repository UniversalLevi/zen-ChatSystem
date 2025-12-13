'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { ChatRoom } from '@/types';
import { clsx } from 'clsx';
import {
  MessageSquare,
  Users,
  Shield,
  GraduationCap,
  Hash,
  LogOut,
  Settings,
  Search,
  Plus,
  Lock,
  ChevronDown,
  Sparkles,
} from 'lucide-react';

export function ChatSidebar() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { rooms, currentRoom, setCurrentRoom } = useChatStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    public: true,
    direct: true,
    mentorship: true,
    admin: true,
  });

  const isAdmin = user?.role === 'ADMIN';

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const getRoomIcon = (room: ChatRoom) => {
    switch (room.type) {
      case 'public':
        return <Hash className="w-4 h-4" />;
      case 'user_dm':
        return <Users className="w-4 h-4" />;
      case 'admin_dm':
        return <Shield className="w-4 h-4" />;
      case 'mentorship':
        return <GraduationCap className="w-4 h-4" />;
      case 'admin_internal':
        return <Shield className="w-4 h-4" />;
      default:
        return <MessageSquare className="w-4 h-4" />;
    }
  };

  const getRoomName = (room: ChatRoom) => {
    switch (room.type) {
      case 'public':
        return 'Public Chat';
      case 'admin_internal':
        return 'Admin Channel';
      default:
        return room.roomKey.split(':').pop() || 'Chat';
    }
  };

  const filteredRooms = rooms.filter((room) => {
    if (!searchQuery) return true;
    return getRoomName(room).toLowerCase().includes(searchQuery.toLowerCase());
  });

  const publicRooms = filteredRooms.filter((r) => r.type === 'public');
  const dmRooms = filteredRooms.filter((r) => r.type === 'user_dm' || r.type === 'admin_dm');
  const mentorshipRooms = filteredRooms.filter((r) => r.type === 'mentorship');
  const adminRooms = filteredRooms.filter((r) => r.type === 'admin_internal');

  return (
    <div className="w-72 surface border-r border-zinc-800/50 flex flex-col h-screen">
      {/* Header */}
      <div className="p-5 border-b border-zinc-800/50">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center shadow-glow-copper">
              <MessageSquare className="w-5 h-5 text-charcoal-950" />
            </div>
            <div>
              <h1 className="font-semibold text-zinc-100">ZEN</h1>
              <p className="text-xs text-zinc-500">{user?.displayName}</p>
            </div>
          </div>
          {isAdmin && (
            <span className="badge badge-admin text-[10px]">ADMIN</span>
          )}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm input-field"
          />
        </div>
      </div>

      {/* Rooms List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {/* Public Rooms */}
        <RoomSection
          title="Channels"
          icon={<Hash className="w-4 h-4" />}
          rooms={publicRooms}
          currentRoom={currentRoom}
          onSelectRoom={setCurrentRoom}
          getRoomIcon={getRoomIcon}
          getRoomName={getRoomName}
          expanded={expandedSections.public}
          onToggle={() => toggleSection('public')}
        />

        {/* Admin Rooms */}
        {isAdmin && adminRooms.length > 0 && (
          <RoomSection
            title="Admin"
            icon={<Shield className="w-4 h-4" />}
            rooms={adminRooms}
            currentRoom={currentRoom}
            onSelectRoom={setCurrentRoom}
            getRoomIcon={getRoomIcon}
            getRoomName={getRoomName}
            expanded={expandedSections.admin}
            onToggle={() => toggleSection('admin')}
          />
        )}

        {/* DM Rooms */}
        {dmRooms.length > 0 && (
          <RoomSection
            title="Direct Messages"
            icon={<Users className="w-4 h-4" />}
            rooms={dmRooms}
            currentRoom={currentRoom}
            onSelectRoom={setCurrentRoom}
            getRoomIcon={getRoomIcon}
            getRoomName={getRoomName}
            expanded={expandedSections.direct}
            onToggle={() => toggleSection('direct')}
          />
        )}

        {/* Mentorship Rooms */}
        {mentorshipRooms.length > 0 && (
          <RoomSection
            title="Mentorship"
            icon={<GraduationCap className="w-4 h-4" />}
            rooms={mentorshipRooms}
            currentRoom={currentRoom}
            onSelectRoom={setCurrentRoom}
            getRoomIcon={getRoomIcon}
            getRoomName={getRoomName}
            expanded={expandedSections.mentorship}
            onToggle={() => toggleSection('mentorship')}
          />
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-zinc-800/50 space-y-1">
        {isAdmin && (
          <button
            onClick={() => router.push('/admin')}
            className="sidebar-item w-full"
          >
            <Settings className="w-5 h-5" />
            <span className="text-sm">Admin Dashboard</span>
          </button>
        )}
        <button
          onClick={handleLogout}
          className="sidebar-item w-full hover:!bg-red-500/10 hover:!text-red-400"
        >
          <LogOut className="w-5 h-5" />
          <span className="text-sm">Sign Out</span>
        </button>
      </div>
    </div>
  );
}

function RoomSection({
  title,
  icon,
  rooms,
  currentRoom,
  onSelectRoom,
  getRoomIcon,
  getRoomName,
  expanded,
  onToggle,
}: {
  title: string;
  icon: React.ReactNode;
  rooms: ChatRoom[];
  currentRoom: ChatRoom | null;
  onSelectRoom: (room: ChatRoom) => void;
  getRoomIcon: (room: ChatRoom) => React.ReactNode;
  getRoomName: (room: ChatRoom) => string;
  expanded: boolean;
  onToggle: () => void;
}) {
  if (rooms.length === 0) return null;

  return (
    <div className="mb-4">
      <button 
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider hover:text-zinc-400 transition-colors"
      >
        <div className="flex items-center gap-2">
          {icon}
          <span>{title}</span>
        </div>
        <ChevronDown className={clsx(
          "w-4 h-4 transition-transform duration-200",
          !expanded && "-rotate-90"
        )} />
      </button>
      
      {expanded && (
        <div className="mt-1 space-y-0.5">
          {rooms.map((room) => (
            <button
              key={room._id}
              onClick={() => onSelectRoom(room)}
              className={clsx(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200',
                currentRoom?._id === room._id
                  ? 'sidebar-item-active'
                  : 'sidebar-item'
              )}
            >
              <span className="flex-shrink-0 opacity-60">{getRoomIcon(room)}</span>
              <span className="flex-1 text-left text-sm truncate">{getRoomName(room)}</span>
              {room.isLocked && (
                <Lock className="w-3.5 h-3.5 text-amber-500/70" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
