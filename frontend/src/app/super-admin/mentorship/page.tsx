'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
import { MentorshipSession } from '@/types';
import {
  GraduationCap,
  Search,
  Filter,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Plus,
  Play,
  Pause,
  Square,
  Clock,
  User,
  Calendar,
  MessageSquare,
  FileText,
} from 'lucide-react';
import { clsx } from 'clsx';
import { format, formatDistanceToNow } from 'date-fns';

export default function SuperAdminMentorshipPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [sessions, setSessions] = useState<MentorshipSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('all');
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

  const loadSessions = async () => {
    setLoading(true);
    try {
      const filters: Record<string, string> = {};
      if (statusFilter !== 'all') {
        filters.status = statusFilter;
      }
      const response = await api.getMentorshipSessions(currentPage, filters);
      setSessions(response.data || []);
      setTotalPages(response.pagination?.totalPages || 1);
    } catch (error) {
      console.error('Failed to load sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === 'SUPER_ADMIN') {
      loadSessions();
    }
  }, [isAuthenticated, user, currentPage, statusFilter]);

  const handleStatusChange = async (sessionId: string, status: 'active' | 'paused' | 'ended') => {
    try {
      await api.updateMentorshipSession(sessionId, { status });
      await loadSessions();
    } catch (error) {
      console.error('Failed to update session:', error);
    }
  };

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
              Mentorship Sessions
            </h1>
            <p className="text-sm text-zinc-400">Manage mentorship sessions and notes</p>
          </div>
          <button
            type="button"
            onClick={loadSessions}
            className="px-4 py-2.5 rounded-xl font-medium transition-all bg-zinc-800/50 text-zinc-300 border border-zinc-700/50 hover:bg-zinc-700/50 flex items-center gap-2"
          >
            <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Filter */}
        <div className="mb-6 flex gap-2">
          {['all', 'scheduled', 'active', 'paused', 'ended'].map((status) => (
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
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        {/* Sessions */}
        <div className="space-y-4">
          {loading ? (
            <div className="p-12 flex justify-center">
              <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-12 text-center surface rounded-2xl">
              <GraduationCap className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <p className="text-zinc-500">No sessions found</p>
            </div>
          ) : (
            sessions.map((session) => (
              <div
                key={session._id}
                className="surface rounded-xl p-6 border border-zinc-800/50 hover:border-amber-500/30 transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <GraduationCap className="w-5 h-5 text-amber-400" />
                      <span className={`badge text-xs ${
                        session.status === 'active' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                        session.status === 'paused' ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' :
                        session.status === 'ended' ? 'bg-zinc-800/50 text-zinc-400 border-zinc-700/50' :
                        'bg-blue-500/20 text-blue-400 border-blue-500/30'
                      }`}>
                        {session.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2 text-zinc-400">
                        <User className="w-4 h-4" />
                        <span>Admin: {typeof session.adminId === 'object' ? session.adminId.displayName : 'Unknown'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-zinc-400">
                        <User className="w-4 h-4" />
                        <span>User: {typeof session.userId === 'object' ? session.userId.displayName : 'Unknown'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-zinc-400">
                        <MessageSquare className="w-4 h-4" />
                        <span>{session.messageCount} messages</span>
                      </div>
                      <div className="flex items-center gap-2 text-zinc-400">
                        <Clock className="w-4 h-4" />
                        <span>Started: {format(new Date(session.startTime), 'PPp')}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {session.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(session._id, 'paused')}
                        className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20"
                      >
                        <Pause className="w-4 h-4" />
                      </button>
                    )}
                    {session.status === 'paused' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(session._id, 'active')}
                        className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20"
                      >
                        <Play className="w-4 h-4" />
                      </button>
                    )}
                    {session.status !== 'ended' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(session._id, 'ended')}
                        className="p-2 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20"
                      >
                        <Square className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        {sessions.length > 0 && (
          <div className="flex items-center justify-between mt-6 pt-6 border-t border-zinc-800/50">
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
        )}
      </div>
    </SuperAdminLayout>
  );
}

