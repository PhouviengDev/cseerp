
'use client';

import { useEffect, useState, useRef, Suspense, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { ScanLine, ClipboardList, Search, ArrowRight, Loader2, Filter, X, Check, ChevronsUpDown, RotateCcw, ArrowUpDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { SparePart, AssetInspection } from '@/types';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
} from '@/components/ui/command';
import { Separator } from '@/components/ui/separator';
import { CommandSeparator } from '@/components/ui/command';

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
            "h-10 border-dashed",
            selectedValues.length > 0 && "bg-primary/5 border-primary/20 border-solid"
          )}
        >
          <Filter className="mr-2 h-4 w-4" />
          {title}
          {selectedValues.length > 0 && (
            <>
              <Separator orientation="vertical" className="mx-2 h-4" />
              <Badge
                variant="secondary"
                className="rounded-sm px-1 font-normal lg:hidden"
              >
                {selectedValues.length}
              </Badge>
              <div className="hidden space-x-1 lg:flex">
                {selectedValues.length > 2 ? (
                  <Badge
                    variant="secondary"
                    className="rounded-sm px-1 font-normal"
                  >
                    {selectedValues.length} selected
                  </Badge>
                ) : (
                  options
                    .filter((option) => selectedValues.includes(option))
                    .map((option) => (
                      <Badge
                        variant="secondary"
                        key={option}
                        className="rounded-sm px-1 font-normal"
                      >
                        {option}
                      </Badge>
                    ))
                )}
              </div>
            </>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0" align="start">
        <Command>
          <CommandInput placeholder={title} />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isSelected = selectedValues.includes(option);
                return (
                  <CommandItem
                    key={option}
                    onSelect={() => toggleValue(option)}
                  >
                    <div
                      className={cn(
                        "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "opacity-50 [&_svg]:invisible"
                      )}
                    >
                      <Check className={cn("h-4 w-4")} />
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
                    className="justify-center text-center"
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
    fetchData();
  }, [projectId, batchId, session, toast]);

  const startScanner = async () => {
    if (!videoRef.current) return;
    
    // Stop any existing scanner first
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

  // Re-initialize scanner whenever tab changes to 'scanner'
  useEffect(() => {
    if (activeTab === 'scanner') {
      // Small delay to ensure the video element is mounted and accessible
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
  }, [activeTab]);
  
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

        // Update local state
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

  // Derive filter options from unique data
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
          case 'group':
            aValue = (a.groups?.name || '').toLowerCase();
            bValue = (b.groups?.name || '').toLowerCase();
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

  // Pagination logic
  const paginatedAssets = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAssets.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAssets, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAssets.length / rowsPerPage);

  // Reset page when search or filters change
  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedProjects, selectedGroups, selectedDepartments, selectedFloors, selectedLocations]);

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 flex flex-col h-full space-y-6">
         <div className="flex flex-col space-y-2">
            <h1 className="text-2xl font-bold flex items-center gap-2">
                <ScanLine className="h-6 w-6 text-primary" />
                Annual Inspection
            </h1>
            <Card className="bg-primary/5 border-primary/10">
                <CardContent className="py-4 flex flex-col space-y-3">
                    <div className="flex justify-between text-sm font-medium">
                        <span className="flex items-center gap-2">
                            <ClipboardList className="h-4 w-4" />
                            Inspection Progress
                        </span>
                        <span>{loading ? '...' : inspectedIds.size} / {loading ? '...' : projectAssets.length} Assets</span>
                    </div>
                    <Progress value={progressPercent} className="h-2" />
                </CardContent>
            </Card>
         </div>

         <Tabs defaultValue="list" value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="list" className="gap-2">
                    <ClipboardList className="h-4 w-4" /> Asset List
                </TabsTrigger>
                <TabsTrigger value="scanner" className="gap-2">
                    <ScanLine className="h-4 w-4" /> Scanner
                </TabsTrigger>
            </TabsList>

            <TabsContent value="list" className="pt-4">
                <Card>
                    <CardHeader className="pb-3 border-b mb-4">
                        <div className="flex flex-col gap-4">
                            <div><CardTitle>Project Asset List</CardTitle></div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Filter assets..." className="pl-8" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                                </div>
                                <MultiSelectFilter title="Project" options={filterOptions.projects} selectedValues={selectedProjects} onChange={setSelectedProjects} />
                                <MultiSelectFilter title="Category Group" options={filterOptions.groups} selectedValues={selectedGroups} onChange={setSelectedGroups} />
                                <MultiSelectFilter title="Department" options={filterOptions.departments} selectedValues={selectedDepartments} onChange={setSelectedDepartments} />
                                <MultiSelectFilter title="Floor" options={filterOptions.floors} selectedValues={selectedFloors} onChange={setSelectedFloors} />
                                <MultiSelectFilter title="Location" options={filterOptions.locations} selectedValues={selectedLocations} onChange={setSelectedLocations} />
                                {isFiltered && (
                                  <Button
                                    variant="ghost"
                                    onClick={resetAllFilters}
                                    className="h-8 px-2 lg:px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                  >
                                    Reset
                                    <X className="ml-2 h-4 w-4" />
                                  </Button>
                                )}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>
                                            <Button variant="ghost" onClick={() => handleSort('status')} className="h-8 px-2 hover:bg-transparent font-bold text-xs uppercase tracking-wider">
                                                Status
                                                <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />
                                            </Button>
                                        </TableHead>
                                        <TableHead>
                                            <Button variant="ghost" onClick={() => handleSort('asset_info')} className="h-8 px-2 hover:bg-transparent font-bold text-xs uppercase tracking-wider">
                                                Asset Info
                                                <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />
                                            </Button>
                                        </TableHead>
                                        <TableHead className="hidden lg:table-cell">
                                            <Button variant="ghost" onClick={() => handleSort('project')} className="h-8 px-2 hover:bg-transparent font-bold text-xs uppercase tracking-wider">
                                                Project
                                                <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />
                                            </Button>
                                        </TableHead>
                                        <TableHead className="hidden xl:table-cell">
                                            <Button variant="ghost" onClick={() => handleSort('floor')} className="h-8 px-2 hover:bg-transparent font-bold text-xs uppercase tracking-wider">
                                                Floor
                                                <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />
                                            </Button>
                                        </TableHead>
                                        <TableHead className="hidden xl:table-cell">
                                            <Button variant="ghost" onClick={() => handleSort('department')} className="h-8 px-2 hover:bg-transparent font-bold text-xs uppercase tracking-wider">
                                                Department
                                                <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />
                                            </Button>
                                        </TableHead>
                                        <TableHead className="hidden lg:table-cell">
                                            <Button variant="ghost" onClick={() => handleSort('location')} className="h-8 px-2 hover:bg-transparent font-bold text-xs uppercase tracking-wider">
                                                Location
                                                <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />
                                            </Button>
                                        </TableHead>
                                        <TableHead className="text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {loading ? (
                                        <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto"/></TableCell></TableRow>
                                    ) : paginatedAssets.length > 0 ? (
                                        paginatedAssets.map(asset => {
                                            const isInspected = inspectedIds.has(asset.id);
                                            return (
                                                <TableRow key={asset.id} className={cn(isInspected && "bg-muted/30")}>
                                                    <TableCell>{isInspected ? <Badge variant="success">Done</Badge> : <Badge variant="outline">Pending</Badge>}</TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-col">
                                                            <span className="font-medium text-sm">{asset.asset_name || asset.item_name}</span>
                                                            <span className="text-xs text-muted-foreground font-mono">{asset.item_code}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="hidden lg:table-cell text-sm">{asset.projects?.name || 'N/A'}</TableCell>
                                                    <TableCell className="hidden xl:table-cell text-sm">{asset.floors?.name || 'N/A'}</TableCell>
                                                    <TableCell className="hidden xl:table-cell text-sm">{asset.departments?.name || 'N/A'}</TableCell>
                                                    <TableCell className="hidden lg:table-cell text-sm">{asset.locations?.name || 'N/A'}</TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end gap-1">
                                                            <Button variant="ghost" size="sm" asChild>
                                                                <Link href={`/inspections/asset/${asset.id}?batchId=${batchId}&projectId=${projectId}`}>
                                                                    {isInspected ? 'Review' : 'Inspect'}
                                                                    <ArrowRight className="ml-2 h-3.5 w-3.5" />
                                                                </Link>
                                                            </Button>
                                                            {isInspected && (
                                                                <Button 
                                                                    variant="ghost" 
                                                                    size="sm" 
                                                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                                    onClick={() => handleResetInspection(asset.id)}
                                                                >
                                                                    <RotateCcw className="h-3.5 w-3.5 mr-1" />
                                                                    Reset
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    ) : (
                                        <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No assets found.</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        {!loading && filteredAssets.length > 0 && (
                            <div className="flex items-center justify-between mt-4">
                                <div className="text-sm text-muted-foreground">
                                    Page {page} of {totalPages}
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm text-muted-foreground whitespace-nowrap">Rows per page:</p>
                                        <Select
                                            value={String(rowsPerPage)}
                                            onValueChange={(value) => {
                                                setRowsPerPage(Number(value));
                                                setPage(1);
                                            }}
                                        >
                                            <SelectTrigger className="w-20">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="10">10</SelectItem>
                                                <SelectItem value="25">25</SelectItem>
                                                <SelectItem value="50">50</SelectItem>
                                                <SelectItem value="100">100</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setPage(p => Math.max(1, p - 1))}
                                            disabled={page === 1}
                                        >
                                            Previous
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                            disabled={page >= totalPages}
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </TabsContent>

            <TabsContent value="scanner" className="pt-4">
                <Card className="max-w-2xl mx-auto w-full">
                    <CardHeader>
                        <CardTitle>Scan Asset Barcode</CardTitle>
                        <CardDescription>Position the code within the frame.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="relative aspect-video w-full rounded-md overflow-hidden bg-black mt-2">
                            <video 
                              ref={videoRef} 
                              className="w-full h-full object-cover" 
                              autoPlay 
                              playsInline 
                              muted 
                            />
                            <div className="absolute inset-0 border-4 border-primary/40 rounded-md pointer-events-none" style={{
                                clipPath: 'polygon(0% 0%, 0% 25%, 5% 25%, 5% 5%, 25% 5%, 25% 0%, 75% 0%, 75% 5%, 95% 5%, 95% 25%, 100% 25%, 100% 75%, 95% 75%, 95% 95%, 75% 95%, 75% 100%, 25% 100%, 25% 95%, 5% 95%, 5% 75%, 0% 75%)'
                            }}></div>
                        </div>
                        {hasCameraPermission === false && (
                            <Alert variant="destructive" className="mt-4">
                                <AlertTitle>Camera Access Required</AlertTitle>
                                <AlertDescription>Please enable camera permissions in your browser settings to use the scanner.</AlertDescription>
                            </Alert>
                        )}
                        <div className="mt-4 flex justify-center">
                          <Button variant="outline" size="sm" onClick={startScanner}>
                            <RotateCcw className="h-4 w-4 mr-2" />
                            Reset Camera
                          </Button>
                        </div>
                    </CardContent>
                </Card>
            </TabsContent>
         </Tabs>
      </div>
    </AppLayout>
  );
}

export default function ScanInspectionPage() {
    return (<Suspense fallback={<div className="p-8 text-center">Loading scanner...</div>}><ScannerComponent /></Suspense>)
}
