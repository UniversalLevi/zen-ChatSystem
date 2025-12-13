'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { User } from '@/types';
import {
  Search,
  Filter,
  MoreHorizontal,
  Shield,
  Ban,
  Volume2,
  VolumeX,
  Clock,
  Check,
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Users,
} from 'lucide-react';
import { clsx } from 'clsx';

export default function AdminUsersPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated) {
        router.push('/auth/login');
      } else if (user?.role !== 'ADMIN') {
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
    } catch (error) {
      console.error('Failed to load users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === 'ADMIN') {
      loadUsers();
    }
  }, [isAuthenticated, user, currentPage]);

  const handleMute = async (userId: string) => {
    setActionLoading(true);
    try {
      await api.updateUserStatus(userId, 'muted', { reason: 'Muted by admin' });
      await loadUsers();
      setSelectedUser(null);
    } catch (error) {
      console.error('Failed to mute user:', error);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnmute = async (userId: string) => {
    setActionLoading(true);
    try {
      await api.updateUserStatus(userId, 'active', {});
      await loadUsers();
      setSelectedUser(null);
    } catch (error) {
      console.error('Failed to unmute user:', error);
    } finally {
      setActionLoading(false);
    }
  };

  const handleBan = async (userId: string, banType: 'soft' | 'hard') => {
    setActionLoading(true);
    try {
      await api.updateUserStatus(userId, 'banned', { banType, reason: 'Banned by admin' });
      await loadUsers();
      setSelectedUser(null);
    } catch (error) {
      console.error('Failed to ban user:', error);
    } finally {
      setActionLoading(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!searchQuery) return true;
    return (
      u.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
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
      <div className="p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-zinc-100 mb-1">User Management</h1>
            <p className="text-zinc-500">Manage users, permissions, and account status</p>
          </div>
          <button onClick={loadUsers} className="btn btn-ghost flex items-center gap-2">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>

        {/* Search & Filter */}
        <div className="surface rounded-2xl p-5 mb-6">
          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-600" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full pl-12 pr-4 py-3 rounded-xl input-field"
              />
            </div>
            <button className="btn btn-ghost flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Filter
            </button>
          </div>
        </div>

        {/* Users Table */}
        <div className="surface rounded-2xl overflow-hidden">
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
                      Permissions
                    </th>
                    <th className="text-right py-4 px-6 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/30">
                  {filteredUsers.map((u) => (
                    <tr
                      key={u._id}
                      className="hover:bg-zinc-800/20 transition-colors"
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className={clsx(
                            'avatar w-10 h-10 text-sm',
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
                        {u.role === 'ADMIN' ? (
                          <span className="badge badge-admin">ADMIN</span>
                        ) : (
                          <span className="badge bg-zinc-800 text-zinc-400 border border-zinc-700">USER</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex flex-wrap gap-1">
                          {u.permissions?.canUserChatUser && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">DM</span>
                          )}
                          {u.permissions?.mentorshipEnabled && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-400">Mentor</span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setSelectedUser(u)}
                            className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
                          >
                            <MoreHorizontal className="w-5 h-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800/50">
                <p className="text-sm text-zinc-500">
                  Page {currentPage} of {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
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

        {/* User Action Modal */}
        {selectedUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setSelectedUser(null)}
            />
            <div className="relative surface-elevated rounded-2xl p-6 w-full max-w-md animate-slide-up">
              <div className="flex items-center gap-4 mb-6">
                <div className={clsx(
                  'avatar w-14 h-14 text-lg',
                  selectedUser.role === 'ADMIN' ? 'avatar-admin' : 'avatar-copper'
                )}>
                  {selectedUser.displayName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-zinc-100">
                    {selectedUser.displayName}
                  </h3>
                  <p className="text-sm text-zinc-500">{selectedUser.email}</p>
                </div>
              </div>

              <div className="divider mb-6" />

              <div className="space-y-2">
                {selectedUser.status === 'muted' ? (
                  <ActionButton
                    icon={<Volume2 className="w-5 h-5" />}
                    label="Unmute User"
                    description="Allow user to send messages"
                    onClick={() => handleUnmute(selectedUser._id)}
                    loading={actionLoading}
                    color="green"
                  />
                ) : (
                  <ActionButton
                    icon={<VolumeX className="w-5 h-5" />}
                    label="Mute User"
                    description="Prevent user from sending messages"
                    onClick={() => handleMute(selectedUser._id)}
                    loading={actionLoading}
                  />
                )}
                
                <ActionButton
                  icon={<Clock className="w-5 h-5" />}
                  label="Timeout User"
                  description="Temporarily restrict user access"
                  onClick={() => {}}
                  loading={actionLoading}
                />
                
                <ActionButton
                  icon={<Ban className="w-5 h-5" />}
                  label="Ban User (Soft)"
                  description="Reversible account suspension"
                  onClick={() => handleBan(selectedUser._id, 'soft')}
                  loading={actionLoading}
                  color="warning"
                />
                
                <ActionButton
                  icon={<Ban className="w-5 h-5" />}
                  label="Ban User (Hard)"
                  description="Permanent account lock"
                  onClick={() => handleBan(selectedUser._id, 'hard')}
                  loading={actionLoading}
                  color="danger"
                />
              </div>

              <button
                onClick={() => setSelectedUser(null)}
                className="mt-6 w-full btn btn-ghost"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'active':
      return <span className="badge badge-success">Active</span>;
    case 'muted':
      return <span className="badge badge-warning">Muted</span>;
    case 'timed_out':
      return <span className="badge badge-warning">Timed Out</span>;
    case 'banned':
      return <span className="badge badge-danger">Banned</span>;
    default:
      return <span className="badge bg-zinc-800 text-zinc-400">{status}</span>;
  }
}

function ActionButton({
  icon,
  label,
  description,
  onClick,
  loading,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  onClick: () => void;
  loading: boolean;
  color?: 'danger' | 'warning' | 'green';
}) {
  const colorClasses = {
    danger: 'hover:bg-red-500/10 hover:border-red-500/20 hover:text-red-400',
    warning: 'hover:bg-amber-500/10 hover:border-amber-500/20 hover:text-amber-400',
    green: 'hover:bg-green-500/10 hover:border-green-500/20 hover:text-green-400',
  };

  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={clsx(
        'w-full p-4 rounded-xl surface flex items-center gap-4 transition-all duration-200',
        'border border-transparent',
        color ? colorClasses[color] : 'hover:bg-zinc-700/50',
        loading && 'opacity-50 cursor-not-allowed'
      )}
    >
      <div className="text-zinc-400">{icon}</div>
      <div className="text-left flex-1">
        <div className="font-medium text-zinc-200">{label}</div>
        <div className="text-xs text-zinc-500">{description}</div>
      </div>
    </button>
  );
}
