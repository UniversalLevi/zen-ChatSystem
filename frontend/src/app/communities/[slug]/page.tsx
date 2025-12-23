'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Community, CommunityPost } from '@/types';
import { Loader2, Settings, Plus, Upload, UserPlus, Check, X, Heart, MessageCircle, Edit, Trash2, MoreVertical, LogOut } from 'lucide-react';
import Link from 'next/link';

// Helper to get API URL for image conversion
function getApiUrlForImages(): string {
  if (typeof window === 'undefined') {
    return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  }
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  const currentOrigin = window.location.origin;
  const isLocalhost = currentOrigin.includes('localhost') || currentOrigin.includes('127.0.0.1');
  
  // Always use API URL if set
  if (envUrl) {
    return envUrl;
  }
  
  // For localhost, always use localhost:5000 for API
  if (isLocalhost) {
    return 'http://localhost:5000';
  }
  
  // For production/Cloudflare, use current origin (assuming API is on same domain)
  return currentOrigin;
}

// Helper to fix image URLs
function fixImageUrl(imgUrl: string | undefined | null): string {
  if (!imgUrl) return '';
  
  // If already a full URL, return as is (unless it's localhost:3000 which is wrong)
  if (imgUrl.startsWith('http://') || imgUrl.startsWith('https://')) {
    // Fix incorrect localhost:3000 URLs
    if (imgUrl.includes('localhost:3000')) {
      return imgUrl.replace('localhost:3000', getApiUrlForImages().replace('http://', '').replace('https://', ''));
    }
    return imgUrl;
  }
  
  // If it's a relative path, prepend API URL
  if (imgUrl.startsWith('/')) {
    return `${getApiUrlForImages()}${imgUrl}`;
  }
  
  return imgUrl;
}

