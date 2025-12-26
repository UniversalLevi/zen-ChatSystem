'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
import { User } from '@/types';
import {
  ShieldCheck,
  Crown,
  Users,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  ArrowUp,
  ArrowDown,
  X,
  Mail,
  Calendar,
  Activity,
  Hash,
  Copy,
} from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';

export default function SuperAdminAdminsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [admins, setAdmins] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedAdmin, setSelectedAdmin] = useState<User | null>(null);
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
      } else if (user?.role !== 'SUPER_ADMIN') {
        router.push('/chat');
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  const loadAdmins = async () => {
    setLoading(true);
    try {
      const response = await api.getUsers(currentPage, 20, {
        role: 'ADMIN',
        search: searchQuery || undefined,
      });
      // Also get super admins
      const superAdminResponse = await api.getUsers(1, 100, {
        role: 'SUPER_ADMIN',
      });
      const allAdmins = [
        ...(response.data || []),
        ...(superAdminResponse.data || []).filter((u: User) => u._id !== user?._id), // Exclude current user
      ];
      setAdmins(allAdmins);
      setTotalPages(response.pagination?.totalPages || 1);
    } catch (error) {
      console.error('Failed to load admins:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === 'SUPER_ADMIN') {
      loadAdmins();
    }
  }, [isAuthenticated, user, currentPage]);

  const handleUpdateRole = async (userId: string, newRole: 'USER' | 'ADMIN' | 'SUPER_ADMIN') => {
    setActionLoading(true);
    try {
      await api.updateUserRole(userId, newRole);
      toast.success('Role updated', `Admin role changed to ${newRole}`);
      await loadAdmins();
      if (selectedAdmin?._id === userId) {
        setSelectedAdmin({ ...selectedAdmin, role: newRole });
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
    toast.success('Copied', 'Admin ID copied to clipboard');
  };

  const filteredAdmins = admins.filter((admin) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      admin.displayName.toLowerCase().includes(query) ||
      admin.email.toLowerCase().includes(query) ||
      (admin.username && admin.username.toLowerCase().includes(query))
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
              Admin Management
            </h1>
            <p className="text-sm text-zinc-400">
              Manage admin roles and permissions
            </p>
          </div>
          <button 
            type="button"
            onClick={loadAdmins} 
            className="px-4 py-2.5 rounded-xl font-medium transition-all duration-200 bg-zinc-800/50 text-zinc-300 border border-zinc-700/50 hover:bg-zinc-700/50 flex items-center justify-center gap-2"
          >
            <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Search */}
        <div className="mb-6 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-zinc-500" />
          <input
            type="text"
            placeholder="Search admins..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900/50 border border-zinc-800/50 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500/50"
          />
        </div>

        {/* Admins Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <div className="col-span-full p-12 flex justify-center">
              <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
            </div>
          ) : filteredAdmins.length === 0 ? (
            <div className="col-span-full p-12 text-center surface rounded-2xl">
              <ShieldCheck className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <p className="text-zinc-500">No admins found</p>
            </div>
          ) : (
            filteredAdmins.map((admin) => (
              <div
                key={admin._id}
                className="surface rounded-xl p-6 border border-zinc-800/50 hover:border-amber-500/30 transition-all cursor-pointer"
                onClick={() => setSelectedAdmin(admin)}
              >
                <div className="flex items-start gap-4">
                  <div className={clsx(
                    'avatar w-12 h-12 text-base flex-shrink-0',
                    admin.role === 'SUPER_ADMIN' ? 'avatar-admin' : 'avatar-admin'
                  )}>
                    {admin.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-zinc-100 truncate">{admin.displayName}</h3>
                      {admin.role === 'SUPER_ADMIN' && (
                        <Crown className="w-4 h-4 text-amber-400 flex-shrink-0" />
                      )}
                    </div>
                    <p className="text-sm text-zinc-500 truncate mb-2">{admin.email}</p>
                    <div className="flex items-center gap-2">
                      {admin.role === 'SUPER_ADMIN' ? (
                        <span className="badge badge-admin text-xs flex items-center gap-1">
                          <Crown className="w-3 h-3" />
                          SUPER_ADMIN
                        </span>
                      ) : (
                        <span className="badge badge-admin text-xs">ADMIN</span>
                      )}
                      <StatusBadge status={admin.status} />
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Admin Detail Modal */}
        {selectedAdmin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="w-full max-w-2xl surface rounded-2xl border border-amber-500/20 shadow-xl shadow-amber-500/10 max-h-[90vh] flex flex-col">
              <div className="p-6 border-b border-zinc-800/50 relative">
                <button 
                  type="button"
                  onClick={() => setSelectedAdmin(null)}
                  className="absolute top-4 right-4 p-2 rounded-lg hover:bg-zinc-800 text-zinc-400"
                >
                  <X className="w-5 h-5" />
                </button>
                
                <div className="flex items-center gap-4">
                  <div className="avatar w-16 h-16 text-xl avatar-admin">
                    {selectedAdmin.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-semibold text-zinc-100">
                        {selectedAdmin.displayName}
                      </h3>
                      {selectedAdmin.role === 'SUPER_ADMIN' && (
                        <Crown className="w-5 h-5 text-amber-400" />
                      )}
                    </div>
                    <p className="text-sm text-zinc-500">{selectedAdmin.email}</p>
                  </div>
                </div>
              </div>

              <div className="p-6 overflow-y-auto">
                <div className="space-y-4">
                  <InfoRow
                    icon={<Hash className="w-4 h-4" />}
                    label="Admin ID"
                    value={
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs">{selectedAdmin._id}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyId(selectedAdmin._id)}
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
                    value={selectedAdmin.email}
                  />
                  <InfoRow
                    icon={<Crown className="w-4 h-4" />}
                    label="Role"
                    value={
                      <div className="flex items-center gap-2">
                        <span className="capitalize">{selectedAdmin.role.toLowerCase().replace('_', ' ')}</span>
                        {selectedAdmin._id !== user?._id && (
                          <select
                            value={selectedAdmin.role}
                            onChange={(e) => handleUpdateRole(selectedAdmin._id, e.target.value as 'USER' | 'ADMIN' | 'SUPER_ADMIN')}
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
                    label="Status"
                    value={<StatusBadge status={selectedAdmin.status} />}
                  />
                  <InfoRow
                    icon={<Calendar className="w-4 h-4" />}
                    label="Joined"
                    value={format(new Date(selectedAdmin.createdAt), 'PPP')}
                  />
                </div>

                {selectedAdmin._id !== user?._id && (
                  <div className="mt-6 pt-6 border-t border-zinc-800/50">
                    <h4 className="text-sm font-semibold text-zinc-300 mb-3">Role Management</h4>
                    <div className="space-y-2">
                      {selectedAdmin.role === 'SUPER_ADMIN' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm('Are you sure you want to demote this super admin to admin?')) {
                              handleUpdateRole(selectedAdmin._id, 'ADMIN');
                            }
                          }}
                          disabled={actionLoading}
                          className="w-full flex items-center gap-3 p-3 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all disabled:opacity-50"
                        >
                          <ArrowDown className="w-5 h-5" />
                          <span>Demote to Admin</span>
                        </button>
                      )}
                      {selectedAdmin.role === 'ADMIN' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm('Are you sure you want to promote this admin to super admin?')) {
                                handleUpdateRole(selectedAdmin._id, 'SUPER_ADMIN');
                              }
                            }}
                            disabled={actionLoading}
                            className="w-full flex items-center gap-3 p-3 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 hover:bg-purple-500/20 transition-all disabled:opacity-50"
                          >
                            <ArrowUp className="w-5 h-5" />
                            <span>Promote to Super Admin</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm('Are you sure you want to demote this admin to user?')) {
                                handleUpdateRole(selectedAdmin._id, 'USER');
                              }
                            }}
                            disabled={actionLoading}
                            className="w-full flex items-center gap-3 p-3 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all disabled:opacity-50"
                          >
                            <ArrowDown className="w-5 h-5" />
                            <span>Demote to User</span>
                          </button>
                        </>
                      )}
                    </div>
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

function StatusBadge({ status }: { status: string }) {
  const badges: Record<string, { label: string; className: string }> = {
    active: { label: 'Active', className: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
    muted: { label: 'Muted', className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    timed_out: { label: 'Timed Out', className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    banned: { label: 'Banned', className: 'bg-red-500/20 text-red-400 border-red-500/30' },
  };

  const badge = badges[status] || badges.active;

  return (
    <span className={`badge text-xs ${badge.className}`}>
      {badge.label}
    </span>
  );
}

