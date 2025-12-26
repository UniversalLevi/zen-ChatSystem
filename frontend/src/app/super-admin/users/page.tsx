'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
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
  Crown,
} from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';

export default function SuperAdminUsersPage() {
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
      } else if (user?.role !== 'SUPER_ADMIN') {
        router.push('/chat');
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const response = await api.getUsers(currentPage, 20, {
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: searchQuery || undefined,
      });
      setUsers(response.data || []);
      setTotalPages(response.pagination?.totalPages || 1);
      setTotalUsers(response.pagination?.total || 0);
    } catch (error) {
      console.error('Failed to load users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === 'SUPER_ADMIN') {
      loadUsers();
    }
  }, [isAuthenticated, user, currentPage, statusFilter]);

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

  const getStatusInfo = (userItem: User) => {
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
  };

  const filteredUsers = users.filter((u) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      u.displayName.toLowerCase().includes(query) ||
      u.email.toLowerCase().includes(query) ||
      (u.username && u.username.toLowerCase().includes(query))
    );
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
      <div className="p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-amber-400 to-amber-600 bg-clip-text text-transparent mb-1">
              User Management
            </h1>
            <p className="text-sm text-zinc-400">
              {totalUsers} total users • Page {currentPage} of {totalPages}
            </p>
          </div>
          <div className="flex gap-2">
            <button 
              type="button"
              onClick={() => setShowCreateAdminModal(true)}
              className="px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30 flex items-center justify-center gap-2"
            >
              <Shield className="w-4 h-4" />
              <span className="hidden sm:inline">Create Admin</span>
            </button>
            <button 
              type="button"
              onClick={loadUsers} 
              className="px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-zinc-800/50 text-zinc-300 border border-zinc-700/50 hover:bg-zinc-700/50 flex items-center justify-center gap-2"
            >
              <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="mb-6 flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-zinc-500" />
            <input
              type="text"
              placeholder="Search users by name, email, or username..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900/50 border border-zinc-800/50 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500/50"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="px-4 py-2.5 rounded-xl bg-zinc-900/50 border border-zinc-800/50 text-zinc-300 hover:bg-zinc-800/50 flex items-center gap-2"
          >
            <Filter className="w-4 h-4" />
            <span>Filter</span>
          </button>
        </div>

        {showFilters && (
          <div className="mb-6 p-4 rounded-xl bg-zinc-900/50 border border-zinc-800/50">
            <div className="flex flex-wrap gap-2">
              {['all', 'active', 'muted', 'timed_out', 'banned'].map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={clsx(
                    'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                    statusFilter === status
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      : 'bg-zinc-800/50 text-zinc-400 border border-zinc-700/50 hover:bg-zinc-700/50'
                  )}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Users Table - Desktop */}
        <div className="hidden md:block surface rounded-2xl border border-zinc-800/50 overflow-hidden">
          {loading ? (
            <div className="p-12 flex justify-center">
              <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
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
                  <thead className="bg-zinc-900/50 border-b border-zinc-800/50">
                    <tr>
                      <th className="py-4 px-6 text-left text-sm font-semibold text-zinc-400">User</th>
                      <th className="py-4 px-6 text-left text-sm font-semibold text-zinc-400">Role</th>
                      <th className="py-4 px-6 text-left text-sm font-semibold text-zinc-400">Status</th>
                      <th className="py-4 px-6 text-left text-sm font-semibold text-zinc-400">Joined</th>
                      <th className="py-4 px-6 text-right text-sm font-semibold text-zinc-400">Actions</th>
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
                              <span className="badge badge-admin flex items-center gap-1">
                                <Crown className="w-3 h-3" />
                                SUPER_ADMIN
                              </span>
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

        {/* User Detail Modal */}
        {selectedUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="w-full max-w-2xl surface rounded-2xl border border-amber-500/20 shadow-xl shadow-amber-500/10 max-h-[90vh] flex flex-col">
              <div className="p-6 border-b border-zinc-800/50 relative">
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
                        <span className="badge badge-admin text-[10px] flex items-center gap-1">
                          <Crown className="w-3 h-3" />
                          SUPER_ADMIN
                        </span>
                      )}
                      {selectedUser.role === 'ADMIN' && (
                        <span className="badge badge-admin text-[10px]">ADMIN</span>
                      )}
                    </div>
                    <p className="text-sm text-zinc-500">{selectedUser.email}</p>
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
                        ? 'text-amber-400 border-b-2 border-amber-500'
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
                      icon={<Crown className="w-4 h-4" />}
                      label="Role"
                      value={
                        <div className="flex items-center gap-2">
                          <span className="capitalize">{selectedUser.role.toLowerCase().replace('_', ' ')}</span>
                          {selectedUser._id !== user?._id && user?.role === 'SUPER_ADMIN' && (
                            <select
                              value={selectedUser.role}
                              onChange={(e) => handleUpdateRole(selectedUser._id, e.target.value as 'USER' | 'ADMIN' | 'SUPER_ADMIN')}
                              disabled={actionLoading}
                              className="ml-2 px-2 py-1 text-xs rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-50"
                            >
                              <option value="USER">USER</option>
                              <option value="ADMIN">ADMIN</option>
                              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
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
                  </div>
                )}

                {/* Actions Tab */}
                {activeTab === 'actions' && (
                  <div className="space-y-2">
                    {selectedUser._id !== user?._id && user?.role === 'SUPER_ADMIN' && (
                      <ActionButton
                        icon={<Crown className="w-5 h-5" />}
                        label={
                          selectedUser.role === 'SUPER_ADMIN' ? 'Demote to Admin' :
                          selectedUser.role === 'ADMIN' ? 'Demote to User' : 
                          'Promote to Admin'
                        }
                        description={
                          selectedUser.role === 'SUPER_ADMIN' ? 'Remove super admin privileges' :
                          selectedUser.role === 'ADMIN' ? 'Remove admin privileges' : 
                          'Grant admin privileges'
                        }
                        onClick={() => {
                          let newRole: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
                          if (selectedUser.role === 'SUPER_ADMIN') {
                            newRole = 'ADMIN';
                          } else if (selectedUser.role === 'ADMIN') {
                            newRole = 'USER';
                          } else {
                            newRole = 'ADMIN';
                          }
                          if (confirm(`Are you sure you want to change this user's role to ${newRole}?`)) {
                            handleUpdateRole(selectedUser._id, newRole);
                          }
                        }}
                        loading={actionLoading}
                        color={selectedUser.role === 'ADMIN' || selectedUser.role === 'SUPER_ADMIN' ? 'warning' : 'default'}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <div className="text-amber-400 mt-0.5">{icon}</div>
      <div className="flex-1">
        <div className="text-xs text-zinc-500 mb-1">{label}</div>
        <div className="text-sm text-zinc-200">{value}</div>
      </div>
    </div>
  );
}

function StatusBadge({ status, banType }: { status: string; banType?: string }) {
  const badges: Record<string, { label: string; className: string }> = {
    active: { label: 'Active', className: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
    muted: { label: 'Muted', className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    timed_out: { label: 'Timed Out', className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    banned: { label: banType === 'hard' ? 'Hard Banned' : 'Soft Banned', className: 'bg-red-500/20 text-red-400 border-red-500/30' },
  };

  const badge = badges[status] || badges.active;

  return (
    <span className={`badge text-xs ${badge.className}`}>
      {badge.label}
    </span>
  );
}

function ActionButton({
  icon,
  label,
  description,
  onClick,
  loading,
  color = 'default',
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  onClick: () => void;
  loading?: boolean;
  color?: 'default' | 'warning' | 'danger' | 'green';
  disabled?: boolean;
}) {
  const colorClasses: Record<string, string> = {
    default: 'hover:bg-zinc-800/50 text-zinc-300',
    green: 'hover:bg-green-500/10 text-green-400',
    warning: 'hover:bg-amber-500/10 text-amber-400',
    danger: 'hover:bg-red-500/10 text-red-400',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading || disabled}
      className={clsx(
        'w-full flex items-start gap-3 p-3 rounded-xl transition-all',
        colorClasses[color],
        (loading || disabled) && 'opacity-50 cursor-not-allowed'
      )}
    >
      <div className={clsx(
        'w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0',
        color === 'green' && 'bg-green-500/20',
        color === 'warning' && 'bg-amber-500/20',
        color === 'danger' && 'bg-red-500/20',
        color === 'default' && 'bg-zinc-800/50'
      )}>
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : icon}
      </div>
      <div className="flex-1 text-left">
        <div className="font-medium mb-0.5">{label}</div>
        <p className="text-xs text-zinc-500">{description}</p>
      </div>
    </button>
  );
}