export default function CommunityPage() {
  const router = useRouter();
  const params = useParams();
  const slug = params.slug as string;
  const { user, isAuthenticated, isLoading, checkAuth, accessToken } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [isMember, setIsMember] = useState(false);
  const [memberRole, setMemberRole] = useState<string | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'feed' | 'about' | 'members' | 'classroom'>('feed');
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPostModal, setShowPostModal] = useState(false);
  const [postContent, setPostContent] = useState('');
  const [postFiles, setPostFiles] = useState<File[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());
  const [comments, setComments] = useState<Record<string, any[]>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [hasPaid, setHasPaid] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [membershipStatus, setMembershipStatus] = useState<'none' | 'pending' | 'active'>('none');
  const [showRequestModal, setShowRequestModal] = useState(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
    
    // Load Razorpay script
    if (typeof window !== 'undefined' && !(window as any).Razorpay) {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading && !isAuthenticated) {
      router.push('/auth/login');
    }
  }, [mounted, isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (mounted && isAuthenticated && slug && slug !== 'create') {
      loadCommunity();
    }
  }, [mounted, isAuthenticated, slug]);

  useEffect(() => {
    if (community && user) {
      checkMembership();
    }
  }, [community?._id, user?._id]);

  useEffect(() => {
    if (community && !accessDenied && (isMember || isAdmin)) {
      loadPosts();
      loadMembers();
      if (isAdmin) {
        loadPendingRequests();
      }
    }
  }, [community?._id, accessDenied, isMember, isAdmin]);

  // Reload posts when tab changes to feed
  useEffect(() => {
    if (activeTab === 'feed' && community && !accessDenied && (isMember || isAdmin)) {
      loadPosts();
    }
  }, [activeTab, community?._id, accessDenied, isMember, isAdmin]);

  useEffect(() => {
    if (community && !accessDenied) {
      checkMembership();
      if (community.isPaid && user) {
        checkPaymentStatus();
      }
    }
  }, [community, accessDenied, user]);

  const checkPaymentStatus = async () => {
    if (!community || !user) return;
    try {
      const response = await api.getPaymentHistory(community._id);
      if (response.success && response.data) {
        const completedPayment = response.data.find((p: any) => p.status === 'completed');
        setHasPaid(!!completedPayment);
      }
    } catch (error) {
      console.error('Failed to check payment status:', error);
    }
  };

  // Reload posts when tab changes to feed
  useEffect(() => {
    if (activeTab === 'feed' && community && !accessDenied && (isMember || isAdmin)) {
      loadPosts();
    }
  }, [activeTab, community?._id, accessDenied, isMember, isAdmin]);

  // Notification auto-dismiss
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        setNotification(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const showNotification = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotification({ message, type });
  };

  const loadCommunity = async () => {
    try {
      setLoading(true);
      setError(null);
      setAccessDenied(false);
      const response = await api.getCommunityBySlug(slug);
      // Handle both success and accessDenied cases
      if (response.data) {
        setCommunity(response.data);
        // If the slug in the URL doesn't match the actual slug, redirect to correct one
        if (response.data.slug && response.data.slug !== slug) {
          router.replace(`/communities/${response.data.slug}`);
          return;
        }
        // If accessDenied flag is set, mark as access denied
        if ((response as any).accessDenied || !response.success) {
          setAccessDenied(true);
        }
        // After loading community, check membership
        if (user) {
          await checkMembership();
        }
      } else {
        setError('Community not found');
      }
    } catch (error: any) {
      // Suppress console error for expected 403 (access denied), 401, and 404 errors
      // These are handled gracefully by the UI
      if (error.response?.status !== 403 && error.response?.status !== 401 && error.response?.status !== 404) {
        console.error('Failed to load community:', error);
      }
      // Check if it's a 401 (not authenticated)
      if (error.response?.status === 401 || error.message?.includes('No token') || error.message?.includes('Unauthorized')) {
        setError('Please log in to view this community');
        return;
      }
      // Check if it's a 404 (community not found)
      if (error.response?.status === 404) {
        setError('Community not found');
        return;
      }
      // Check if it's a 403 with data (access denied but community exists)
      if (error.response?.status === 403 && error.response?.data?.data) {
        setCommunity(error.response.data.data);
        setAccessDenied(true);
        // Check membership status after setting community
        if (user) {
          await checkMembership();
        }
      } else if (error.message?.includes('403') || error.message?.includes('access')) {
        // Try to get community data anyway
        try {
          const retryResponse = await api.getCommunityBySlug(slug);
          if (retryResponse.data) {
            setCommunity(retryResponse.data);
            setAccessDenied(true);
            if (user) {
              await checkMembership();
            }
          }
        } catch {
          // Check if it's a 404 (community doesn't exist)
          if (error.message?.includes('404') || error.message?.includes('not found') || error.response?.status === 404) {
            setError('Community not found');
          } else {
            setError('Failed to load community');
          }
        }
      } else if (error.message?.includes('404') || error.message?.includes('not found') || error.response?.status === 404) {
        // Community doesn't exist
        setError('Community not found');
      } else {
        setError('Failed to load community');
      }
    } finally {
      setLoading(false);
    }
  };

  const checkMembership = async () => {
    if (!community || !user) return;
    try {
      const response = await api.getCommunityMembers(community._id);
      if (response.success && response.data) {
        const userMembership = response.data.find((m: any) => {
          const memberUserId = m.userId?._id || m.userId;
          return memberUserId === user?._id;
        });
        if (userMembership) {
          if (userMembership.status === 'active') {
            setIsMember(true);
            setMemberRole(userMembership.role);
            setMembershipStatus('active');
            setIsAdmin(userMembership.role === 'admin' || userMembership.role === 'owner' || user?.role === 'ADMIN');
            setAccessDenied(false);
          } else if (userMembership.status === 'pending') {
            setIsMember(false);
            setMemberRole('pending');
            setMembershipStatus('pending');
            setIsAdmin(false);
            setAccessDenied(true); // Block access if pending
          } else {
            setIsMember(false);
            setMembershipStatus('none');
            setIsAdmin(user?.role === 'ADMIN');
            setAccessDenied(true);
          }
        } else {
          setIsMember(false);
          setMembershipStatus('none');
          setIsAdmin(user?.role === 'ADMIN');
          setAccessDenied(true);
        }
      }
    } catch (error) {
      console.error('Failed to check membership:', error);
      setIsMember(false);
      setMembershipStatus('none');
      setAccessDenied(true);
    }
  };

  const loadMembers = async () => {
    if (!community) return;
    try {
      const response = await api.getCommunityMembers(community._id, 1, 100);
      if (response.success && response.data) {
        // Filter out pending members - they should only appear in pending requests
        const activeMembers = response.data.filter((m: any) => m.status === 'active');
        setMembers(activeMembers);
      }
    } catch (error) {
      console.error('Failed to load members:', error);
    }
  };

  const loadPendingRequests = async () => {
    if (!community || !isAdmin) return;
    try {
      const response = await api.getPendingJoinRequests(community._id);
      if (response.success && response.data) {
        setPendingRequests(response.data);
      }
    } catch (error: any) {
      // Suppress 404 errors for pending requests endpoint (no pending requests)
      // Silently handle - no console error needed
      setPendingRequests([]);
    }
  };

  const loadComments = async (postId: string) => {
    try {
      const response = await api.getCommunityComments(postId);
      if (response.success && response.data) {
        const commentsData = Array.isArray(response.data) ? response.data : [];
        setComments({ ...comments, [postId]: commentsData });
      }
    } catch (error) {
      console.error('Failed to load comments:', error);
    }
  };

  const loadPosts = async () => {
    if (!community) return;
    try {
      const response = await api.getCommunityPosts(community._id);
      console.log('Posts response:', response);
      if (response.success) {
        // Backend returns { success: true, data: posts, nextCursor: ... }
        // The API wrapper returns response.data which contains { data: posts, nextCursor }
        // So we need to check response.data.data for the posts array
        let postsData: CommunityPost[] = [];
        if (Array.isArray(response.data)) {
          // If response.data is directly an array
          postsData = response.data;
        } else if (response.data && typeof response.data === 'object' && 'data' in response.data) {
          // If response.data has a data property with the array
          const dataObj = response.data as { data: CommunityPost[]; nextCursor?: string | null };
          if (Array.isArray(dataObj.data)) {
            postsData = dataObj.data;
          }
        }
        setPosts(postsData);
        console.log('Loaded posts:', postsData.length, 'posts:', postsData);
      }
    } catch (error) {
      console.error('Failed to load posts:', error);
      showNotification('Failed to load posts', 'error');
    }
  };

  const handlePayment = async () => {
    if (!community || !community.isPaid || !community.price) {
      showNotification('Payment information is not available for this community', 'error');
      return;
    }
    
    setIsProcessingPayment(true);
    try {
      // Create payment order
      const orderResponse = await api.createPaymentOrder(community._id);
      if (!orderResponse.success || !orderResponse.data) {
        const errorMessage = orderResponse.error || 'Failed to create payment order';
        throw new Error(errorMessage);
      }

      const order = orderResponse.data;
      const razorpayKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || order.keyId;

      // Check if Razorpay is loaded
      if (typeof window === 'undefined' || !(window as any).Razorpay) {
        throw new Error('Razorpay SDK not loaded');
      }

      const Razorpay = (window as any).Razorpay;
      
      const options = {
        key: razorpayKeyId,
        amount: order.amount * 100, // Convert to paise
        currency: order.currency,
        name: community.name,
        description: `Join ${community.name}`,
        order_id: order.orderId,
        handler: async (response: any) => {
          try {
            // Verify payment
            const verifyResponse = await api.verifyPayment(
              community._id,
              response.razorpay_order_id,
              response.razorpay_payment_id,
              response.razorpay_signature
            );

            if (verifyResponse.success) {
              setHasPaid(true);
              setIsMember(true);
              setAccessDenied(false);
              setMembershipStatus('active');
              showNotification('Payment successful! You have been added to the community.', 'success');
              // Payment verification already creates membership, just reload
              await loadCommunity();
              await checkMembership();
              // Reload posts and members after membership check
              setTimeout(async () => {
                await checkMembership();
                await loadPosts();
                await loadMembers();
              }, 500);
            } else {
              throw new Error('Payment verification failed');
            }
          } catch (error: any) {
            showNotification(error?.message || 'Payment verification failed', 'error');
          } finally {
            setIsProcessingPayment(false);
          }
        },
        prefill: {
          name: user?.displayName || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: {
          color: '#D97706', // Copper color
        },
        modal: {
          ondismiss: () => {
            setIsProcessingPayment(false);
          },
        },
      };

      const razorpay = new Razorpay(options);
      razorpay.open();
    } catch (error: any) {
      // Extract error message from response if available
      let errorMessage = 'Failed to initiate payment';
      if (error?.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error?.message) {
        errorMessage = error.message;
      }
      showNotification(errorMessage, 'error');
      setIsProcessingPayment(false);
    }
  };

  const handleRequestJoin = async () => {
    if (!community) return;
    try {
      const response = await api.joinCommunity(community._id);
      if (response.success) {
        const membership = response.data;
        
        // Check if auto-approved (status is active)
        if (membership && membership.status === 'active') {
          setIsMember(true);
          setAccessDenied(false);
          setMembershipStatus('active');
          showNotification('Successfully joined the community!', 'success');
          await loadCommunity();
          await checkMembership();
        } else {
          // Pending approval
          setIsMember(false);
          setAccessDenied(true);
          setMembershipStatus('pending');
          setShowRequestModal(true);
          showNotification('Join request submitted! Waiting for admin approval.', 'info');
          await checkMembership();
        }
      }
    } catch (error: any) {
      if (error?.message?.includes('PAYMENT_REQUIRED') || error?.message?.includes('Payment required')) {
        // Payment required - show payment button
        if (community.isPaid) {
          // Don't show error, just don't join
          return;
        }
      }
      showNotification(error?.message || 'Failed to request join', 'error');
    }
  };

  const handleApproveRequest = async (userId: string) => {
    if (!community) return;
    try {
      const response = await api.approveJoinRequest(community._id, userId);
      if (response.success) {
        showNotification('Join request approved!', 'success');
        await loadPendingRequests();
        await loadMembers();
      }
    } catch (error: any) {
      showNotification(error?.message || 'Failed to approve request', 'error');
    }
  };

  const handleRejectRequest = async (userId: string) => {
    if (!community) return;
    try {
      const response = await api.rejectJoinRequest(community._id, userId);
      if (response.success) {
        showNotification('Join request rejected', 'info');
        await loadPendingRequests();
      }
    } catch (error: any) {
      showNotification(error?.message || 'Failed to reject request', 'error');
    }
  };

  const handleCreatePost = async () => {
    if (!community || !postContent.trim()) return;
    try {
      const response = await api.createCommunityPost(community._id, postContent, postFiles.length > 0 ? postFiles : undefined);
      if (response.success) {
        setPostContent('');
        setPostFiles([]);
        setShowPostModal(false);
        
        // Show success notification
        showNotification('Post created successfully!', 'success');
        
        // Reload posts immediately
        await loadPosts();
      }
    } catch (error: any) {
      console.error('Failed to create post:', error);
      showNotification(error?.message || 'Failed to create post', 'error');
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm('Are you sure you want to delete this post? This action cannot be undone.')) {
      return;
    }
    try {
      const response = await api.deleteCommunityPost(postId);
      if (response.success) {
        await loadPosts();
        showNotification('Post deleted successfully!', 'success');
      }
    } catch (error: any) {
      console.error('Failed to delete post:', error);
      showNotification(error?.message || 'Failed to delete post', 'error');
    }
  };

  const handleUpdateCommunity = async (formData: any) => {
    if (!community) return;
    try {
      const response = await api.updateCommunity(community._id, formData);
      if (response.success && response.data) {
        setCommunity(response.data);
        setShowEditModal(false);
        showNotification('Community updated successfully!', 'success');
      }
    } catch (error: any) {
      showNotification(error?.message || 'Failed to update community', 'error');
    }
  };

  const handleDeleteCommunity = async () => {
    if (!community) return;
    
    const confirmMessage = `Are you sure you want to delete "${community.name}"? This action cannot be undone and will permanently delete the community, all posts, members, and courses.`;
    if (!confirm(confirmMessage)) {
      return;
    }

    try {
      const response = await api.deleteCommunity(community._id);
      if (response.success) {
        showNotification('Community deleted successfully', 'success');
        // Redirect to communities list after a short delay
        setTimeout(() => {
          router.push('/communities');
        }, 1500);
      }
    } catch (error: any) {
      showNotification(error?.message || 'Failed to delete community', 'error');
    }
  };

  const handleLeaveCommunity = async () => {
    if (!community) return;
    
    const confirmMessage = `Are you sure you want to leave "${community.name}"? You will need to request to join again if it's a private community.`;
    if (!confirm(confirmMessage)) {
      return;
    }

    try {
      const response = await api.leaveCommunity(community._id);
      if (response.success) {
        showNotification('Left community successfully', 'success');
        // Redirect to communities list after a short delay
        setTimeout(() => {
          router.push('/communities');
        }, 1500);
      }
    } catch (error: any) {
      showNotification(error?.message || 'Failed to leave community', 'error');
    }
  };

  if (!mounted || isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-charcoal-950">
        <Loader2 className="w-8 h-8 text-copper-500 animate-spin" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-charcoal-950">
        <Loader2 className="w-8 h-8 text-copper-500 animate-spin" />
      </div>
    );
  }

  if (error && !community) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-charcoal-950">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-8">
            <h2 className="text-2xl font-bold text-white mb-2">Community Not Found</h2>
            <p className="text-charcoal-400 mb-6">
              The community you're looking for doesn't exist or may have been removed.
            </p>
            <div className="flex gap-3 justify-center">
              <Link
                href="/communities"
                className="px-6 py-3 rounded-xl font-medium bg-copper-500 text-charcoal-950 hover:bg-copper-400 transition-colors"
              >
                Browse Communities
              </Link>
              <button
                onClick={() => router.back()}
                className="px-6 py-3 rounded-xl font-medium bg-charcoal-800 text-white hover:bg-charcoal-700 transition-colors"
              >
                Go Back
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!community) return null;

  // Show access denied UI for communities requiring membership
  if (accessDenied && !isMember) {
    const isPublic = community.visibility === 'public';
    const isPrivate = community.visibility === 'private';
    const isPending = membershipStatus === 'pending';
    
    return (
      <div className="min-h-screen bg-charcoal-950">
        <div className="bg-charcoal-900 border-b border-charcoal-700">
          {community.coverImage && (
            <div className="h-48 w-full">
              <img
                src={fixImageUrl(community.coverImage)}
                alt={community.name}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="max-w-6xl mx-auto px-4 py-6">
            <h1 className="text-3xl font-bold text-white mb-2">{community.name}</h1>
            {community.description && (
              <p className="text-charcoal-400">{community.description}</p>
            )}
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-4 py-12">
          <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-8 text-center">
            {isPending ? (
              <>
                <h2 className="text-2xl font-bold text-white mb-4">Request Pending</h2>
                <p className="text-charcoal-400 mb-6">
                  Your join request has been submitted and is waiting for admin approval.
                  You'll be able to access the community once your request is approved.
                </p>
                <div className="px-6 py-3 rounded-xl font-medium bg-charcoal-800 text-charcoal-300 flex items-center justify-center gap-2 mx-auto max-w-xs">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Waiting for Approval...
                </div>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-bold text-white mb-4">
                  {isPublic ? 'Join to Access' : 'Private Community'}
                </h2>
                <p className="text-charcoal-400 mb-6">
                  {isPublic 
                    ? 'You need to join this community to view its content.'
                    : isPrivate && community.isPaid
                    ? 'This is a paid private community. You need to pay to join.'
                    : 'This is a private community. You need to request access to join.'}
                </p>
                {community.isPaid && community.price ? (
                  <button
                    onClick={handlePayment}
                    disabled={isProcessingPayment}
                    className="px-6 py-3 rounded-xl font-medium bg-copper-500 text-charcoal-950 hover:bg-copper-400 transition-colors flex items-center gap-2 mx-auto disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isProcessingPayment ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-5 h-5" />
                        Pay & Join ({community.currency} {community.price})
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    onClick={handleRequestJoin}
                    className="px-6 py-3 rounded-xl font-medium bg-copper-500 text-charcoal-950 hover:bg-copper-400 transition-colors flex items-center gap-2 mx-auto"
                  >
                    <UserPlus className="w-5 h-5" />
                    {isPublic ? 'Join Community' : 'Request to Join'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        
        {/* Request Submitted Modal */}
        {showRequestModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-8 max-w-md mx-4">
              <h3 className="text-2xl font-bold text-white mb-4">Request Submitted</h3>
              <p className="text-charcoal-400 mb-6">
                {community.autoApprove 
                  ? 'You have successfully joined the community!'
                  : 'Your join request has been submitted. You will be notified once an admin approves your request.'}
              </p>
              <button
                onClick={() => setShowRequestModal(false)}
                className="px-6 py-3 rounded-xl font-medium bg-copper-500 text-charcoal-950 hover:bg-copper-400 transition-colors w-full"
              >
                OK
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-charcoal-950">
      {/* Header */}
      <div className="bg-charcoal-900 border-b border-charcoal-700 relative">
        {community.coverImage && (
          <div className="h-48 w-full relative group">
            <img
              src={fixImageUrl(community.coverImage)}
              alt={community.name}
              className="w-full h-full object-cover"
            />
            {isAdmin && (
              <button
                onClick={() => setShowEditModal(true)}
                className="absolute top-4 right-4 p-2 bg-charcoal-900/80 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Upload className="w-5 h-5 text-white" />
              </button>
            )}
          </div>
        )}
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">{community.name}</h1>
              {community.description && (
                <p className="text-charcoal-400">{community.description}</p>
              )}
            </div>
            <div className="flex items-center gap-3">
              {!isMember && memberRole !== 'pending' && (
                <>
                  {community.isPaid && community.price ? (
                    <button
                      onClick={handlePayment}
                      disabled={isProcessingPayment}
                      className="px-6 py-3 rounded-xl font-medium bg-copper-500 text-charcoal-950 hover:bg-copper-400 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isProcessingPayment ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-5 h-5" />
                          Pay & Join ({community.currency} {community.price})
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      onClick={handleRequestJoin}
                      className="px-6 py-3 rounded-xl font-medium bg-copper-500 text-charcoal-950 hover:bg-copper-400 transition-colors flex items-center gap-2"
                    >
                      <UserPlus className="w-5 h-5" />
                      Join Community
                    </button>
                  )}
                </>
              )}
              {memberRole === 'pending' && (
                <div className="px-6 py-3 rounded-xl font-medium bg-charcoal-800 text-charcoal-300 flex items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Request Pending
                </div>
              )}
              {isMember && memberRole !== 'owner' && (
                <button
                  onClick={handleLeaveCommunity}
                  className="px-4 py-2 rounded-xl font-medium bg-red-600 text-white hover:bg-red-700 transition-colors flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Leave Community
                </button>
              )}
              {memberRole === 'owner' && (
                <>
                  <button
                    onClick={() => setShowEditModal(true)}
                    className="p-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 transition-colors"
                    title="Edit Community"
                  >
                    <Settings className="w-5 h-5 text-white" />
                  </button>
                  <button
                    onClick={handleDeleteCommunity}
                    className="px-4 py-2 rounded-xl font-medium bg-red-600 text-white hover:bg-red-700 transition-colors flex items-center gap-2"
                    title="Delete Community"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Community
                  </button>
                </>
              )}
              {isAdmin && memberRole !== 'owner' && (
                <button
                  onClick={() => setShowEditModal(true)}
                  className="p-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 transition-colors"
                  title="Edit Community"
                >
                  <Settings className="w-5 h-5 text-white" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex gap-4 border-b border-charcoal-700">
          {(['feed', 'about', 'members', 'classroom'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-3 font-medium transition-colors ${
                activeTab === tab
                  ? 'text-copper-500 border-b-2 border-copper-500'
                  : 'text-charcoal-400 hover:text-white'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="py-6">
          {activeTab === 'feed' && (
            <div>
              {isMember && (
                <div className="mb-6">
                  <button
                    onClick={() => setShowPostModal(true)}
                    className="w-full p-4 bg-charcoal-900 border border-charcoal-700 rounded-xl text-left hover:bg-charcoal-800 transition-colors flex items-center gap-2"
                  >
                    <Plus className="w-5 h-5 text-charcoal-400" />
                    <span className="text-charcoal-400">Create a post...</span>
                  </button>
                </div>
              )}
              {posts.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-charcoal-400">No posts yet. Be the first to post!</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {posts.map((post) => (
                    <div
                      key={post._id}
                      className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-copper-500 flex items-center justify-center">
                            {post.authorId?.profilePicture ? (
                              <img
                                src={fixImageUrl(post.authorId.profilePicture)}
                                alt={post.authorId.displayName}
                                className="w-full h-full rounded-full object-cover"
                              />
                            ) : (
                              <span className="text-charcoal-950 font-semibold">
                                {post.authorId?.displayName?.[0] || 'U'}
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="text-white font-medium">{post.authorId?.displayName || 'Unknown'}</p>
                            <p className="text-charcoal-400 text-sm">
                              {new Date(post.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        {(isAdmin || memberRole === 'moderator' || post.authorId?._id === user?._id) && (
                          <button
                            onClick={() => handleDeletePost(post._id)}
                            className="p-2 text-red-500 hover:text-red-400 hover:bg-charcoal-800 rounded-lg transition-colors"
                            title="Delete post"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <p className="text-white mb-4">{post.content}</p>
                            {post.media && post.media.length > 0 && (
                              <div className="grid grid-cols-2 gap-2 mb-4">
                                {post.media.map((media, idx) => {
                                  // Convert relative URLs to absolute using API URL
                                  let imageUrl = media.url || '';
                                  if (imageUrl) {
                                    // Always ensure we have the correct API URL
                                    if (imageUrl.startsWith('/') && !imageUrl.startsWith('//')) {
                                      // Relative URL - convert to absolute using API URL
                                      imageUrl = `${getApiUrlForImages()}${imageUrl}`;
                                    } else if (imageUrl.startsWith('http://localhost:5000') || imageUrl.startsWith('https://localhost:5000')) {
                                      // Replace localhost with API URL if on Cloudflare tunnel
                                      if (typeof window !== 'undefined' && !window.location.origin.includes('localhost')) {
                                        imageUrl = imageUrl.replace(/https?:\/\/localhost:5000/, getApiUrlForImages());
                                      }
                                    } else if (!imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
                                      // If it doesn't start with http, assume it's relative
                                      imageUrl = `${getApiUrlForImages()}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
                                    }
                                  }
                                  return (
                                    <img
                                      key={idx}
                                      src={imageUrl}
                                      alt={media.filename || `Media ${idx + 1}`}
                                      className="w-full h-48 object-cover rounded-lg"
                                      onError={(e) => {
                                        console.error('Failed to load image:', imageUrl);
                                        (e.target as HTMLImageElement).style.display = 'none';
                                      }}
                                    />
                                  );
                                })}
                              </div>
                            )}
                      {/* Like and Comment Buttons */}
                      <div className="flex items-center gap-4 mt-4 pt-4 border-t border-charcoal-700">
                        <button
                          onClick={async () => {
                            if (!user) return;
                            try {
                              const response = await api.likeCommunityPost(post._id);
                              if (response.success) {
                                // Reload posts to get updated like count
                                await loadPosts();
                              }
                            } catch (error: any) {
                              showNotification(error?.message || 'Failed to like post', 'error');
                            }
                          }}
                          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                            (user?._id && (post.likes?.includes(user._id) || (Array.isArray(post.likes) && post.likes.some((like: any) => (like._id || like) === user._id))))
                              ? 'bg-red-600 text-white hover:bg-red-700'
                              : 'bg-charcoal-800 text-charcoal-300 hover:bg-charcoal-700'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${(user?._id && (post.likes?.includes(user._id) || (Array.isArray(post.likes) && post.likes.some((like: any) => (like._id || like) === user._id)))) ? 'fill-current' : ''}`} />
                          <span>{Array.isArray(post.likes) ? post.likes.length : 0}</span>
                        </button>
                        <button
                          onClick={() => {
                            const newExpanded = new Set(expandedComments);
                            if (newExpanded.has(post._id)) {
                              newExpanded.delete(post._id);
                            } else {
                              newExpanded.add(post._id);
                              // Load comments if not already loaded
                              if (!comments[post._id]) {
                                loadComments(post._id);
                              }
                            }
                            setExpandedComments(newExpanded);
                          }}
                          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-charcoal-800 text-charcoal-300 hover:bg-charcoal-700 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Comment</span>
                        </button>
                      </div>

                      {/* Comments Section */}
                      {expandedComments.has(post._id) && (
                        <div className="mt-4 pt-4 border-t border-charcoal-700">
                          {/* Comment Input */}
                          {isMember && (
                            <div className="mb-4">
                              <textarea
                                value={commentInputs[post._id] || ''}
                                onChange={(e) => {
                                  setCommentInputs({ ...commentInputs, [post._id]: e.target.value });
                                }}
                                placeholder="Write a comment..."
                                className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white mb-2"
                                rows={2}
                              />
                              <button
                                onClick={async () => {
                                  const content = commentInputs[post._id]?.trim();
                                  if (!content) return;
                                  try {
                                    const response = await api.createCommunityComment(post._id, content);
                                    if (response.success) {
                                      setCommentInputs({ ...commentInputs, [post._id]: '' });
                                      await loadComments(post._id);
                                      showNotification('Comment added!', 'success');
                                    }
                                  } catch (error: any) {
                                    showNotification(error?.message || 'Failed to add comment', 'error');
                                  }
                                }}
                                disabled={!commentInputs[post._id]?.trim()}
                                className="px-4 py-2 bg-copper-500 text-charcoal-950 rounded-lg hover:bg-copper-400 transition-colors disabled:opacity-50"
                              >
                                Post Comment
                              </button>
                            </div>
                          )}

                          {/* Comments List */}
                          <div className="space-y-3">
                            {comments[post._id]?.map((comment: any) => (
                              <div key={comment._id} className="flex items-start gap-3 p-3 bg-charcoal-800 rounded-lg">
                                <div className="w-8 h-8 rounded-full bg-copper-500 flex items-center justify-center flex-shrink-0">
                                  {comment.authorId?.profilePicture ? (
                                    <img
                                      src={fixImageUrl(comment.authorId.profilePicture)}
                                      alt={comment.authorId.displayName}
                                      className="w-full h-full rounded-full object-cover"
                                    />
                                  ) : (
                                    <span className="text-charcoal-950 font-semibold text-xs">
                                      {comment.authorId?.displayName?.[0] || 'U'}
                                    </span>
                                  )}
                                </div>
                                <div className="flex-1">
                                  <p className="text-white font-medium text-sm">{comment.authorId?.displayName || 'Unknown'}</p>
                                  <p className="text-charcoal-300 text-sm">{comment.content}</p>
                                  <p className="text-charcoal-500 text-xs mt-1">
                                    {new Date(comment.createdAt).toLocaleDateString()}
                                  </p>
                                </div>
                              </div>
                            ))}
                            {comments[post._id]?.length === 0 && (
                              <p className="text-charcoal-400 text-sm text-center py-4">No comments yet</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'about' && (
            <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6">
              <h2 className="text-xl font-semibold text-white mb-4">About</h2>
              {community.description && (
                <p className="text-charcoal-300 mb-4">{community.description}</p>
              )}
              {community.rules && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Rules</h3>
                  <p className="text-charcoal-300 whitespace-pre-wrap">{community.rules}</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'members' && (
            <div>
              {isAdmin && pendingRequests.length > 0 && (
                <div className="mb-6 bg-charcoal-900 border border-charcoal-700 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-white mb-4">Pending Join Requests</h3>
                  <div className="space-y-3">
                    {pendingRequests.map((request: any) => (
                      <div key={request._id} className="flex items-center justify-between p-3 bg-charcoal-800 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-copper-500 flex items-center justify-center">
                            {request.userId?.profilePicture ? (
                              <img
                                src={fixImageUrl(request.userId.profilePicture)}
                                alt={request.userId.displayName}
                                className="w-full h-full rounded-full object-cover"
                              />
                            ) : (
                              <span className="text-charcoal-950 font-semibold">
                                {request.userId?.displayName?.[0] || 'U'}
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="text-white font-medium">{request.userId?.displayName || 'Unknown'}</p>
                            <p className="text-charcoal-400 text-sm">{request.userId?.username || ''}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleApproveRequest(request.userId?._id || request.userId)}
                            className="p-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                          >
                            <Check className="w-4 h-4 text-white" />
                          </button>
                          <button
                            onClick={() => handleRejectRequest(request.userId?._id || request.userId)}
                            className="p-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                          >
                            <X className="w-4 h-4 text-white" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6">
                <h2 className="text-xl font-semibold text-white mb-4">Members ({members.length})</h2>
                <div className="space-y-3">
                  {members.map((member: any) => (
                    <div key={member._id} className="flex items-center gap-3 p-3 bg-charcoal-800 rounded-lg">
                      <div className="w-10 h-10 rounded-full bg-copper-500 flex items-center justify-center">
                        {member.userId?.profilePicture ? (
                          <img
                            src={fixImageUrl(member.userId.profilePicture)}
                            alt={member.userId.displayName}
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          <span className="text-charcoal-950 font-semibold">
                            {member.userId?.displayName?.[0] || 'U'}
                          </span>
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-white font-medium">{member.userId?.displayName || 'Unknown'}</p>
                        <p className="text-charcoal-400 text-sm">
                          {member.role} • Joined {new Date(member.joinedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'classroom' && (
            <ClassroomTab community={community} isAdmin={isAdmin} isMember={isMember} showNotification={showNotification} />
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {showEditModal && isAdmin && (
        <EditCommunityModal
          community={community}
          onClose={() => setShowEditModal(false)}
          onSave={handleUpdateCommunity}
        />
      )}

      {/* Post Modal */}
      {showPostModal && (
        <PostModal
          onClose={() => {
            setShowPostModal(false);
            setPostContent('');
            setPostFiles([]);
          }}
          onSubmit={handleCreatePost}
          content={postContent}
          setContent={setPostContent}
          files={postFiles}
          setFiles={setPostFiles}
        />
      )}

      {/* Notification Toast */}
      {notification && (
        <div className="fixed bottom-4 right-4 z-50">
          <div
            className={`px-6 py-4 rounded-lg shadow-lg flex items-center gap-3 min-w-[300px] ${
              notification.type === 'success'
                ? 'bg-green-600 text-white'
                : notification.type === 'error'
                ? 'bg-red-600 text-white'
                : 'bg-blue-600 text-white'
            }`}
          >
            <span className="flex-1">{notification.message}</span>
            <button
              onClick={() => setNotification(null)}
              className="ml-2 text-white hover:text-gray-200 text-xl font-bold"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function EditCommunityModal({ community, onClose, onSave }: any) {
  const [formData, setFormData] = useState({
    name: community.name,
    description: community.description || '',
    coverImage: community.coverImage || '',
    rules: community.rules || '',
    autoApprove: community.autoApprove || false,
    isPaid: community.isPaid || false,
    price: community.price || 0,
    currency: community.currency || 'INR',
  });
  const [uploading, setUploading] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploadFormData = new FormData();
      uploadFormData.append('file', file);
      const response = await api.uploadImage(uploadFormData);
      if (response.success && response.data) {
        const imageUrl = response.data.url || response.data.path || (response.data.data?.url);
        if (imageUrl) {
          setFormData({ ...formData, coverImage: imageUrl });
        }
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold text-white mb-4">Edit Community</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-white mb-2">Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-white mb-2">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
              rows={4}
            />
          </div>
          <div>
            <label className="block text-white mb-2">Cover Image (Backdrop)</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white mb-2"
              disabled={uploading}
            />
            {uploading && (
              <p className="text-charcoal-400 text-sm mb-2">Uploading...</p>
            )}
            {formData.coverImage && (
              <div className="mt-2">
                <img src={formData.coverImage} alt="Cover preview" className="w-full h-48 object-cover rounded-lg" />
                <button
                  onClick={() => setFormData({ ...formData, coverImage: '' })}
                  className="mt-2 px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700"
                >
                  Remove Image
                </button>
              </div>
            )}
          </div>
          <div>
            <label className="block text-white mb-2">Rules</label>
            <textarea
              value={formData.rules}
              onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
              className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
              rows={6}
            />
          </div>
          {community.visibility === 'private' && (
            <>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.autoApprove}
                  onChange={(e) => setFormData({ ...formData, autoApprove: e.target.checked })}
                  className="w-4 h-4"
                />
                <label className="text-white">Auto-approve join requests</label>
              </div>
              <div className="border-t border-charcoal-700 pt-4 mt-4">
                <h3 className="text-lg font-semibold text-white mb-4">Payment Settings</h3>
                <div className="flex items-center gap-2 mb-4">
                  <input
                    type="checkbox"
                    checked={formData.isPaid}
                    onChange={(e) => {
                      const isPaid = e.target.checked;
                      setFormData({
                        ...formData,
                        isPaid,
                        price: isPaid ? (formData.price || 0) : 0,
                      });
                    }}
                    className="w-4 h-4"
                  />
                  <label className="text-white">Make this a paid community</label>
                </div>
                {formData.isPaid && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-white mb-2">Price</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.price}
                        onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                        className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-white mb-2">Currency</label>
                      <select
                        value={formData.currency}
                        onChange={(e) => setFormData({ ...formData, currency: e.target.value as 'INR' | 'USD' | 'EUR' })}
                        className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                      >
                        <option value="INR">INR (Indian Rupees)</option>
                        <option value="USD">USD (US Dollars)</option>
                        <option value="EUR">EUR (Euros)</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
          <div className="flex gap-3">
            <button
              onClick={() => onSave(formData)}
              className="px-4 py-2 bg-copper-500 text-charcoal-950 rounded-lg hover:bg-copper-400 transition-colors"
            >
              Save
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-charcoal-800 text-white rounded-lg hover:bg-charcoal-700 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ClassroomTab({ community, isAdmin, isMember, showNotification }: { community: Community; isAdmin: boolean; isMember: boolean; showNotification: (message: string, type?: 'success' | 'error' | 'info') => void }) {
  const { user } = useAuthStore();
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [lessons, setLessons] = useState<Record<string, any[]>>({});
  const [showCreateCourse, setShowCreateCourse] = useState(false);
  const [showCreateLesson, setShowCreateLesson] = useState(false);
  const [showEditLesson, setShowEditLesson] = useState(false);
  const [editingLesson, setEditingLesson] = useState<any | null>(null);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDescription, setCourseDescription] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [lessonVideoUrl, setLessonVideoUrl] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (community) {
      // Try to load courses if user is viewing the community
      // The backend will handle permission checks
      loadCourses();
    }
  }, [community?._id]);

  const loadCourses = async () => {
    if (!community) return;
    try {
      setLoading(true);
      const response = await api.getCommunityCourses(community._id);
      console.log('Courses response:', response);
      if (response.success) {
        const coursesData = response.data || [];
        const coursesArray = Array.isArray(coursesData) ? coursesData : [];
        console.log('Setting courses:', coursesArray);
        setCourses(coursesArray);
      } else {
        console.error('Failed to load courses - response not successful:', response);
        setCourses([]);
      }
    } catch (error: any) {
      console.error('Failed to load courses:', error);
      console.error('Error details:', error?.response?.data || error?.message);
      setCourses([]);
      showNotification(error?.response?.data?.error || error?.message || 'Failed to load courses', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadLessons = async (courseId: string) => {
    try {
      const response = await api.getCourseLessons(courseId);
      if (response.success && response.data) {
        setLessons({ ...lessons, [courseId]: Array.isArray(response.data) ? response.data : [] });
      }
    } catch (error) {
      console.error('Failed to load lessons:', error);
    }
  };

  const handleCreateCourse = async () => {
    if (!community || !courseTitle.trim()) return;
    try {
      const response = await api.createCommunityCourse(community._id, {
        title: courseTitle,
        description: courseDescription || undefined,
        isPublished: true, // Default to published so it's visible immediately
      });
      if (response.success) {
        setCourseTitle('');
        setCourseDescription('');
        setShowCreateCourse(false);
        await loadCourses();
        showNotification('Course created successfully!', 'success');
      }
    } catch (error: any) {
      console.error('Failed to create course:', error);
      showNotification(error?.message || 'Failed to create course', 'error');
    }
  };

  const handleCreateLesson = async () => {
    if (!selectedCourse || !lessonTitle.trim()) return;
    try {
      const response = await api.createCourseLesson(selectedCourse, {
        title: lessonTitle,
        content: lessonContent || undefined,
        videoUrl: lessonVideoUrl || undefined,
      });
      if (response.success) {
        setLessonTitle('');
        setLessonContent('');
        setLessonVideoUrl('');
        setShowCreateLesson(false);
        await loadLessons(selectedCourse);
        showNotification('Lesson created successfully!', 'success');
      }
    } catch (error: any) {
      console.error('Failed to create lesson:', error);
      showNotification(error?.message || 'Failed to create lesson', 'error');
    }
  };

  const handleEditLesson = (lesson: any) => {
    setEditingLesson(lesson);
    setLessonTitle(lesson.title);
    setLessonContent(lesson.content || '');
    setLessonVideoUrl(lesson.videoUrl || '');
    setShowEditLesson(true);
  };

  const handleUpdateLesson = async () => {
    if (!editingLesson || !lessonTitle.trim()) return;
    try {
      const response = await api.updateCourseLesson(editingLesson._id, {
        title: lessonTitle,
        content: lessonContent || undefined,
        videoUrl: lessonVideoUrl || undefined,
      });
      if (response.success) {
        setLessonTitle('');
        setLessonContent('');
        setLessonVideoUrl('');
        setEditingLesson(null);
        setShowEditLesson(false);
        if (selectedCourse) {
          await loadLessons(selectedCourse);
        }
        showNotification('Lesson updated successfully!', 'success');
      }
    } catch (error: any) {
      console.error('Failed to update lesson:', error);
      showNotification(error?.message || 'Failed to update lesson', 'error');
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    if (!confirm('Are you sure you want to delete this lesson? This action cannot be undone.')) {
      return;
    }
    try {
      const response = await api.deleteCourseLesson(lessonId);
      if (response.success) {
        if (selectedCourse) {
          await loadLessons(selectedCourse);
        }
        showNotification('Lesson deleted successfully!', 'success');
      }
    } catch (error: any) {
      console.error('Failed to delete lesson:', error);
      showNotification(error?.message || 'Failed to delete lesson', 'error');
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!confirm('Are you sure you want to delete this course? This will also delete all lessons in this course. This action cannot be undone.')) {
      return;
    }
    try {
      const response = await api.deleteCommunityCourse(courseId);
      if (response.success) {
        await loadCourses();
        showNotification('Course deleted successfully!', 'success');
      }
    } catch (error: any) {
      console.error('Failed to delete course:', error);
      showNotification(error?.message || 'Failed to delete course', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 text-copper-500 animate-spin" />
      </div>
    );
  }

  return (
    <div>
      {isAdmin && (
        <div className="mb-6">
          <button
            onClick={() => setShowCreateCourse(true)}
            className="px-4 py-2 bg-copper-500 text-charcoal-950 rounded-lg hover:bg-copper-400 transition-colors"
          >
            Create Course
          </button>
        </div>
      )}

      {courses.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-charcoal-400">No courses yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {courses.map((course) => (
            <div key={course._id} className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-semibold text-white mb-2">{course.title}</h3>
                  {course.description && (
                    <p className="text-charcoal-300">{course.description}</p>
                  )}
                </div>
                {isAdmin && (
                  <div className="flex gap-2 ml-4">
                    <button
                      onClick={() => {
                        setSelectedCourse(course._id);
                        setShowCreateLesson(true);
                      }}
                      className="px-4 py-2 bg-copper-500 text-charcoal-950 rounded-lg hover:bg-copper-400 transition-colors text-sm"
                    >
                      Add Lesson
                    </button>
                    <button
                      onClick={() => handleDeleteCourse(course._id)}
                      className="p-2 text-red-500 hover:text-red-400 hover:bg-charcoal-800 rounded-lg transition-colors"
                      title="Delete course"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              <button
                onClick={() => {
                  if (selectedCourse === course._id) {
                    setSelectedCourse(null);
                  } else {
                    setSelectedCourse(course._id);
                    if (!lessons[course._id]) {
                      loadLessons(course._id);
                    }
                  }
                }}
                className="text-copper-500 hover:text-copper-400 text-sm"
              >
                {selectedCourse === course._id ? 'Hide' : 'Show'} Lessons
              </button>
              {selectedCourse === course._id && lessons[course._id] && (
                <div className="mt-4 space-y-2">
                  {lessons[course._id].map((lesson) => (
                    <div key={lesson._id} className="p-3 bg-charcoal-800 rounded-lg">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="text-white font-medium">{lesson.title}</h4>
                          {lesson.content && (
                            <p className="text-charcoal-300 text-sm mt-1">{lesson.content.substring(0, 100)}...</p>
                          )}
                          {lesson.videoUrl && (
                            <a
                              href={lesson.videoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-copper-500 hover:text-copper-400 text-sm mt-2 inline-block"
                            >
                              Watch Video
                            </a>
                          )}
                        </div>
                        {isAdmin && (
                          <div className="flex gap-2 ml-4">
                            <button
                              onClick={() => handleEditLesson(lesson)}
                              className="p-2 text-copper-500 hover:text-copper-400 hover:bg-charcoal-700 rounded-lg transition-colors"
                              title="Edit lesson"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteLesson(lesson._id)}
                              className="p-2 text-red-500 hover:text-red-400 hover:bg-charcoal-700 rounded-lg transition-colors"
                              title="Delete lesson"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Course Modal */}
      {showCreateCourse && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6 max-w-2xl w-full mx-4">
            <h2 className="text-2xl font-bold text-white mb-4">Create Course</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-white mb-2">Title</label>
                <input
                  type="text"
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-white mb-2">Description</label>
                <textarea
                  value={courseDescription}
                  onChange={(e) => setCourseDescription(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                  rows={4}
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleCreateCourse}
                  disabled={!courseTitle.trim()}
                  className="px-4 py-2 bg-copper-500 text-charcoal-950 rounded-lg hover:bg-copper-400 transition-colors disabled:opacity-50"
                >
                  Create
                </button>
                <button
                  onClick={() => {
                    setShowCreateCourse(false);
                    setCourseTitle('');
                    setCourseDescription('');
                  }}
                  className="px-4 py-2 bg-charcoal-800 text-white rounded-lg hover:bg-charcoal-700 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Lesson Modal */}
      {showCreateLesson && selectedCourse && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold text-white mb-4">Create Lesson</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-white mb-2">Title</label>
                <input
                  type="text"
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-white mb-2">Content</label>
                <textarea
                  value={lessonContent}
                  onChange={(e) => setLessonContent(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                  rows={6}
                />
              </div>
              <div>
                <label className="block text-white mb-2">Video URL (optional)</label>
                <input
                  type="url"
                  value={lessonVideoUrl}
                  onChange={(e) => setLessonVideoUrl(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                  placeholder="https://..."
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleCreateLesson}
                  disabled={!lessonTitle.trim()}
                  className="px-4 py-2 bg-copper-500 text-charcoal-950 rounded-lg hover:bg-copper-400 transition-colors disabled:opacity-50"
                >
                  Create
                </button>
                <button
                  onClick={() => {
                    setShowCreateLesson(false);
                    setLessonTitle('');
                    setLessonContent('');
                    setLessonVideoUrl('');
                  }}
                  className="px-4 py-2 bg-charcoal-800 text-white rounded-lg hover:bg-charcoal-700 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Lesson Modal */}
      {showEditLesson && editingLesson && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold text-white mb-4">Edit Lesson</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-white mb-2">Title</label>
                <input
                  type="text"
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-white mb-2">Content</label>
                <textarea
                  value={lessonContent}
                  onChange={(e) => setLessonContent(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                  rows={6}
                />
              </div>
              <div>
                <label className="block text-white mb-2">Video URL (optional)</label>
                <input
                  type="url"
                  value={lessonVideoUrl}
                  onChange={(e) => setLessonVideoUrl(e.target.value)}
                  className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
                  placeholder="https://..."
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleUpdateLesson}
                  disabled={!lessonTitle.trim()}
                  className="px-4 py-2 bg-copper-500 text-charcoal-950 rounded-lg hover:bg-copper-400 transition-colors disabled:opacity-50"
                >
                  Update
                </button>
                <button
                  onClick={() => {
                    setShowEditLesson(false);
                    setEditingLesson(null);
                    setLessonTitle('');
                    setLessonContent('');
                    setLessonVideoUrl('');
                  }}
                  className="px-4 py-2 bg-charcoal-800 text-white rounded-lg hover:bg-charcoal-700 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PostModal({ onClose, onSubmit, content, setContent, files, setFiles }: any) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const handleRemoveFile = (index: number) => {
    setFiles(files.filter((_: any, i: number) => i !== index));
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-charcoal-900 border border-charcoal-700 rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold text-white mb-4">Create Post</h2>
        <div className="space-y-4">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What's on your mind?"
            className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
            rows={6}
          />
          <div>
            <label className="block text-white mb-2">Add Photos/Videos</label>
            <input
              type="file"
              multiple
              accept="image/*,video/*"
              onChange={handleFileChange}
              className="w-full px-4 py-2 bg-charcoal-800 border border-charcoal-700 rounded-lg text-white"
            />
            {files.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {files.map((file: File, index: number) => (
                  <div key={index} className="relative">
                    <img
                      src={URL.createObjectURL(file)}
                      alt={`Preview ${index + 1}`}
                      className="w-full h-24 object-cover rounded-lg"
                    />
                    <button
                      onClick={() => handleRemoveFile(index)}
                      className="absolute top-1 right-1 p-1 bg-red-600 rounded-full text-white text-xs hover:bg-red-700"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-3">
            <button
              onClick={onSubmit}
              disabled={!content.trim()}
              className="px-4 py-2 bg-copper-500 text-charcoal-950 rounded-lg hover:bg-copper-400 transition-colors disabled:opacity-50"
            >
              Post
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-charcoal-800 text-white rounded-lg hover:bg-charcoal-700 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
