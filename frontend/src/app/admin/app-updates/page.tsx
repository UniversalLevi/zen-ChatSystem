'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { toast } from '@/stores/toastStore';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { SuperAdminLayout } from '@/components/admin/SuperAdminLayout';
import {
  Upload,
  Package,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Smartphone,
  FileText,
  ToggleLeft,
  ToggleRight,
  X,
} from 'lucide-react';

interface LatestVersion {
  latestVersionCode: number;
  latestVersionName: string;
  apkUrl: string;
  releaseNotes: string;
  isForceUpdate: boolean;
}

export default function AppUpdatesPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [latestVersion, setLatestVersion] = useState<LatestVersion | null>(null);
  const [loadingVersion, setLoadingVersion] = useState(true);

  // Form state
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [versionCode, setVersionCode] = useState('');
  const [versionName, setVersionName] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [isForceUpdate, setIsForceUpdate] = useState(false);
  const [platform, setPlatform] = useState<'android' | 'ios'>('android');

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

  useEffect(() => {
    const loadLatestVersion = async () => {
      if (isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) {
        try {
          setLoadingVersion(true);
          const response = await api.getAppVersion(platform);
          setLatestVersion(response);
        } catch (error: any) {
          // If no version found (404), that's okay - it means no updates yet
          if (error.response?.status === 404) {
            setLatestVersion(null);
          } else {
            console.error('Failed to load latest version:', error);
            // Still set to null to show "no version" state
            setLatestVersion(null);
          }
        } finally {
          setLoadingVersion(false);
        }
      }
    };

    if (isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) {
      loadLatestVersion();
    }
  }, [isAuthenticated, user, platform]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.apk')) {
        toast.error('Please select an APK file');
        return;
      }
      setApkFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!apkFile) {
      toast.error('Please select an APK file');
      return;
    }

    if (!versionCode || !versionName) {
      toast.error('Please fill in all required fields');
      return;
    }

    const parsedVersionCode = parseInt(versionCode, 10);
    if (isNaN(parsedVersionCode) || parsedVersionCode <= 0) {
      toast.error('Version code must be a positive integer');
      return;
    }

    try {
      setLoading(true);
      await api.uploadAppUpdate(
        apkFile,
        parsedVersionCode,
        versionName,
        releaseNotes || undefined,
        isForceUpdate,
        platform
      );

      toast.success('App update uploaded successfully!');
      
      // Reset form
      setApkFile(null);
      setVersionCode('');
      setVersionName('');
      setReleaseNotes('');
      setIsForceUpdate(false);
      
      // Reload latest version
      const response = await api.getAppVersion(platform);
      setLatestVersion(response);
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Failed to upload app update';
      if (error.response?.status === 401) {
        toast.error('Authentication failed. Please log in again.');
        // Redirect to login after a short delay
        setTimeout(() => {
          router.push('/auth/login');
        }, 2000);
      } else {
        toast.error(errorMessage);
      }
      console.error('Upload error:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!mounted || isLoading || !isAuthenticated || (user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN')) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  const content = (
      <div className="p-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-zinc-100 mb-2">App Update Manager</h1>
          <p className="text-zinc-500">Upload and manage Android app updates</p>
        </div>

        {/* Current Latest Version Info */}
        <div className="mb-8 surface rounded-2xl p-6 border border-zinc-800/50">
          <div className="flex items-center gap-3 mb-4">
            <Package className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-semibold text-zinc-100">Current Latest Version</h2>
          </div>
          {loadingVersion ? (
            <div className="flex items-center gap-2 text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading...</span>
            </div>
          ) : latestVersion ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-zinc-400">Version:</span>
                <span className="text-zinc-100 font-medium">
                  {latestVersion.latestVersionName} ({latestVersion.latestVersionCode})
                </span>
              </div>
              {latestVersion.isForceUpdate && (
                <div className="flex items-center gap-2 text-amber-400">
                  <AlertCircle className="w-4 h-4" />
                  <span className="text-sm">Force Update Required</span>
                </div>
              )}
              {latestVersion.releaseNotes && (
                <div className="mt-3">
                  <span className="text-zinc-400 text-sm">Release Notes:</span>
                  <p className="text-zinc-300 text-sm mt-1 whitespace-pre-wrap">
                    {latestVersion.releaseNotes}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-zinc-500">No app updates published yet</p>
          )}
        </div>

        {/* Upload Form */}
        <div className="surface rounded-2xl p-6 border border-zinc-800/50">
          <h2 className="text-lg font-semibold text-zinc-100 mb-6">Upload New Update</h2>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Platform Selection */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Platform
              </label>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setPlatform('android');
                    setLatestVersion(null);
                    setLoadingVersion(true);
                    api.getAppVersion('android')
                      .then(setLatestVersion)
                      .catch((error: any) => {
                        if (error.response?.status !== 404) {
                          console.error('Failed to load version:', error);
                        }
                        setLatestVersion(null);
                      })
                      .finally(() => setLoadingVersion(false));
                  }}
                  className={`px-4 py-2 rounded-xl transition-colors ${
                    platform === 'android'
                      ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                      : 'bg-zinc-800/50 text-zinc-400 border border-zinc-700/50 hover:bg-zinc-800'
                  }`}
                >
                  <Smartphone className="w-4 h-4 inline mr-2" />
                  Android
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlatform('ios');
                    setLatestVersion(null);
                    setLoadingVersion(true);
                    api.getAppVersion('ios')
                      .then(setLatestVersion)
                      .catch((error: any) => {
                        if (error.response?.status !== 404) {
                          console.error('Failed to load version:', error);
                        }
                        setLatestVersion(null);
                      })
                      .finally(() => setLoadingVersion(false));
                  }}
                  className={`px-4 py-2 rounded-xl transition-colors ${
                    platform === 'ios'
                      ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                      : 'bg-zinc-800/50 text-zinc-400 border border-zinc-700/50 hover:bg-zinc-800'
                  }`}
                >
                  <Smartphone className="w-4 h-4 inline mr-2" />
                  iOS
                </button>
              </div>
            </div>

            {/* APK File Upload */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                APK File <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <input
                  type="file"
                  accept=".apk"
                  onChange={handleFileSelect}
                  className="hidden"
                  id="apk-upload"
                />
                <label
                  htmlFor="apk-upload"
                  className="flex items-center justify-center gap-3 p-6 border-2 border-dashed border-zinc-700 rounded-xl cursor-pointer hover:border-indigo-500/50 transition-colors"
                >
                  <Upload className="w-5 h-5 text-zinc-400" />
                  <span className="text-zinc-400">
                    {apkFile ? apkFile.name : 'Click to select APK file'}
                  </span>
                </label>
              </div>
              {apkFile && (
                <div className="mt-2 flex items-center gap-2 text-sm text-zinc-500">
                  <span>{(apkFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                  <button
                    type="button"
                    onClick={() => setApkFile(null)}
                    className="text-red-400 hover:text-red-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Version Code */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Version Code <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                placeholder="e.g., 3"
                required
                min="1"
                className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50"
              />
              <p className="mt-1 text-xs text-zinc-500">
                Must be greater than current latest version ({latestVersion?.latestVersionCode || 0})
              </p>
            </div>

            {/* Version Name */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Version Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                placeholder="e.g., 1.0.3"
                required
                className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50"
              />
            </div>

            {/* Release Notes */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">
                Release Notes
              </label>
              <textarea
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                placeholder="• Fixes&#10;• Improvements"
                rows={5}
                className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 resize-none"
              />
            </div>

            {/* Force Update Toggle */}
            <div className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-xl border border-zinc-700/50">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-1">
                  Force Update
                </label>
                <p className="text-xs text-zinc-500">
                  Users will be required to update before using the app
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsForceUpdate(!isForceUpdate)}
                className="flex items-center gap-2"
              >
                {isForceUpdate ? (
                  <ToggleRight className="w-10 h-10 text-indigo-400" />
                ) : (
                  <ToggleLeft className="w-10 h-10 text-zinc-600" />
                )}
              </button>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !apkFile || !versionCode || !versionName}
              className="w-full px-6 py-3 bg-indigo-500 hover:bg-indigo-600 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5" />
                  <span>Publish Update</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
  );

  if (user?.role === 'SUPER_ADMIN') {
    return <SuperAdminLayout>{content}</SuperAdminLayout>;
  }

  return <AdminLayout>{content}</AdminLayout>;
}
