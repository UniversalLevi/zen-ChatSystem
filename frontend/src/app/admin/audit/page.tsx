'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { AuditLog } from '@/types';
import {
  FileText,
  Search,
  Filter,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Calendar,
  User,
  Shield,
  Clock,
  Eye,
  VolumeX,
  Ban,
  Forward,
  Trash2,
  Download,
} from 'lucide-react';
import { clsx } from 'clsx';
import { format, formatDistanceToNow, isValid } from 'date-fns';

export default function AdminAuditPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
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

  const loadLogs = async () => {
    setLoading(true);
    try {
      const response = await api.getAuditLogs(currentPage);
      setLogs(response.data || []);
      setTotalPages(response.pagination?.totalPages || 1);
    } catch (error) {
      console.error('Failed to load audit logs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) {
      loadLogs();
    }
  }, [isAuthenticated, user, currentPage]);

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'mute_user':
      case 'unmute_user':
        return <VolumeX className="w-4 h-4" />;
      case 'ban_user':
        return <Ban className="w-4 h-4" />;
      case 'delete_message':
        return <Trash2 className="w-4 h-4" />;
      case 'forward_message':
        return <Forward className="w-4 h-4" />;
      case 'monitor_chat':
        return <Eye className="w-4 h-4" />;
      case 'display_override_used':
        return <User className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const getActionColor = (action: string): string => {
    if (action.includes('ban') || action.includes('delete')) return 'danger';
    if (action.includes('mute') || action.includes('timeout')) return 'warning';
    if (action.includes('unmute') || action.includes('restore')) return 'success';
    return 'default';
  };

  const filteredLogs = logs.filter((log) => {
    if (!searchQuery) return true;
    return (
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.adminId?.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.targetUserId?.displayName?.toLowerCase().includes(searchQuery.toLowerCase())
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
      <div className="p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-100 mb-1">Audit Logs</h1>
            <p className="text-sm text-zinc-500">Complete history of admin actions</p>
          </div>
          <div className="flex items-center gap-2">
            <button 
              type="button"
              onClick={loadLogs} 
              className="px-4 py-2.5 rounded-xl font-medium transition-all bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 flex items-center gap-2"
            >
              <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="surface rounded-2xl p-4 sm:p-5 mb-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-600" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by action, admin, or target..."
              className="w-full pl-12 pr-4 py-3 rounded-xl input-field"
            />
          </div>
        </div>

        {/* Logs */}
        <div className="surface rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-12 flex justify-center">
              <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <p className="text-zinc-500">No audit logs found</p>
              <p className="text-xs text-zinc-600 mt-1">Admin actions will appear here when performed</p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-zinc-800/30">
                {filteredLogs.map((log) => (
                  <LogEntry key={log._id} log={log} getActionIcon={getActionIcon} getActionColor={getActionColor} />
                ))}
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-t border-zinc-800/50">
                <p className="text-sm text-zinc-500">
                  Page {currentPage} of {totalPages}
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
      </div>
    </AdminLayout>
  );
}

function LogEntry({
  log,
  getActionIcon,
  getActionColor,
}: {
  log: AuditLog;
  getActionIcon: (action: string) => React.ReactNode;
  getActionColor: (action: string) => string;
}) {
  const [expanded, setExpanded] = useState(false);
  const color = getActionColor(log.action);

  const colorClasses = {
    danger: 'bg-red-500/10 text-red-400 border-red-500/20',
    warning: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    success: 'bg-green-500/10 text-green-400 border-green-500/20',
    default: 'bg-zinc-800/50 text-zinc-400 border-zinc-700/50',
  };

  // Safe date formatting
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Unknown';
    try {
      const date = new Date(dateString);
      if (!isValid(date)) return 'Unknown';
      return formatDistanceToNow(date, { addSuffix: true });
    } catch {
      return 'Unknown';
    }
  };

  return (
    <div
      className="px-4 sm:px-6 py-4 hover:bg-zinc-800/20 transition-colors cursor-pointer"
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <div className={clsx(
          'w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0',
          colorClasses[color as keyof typeof colorClasses]
        )}>
          {getActionIcon(log.action)}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <span className="font-medium text-zinc-200 text-sm sm:text-base">
              {log.action.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
            </span>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm">
            <span className="flex items-center gap-1.5 text-zinc-500">
              <Shield className="w-3.5 h-3.5" />
              {log.adminId?.displayName || 'Unknown Admin'}
            </span>
            {log.targetUserId && (
              <span className="flex items-center gap-1.5 text-zinc-500">
                <User className="w-3.5 h-3.5" />
                {log.targetUserId.displayName}
              </span>
            )}
            <span className="flex items-center gap-1.5 text-zinc-600">
              <Clock className="w-3.5 h-3.5" />
              {formatDate(log.createdAt)}
            </span>
          </div>
        </div>
      </div>

      {expanded && log.details && (
        <div className="mt-4 ml-0 sm:ml-14 p-4 rounded-xl bg-zinc-900/50 border border-zinc-800/50">
          <div className="text-xs text-zinc-500 uppercase tracking-wider mb-2">Details</div>
          <pre className="text-xs sm:text-sm text-zinc-400 whitespace-pre-wrap font-mono overflow-x-auto">
            {JSON.stringify(log.details, null, 2)}
          </pre>
          {log.reason && (
            <div className="mt-3 pt-3 border-t border-zinc-800/50">
              <div className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Reason</div>
              <p className="text-sm text-zinc-300">{log.reason}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
