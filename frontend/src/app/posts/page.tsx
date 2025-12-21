'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { PostFeed } from '@/components/posts/PostFeed';
import { CreatePostModal } from '@/components/posts/CreatePostModal';
import { Plus, Loader2 } from 'lucide-react';
import { socketClient } from '@/lib/socket';

export default function PostsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth, accessToken } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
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
      // Don't disconnect socket on unmount - let it stay connected for other pages
      socketInitialized.current = false;
    };
  }, [isAuthenticated, accessToken, user]);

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

  return (
    <div className="min-h-screen bg-charcoal-950">
      {/* Decorative blurs */}
      <div className="gradient-blur gradient-blur-1 opacity-30" />
      <div className="gradient-blur gradient-blur-2 opacity-30" />

      {/* Container */}
      <div className="relative z-10 max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold text-white">Posts</h1>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 rounded-xl font-medium transition-all duration-300 bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 shadow-lg shadow-copper-500/20 flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Create Post
          </button>
        </div>

        {/* Feed */}
        <PostFeed />

        {/* Create Post Modal */}
        <CreatePostModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onPostCreated={() => {
            // PostFeed will update via socket events
            setShowCreateModal(false);
          }}
        />
      </div>
    </div>
  );
}

