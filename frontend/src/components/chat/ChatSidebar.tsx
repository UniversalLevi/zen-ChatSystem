'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { useDMStore } from '@/stores/dmStore';
import { ChatRoom, User } from '@/types';
import { clsx } from 'clsx';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import {
  MessageSquare,
  Users,
  Shield,
  GraduationCap,
  Hash,
  LogOut,
  Settings,
  Search,
  Lock,
  ChevronDown,
  User as UserIcon,
  Plus,
  X,
  Loader2,
  UserPlus,
  Check,
  MoreVertical,
  Trash2,
  FileText,
  UsersRound,
} from 'lucide-react';

interface ChatSidebarProps {
  onRoomSelect?: () => void;
}

export function ChatSidebar({ onRoomSelect }: ChatSidebarProps) {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { rooms, currentRoom, setCurrentRoom, loadRooms } = useChatStore();
  const { unreadCount: dmUnreadCount } = useDMStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<ChatRoom | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    public: true,
    direct: true,
    mentorship: true,
    admin: true,
    groups: true,
  });

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      // Logout errors are handled gracefully in the api.logout() method
      // Tokens are always cleared even if API call fails
      console.warn('Logout API call failed, but tokens have been cleared:', error);
    } finally {
      // Always redirect to home page after logout attempt
      router.push('/');
    }
  };

  const handleNavigation = (path: string) => {
    router.push(path);
  };

  const handleRoomSelect = (room: ChatRoom) => {
    setCurrentRoom(room);
    onRoomSelect?.();
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const handleRoomCreated = async (room: ChatRoom) => {
    // Refresh rooms list to ensure new room appears
    await loadRooms();
    // Find the room in the updated list (in case it was populated differently)
    const updatedRooms = useChatStore.getState().rooms;
    const foundRoom = updatedRooms.find(r => r._id === room._id) || room;
    setCurrentRoom(foundRoom);
    setShowCreateModal(false);
  };

  const handleDeleteRoom = (room: ChatRoom) => {
    setRoomToDelete(room);
    setShowDeleteModal(true);
  };

  const confirmDeleteRoom = async () => {
    if (!roomToDelete) return;
    setIsDeleting(true);
    try {
      // Use admin endpoint for admins, user endpoint for regular users
      if (isAdmin) {
        await api.deleteRoom(roomToDelete._id);
      } else {
        await api.deleteRoomForUser(roomToDelete._id);
      }
      toast.success('Deleted', 'Room has been deleted');
      // If current room was deleted, clear it
      if (currentRoom?._id === roomToDelete._id) {
        setCurrentRoom(null);
      }
      loadRooms();
      setShowDeleteModal(false);
      setRoomToDelete(null);
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not delete the room');
    } finally {
      setIsDeleting(false);
    }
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
      case 'group':
        return <Users className="w-4 h-4" />;
      default:
        return <MessageSquare className="w-4 h-4" />;
    }
  };

  const getRoomName = (room: ChatRoom) => {
    // Use stored name if available
    if (room.name) {
      return room.name;
    }
    // Fallback for rooms without a name field
    switch (room.type) {
      case 'public':
        return 'Public Chat';
      case 'admin_internal':
        return 'Admin Channel';
      default:
        // Extract name from roomKey, removing timestamp suffix
        const keyPart = room.roomKey.split(':').pop() || 'Chat';
        // Remove timestamp suffix (last part after final dash if it's a number)
        const parts = keyPart.split('-');
        if (parts.length > 1 && /^\d+$/.test(parts[parts.length - 1])) {
          return parts.slice(0, -1).join('-');
        }
        return keyPart;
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
  const groupRooms = filteredRooms.filter((r) => r.type === 'group');

  return (
    <div className="w-72 surface border-r border-zinc-800/50 flex flex-col h-full">
      {/* Header - Hidden on mobile (shown in main header) */}
      <div className="hidden lg:block p-5 border-b border-zinc-800/50">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center shadow-glow-copper">
              <MessageSquare className="w-5 h-5 text-charcoal-950" />
            </div>
            <div>
              <h1 className="font-semibold text-zinc-100">Apsox</h1>
              <p className="text-xs text-zinc-500">{user?.displayName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="w-8 h-8 rounded-lg bg-copper-500/20 hover:bg-copper-500/30 flex items-center justify-center text-copper-400 transition-colors"
                  title="Create Room"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <span className="badge badge-admin text-[10px]">ADMIN</span>
              </>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm input-field"
          />
        </div>
      </div>

      {/* Mobile Search */}
      <div className="lg:hidden p-4 border-b border-zinc-800/50">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm input-field"
            />
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="w-10 h-10 rounded-xl bg-copper-500/20 hover:bg-copper-500/30 flex items-center justify-center text-copper-400 transition-colors flex-shrink-0"
              title="Create Room"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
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
          onSelectRoom={handleRoomSelect}
          getRoomIcon={getRoomIcon}
          getRoomName={getRoomName}
          expanded={expandedSections.public}
          onToggle={() => toggleSection('public')}
          isAdmin={isAdmin}
          onDeleteRoom={handleDeleteRoom}
        />

        {/* Admin Rooms */}
        {isAdmin && adminRooms.length > 0 && (
          <RoomSection
            title="Admin"
            icon={<Shield className="w-4 h-4" />}
            rooms={adminRooms}
            currentRoom={currentRoom}
            onSelectRoom={handleRoomSelect}
            getRoomIcon={getRoomIcon}
            getRoomName={getRoomName}
            expanded={expandedSections.admin}
            onToggle={() => toggleSection('admin')}
            isAdmin={isAdmin}
            onDeleteRoom={handleDeleteRoom}
          />
        )}

        {/* DM Rooms */}
        {dmRooms.length > 0 && (
          <RoomSection
            title="Direct Messages"
            icon={<Users className="w-4 h-4" />}
            rooms={dmRooms}
            currentRoom={currentRoom}
            onSelectRoom={handleRoomSelect}
            getRoomIcon={getRoomIcon}
            getRoomName={getRoomName}
            expanded={expandedSections.direct}
            onToggle={() => toggleSection('direct')}
            isAdmin={isAdmin}
            onDeleteRoom={handleDeleteRoom}
          />
        )}

        {/* Mentorship Rooms */}
        <RoomSection
          title="Mentorship"
          icon={<GraduationCap className="w-4 h-4" />}
          rooms={mentorshipRooms}
          currentRoom={currentRoom}
          onSelectRoom={handleRoomSelect}
          getRoomIcon={getRoomIcon}
          getRoomName={getRoomName}
          expanded={expandedSections.mentorship}
          onToggle={() => toggleSection('mentorship')}
          showEmpty={isAdmin}
          emptyMessage="No mentorship sessions"
          isAdmin={isAdmin}
          onDeleteRoom={handleDeleteRoom}
        />

        {/* Group Rooms */}
        <RoomSection
          title="Groups"
          icon={<Users className="w-4 h-4" />}
          rooms={groupRooms}
          currentRoom={currentRoom}
          onSelectRoom={handleRoomSelect}
          getRoomIcon={getRoomIcon}
          getRoomName={getRoomName}
          expanded={expandedSections.groups !== false}
          onToggle={() => toggleSection('groups')}
          showEmpty={true}
          emptyMessage="No groups yet"
          isAdmin={isAdmin}
          onDeleteRoom={handleDeleteRoom}
        />
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-zinc-800/50 space-y-1">
        <button
          type="button"
          onClick={() => handleNavigation('/communities')}
          className="sidebar-item w-full"
        >
          <UsersRound className="w-5 h-5" />
          <span className="text-sm">Communities</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavigation('/groups')}
          className="sidebar-item w-full"
        >
          <Users className="w-5 h-5" />
          <span className="text-sm">Groups</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavigation('/posts')}
          className="sidebar-item w-full"
        >
          <FileText className="w-5 h-5" />
          <span className="text-sm">Posts</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavigation('/dm')}
          className="sidebar-item w-full relative"
        >
          <MessageSquare className="w-5 h-5" />
          <span className="text-sm">Messages</span>
          {dmUnreadCount > 0 && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-red-500 text-white text-xs font-medium">
              {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => handleNavigation('/profile')}
          className="sidebar-item w-full"
        >
          <UserIcon className="w-5 h-5" />
          <span className="text-sm">Profile</span>
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => handleNavigation('/admin')}
            className="sidebar-item w-full"
          >
            <Settings className="w-5 h-5" />
            <span className="text-sm">Admin Dashboard</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="sidebar-item w-full hover:!bg-red-500/10 hover:!text-red-400"
        >
          <LogOut className="w-5 h-5" />
          <span className="text-sm">Sign Out</span>
        </button>
      </div>

      {/* Create Room Modal */}
      {showCreateModal && (
        <CreateRoomModal
          onClose={() => setShowCreateModal(false)}
          onCreated={handleRoomCreated}
        />
      )}

      {/* Delete Room Confirmation Modal */}
      {showDeleteModal && roomToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowDeleteModal(false)}
          />
          <div className="relative surface-elevated rounded-2xl p-6 w-full max-w-sm animate-slide-up">
            <h3 className="text-lg font-semibold text-zinc-100 mb-2">Delete Room</h3>
            <p className="text-sm text-zinc-400 mb-6">
              Are you sure you want to delete this room? All messages will be permanently deleted.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setRoomToDelete(null);
                }}
                className="flex-1 px-4 py-2.5 rounded-xl font-medium bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteRoom}
                disabled={isDeleting}
                className="flex-1 px-4 py-2.5 rounded-xl font-medium bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors flex items-center justify-center gap-2"
              >
                {isDeleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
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
  showEmpty = false,
  emptyMessage = 'No rooms',
  isAdmin = false,
  onDeleteRoom,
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
  showEmpty?: boolean;
  emptyMessage?: string;
  isAdmin?: boolean;
  onDeleteRoom?: (room: ChatRoom) => void;
}) {
  if (rooms.length === 0 && !showEmpty) return null;

  return (
    <div className="mb-4">
      <button 
        type="button"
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
          {rooms.length === 0 ? (
            <p className="px-3 py-2 text-xs text-zinc-600">{emptyMessage}</p>
          ) : (
            rooms.map((room) => (
              <RoomItem
                key={room._id}
                room={room}
                isActive={currentRoom?._id === room._id}
                onSelect={() => onSelectRoom(room)}
                icon={getRoomIcon(room)}
                name={getRoomName(room)}
                isAdmin={isAdmin}
                onDelete={onDeleteRoom}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

// Room Item with delete option for admins
function RoomItem({
  room,
  isActive,
  onSelect,
  icon,
  name,
  isAdmin,
  onDelete,
}: {
  room: ChatRoom;
  isActive: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  name: string;
  isAdmin: boolean;
  onDelete?: (room: ChatRoom) => void;
}) {
  const [showMenu, setShowMenu] = useState(false);
  // Users can delete DMs (user_dm, admin_dm), admins can delete any room except public
  const canDelete = (isAdmin && room.roomKey !== 'public:global') || 
                    (!isAdmin && (room.type === 'user_dm' || room.type === 'admin_dm'));

  return (
    <div className="relative group">
      <button
        type="button"
        onClick={onSelect}
        className={clsx(
          'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200',
          isActive ? 'sidebar-item-active' : 'sidebar-item'
        )}
      >
        <span className="flex-shrink-0 opacity-60">{icon}</span>
        <span className="flex-1 text-left text-sm truncate">{name}</span>
        {room.isLocked && (
          <Lock className="w-3.5 h-3.5 text-amber-500/70" />
        )}
      </button>
      
      {/* Admin context menu trigger */}
      {canDelete && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(!showMenu);
          }}
          className={clsx(
            'absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg transition-opacity',
            showMenu ? 'opacity-100 bg-zinc-700/50' : 'opacity-0 group-hover:opacity-100 hover:bg-zinc-700/50'
          )}
        >
          <MoreVertical className="w-4 h-4 text-zinc-400" />
        </button>
      )}

      {/* Context Menu */}
      {showMenu && (
        <>
          <div 
            className="fixed inset-0 z-40" 
            onClick={() => setShowMenu(false)} 
          />
          <div className="absolute right-0 top-full mt-1 w-36 surface-elevated rounded-xl py-1 shadow-xl z-50 animate-fade-in">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(false);
                onDelete?.(room);
              }}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete Room
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// Create Room Modal
function CreateRoomModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (room: ChatRoom) => void;
}) {
  const [step, setStep] = useState<'type' | 'details' | 'participants'>('type');
  const [roomType, setRoomType] = useState<'public' | 'mentorship' | 'admin_internal'>('public');
  const [roomName, setRoomName] = useState('');
  const [description, setDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const roomTypes = [
    { id: 'public' as const, name: 'Public Channel', icon: Hash, description: 'Visible to all users' },
    { id: 'mentorship' as const, name: 'Mentorship', icon: GraduationCap, description: 'Private mentorship session' },
    { id: 'admin_internal' as const, name: 'Admin Only', icon: Shield, description: 'Only visible to admins' },
  ];

  const handleSearchUsers = async (query: string) => {
    setSearchQuery(query);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await api.searchUsers(query);
      if (response.data) {
        // Filter out already selected users
        const filtered = response.data.filter(
          (u) => !selectedUsers.some((s) => s._id === u._id)
        );
        setSearchResults(filtered);
      }
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddUser = (user: User) => {
    setSelectedUsers([...selectedUsers, user]);
    setSearchResults(searchResults.filter((u) => u._id !== user._id));
    setSearchQuery('');
  };

  const handleRemoveUser = (userId: string) => {
    setSelectedUsers(selectedUsers.filter((u) => u._id !== userId));
  };

  const handleCreate = async () => {
    if (!roomName.trim()) {
      toast.error('Error', 'Please enter a room name');
      return;
    }

    setIsCreating(true);
    try {
      const response = await api.createRoom(roomName.trim(), roomType, description.trim() || undefined);
      if (response.data) {
        // If mentorship room and users selected, add them
        if (roomType === 'mentorship' && selectedUsers.length > 0) {
          for (const user of selectedUsers) {
            try {
              await api.addParticipant(response.data._id, user._id);
            } catch (error) {
              console.error('Failed to add participant:', error);
            }
          }
        }
        toast.success('Created', `${roomName} has been created`);
        onCreated(response.data);
      }
    } catch (error) {
      toast.error('Failed', 'Could not create the room');
    } finally {
      setIsCreating(false);
    }
  };

  const handleNext = () => {
    if (step === 'type') {
      setStep('details');
    } else if (step === 'details') {
      if (roomType === 'mentorship') {
        setStep('participants');
      } else {
        handleCreate();
      }
    } else {
      handleCreate();
    }
  };

  const handleBack = () => {
    if (step === 'participants') {
      setStep('details');
    } else if (step === 'details') {
      setStep('type');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative surface-elevated rounded-2xl w-full max-w-md animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-zinc-800/50">
          <h3 className="text-lg font-semibold text-zinc-100">Create Room</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5">
          {step === 'type' && (
            <div className="space-y-3">
              <p className="text-sm text-zinc-400 mb-4">Select the type of room you want to create</p>
              {roomTypes.map((type) => (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => setRoomType(type.id)}
                  className={clsx(
                    'w-full flex items-center gap-4 p-4 rounded-xl border transition-all',
                    roomType === type.id
                      ? 'border-copper-500/50 bg-copper-500/10'
                      : 'border-zinc-800/50 hover:border-zinc-700/50 hover:bg-zinc-800/30'
                  )}
                >
                  <div className={clsx(
                    'w-10 h-10 rounded-lg flex items-center justify-center',
                    roomType === type.id ? 'bg-copper-500/20 text-copper-400' : 'bg-zinc-800 text-zinc-400'
                  )}>
                    <type.icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="font-medium text-zinc-200">{type.name}</p>
                    <p className="text-xs text-zinc-500">{type.description}</p>
                  </div>
                  {roomType === type.id && (
                    <Check className="w-5 h-5 text-copper-400" />
                  )}
                </button>
              ))}
            </div>
          )}

          {step === 'details' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Room Name
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Enter room name..."
                  className="w-full px-4 py-3 rounded-xl input-field"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What is this room about?"
                  className="w-full px-4 py-3 rounded-xl input-field resize-none"
                  rows={3}
                />
              </div>
            </div>
          )}

          {step === 'participants' && (
            <div className="space-y-4">
              <p className="text-sm text-zinc-400">
                Add participants to this mentorship session
              </p>

              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchUsers(e.target.value)}
                  placeholder="Search users..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl input-field"
                />
                {isSearching && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 animate-spin" />
                )}
              </div>

              {/* Search Results */}
              {searchResults.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1 p-2 bg-zinc-900/50 rounded-xl">
                  {searchResults.map((user) => (
                    <button
                      key={user._id}
                      type="button"
                      onClick={() => handleAddUser(user)}
                      className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-zinc-800/50 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-lg bg-copper-500/20 flex items-center justify-center text-copper-400 text-sm font-medium">
                        {user.displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 text-left">
                        <p className="text-sm text-zinc-200">{user.displayName}</p>
                        <p className="text-xs text-zinc-500">{user.email}</p>
                      </div>
                      <UserPlus className="w-4 h-4 text-zinc-500" />
                    </button>
                  ))}
                </div>
              )}

              {/* Selected Users */}
              {selectedUsers.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-zinc-500 mb-2">PARTICIPANTS ({selectedUsers.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedUsers.map((user) => (
                      <div
                        key={user._id}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-copper-500/10 border border-copper-500/20"
                      >
                        <span className="text-sm text-copper-300">{user.displayName}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveUser(user._id)}
                          className="text-copper-400 hover:text-copper-300"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-5 border-t border-zinc-800/50">
          {step !== 'type' ? (
            <button
              type="button"
              onClick={handleBack}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-400 hover:text-zinc-300 transition-colors"
            >
              Back
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={handleNext}
            disabled={isCreating || (step === 'details' && !roomName.trim())}
            className="btn-primary flex items-center gap-2"
          >
            {isCreating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : step === 'type' ? (
              'Next'
            ) : step === 'details' && roomType !== 'mentorship' ? (
              'Create Room'
            ) : step === 'participants' ? (
              'Create Room'
            ) : (
              'Next'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
