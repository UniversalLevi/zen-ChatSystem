'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { PostCard } from '@/components/posts/PostCard';
import { CommentsDrawer } from '@/components/posts/CommentsDrawer';
import { Loader2, ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { Post } from '@/types';
import { socketClient } from '@/lib/socket';

export default function PostDetailPage() {
  const router = useRouter();
  const params = useParams();
  const postId = params.id as string;
  const { user, isAuthenticated, isLoading, checkAuth, accessToken } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const socketInitialized = useRef(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading && !isAuthenticated) {
      router.push('/auth/login');
    }
  }, [mounted, isLoading, isAuthenticated, router]);

  // Initialize socket connection
  useEffect(() => {
    if (!isAuthenticated || !accessToken || !user) {
      return;
    }

    if (socketInitialized.current) {
      return;
    }
    socketInitialized.current = true;

    socketClient.connect(accessToken);

    return () => {
      socketInitialized.current = false;
    };
  }, [isAuthenticated, accessToken, user]);

  // Load post
  useEffect(() => {
    if (isAuthenticated && postId) {
      loadPost();
    }
  }, [isAuthenticated, postId]);

  // Socket event listeners
  useEffect(() => {
    if (!post) return;

    const handlePostLikeUpdate = (data: { postId: string; likeCount: number; liked: boolean }) => {
      if (post._id === data.postId) {
        setPost((prev) => prev ? { ...prev, likeCount: data.likeCount, isLiked: data.liked } : null);
      }
    };

    const handlePostComment = (data: { postId: string; comment: any }) => {
      if (post._id === data.postId) {
        setPost((prev) => prev ? { ...prev, commentCount: prev.commentCount + 1 } : null);
      }
    };

    const handlePostDelete = (data: { postId: string }) => {
      if (post._id === data.postId) {
        router.push('/posts');
      }
    };

    const handleCommentDeleted = (data: { postId: string; commentId: string }) => {
      if (post._id === data.postId) {
        setPost((prev) => prev ? { ...prev, commentCount: Math.max(0, prev.commentCount - 1) } : null);
      }
    };

    // Wrapper functions to match socket client signature
    const likeUpdateWrapper = (...args: unknown[]) => handlePostLikeUpdate(args[0] as { postId: string; likeCount: number; liked: boolean });
    const commentWrapper = (...args: unknown[]) => handlePostComment(args[0] as { postId: string; comment: any });
    const deleteWrapper = (...args: unknown[]) => handlePostDelete(args[0] as { postId: string });
    const commentDeletedWrapper = (...args: unknown[]) => handleCommentDeleted(args[0] as { postId: string; commentId: string });

    socketClient.on('post:like:update', likeUpdateWrapper);
    socketClient.on('post:comment', commentWrapper);
    socketClient.on('post:delete', deleteWrapper);
    socketClient.on('post:comment:deleted', commentDeletedWrapper);

    return () => {
      socketClient.off('post:like:update', likeUpdateWrapper);
      socketClient.off('post:comment', commentWrapper);
      socketClient.off('post:delete', deleteWrapper);
      socketClient.off('post:comment:deleted', commentDeletedWrapper);
    };
  }, [post, router]);

  const loadPost = async () => {
    setLoading(true);
    try {
      const response = await api.getPostById(postId);
      if (response.data) {
        setPost(response.data);
        setSelectedPostId(postId);
      }
    } catch (error) {
      console.error('Failed to load post:', error);
      // Redirect to posts page if post not found
      router.push('/posts');
    } finally {
      setLoading(false);
    }
  };

  const handlePostDelete = (deletedPostId: string) => {
    if (post?._id === deletedPostId) {
      router.push('/posts');
    }
  };

  const handleLikeUpdate = (postId: string, likeCount: number, isLiked: boolean) => {
    if (post?._id === postId) {
      setPost((prev) => prev ? { ...prev, likeCount, isLiked } : null);
    }
  };

  const handleCommentAdded = () => {
    // Refresh post to get updated comment count
    if (postId) {
      loadPost();
    }
  };

  if (!mounted || isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center shadow-glow-copper">
            <Loader2 className="w-6 h-6 text-charcoal-950 animate-spin" />
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-charcoal-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-copper-500" />
          <p className="text-zinc-400">Loading post...</p>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-charcoal-950 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Post not found</h1>
          <button
            onClick={() => router.push('/posts')}
            className="px-4 py-2 rounded-xl bg-copper-500 text-white hover:bg-copper-600 transition-colors"
          >
            Back to Posts
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-charcoal-950">
      {/* Decorative blurs */}
      <div className="gradient-blur gradient-blur-1 opacity-30" />
      <div className="gradient-blur gradient-blur-2 opacity-30" />

      {/* Container */}
      <div className="relative z-10 max-w-2xl mx-auto px-4 py-8">
        {/* Back button */}
        <button
          onClick={() => router.push('/posts')}
          className="mb-6 flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Posts</span>
        </button>

        {/* Post */}
        <PostCard
          post={post}
          onDelete={handlePostDelete}
          onCommentClick={() => setSelectedPostId(post._id)}
          onLikeUpdate={handleLikeUpdate}
        />

        {/* Comments Drawer */}
        {selectedPostId && post && (
          <CommentsDrawer
            postId={selectedPostId}
            isOpen={!!selectedPostId}
            onClose={() => setSelectedPostId(null)}
            commentsDisabled={post.commentsDisabled}
            onCommentAdded={handleCommentAdded}
          />
        )}
      </div>
    </div>
  );
}

