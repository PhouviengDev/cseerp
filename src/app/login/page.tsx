'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from '@/hooks/use-toast';
import { Cpu, ArrowRight, Loader2, User, Key } from 'lucide-react';
import Link from 'next/link';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.push('/');
      }
    };
    checkSession();
  }, [router]);

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    try {
      // 1. Authenticate through /api/auth/login
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_name: username, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Invalid User Name or Password.');
      }

      // Store SSO profile if returned
      if (data.user) {
        localStorage.setItem('sso_user', JSON.stringify(data.user));
      }

      // Establish clean first-party browser session in Supabase
      if (data.email && data.password) {
        const { error: sbError } = await supabase.auth.signInWithPassword({
          email: data.email,
          password: data.password,
        });
        if (sbError && !data.user) {
          throw sbError;
        }
      } else if (data.session?.access_token && data.session?.refresh_token) {
        await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
      }

      if (data.auth_mode === 'supabase_fallback') {
        toast({
          title: 'Welcome Back (Offline Mode)',
          description: data.user?.FULL_NAME_LA || data.user?.name || 'Connected via Supabase Database backup',
        });
      } else {
        toast({
          title: 'Welcome Back',
          description: data.user?.FULL_NAME_LA || data.user?.name || 'Accessing secure intelligence hub...',
        });
      }

      router.push('/');
    } catch (err: any) {
      toast({
        title: 'Authentication Error',
        description: err.message || 'Login failed. Please check your credentials.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col md:flex-row overflow-hidden bg-white font-sans selection:bg-blue-100 selection:text-blue-900">
      
      {/* Left Side: Branding and Welcome */}
      <div className="flex w-full md:w-[42%] flex-col justify-between p-8 md:p-14 relative z-10 overflow-hidden bg-slate-950 border-b md:border-b-0 md:border-r border-white/5">
        {/* Colorful Hydropower Sunset Background Image */}
        <img 
          src="/hydropower-bg.png" 
          alt="CS Energy Hydro-power Plant" 
          className="absolute inset-0 h-full w-full object-cover opacity-50 scale-105 transition-all duration-1000 filter brightness-95 saturate-125 pointer-events-none select-none z-0"
        />
        {/* Sleek Gradient Overlay for Text Visibility */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-950/80 via-slate-950/70 to-slate-950/90 mix-blend-multiply z-0" />
        <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/10 via-transparent to-blue-500/10 z-0" />

        {/* Top SSO Logo */}
        <div className="flex items-center gap-3 relative z-10">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/10 backdrop-blur-md border-[2px] border-white/80 shadow-inner">
            <div className="h-5 w-5 rounded-full border-[2px] border-white/80 flex items-center justify-center">
              <div className="h-1.5 w-1.5 rounded-full bg-[#00c875] animate-pulse" />
            </div>
            {/* Target Cursor Icon Indicator */}
            <div 
              className="absolute bottom-1 right-1 translate-x-1.5 translate-y-1.5 rotate-[45deg]"
              style={{
                width: 0,
                height: 0,
                borderLeft: '5px solid transparent',
                borderRight: '5px solid transparent',
                borderBottom: '9px solid #00c875'
              }}
            />
          </div>
          <div>
            <h2 className="text-xs font-bold text-white uppercase tracking-wider leading-none">Single sign-on</h2>
            <span className="text-[9px] font-black text-cyan-400 uppercase tracking-widest leading-none">(SSO)</span>
          </div>
        </div>

        {/* Center Text */}
        <div className="my-auto py-12 md:py-0 relative z-10 space-y-3">
          <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight uppercase drop-shadow-sm">
            WELCOME BACK !
          </h1>
          <p className="text-sm md:text-base font-semibold text-slate-200/90 max-w-xs leading-relaxed">
            Enter your ID and Password to continue
          </p>
        </div>

        {/* System Version */}
        <div className="hidden md:block text-[10px] text-slate-400/90 font-bold tracking-wider relative z-10">
          ISA SYSTEM V 1.0
        </div>
      </div>

      {/* Right Side: Form and Gradient */}
      <div className="relative flex-1 flex flex-col justify-between p-8 md:p-14 bg-gradient-to-br from-[#244ad6] via-[#1b64e3] to-[#2593f0] overflow-hidden">
        
        {/* Wavy Divider (visible on desktop) */}
        <svg 
          className="absolute left-0 top-0 h-full w-24 fill-white text-white -translate-x-[1px] pointer-events-none hidden md:block" 
          viewBox="0 0 100 100" 
          preserveAspectRatio="none"
        >
          <path d="M 0,0 C 35,15 65,30 35,50 C 5,70 40,85 0,100 L 0,100 Z" />
        </svg>

        {/* Subtle Background SVG Icons / Grid */}
        <div className="absolute inset-0 opacity-[0.04] pointer-events-none select-none">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>

        {/* Top empty spacer for desktop balance */}
        <div className="hidden md:block" />

        {/* Form Container */}
        <div className="relative z-10 w-full max-w-[340px] mx-auto space-y-6 my-auto">
          <div className="text-center space-y-1">
            <h2 className="text-2xl font-bold text-white tracking-widest uppercase">
              SIGN IN
            </h2>
            <p className="text-[10px] font-black text-blue-100/70 tracking-widest uppercase">
              TO ACCESS THE PORTAL
            </p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="relative group">
              <Input
                id="username-signin"
                type="text"
                autoComplete="username"
                placeholder="Enter User Name Here"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-12 w-full rounded-full border-none bg-white text-slate-800 placeholder:text-slate-400 pl-12 pr-6 font-medium focus:ring-4 focus:ring-blue-300/30 transition-all shadow-md shadow-black/5"
              />
              <User className="absolute left-4.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-blue-600" />
            </div>

            <div className="relative group">
              <Input
                id="password-signin"
                type="password"
                placeholder="Enter Password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-full border-none bg-white text-slate-800 placeholder:text-slate-400 pl-12 pr-6 font-medium focus:ring-4 focus:ring-blue-300/30 transition-all shadow-md shadow-black/5"
              />
              <Key className="absolute left-4.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-blue-600" />
            </div>

            <Button 
              type="submit" 
              className="w-full h-12 rounded-full bg-[#00c875] hover:bg-[#00b268] text-white font-bold text-sm tracking-wider shadow-lg shadow-[#00c875]/20 active:scale-[0.98] transition-all duration-200 mt-2 flex items-center justify-center gap-2" 
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin text-white" />
              ) : (
                "Login"
              )}
            </Button>
          </form>
        </div>

        {/* Footer/Copyright */}
        <div className="relative z-10 text-center mt-8 md:mt-0">
          <span className="text-[10px] text-blue-100/60 font-semibold tracking-wider">
            Copyright © 2026 CS Energy Co., Ltd. All rights reserved.
          </span>
        </div>
      </div>
    </div>
  );
}
