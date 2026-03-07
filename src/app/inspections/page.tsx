'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import Link from 'next/link';
import type { Project } from '@/types';
import { 
  ChevronRight, 
  ClipboardCheck, 
  ArrowRight, 
  History, 
  PlusCircle, 
  Settings2,
  ShieldCheck
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

// Mock data for inspection batches
const inspectionBatches = [
    { id: '00000000-0000-0000-0000-000000000001', name: 'Annual Physical Audit 2026' },
    { id: '00000000-0000-0000-0000-000000000002', name: 'Q1 IT Hardware Check' },
];

export default function InspectionsPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedProject, setSelectedProject] = useState('');
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        return;
      }
      
      const { data: projectsData, error } = await supabase.from('projects').select('*').order('name');
      if (error) {
        console.error('Error fetching projects:', error);
      } else {
        setProjects(projectsData || []);
      }
      
      setLoading(false);
    };
    getSessionAndData();
  }, [router]);
  
  const canStartScanning = selectedBatch && selectedProject;

  if (!mounted || loading || !session) {
    return (
      <AppLayout session={session}>
        <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
          <Skeleton className="h-4 w-48 rounded-md" />
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-[400px] w-full max-w-2xl mx-auto rounded-[2.5rem]" />
        </div>
      </AppLayout>
    );
  }

  const cardStyle = "transition-all duration-300 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-xl rounded-[2.5rem] overflow-hidden";

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Breadcrumb & Title Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">Dashboard</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Inspections</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">
                Asset Physical Audit
              </h1>
              <p className="text-slate-500 text-sm font-medium">Verify hardware presence and assess equipment condition across sites.</p>
            </div>
          </div>
        </div>

        <div className="max-w-2xl mx-auto w-full space-y-8 pb-12">
          <Card className={cn("border-none shadow-2xl bg-white", cardStyle)}>
            <CardHeader className="bg-slate-50/50 p-8 border-b border-slate-100">
              <div className="flex items-center gap-4 mb-2">
                <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <ClipboardCheck className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-2xl font-serif font-bold text-slate-900">Initiate Inspection</CardTitle>
                  <CardDescription className="font-medium text-slate-500 mt-1">Configure your current audit session parameters.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
                <div className="space-y-6">
                    <div className="space-y-2">
                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2">
                            <PlusCircle className="h-3.5 w-3.5" />
                            Step 1: Audit Batch Selection
                        </Label>
                        <Select value={selectedBatch} onValueChange={setSelectedBatch}>
                            <SelectTrigger className="h-12 bg-slate-50/50 border-slate-200 rounded-2xl font-bold px-4 text-sm focus:ring-primary/20">
                                <SelectValue placeholder="Select an inspection campaign..." />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl border-none shadow-2xl">
                                {inspectionBatches.map(batch => (
                                    <SelectItem key={batch.id} value={batch.id} className="text-sm py-3">
                                        {batch.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2">
                            <Settings2 className="h-3.5 w-3.5" />
                            Step 2: Target Project Scope
                        </Label>
                        <Select value={selectedProject} onValueChange={setSelectedProject}>
                            <SelectTrigger className="h-12 bg-slate-50/50 border-slate-200 rounded-2xl font-bold px-4 text-sm focus:ring-primary/20">
                                <SelectValue placeholder="Select project to audit..." />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl border-none shadow-2xl">
                                {projects.map(project => (
                                    <SelectItem key={project.id} value={project.id} className="text-sm py-3">
                                        {project.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="pt-4">
                    <Button 
                        asChild 
                        size="lg" 
                        className={cn(
                            "w-full h-14 rounded-2xl font-bold text-sm uppercase tracking-widest transition-all active:scale-[0.98] shadow-lg",
                            canStartScanning ? "bg-slate-900 hover:bg-slate-800 shadow-slate-900/20" : "bg-slate-100 text-slate-400 cursor-not-allowed"
                        )}
                        disabled={!canStartScanning}
                    >
                        {canStartScanning ? (
                            <Link href={`/inspections/scan?batchId=${selectedBatch}&projectId=${selectedProject}`}>
                                Proceed to Scanning
                                <ArrowRight className="ml-2 h-5 w-5" />
                            </Link>
                        ) : (
                            <span>Complete Selection to Start</span>
                        )}
                    </Button>
                </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <Card className="rounded-[2rem] border-none shadow-sm bg-white/60 backdrop-blur-sm p-6 space-y-3 group hover:bg-white transition-all duration-500">
                <div className="size-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform">
                    <History className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">Resume Session</h3>
                <p className="text-xs text-slate-500 leading-relaxed">Continue a previously started audit from where you left off.</p>
            </Card>
            <Card className="rounded-[2rem] border-none shadow-sm bg-white/60 backdrop-blur-sm p-6 space-y-3 group hover:bg-white transition-all duration-500">
                <div className="size-10 rounded-xl bg-success/5 flex items-center justify-center text-success group-hover:scale-110 transition-transform">
                    <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">Audit Guidelines</h3>
                <p className="text-xs text-slate-500 leading-relaxed">Review the standard procedures for asset condition assessment.</p>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
