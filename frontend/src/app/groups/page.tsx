'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { ChatRoom, User } from '@/types';
import { Loader2, Plus, Users, Settings, UserPlus, UserMinus, Crown, Shield, X, Search } from 'lucide-react';

export default function GroupsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [groups, setGroups] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<ChatRoom | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [searchUsers, setSearchUsers] = useState('');

  // Create group form
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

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
    if (mounted && isAuthenticated) {
      loadGroups();
    }
  }, [mounted, isAuthenticated]);

  const loadGroups = async () => {
    setLoading(true);
    try {
      const response = await api.getGroups();
      if (response.success && response.data) {
        setGroups(response.data);
      }
    } catch (error) {
      console.error('Failed to load groups:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAllUsers = async () => {
    try {
      // Load multiple pages to get all users
      const response1 = await api.getUsers(1, 100);
      const response2 = await api.getUsers(2, 100);
      const all = [
        ...(response1.success && response1.data ? response1.data : []),
        ...(response2.success && response2.data ? response2.data : []),
      ];
      setAllUsers(all);
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      alert('Group name is required');
      return;
    }

    try {
      const response = await api.createGroup({
        name: groupName,
        description: groupDescription,
        participantIds: selectedMembers,
      });

      if (response.success) {
        setShowCreateModal(false);
        setGroupName('');
        setGroupDescription('');
        setSelectedMembers([]);
        await loadGroups();
        // Navigate to chat with the new group
        router.push(`/chat?room=${response.data?._id}`);
      }
    } catch (error: any) {
      alert(error?.message || 'Failed to create group');
    }
  };

  const handleAddMembers = async (memberIds: string[]) => {
    if (!selectedGroup) return;

    try {
      const response = await api.addGroupMembers(selectedGroup._id, memberIds);
      if (response.success) {
        await loadGroups();
        setShowManageModal(false);
      }
    } catch (error: any) {
      alert(error?.message || 'Failed to add members');
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!selectedGroup) return;

    try {
      const response = await api.removeGroupMembers(selectedGroup._id, [memberId]);
      if (response.success && response.data) {
        await loadGroups();
        setSelectedGroup(response.data);
      }
    } catch (error: any) {
      alert(error?.message || 'Failed to remove member');
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (!confirm('Are you sure you want to delete this group? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await api.deleteGroup(groupId);
      if (response.success) {
        await loadGroups();
      }
    } catch (error: any) {
      alert(error?.message || 'Failed to delete group');
    }
  };

  const handleLeaveGroup = async (groupId: string) => {
    if (!confirm('Are you sure you want to leave this group?')) {
      return;
    }

    try {
      const response = await api.leaveGroup(groupId);
      if (response.success) {
        await loadGroups();
      }
    } catch (error: any) {
      alert(error?.message || 'Failed to leave group');
    }
  };

  const openManageModal = async (group: ChatRoom) => {
    setSelectedGroup(group);
    await loadAllUsers();
    setShowManageModal(true);
  };

  const filteredGroups = groups.filter(group =>
    group.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getFilteredUsers = (group?: ChatRoom) => {
    return allUsers.filter(u =>
      u.displayName.toLowerCase().includes(searchUsers.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchUsers.toLowerCase())
    ).filter(u => {
      if (!group) return u._id !== user?._id;
      const participants = Array.isArray(group.participants)
        ? group.participants.map((p: any) => typeof p === 'string' ? p : p._id)
        : [];
      return !participants.includes(u._id) && u._id !== user?._id;
    });
  };

  if (!mounted || isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-charcoal-950">
        <Loader2 className="w-8 h-8 text-copper-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-charcoal-950 text-white">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Groups</h1>
            <p className="text-charcoal-400">Manage your group chats</p>
          </div>
          {user?.role === 'ADMIN' && (
            <button
              onClick={() => {
                setShowCreateModal(true);
                loadAllUsers();
              }}
              className="px-6 py-3 rounded-xl font-medium bg-copper-500 text-charcoal-950 hover:bg-copper-400 transition-colors flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Create Group
            </button>
          )}
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-charcoal-400" />
            <input
              type="text"
              placeholder="Search groups..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-charcoal-900 border border-charcoal-700 rounded-xl text-white placeholder-charcoal-400 focus:outline-none focus:border-copper-500"
            />
          </div>
        </div>

        {/* Groups List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-copper-500 animate-spin" />
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-16 h-16 text-charcoal-600 mx-auto mb-4" />
            <p className="text-charcoal-400">No groups found</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredGroups.map((group) => {
              const participants = Array.isArray(group.participants) ? group.participants : [];
              const isOwner = typeof group.groupOwner === 'string' 
                ? group.groupOwner === user?._id
                : group.groupOwner?._id === user?._id;
              const isAdmin = Array.isArray(group.groupAdmins) 
                ? group.groupAdmins.some((a: any) => 
                    (typeof a === 'string' ? a : a._id) === user?._id
                  )
                : false;
              const canManage = isOwner || isAdmin || user?.role === 'ADMIN';

              return (
                <div
                  key={group._id}
                  className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6 hover:border-copper-500/50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-xl font-semibold">{group.name}</h3>
                        {isOwner && (
                          <span title="Group Owner">
                            <Crown className="w-5 h-5 text-copper-500" />
                          </span>
                        )}
                        {isAdmin && !isOwner && (
                          <span title="Group Admin">
                            <Shield className="w-5 h-5 text-blue-500" />
                          </span>
                        )}
                      </div>
                      {group.description && (
                        <p className="text-charcoal-400 mb-3">{group.description}</p>
                      )}
                      <div className="flex items-center gap-6 text-sm text-charcoal-400">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4" />
                          <span>{participants.length} member{participants.length !== 1 ? 's' : ''}</span>
                        </div>
                        <button
                          onClick={() => router.push(`/chat?room=${group._id}`)}
                          className="text-copper-500 hover:text-copper-400 transition-colors"
                        >
                          Open Chat
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {canManage && (
                        <button
                          onClick={() => openManageModal(group)}
                          className="p-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 transition-colors"
                          title="Manage Group"
                        >
                          <Settings className="w-5 h-5" />
                        </button>
                      )}
                      {!isOwner && (
                        <button
                          onClick={() => handleLeaveGroup(group._id)}
                          className="p-2 rounded-lg bg-red-900/50 hover:bg-red-900 transition-colors text-red-400"
                          title="Leave Group"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      )}
                      {canManage && (
                        <button
                          onClick={() => handleDeleteGroup(group._id)}
                          className="p-2 rounded-lg bg-red-900/50 hover:bg-red-900 transition-colors text-red-400"
                          title="Delete Group"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Group Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Create Group</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-white mb-2">Group Name *</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                  placeholder="Enter group name"
                />
              </div>
              <div>
                <label className="block text-white mb-2">Description</label>
                <textarea
                  value={groupDescription}
                  onChange={(e) => setGroupDescription(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                  rows={3}
                  placeholder="Enter group description"
                />
              </div>
              <div>
                <label className="block text-white mb-2">Add Members</label>
                <input
                  type="text"
                  value={searchUsers}
                  onChange={(e) => setSearchUsers(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white mb-2"
                  placeholder="Search users..."
                />
                <div className="max-h-48 overflow-y-auto space-y-2">
                  {getFilteredUsers().slice(0, 10).map((u) => (
                    <label
                      key={u._id}
                      className="flex items-center gap-2 p-2 hover:bg-charcoal-800 rounded cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedMembers.includes(u._id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedMembers([...selectedMembers, u._id]);
                          } else {
                            setSelectedMembers(selectedMembers.filter(id => id !== u._id));
                          }
                        }}
                      />
                      <span>{u.displayName}</span>
                      {u.email && <span className="text-charcoal-400 text-sm">({u.email})</span>}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleCreateGroup}
                  className="flex-1 px-6 py-3 rounded-xl font-medium bg-copper-500 text-charcoal-950 hover:bg-copper-400 transition-colors"
                >
                  Create Group
                </button>
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setGroupName('');
                    setGroupDescription('');
                    setSelectedMembers([]);
                  }}
                  className="px-6 py-3 rounded-xl font-medium bg-charcoal-800 hover:bg-charcoal-700 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manage Group Modal */}
      {showManageModal && selectedGroup && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Manage Group: {selectedGroup.name}</h2>
            
            {/* Members List */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold mb-3">Members</h3>
              <div className="space-y-2">
                {Array.isArray(selectedGroup.participants) && selectedGroup.participants.map((participant: any) => {
                  const participantId = typeof participant === 'string' ? participant : participant._id;
                  const participantName = typeof participant === 'string' ? 'Unknown' : participant.displayName;
                  const isPartOwner = typeof selectedGroup.groupOwner === 'string'
                    ? selectedGroup.groupOwner === participantId
                    : selectedGroup.groupOwner?._id === participantId;
                  const isPartAdmin = Array.isArray(selectedGroup.groupAdmins) &&
                    selectedGroup.groupAdmins.some((a: any) => 
                      (typeof a === 'string' ? a : a._id) === participantId
                    );
                  const canRemove = !isPartOwner && participantId !== user?._id;

                  return (
                    <div
                      key={participantId}
                      className="flex items-center justify-between p-3 bg-charcoal-800 rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <span>{participantName}</span>
                        {isPartOwner && (
                          <span title="Owner">
                            <Crown className="w-4 h-4 text-copper-500" />
                          </span>
                        )}
                        {isPartAdmin && !isPartOwner && (
                          <span title="Admin">
                            <Shield className="w-4 h-4 text-blue-500" />
                          </span>
                        )}
                      </div>
                      {canRemove && (
                        <button
                          onClick={() => handleRemoveMember(participantId)}
                          className="p-1 rounded hover:bg-red-900/50 text-red-400"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Add Members */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold mb-3">Add Members</h3>
              <input
                type="text"
                value={searchUsers}
                onChange={(e) => setSearchUsers(e.target.value)}
                className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white mb-2"
                placeholder="Search users..."
              />
              <div className="max-h-48 overflow-y-auto space-y-2">
                {getFilteredUsers(selectedGroup).slice(0, 10).map((u) => (
                  <div
                    key={u._id}
                    className="flex items-center justify-between p-2 hover:bg-charcoal-800 rounded"
                  >
                    <span>{u.displayName}</span>
                    <button
                      onClick={() => handleAddMembers([u._id])}
                      className="p-1 rounded hover:bg-copper-900/50 text-copper-400"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                setShowManageModal(false);
                setSelectedGroup(null);
                setSearchUsers('');
              }}
              className="w-full px-6 py-3 rounded-xl font-medium bg-charcoal-800 hover:bg-charcoal-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

