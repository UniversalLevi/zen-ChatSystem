'use client';

import { useState, useEffect } from 'react';
import { Comment } from '@/types';
import { X, Send, Loader2, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';
import { formatDistanceToNow } from 'date-fns';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';
import { getAttachmentUrl } from '@/lib/utils';

interface CommentsDrawerProps {
  postId: string;
  isOpen: boolean;
  onClose: () => void;
  commentsDisabled?: boolean;
  onCommentAdded?: (comment: Comment) => void;
  onCommentDeleted?: (commentId: string) => void;
}

export function CommentsDrawer({
  postId,
  isOpen,
  onClose,
  commentsDisabled,
  onCommentAdded,
  onCommentDeleted,
}: CommentsDrawerProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const { user } = useAuthStore();

  useEffect(() => {
    if (isOpen) {
      loadComments(true);
    } else {
      // Reset when closed
      setComments([]);
      setPage(1);
      setHasMore(true);
    }
  }, [isOpen, postId]);

  const loadComments = async (reset = false) => {
    if (isLoading) return;

    setIsLoading(true);
    try {
      const currentPage = reset ? 1 : page;
      const response = await api.getPostComments(postId, currentPage, 50);

      if (response.data) {
        if (reset) {
          setComments(response.data || []);
        } else {
          setComments((prev) => [...prev, ...(response.data || [])]);
        }

        setHasMore(response.data.length === 50);
        if (!reset) {
          setPage((prev) => prev + 1);
        } else {
          setPage(2);
        }
      }
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not load comments');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || isSubmitting || commentsDisabled) return;

    setIsSubmitting(true);
    try {
      const response = await api.createComment(postId, newComment.trim());
      if (response.data) {
        setComments((prev) => [response.data!, ...prev]);
        setNewComment('');
        onCommentAdded?.(response.data);
      }
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not add comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!confirm('Are you sure you want to delete this comment?')) return;

    setDeletingIds((prev) => new Set(prev).add(commentId));
    try {
      await api.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      onCommentDeleted?.(commentId);
      toast.success('Deleted', 'Comment has been deleted');
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not delete comment');
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(commentId);
        return next;
      });
    }
  };

  const getProfilePictureUrl = (profilePicture?: string) => {
    if (!profilePicture) return '/default-avatar.png';
    if (profilePicture.startsWith('http')) return profilePicture;
    return getAttachmentUrl(profilePicture);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center bg-black/60 backdrop-blur-sm">
      <div className="surface rounded-t-xl sm:rounded-xl w-full sm:max-w-2xl h-[80vh] sm:h-[600px] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <h2 className="text-xl font-semibold text-white">Comments</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {comments.length === 0 && !isLoading && (
            <div className="text-center text-zinc-400 py-8">
              No comments yet. Be the first to comment!
            </div>
          )}

          {comments.map((comment) => {
            const isOwner = user?._id === comment.userId._id;
            const canDelete = isOwner || user?.role === 'ADMIN';

            return (
              <div key={comment._id} className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-copper-500/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                  {comment.userId.profilePicture ? (
                    <img
                      src={getProfilePictureUrl(comment.userId.profilePicture)}
                      alt={comment.userId.displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-copper-500 text-sm font-semibold">
                      {comment.userId.displayName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-white text-sm">
                      {comment.userId.displayName}
                    </span>
                    <span className="text-xs text-zinc-400">
                      {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-white text-sm whitespace-pre-wrap break-words">
                    {comment.content}
                  </p>
                  {canDelete && (
                    <button
                      onClick={() => handleDelete(comment._id)}
                      disabled={deletingIds.has(comment._id)}
                      className="mt-1 text-xs text-red-400 hover:text-red-300 transition-colors disabled:opacity-50 flex items-center gap-1"
                    >
                      {deletingIds.has(comment._id) ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Deleting...
                        </>
                      ) : (
                        <>
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex justify-center py-4">
              <Loader2 className="w-6 h-6 animate-spin text-copper-500" />
            </div>
          )}

          {hasMore && !isLoading && (
            <button
              onClick={() => loadComments(false)}
              className="w-full py-2 text-sm text-copper-500 hover:text-copper-400 transition-colors"
            >
              Load more comments
            </button>
          )}
        </div>

        {/* Comment Input */}
        {!commentsDisabled && (
          <div className="p-4 border-t border-white/10">
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 px-4 py-2 bg-charcoal-800 border border-white/10 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-copper-500/50"
                maxLength={2000}
                disabled={isSubmitting}
              />
              <button
                type="submit"
                disabled={!newComment.trim() || isSubmitting}
                className="px-4 py-2 bg-copper-500 hover:bg-copper-600 text-charcoal-950 font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        )}

        {commentsDisabled && (
          <div className="p-4 border-t border-white/10 text-center text-zinc-500 text-sm">
            Comments are disabled for this post
          </div>
        )}
      </div>
    </div>
  );
}

