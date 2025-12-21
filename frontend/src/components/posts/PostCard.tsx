'use client';

import { Post } from '@/types';
import { MediaViewer } from './MediaViewer';
import { Heart, MessageCircle, Share2, MoreVertical, Trash2, MessageSquareOff, MessageSquare } from 'lucide-react';
import { clsx } from 'clsx';
import { formatDistanceToNow } from 'date-fns';
import { useState } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { getAttachmentUrl } from '@/lib/utils';

interface PostCardProps {
  post: Post;
  onDelete?: (postId: string) => void;
  onCommentClick?: (postId: string) => void;
  onLikeUpdate?: (postId: string, likeCount: number, isLiked: boolean) => void;
}

export function PostCard({ post, onDelete, onCommentClick, onLikeUpdate }: PostCardProps) {
  const { user } = useAuthStore();
  const [isLiked, setIsLiked] = useState(post.isLiked || false);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isTogglingComments, setIsTogglingComments] = useState(false);

  const isOwner = user?._id === post.userId._id;
  const isAdmin = user?.role === 'ADMIN';
  const canModify = isOwner || isAdmin;

  const handleLike = async () => {
    try {
      const response = await api.likePost(post._id);
      if (response.data) {
        setIsLiked(response.data.liked);
        setLikeCount(response.data.likeCount);
        onLikeUpdate?.(post._id, response.data.likeCount, response.data.liked);
      }
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not like post');
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this post?')) return;

    setIsDeleting(true);
    try {
      await api.deletePost(post._id);
      toast.success('Deleted', 'Post has been deleted');
      onDelete?.(post._id);
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not delete post');
    } finally {
      setIsDeleting(false);
      setShowMenu(false);
    }
  };

  const handleToggleComments = async () => {
    setIsTogglingComments(true);
    try {
      if (post.commentsDisabled) {
        await api.enablePostComments(post._id);
        toast.success('Enabled', 'Comments have been enabled');
      } else {
        await api.disablePostComments(post._id);
        toast.success('Disabled', 'Comments have been disabled');
      }
      // Force refresh - in a real app, you'd update the post state
      window.location.reload();
    } catch (error) {
      toast.error('Failed', error instanceof Error ? error.message : 'Could not toggle comments');
    } finally {
      setIsTogglingComments(false);
      setShowMenu(false);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/posts/${post._id}`;
    
    // Try Web Share API first (better UX on mobile)
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Post by ${post.userId.displayName}`,
          text: post.caption || 'Check out this post',
          url: url,
        });
        toast.success('Shared', 'Post shared successfully');
        return;
      } catch (error: any) {
        // User cancelled or share failed, fall back to clipboard
        if (error.name !== 'AbortError') {
          console.error('Share failed:', error);
        }
      }
    }
    
    // Fallback to clipboard
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Copied', 'Post link copied to clipboard');
    } catch (error) {
      toast.error('Failed', 'Could not copy link to clipboard');
    }
  };

  const getProfilePictureUrl = (profilePicture?: string) => {
    if (!profilePicture) return '/default-avatar.png';
    if (profilePicture.startsWith('http')) return profilePicture;
    return getAttachmentUrl(profilePicture);
  };

  return (
    <div className="surface rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-copper-500/20 flex items-center justify-center overflow-hidden">
            {post.userId.profilePicture ? (
              <img
                src={getProfilePictureUrl(post.userId.profilePicture)}
                alt={post.userId.displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-copper-500 font-semibold">
                {post.userId.displayName.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <div className="font-semibold text-white">{post.userId.displayName}</div>
            <div className="text-sm text-zinc-400">
              {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
            </div>
          </div>
        </div>

        {/* Menu */}
        {canModify && (
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-2 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors"
            >
              <MoreVertical className="w-5 h-5" />
            </button>

            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute right-0 top-full mt-2 w-48 surface rounded-lg shadow-lg z-50 py-1">
                  {isAdmin && (
                    <button
                      onClick={handleToggleComments}
                      disabled={isTogglingComments}
                      className="w-full px-4 py-2 text-left text-sm text-zinc-300 hover:bg-white/5 flex items-center gap-2 transition-colors disabled:opacity-50"
                    >
                      {post.commentsDisabled ? (
                        <>
                          <MessageSquare className="w-4 h-4" />
                          Enable Comments
                        </>
                      ) : (
                        <>
                          <MessageSquareOff className="w-4 h-4" />
                          Disable Comments
                        </>
                      )}
                    </button>
                  )}
                  <button
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-red-500/10 flex items-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Post
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Media */}
      {post.media.length > 0 && (
        <div className="w-full">
          <MediaViewer media={post.media} />
        </div>
      )}

      {/* Caption */}
      {post.caption && (
        <div className="px-4 pt-4 pb-2">
          <p className="text-white whitespace-pre-wrap break-words">
            <span className="font-semibold mr-2">{post.userId.displayName}</span>
            {post.caption}
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="px-4 pb-4 pt-2">
        <div className="flex items-center gap-4">
          <button
            onClick={handleLike}
            className={clsx(
              'flex items-center gap-2 transition-colors',
              isLiked ? 'text-red-500 hover:text-red-400' : 'text-zinc-400 hover:text-white'
            )}
          >
            <Heart className={clsx('w-6 h-6', isLiked && 'fill-current')} />
            <span className="text-sm font-medium">{likeCount}</span>
          </button>

          <button
            onClick={() => onCommentClick?.(post._id)}
            disabled={post.commentsDisabled}
            className={clsx(
              'flex items-center gap-2 transition-colors',
              post.commentsDisabled
                ? 'text-zinc-600 cursor-not-allowed'
                : 'text-zinc-400 hover:text-white'
            )}
          >
            <MessageCircle className="w-6 h-6" />
            <span className="text-sm font-medium">{post.commentCount}</span>
          </button>

          <button
            onClick={handleShare}
            className="text-zinc-400 hover:text-white transition-colors"
          >
            <Share2 className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}

