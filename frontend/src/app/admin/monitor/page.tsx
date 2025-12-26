'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { socketClient } from '@/lib/socket';
import { api } from '@/lib/api';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ChatRoom, Message as MessageType } from '@/types';
import {
  Eye,
  Search,
  RefreshCw,
  Hash,
  Users,
  Shield,
  GraduationCap,
  MessageSquare,
  Clock,
  AlertCircle,
  Play,
  Pause,
} from 'lucide-react';
import { clsx } from 'clsx';
import { format, formatDistanceToNow } from 'date-fns';

export default function AdminMonitorPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth, accessToken } = useAuthStore();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<MessageType[]>([]);
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated) {
        router.push('/auth/login');
      } else if (user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') {
        router.push('/chat');
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const loadRooms = async () => {
    setLoading(true);
    try {
      // Use admin endpoint to get all rooms including DMs
      const response = await api.getAllChatRoomsForAdmin();
      setRooms(response.data || []);
    } catch (error) {
      console.error('Failed to load rooms:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (roomId: string) => {
    setMessagesLoading(true);
    try {
      const response = await api.getMessages(roomId);
      setMessages(response.data || []);
    } catch (error) {
      console.error('Failed to load messages:', error);
    } finally {
      setMessagesLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === 'ADMIN') {
      loadRooms();
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (selectedRoom && accessToken) {
      loadMessages(selectedRoom._id);
      
      // Connect socket for live updates
      socketClient.connect(accessToken);
      socketClient.joinRoom(selectedRoom._id);
      
      const messageHandler = (message: MessageType) => {
        if (message.chatRoomId === selectedRoom._id) {
          setMessages(prev => {
            // Prevent duplicates
            if (prev.some(m => m._id === message._id)) {
              return prev;
            }
            return [...prev, message];
          });
        }
      };
      
      socketClient.onNewMessage(messageHandler);
      
      // Start monitoring if enabled
      if (isMonitoring) {
        socketClient.startMonitoring(selectedRoom._id, true);
      }
      
      return () => {
        if (isMonitoring) {
          socketClient.stopMonitoring(selectedRoom._id);
        }
        // Note: We don't disconnect the socket here as it might be used elsewhere
        // Just remove the message handler
        socketClient.onNewMessage(() => {});
      };
    }
  }, [selectedRoom, accessToken, isMonitoring]);

  const getRoomIcon = (type: string) => {
    switch (type) {
      case 'public':
        return <Hash className="w-4 h-4" />;
      case 'user_dm':
        return <Users className="w-4 h-4" />;
      case 'admin_dm':
        return <Shield className="w-4 h-4" />;
      case 'mentorship':
        return <GraduationCap className="w-4 h-4" />;
      default:
        return <MessageSquare className="w-4 h-4" />;
    }
  };

  const filteredRooms = rooms.filter((room) => {
    if (!searchQuery) return true;
    return room.roomKey.toLowerCase().includes(searchQuery.toLowerCase());
  });

  if (!mounted || isLoading || !isAuthenticated || user?.role !== 'ADMIN') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <AdminLayout>
      <div className="h-[calc(100vh-0px)] flex">
        {/* Rooms List */}
        <div className="w-80 border-r border-zinc-800/50 flex flex-col">
          <div className="p-4 border-b border-zinc-800/50">
            <h2 className="text-lg font-semibold text-zinc-100 mb-4">Chat Monitor</h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search rooms..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm input-field"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="text-center py-8 text-zinc-500">
                No rooms found
              </div>
            ) : (
              <div className="space-y-1">
                {filteredRooms.map((room) => (
                  <button
                    key={room._id}
                    onClick={() => setSelectedRoom(room)}
                    className={clsx(
                      'w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 text-left',
                      selectedRoom?._id === room._id
                        ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/20'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                    )}
                  >
                    <div className="flex-shrink-0">
                      {getRoomIcon(room.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {room.name || 
                         (room.type === 'public' ? 'Public Chat' : 
                          room.type === 'user_dm' ? 'User DM' :
                          room.type === 'admin_dm' ? 'Admin DM' :
                          room.type === 'mentorship' ? 'Mentorship' :
                          room.type === 'admin_internal' ? 'Admin Internal' :
                          room.roomKey.split(':').pop()?.replace(/-\d+$/, ''))}
                      </div>
                      <div className="text-xs text-zinc-600 truncate">
                        {room.type} • {room.participants?.length || 0} participants
                      </div>
                    </div>
                    {room.isMonitored && (
                      <Eye className="w-3.5 h-3.5 text-green-400" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Messages View */}
        <div className="flex-1 flex flex-col">
          {!selectedRoom ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Eye className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-zinc-400 mb-2">
                  Select a room to monitor
                </h3>
                <p className="text-zinc-600 text-sm">
                  View messages in real-time
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Room Header */}
              <div className="p-4 border-b border-zinc-800/50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                    {getRoomIcon(selectedRoom.type)}
                  </div>
                  <div>
                    <h3 className="font-semibold text-zinc-100">
                      {selectedRoom.name || 
                       (selectedRoom.type === 'public' ? 'Public Chat' : 
                        selectedRoom.type === 'user_dm' ? 'User DM' :
                        selectedRoom.type === 'admin_dm' ? 'Admin DM' :
                        selectedRoom.type === 'mentorship' ? 'Mentorship' :
                        selectedRoom.type === 'admin_internal' ? 'Admin Internal' :
                        selectedRoom.roomKey)}
                    </h3>
                    <p className="text-xs text-zinc-500">
                      {selectedRoom.type} • {selectedRoom.participants?.length || 0} participants
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      if (!selectedRoom || !accessToken) return;
                      
                      if (!isMonitoring) {
                        // Start monitoring
                        socketClient.connect(accessToken);
                        socketClient.startMonitoring(selectedRoom._id, true);
                        setIsMonitoring(true);
                      } else {
                        // Stop monitoring
                        socketClient.stopMonitoring(selectedRoom._id);
                        setIsMonitoring(false);
                      }
                    }}
                    className={clsx(
                      'flex items-center gap-2 px-4 py-2 rounded-lg transition-all',
                      isMonitoring
                        ? 'bg-green-500/15 text-green-400 border border-green-500/20'
                        : 'bg-zinc-800/50 text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    {isMonitoring ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span className="text-sm font-medium">Monitoring</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span className="text-sm font-medium">Start Monitor</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => loadMessages(selectedRoom._id)}
                    className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4">
                {messagesLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-8 text-zinc-500">
                    No messages in this room
                  </div>
                ) : (
                  <div className="space-y-3">
                    {messages.map((message) => (
                      <MonitorMessage key={message._id} message={message} />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}

function MonitorMessage({ message }: { message: MessageType }) {
  const isSystem = message.messageType === 'system';
  const senderName = message.senderDisplayOverride || 
    (typeof message.senderId === 'string' ? 'User' : (message.senderId as any)?.displayName || 'Unknown');

  if (isSystem) {
    return (
      <div className="flex justify-center">
        <div className="px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-sm text-indigo-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 p-3 rounded-xl hover:bg-zinc-800/30 transition-colors">
      <div className={clsx(
        'avatar w-9 h-9 text-sm flex-shrink-0',
        message.senderRole === 'ADMIN' ? 'avatar-admin' : 'avatar-copper'
      )}>
        {senderName.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-medium text-zinc-200 text-sm">{senderName}</span>
          {message.senderRole === 'ADMIN' && (
            <span className="badge badge-admin text-[10px]">ADMIN</span>
          )}
          {message.senderDisplayOverride && (
            <span className="text-[10px] text-amber-500">(override)</span>
          )}
          <span className="text-xs text-zinc-600">
            {format(new Date(message.createdAt), 'HH:mm:ss')}
          </span>
        </div>
        <p className="text-sm text-zinc-300 break-words">{message.content}</p>
      </div>
    </div>
  );
}
