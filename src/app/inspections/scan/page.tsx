'use client';

import { useEffect, useState, useRef, Suspense, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { 
  ScanLine, 
  ClipboardList, 
  Search, 
  ArrowRight, 
  Loader2, 
  Filter, 
  X, 
  Check, 
  ChevronsUpDown, 
  RotateCcw, 
  ArrowUpDown, 
  ChevronRight,
  Package,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Info,
  MapPin
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { SparePart, AssetInspection } from '@/types';
import { TransactionType } from '@/types';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator
} from '@/components/ui/command';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface MultiSelectFilterProps {
  title: string;
  options: string[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
}

function MultiSelectFilter({ title, options, selectedValues, onChange }: MultiSelectFilterProps) {
  const [open, setOpen] = useState(false);

  const toggleValue = (value: string) => {
    if (selectedValues.includes(value)) {
      onChange(selectedValues.filter((v) => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-10 border-none bg-white shadow-sm rounded-xl font-bold text-[10px] uppercase tracking-widest text-slate-600",
            selectedValues.length > 0 && "text-primary bg-primary/5"
          )}
        >
          <Filter className="mr-2 h-3.5 w-3.5 opacity-60" />
          {title}
          {selectedValues.length > 0 && (
            <>
              <Separator orientation="vertical" className="mx-2 h-4" />
              <Badge
                variant="secondary"
                className="rounded-full px-1.5 h-4 text-[9px] font-bold bg-primary text-white border-none lg:hidden"
              >
                {selectedValues.length}
              </Badge>
              <div className="hidden space-x-1 lg:flex">
                {selectedValues.length > 1 ? (
                  <Badge
                    variant="secondary"
                    className="rounded-full px-1.5 h-4 text-[9px] font-bold bg-primary text-white border-none"
                  >
                    {selectedValues.length} Selected
                  </Badge>
                ) : (
                  options
                    .filter((option) => selectedValues.includes(option))
                    .map((option) => (
                      <Badge
                        variant="secondary"
                        key={option}
                        className="rounded-full px-1.5 h-4 text-[9px] font-bold bg-primary text-white border-none"
                      >
                        {option}
                      </Badge>
                    ))
                )}
              </div>
            </>
          )}
          <ChevronsUpDown className="ml-2 h-3 w-3 shrink-0 opacity-40" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
        <Command>
          <CommandInput placeholder={title} className="h-10" />
          <CommandList>
            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No results found.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isSelected = selectedValues.includes(option);
                return (
                  <CommandItem
                    key={option}
                    onSelect={() => toggleValue(option)}
                    className="py-2.5 px-4 text-xs font-medium"
                  >
                    <div
                      className={cn(
                        "mr-2 flex h-4 w-4 items-center justify-center rounded-md border border-primary",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "opacity-50 [&_svg]:invisible"
                      )}
                    >
                      <Check className={cn("h-3 w-3")} />
                    </div>
                    <span>{option}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {selectedValues.length > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    onSelect={() => onChange([])}
                    className="justify-center text-center py-3 text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/5 cursor-pointer"
                  >
                    Clear filters
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function ScannerComponent() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const sessionRef = useRef<AuthSession | null>(null);
  
  const [mounted, setMounted] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const codeReader = useRef(new BrowserMultiFormatReader());
  const controlsRef = useRef<IScannerControls | null>(null);

  const batchId = searchParams.get('batchId');
  const projectId = searchParams.get('projectId');

  const [projectAssets, setProjectAssets] = useState<SparePart[]>([]);
  const [inspections, setInspections] = useState<AssetInspection[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('list');

  // Filter States
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [selectedFloors, setSelectedFloors] = useState<string[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);

  // Sorting state
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Pagination state
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  useEffect(() => {
    setMounted(true);
    const getSession = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = currentSession;
        setSession(currentSession);
      }
      if (!currentSession) router.push('/login');
    };
    getSession();
  }, [router]);

  const fetchData = async () => {
    if (!projectId || !batchId || !session) return;
    setLoading(true);
    try {
        const assetsRes = await supabase
            .from('asset_parts')
            .select('*, locations(name), projects(name), departments(name), floors(name), groups(name)')
            .eq('project_id', projectId)
            .neq('status', 'Disposed');
        
        if (assetsRes.error) throw assetsRes.error;
        setProjectAssets(assetsRes.data || []);

        try {
            const { data: batchInspections, error: inspectionError } = await supabase
                .from('asset_inspections')
                .select('*')
                .eq('batch_id', batchId);
            
            if (inspectionError && (inspectionError as any).code !== '42P01') throw inspectionError;
            setInspections(batchInspections || []);
        } catch (e) {
            console.warn('Inspections table error or missing:', e);
            setInspections([]);
        }
    } catch (error) {
        console.error('Error fetching tracking data:', JSON.stringify(error, null, 2));
        toast({ title: 'Error', description: 'Failed to load assets for inspection.', variant: 'destructive' });
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    if (mounted) {
      fetchData();
    }
  }, [projectId, batchId, session, toast, mounted]);

  const startScanner = async () => {
    if (!videoRef.current) return;
    
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setHasCameraPermission(true);
      
      const controls = await codeReader.current.decodeFromStream(stream, videoRef.current!, (result, err) => {
        if (result) {
          handleScanSuccess(result.getText());
        }
      });
      controlsRef.current = controls;
    } catch (err) {
      console.error("Error accessing camera: ", err);
      setHasCameraPermission(false);
    }
  };

  const stopScanner = () => {
    if (controlsRef.current && typeof controlsRef.current.stop === 'function') {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
  };

  useEffect(() => {
    if (activeTab === 'scanner' && mounted) {
      const timer = setTimeout(() => {
        startScanner();
      }, 150);
      return () => {
        clearTimeout(timer);
        stopScanner();
      };
    } else {
      stopScanner();
    }
  }, [activeTab, mounted]);
  
  const handleScanSuccess = async (scannedCode: string) => {
    const { data: foundAsset, error } = await supabase
        .from('asset_parts')
        .select('id')
        .or(`item_code.eq."${scannedCode}",serial_number.eq."${scannedCode}"`)
        .limit(1)
        .single();
    
    if (error || !foundAsset) {
        toast({ title: 'Asset Not Found', description: `No asset matches: ${scannedCode}`, variant: 'destructive' });
        return;
    }

    stopScanner();
    router.push(`/inspections/asset/${foundAsset.id}?batchId=${batchId}&projectId=${projectId}`);
  };

  const handleResetInspection = async (assetId: string) => {
    if (!batchId) return;
    
    try {
        const { error } = await supabase
            .from('asset_inspections')
            .delete()
            .eq('asset_id', assetId)
            .eq('batch_id', batchId);

        if (error) throw error;

        setInspections(prev => prev.filter(i => i.asset_id !== assetId));
        
        toast({
            title: "Inspection Reset",
            description: "The inspection record for this asset has been removed.",
        });
    } catch (error) {
        toast({
            title: "Error Resetting Inspection",
            description: (error as Error).message,
            variant: "destructive",
        });
    }
  };

  const inspectedIds = useMemo(() => new Set(inspections.map(i => i.asset_id)), [inspections]);
  const progressPercent = projectAssets.length > 0 ? (inspectedIds.size / projectAssets.length) * 100 : 0;

  const filterOptions = useMemo(() => {
    return {
      projects: Array.from(new Set(projectAssets.map(a => a.projects?.name).filter(Boolean))) as string[],
      groups: Array.from(new Set(projectAssets.map(a => a.groups?.name).filter(Boolean))) as string[],
      departments: Array.from(new Set(projectAssets.map(a => a.departments?.name).filter(Boolean))) as string[],
      floors: Array.from(new Set(projectAssets.map(a => a.floors?.name).filter(Boolean))) as string[],
      locations: Array.from(new Set(projectAssets.map(a => a.locations?.name).filter(Boolean))) as string[],
    };
  }, [projectAssets]);

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const filteredAssets = useMemo(() => {
    let result = projectAssets.filter(asset => {
        const searchMatch = (asset.asset_name || asset.item_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (asset.item_code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (asset.serial_number || '').toLowerCase().includes(searchQuery.toLowerCase());
        
        const projectMatch = selectedProjects.length === 0 || selectedProjects.includes(asset.projects?.name || '');
        const groupMatch = selectedGroups.length === 0 || selectedGroups.includes(asset.groups?.name || '');
        const deptMatch = selectedDepartments.length === 0 || selectedDepartments.includes(asset.departments?.name || '');
        const floorMatch = selectedFloors.length === 0 || selectedFloors.includes(asset.floors?.name || '');
        const locMatch = selectedLocations.length === 0 || selectedLocations.includes(asset.locations?.name || '');

        return searchMatch && projectMatch && groupMatch && deptMatch && floorMatch && locMatch;
    });

    if (sortColumn) {
      result.sort((a, b) => {
        let aValue: any;
        let bValue: any;

        switch (sortColumn) {
          case 'status':
            aValue = inspectedIds.has(a.id) ? 'Done' : 'Pending';
            bValue = inspectedIds.has(b.id) ? 'Done' : 'Pending';
            break;
          case 'asset_info':
            aValue = (a.asset_name || a.item_name || '').toLowerCase();
            bValue = (b.asset_name || b.item_name || '').toLowerCase();
            break;
          case 'project':
            aValue = (a.projects?.name || '').toLowerCase();
            bValue = (b.projects?.name || '').toLowerCase();
            break;
          case 'floor':
            aValue = (a.floors?.name || '').toLowerCase();
            bValue = (b.floors?.name || '').toLowerCase();
            break;
          case 'department':
            aValue = (a.departments?.name || '').toLowerCase();
            bValue = (b.departments?.name || '').toLowerCase();
            break;
          case 'location':
            aValue = (a.locations?.name || '').toLowerCase();
            bValue = (b.locations?.name || '').toLowerCase();
            break;
          default:
            return 0;
        }

        if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [projectAssets, searchQuery, selectedProjects, selectedGroups, selectedDepartments, selectedFloors, selectedLocations, sortColumn, sortDirection, inspectedIds]);

  const isFiltered = selectedProjects.length > 0 || selectedGroups.length > 0 || selectedDepartments.length > 0 || selectedFloors.length > 0 || selectedLocations.length > 0;

  const resetAllFilters = () => {
    setSelectedProjects([]);
    setSelectedGroups([]);
    setSelectedDepartments([]);
    setSelectedFloors([]);
    setSelectedLocations([]);
    setSearchQuery('');
  };

  const paginatedAssets = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAssets.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAssets, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAssets.length / rowsPerPage);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedProjects, selectedGroups, selectedDepartments, selectedFloors, selectedLocations]);

  if (!mounted) {
    return <AppLayout session={session}><div className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/20" /></div></AppLayout>;
  }

  const StatCard = ({ icon: Icon, label, value, sublabel, color }: { icon: any, label: string, value: string | number, sublabel?: string, color: string }) => (
    <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
      <CardContent className="p-5 flex items-center gap-4">
        <div className={cn("size-12 rounded-2xl flex items-center justify-center transition-colors shadow-inner", color)}>
          <Icon className="h-6 w-6" />
        </div>
        <div className="space-y-0.5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold text-slate-900">{value}</h3>
            {sublabel && <span className="text-[10px] font-bold text-slate-300 uppercase tracking-tighter">{sublabel}</span>}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/inspections" className="hover:text-primary transition-colors">Inspections</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Audit Session</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Active Campaign Audit</h1>
              <p className="text-slate-500 text-sm font-medium">Project Scope: <span className="text-primary font-bold">{projectAssets[0]?.projects?.name || 'Loading...'}</span></p>
            </div>
          </div>
        </div>

        {/* Analytical Hub */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard 
            icon={Package} 
            label="Total Scope" 
            value={loading ? '...' : projectAssets.length} 
            sublabel="Assets" 
            color="bg-primary/5 text-primary" 
          />
          <StatCard 
            icon={CheckCircle2} 
            label="Inspected" 
            value={loading ? '...' : inspectedIds.size} 
            sublabel={`${progressPercent.toFixed(0)}% Complete`}
            color="bg-success/5 text-success" 
          />
          <StatCard 
            icon={Clock} 
            label="Pending" 
            value={loading ? '...' : projectAssets.length - inspectedIds.size} 
            sublabel="In Queue" 
            color="bg-amber-50 text-amber-600" 
          />
        </div>

        <Tabs defaultValue="list" value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-slate-200/50 p-1 w-fit rounded-xl mb-6">
            <TabsTrigger value="list" className="gap-2 px-6 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
              <ClipboardList className="h-3.5 w-3.5" /> Asset Register
            </TabsTrigger>
            <TabsTrigger value="scanner" className="gap-2 px-6 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
              <ScanLine className="h-3.5 w-3.5" /> Direct Scanner
            </TabsTrigger>
          </TabsList>

          <TabsContent value="list" className="space-y-6">
            {/* Glass-morphism Filter Bar */}
            <div className="flex flex-col xl:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input 
                  placeholder="Search tag ID, name, or serial..." 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-sm font-medium" 
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto px-2">
                <MultiSelectFilter title="Group" options={filterOptions.groups} selectedValues={selectedGroups} onChange={setSelectedGroups} />
                <MultiSelectFilter title="Dept" options={filterOptions.departments} selectedValues={selectedDepartments} onChange={setSelectedDepartments} />
                <MultiSelectFilter title="Floor" options={filterOptions.floors} selectedValues={selectedFloors} onChange={setSelectedFloors} />
                <MultiSelectFilter title="Site" options={filterOptions.locations} selectedValues={selectedLocations} onChange={setSelectedLocations} />
                {isFiltered && (
                  <Button variant="ghost" onClick={resetAllFilters} className="h-10 px-4 rounded-xl text-destructive hover:bg-destructive/5 font-bold text-[10px] uppercase tracking-widest transition-all">
                    <X className="mr-2 h-3.5 w-3.5" /> Clear
                  </Button>
                )}
              </div>
            </div>

            {/* Audit Table Card */}
            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-slate-50/50">
                      <TableRow className="hover:bg-transparent border-b border-slate-100 h-14">
                        <TableHead className="px-8 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">Audit Status</TableHead>
                        <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">Asset Identify</TableHead>
                        <TableHead className="hidden lg:table-cell text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase text-center">Hierarchy (Floor/Dept)</TableHead>
                        <TableHead className="hidden lg:table-cell text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">Site Location</TableHead>
                        <TableHead className="text-right pr-10 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">Execution</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        [...Array(5)].map((_, i) => (
                          <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={5} className="px-8"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                        ))
                      ) : paginatedAssets.length > 0 ? (
                        paginatedAssets.map(asset => {
                          const isInspected = inspectedIds.has(asset.id);
                          return (
                            <TableRow key={asset.id} className={cn("group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-24", isInspected && "bg-success/[0.02]")}>
                              <TableCell className="px-8">
                                {isInspected ? (
                                  <Badge variant="success" className="text-[9px] uppercase font-bold tracking-widest px-3 py-1 rounded-md border-none shadow-sm">
                                    <Check className="h-3 w-3 mr-1.5" /> Audited
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[9px] uppercase font-bold tracking-widest px-3 py-1 rounded-md border-slate-200 text-slate-400 bg-white">
                                    Pending
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-col gap-1">
                                  <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors">{asset.asset_name || asset.item_name}</span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-tighter bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">TAG: {asset.item_code}</span>
                                    <span className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">{asset.groups?.name || 'General'}</span>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="hidden lg:table-cell text-center">
                                <div className="flex flex-col items-center gap-1">
                                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">{asset.floors?.name || '—'}</span>
                                  <span className="text-[9px] text-slate-400 font-medium italic">{asset.departments?.name || '—'}</span>
                                </div>
                              </TableCell>
                              <TableCell className="hidden lg:table-cell">
                                <div className="flex items-center gap-2.5">
                                  <div className="size-8 rounded-lg bg-primary/5 flex items-center justify-center shrink-0 border border-primary/10 shadow-sm"><MapPin className="h-4 w-4 text-primary/40" /></div>
                                  <span className="text-xs font-bold text-slate-600 truncate max-w-[120px]">{asset.locations?.name || 'Unassigned'}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-right pr-10">
                                <div className="flex items-center justify-end gap-2">
                                  <Button asChild variant={isInspected ? "outline" : "default"} size="sm" className={cn("rounded-xl h-10 px-6 font-bold text-[10px] uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-primary/10", isInspected && "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 shadow-none")}>
                                    <Link href={`/inspections/asset/${asset.id}?batchId=${batchId}&projectId=${projectId}`}>
                                      {isInspected ? 'Review Audit' : 'Inspect Asset'}
                                      <ArrowRight className="ml-2 h-3.5 w-3.5" />
                                    </Link>
                                  </Button>
                                  {isInspected && (
                                    <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"
                                      onClick={() => handleResetInspection(asset.id)}
                                      title="Reset Audit Entry"
                                    >
                                      <RotateCcw className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      ) : (
                        <TableRow><TableCell colSpan={5} className="h-64 text-center text-muted-foreground italic font-medium">No assets found matching the current audit filters.</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            {/* Compact Pagination Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
              <div className="flex items-center gap-8">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Items</span>
                  <span className="font-bold text-slate-900">{filteredAssets.length} Records</span>
                </div>
                <div className="h-4 w-px bg-slate-300 hidden sm:block" />
                <div className="flex items-center gap-3">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Page Size:</span>
                    <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                        <SelectTrigger className="w-[70px] h-9 bg-white border-none shadow-sm rounded-xl font-bold text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          {[10, 25, 50].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Previous</Button>
                <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">
                  Page {page} / {totalPages || 1}
                </div>
                <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Next</Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="scanner" className="pt-4">
            <div className="max-w-3xl mx-auto w-full space-y-6">
              <Card className="rounded-[2.5rem] border-none shadow-2xl bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/50 p-8 border-b border-slate-100 text-center">
                  <div className="size-16 rounded-[2rem] bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <ScanLine className="h-8 w-8 text-primary animate-pulse" />
                  </div>
                  <CardTitle className="text-2xl font-serif font-bold text-slate-900">Direct Entry Scanner</CardTitle>
                  <CardDescription className="font-medium text-slate-500 mt-1 max-w-[320px] mx-auto leading-relaxed">Position an asset barcode or serial number within the active viewfinder frame below.</CardDescription>
                </CardHeader>
                <CardContent className="p-8">
                  <div className="relative aspect-video w-full rounded-[2.5rem] overflow-hidden bg-slate-900 shadow-2xl group border-8 border-slate-50">
                    <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                    
                    {/* High-Tech Viewfinder Overlay */}
                    <div className="absolute inset-0 pointer-events-none p-12">
                      <div className="w-full h-full relative">
                        <div className="absolute top-0 left-0 w-16 h-16 border-t-4 border-l-4 border-primary/60 rounded-tl-3xl shadow-[-5px_-5px_15px_rgba(var(--primary),0.3)]" />
                        <div className="absolute top-0 right-0 w-16 h-16 border-t-4 border-r-4 border-primary/60 rounded-tr-3xl shadow-[5px_-5px_15px_rgba(var(--primary),0.3)]" />
                        <div className="absolute bottom-0 left-0 w-16 h-16 border-b-4 border-l-4 border-primary/60 rounded-bl-3xl shadow-[-5px_5px_15px_rgba(var(--primary),0.3)]" />
                        <div className="absolute bottom-0 right-0 w-16 h-16 border-b-4 border-r-4 border-primary/60 rounded-br-3xl shadow-[5px_-5px_15px_rgba(var(--primary),0.3)]" />
                        
                        <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-primary/40 animate-bounce shadow-[0_0_20px_rgba(var(--primary),0.5)]" />
                      </div>
                    </div>

                    {/* Camera Status Notification */}
                    {hasCameraPermission === false && (
                      <div className="absolute inset-0 flex items-center justify-center p-8 bg-slate-900/90 backdrop-blur-sm">
                        <Alert variant="destructive" className="rounded-3xl border-none shadow-2xl bg-destructive/10 text-white max-w-sm">
                          <AlertTitle className="font-bold flex items-center gap-2 mb-2"><RotateCcw className="h-4 w-4" /> Camera Error</AlertTitle>
                          <AlertDescription className="font-medium text-xs leading-relaxed">Hardware permissions required. Please update your browser security settings to enable the optical audit interface.</AlertDescription>
                        </Alert>
                      </div>
                    )}
                  </div>
                  
                  <div className="mt-8 flex justify-center">
                    <Button variant="outline" size="lg" onClick={startScanner} className="rounded-2xl h-14 px-10 border-slate-200 bg-white font-bold text-xs uppercase tracking-[0.2em] text-slate-600 hover:bg-primary hover:text-white hover:border-primary transition-all shadow-lg active:scale-95">
                      <RotateCcw className="mr-3 h-4 w-4" />
                      Re-Initialize Optical Core
                    </Button>
                  </div>
                </CardContent>
              </Card>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <Card className="rounded-[2.5rem] border-none shadow-sm bg-white/60 p-6 space-y-3">
                  <div className="size-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                    <Info className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">Optimal Performance</h3>
                  <p className="text-xs text-slate-500 leading-relaxed font-medium">Ensure high-contrast lighting and clean lens optics for maximum decode precision.</p>
                </Card>
                <Card className="rounded-[2.5rem] border-none shadow-sm bg-white/60 p-6 space-y-3">
                  <div className="size-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                    <LayoutGrid className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">Batch Capability</h3>
                  <p className="text-xs text-slate-500 leading-relaxed font-medium">Consecutive scanning is enabled. Valid codes will trigger an automatic form redirect.</p>
                </Card>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}

export default function ScanInspectionPage() {
    return (
      <Suspense fallback={<AppLayout session={null}><div className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/20" /></div></AppLayout>}>
        <ScannerComponent />
      </Suspense>
    )
}
