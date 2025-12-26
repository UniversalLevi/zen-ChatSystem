'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
import {
  Ticket,
  RefreshCw,
  MessageSquare,
  Clock,
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  User,
  AlertTriangle,
  X,
  Loader2,
} from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';

interface SupportTicket {
  _id: string;
  userId: { _id: string; displayName: string };
  subject: string;
  message?: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export default function SuperAdminSupportPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('open');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [resolution, setResolution] = useState('');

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

  const loadTickets = async () => {
    setLoading(true);
    try {
      const response = await api.getSupportTickets(currentPage, statusFilter);
      setTickets(response.data || []);
      setTotalPages(response.pagination?.totalPages || 1);
    } catch (error) {
      console.error('Failed to load tickets:', error);
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === 'SUPER_ADMIN') {
      loadTickets();
    }
  }, [isAuthenticated, user, currentPage, statusFilter]);

  const handleResolveTicket = async (ticketId: string) => {
    setActionLoading(true);
    try {
      // TODO: Implement resolve ticket API
      toast.success('Ticket resolved', 'The support ticket has been marked as resolved');
      await loadTickets();
      setSelectedTicket(null);
      setResolution('');
    } catch (error) {
      toast.error('Failed to resolve ticket', 'Please try again');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open':
        return <span className="badge bg-amber-500/20 text-amber-400 border-amber-500/30">Open</span>;
      case 'in_progress':
        return <span className="badge bg-blue-500/20 text-blue-400 border-blue-500/30">In Progress</span>;
      case 'resolved':
        return <span className="badge bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Resolved</span>;
      case 'closed':
        return <span className="badge bg-zinc-800 text-zinc-400 border border-zinc-700">Closed</span>;
      default:
        return <span className="badge bg-zinc-800 text-zinc-400">{status}</span>;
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
              Support Tickets
            </h1>
            <p className="text-sm text-zinc-400">Manage user appeals and support requests</p>
          </div>
          <button 
            type="button"
            onClick={loadTickets} 
            className="px-4 py-2.5 rounded-xl font-medium transition-all bg-zinc-800/50 text-zinc-300 border border-zinc-700/50 hover:bg-zinc-700/50 flex items-center gap-2"
          >
            <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Filter */}
        <div className="mb-6 flex flex-wrap gap-2">
          {['open', 'in_progress', 'resolved', 'closed'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={clsx(
                'px-4 py-2 rounded-xl text-sm font-medium transition-all',
                statusFilter === status
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  : 'bg-zinc-800/50 text-zinc-400 border border-zinc-700/50 hover:bg-zinc-700/50'
              )}
            >
              {status.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
            </button>
          ))}
        </div>

        {/* Tickets List */}
        <div className="surface rounded-2xl overflow-hidden border border-zinc-800/50">
          {loading ? (
            <div className="p-12 flex justify-center">
              <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-12 text-center">
              <Ticket className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <p className="text-zinc-500">No {statusFilter.replace('_', ' ')} tickets</p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-zinc-800/30">
                {tickets.map((ticket) => (
                  <div
                    key={ticket._id}
                    className="p-6 hover:bg-zinc-800/20 transition-colors cursor-pointer"
                    onClick={() => setSelectedTicket(ticket)}
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 flex-shrink-0">
                        <Ticket className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-medium text-zinc-200 truncate">{ticket.subject}</h3>
                          {getStatusBadge(ticket.status)}
                        </div>
                        <div className="flex items-center gap-3 text-sm text-zinc-500">
                          <span className="flex items-center gap-1">
                            <User className="w-3.5 h-3.5" />
                            {ticket.userId?.displayName || 'Unknown'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {format(new Date(ticket.createdAt), 'MMM d, HH:mm')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-4 p-4 border-t border-zinc-800/50">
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
            </>
          )}
        </div>

        {/* Ticket Detail Modal */}
        {selectedTicket && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="relative surface rounded-2xl w-full max-w-lg max-h-[90vh] overflow-hidden border border-amber-500/20 shadow-xl shadow-amber-500/10">
              <div className="p-6 border-b border-zinc-800/50">
                <button 
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="absolute top-4 right-4 p-2 rounded-lg hover:bg-zinc-800 text-zinc-400"
                >
                  <X className="w-5 h-5" />
                </button>
                
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400">
                    <Ticket className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-100">{selectedTicket.subject}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      {getStatusBadge(selectedTicket.status)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 overflow-y-auto max-h-[50vh]">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 uppercase tracking-wider mb-1">
                      Submitted By
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="avatar w-6 h-6 text-xs">
                        {selectedTicket.userId?.displayName?.charAt(0) || 'U'}
                      </div>
                      <span className="text-sm text-zinc-300">
                        {selectedTicket.userId?.displayName || 'Unknown User'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-500 uppercase tracking-wider mb-1">
                      Submitted
                    </label>
                    <span className="text-sm text-zinc-300">
                      {format(new Date(selectedTicket.createdAt), 'PPP p')}
                    </span>
                  </div>

                  {selectedTicket.message && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-500 uppercase tracking-wider mb-1">
                        Message
                      </label>
                      <p className="text-sm text-zinc-300 whitespace-pre-wrap">
                        {selectedTicket.message}
                      </p>
                    </div>
                  )}

                  {selectedTicket.status === 'open' && (
                    <div className="pt-4 border-t border-zinc-800/50">
                      <label className="block text-sm font-medium text-zinc-400 mb-2">
                        Resolution Note
                      </label>
                      <textarea
                        value={resolution}
                        onChange={(e) => setResolution(e.target.value)}
                        className="w-full px-4 py-2 rounded-xl bg-zinc-900/50 border border-zinc-800/50 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 resize-none"
                        rows={3}
                        placeholder="Add a resolution note..."
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 border-t border-zinc-800/50 flex gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="flex-1 px-4 py-2.5 rounded-xl font-medium transition-all bg-zinc-800/50 text-zinc-300 border border-zinc-700/50 hover:bg-zinc-700/50"
                >
                  Close
                </button>
                {selectedTicket.status === 'open' && (
                  <button
                    type="button"
                    onClick={() => handleResolveTicket(selectedTicket._id)}
                    disabled={actionLoading}
                    className="flex-1 px-4 py-2.5 rounded-xl font-medium transition-all bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {actionLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        Resolve
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}

