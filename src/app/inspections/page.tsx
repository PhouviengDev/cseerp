
'use client';

import { useEffect, useState, useRef, Suspense, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import {
    ChevronRight,
    ClipboardCheck,
    ArrowRight,
    PlusCircle,
    Settings2,
    ScanLine,
    ClipboardList,
    Search,
    Filter,
    X,
    Check,
    RotateCcw,
    ArrowUpDown,
    Package,
    CheckCircle2,
    Clock,
    MapPin,
    Loader2,
    Building,
    Layers,
    ChevronsUpDown,
    Download,
    FilterX,
    LayoutGrid,
    Target,
    Activity
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Link from 'next/link';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { Project, SparePart, AssetInspection, Location, Department, Floor, Group } from '@/types';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import { format } from 'date-fns';
import { useLanguage } from '@/contexts/LanguageContext';

const generateBatches = () => {
    const batches = [];
    const startYear = 2024;
    const endYear = 2030;
    for (let y = startYear; y <= endYear; y++) {
        batches.push({
            id: `00000000-0000-0000-0000-00000000${y}`,
            name: `Annual Physical Inspection ${y}`
        });
    }
    return batches;
};

const inspectionBatches = generateBatches();

interface MultiSelectFilterProps {
    title: string;
    options: string[];
    selectedValues: string[];
    onChange: (values: string[]) => void;
}

function MultiSelectFilter({ title, options, selectedValues, onChange }: MultiSelectFilterProps) {
    const [open, setOpen] = useState(false);
    const { t } = useLanguage();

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
                        "h-10 w-full lg:w-auto border-none bg-white shadow-sm rounded-xl font-bold text-[10px] uppercase tracking-widest text-slate-600 flex-1 lg:flex-none",
                        selectedValues.length > 0 && "text-primary bg-primary/5"
                    )}
                >
                    <Filter className="mr-2 h-3 w-3 opacity-60" />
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
                                                className="rounded-full px-1.5 h-4 text-[9px] font-bold  bg-primary text-white border-none"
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
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                <Command>
                    <CommandInput placeholder={title} className="h-10" />
                    <CommandList>
                        <CommandEmpty>{t('No results found.')}</CommandEmpty>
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
                                                "mr-2 flex h-4 w-4 items-center  justify-center rounded-md border border-primary",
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
                                        {t('Clear filters')}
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

function InspectionsContent() {
    const [session, setSession] = useState<AuthSession | null>(null);
    const sessionRef = useRef<AuthSession | null>(null);
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const { t } = useLanguage();

    const [loading, setLoading] = useState(true);
    const [mounted, setMounted] = useState(false);
    const [projects, setProjects] = useState<Project[]>([]);
    const [selectedBatch, setSelectedBatch] = useState('');
    const [selectedProject, setSelectedProject] = useState('');
    const [campaigns, setCampaigns] = useState<{ id: string, name: string }[]>(inspectionBatches);
    const [isNewCampaignOpen, setIsNewCampaignOpen] = useState(false);
    const [newCampaignName, setNewCampaignName] = useState('');
    const [isCreatingCampaign, setIsCreatingCampaign] = useState(false);

    const batchId = searchParams.get('batchId');
    const projectId = searchParams.get('projectId');

    const [projectAssets, setProjectAssets] = useState<SparePart[]>([]);
    const [inspections, setInspections] = useState<AssetInspection[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState('list');

    const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
    const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
    const [selectedFloors, setSelectedFloors] = useState<string[]>([]);
    const [selectedLocations, setSelectedLocations] = useState<string[]>([]);

    const [sortColumn, setSortColumn] = useState<string | null>(null);
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
    const [scannedFilterTags, setScannedFilterTags] = useState<string[]>([]);

    const updateFilterTags = (tags: string[] | ((prev: string[]) => string[])) => {
        setScannedFilterTags(prev => {
            const next = typeof tags === 'function' ? tags(prev) : tags;
            if (typeof window !== 'undefined' && batchId && projectId) {
                sessionStorage.setItem('scanned_filter_tags', JSON.stringify(next));
            }
            return next;
        });
    };

    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    const [otherScopeAssets, setOtherScopeAssets] = useState<SparePart[]>([]);
    const [isSearchingOthers, setIsSearchingOthers] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);

    const videoRef = useRef<HTMLVideoElement>(null);
    const codeReader = useRef(new BrowserMultiFormatReader());
    const controlsRef = useRef<IScannerControls | null>(null);
    const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
    
    // Multi-scan state
    const [scannedCodes, setScannedCodes] = useState<Set<string>>(new Set());

    // Filter metadata
    const [allLocs, setAllLocs] = useState<Location[]>([]);
    const [allDepts, setAllDepts] = useState<Department[]>([]);
    const [allFloors, setAllFloors] = useState<Floor[]>([]);
    const [allGrps, setAllGrps] = useState<Group[]>([]);

    useEffect(() => {
        if (mounted && !batchId && !projectId) {
            const savedBatch = localStorage.getItem('last_audit_batch');
            const savedProject = localStorage.getItem('last_audit_project');
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

            if (savedBatch && uuidRegex.test(savedBatch) && inspectionBatches.some(b => b.id === savedBatch)) {
                setSelectedBatch(savedBatch);
            } else if (savedBatch) {
                localStorage.removeItem('last_audit_batch');
            }

            if (savedProject && uuidRegex.test(savedProject)) {
                setSelectedProject(savedProject);
            } else if (savedProject) {
                localStorage.removeItem('last_audit_project');
            }
        }
    }, [mounted, batchId, projectId]);

    useEffect(() => {
        if (selectedBatch) localStorage.setItem('last_audit_batch', selectedBatch);
    }, [selectedBatch]);

    useEffect(() => {
        if (selectedProject) localStorage.setItem('last_audit_project', selectedProject);
    }, [selectedProject]);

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

    const fetchData = useCallback(async () => {
        if (!session) return;
        setLoading(true);
        try {
            const [
                { data: projectsData },
                { data: locsData },
                { data: deptsData },
                { data: floorsData },
                { data: grpsData }
            ] = await Promise.all([
                supabase.from('projects').select('*').order('name'),
                supabase.from('locations').select('*').order('name'),
                supabase.from('departments').select('*').order('name'),
                supabase.from('floors').select('*').order('name'),
                supabase.from('groups').select('*').order('name')
            ]);
            
            setProjects(projectsData || []);
            setAllLocs(locsData || []);
            setAllDepts(deptsData || []);
            setAllFloors(floorsData || []);
            setAllGrps(grpsData || []);

            try {
                const { data: dbBatches, error: dbBatchesError } = await supabase
                    .from('inspection_batches')
                    .select('id, name')
                    .order('created_at', { ascending: false });
                if (!dbBatchesError && dbBatches && dbBatches.length > 0) {
                    setCampaigns(dbBatches);
                }
            } catch (e) {
                console.warn("Could not load inspection batches table, falling back to default.", e);
            }

            if (projectId && batchId) {
                const { data: allAssets, error: assetsError } = await supabase
                    .from('asset_parts')
                    .select(`
                        *,
                        locations(name),
                        projects(id, name),
                        departments(name),
                        floors(name),
                        groups(name)
                    `)
                    .eq('project_id', projectId);

                if (assetsError) throw assetsError;

                const filteredByStatus = (allAssets || []).filter(asset =>
                    asset.status !== 'Disposed'
                );
                setProjectAssets(filteredByStatus as any[]);

                const { data: batchInspections, error: inspectionsError } = await supabase
                    .from('asset_inspections')
                    .select('*')
                    .eq('batch_id', batchId);

                if (inspectionsError) throw inspectionsError;
                setInspections(batchInspections || []);
            }
        } catch (error: any) {
            console.error('Error fetching data:', error.message || error);
            toast({
                title: 'Error',
                description: error.message || 'Failed to load assets for inspection.',
                variant: 'destructive'
            });
        } finally {
            setLoading(false);
        }
    }, [session, projectId, batchId, toast]);

    useEffect(() => {
        if (mounted && session) {
            fetchData();
        }
    }, [session, mounted, fetchData]);

    // Load saved scanned filter tags from sessionStorage on mount
    useEffect(() => {
        if (typeof window !== 'undefined' && batchId && projectId) {
            const saved = sessionStorage.getItem('scanned_filter_tags');
            if (saved) {
                try {
                    setScannedFilterTags(JSON.parse(saved));
                } catch (e) {
                    console.error("Error parsing saved filter tags:", e);
                }
            }
        }
    }, [batchId, projectId]);

    // Clear saved tags if scope is removed/changed
    useEffect(() => {
        if (mounted && !(batchId && projectId)) {
            if (typeof window !== 'undefined') {
                sessionStorage.removeItem('scanned_filter_tags');
                setScannedFilterTags([]);
            }
        }
    }, [mounted, batchId, projectId]);

    useEffect(() => {
        if (!projectId || (searchQuery.trim().length < 3 && scannedFilterTags.length === 0)) {
            setOtherScopeAssets([]);
            return;
        }

        const delayDebounce = setTimeout(async () => {
            setIsSearchingOthers(true);
            try {
                const terms = [...scannedFilterTags];
                if (searchQuery.trim().length >= 3) {
                    terms.push(searchQuery.trim());
                }

                if (terms.length === 0) {
                    setOtherScopeAssets([]);
                    return;
                }

                const inList = terms.map(t => t.replace(/,/g, '')).join(',');
                const { data, error } = await supabase
                    .from('asset_parts')
                    .select(`
                        *,
                        locations(name),
                        projects(id, name),
                        departments(name),
                        floors(name),
                        groups(name)
                    `)
                    .neq('project_id', projectId)
                    .neq('status', 'Disposed')
                    .or(`item_code.in.(${inList}),serial_number.in.(${inList})`)
                    .limit(5);

                if (error) throw error;
                setOtherScopeAssets(data || []);
            } catch (err) {
                console.error("Error searching other project assets:", err);
            } finally {
                setIsSearchingOthers(false);
            }
        }, 300);

        return () => clearTimeout(delayDebounce);
    }, [searchQuery, scannedFilterTags, projectId]);

    const handleCreateCampaign = async () => {
        if (!newCampaignName.trim() || !session) return;
        setIsCreatingCampaign(true);
        try {
            const { data, error } = await supabase
                .from('inspection_batches')
                .insert({
                    name: newCampaignName.trim(),
                    user_id: session.user.id
                })
                .select()
                .single();

            if (error) throw error;

            toast({ title: t('Success'), description: t('Campaign created successfully.') });
            setCampaigns(prev => [data, ...prev]);
            setSelectedBatch(data.id);
            setIsNewCampaignOpen(false);
            setNewCampaignName('');
        } catch (error: any) {
            toast({
                title: t('Error'),
                description: error.message || t('Failed to create campaign. Please run the migrations SQL script in the Supabase SQL editor.'),
                variant: 'destructive'
            });
        } finally {
            setIsCreatingCampaign(false);
        }
    };

    useEffect(() => {
        if (mounted && activeTab === 'list') {
            const timer = setTimeout(() => {
                searchInputRef.current?.focus();
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [mounted, activeTab]);

    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const val = searchQuery.trim();
            if (val) {
                if (!scannedFilterTags.includes(val)) {
                    updateFilterTags(prev => [...prev, val]);
                }
                setSearchQuery('');
            }
        }
    };

    // Inspected IDs
    const inspectedIds = useMemo(() => new Set(inspections.map(i => i.asset_id)), [inspections]);

    // The handler
    const handleScanSuccess = useCallback((scannedCode: string) => {
        // Prevent immediate duplicates in current scan session
        if (scannedCodes.has(scannedCode)) return;

        // Cross-reference with projectAssets to see if it belongs to this scope
        const asset = projectAssets.find(a => a.item_code === scannedCode || a.serial_number === scannedCode);
        
        // Prevent overlap with already inspected assets in this campaign
        if (asset && inspectedIds.has(asset.id)) {
            setTimeout(() => {
                toast({ 
                    title: 'Asset Already Inspected', 
                    description: `Tag: ${scannedCode} has already been recorded in this campaign.`,
                    variant: 'destructive'
                });
            }, 0);
            return;
        }

        setScannedCodes(prev => {
            if (prev.has(scannedCode)) return prev;
            const next = new Set(prev);
            next.add(scannedCode);
            setTimeout(() => {
                toast({ title: 'Item Scanned', description: scannedCode });
            }, 0);
            return next;
        });
    }, [projectAssets, inspectedIds, scannedCodes, toast]);

    // Ref to handle scan callback without restarting scanner effect
    const scanHandlerRef = useRef(handleScanSuccess);
    useEffect(() => {
        scanHandlerRef.current = handleScanSuccess;
    }, [handleScanSuccess]);

    const startScanner = async () => {
        if (!videoRef.current) return;
        if (controlsRef.current) {
            controlsRef.current.stop();
            controlsRef.current = null;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            setHasCameraPermission(true);
            const controls = await codeReader.current.decodeFromStream(stream, videoRef.current!, (result) => {
                if (result) scanHandlerRef.current(result.getText());
            });
            controlsRef.current = controls;
        } catch (err: any) {
            if (err?.name === 'NotFoundError') {
                console.warn("No camera device found on this system.");
            } else {
                console.warn("Camera access error:", err);
            }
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
        if (activeTab === 'scanner' && mounted && projectId && batchId) {
            const timer = setTimeout(startScanner, 150);
            return () => {
                clearTimeout(timer);
                stopScanner();
            };
        } else {
            stopScanner();
        }
    }, [activeTab, mounted, projectId, batchId]);

    const handleDoneScanning = () => {
        if (scannedCodes.size === 0) {
            setActiveTab('list');
            stopScanner();
            return;
        }
        
        const codes = Array.from(scannedCodes).join(',');
        stopScanner();
        
        router.push(`/inspections/bulk-record?codes=${codes}&batchId=${batchId}&projectId=${projectId}`);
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
            toast({ title: "Inspection Reset", description: "The record has been removed." });
        } catch (error) {
            toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
        }
    };

    const handleExport = () => {
        if (filteredAssets.length === 0) {
            toast({ title: 'No data to export' });
            return;
        }

        const exportData = filteredAssets.map(asset => {
            const isDone = inspectedIds.has(asset.id);
            return {
                'Inspection Status': isDone ? 'Inspected' : 'Pending',
                'Item Name': asset.asset_name || asset.item_name || 'N/A',
                'Tag ID': asset.item_code || 'N/A',
                'Group': asset.groups?.name || 'N/A',
                'Site': asset.locations?.name || 'Unassigned',
                'Department': asset.departments?.name || 'N/A',
                'Floor': asset.floors?.name || 'N/A',
            };
        });

        const csv = Papa.unparse(exportData);
        const bom = '\uFEFF';
        const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.setAttribute('href', URL.createObjectURL(blob));
        link.setAttribute('download', `inspection_audit_register_${format(new Date(), 'yyyyMMdd')}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast({ title: 'Export Successful', description: 'Audit register has been exported.' });
    };

    const filterOptions = useMemo(() => ({
        groups: Array.from(new Set(allGrps.map(g => g.name).filter(Boolean))) as string[],
        departments: Array.from(new Set(allDepts.map(d => d.name).filter(Boolean))) as string[],
        floors: Array.from(new Set(allFloors.map(f => f.name).filter(Boolean))) as string[],
        locations: Array.from(new Set(allLocs.map(l => l.name).filter(Boolean))) as string[],
    }), [allGrps, allDepts, allFloors, allLocs]);

    const progressPercent = projectAssets.length > 0 ? (inspectedIds.size / projectAssets.length) * 100 : 0;

    const filteredAssets = useMemo(() => {
        let result = projectAssets.filter(asset => {
            const hasTags = scannedFilterTags.length > 0;
            const tagMatch = !hasTags || scannedFilterTags.some(tag => 
                (asset.item_code || '').toLowerCase() === tag.toLowerCase() ||
                (asset.serial_number || '').toLowerCase() === tag.toLowerCase()
            );

            const searchMatch = !searchQuery.trim() || 
                (asset.asset_name || asset.item_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (asset.item_code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (asset.serial_number || '').toLowerCase().includes(searchQuery.toLowerCase());

            const groupMatch = selectedGroups.length === 0 || selectedGroups.includes(asset.groups?.name || '');
            const deptMatch = selectedDepartments.length === 0 || selectedDepartments.includes(asset.departments?.name || '');
            const floorMatch = selectedFloors.length === 0 || selectedFloors.includes(asset.floors?.name || '');
            const locMatch = selectedLocations.length === 0 || selectedLocations.includes(asset.locations?.name || '');
            return tagMatch && searchMatch && groupMatch && deptMatch && floorMatch && locMatch;
        });

        if (sortColumn) {
            result.sort((a, b) => {
                let aVal: any = '', bVal: any = '';
                if (sortColumn === 'status') {
                    aVal = inspectedIds.has(a.id) ? 'Done' : 'Pending';
                    bVal = inspectedIds.has(b.id) ? 'Done' : 'Pending';
                } else if (sortColumn === 'asset_info') {
                    aVal = (a.asset_name || a.item_name || '').toLowerCase();
                    bVal = (b.asset_name || b.item_name || '').toLowerCase();
                }
                if (aVal < bVal) return -1;
                if (aVal > bVal) return 1;
                return 0;
            });
            if (sortDirection === 'desc') result.reverse();
        }
        return result;
    }, [projectAssets, searchQuery, scannedFilterTags, selectedGroups, selectedDepartments, selectedFloors, selectedLocations, sortColumn, sortDirection, inspectedIds]);

    const paginatedAssets = useMemo(() => {
        const start = (page - 1) * rowsPerPage;
        return filteredAssets.slice(start, start + rowsPerPage);
    }, [filteredAssets, page, rowsPerPage]);

    const totalPages = Math.ceil(filteredAssets.length / rowsPerPage);

    const activeProjectName = useMemo(() => {
        if (!projectId) return null;
        if (projects.length === 0) return 'Loading scope...';
        const found = projects.find(p => p.id === projectId);
        return found ? found.name : t('Unknown Project');
    }, [projectId, projects]);

    const activeBatchName = useMemo(() => {
        if (!batchId) return null;
        const found = campaigns.find(b => b.id === batchId);
        return found ? found.name : t('Unknown Campaign');
    }, [batchId, campaigns]);

    const handleStartAudit = () => {
        router.push(`/inspections?batchId=${selectedBatch}&projectId=${selectedProject}`);
    };

    const cardStyle = "transition-all duration-300 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-xl rounded-[2.5rem] overflow-hidden";

    if (!mounted) return null;

    return (
        <AppLayout session={session}>
            <div className="p-4 sm:p-6 space-y-3 bg-[#F5F2ED] min-h-full" suppressHydrationWarning>
                <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-1">
                        <Link href="/" className="hover:text-primary transition-colors">{t('Dashboard')}</Link>
                        <ChevronRight className="h-3 w-3" />
                        <span className={cn("text-primary", (batchId && projectId) ? "opacity-60" : "")}>
                            {(batchId && projectId) ? (
                                <Link href="/inspections" className="hover:text-primary transition-colors">{t('Inspections')}</Link>
                            ) : t('Inspections')}
                        </span>
                        {(batchId && projectId) && (
                            <>
                                <ChevronRight className="h-3 w-3" />
                                <span className="text-primary font-bold">{t('Audit Register')}</span>
                            </>
                        )}
                    </div>

                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                        <div className="space-y-0.5">
                            <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight">
                                {projectId && batchId ? activeBatchName : t('Asset Physical Inspection')}
                            </h1>
                            {projectId && batchId && (
                                <p className="text-slate-500 text-xs font-medium">
                                    {t('Project Scope:')} <span className="text-primary font-bold">{activeProjectName}</span>
                                </p>
                            )}
                        </div>
                        {(batchId && projectId) && (
                            <Button variant="outline" className="rounded-xl h-10 bg-white shadow-sm font-bold text-xs uppercase tracking-widest text-slate-600 border-slate-200" onClick={() => router.push('/inspections')}>
                                {t('Change Scope')}
                            </Button>
                        )}
                    </div>
                </div>

                {!(batchId && projectId) ? (
                    <div className="max-w-2xl mx-auto w-full space-y-6 pb-8">
                        <Card className={cn("border-none shadow-2xl bg-white", cardStyle)}>
                            <CardHeader className="bg-slate-50/50 p-5 border-b border-slate-100">
                                <div className="flex items-center gap-4">
                                    <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                                        <ClipboardCheck className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-xl font-serif font-bold text-slate-900">{t('Initiate Inspection')}</CardTitle>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="p-6 space-y-6">
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <div className="flex justify-between items-center mr-1">
                                            <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2">
                                                <PlusCircle className="h-3.5 w-3.5" /> {t('Step 1: Campaign Selection')}
                                            </Label>
                                            <Dialog open={isNewCampaignOpen} onOpenChange={setIsNewCampaignOpen}>
                                                <DialogTrigger asChild>
                                                    <Button variant="ghost" size="sm" className="h-6 text-[9px] font-bold uppercase tracking-widest text-primary hover:bg-primary/5 rounded-md px-2 flex items-center gap-1">
                                                        <PlusCircle className="h-3 w-3" /> {t('Create New')}
                                                    </Button>
                                                </DialogTrigger>
                                                <DialogContent className="rounded-2xl border-none shadow-2xl max-w-sm">
                                                    <DialogHeader>
                                                        <DialogTitle className="text-lg font-serif font-bold text-slate-900">{t('Create Campaign')}</DialogTitle>
                                                        <DialogDescription className="text-xs text-slate-500">{t('Enter a name for your custom physical inspection campaign.')}</DialogDescription>
                                                    </DialogHeader>
                                                    <div className="space-y-4 py-4">
                                                        <div className="space-y-1.5">
                                                            <Label className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t('Campaign Name')}</Label>
                                                            <Input 
                                                                placeholder="e.g. Q3 Server Room Audit" 
                                                                value={newCampaignName} 
                                                                onChange={(e) => setNewCampaignName(e.target.value)} 
                                                                className="h-11 rounded-xl text-xs"
                                                            />
                                                        </div>
                                                    </div>
                                                    <DialogFooter>
                                                        <Button variant="outline" className="rounded-xl" onClick={() => setIsNewCampaignOpen(false)}>{t('Cancel')}</Button>
                                                        <Button className="rounded-xl bg-slate-900 text-white" onClick={handleCreateCampaign} disabled={isCreatingCampaign || !newCampaignName.trim()}>
                                                            {isCreatingCampaign ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : null}
                                                            {t('Create')}
                                                        </Button>
                                                    </DialogFooter>
                                                </DialogContent>
                                            </Dialog>
                                        </div>
                                        <Select value={selectedBatch} onValueChange={setSelectedBatch}>
                                            <SelectTrigger className="h-12 bg-slate-50/50 border-slate-200 rounded-2xl font-bold px-4 text-sm focus:ring-primary/20 transition-all">
                                                <SelectValue placeholder={t('Select an audit batch (e.g. 2026, 2027...)')} />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl border-none shadow-2xl">
                                                {campaigns.map(batch => <SelectItem key={batch.id} value={batch.id} className="text-sm py-3">{batch.name}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2">
                                            <Settings2 className="h-3.5 w-3.5" /> {t('Step 2: Project Scope')}
                                        </Label>
                                        <Select value={selectedProject} onValueChange={setSelectedProject}>
                                            <SelectTrigger className="h-12 bg-slate-50/50 border-slate-200 rounded-2xl font-bold px-4 text-sm focus:ring-primary/20 transition-all">
                                                <SelectValue placeholder={t('Select target project...')} />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl border-none shadow-2xl">
                                                {projects.map(p => <SelectItem key={p.id} value={p.id} className="text-sm py-3">{p.name}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <Button
                                    size="lg"
                                    onClick={handleStartAudit}
                                    className={cn(
                                        "w-full h-14 rounded-2xl font-bold text-sm uppercase tracking-[0.2em] shadow-lg transition-all active:scale-[0.98]",
                                        selectedBatch && selectedProject ? "bg-slate-900 hover:bg-slate-800 text-white" : "bg-slate-100 text-slate-400 cursor-not-allowed"
                                    )}
                                    disabled={!selectedBatch || !selectedProject}
                                >
                                    {t('Proceed to Register')} <ArrowRight className="ml-3 h-5 w-5" />
                                </Button>
                            </CardContent>
                        </Card>
                    </div>
                ) : (
                    <div className="space-y-3 animate-in fade-in duration-500">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
                            <Card className="rounded-[1.25rem] border-none shadow-sm bg-white p-2 flex items-center gap-3">
                                <div className="size-8 rounded-lg bg-primary/5 text-primary flex items-center justify-center shadow-inner"><Package className="h-4 w-4" /></div>
                                <div><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-tight">{t('Scope Range')}</p><h3 className="text-lg font-bold leading-tight">{projectAssets.length} {t('Assets')}</h3></div>
                            </Card>
                            <Card className="rounded-[1.25rem] border-none shadow-sm bg-white p-2 flex items-center gap-3">
                                <div className="size-8 rounded-lg bg-success/5 text-success flex items-center justify-center shadow-inner"><CheckCircle2 className="h-4 w-4" /></div>
                                <div><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-tight">{t('Inspected')}</p><h3 className="text-lg font-bold text-success leading-tight">{inspectedIds.size} <span className="text-[9px] font-bold text-slate-300">/ {progressPercent.toFixed(0)}%</span></h3></div>
                            </Card>
                            <Card className="rounded-[1.25rem] border-none shadow-sm bg-white p-2 flex items-center gap-3">
                                <div className="size-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shadow-inner"><Clock className="h-4 w-4" /></div>
                                <div><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-tight">{t('Pending')}</p><h3 className="text-lg font-bold text-amber-600 leading-tight">{projectAssets.length - inspectedIds.size}</h3></div>
                            </Card>
                        </div>

                        <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
                            <div className="relative flex-1 w-full px-1 flex items-center">
                                <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                                <Input
                                    ref={searchInputRef}
                                    placeholder={t('Search tag ID, name, or serial...')}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyDown={handleSearchKeyDown}
                                    className="pl-11 h-10 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-xs w-full"
                                />
                            </div>

                            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto px-1">
                                <MultiSelectFilter title={t('Group')} options={filterOptions.groups} selectedValues={selectedGroups} onChange={setSelectedGroups} />
                                <MultiSelectFilter title={t('Dept')} options={filterOptions.departments} selectedValues={selectedDepartments} onChange={setSelectedDepartments} />
                                <MultiSelectFilter title={t('Site')} options={filterOptions.locations} selectedValues={selectedLocations} onChange={setSelectedLocations} />
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleExport}
                                    className="h-10 w-full lg:w-auto border-none bg-white shadow-sm rounded-xl font-bold text-[10px] uppercase tracking-widest text-slate-600 hover:bg-slate-50 hover:text-primary transition-all shadow-sm flex-1 lg:flex-none"
                                >
                                    <Download className="mr-2 h-4 w-4 opacity-60" />
                                    {t('Export')}
                                </Button>
                            </div>
                        </div>

                        {scannedFilterTags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 bg-white/50 border border-white/80 rounded-2xl shadow-sm backdrop-blur-sm animate-in fade-in slide-in-from-top-1">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mr-1">{t('Scanned:')}</span>
                                {scannedFilterTags.map(tag => (
                                    <Badge key={tag} variant="secondary" className="gap-1.5 rounded-xl px-2.5 py-1 text-[10px] font-mono bg-white shadow-sm border border-slate-100 text-slate-700 font-bold">
                                        {tag}
                                        <button type="button" onClick={() => updateFilterTags(prev => prev.filter(t => t !== tag))} className="text-slate-400 hover:text-destructive transition-colors">
                                            <X className="h-3 w-3" />
                                        </button>
                                    </Badge>
                                ))}
                                <Button variant="ghost" size="sm" onClick={() => updateFilterTags([])} className="h-6 px-2 text-[9px] font-bold text-destructive hover:bg-destructive/5 rounded-lg ml-auto">
                                    {t('Clear All')}
                                </Button>
                            </div>
                        )}

                        <Tabs defaultValue="list" value={activeTab} onValueChange={setActiveTab} className="w-full">
                            <TabsList className="bg-slate-200/50 p-1.5 w-full grid grid-cols-2 gap-1 rounded-2xl mb-2 h-auto sm:h-12">
                                <TabsTrigger value="list" className="gap-2 px-6 rounded-xl text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all h-full"><ClipboardList className="h-3.5 w-3.5" /> {t('Asset Register')}</TabsTrigger>
                                <TabsTrigger value="scanner" className="gap-2 px-6 rounded-xl text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all h-full"><ScanLine className="h-3.5 w-3.5" /> {t('Multiple Scan')}</TabsTrigger>
                            </TabsList>

                            <TabsContent value="list" className="space-y-3">
                                <Card className="rounded-[1.5rem] sm:rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-slate-50/50 h-12">
                                                <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                    <TableHead className="px-4 sm:px-8 text-[10px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Inspection Status')}</TableHead>
                                                    <TableHead className="text-[10px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Identity')}</TableHead>
                                                    <TableHead className="text-[10px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Placement Context')}</TableHead>
                                                    <TableHead className="text-right pr-4 sm:pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Execution')}</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {paginatedAssets.length > 0 ? paginatedAssets.map(asset => {
                                                    const isDone = inspectedIds.has(asset.id);
                                                    return (
                                                        <TableRow key={asset.id} className={cn("group h-20 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors", isDone && "bg-success/[0.02]")}>
                                                            <TableCell className="px-4 sm:px-8">
                                                                <div className="flex justify-center">
                                                                    <Badge variant={isDone ? "success" : "outline"} className="text-[9px] uppercase font-bold tracking-widest px-3 py-1 rounded-md border-none shadow-sm">
                                                                        {isDone ? <Check className="h-3 w-3 mr-1.5" /> : null}{isDone ? t('Inspected') : t('Pending')}
                                                                    </Badge>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="flex flex-col gap-0.5 items-center">
                                                                    <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors text-center">{asset.asset_name || asset.item_name}</span>
                                                                    <div className="flex items-center gap-2 justify-center">
                                                                        <span className="text-[10px] font-mono font-bold text-slate-400">TAG: {asset.item_code}</span>
                                                                        <span className="hidden sm:inline text-slate-200">|</span>
                                                                        <span className="hidden sm:inline text-[9px] text-slate-400 uppercase font-bold tracking-tight">{asset.groups?.name || 'Asset'}</span>
                                                                    </div>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="space-y-1 text-center">
                                                                    <div className="flex items-center gap-2.5 text-xs font-bold text-slate-600 justify-center">
                                                                        <MapPin className="h-3.5 w-3.5 text-primary/40" /> {asset.locations?.name || t('Unassigned Site')}
                                                                    </div>
                                                                    <div className="hidden sm:flex items-center gap-2 text-[10px] text-slate-400 font-medium justify-center">
                                                                        <Building className="h-3.5 w-3.5 opacity-50" /> {asset.departments?.name || t('N/A')}
                                                                        <span className="mx-1">•</span>
                                                                        <Layers className="h-3.5 w-3.5 opacity-50" /> {asset.floors?.name || t('N/A')}
                                                                    </div>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="text-right pr-4 sm:pr-10">
                                                                <div className="flex items-center justify-center gap-2">
                                                                    <Button asChild variant={isDone ? "outline" : "default"} size="sm" className="rounded-xl h-9 px-4 sm:px-5 font-bold text-[10px] uppercase tracking-widest shadow-lg">
                                                                        <Link href={`/inspections/asset/${asset.id}?batchId=${batchId}&projectId=${projectId}&fromProjectId=${projectId}`}>
                                                                            <span className="hidden sm:inline">{isDone ? t('Review') : t('Inspect')} </span><ArrowRight className="ml-0 sm:ml-2 h-3 w-3" />
                                                                        </Link>
                                                                    </Button>
                                                                    {isDone && (
                                                                        <Button variant="ghost" size="icon" onClick={() => handleResetInspection(asset.id)} className="h-9 w-9 text-destructive hover:bg-destructive/5"><RotateCcw className="h-3.5 w-3.5" /></Button>
                                                                    )}
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    )
                                                }) : (
                                                    <TableRow><TableCell colSpan={4} className="h-64 text-center text-muted-foreground italic">{t('No assets found in scope.')}</TableCell></TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </Card>
                                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
                                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                                        {t('Showing')} {filteredAssets.length === 0 ? 0 : (page - 1) * rowsPerPage + 1} {t('to')} {Math.min(page * rowsPerPage, filteredAssets.length)} {t('of')} <span className="text-slate-900">{filteredAssets.length}</span> {t('Records')}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                                            <SelectTrigger className="h-10 w-[110px] bg-white border-none shadow-sm rounded-xl font-bold text-[10px] uppercase tracking-widest text-slate-600">
                                                <SelectValue placeholder="Rows" />
                                            </SelectTrigger>
                                            <SelectContent className="border-none shadow-2xl rounded-xl">
                                                {[10, 25, 50, 100].map(v => <SelectItem key={v} value={String(v)} className="text-xs">{v} / page</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                        <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-4 sm:px-5 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest" suppressHydrationWarning>{t('Previous')}</Button>
                                        <div className="h-10 px-3 sm:px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-[10px] uppercase tracking-widest shadow-inner">{t('Page')} {page} {t('of')} {totalPages || 1}</div>
                                        <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages || totalPages === 0} className="h-10 px-4 sm:px-5 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest" suppressHydrationWarning>{t('Next')}</Button>
                                    </div>
                                </div>
                                {isSearchingOthers && (
                                    <div className="flex items-center justify-center py-6 text-slate-400 gap-2">
                                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                        <span className="text-[10px] font-bold uppercase tracking-widest">{t('Searching other projects...')}</span>
                                    </div>
                                )}
                                {otherScopeAssets.length > 0 && (
                                    <div className="mt-8 space-y-3">
                                        <div className="flex items-center gap-2 px-2">
                                            <span className="size-2 rounded-full bg-amber-500 animate-pulse" />
                                            <h4 className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">
                                                {t('Found in Other Projects')}
                                            </h4>
                                        </div>
                                        <Card className="rounded-[1.5rem] sm:rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden border border-amber-100/50">
                                            <div className="overflow-x-auto">
                                                <Table>
                                                    <TableHeader className="bg-slate-50/50 h-10">
                                                        <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                            <TableHead className="px-4 sm:px-8 text-[9px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Status')}</TableHead>
                                                            <TableHead className="text-[9px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Identity')}</TableHead>
                                                            <TableHead className="text-[9px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Project Scope')}</TableHead>
                                                            <TableHead className="text-[9px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Site')}</TableHead>
                                                            <TableHead className="text-right pr-4 sm:pr-10 text-[9px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Action')}</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {otherScopeAssets.map(asset => {
                                                            const isDone = inspectedIds.has(asset.id);
                                                            return (
                                                                <TableRow key={asset.id} className="group h-20 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                                                                    <TableCell className="px-4 sm:px-8">
                                                                        <div className="flex justify-center">
                                                                            <Badge variant={isDone ? "success" : "outline"} className="text-[9px] uppercase font-bold tracking-widest px-3 py-1 rounded-md border-none shadow-sm">
                                                                                {isDone ? t('Inspected') : t('Pending')}
                                                                            </Badge>
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <div className="flex flex-col gap-0.5 items-center">
                                                                            <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors text-center">{asset.asset_name || asset.item_name}</span>
                                                                            <div className="flex items-center justify-center">
                                                                                <span className="text-[10px] font-mono font-bold text-slate-400">TAG: {asset.item_code}</span>
                                                                            </div>
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell className="text-center font-bold text-[10px] text-amber-600 uppercase tracking-widest">
                                                                        {asset.projects?.name || t('Other')}
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <div className="flex items-center gap-2 text-xs font-bold text-slate-600 justify-center">
                                                                            <MapPin className="h-3.5 w-3.5 text-primary/40" /> {asset.locations?.name || t('Unassigned')}
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell className="text-right pr-4 sm:pr-10">
                                                                        <div className="flex items-center justify-center gap-2">
                                                                            <Button asChild variant="outline" size="sm" className="rounded-xl h-9 px-4 sm:px-5 font-bold text-[10px] uppercase tracking-widest shadow-lg border-amber-200 bg-amber-50/20 text-amber-700 hover:bg-amber-50">
                                                                                <Link href={`/inspections/asset/${asset.id}?batchId=${batchId}&projectId=${asset.project_id}&fromProjectId=${projectId}`}>
                                                                                    {t('Inspect')} <ArrowRight className="ml-2 h-3 w-3" />
                                                                                </Link>
                                                                            </Button>
                                                                            {isDone && (
                                                                                <Button variant="ghost" size="icon" onClick={() => handleResetInspection(asset.id)} className="h-9 w-9 text-destructive hover:bg-destructive/5"><RotateCcw className="h-3.5 w-3.5" /></Button>
                                                                            )}
                                                                        </div>
                                                                    </TableCell>
                                                                </TableRow>
                                                            );
                                                        })}
                                                    </TableBody>
                                                </Table>
                                            </div>
                                        </Card>
                                    </div>
                                )}
                            </TabsContent>

                            <TabsContent value="scanner">
                                <Card className="max-w-3xl mx-auto rounded-[1.5rem] sm:rounded-[2.5rem] border-none shadow-2xl bg-white overflow-hidden p-4 sm:p-8 space-y-6 sm:space-y-8 relative">
                                    <div className="text-center space-y-2">
                                        <div className="size-16 rounded-[2rem] bg-primary/10 flex items-center justify-center mx-auto mb-4 text-primary animate-pulse"><ScanLine className="h-8 w-8" /></div>
                                        <CardTitle className="text-2xl font-serif font-bold text-slate-900">{t('High-Precision Scanner')}</CardTitle>
                                        <CardDescription className="max-w-xs mx-auto text-xs sm:text-sm">{t('Position an asset barcode or serial within the frame.')}</CardDescription>
                                    </div>
                                    <div className="relative aspect-video rounded-[1.5rem] sm:rounded-[2.5rem] overflow-hidden bg-slate-900 border-4 sm:border-8 border-slate-50 shadow-2xl">
                                        <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                                        <div className="absolute inset-0 pointer-events-none p-6 sm:p-12 border-4 border-primary/20 rounded-[1.5rem] sm:rounded-[2rem]">
                                            <div className="w-full h-full relative border-2 border-white/10 rounded-2xl overflow-hidden">
                                                <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-primary/40 animate-bounce shadow-[0_0_20px_rgba(var(--primary),0.5)]" />
                                            </div>
                                        </div>
                                        
                                        <div className="absolute bottom-6 left-6 z-30">
                                            <Button 
                                                onClick={handleDoneScanning} 
                                                disabled={scannedCodes.size === 0}
                                                size="lg" 
                                                className="rounded-2xl px-8 shadow-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest active:scale-95 transition-all h-14"
                                            >
                                                {t('Done')}
                                            </Button>
                                        </div>
                                        
                                        <div className="absolute bottom-6 right-6 z-30">
                                            <div 
                                                className="size-14 rounded-full bg-primary text-white flex items-center justify-center text-xl font-bold shadow-2xl border-4 border-white animate-in zoom-in duration-300"
                                                key={scannedCodes.size}
                                            >
                                                {scannedCodes.size}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex justify-center pt-2 sm:pt-4">
                                        <Button variant="outline" size="lg" onClick={startScanner} className="rounded-2xl h-12 sm:h-14 px-6 sm:px-10 border-slate-200 font-bold text-xs uppercase tracking-widest shadow-lg"><RotateCcw className="mr-3 h-4 w-4" /> {t('Re-Initialize Lens')}</Button>
                                    </div>
                                </Card>
                            </TabsContent>
                        </Tabs>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

export default function InspectionsPage() {
    return (
        <Suspense fallback={<AppLayout session={null}><div className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/20" /></div></AppLayout>}>
            <InspectionsContent />
        </Suspense>
    )
}
