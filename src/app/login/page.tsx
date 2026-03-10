'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { useToast } from '@/hooks/use-toast';
import { Cpu, ShieldCheck, Layers, ArrowRight, Loader2, Mail, Lock } from 'lucide-react';
import Link from 'next/link';

export default function LoginPage() {
  const [email, setEmail] = useState('');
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
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      toast({
        title: 'Authentication Error',
        description: error.message,
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Welcome Back',
        description: 'Accessing secure intelligence hub...',
      });
      router.push('/');
    }
    setLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
    });
    if (error) {
      toast({
        title: 'Registration Error',
        description: error.message,
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Account Initialized',
        description: 'Verification link sent to your inbox.',
      });
    }
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen w-full overflow-hidden bg-slate-50">
      {/* Left Side - Intelligence Branding (Desktop Only) */}
      <div className="relative hidden w-1/2 flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -left-1/4 -top-1/4 h-1/2 w-1/2 rounded-full bg-primary/20 blur-[120px]" />
          <div className="absolute -bottom-1/4 -right-1/4 h-1/2 w-1/2 rounded-full bg-blue-500/10 blur-[120px]" />
          <div className="absolute inset-0 bg-[url('https://picsum.photos/seed/isa-login/1200/1200')] bg-cover bg-center opacity-20 mix-blend-overlay" />
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="size-10 rounded-2xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
            <Cpu className="h-6 w-6 text-white" />
          </div>
          <span className="text-xl font-black tracking-tighter uppercase">ISA SYSTEM</span>
        </div>

        <div className="relative z-10 space-y-8">
          <div className="space-y-4">
            <h1 className="text-5xl font-serif font-bold leading-tight tracking-tight">
              Enterprise Asset <br />
              <span className="text-primary italic">Intelligence Hub.</span>
            </h1>
            <p className="max-w-md text-lg text-slate-400 font-medium leading-relaxed">
              Standardizing physical asset management through high-precision tracking, lifecycle analytics, and automated governance.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <ShieldCheck className="h-6 w-6 text-primary" />
              <h3 className="font-bold text-sm uppercase tracking-widest text-slate-200">Audit Ready</h3>
              <p className="text-xs text-slate-500">Real-time compliance tracking and physical verification protocols.</p>
            </div>
            <div className="space-y-2">
              <Layers className="h-6 w-6 text-primary" />
              <h3 className="font-bold text-sm uppercase tracking-widest text-slate-200">Unified Catalog</h3>
              <p className="text-xs text-slate-500">Centralized registry for hardware, licenses, and components.</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-4 text-xs font-bold uppercase tracking-widest text-slate-500">
          <span>v2.4.0</span>
          <div className="h-1 w-1 rounded-full bg-slate-700" />
          <span>Secured by Supabase</span>
        </div>
      </div>

      {/* Right Side - Auth Forms */}
      <div className="flex w-full flex-col items-center justify-center p-8 lg:w-1/2">
        <div className="w-full max-w-[400px] space-y-8">
          <div className="flex flex-col items-center text-center space-y-2 lg:hidden">
             <div className="size-12 rounded-2xl bg-primary flex items-center justify-center shadow-xl shadow-primary/20 mb-2">
                <Cpu className="h-7 w-7 text-white" />
             </div>
             <h2 className="text-2xl font-serif font-bold text-slate-900">ISA SYSTEM</h2>
             <p className="text-sm text-slate-500 font-medium">Enterprise Asset Intelligence</p>
          </div>

          <Tabs defaultValue="sign-in" className="w-full">
            <TabsList className="grid w-full grid-cols-2 h-12 p-1 bg-slate-200/50 rounded-2xl mb-8">
              <TabsTrigger value="sign-in" className="rounded-xl text-[10px] font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">Authorized Entry</TabsTrigger>
              <TabsTrigger value="sign-up" className="rounded-xl text-[10px] font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">System Register</TabsTrigger>
            </TabsList>

            <TabsContent value="sign-in" className="mt-0 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <Card className="border-none shadow-2xl rounded-[2.5rem] bg-white p-2">
                <CardHeader className="pt-8 px-8 pb-4">
                  <CardTitle className="text-2xl font-serif font-bold text-slate-900">Sign In</CardTitle>
                  <CardDescription className="font-medium text-slate-500">
                    Access your secure dashboard workspace.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-8 pt-4">
                  <form onSubmit={handleSignIn} className="space-y-5">
                    <div className="space-y-2.5">
                      <Label htmlFor="email-signin" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Work Email</Label>
                      <div className="relative">
                        <Input
                          id="email-signin"
                          type="email"
                          placeholder="name@company.com"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="h-12 rounded-2xl bg-slate-50 border-slate-100 pl-11 font-medium focus:bg-white transition-all shadow-inner"
                        />
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between ml-1">
                        <Label htmlFor="password-signin" className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Master Password</Label>
                        <Link href="#" className="text-[10px] font-bold text-primary uppercase tracking-widest hover:underline">Recovery?</Link>
                      </div>
                      <div className="relative">
                        <Input
                          id="password-signin"
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="h-12 rounded-2xl bg-slate-50 border-slate-100 pl-11 font-medium focus:bg-white transition-all shadow-inner"
                        />
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
                      </div>
                    </div>
                    <Button type="submit" className="w-full h-14 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-[0.2em] shadow-xl active:scale-95 transition-all mt-4" disabled={loading}>
                      {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Sign In <ArrowRight className="ml-2 h-4 w-4" /></>}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="sign-up" className="mt-0 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <Card className="border-none shadow-2xl rounded-[2.5rem] bg-white p-2">
                <CardHeader className="pt-8 px-8 pb-4">
                  <CardTitle className="text-2xl font-serif font-bold text-slate-900">Register</CardTitle>
                  <CardDescription className="font-medium text-slate-500">
                    Create your organizational account.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-8 pt-4">
                  <form onSubmit={handleSignUp} className="space-y-5">
                    <div className="space-y-2.5">
                      <Label htmlFor="email-signup" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Work Email</Label>
                      <div className="relative">
                        <Input
                          id="email-signup"
                          type="email"
                          placeholder="name@company.com"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="h-12 rounded-2xl bg-slate-50 border-slate-100 pl-11 font-medium focus:bg-white transition-all shadow-inner"
                        />
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      <Label htmlFor="password-signup" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Secure Password</Label>
                      <div className="relative">
                        <Input
                          id="password-signup"
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="h-12 rounded-2xl bg-slate-50 border-slate-100 pl-11 font-medium focus:bg-white transition-all shadow-inner"
                        />
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
                      </div>
                    </div>
                    <Button type="submit" className="w-full h-14 rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold text-xs uppercase tracking-[0.2em] shadow-xl shadow-primary/20 active:scale-95 transition-all mt-4" disabled={loading}>
                      {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Register Account <ArrowRight className="ml-2 h-4 w-4" /></>}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest px-8">
            By accessing this system, you agree to our <br className="hidden sm:block" />
            <Link href="#" className="text-primary hover:underline">Terms of Protocol</Link> and <Link href="#" className="text-primary hover:underline">Security Policy</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
