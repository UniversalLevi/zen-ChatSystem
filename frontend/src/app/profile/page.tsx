'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import { api } from '@/lib/api';
import { getAttachmentUrl } from '@/lib/utils';
import {
  ArrowLeft,
  User,
  Mail,
  Shield,
  Calendar,
  AlertTriangle,
  Clock,
  VolumeX,
  Ban,
  Check,
  Loader2,
  Save,
  MessageSquare,
  Phone,
  Share2,
} from 'lucide-react';
import { clsx } from 'clsx';

export default function ProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [phone, setPhone] = useState('');
  const [profilePicture, setProfilePicture] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [wordCount, setWordCount] = useState(0);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || '');
      setUsername(user.username || '');
      setBio(user.bio || '');
      setPhone(user.phone || '');
      // Convert relative URL to full URL for display
      setProfilePicture(user.profilePicture ? getAttachmentUrl(user.profilePicture) : '');
      setWordCount((user.bio || '').split(/\s+/).filter(w => w.length > 0).length);
    }
  }, [user]);

  useEffect(() => {
    if (mounted && !isLoading && !isAuthenticated) {
      router.push('/auth/login');
    }
  }, [mounted, isLoading, isAuthenticated, router]);

  const handleSaveProfile = async () => {
    if (!hasChanges || isSaving || !user) return;
    
    setIsSaving(true);
    try {
      await api.updateProfile({
        displayName,
        username: username || undefined,
        bio: bio || undefined,
        phone,
      });
      toast.success('Profile updated', 'Your changes have been saved');
      setHasChanges(false);
      // Refresh user data
      await checkAuth();
    } catch (error) {
      toast.error('Failed to save', error instanceof Error ? error.message : 'Could not update your profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBioChange = (value: string) => {
    setBio(value);
    const words = value.split(/\s+/).filter(w => w.length > 0).length;
    setWordCount(words);
    setHasChanges(
      value !== (user?.bio || '') ||
      displayName !== (user?.displayName || '') ||
      username !== (user?.username || '') ||
      phone !== (user?.phone || '')
    );
  };

  const getStatusInfo = () => {
    if (!user) return null;
    
    switch (user.status) {
      case 'muted':
        return {
          icon: <VolumeX className="w-5 h-5" />,
          label: 'Muted',
          description: 'You cannot send messages',
          color: 'amber',
        };
      case 'timed_out':
        return {
          icon: <Clock className="w-5 h-5" />,
          label: 'Timed Out',
          description: user.statusExpiresAt 
            ? `Expires: ${new Date(user.statusExpiresAt).toLocaleString()}`
            : 'Temporarily restricted',
          color: 'amber',
        };
      case 'banned':
        return {
          icon: <Ban className="w-5 h-5" />,
          label: user.banType === 'hard' ? 'Hard Banned' : 'Soft Banned',
          description: user.statusReason || 'Your account has been suspended',
          color: 'red',
        };
      default:
        return null;
    }
  };

  const statusInfo = getStatusInfo();

  if (!mounted || isLoading || !isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-xl bg-copper-500/20 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-copper-500/30 border-t-copper-500 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative">
      {/* Decorative blurs */}
      <div className="gradient-blur gradient-blur-1 opacity-50" />
      <div className="gradient-blur gradient-blur-2 opacity-50" />

      <div className="relative z-10 max-w-2xl mx-auto p-4 sm:p-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button
            type="button"
            onClick={() => router.push('/chat')}
            className="p-2 rounded-xl hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-300 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-zinc-100">Profile</h1>
            <p className="text-zinc-500">Manage your account settings</p>
          </div>
        </div>

        {/* Status Alert */}
        {statusInfo && (
          <div className={clsx(
            'p-4 rounded-xl mb-6 flex items-start gap-3',
            statusInfo.color === 'red'
              ? 'bg-red-500/10 border border-red-500/20'
              : 'bg-amber-500/10 border border-amber-500/20'
          )}>
            <div className={clsx(
              'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
              statusInfo.color === 'red'
                ? 'bg-red-500/20 text-red-400'
                : 'bg-amber-500/20 text-amber-400'
            )}>
              {statusInfo.icon}
            </div>
            <div>
              <h3 className={clsx(
                'font-semibold',
                statusInfo.color === 'red' ? 'text-red-400' : 'text-amber-400'
              )}>
                {statusInfo.label}
              </h3>
              <p className={clsx(
                'text-sm',
                statusInfo.color === 'red' ? 'text-red-400/80' : 'text-amber-400/80'
              )}>
                {statusInfo.description}
              </p>
              {user.statusReason && (
                <p className="text-xs text-zinc-500 mt-1">
                  Reason: {user.statusReason}
                </p>
              )}
              {user.statusExpiresAt && (
                <p className="text-xs text-zinc-500 mt-1">
                  Expires: {new Date(user.statusExpiresAt).toLocaleString()}
                </p>
              )}
              {/* Show appeal button if applicable */}
              {(user.status === 'banned' && user.banType === 'soft') || 
               (user.status === 'timed_out' && user.statusExpiresAt && 
                (new Date(user.statusExpiresAt).getTime() - new Date().getTime()) > 24 * 60 * 60 * 1000) ? (
                <button
                  type="button"
                  onClick={() => router.push('/appeal')}
                  className={clsx(
                    'mt-3 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                    statusInfo.color === 'red' 
                      ? 'bg-red-500/20 hover:bg-red-500/30 text-red-400' 
                      : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-400'
                  )}
                >
                  Appeal this decision →
                </button>
              ) : (
                <p className="text-xs text-zinc-600 mt-3">
                  Appeals are only available for soft bans or timeouts longer than 24 hours.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Profile Card */}
        <div className="surface-elevated rounded-2xl p-6 sm:p-8">
          {/* Avatar Section */}
          <div className="flex flex-col sm:flex-row items-center gap-6 mb-8">
            <div className="relative">
              {profilePicture ? (
                <img
                  src={getAttachmentUrl(profilePicture)}
                  alt={displayName}
                  className="w-20 h-20 rounded-full object-cover border-2 border-copper-500/50"
                />
              ) : (
                <div className={clsx(
                  'avatar w-20 h-20 text-2xl',
                  user.role === 'ADMIN' ? 'avatar-admin' : 'avatar-copper'
                )}>
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <label className="absolute bottom-0 right-0 bg-copper-500 text-charcoal-950 rounded-full p-1.5 cursor-pointer hover:bg-copper-400 transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;

                    // Validate file type
                    if (!file.type.startsWith('image/')) {
                      toast.error('Invalid file type', 'Please select an image file');
                      return;
                    }

                    // Validate file size (max 10MB for profile pictures)
                    const maxSize = 10 * 1024 * 1024; // 10MB
                    if (file.size > maxSize) {
                      toast.error('File too large', 'Profile picture must be less than 10MB');
                      return;
                    }

                    try {
                      // Show loading state
                      toast.info('Uploading...', 'Please wait while we upload your profile picture');

                      // Upload the file
                      const uploadResponse = await api.uploadFile(file);
                      
                      if (!uploadResponse.data || !uploadResponse.data.url) {
                        throw new Error('Upload failed - no URL returned');
                      }

                      // Use the relative URL from the backend (not the full URL)
                      const relativeUrl = uploadResponse.data.url;

                      // Update profile picture with relative URL
                      await api.updateProfilePicture(relativeUrl);
                      
                      // Update local state with full URL for display
                      setProfilePicture(getAttachmentUrl(relativeUrl));
                      
                      // Refresh user data
                      await checkAuth();
                      
                      toast.success('Profile picture updated', 'Your profile picture has been updated successfully');
                    } catch (error) {
                      console.error('Profile picture upload error:', error);
                      toast.error(
                        'Upload failed',
                        error instanceof Error ? error.message : 'Could not upload your profile picture'
                      );
                    } finally {
                      // Reset file input
                      e.target.value = '';
                    }
                  }}
                />
                <User className="w-4 h-4" />
              </label>
            </div>
            <div className="text-center sm:text-left flex-1">
              <div className="flex items-center justify-center sm:justify-start gap-2 mb-1">
                <h2 className="text-xl font-semibold text-zinc-100">{user.displayName}</h2>
                <button
                  onClick={async () => {
                    const url = `${window.location.origin}/u/${user.username || user._id}`;
                    if (navigator.share) {
                      try {
                        await navigator.share({
                          title: `${user.displayName}'s Profile`,
                          text: user.bio || `Check out ${user.displayName}'s profile`,
                          url: url,
                        });
                        toast.success('Shared', 'Profile shared successfully');
                        return;
                      } catch (error: any) {
                        if (error.name !== 'AbortError') {
                          console.error('Share failed:', error);
                        }
                      }
                    }
                    try {
                      await navigator.clipboard.writeText(url);
                      toast.success('Copied', 'Profile link copied to clipboard');
                    } catch (error) {
                      toast.error('Failed', 'Could not copy link to clipboard');
                    }
                  }}
                  className="p-1.5 rounded-lg hover:bg-zinc-800/50 text-zinc-400 hover:text-copper-500 transition-colors"
                  title="Share profile"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
              {user.username && <p className="text-zinc-400 text-sm">@{user.username}</p>}
              <p className="text-zinc-500">{user.email}</p>
              <div className="flex items-center justify-center sm:justify-start gap-2 mt-2">
                {user.role === 'ADMIN' ? (
                  <span className="badge badge-admin">Administrator</span>
                ) : (
                  <span className="badge bg-zinc-800 text-zinc-400 border border-zinc-700">User</span>
                )}
                {user.status === 'active' ? (
                  <span className="badge badge-success">Active</span>
                ) : (
                  <span className="badge badge-warning capitalize">{user.status.replace('_', ' ')}</span>
                )}
              </div>
            </div>
          </div>

          <div className="divider mb-8" />

          {/* Edit Profile */}
          <div className="space-y-6">
            <div>
              <label htmlFor="displayName" className="block text-sm font-medium text-zinc-400 mb-2">
                Display Name
              </label>
              <div className="relative">
                <User className="input-icon" />
                <input
                  id="displayName"
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setHasChanges(
                      e.target.value !== (user?.displayName || '') ||
                      username !== (user?.username || '') ||
                      bio !== (user?.bio || '') ||
                      phone !== (user?.phone || '')
                    );
                  }}
                  className="input-field input-with-icon"
                  placeholder="Your display name"
                  minLength={2}
                  maxLength={50}
                />
              </div>
            </div>

            <div>
              <label htmlFor="username" className="block text-sm font-medium text-zinc-400 mb-2">
                Username
              </label>
              <div className="relative">
                <User className="input-icon" />
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    const value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
                    setUsername(value);
                    setHasChanges(
                      displayName !== (user?.displayName || '') ||
                      value !== (user?.username || '') ||
                      bio !== (user?.bio || '') ||
                      phone !== (user?.phone || '')
                    );
                  }}
                  className="input-field input-with-icon"
                  placeholder="username"
                  minLength={3}
                  maxLength={30}
                />
              </div>
              <p className="text-xs text-zinc-600 mt-1">3-30 characters, lowercase letters, numbers, and underscores only</p>
            </div>

            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-zinc-400 mb-2">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="input-icon" />
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setHasChanges(
                      displayName !== (user?.displayName || '') ||
                      username !== (user?.username || '') ||
                      bio !== (user?.bio || '') ||
                      e.target.value !== (user?.phone || '')
                    );
                  }}
                  className="input-field input-with-icon"
                  placeholder="+1234567890"
                />
              </div>
            </div>

            <div>
              <label htmlFor="bio" className="block text-sm font-medium text-zinc-400 mb-2">
                Bio
              </label>
              <textarea
                id="bio"
                value={bio}
                onChange={(e) => handleBioChange(e.target.value)}
                className="input-field w-full min-h-[120px] resize-y"
                placeholder="Tell us about yourself..."
                maxLength={2000}
              />
              <p className={clsx(
                'text-xs mt-1',
                wordCount > 300 ? 'text-red-400' : 'text-zinc-600'
              )}>
                {wordCount} / 300 words
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-400 mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="input-icon" />
                <input
                  type="email"
                  value={user.email}
                  disabled
                  className="input-field input-with-icon opacity-50 cursor-not-allowed"
                />
              </div>
              <p className="text-xs text-zinc-600 mt-1">Email cannot be changed</p>
            </div>

            {hasChanges && (
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={isSaving}
                className="w-full sm:w-auto px-6 py-3 rounded-xl font-medium bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 transition-all flex items-center justify-center gap-2"
              >
                {isSaving ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </button>
            )}
          </div>

          <div className="divider my-8" />

          {/* Account Info */}
          <div>
            <h3 className="text-lg font-semibold text-zinc-100 mb-4">Account Information</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between py-3 border-b border-zinc-800/50">
                <div className="flex items-center gap-3 text-zinc-400">
                  <Shield className="w-5 h-5" />
                  <span className="text-sm">Role</span>
                </div>
                <span className="text-sm text-zinc-300 capitalize">{user.role.toLowerCase()}</span>
              </div>
              <div className="flex items-center justify-between py-3 border-b border-zinc-800/50">
                <div className="flex items-center gap-3 text-zinc-400">
                  <Calendar className="w-5 h-5" />
                  <span className="text-sm">Member since</span>
                </div>
                <span className="text-sm text-zinc-300">
                  {new Date(user.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3 text-zinc-400">
                  <MessageSquare className="w-5 h-5" />
                  <span className="text-sm">DM Permissions</span>
                </div>
                <span className="text-sm text-zinc-300">
                  {user.permissions?.canUserChatUser ? (
                    <span className="text-green-400">Enabled</span>
                  ) : (
                    <span className="text-red-400">Disabled</span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Back to Chat */}
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => router.push('/chat')}
            className="text-copper-500 hover:text-copper-400 font-medium transition-colors"
          >
            ← Back to Chat
          </button>
        </div>
      </div>
    </div>
  );
}

