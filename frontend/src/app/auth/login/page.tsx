'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/stores/authStore';
import { MessageSquare, Mail, Lock, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { login, isLoading, error, clearError } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting || !email || !password) return;
    
    setIsSubmitting(true);
    try {
      await login(email, password);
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
              Welcome back to your space
            </h1>
            <p className="text-zinc-400 text-lg leading-relaxed">
              Pick up where you left off. Your conversations, connections, 
              and insights are waiting for you.
            </p>
          </div>
        </div>

        <div className="text-sm text-zinc-600">
          Protected by end-to-end security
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
              <h2 className="text-2xl font-bold text-zinc-100 mb-2">Sign in</h2>
              <p className="text-zinc-500">Enter your credentials to continue</p>
            </div>

            {error && (
              <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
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
                <label htmlFor="password" className="block text-sm font-medium text-zinc-400 mb-2">
                  Password
                </label>
                <div className="relative">
                  <Lock className="input-icon" />
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearError();
                    }}
                    className="input-field input-with-icon"
                    placeholder="Enter your password"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || isSubmitting || !email || !password}
                className="w-full py-3.5 rounded-xl font-medium transition-all duration-300 flex items-center justify-center gap-2 mt-8 bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-copper-500/20"
              >
                {isLoading || isSubmitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    Continue
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="divider my-6 sm:my-8" />

            <p className="text-center text-zinc-500">
              New here?{' '}
              <Link 
                href="/auth/register" 
                className="text-copper-500 hover:text-copper-400 font-medium transition-colors"
              >
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
