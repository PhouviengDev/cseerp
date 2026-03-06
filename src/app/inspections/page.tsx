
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

// Mock data for inspection batches using valid UUID format
const inspectionBatches = [
    { id: '00000000-0000-0000-0000-000000000001', name: 'Annual Inspection 2026' },
];

export default function InspectionsPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedProject, setSelectedProject] = useState('');
  const router = useRouter();

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
        return;
      }
      
      const { data: projectsData, error } = await supabase.from('projects').select('*');
      if (error) {
        console.error('Error fetching projects:', error);
      } else {
        setProjects(projectsData || []);
      }
      
      setLoading(false);
    };
    getSessionAndData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);
  
  const canStartScanning = selectedBatch && selectedProject;

  if (loading || !session) {
    return <AppLayout session={session}><div className="p-8">Loading...</div></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <h1 className="text-2xl font-bold mb-6">Asset Inspection</h1>
        <Card className="max-w-2xl mx-auto">
            <CardHeader>
                <CardTitle>Start an Inspection</CardTitle>
                <CardDescription>Select a batch and project to begin inspecting assets.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="space-y-2">
                    <Label>Step 1: Select Inspection Batch</Label>
                    <Select value={selectedBatch} onValueChange={setSelectedBatch}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select a batch..." />
                        </SelectTrigger>
                        <SelectContent>
                            {inspectionBatches.map(batch => (
                                <SelectItem key={batch.id} value={batch.id}>
                                    {batch.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>Step 2: Select Project</Label>
                    <Select value={selectedProject} onValueChange={setSelectedProject}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select a project..." />
                        </SelectTrigger>
                        <SelectContent>
                            {projects.map(project => (
                                <SelectItem key={project.id} value={project.id}>
                                    {project.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <Button asChild size="lg" className="w-full" disabled={!canStartScanning}>
                    <Link href={`/inspections/scan?batchId=${selectedBatch}&projectId=${selectedProject}`}>
                        Step 3: Start Scanning
                    </Link>
                </Button>
            </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
