'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { MessageSquare, Shield, Sparkles, ArrowRight, Zap, Users } from 'lucide-react';

export default function Home() {
  const router = useRouter();
  const { isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (mounted && !isLoading && isAuthenticated) {
      router.push('/chat');
    }
  }, [mounted, isLoading, isAuthenticated, router]);

  const handleNavigation = (path: string) => {
    router.push(path);
  };

  if (!mounted || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center animate-pulse">
          <MessageSquare className="w-5 h-5 text-charcoal-950" />
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen overflow-hidden relative">
      {/* Decorative blurs */}
      <div className="gradient-blur gradient-blur-1" />
      <div className="gradient-blur gradient-blur-2" />
      
      <div className="relative z-10 max-w-6xl mx-auto px-6 py-12">
        {/* Navigation */}
        <nav className="flex items-center justify-between mb-20 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center shadow-glow-copper">
              <MessageSquare className="w-5 h-5 text-charcoal-950" />
            </div>
            <span className="text-xl font-semibold text-zinc-100">Apsox</span>
          </div>
          
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleNavigation('/auth/login')}
              className="px-5 py-2.5 rounded-xl font-medium transition-all duration-300 bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 hover:text-white"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => handleNavigation('/auth/register')}
              className="px-5 py-2.5 rounded-xl font-medium transition-all duration-300 bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 shadow-lg shadow-copper-500/20"
            >
              Get Started
            </button>
          </div>
        </nav>

        {/* Hero Section */}
        <div className="grid lg:grid-cols-2 gap-16 items-center min-h-[70vh]">
          <div className="animate-slide-up">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-copper-500/10 border border-copper-500/20 text-copper-500 text-sm font-medium mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              Real-time Communication
            </div>
            
            <h1 className="text-5xl lg:text-6xl font-bold leading-tight mb-6">
              <span className="text-zinc-100">Where </span>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-copper-400 to-copper-600">
                conversations
              </span>
              <br />
              <span className="text-zinc-100">come alive</span>
            </h1>
            
            <p className="text-lg text-zinc-400 mb-10 max-w-lg leading-relaxed">
              A sophisticated platform for meaningful connections. Real-time messaging, 
              mentorship sessions, and secure communication—all in one elegant space.
            </p>

            <div className="flex flex-wrap gap-4 mb-12">
              <button
                type="button"
                onClick={() => handleNavigation('/auth/register')}
                className="px-8 py-3.5 rounded-xl font-medium transition-all duration-300 bg-gradient-to-r from-copper-500 to-copper-600 text-charcoal-950 hover:from-copper-400 hover:to-copper-500 shadow-lg shadow-copper-500/20 flex items-center gap-2"
              >
                Start Free
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleNavigation('/auth/login')}
                className="px-8 py-3.5 rounded-xl font-medium transition-all duration-300 bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 hover:text-white"
              >
                I have an account
              </button>
            </div>

            {/* Stats */}
            <div className="flex items-center gap-8 text-sm">
              <div>
                <div className="text-2xl font-bold text-zinc-100">Real-time</div>
                <div className="text-zinc-500">Instant delivery</div>
              </div>
              <div className="w-px h-10 bg-zinc-800" />
              <div>
                <div className="text-2xl font-bold text-zinc-100">Secure</div>
                <div className="text-zinc-500">End-to-end</div>
              </div>
              <div className="w-px h-10 bg-zinc-800" />
              <div>
                <div className="text-2xl font-bold text-zinc-100">Private</div>
                <div className="text-zinc-500">Your data, your control</div>
              </div>
            </div>
          </div>

          {/* Visual */}
          <div className="hidden lg:block animate-slide-left">
            <div className="relative">
              {/* Chat preview mockup */}
              <div className="surface-elevated rounded-2xl p-6 glow-soft">
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-zinc-800/50">
                  <div className="avatar avatar-copper w-10 h-10">J</div>
                  <div>
                    <div className="font-medium text-zinc-100">Public Chat</div>
                    <div className="text-xs text-zinc-500">24 members online</div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="flex gap-3">
                    <div className="avatar w-8 h-8 text-sm">A</div>
                    <div className="message-other rounded-2xl rounded-tl-md px-4 py-2.5 max-w-[80%]">
                      <div className="text-sm text-zinc-300">Hey everyone! How&apos;s the project going?</div>
                    </div>
                  </div>
                  
                  <div className="flex gap-3 justify-end">
                    <div className="message-own rounded-2xl rounded-tr-md px-4 py-2.5 max-w-[80%]">
                      <div className="text-sm text-zinc-100">Great progress! Just finished the new feature.</div>
                    </div>
                  </div>
                  
                  <div className="flex gap-3">
                    <div className="avatar avatar-admin w-8 h-8 text-sm">M</div>
                    <div className="message-other rounded-2xl rounded-tl-md px-4 py-2.5 max-w-[80%]">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-indigo-400">Mentor</span>
                        <span className="badge badge-admin text-[10px]">ADMIN</span>
                      </div>
                      <div className="text-sm text-zinc-300">Excellent work team! Let&apos;s schedule a review.</div>
                    </div>
                  </div>
                </div>
                
                <div className="mt-6 pt-4 border-t border-zinc-800/50">
                  <div className="surface rounded-xl px-4 py-3 text-sm text-zinc-500 flex items-center gap-3">
                    <span>Type a message...</span>
                  </div>
                </div>
              </div>
              
              {/* Floating elements */}
              <div className="absolute -top-4 -right-4 surface-elevated rounded-xl px-4 py-2 animate-float">
                <div className="flex items-center gap-2 text-sm">
                  <div className="status-dot status-online" />
                  <span className="text-zinc-300">24 online</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Features */}
        <div className="mt-32 animate-fade-in" style={{ animationDelay: '0.3s' }}>
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-zinc-100 mb-4">Built for meaningful connections</h2>
            <p className="text-zinc-400 max-w-xl mx-auto">
              Every feature designed to enhance your communication experience
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard
              icon={<Zap className="w-6 h-6" />}
              title="Lightning Fast"
              description="Real-time message delivery with WebSocket technology. No delays, no refreshing."
            />
            <FeatureCard
              icon={<Shield className="w-6 h-6" />}
              title="Secure by Design"
              description="Role-based access control, audit logging, and admin oversight for safety."
            />
            <FeatureCard
              icon={<Users className="w-6 h-6" />}
              title="Mentorship Ready"
              description="Built-in mentorship sessions with scheduling, notes, and structured conversations."
            />
          </div>
        </div>
      </div>
    </main>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="surface rounded-2xl p-6 hover:bg-zinc-800/30 transition-all duration-300 group border border-transparent hover:border-copper-500/20">
      <div className="w-12 h-12 rounded-xl bg-copper-500/10 border border-copper-500/20 flex items-center justify-center text-copper-500 mb-5 group-hover:scale-110 transition-transform duration-300">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-zinc-100 mb-2">{title}</h3>
      <p className="text-zinc-400 text-sm leading-relaxed">{description}</p>
    </div>
  );
}
