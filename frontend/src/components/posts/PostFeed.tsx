'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Post } from '@/types';
import { PostCard } from './PostCard';
import { CommentsDrawer } from './CommentsDrawer';
import { Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { socketClient } from '@/lib/socket';

interface PostFeedProps {
  onPostDeleted?: (postId: string) => void;
}

export function PostFeed({ onPostDeleted }: PostFeedProps) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const observerTarget = useRef<HTMLDivElement>(null);

  const loadPosts = useCallback(async (cursor: string | null = null, append = false) => {
    if (append) {
      setIsLoadingMore(true);
    } else {
      setIsLoading(true);
    }

    try {
      const response = await api.getPosts(cursor || undefined);
      if (response.data) {
        if (append) {
          // Deduplicate posts by ID when appending
          setPosts((prev) => {
            const existingIds = new Set(prev.map(p => p._id));
            const newPosts = response.data!.filter(p => !existingIds.has(p._id));
            return [...prev, ...newPosts];
          });
        } else {
          setPosts(response.data);
        }
        setNextCursor(response.nextCursor || null);
      }
    } catch (error) {
      console.error('Failed to load posts:', error);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  // Infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && nextCursor && !isLoadingMore && !isLoading) {
          loadPosts(nextCursor, true);
        }
      },
      { threshold: 0.1 }
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [nextCursor, isLoadingMore, isLoading, loadPosts]);

  // Socket event listeners
  useEffect(() => {
    const handleNewPost = (post: Post) => {
      // Only add if not already in the list to avoid duplicates
      setPosts((prev) => {
        if (prev.some(p => p._id === post._id)) {
          return prev;
        }
        return [post, ...prev];
      });
    };

    const handlePostLikeUpdate = (data: { postId: string; likeCount: number; liked: boolean }) => {
      setPosts((prev) =>
        prev.map((p) =>
          p._id === data.postId
            ? { ...p, likeCount: data.likeCount, isLiked: data.liked }
            : p
        )
      );
    };

    const handlePostComment = (data: { postId: string; comment: any }) => {
      setPosts((prev) =>
        prev.map((p) =>
          p._id === data.postId
            ? { ...p, commentCount: p.commentCount + 1 }
            : p
        )
      );
    };

    const handlePostDelete = (data: { postId: string }) => {
      setPosts((prev) => prev.filter((p) => p._id !== data.postId));
      if (selectedPostId === data.postId) {
        setSelectedPostId(null);
      }
      onPostDeleted?.(data.postId);
    };

    const handleCommentDeleted = (data: { postId: string; commentId: string }) => {
      setPosts((prev) =>
        prev.map((p) =>
          p._id === data.postId
            ? { ...p, commentCount: Math.max(0, p.commentCount - 1) }
            : p
        )
      );
    };

    // Wrapper functions to match socket client signature
    const newPostWrapper = (...args: unknown[]) => handleNewPost(args[0] as Post);
    const likeUpdateWrapper = (...args: unknown[]) => handlePostLikeUpdate(args[0] as { postId: string; likeCount: number; liked: boolean });
    const commentWrapper = (...args: unknown[]) => handlePostComment(args[0] as { postId: string; comment: any });
    const deleteWrapper = (...args: unknown[]) => handlePostDelete(args[0] as { postId: string });
    const commentDeletedWrapper = (...args: unknown[]) => handleCommentDeleted(args[0] as { postId: string; commentId: string });

    // Register socket listeners
    socketClient.on('post:new', newPostWrapper);
    socketClient.on('post:like:update', likeUpdateWrapper);
    socketClient.on('post:comment', commentWrapper);
    socketClient.on('post:delete', deleteWrapper);
    socketClient.on('post:comment:deleted', commentDeletedWrapper);

    return () => {
      socketClient.off('post:new', newPostWrapper);
      socketClient.off('post:like:update', likeUpdateWrapper);
      socketClient.off('post:comment', commentWrapper);
      socketClient.off('post:delete', deleteWrapper);
      socketClient.off('post:comment:deleted', commentDeletedWrapper);
    };
  }, [selectedPostId, onPostDeleted]);

  const handlePostDelete = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p._id !== postId));
    if (selectedPostId === postId) {
      setSelectedPostId(null);
    }
    onPostDeleted?.(postId);
  };

  const handleLikeUpdate = (postId: string, likeCount: number, isLiked: boolean) => {
    setPosts((prev) =>
      prev.map((p) => (p._id === postId ? { ...p, likeCount, isLiked } : p))
    );
  };

  const handleCommentAdded = () => {
    // Refresh comments for the selected post
    // In a real app, you might want to reload comments here
  };

  const selectedPost = posts.find((p) => p._id === selectedPostId);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-copper-500" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {posts.length === 0 ? (
          <div className="text-center py-12 text-zinc-400">
            No posts yet. Be the first to post!
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              onDelete={handlePostDelete}
              onCommentClick={() => setSelectedPostId(post._id)}
              onLikeUpdate={handleLikeUpdate}
            />
          ))
        )}

        {/* Infinite scroll trigger */}
        {nextCursor && (
          <div ref={observerTarget} className="flex justify-center py-8">
            {isLoadingMore && <Loader2 className="w-6 h-6 animate-spin text-copper-500" />}
          </div>
        )}
      </div>

      {/* Comments Drawer */}
      {selectedPostId && selectedPost && (
        <CommentsDrawer
          postId={selectedPostId}
          isOpen={!!selectedPostId}
          onClose={() => setSelectedPostId(null)}
          commentsDisabled={selectedPost.commentsDisabled}
          onCommentAdded={handleCommentAdded}
        />
      )}
    </>
  );
}

