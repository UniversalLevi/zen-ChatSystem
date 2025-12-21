'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useDMStore } from '@/stores/dmStore';
import { socketClient } from '@/lib/socket';
import { Search, MessageSquare, Send, Paperclip, Loader2, User, X, Share2, MoreHorizontal } from 'lucide-react';
import { clsx } from 'clsx';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { getAttachmentUrl } from '@/lib/utils';

export default function DMPage() {
  const router = useRouter();
  const { user, isAuthenticated, accessToken } = useAuthStore();
  const {
    conversations,
    currentConversation,
    messages,
    unreadCount,
    isLoading,
    loadConversations,
    createConversation,
    setCurrentConversation,
    sendMessage,
    setupSocketListeners,
  } = useDMStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [messageContent, setMessageContent] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [messageMenuOpen, setMessageMenuOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }

    if (accessToken) {
      socketClient.connect(accessToken);
      loadConversations();
      setupSocketListeners();
    }

    return () => {
      useDMStore.getState().reset();
    };
  }, [isAuthenticated, accessToken, router]);

  const handleSearch = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await api.searchUsers(query, 1);
      if (response.data) {
        setSearchResults(response.data.filter((u: any) => u._id !== user?._id));
      }
    } catch (error) {
      toast.error('Search failed', 'Could not search users');
    } finally {
      setIsSearching(false);
    }
  };

  const handleStartConversation = async (targetUser: any) => {
    try {
      const username = targetUser.username;
      if (!username) {
        toast.error('Cannot start DM', 'User does not have a username set');
        return;
      }
      const conversation = await createConversation(username);
      setCurrentConversation(conversation);
      setShowSearch(false);
      setSearchQuery('');
      setSearchResults([]);
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not start conversation');
    }
  };

  const handleSendMessage = () => {
    if (!currentConversation || (!messageContent.trim() && messageContent.length === 0)) return;
    
    sendMessage(currentConversation._id, messageContent.trim());
    setMessageContent('');
  };

  const getOtherParticipant = (conversation: any) => {
    if (!conversation.participants || !user) return null;
    return conversation.participants.find((p: any) => p._id !== user._id);
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="h-screen flex overflow-hidden relative">
      {/* Left Sidebar - Conversations */}
      <div className="w-80 border-r border-zinc-800/50 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-zinc-800/50">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-zinc-100">Messages</h2>
            {unreadCount > 0 && (
              <span className="px-2 py-1 rounded-full bg-red-500 text-white text-xs font-medium">
                {unreadCount}
              </span>
            )}
          </div>
          <button
            onClick={() => setShowSearch(true)}
            className="w-full px-3 py-2 rounded-lg bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-300 transition-colors flex items-center gap-2"
          >
            <Search className="w-4 h-4" />
            <span>Search users...</span>
          </button>
        </div>

        {/* Search Modal */}
        {showSearch && (
          <div className="absolute inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-zinc-900 rounded-2xl p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-zinc-100">Search Users</h3>
                <button
                  onClick={() => {
                    setShowSearch(false);
                    setSearchQuery('');
                    setSearchResults([]);
                  }}
                  className="p-1 rounded hover:bg-zinc-800 text-zinc-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  handleSearch(e.target.value);
                }}
                placeholder="Enter username..."
                className="w-full px-4 py-2 rounded-lg bg-zinc-800 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-copper-500"
                autoFocus
              />
              {isSearching && (
                <div className="flex justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin text-copper-500" />
                </div>
              )}
              {searchResults.length > 0 && (
                <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                  {searchResults.map((user) => (
                    <button
                      key={user._id}
                      onClick={() => handleStartConversation(user)}
                      className="w-full p-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 text-left flex items-center gap-3"
                    >
                      <div className="w-10 h-10 rounded-full bg-copper-500/20 flex items-center justify-center text-copper-400">
                        {user.profilePicture ? (
                          <img src={user.profilePicture} alt={user.displayName} className="w-full h-full rounded-full object-cover" />
                        ) : (
                          <span>{user.displayName.charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <div>
                        <p className="text-zinc-100 font-medium">{user.displayName}</p>
                        {user.username && <p className="text-zinc-400 text-sm">@{user.username}</p>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto">
          {isLoading && conversations.length === 0 ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-copper-500" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-4 text-center text-zinc-500">
              <MessageSquare className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>No conversations yet</p>
              <p className="text-sm mt-1">Search for users to start chatting</p>
            </div>
          ) : (
            <div className="space-y-1 p-2">
              {conversations.map((conv) => {
                const other = getOtherParticipant(conv);
                const lastMessage = conv.lastMessage;
                return (
                  <button
                    key={conv._id}
                    onClick={() => setCurrentConversation(conv)}
                    className={clsx(
                      'w-full p-3 rounded-lg text-left transition-colors',
                      currentConversation?._id === conv._id
                        ? 'bg-copper-500/20 border border-copper-500/30'
                        : 'hover:bg-zinc-800/50',
                      (conv.unreadCount || 0) > 0 && 'bg-zinc-800/30'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-copper-500/20 flex items-center justify-center text-copper-400 flex-shrink-0">
                        {other?.profilePicture ? (
                          <img src={other.profilePicture} alt={other.displayName} className="w-full h-full rounded-full object-cover" />
                        ) : (
                          <span>{other?.displayName?.charAt(0).toUpperCase() || '?'}</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-zinc-100 font-medium truncate">
                            {other?.displayName || 'Unknown'}
                          </p>
                          {lastMessage && (
                            <span className="text-xs text-zinc-500 ml-2">
                              {new Date(
                                (typeof lastMessage === 'object' && lastMessage.createdAt)
                                  ? lastMessage.createdAt
                                  : conv.lastMessageAt || ''
                              ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )}
                        </div>
                        {lastMessage && (
                          <p className="text-sm text-zinc-400 truncate">
                            {typeof lastMessage === 'object' && lastMessage.content
                              ? lastMessage.content
                              : typeof lastMessage === 'string'
                              ? lastMessage
                              : 'Sent an attachment'}
                          </p>
                        )}
                      </div>
                      {(conv.unreadCount || 0) > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-red-500 text-white text-xs font-medium">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Panel - Messages */}
      <div className="flex-1 flex flex-col">
        {currentConversation ? (
          <>
            {/* Header */}
            <div className="p-4 border-b border-zinc-800/50">
              {(() => {
                const other = getOtherParticipant(currentConversation);
                return (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-copper-500/20 flex items-center justify-center text-copper-400">
                      {other?.profilePicture ? (
                        <img src={other.profilePicture} alt={other.displayName} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        <span>{other?.displayName?.charAt(0).toUpperCase() || '?'}</span>
                      )}
                    </div>
                    <div>
                      <p className="text-zinc-100 font-medium">{other?.displayName || 'Unknown'}</p>
                      {other?.username && <p className="text-zinc-400 text-sm">@{other.username}</p>}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-copper-500" />
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center text-zinc-500 py-8">
                  <p>No messages yet</p>
                  <p className="text-sm mt-1">Start the conversation!</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const senderId = typeof msg.senderId === 'object' ? msg.senderId._id : msg.senderId;
                  const isOwn = senderId === user?._id;
                  const senderName = typeof msg.senderId === 'object' ? msg.senderId.displayName : 'Unknown';
                  const senderData = typeof msg.senderId === 'object' ? msg.senderId : null;
                  return (
                    <div
                      key={msg._id}
                      className={clsx('flex group', isOwn ? 'justify-end' : 'justify-start')}
                    >
                      <div className={clsx('max-w-[70%] relative', isOwn ? 'items-end' : 'items-start')}>
                        {!isOwn && (
                          <p className="text-xs text-zinc-500 mb-1 px-2">
                            {senderName}
                          </p>
                        )}
                        <div
                          className={clsx(
                            'px-4 py-2 rounded-2xl relative',
                            isOwn
                              ? 'bg-copper-500 text-charcoal-950'
                              : 'bg-zinc-800 text-zinc-100'
                          )}
                        >
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="mb-2 space-y-2">
                              {msg.attachments.map((att, idx) => (
                                <div key={idx}>
                                  {att.type === 'image' ? (
                                    <img src={getAttachmentUrl(att.url)} alt={att.filename} className="max-w-full max-h-64 rounded-lg" />
                                  ) : att.type === 'video' ? (
                                    <video src={getAttachmentUrl(att.url)} controls className="max-w-full max-h-64 rounded-lg" />
                                  ) : (
                                    <div className="flex items-center gap-3 px-4 py-3 bg-zinc-800/50 rounded-lg">
                                      <audio 
                                        src={getAttachmentUrl(att.url)} 
                                        controls 
                                        className="flex-1 min-w-0"
                                        preload="metadata"
                                      >
                                        Your browser does not support the audio element.
                                      </audio>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                          {msg.content && <p className="whitespace-pre-wrap">{msg.content}</p>}
                          <div className="flex items-center justify-between mt-1 gap-2">
                            <p className="text-xs opacity-70">
                              {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                            {!isOwn && senderData && (
                              <div className="relative">
                                <button
                                  onClick={() => setMessageMenuOpen(messageMenuOpen === msg._id ? null : msg._id)}
                                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-black/10 transition-opacity"
                                  title="Message options"
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>
                                {messageMenuOpen === msg._id && (
                                  <>
                                    <div
                                      className="fixed inset-0 z-40"
                                      onClick={() => setMessageMenuOpen(null)}
                                    />
                                    <div className="absolute top-full right-0 mt-1 w-40 surface-elevated rounded-xl py-1 shadow-xl z-50">
                                      <button
                                        onClick={async () => {
                                          try {
                                            const profileResponse = await api.getPublicProfile(senderId);
                                            const profile = profileResponse.data;
                                            if (profile) {
                                              const profileLink = `${window.location.origin}/u/${profile.username || senderId}`;
                                              setMessageContent(prev => prev + (prev ? ' ' : '') + profileLink + ' ');
                                              setMessageMenuOpen(null);
                                              toast.success('Profile link added', 'Profile link inserted into message');
                                            }
                                          } catch (error) {
                                            const profileLink = `${window.location.origin}/u/${senderId}`;
                                            setMessageContent(prev => prev + (prev ? ' ' : '') + profileLink + ' ');
                                            setMessageMenuOpen(null);
                                            toast.success('Profile link added', 'Profile link inserted into message');
                                          }
                                        }}
                                        className="w-full flex items-center gap-3 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800/50 transition-colors"
                                      >
                                        <Share2 className="w-4 h-4" />
                                        Share Profile
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Input */}
            <div className="p-4 border-t border-zinc-800/50">
              <div className="flex items-end gap-3">
                <button className="p-3 rounded-xl bg-zinc-800/50 text-zinc-400 hover:text-zinc-300">
                  <Paperclip className="w-5 h-5" />
                </button>
                <textarea
                  value={messageContent}
                  onChange={(e) => setMessageContent(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder="Type a message..."
                  rows={1}
                  className="flex-1 px-4 py-3 rounded-xl bg-zinc-800/50 text-zinc-100 placeholder-zinc-500 resize-none focus:outline-none focus:ring-2 focus:ring-copper-500/30"
                  style={{ minHeight: '48px', maxHeight: '120px' }}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!messageContent.trim() || isLoading}
                  className={clsx(
                    'p-3 rounded-xl transition-all',
                    messageContent.trim()
                      ? 'bg-copper-500 text-charcoal-950'
                      : 'bg-zinc-800/50 text-zinc-600 cursor-not-allowed'
                  )}
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center text-zinc-500">
              <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg">Select a conversation</p>
              <p className="text-sm mt-1">or search for a user to start chatting</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

