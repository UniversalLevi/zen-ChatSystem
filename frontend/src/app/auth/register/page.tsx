'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/stores/authStore';
import { MessageSquare, Mail, Lock, User, ArrowRight, AlertCircle, Check, Loader2, Phone } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const { register, isLoading, error, clearError } = useAuthStore();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [validationError, setValidationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordRequirements = [
    { met: password.length >= 8, text: 'At least 8 characters' },
    { met: password === confirmPassword && password.length > 0, text: 'Passwords match' },
  ];

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    
    setValidationError('');

    if (password !== confirmPassword) {
      setValidationError('Passwords do not match');
      return;
    }

    if (password.length < 8) {
      setValidationError('Password must be at least 8 characters');
      return;
    }

    if (!phone) {
      setValidationError('Phone number is required');
      return;
    }

    if (!username || username.trim().length < 3) {
      setValidationError('Username is required (minimum 3 characters)');
      return;
    }

    // Validate username format
    if (!/^[a-z0-9_]+$/.test(username.toLowerCase())) {
      setValidationError('Username can only contain lowercase letters, numbers, and underscores');
      return;
    }

    setIsSubmitting(true);
    try {
      await register(email, password, displayName, phone, username.trim().toLowerCase());
      router.push('/chat');
    } catch {
      // Error handled by store
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNavigation = (path: string) => {
    router.push(path);
  };

  const displayError = validationError || error;

  return (
    <div className="min-h-screen flex relative overflow-hidden">
      {/* Decorative blurs */}
      <div className="gradient-blur gradient-blur-1" />
      <div className="gradient-blur gradient-blur-2" />

      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative z-10 flex-col justify-between p-12">
        <div>
          <button 
            type="button"
            onClick={() => handleNavigation('/')}
            className="flex items-center gap-3 mb-20 hover:opacity-80 transition-opacity"
          >
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center shadow-glow-copper">
              <MessageSquare className="w-5 h-5 text-charcoal-950" />
            </div>
            <span className="text-xl font-semibold text-zinc-100">Apsox</span>
          </button>
          
          <div className="max-w-md">
            <h1 className="text-4xl font-bold text-zinc-100 mb-6 leading-tight">
              Join the conversation
            </h1>
            <p className="text-zinc-400 text-lg leading-relaxed">
              Create your account and become part of a community built 
              for meaningful connections and growth.
            </p>
          </div>
        </div>

        <div className="text-sm text-zinc-600">
          Your data stays private and secure
        </div>
      </div>

      {/* Right Panel - Form */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 relative z-10">
        <div className="w-full max-w-md animate-slide-up">
          {/* Mobile logo */}
          <button 
            type="button"
            onClick={() => handleNavigation('/')}
            className="lg:hidden flex items-center gap-3 mb-8 sm:mb-12 hover:opacity-80 transition-opacity"
          >
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center shadow-glow-copper">
              <MessageSquare className="w-5 h-5 text-charcoal-950" />
            </div>
            <span className="text-xl font-semibold text-zinc-100">Apsox</span>
          </button>

          <div className="surface-elevated rounded-2xl p-6 sm:p-8">
            <div className="mb-6 sm:mb-8">
              <h2 className="text-2xl font-bold text-zinc-100 mb-2">Create account</h2>
              <p className="text-zinc-500">Get started in under a minute</p>
            </div>

            {displayError && (
              <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-red-400">{displayError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="displayName" className="block text-sm font-medium text-zinc-400 mb-2">
                  Display name
                </label>
                <div className="relative">
                  <User className="input-icon" />
                  <input
                    id="displayName"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="input-field input-with-icon"
                    placeholder="John Doe"
                    required
                    minLength={2}
                    maxLength={50}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="username" className="block text-sm font-medium text-zinc-400 mb-2">
                  Username <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <User className="input-icon" />
                  <input
                    id="username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => {
                      const value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
                      setUsername(value);
                      clearError();
                    }}
                    className="input-field input-with-icon"
                    placeholder="johndoe"
                    required
                    minLength={3}
                    maxLength={30}
                  />
                </div>
                <p className="text-xs text-zinc-600 mt-1">3-30 characters, lowercase letters, numbers, and underscores only</p>
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-zinc-400 mb-2">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="input-icon" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearError();
                    }}
                    className="input-field input-with-icon"
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-zinc-400 mb-2">
                  Phone number
                </label>
                <div className="relative">
                  <Phone className="input-icon" />
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      clearError();
                    }}
                    className="input-field input-with-icon"
                    placeholder="+1234567890"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-zinc-400 mb-2">
                  Password
                </label>
                <div className="relative">
                  <Lock className="input-icon" />
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field input-with-icon"
                    placeholder="Create a password"
                    required
                    minLength={8}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-zinc-400 mb-2">
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="input-icon" />
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input-field input-with-icon"
                    placeholder="Confirm your password"
                    required
                  />
                </div>
              </div>

              {/* Password requirements */}
              <div className="space-y-2">
                {passwordRequirements.map((req, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <div className={`w-4 h-4 rounded-full flex items-center justify-center transition-colors ${
                      req.met ? 'bg-green-500/20 text-green-400' : 'bg-zinc-800 text-zinc-600'
                    }`}>
                      <Check className="w-3 h-3" />
                    </div>
                    <span className={req.met ? 'text-zinc-400' : 'text-zinc-600'}>
                      {req.text}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={isLoading || isSubmitting}
                className="w-full py-3.5 rounded-xl font-medium transition-all duration-300 flex items-center justify-center gap-2 mt-6 bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-copper-500/20"
              >
                {isLoading || isSubmitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    Create account
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="divider my-6 sm:my-8" />

            <p className="text-center text-zinc-500">
              Already have an account?{' '}
              <Link 
                href="/auth/login" 
                className="text-copper-500 hover:text-copper-400 font-medium transition-colors"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
