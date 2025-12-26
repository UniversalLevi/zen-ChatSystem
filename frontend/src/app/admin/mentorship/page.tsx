'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { AdminLayout } from '@/components/admin/AdminLayout';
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
  Download,
} from 'lucide-react';
import { clsx } from 'clsx';
import { format, formatDistanceToNow } from 'date-fns';

export default function AdminMentorshipPage() {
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
      } else if (user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') {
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
    if (isAuthenticated && user?.role === 'ADMIN') {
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
            <h1 className="text-2xl font-bold text-zinc-100 mb-1">Mentorship Sessions</h1>
            <p className="text-zinc-500">Manage and monitor mentorship programs</p>
          </div>
          <div className="flex items-center gap-3">
            <button className="btn btn-copper flex items-center gap-2">
              <Plus className="w-4 h-4" />
              New Session
            </button>
            <button onClick={loadSessions} className="btn btn-ghost flex items-center gap-2">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="surface rounded-xl p-4">
            <div className="text-2xl font-bold text-zinc-100">
              {sessions.filter(s => s.status === 'active').length}
            </div>
            <div className="text-sm text-zinc-500">Active Sessions</div>
          </div>
          <div className="surface rounded-xl p-4">
            <div className="text-2xl font-bold text-zinc-100">
              {sessions.filter(s => s.status === 'scheduled').length}
            </div>
            <div className="text-sm text-zinc-500">Scheduled</div>
          </div>
          <div className="surface rounded-xl p-4">
            <div className="text-2xl font-bold text-zinc-100">
              {sessions.filter(s => s.status === 'paused').length}
            </div>
            <div className="text-sm text-zinc-500">Paused</div>
          </div>
          <div className="surface rounded-xl p-4">
            <div className="text-2xl font-bold text-zinc-100">
              {sessions.filter(s => s.status === 'ended').length}
            </div>
            <div className="text-sm text-zinc-500">Completed</div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 mb-6">
          {['all', 'scheduled', 'active', 'paused', 'ended'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={clsx(
                'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                statusFilter === status
                  ? 'bg-copper-500/15 text-copper-500 border border-copper-500/20'
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50'
              )}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        {/* Sessions List */}
        <div className="surface rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-12 flex justify-center">
              <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-12 text-center">
              <GraduationCap className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <p className="text-zinc-500">No mentorship sessions found</p>
              <button className="btn btn-copper mt-4 flex items-center gap-2 mx-auto">
                <Plus className="w-4 h-4" />
                Create First Session
              </button>
            </div>
          ) : (
            <>
              <div className="divide-y divide-zinc-800/30">
                {sessions.map((session) => (
                  <SessionCard
                    key={session._id}
                    session={session}
                    onStatusChange={handleStatusChange}
                  />
                ))}
              </div>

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
      </div>
    </AdminLayout>
  );
}

function SessionCard({
  session,
  onStatusChange,
}: {
  session: MentorshipSession;
  onStatusChange: (id: string, status: 'active' | 'paused' | 'ended') => void;
}) {
  const statusColors = {
    scheduled: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
    active: 'bg-green-500/15 text-green-400 border-green-500/20',
    paused: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
    ended: 'bg-zinc-800/50 text-zinc-400 border-zinc-700/50',
  };

  return (
    <div className="p-6 hover:bg-zinc-800/20 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4 flex-1">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <GraduationCap className="w-6 h-6" />
          </div>
          
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h3 className="font-semibold text-zinc-100">
                Session #{session._id.slice(-6).toUpperCase()}
              </h3>
              <span className={clsx(
                'badge border',
                statusColors[session.status as keyof typeof statusColors]
              )}>
                {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
              </span>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div className="flex items-center gap-2 text-zinc-500">
                <User className="w-4 h-4" />
                <span>
                  {typeof session.userId === 'string' 
                    ? 'User' 
                    : (session.userId as any)?.displayName || 'User'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-zinc-500">
                <GraduationCap className="w-4 h-4" />
                <span>
                  {typeof session.adminId === 'string'
                    ? 'Mentor'
                    : (session.adminId as any)?.displayName || 'Mentor'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-zinc-500">
                <Calendar className="w-4 h-4" />
                <span>{format(new Date(session.startTime), 'MMM d, yyyy')}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-500">
                <MessageSquare className="w-4 h-4" />
                <span>{session.messageCount || 0} messages</span>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {session.status === 'scheduled' && (
            <button
              onClick={() => onStatusChange(session._id, 'active')}
              className="p-2 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
              title="Start Session"
            >
              <Play className="w-5 h-5" />
            </button>
          )}
          {session.status === 'active' && (
            <>
              <button
                onClick={() => onStatusChange(session._id, 'paused')}
                className="p-2 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors"
                title="Pause Session"
              >
                <Pause className="w-5 h-5" />
              </button>
              <button
                onClick={() => onStatusChange(session._id, 'ended')}
                className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                title="End Session"
              >
                <Square className="w-5 h-5" />
              </button>
            </>
          )}
          {session.status === 'paused' && (
            <>
              <button
                onClick={() => onStatusChange(session._id, 'active')}
                className="p-2 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
                title="Resume Session"
              >
                <Play className="w-5 h-5" />
              </button>
              <button
                onClick={() => onStatusChange(session._id, 'ended')}
                className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                title="End Session"
              >
                <Square className="w-5 h-5" />
              </button>
            </>
          )}
          {session.status === 'ended' && (
            <button
              className="p-2 rounded-lg bg-zinc-800/50 text-zinc-400 hover:bg-zinc-700/50 transition-colors"
              title="Export Session"
            >
              <Download className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
