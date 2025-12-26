'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { socketClient } from '@/lib/socket';
import { api } from '@/lib/api';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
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

export default function SuperAdminMonitorPage() {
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
      } else if (user?.role !== 'SUPER_ADMIN') {
        router.push('/chat');
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const loadRooms = async () => {
    setLoading(true);
    try {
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
    if (isAuthenticated && user?.role === 'SUPER_ADMIN') {
      loadRooms();
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (selectedRoom && accessToken) {
      loadMessages(selectedRoom._id);
      
      socketClient.connect(accessToken);
      socketClient.joinRoom(selectedRoom._id);
      
      const messageHandler = (message: unknown) => {
        const msg = message as MessageType;
        if (msg.chatRoomId === selectedRoom._id) {
          setMessages(prev => {
            if (prev.some(m => m._id === msg._id)) {
              return prev;
            }
            return [...prev, msg];
          });
        }
      };

      socketClient.on('message', messageHandler);

      return () => {
        socketClient.off('message', messageHandler);
      };
    }
  }, [selectedRoom, accessToken]);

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

  if (!mounted || isLoading || !isAuthenticated || user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500/20 to-purple-500/20 flex items-center justify-center border border-amber-500/30">
          <div className="w-6 h-6 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <SuperAdminLayout>
      <div className="h-[calc(100vh-0px)] flex">
        {/* Rooms List */}
        <div className="w-80 border-r border-amber-500/20 flex flex-col bg-zinc-900/50">
          <div className="p-4 border-b border-amber-500/20">
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Search rooms..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-zinc-800/50 border border-zinc-700/50 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
            </div>
            <button
              type="button"
              onClick={loadRooms}
              className="w-full px-3 py-2 rounded-xl bg-zinc-800/50 border border-zinc-700/50 text-zinc-300 hover:bg-zinc-700/50 flex items-center justify-center gap-2 text-sm"
            >
              <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
              Refresh
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-8 flex justify-center">
                <div className="w-6 h-6 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="p-8 text-center">
                <MessageSquare className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
                <p className="text-zinc-500 text-sm">No rooms found</p>
              </div>
            ) : (
              filteredRooms.map((room) => (
                <button
                  key={room._id}
                  type="button"
                  onClick={() => setSelectedRoom(room)}
                  className={clsx(
                    'w-full p-4 text-left border-b border-zinc-800/30 hover:bg-zinc-800/30 transition-colors',
                    selectedRoom?._id === room._id && 'bg-amber-500/10 border-l-4 border-l-amber-500'
                  )}
                >
                  <div className="flex items-center gap-3 mb-1">
                    {getRoomIcon(room.type)}
                    <span className="font-medium text-zinc-200 text-sm truncate">
                      {room.name || room.roomKey}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-500">
                    {room.type.replace('_', ' ')}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Messages View */}
        <div className="flex-1 flex flex-col">
          {selectedRoom ? (
            <>
              <div className="p-4 border-b border-amber-500/20 bg-zinc-900/50">
                <h2 className="font-semibold text-zinc-100">{selectedRoom.name || selectedRoom.roomKey}</h2>
                <p className="text-sm text-zinc-500">{selectedRoom.type.replace('_', ' ')}</p>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messagesLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="w-6 h-6 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-8 text-zinc-500">
                    No messages yet
                  </div>
                ) : (
                  messages.map((message) => (
                    <div key={message._id} className="flex gap-3">
                      <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                        {message.senderId?.displayName?.charAt(0).toUpperCase() || '?'}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-zinc-200 text-sm">
                            {message.senderDisplayOverride || message.senderId?.displayName || 'Unknown'}
                          </span>
                          <span className="text-xs text-zinc-500">
                            {format(new Date(message.createdAt), 'HH:mm')}
                          </span>
                        </div>
                        <p className="text-zinc-300 text-sm">{message.content}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Eye className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
                <p className="text-zinc-500">Select a room to monitor</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </SuperAdminLayout>
  );
}

