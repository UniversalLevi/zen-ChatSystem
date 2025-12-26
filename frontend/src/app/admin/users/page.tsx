'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { User } from '@/types';
import {
  Search,
  Filter,
  MoreHorizontal,
  Shield,
  Ban,
  VolumeX,
  Clock,
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Users,
  Undo2,
  AlertTriangle,
  Loader2,
  Calendar,
  Mail,
  Hash,
  MessageSquare,
  Activity,
  FileText,
  Copy,
} from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';

function getStatusInfo(userItem: { status: string; banType?: string }) {
  switch (userItem.status) {
    case 'muted':
      return { label: 'Muted', color: 'warning', canRevoke: true };
    case 'timed_out':
      return { label: 'Timed Out', color: 'warning', canRevoke: true };
    case 'banned':
      return { 
        label: userItem.banType === 'hard' ? 'Hard Banned' : 'Soft Banned', 
        color: 'danger', 
        canRevoke: userItem.banType === 'soft' 
      };
    default:
      return { label: 'Active', color: 'success', canRevoke: false };
  }
}

export default function AdminUsersPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'info' | 'actions' | 'notes'>('info');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  
  // Create Admin modal state
  const [showCreateAdminModal, setShowCreateAdminModal] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminDisplayName, setNewAdminDisplayName] = useState('');
  
  // Timeout modal state
  const [showTimeoutModal, setShowTimeoutModal] = useState(false);
  const [timeoutDuration, setTimeoutDuration] = useState(30);
  const [timeoutReason, setTimeoutReason] = useState('');
  
  // Confirmation modal state
  const [confirmAction, setConfirmAction] = useState<{
    type: 'mute' | 'ban_soft' | 'ban_hard' | 'revoke';
    userId: string;
    userName: string;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');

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

  const loadUsers = async () => {
    setLoading(true);
    try {
      const response = await api.getUsers(currentPage, 20);
      setUsers(response.data || []);
      setTotalPages(response.pagination?.totalPages || 1);
      setTotalUsers(response.pagination?.total || 0);
    } catch (error) {
      console.error('Failed to load users:', error);
      toast.error('Failed to load users', 'Please try again');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) {
      loadUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user, currentPage]);

  const handleMute = async (userId: string) => {
    setActionLoading(true);
    try {
      await api.updateUserStatus(userId, 'muted', { reason: actionReason || 'Muted by admin' });
      toast.success('User muted', 'The user can no longer send messages');
      await loadUsers();
      setSelectedUser(null);
      setConfirmAction(null);
      setActionReason('');
    } catch (error) {
      console.error('Failed to mute user:', error);
      toast.error('Failed to mute user', 'Please try again');
    } finally {
      setActionLoading(false);
    }
  };

  const handleTimeout = async (userId: string) => {
    setActionLoading(true);
    try {
      await api.updateUserStatus(userId, 'timed_out', { 
        reason: timeoutReason || 'Timed out by admin',
        duration: timeoutDuration 
      });
      toast.success('User timed out', `Timeout will expire in ${timeoutDuration} minutes`);
      await loadUsers();
      setSelectedUser(null);
      setShowTimeoutModal(false);
      setTimeoutDuration(30);
      setTimeoutReason('');
    } catch (error) {
      console.error('Failed to timeout user:', error);
      toast.error('Failed to timeout user', 'Please try again');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBan = async (userId: string, banType: 'soft' | 'hard') => {
    setActionLoading(true);
    try {
      await api.updateUserStatus(userId, 'banned', { 
        banType, 
        reason: actionReason || 'Banned by admin' 
      });
      toast.success(`User ${banType} banned`, banType === 'hard' ? 'Account has been locked' : 'User has been suspended');
      await loadUsers();
      setSelectedUser(null);
      setConfirmAction(null);
      setActionReason('');
    } catch (error) {
      console.error('Failed to ban user:', error);
      toast.error('Failed to ban user', 'Please try again');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRevoke = async (userId: string) => {
    setActionLoading(true);
    try {
      await api.updateUserStatus(userId, 'active', { reason: 'Restriction revoked by admin' });
      toast.success('Restriction revoked', 'User access has been restored');
      await loadUsers();
      setSelectedUser(null);
      setConfirmAction(null);
    } catch (error) {
      console.error('Failed to revoke restriction:', error);
      toast.error('Failed to revoke restriction', 'Please try again');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateAdmin = async () => {
    if (!newAdminEmail || !newAdminPassword || !newAdminDisplayName) {
      toast.error('All fields required', 'Please fill in all fields');
      return;
    }

    if (newAdminPassword.length < 8) {
      toast.error('Password too short', 'Password must be at least 8 characters');
      return;
    }

    setActionLoading(true);
    try {
      await api.createAdmin(newAdminEmail, newAdminPassword, newAdminDisplayName);
      toast.success('Admin created', 'New admin account has been created');
      await loadUsers();
      setShowCreateAdminModal(false);
      setNewAdminEmail('');
      setNewAdminPassword('');
      setNewAdminDisplayName('');
    } catch (error: any) {
      console.error('Failed to create admin:', error);
      toast.error('Failed to create admin', error?.message || 'Please try again');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateRole = async (userId: string, newRole: 'USER' | 'ADMIN' | 'SUPER_ADMIN') => {
    setActionLoading(true);
    try {
      await api.updateUserRole(userId, newRole);
      toast.success('Role updated', `User role changed to ${newRole}`);
      await loadUsers();
      if (selectedUser?._id === userId) {
        setSelectedUser({ ...selectedUser, role: newRole });
      }
    } catch (error: any) {
      console.error('Failed to update role:', error);
      toast.error('Failed to update role', error?.message || 'Please try again');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    toast.success('Copied', 'User ID copied to clipboard');
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch = !searchQuery || 
      u.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || u.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  if (!mounted || isLoading || !isAuthenticated || (user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN')) {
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
      <div className="p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-100 mb-1">User Management</h1>
            <p className="text-sm text-zinc-500">
              {totalUsers} total users • Page {currentPage} of {totalPages}
            </p>
          </div>
          <div className="flex gap-2">
            <button 
              type="button"
              onClick={() => setShowCreateAdminModal(true)}
              className="px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 hover:bg-indigo-500/30 flex items-center justify-center gap-2"
            >
              <Shield className="w-4 h-4" />
              <span className="hidden sm:inline">Create Admin</span>
            </button>
            <button 
              type="button"
              onClick={loadUsers} 
              className="px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 flex items-center justify-center gap-2"
            >
              <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="surface rounded-2xl p-4 sm:p-5 mb-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-600 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full pl-12 pr-4 py-3 rounded-xl input-field"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="flex-1 sm:flex-none px-4 py-3 rounded-xl input-field appearance-none cursor-pointer"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="muted">Muted</option>
                <option value="timed_out">Timed Out</option>
                <option value="banned">Banned</option>
              </select>
            </div>
          </div>
        </div>

        {/* Users Table - Desktop */}
        <div className="surface rounded-2xl overflow-hidden hidden md:block">
          {loading ? (
            <div className="p-12 flex justify-center">
              <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <p className="text-zinc-500">No users found</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-zinc-800/50">
                      <th className="text-left py-4 px-6 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                        User
                      </th>
                      <th className="text-left py-4 px-6 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                        Role
                      </th>
                      <th className="text-left py-4 px-6 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="text-left py-4 px-6 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                        Joined
                      </th>
                      <th className="text-right py-4 px-6 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/30">
                    {filteredUsers.map((u) => {
                      const statusInfo = getStatusInfo(u);
                      return (
                        <tr
                          key={u._id}
                          className="hover:bg-zinc-800/20 transition-colors cursor-pointer"
                          onClick={() => {
                            setSelectedUser(u);
                            setActiveTab('info');
                          }}
                        >
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-3">
                              <div className={clsx(
                                'avatar w-10 h-10 text-sm',
                                u.role === 'SUPER_ADMIN' ? 'avatar-admin' :
                                u.role === 'ADMIN' ? 'avatar-admin' : 'avatar-copper'
                              )}>
                                {u.displayName.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-medium text-zinc-200">{u.displayName}</div>
                                <div className="text-sm text-zinc-500">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            {u.role === 'SUPER_ADMIN' ? (
                              <span className="badge badge-admin">SUPER_ADMIN</span>
                            ) : u.role === 'ADMIN' ? (
                              <span className="badge badge-admin">ADMIN</span>
                            ) : (
                              <span className="badge bg-zinc-800 text-zinc-400 border border-zinc-700">USER</span>
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-2">
                              <StatusBadge status={u.status} banType={u.banType} />
                              {statusInfo.canRevoke && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmAction({
                                      type: 'revoke',
                                      userId: u._id,
                                      userName: u.displayName
                                    });
                                  }}
                                  className="p-1 rounded hover:bg-green-500/20 text-green-400 transition-colors"
                                  title="Revoke restriction"
                                >
                                  <Undo2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-6 text-sm text-zinc-400">
                            {format(new Date(u.createdAt), 'MMM d, yyyy')}
                          </td>
                          <td className="py-4 px-6 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedUser(u);
                                setActiveTab('info');
                              }}
                              className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
                            >
                              <MoreHorizontal className="w-5 h-5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800/50">
                <p className="text-sm text-zinc-500">
                  Showing {filteredUsers.length} of {totalUsers} users
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <span className="text-sm text-zinc-400 px-2">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Users List - Mobile */}
        <div className="md:hidden space-y-3">
          {loading ? (
            <div className="p-12 flex justify-center surface rounded-2xl">
              <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-12 text-center surface rounded-2xl">
              <Users className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <p className="text-zinc-500">No users found</p>
            </div>
          ) : (
            filteredUsers.map((u) => {
              const statusInfo = getStatusInfo(u);
              return (
                <div
                  key={u._id}
                  className="surface rounded-xl p-4"
                  onClick={() => {
                    setSelectedUser(u);
                    setActiveTab('info');
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className={clsx(
                      'avatar w-12 h-12 text-base flex-shrink-0',
                      u.role === 'SUPER_ADMIN' ? 'avatar-admin' :
                      u.role === 'ADMIN' ? 'avatar-admin' : 'avatar-copper'
                    )}>
                      {u.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-zinc-200 truncate">{u.displayName}</span>
                        {u.role === 'SUPER_ADMIN' && (
                          <span className="badge badge-admin text-[10px]">SUPER_ADMIN</span>
                        )}
                        {u.role === 'ADMIN' && (
                          <span className="badge badge-admin text-[10px]">ADMIN</span>
                        )}
                      </div>
                      <p className="text-sm text-zinc-500 truncate mb-2">{u.email}</p>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={u.status} banType={u.banType} />
                        {statusInfo.canRevoke && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmAction({
                                type: 'revoke',
                                userId: u._id,
                                userName: u.displayName
                              });
                            }}
                            className="p-1.5 rounded-lg bg-green-500/20 text-green-400"
                          >
                            <Undo2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <MoreHorizontal className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                  </div>
                </div>
              );
            })
          )}

          {/* Mobile Pagination */}
          {filteredUsers.length > 0 && (
            <div className="flex items-center justify-center gap-4 py-4">
              <button
                type="button"
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 disabled:opacity-50 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-sm text-zinc-400">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 disabled:opacity-50 transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {/* Enhanced User Details Modal */}
        {selectedUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setSelectedUser(null)}
            />
            <div className="relative surface-elevated rounded-2xl w-full max-w-lg max-h-[90vh] overflow-hidden animate-slide-up">
              {/* Modal Header */}
              <div className="p-6 border-b border-zinc-800/50">
                <button 
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="absolute top-4 right-4 p-2 rounded-lg hover:bg-zinc-800 text-zinc-400"
                >
                  <X className="w-5 h-5" />
                </button>
                
                <div className="flex items-center gap-4">
                  <div className={clsx(
                    'avatar w-16 h-16 text-xl',
                    selectedUser.role === 'SUPER_ADMIN' ? 'avatar-admin' :
                    selectedUser.role === 'ADMIN' ? 'avatar-admin' : 'avatar-copper'
                  )}>
                    {selectedUser.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-semibold text-zinc-100">
                        {selectedUser.displayName}
                      </h3>
                      {selectedUser.role === 'SUPER_ADMIN' && (
                        <span className="badge badge-admin text-[10px]">SUPER_ADMIN</span>
                      )}
                      {selectedUser.role === 'ADMIN' && (
                        <span className="badge badge-admin text-[10px]">ADMIN</span>
                      )}
                    </div>
                    <p className="text-sm text-zinc-500">{selectedUser.email}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <StatusBadge status={selectedUser.status} banType={selectedUser.banType} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-zinc-800/50">
                {(['info', 'actions', 'notes'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={clsx(
                      'flex-1 py-3 text-sm font-medium transition-colors',
                      activeTab === tab
                        ? 'text-copper-400 border-b-2 border-copper-500'
                        : 'text-zinc-500 hover:text-zinc-300'
                    )}
                  >
                    {tab === 'info' && 'Details'}
                    {tab === 'actions' && 'Actions'}
                    {tab === 'notes' && 'History'}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="p-6 overflow-y-auto max-h-[50vh]">
                {/* Info Tab */}
                {activeTab === 'info' && (
                  <div className="space-y-4">
                    <InfoRow
                      icon={<Hash className="w-4 h-4" />}
                      label="User ID"
                      value={
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs">{selectedUser._id}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyId(selectedUser._id)}
                            className="p-1 rounded hover:bg-zinc-700 text-zinc-500"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      }
                    />
                    <InfoRow
                      icon={<Mail className="w-4 h-4" />}
                      label="Email"
                      value={selectedUser.email}
                    />
                    <InfoRow
                      icon={<Shield className="w-4 h-4" />}
                      label="Role"
                      value={
                        <div className="flex items-center gap-2">
                          <span className="capitalize">{selectedUser.role.toLowerCase().replace('_', ' ')}</span>
                          {selectedUser._id !== user?._id && 
                           (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') &&
                           selectedUser.role !== 'SUPER_ADMIN' && (
                            <select
                              value={selectedUser.role}
                              onChange={(e) => {
                                const newRole = e.target.value as 'USER' | 'ADMIN' | 'SUPER_ADMIN';
                                // Admins can only set USER or ADMIN, not SUPER_ADMIN
                                if (user?.role === 'ADMIN' && newRole === 'SUPER_ADMIN') {
                                  toast.error('Permission denied', 'Admins cannot assign super admin role');
                                  return;
                                }
                                handleUpdateRole(selectedUser._id, newRole);
                              }}
                              disabled={actionLoading}
                              className="ml-2 px-2 py-1 text-xs rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                            >
                              <option value="USER">USER</option>
                              <option value="ADMIN">ADMIN</option>
                              {user?.role === 'SUPER_ADMIN' && <option value="SUPER_ADMIN">SUPER_ADMIN</option>}
                            </select>
                          )}
                        </div>
                      }
                    />
                    <InfoRow
                      icon={<Activity className="w-4 h-4" />}
                      label="Account Status"
                      value={
                        <div className="space-y-1">
                          <StatusBadge status={selectedUser.status} banType={selectedUser.banType} />
                          {selectedUser.statusReason && (
                            <p className="text-xs text-zinc-500">
                              Reason: {selectedUser.statusReason}
                            </p>
                          )}
                          {selectedUser.statusExpiresAt && (
                            <p className="text-xs text-zinc-500">
                              Expires: {format(new Date(selectedUser.statusExpiresAt), 'PPp')}
                            </p>
                          )}
                        </div>
                      }
                    />
                    <InfoRow
                      icon={<Calendar className="w-4 h-4" />}
                      label="Joined"
                      value={format(new Date(selectedUser.createdAt), 'PPP')}
                    />
                    <InfoRow
                      icon={<MessageSquare className="w-4 h-4" />}
                      label="Permissions"
                      value={
                        <div className="flex flex-wrap gap-1">
                          {selectedUser.permissions?.canUserChatUser && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-green-500/20 text-green-400">
                              User DMs
                            </span>
                          )}
                          {selectedUser.permissions?.mentorshipEnabled && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-400">
                              Mentorship
                            </span>
                          )}
                          {selectedUser.permissions?.monitorable && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-700 text-zinc-400">
                              Monitorable
                            </span>
                          )}
                        </div>
                      }
                    />
                  </div>
                )}

                {/* Actions Tab */}
                {activeTab === 'actions' && (
                  <div className="space-y-2">
                    {selectedUser._id !== user?._id && 
                     (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') &&
                     selectedUser.role !== 'SUPER_ADMIN' && (
                      <ActionButton
                          icon={<Shield className="w-5 h-5" />}
                          label={
                            selectedUser.role === 'ADMIN' ? 'Demote to User' : 
                            'Promote to Admin'
                          }
                          description={
                            selectedUser.role === 'ADMIN' ? 'Remove admin privileges' : 
                            'Grant admin privileges'
                          }
                          onClick={() => {
                            let newRole: 'USER' | 'ADMIN';
                            if (selectedUser.role === 'ADMIN') {
                              newRole = 'USER';
                            } else {
                              newRole = 'ADMIN';
                            }
                            if (confirm(`Are you sure you want to change this user's role to ${newRole}?`)) {
                              handleUpdateRole(selectedUser._id, newRole);
                            }
                          }}
                          loading={actionLoading}
                          color={selectedUser.role === 'ADMIN' ? 'warning' : 'default'}
                        />
                      )}
                    {selectedUser._id !== user?._id && user?.role === 'SUPER_ADMIN' && selectedUser.role === 'SUPER_ADMIN' && (
                      <ActionButton
                          icon={<Shield className="w-5 h-5" />}
                          label="Demote to Admin"
                          description="Remove super admin privileges"
                          onClick={() => {
                            if (confirm('Are you sure you want to demote this super admin to admin?')) {
                              handleUpdateRole(selectedUser._id, 'ADMIN');
                            }
                          }}
                          loading={actionLoading}
                          color="warning"
                        />
                      )}
                    {getStatusInfo(selectedUser).canRevoke && (
                      <ActionButton
                        icon={<Undo2 className="w-5 h-5" />}
                        label="Revoke Restriction"
                        description="Remove mute/timeout/soft ban and restore access"
                        onClick={() => setConfirmAction({
                          type: 'revoke',
                          userId: selectedUser._id,
                          userName: selectedUser.displayName
                        })}
                        loading={actionLoading}
                        color="green"
                      />
                    )}
                    
                    {selectedUser.status === 'active' && (
                      <>
                        <ActionButton
                          icon={<VolumeX className="w-5 h-5" />}
                          label="Mute User"
                          description="Prevent user from sending messages indefinitely"
                          onClick={() => setConfirmAction({
                            type: 'mute',
                            userId: selectedUser._id,
                            userName: selectedUser.displayName
                          })}
                          loading={actionLoading}
                        />
                        
                        <ActionButton
                          icon={<Clock className="w-5 h-5" />}
                          label="Timeout User"
                          description="Temporarily restrict user access with a timer"
                          onClick={() => setShowTimeoutModal(true)}
                          loading={actionLoading}
                        />
                        
                        <ActionButton
                          icon={<Ban className="w-5 h-5" />}
                          label="Soft Ban"
                          description="Reversible account suspension"
                          onClick={() => setConfirmAction({
                            type: 'ban_soft',
                            userId: selectedUser._id,
                            userName: selectedUser.displayName
                          })}
                          loading={actionLoading}
                          color="warning"
                        />
                        
                        <ActionButton
                          icon={<Ban className="w-5 h-5" />}
                          label="Hard Ban"
                          description="Permanent account lock (cannot be revoked)"
                          onClick={() => setConfirmAction({
                            type: 'ban_hard',
                            userId: selectedUser._id,
                            userName: selectedUser.displayName
                          })}
                          loading={actionLoading}
                          color="danger"
                        />
                      </>
                    )}

                    {selectedUser.status !== 'active' && !getStatusInfo(selectedUser).canRevoke && (
                      <div className="text-center py-8 text-zinc-500">
                        <Ban className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">This user is hard banned and cannot be modified</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Notes/History Tab */}
                {activeTab === 'notes' && (
                  <div className="space-y-3">
                    <p className="text-sm text-zinc-500 mb-4">
                      Moderation history and admin notes
                    </p>
                    
                    {selectedUser.statusReason ? (
                      <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                        <div className="flex items-center gap-2 mb-1">
                          <FileText className="w-4 h-4 text-amber-400" />
                          <span className="text-sm font-medium text-amber-400">Current Restriction</span>
                        </div>
                        <p className="text-sm text-zinc-300">{selectedUser.statusReason}</p>
                        {selectedUser.statusExpiresAt && (
                          <p className="text-xs text-zinc-500 mt-1">
                            Expires: {format(new Date(selectedUser.statusExpiresAt), 'PPp')}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-8 text-zinc-500">
                        <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">No moderation history</p>
                        <p className="text-xs">Actions taken against this user will appear here</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-zinc-800/50">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="w-full px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Timeout Duration Modal */}
        {showTimeoutModal && selectedUser && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowTimeoutModal(false)}
            />
            <div className="relative surface-elevated rounded-2xl p-6 w-full max-w-md animate-slide-up">
              <h3 className="text-lg font-semibold text-zinc-100 mb-2">
                Timeout {selectedUser.displayName}
              </h3>
              <p className="text-sm text-zinc-500 mb-6">
                Set the timeout duration and reason
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">
                    Duration
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[15, 30, 60, 120].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setTimeoutDuration(mins)}
                        className={clsx(
                          'py-2 px-3 rounded-lg text-sm font-medium transition-all',
                          timeoutDuration === mins
                            ? 'bg-copper-500/20 text-copper-400 border border-copper-500/30'
                            : 'bg-zinc-800/50 text-zinc-400 border border-zinc-700 hover:bg-zinc-800'
                        )}
                      >
                        {mins < 60 ? `${mins}m` : `${mins / 60}h`}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {[1440, 4320, 10080].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setTimeoutDuration(mins)}
                        className={clsx(
                          'py-2 px-3 rounded-lg text-sm font-medium transition-all',
                          timeoutDuration === mins
                            ? 'bg-copper-500/20 text-copper-400 border border-copper-500/30'
                            : 'bg-zinc-800/50 text-zinc-400 border border-zinc-700 hover:bg-zinc-800'
                        )}
                      >
                        {mins === 1440 ? '1 day' : mins === 4320 ? '3 days' : '1 week'}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3">
                    <input
                      type="number"
                      value={timeoutDuration}
                      onChange={(e) => setTimeoutDuration(Number(e.target.value))}
                      className="input-field"
                      placeholder="Custom duration (minutes)"
                      min={1}
                      max={10080}
                    />
                    <p className="text-xs text-zinc-600 mt-1">Enter custom duration in minutes</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">
                    Reason (optional)
                  </label>
                  <textarea
                    value={timeoutReason}
                    onChange={(e) => setTimeoutReason(e.target.value)}
                    className="input-field resize-none"
                    rows={3}
                    placeholder="Why is this user being timed out?"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowTimeoutModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleTimeout(selectedUser._id)}
                  disabled={actionLoading}
                  className="flex-1 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30 flex items-center justify-center gap-2"
                >
                  {actionLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Clock className="w-4 h-4" />
                      Apply Timeout
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Modal */}
        {confirmAction && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => {
                setConfirmAction(null);
                setActionReason('');
              }}
            />
            <div className="relative surface-elevated rounded-2xl p-6 w-full max-w-md animate-slide-up">
              <div className="flex items-center gap-3 mb-4">
                <div className={clsx(
                  'w-12 h-12 rounded-xl flex items-center justify-center',
                  confirmAction.type === 'revoke' 
                    ? 'bg-green-500/20 text-green-400'
                    : confirmAction.type === 'ban_hard'
                    ? 'bg-red-500/20 text-red-400'
                    : 'bg-amber-500/20 text-amber-400'
                )}>
                  {confirmAction.type === 'revoke' ? (
                    <Undo2 className="w-6 h-6" />
                  ) : confirmAction.type === 'mute' ? (
                    <VolumeX className="w-6 h-6" />
                  ) : (
                    <Ban className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-zinc-100">
                    {confirmAction.type === 'revoke' 
                      ? 'Revoke Restriction' 
                      : confirmAction.type === 'mute'
                      ? 'Mute User'
                      : confirmAction.type === 'ban_soft'
                      ? 'Soft Ban User'
                      : 'Hard Ban User'}
                  </h3>
                  <p className="text-sm text-zinc-500">{confirmAction.userName}</p>
                </div>
              </div>

              {confirmAction.type === 'ban_hard' && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 mb-4 flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-400">
                    This action is permanent and cannot be undone. The user will lose all access.
                  </p>
                </div>
              )}

              {confirmAction.type !== 'revoke' && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-zinc-400 mb-2">
                    Reason (required)
                  </label>
                  <textarea
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    className="input-field resize-none"
                    rows={3}
                    placeholder="Why are you taking this action?"
                  />
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction(null);
                    setActionReason('');
                  }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmAction.type === 'revoke') {
                      handleRevoke(confirmAction.userId);
                    } else if (confirmAction.type === 'mute') {
                      handleMute(confirmAction.userId);
                    } else if (confirmAction.type === 'ban_soft') {
                      handleBan(confirmAction.userId, 'soft');
                    } else {
                      handleBan(confirmAction.userId, 'hard');
                    }
                  }}
                  disabled={actionLoading || (confirmAction.type !== 'revoke' && !actionReason.trim())}
                  className={clsx(
                    'flex-1 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed',
                    confirmAction.type === 'revoke'
                      ? 'bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30'
                      : confirmAction.type === 'ban_hard'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30'
                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30'
                  )}
                >
                  {actionLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    'Confirm'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Create Admin Modal */}
        {showCreateAdminModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowCreateAdminModal(false)}
            />
            <div className="relative surface-elevated rounded-2xl p-6 w-full max-w-md animate-slide-up">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                  <Shield className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-zinc-100">Create New Admin</h3>
                  <p className="text-sm text-zinc-500">Create a new administrator account</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={newAdminDisplayName}
                    onChange={(e) => setNewAdminDisplayName(e.target.value)}
                    className="input-field w-full"
                    placeholder="Admin Name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    className="input-field w-full"
                    placeholder="admin@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">
                    Password
                  </label>
                  <input
                    type="password"
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    className="input-field w-full"
                    placeholder="At least 8 characters"
                    minLength={8}
                  />
                  <p className="text-xs text-zinc-600 mt-1">Must be at least 8 characters</p>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateAdminModal(false);
                    setNewAdminEmail('');
                    setNewAdminPassword('');
                    setNewAdminDisplayName('');
                  }}
                  className="flex-1 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateAdmin}
                  disabled={actionLoading || !newAdminEmail || !newAdminPassword || !newAdminDisplayName}
                  className="flex-1 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 hover:bg-indigo-500/30 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {actionLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Shield className="w-4 h-4" />
                      Create Admin
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <div className="w-8 h-8 rounded-lg bg-zinc-800/50 flex items-center justify-center text-zinc-500 flex-shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-zinc-500 mb-0.5">{label}</p>
        <div className="text-sm text-zinc-200">{value}</div>
      </div>
    </div>
  );
}

function StatusBadge({ status, banType }: { status: string; banType?: string }) {
  switch (status) {
    case 'active':
      return <span className="badge badge-success">Active</span>;
    case 'muted':
      return <span className="badge badge-warning">Muted</span>;
    case 'timed_out':
      return <span className="badge badge-warning">Timed Out</span>;
    case 'banned':
      return (
        <span className={clsx(
          'badge',
          banType === 'hard' ? 'badge-danger' : 'badge-warning'
        )}>
          {banType === 'hard' ? 'Hard Banned' : 'Soft Banned'}
        </span>
      );
    default:
      return <span className="badge bg-zinc-800 text-zinc-400 border border-zinc-700">{status}</span>;
  }
}

function ActionButton({
  icon,
  label,
  description,
  onClick,
  loading,
  color = 'default',
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  onClick: () => void;
  loading: boolean;
  color?: 'default' | 'green' | 'warning' | 'danger';
}) {
  const colorClasses = {
    default: 'hover:bg-zinc-800/50',
    green: 'hover:bg-green-500/10 text-green-400',
    warning: 'hover:bg-amber-500/10 text-amber-400',
    danger: 'hover:bg-red-500/10 text-red-400',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={clsx(
        'w-full flex items-start gap-3 p-3 rounded-xl transition-all',
        colorClasses[color],
        loading && 'opacity-50 cursor-not-allowed'
      )}
    >
      <div className={clsx(
        'w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0',
        color === 'green' && 'bg-green-500/20',
        color === 'warning' && 'bg-amber-500/20',
        color === 'danger' && 'bg-red-500/20',
        color === 'default' && 'bg-zinc-800/50 text-zinc-400'
      )}>
        {icon}
      </div>
      <div className="text-left">
        <p className="font-medium text-sm">{label}</p>
        <p className="text-xs text-zinc-500">{description}</p>
      </div>
    </button>
  );
}
