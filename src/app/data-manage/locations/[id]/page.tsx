'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { Location, SparePart, PartType, Department, License, Employee, Accessory, Component, Category, Supplier, Status } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2, Search, Columns, Download, PlusCircle, User, MapPin, MoreHorizontal, RefreshCw, Tag, Keyboard, Droplet, Barcode, Filter } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { CheckinForm } from '@/components/CheckinForm';
import { CheckoutForm } from '@/components/CheckoutForm';
import { EditPartForm } from '@/components/EditPartForm';
import { EmployeeForm } from '@/components/EmployeeForm';
import { LicenseForm } from '@/components/LicenseForm';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { CreateAccessoryForm } from '@/components/CreateAccessoryForm';
import { EditAccessoryForm } from '@/components/EditAccessoryForm';
import { CreateComponentForm } from '@/components/CreateComponentForm';
import { EditComponentForm } from '@/components/EditComponentForm';

const formatCurrency = (amount: number | null | undefined, currency?: string | null) => {
    if (amount == null) amount = 0;
    if (currency === 'LAK') {
        return `${amount.toLocaleString('en-US')} ₭`;
    }
    if (currency === 'THB') {
        return `${amount.toLocaleString('en-US')} ฿`;
    }
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

type LocationDetails = Location & {
  assets_count: number;
  accessories_count: number;
  consumables_count: number;
  components_count: number;
  licenses_count: number;
  employees_count: number;
  checked_out_assets_count: number;
  checked_out_accessories_count: number;
  checked_out_consumables_count: number;
};

type CheckedOutAsset = SparePart;

type EmployeeWithCounts = Employee & {
    assets_count: number;
    accessories_count: number;
    consumables_count: number;
    licenses_count: number;
    departments: Department | null;
    locations: Location | null;
    manager: { name: string } | null;
}

type AccessorySummary = Accessory & {
  total_count: number;
  available_count: number;
};

type ComponentSummary = Component & {
  total_count: number;
  available_count: number;
};


function LocationDetailSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="flex justify-between">
        <div className="flex items-center gap-4">
          <Skeleton className="h-16 w-16" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

export default function LocationDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [location, setLocation] = useState<LocationDetails | null>(null);
  
  // State for Checked Out Assets tab
  const [checkedOutAssets, setCheckedOutAssets] = useState<CheckedOutAsset[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  // State for All Assets tab
  const [allLocationAssets, setAllLocationAssets] = useState<SparePart[]>([]);
  const [allAssetsSearchQuery, setAllAssetsSearchQuery] = useState('');
  const [allAssetsPage, setAllAssetsPage] = useState(1);
  const [allAssetsRowsPerPage, setAllAssetsRowsPerPage] = useState(20);
  
  // State for Accessories tab
  const [accessories, setAccessories] = useState<AccessorySummary[]>([]);
  const [accessoriesSearchQuery, setAccessoriesSearchQuery] = useState('');
  const [accessoriesPage, setAccessoriesPage] = useState(1);
  const [accessoriesRowsPerPage, setAccessoriesRowsPerPage] = useState(20);
  const [isAccessoryFormOpen, setIsAccessoryFormOpen] = useState(false);
  const [selectedAccessory, setSelectedAccessory] = useState<AccessorySummary | null>(null);
  const [isAccessoryDeleteDialogOpen, setIsAccessoryDeleteDialogOpen] = useState(false);

  // State for Components tab
  const [components, setComponents] = useState<ComponentSummary[]>([]);
  const [componentsSearchQuery, setComponentsSearchQuery] = useState('');
  const [componentsPage, setComponentsPage] = useState(1);
  const [componentsRowsPerPage, setComponentsRowsPerPage] = useState(20);
  const [isComponentFormOpen, setIsComponentFormOpen] = useState(false);
  const [selectedComponent, setSelectedComponent] = useState<ComponentSummary | null>(null);
  const [isComponentDeleteDialogOpen, setIsComponentDeleteDialogOpen] = useState(false);


  // State for Licenses tab
  const [licenses, setLicenses] = useState<License[]>([]);
  const [licensesSearchQuery, setLicensesSearchQuery] = useState('');
  const [licensesPage, setLicensesPage] = useState(1);
  const [licensesRowsPerPage, setLicensesRowsPerPage] = useState(20);
  const [isLicenseFormOpen, setIsLicenseFormOpen] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<License | null>(null);
  const [isLicenseDeleteDialogOpen, setIsLicenseDeleteDialogOpen] = useState(false);


  // State for Employees tab
  const [employees, setEmployees] = useState<EmployeeWithCounts[]>([]);
  const [employeesSearchQuery, setEmployeesSearchQuery] = useState('');
  const [employeesPage, setEmployeesPage] = useState(1);
  const [employeesRowsPerPage, setEmployeesRowsPerPage] = useState(20);


  // Dialog and selected item states (shared)
  const [isCheckinOpen, setCheckinOpen] = useState(false);
  const [isCheckoutOpen, setCheckoutOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedAssetForAction, setSelectedAssetForAction] = useState<SparePart | null>(null);

  const [isEmployeeFormOpen, setEmployeeFormOpen] = useState(false);
  const [isEmployeeDeleteDialogOpen, setEmployeeDeleteDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeWithCounts | null>(null);


  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const locationId = params.id as string;

  const fetchLocationData = async () => {
    if (!session || !locationId) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('locations')
        .select('*')
        .eq('id', locationId)
        .single();

      if (error) throw error;
      
      const locationName = data.name;

      const [
          { data: allAssetsData, error: allAssetsError },
          { data: accessoriesData, error: accessoriesError },
          { data: componentsData, error: componentsError },
          { count: consumablesCount, error: consumablesError },
          { data: licensesData, error: licensesError },
          { data: employeesData, error: employeesError },
          { data: checkedOutAssetsData },
          { count: checkedOutAccessoriesCount },
          { count: checkedOutConsumablesCount, error: checkedOutConsumablesError },
      ] = await Promise.all([
          supabase.from('asset_parts').select('*, groups(*, categories(*)), types(*), departments(*), locations(*)').eq('location_id', locationId),
          supabase.from('accessories').select('*, groups(*, categories(*)), departments(name)').eq('location_id', locationId),
          supabase.from('components').select('*, groups(*, categories(*)), departments(name)').eq('location_id', locationId),
          supabase.from('consumables').select('id', { count: 'exact', head: true }).eq('location_id', locationId),
          supabase.from('licenses').select('*, categories(*), departments(*), assignments:license_assignments(*)').eq('location_id', locationId),
          supabase.from('employees').select('*, departments(name), locations(name), manager:manager_id(name)').eq('location_id', locationId),
          supabase.from('asset_parts').select('*, groups(*, categories(*)), types(*), departments(*), locations(*)').eq('owner', locationName),
          supabase.from('accessories').select('id', { count: 'exact', head: true }).eq('owner', locationName),
          supabase.from('consumables').select('id', { count: 'exact', head: true }).eq('owner', locationName),
      ]);
      
      if (allAssetsError) throw allAssetsError;
      if (employeesError) throw employeesError;
      if (accessoriesError) throw accessoriesError;
      if (componentsError) throw componentsError;
      
      setCheckedOutAssets(checkedOutAssetsData || []);
      setAllLocationAssets(allAssetsData || []);
      
      // Aggregate accessories
      const aggregatedAccessories = new Map<string, { representative: SparePart, total_count: number, available_count: number }>();
      for (const item of (accessoriesData as SparePart[] || [])) {
          if (!item.item_code) continue;
          if (aggregatedAccessories.has(item.item_code)) {
              const entry = aggregatedAccessories.get(item.item_code)!;
              entry.total_count += 1;
              if (!item.owner) entry.available_count += 1;
          } else {
              aggregatedAccessories.set(item.item_code, {
                  representative: item,
                  total_count: 1,
                  available_count: item.owner ? 0 : 1,
              });
          }
      }
      setAccessories(Array.from(aggregatedAccessories.values()).map(summary => ({
          ...summary.representative,
          total_count: summary.total_count,
          available_count: summary.available_count,
      })) as any);

      // Aggregate components
      const aggregatedComponents = new Map<string, { representative: SparePart, total_count: number, available_count: number }>();
      for (const item of (componentsData as SparePart[] || [])) {
          if (!item.item_code) continue;
          if (aggregatedComponents.has(item.item_code)) {
              const entry = aggregatedComponents.get(item.item_code)!;
              entry.total_count += 1;
              if (!item.owner) entry.available_count += 1;
          } else {
              aggregatedComponents.set(item.item_code, {
                  representative: item,
                  total_count: 1,
                  available_count: item.owner ? 0 : 1,
              });
          }
      }
      setComponents(Array.from(aggregatedComponents.values()).map(summary => ({
          ...summary.representative,
          total_count: summary.total_count,
          available_count: summary.available_count,
      })) as any);


      setLicenses(licensesData as any || []);

      if (employeesData) {
        const employeeNames = employeesData.map(e => e.name);

        const [
            { data: assetsCountData },
            { data: accessoriesCountData },
            { data: licenseAssignmentsData },
        ] = await Promise.all([
            supabase.from('asset_parts').select('owner').in('owner', employeeNames),
            supabase.from('accessories').select('owner').in('owner', employeeNames),
            supabase.from('license_assignments').select('employee_name').in('employee_name', employeeNames),
        ]);

        const assetCounts = (assetsCountData || []).reduce((acc, { owner }) => {
            if(owner) acc[owner] = (acc[owner] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        const accessoryCounts = (accessoriesCountData || []).reduce((acc, { owner }) => {
            if(owner) acc[owner] = (acc[owner] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        const licenseCounts = (licenseAssignmentsData || []).reduce((acc, { employee_name }) => {
            if(employee_name) acc[employee_name] = (acc[employee_name] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        const employeesWithCounts = employeesData.map(employee => ({
          ...employee,
          assets_count: assetCounts[employee.name] || 0,
          accessories_count: accessoryCounts[employee.name] || 0,
          consumables_count: 0,
          licenses_count: licenseCounts[employee.name] || 0,
        }));
        setEmployees(employeesWithCounts as any);
      }

      
      setLocation({
        ...(data as Location),
        assets_count: allAssetsData?.length || 0,
        accessories_count: accessoriesData?.length || 0,
        components_count: componentsData?.length || 0,
        consumables_count: consumablesError?.code === '42P01' ? 0 : consumablesCount || 0,
        licenses_count: licensesData?.length || 0,
        employees_count: employeesData?.length || 0,
        checked_out_assets_count: checkedOutAssetsData?.length || 0,
        checked_out_accessories_count: checkedOutAccessoriesCount || 0,
        checked_out_consumables_count: checkedOutConsumablesError?.code === '42P01' ? 0 : checkedOutConsumablesCount || 0,
      });

    } catch (error) {
      toast({ title: 'Error fetching location data', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
      }
    };
    getSession();
  }, [router]);

  useEffect(() => {
    if (session && locationId) {
      fetchLocationData();
    }
  }, [session, locationId, toast]);

  const handleActionComplete = () => {
    fetchLocationData();
    setIsCheckinOpen(false);
    setIsCheckoutOpen(false);
    setEditDialogOpen(false);
    setSelectedAssetForAction(null);
  };
  
  const openCheckinDialog = (asset: SparePart) => {
    setSelectedAssetForAction(asset);
    setIsCheckinOpen(true);
  };
  
  const openCheckoutDialog = (asset: SparePart) => {
    setSelectedAssetForAction(asset);
    setIsCheckoutOpen(true);
  };

  const openEditDialog = (part: SparePart) => {
    setSelectedAssetForAction(part);
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (part: SparePart) => {
    setSelectedAssetForAction(part);
    setDeleteDialogOpen(true);
  };

  const handleEmployeeFormSubmitted = () => {
    fetchLocationData();
    setEmployeeFormOpen(false);
    setSelectedEmployee(null);
  };

  const openEmployeeEditDialog = (employee: EmployeeWithCounts) => {
    setSelectedEmployee(employee);
    setEmployeeFormOpen(true);
  };

  const openEmployeeDeleteDialog = (employee: EmployeeWithCounts) => {
    setSelectedEmployee(employee);
    setEmployeeDeleteDialogOpen(true);
  };

  const handleEmployeeDeleteConfirm = async () => {
    if (!selectedEmployee) return;
    try {
        const { error } = await supabase.from('employees').delete().eq('id', selectedEmployee.id);
        if (error) throw error;
        toast({ title: 'Success!', description: `Employee "${selectedEmployee.name}" has been deleted.` });
        fetchLocationData();
    } catch (error) {
        toast({ title: 'Error deleting employee', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setEmployeeDeleteDialogOpen(false);
        setSelectedEmployee(null);
    }
  };


  const handleDeleteConfirm = async () => {
    if (!selectedAssetForAction) return;

    try {
      const { error } = await supabase
        .from('asset_parts')
        .delete()
        .eq('id', selectedAssetForAction.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Part "${selectedAssetForAction.item_name}" has been deleted.`,
      });
      handleActionComplete();
    } catch (error) {
      toast({
        title: 'Error deleting part',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
    }
  };
  
  const handleLicenseFormSubmitted = () => {
    fetchLocationData();
    setIsLicenseFormOpen(false);
    setSelectedLicense(null);
  }
  
  const openLicenseFormDialog = (license: License | null) => {
    setSelectedLicense(license);
    setIsLicenseFormOpen(true);
  }

  const openLicenseDeleteDialog = (license: License) => {
    setSelectedLicense(license);
    setIsLicenseDeleteDialogOpen(true);
  }

  const handleLicenseDeleteConfirm = async () => {
    if (!selectedLicense) return;
    try {
      await supabase.from('license_assignments').delete().eq('license_id', selectedLicense.id);
      await supabase.from('licenses').delete().eq('id', selectedLicense.id);
      toast({ title: 'Success!', description: 'License deleted successfully.' });
      fetchLocationData();
    } catch (error) {
      toast({ title: 'Error deleting license', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setIsLicenseDeleteDialogOpen(false);
        setSelectedLicense(null);
    }
  };

  const handleAccessoryFormSubmitted = () => {
    fetchLocationData();
    setIsAccessoryFormOpen(false);
    setSelectedAccessory(null);
  };
  
  const openAccessoryFormDialog = (accessory: AccessorySummary | null) => {
    setSelectedAccessory(accessory);
    setIsAccessoryFormOpen(true);
  };

  const openAccessoryDeleteDialog = (accessory: AccessorySummary) => {
    setSelectedAccessory(accessory);
    setIsAccessoryDeleteDialogOpen(true);
  };
  
  const handleAccessoryDeleteConfirm = async () => {
    if (!selectedAccessory || !selectedAccessory.item_code) return;

    try {
      const { error } = await supabase
        .from('accessories')
        .delete()
        .eq('item_code', selectedAccessory.item_code);

      if (error) throw error;

      toast({ title: 'Success!', description: `Accessory "${selectedAccessory.item_name}" and all its items have been deleted.` });
      fetchLocationData();
    } catch (error) {
      toast({ title: 'Error deleting accessory', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsAccessoryDeleteDialogOpen(false);
      setSelectedAccessory(null);
    }
  };
  
  const handleComponentFormSubmitted = () => {
    fetchLocationData();
    setIsComponentFormOpen(false);
    setSelectedComponent(null);
  };
  
  const openComponentFormDialog = (component: ComponentSummary | null) => {
    setSelectedComponent(component);
    setIsComponentFormOpen(true);
  };

  const openComponentDeleteDialog = (component: ComponentSummary) => {
    setSelectedComponent(component);
    setIsComponentDeleteDialogOpen(true);
  };
  
  const handleComponentDeleteConfirm = async () => {
    if (!selectedComponent || !selectedComponent.item_code) return;

    try {
      const { error } = await supabase
        .from('components')
        .delete()
        .eq('item_code', selectedComponent.item_code);

      if (error) throw error;

      toast({ title: 'Success!', description: `Component "${selectedComponent.item_name}" and all its items have been deleted.` });
      fetchLocationData();
    } catch (error) {
      toast({ title: 'Error deleting component', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsComponentDeleteDialogOpen(false);
      setSelectedComponent(null);
    }
  };


  // Memoization for Checked Out Assets
  const filteredCheckedOutAssets = useMemo(() => {
    return checkedOutAssets.filter(asset => 
        asset.item_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        asset.item_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        asset.asset_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        asset.serial_number?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [checkedOutAssets, searchQuery]);
  
  const paginatedCheckedOutAssets = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredCheckedOutAssets.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredCheckedOutAssets, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredCheckedOutAssets.length / rowsPerPage);

  // Memoization for All Assets
  const filteredAllAssets = useMemo(() => {
    return allLocationAssets.filter(asset => 
        asset.item_name?.toLowerCase().includes(allAssetsSearchQuery.toLowerCase()) ||
        asset.item_code?.toLowerCase().includes(allAssetsSearchQuery.toLowerCase()) ||
        asset.asset_name?.toLowerCase().includes(allAssetsSearchQuery.toLowerCase()) ||
        asset.serial_number?.toLowerCase().includes(allAssetsSearchQuery.toLowerCase())
    );
  }, [allLocationAssets, allAssetsSearchQuery]);

  const paginatedAllAssets = useMemo(() => {
    const startIndex = (allAssetsPage - 1) * allAssetsRowsPerPage;
    return filteredAllAssets.slice(startIndex, startIndex + allAssetsRowsPerPage);
  }, [filteredAllAssets, allAssetsPage, allAssetsRowsPerPage]);

  const totalAllAssetsPages = Math.ceil(filteredAllAssets.length / allAssetsRowsPerPage);
  
  // Memoization for Accessories
  const filteredAccessories = useMemo(() => {
    return accessories.filter(acc => acc.item_name?.toLowerCase().includes(accessoriesSearchQuery.toLowerCase()));
  }, [accessories, accessoriesSearchQuery]);
  const paginatedAccessories = useMemo(() => {
    const startIndex = (accessoriesPage - 1) * accessoriesRowsPerPage;
    return filteredAccessories.slice(startIndex, startIndex + accessoriesRowsPerPage);
  }, [filteredAccessories, accessoriesPage, accessoriesRowsPerPage]);
  const totalAccessoriesPages = Math.ceil(filteredAccessories.length / accessoriesRowsPerPage);
  
  // Memoization for Components
  const filteredComponents = useMemo(() => {
    return components.filter(comp => comp.item_name?.toLowerCase().includes(componentsSearchQuery.toLowerCase()));
  }, [components, componentsSearchQuery]);
  const paginatedComponents = useMemo(() => {
    const startIndex = (componentsPage - 1) * componentsRowsPerPage;
    return filteredComponents.slice(startIndex, startIndex + componentsRowsPerPage);
  }, [filteredComponents, componentsPage, componentsRowsPerPage]);
  const totalComponentsPages = Math.ceil(filteredComponents.length / componentsRowsPerPage);

  // Memoization for Licenses
  const filteredLicenses = useMemo(() => {
    return licenses.filter(lic => lic.name?.toLowerCase().includes(licensesSearchQuery.toLowerCase()));
  }, [licenses, licensesSearchQuery]);
  const paginatedLicenses = useMemo(() => {
    const startIndex = (licensesPage - 1) * licensesRowsPerPage;
    return filteredLicenses.slice(startIndex, startIndex + licensesRowsPerPage);
  }, [filteredLicenses, licensesPage, licensesRowsPerPage]);
  const totalLicensesPages = Math.ceil(filteredLicenses.length / licensesRowsPerPage);

  // Memoization for Employees
  const filteredEmployees = useMemo(() => {
    return employees.filter(emp => emp.name?.toLowerCase().includes(employeesSearchQuery.toLowerCase()));
  }, [employees, employeesSearchQuery]);
  const paginatedEmployees = useMemo(() => {
    const startIndex = (employeesPage - 1) * employeesRowsPerPage;
    return filteredEmployees.slice(startIndex, startIndex + employeesRowsPerPage);
  }, [filteredEmployees, employeesPage, employeesRowsPerPage]);
  const totalEmployeesPages = Math.ceil(filteredEmployees.length / employeesRowsPerPage);


  if (loading || !session) {
    return <AppLayout session={session}><LocationDetailSkeleton /></AppLayout>;
  }

  if (!location) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Location Not Found</h2>
          <Button asChild className="mt-4"><Link href="/data-manage/locations"><ArrowLeft className="mr-2 h-4 w-4" />Back to Locations</Link></Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4">
        <div className="text-sm text-muted-foreground">
          <Link href="/data-manage/locations" className="hover:underline">Locations</Link>
          <span className="mx-2">/</span>
          <span>Show Location</span>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div className="flex items-center gap-4">
            <img src={location.image_url || 'https://placehold.co/80'} alt={location.name} className="w-16 h-16 object-cover rounded-md border" />
            <h1 className="text-3xl font-bold">{location.name}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
            <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
          </div>
        </div>

        <Tabs defaultValue="about">
          <TabsList>
            <TabsTrigger value="about">About</TabsTrigger>
            <TabsTrigger value="checkedOutAssets">Checked Out Assets ({location.checked_out_assets_count})</TabsTrigger>
            <TabsTrigger value="assets">Assets ({location.assets_count})</TabsTrigger>
            <TabsTrigger value="accessories">Accessories ({location.accessories_count})</TabsTrigger>
            <TabsTrigger value="consumables">Consumables ({location.consumables_count})</TabsTrigger>
            <TabsTrigger value="components">Components ({location.components_count})</TabsTrigger>
            <TabsTrigger value="licenses">Licenses ({location.licenses_count})</TabsTrigger>
            <TabsTrigger value="employees">Employees ({location.employees_count})</TabsTrigger>
          </TabsList>
          <TabsContent value="about" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row justify-between items-center">
                <CardTitle>About Location</CardTitle>
                <Button variant="link" size="sm" className="text-primary">Edit</Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 text-sm">
                  <h4 className="font-semibold text-base">Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    <div><p className="text-muted-foreground">Address Line 1</p><p>{location.address || '-'}</p></div>
                    <div><p className="text-muted-foreground">Address Line 2</p><p>-</p></div>
                    <div><p className="text-muted-foreground">City</p><p>{location.city || '-'}</p></div>
                    <div><p className="text-muted-foreground">Zip</p><p>{location.zip || '-'}</p></div>
                    <div><p className="text-muted-foreground">State</p><p>{location.state || '-'}</p></div>
                    <div><p className="text-muted-foreground">Country</p><p>{location.country || '-'}</p></div>
                    <div><p className="text-muted-foreground">Email Address</p><p>{location.email || '-'}</p></div>
                    <div><p className="text-muted-foreground">Phone Number</p><p>{location.phone || '-'}</p></div>
                    <div><p className="text-muted-foreground">Currency</p><p>USD</p></div>
                    <div><p className="text-muted-foreground">Guest WiFi Available</p><p>{location.guest_wifi_available ? 'Yes' : 'No'}</p></div>
                    <div><p className="text-muted-foreground">Created</p><p>{format(new Date(location.created_at), 'PPP')}</p></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="checkedOutAssets" className="mt-4">
             <Card>
                <CardHeader>
                    <div className="flex flex-wrap justify-between items-center gap-4">
                        <CardTitle>Assets Checked Out To This Location ({filteredCheckedOutAssets.length})</CardTitle>
                        <div className="flex items-center gap-2">
                           <div className="relative">
                               <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                               <Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 w-64" />
                           </div>
                           <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Image</TableHead>
                                <TableHead>Item Code</TableHead>
                                <TableHead>Item Name</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Checkout/in</TableHead>
                                <TableHead>Asset Name</TableHead>
                                <TableHead>Serial</TableHead>
                                <TableHead>Warranty</TableHead>
                                <TableHead>End of Life Date</TableHead>
                                <TableHead>Order Number</TableHead>
                                <TableHead>Purchase Date</TableHead>
                                <TableHead>Purchase Cost</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Category</TableHead>
                                <TableHead>Group</TableHead>
                                <TableHead>Manufacturer</TableHead>
                                <TableHead>Supplier</TableHead>
                                <TableHead>Depreciation</TableHead>
                                <TableHead>Location</TableHead>
                                <TableHead>Department</TableHead>
                                <TableHead>Notes</TableHead>
                                <TableHead>CPU</TableHead>
                                <TableHead>GPU</TableHead>
                                <TableHead>OS</TableHead>
                                <TableHead>RAM</TableHead>
                                <TableHead>Screen Size</TableHead>
                                <TableHead>Storage</TableHead>
                                <TableHead>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {paginatedCheckedOutAssets.length > 0 ? paginatedCheckedOutAssets.map(asset => (
                                <TableRow key={asset.id}>
                                    <TableCell><img src={asset.image_url || 'https://placehold.co/60'} alt={asset.item_name || 'Asset'} className="w-10 h-10 object-cover rounded-md" /></TableCell>
                                    <TableCell>{asset.item_code}</TableCell>
                                    <TableCell>{asset.item_name}</TableCell>
                                    <TableCell>
                                        <Badge variant="default" className="bg-primary/10 text-primary">
                                            <div className="flex items-center gap-2">
                                                <MapPin className="h-3 w-3"/>
                                                <span>Deployed to {asset.owner}</span>
                                            </div>
                                        </Badge>
                                    </TableCell>
                                    <TableCell><Button variant="secondary" size="sm" onClick={() => openCheckinDialog(asset)}>&lt;</Button></TableCell>
                                    <TableCell>{asset.asset_name}</TableCell>
                                    <TableCell>{asset.serial_number}</TableCell>
                                    <TableCell>{asset.warranty_expiry ? formatDistanceToNowStrict(new Date(asset.warranty_expiry), { addSuffix: true}) : 'N/A'}</TableCell>
                                    <TableCell>{asset.end_of_life_date ? formatDistanceToNowStrict(new Date(asset.end_of_life_date), { addSuffix: true}) : 'N/A'}</TableCell>
                                    <TableCell>{asset.order_number || '-'}</TableCell>
                                    <TableCell>{asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : '-'}</TableCell>
                                    <TableCell>{formatCurrency(asset.purchase_value, asset.original_currency)}</TableCell>
                                    <TableCell>{asset.types?.name || '-'}</TableCell>
                                    <TableCell>{asset.groups?.categories?.name || '-'}</TableCell>
                                    <TableCell>{asset.groups?.name || '-'}</TableCell>
                                    <TableCell>{asset.manufacturer || '-'}</TableCell>
                                    <TableCell>{asset.supplier || '-'}</TableCell>
                                    <TableCell>{asset.depreciation ? `${asset.depreciation}%` : '-'}</TableCell>
                                    <TableCell>{asset.locations?.name || '-'}</TableCell>
                                    <TableCell>{asset.departments?.name || '-'}</TableCell>
                                    <TableCell>{asset.notes || '-'}</TableCell>
                                    <TableCell>{asset.cpu || '-'}</TableCell>
                                    <TableCell>{asset.gpu || '-'}</TableCell>
                                    <TableCell>{asset.operating_system || '-'}</TableCell>
                                    <TableCell>{asset.ram || '-'}</TableCell>
                                    <TableCell>{asset.screen_size || '-'}</TableCell>
                                    <TableCell>{asset.storage_size || '-'}</TableCell>
                                    <TableCell>
                                        <DropdownMenu>
                                        <DropdownMenuTrigger asChild><Button aria-haspopup="true" size="icon" variant="ghost"><MoreHorizontal className="h-4 w-4" /><span className="sr-only">Toggle menu</span></Button></DropdownMenuTrigger>
                                        <DropdownMenuContent align="end"><DropdownMenuLabel>Actions</DropdownMenuLabel><DropdownMenuItem onClick={() => openEditDialog(asset)}>Edit</DropdownMenuItem><DropdownMenuItem onClick={() => openDeleteDialog(asset)} className="text-destructive">Delete</DropdownMenuItem></DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            )) : (
                                <TableRow><TableCell colSpan={28} className="h-24 text-center">No assets checked out to this location.</TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                    </div>
                     <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground"><span>Show</span><Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}><SelectTrigger className="w-20"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="10">10</SelectItem><SelectItem value="20">20</SelectItem><SelectItem value="50">50</SelectItem></SelectContent></Select><span>items per page</span></div>
                        <div className="flex items-center gap-2"><Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>&lt; Prev</Button><span>{page} of {totalPages || 1}</span><Button variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Next &gt;</Button></div>
                    </div>
                </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="assets" className="mt-4">
            <Card>
              <CardHeader>
                  <div className="flex flex-wrap justify-between items-center gap-4">
                      <div className="flex items-center gap-4">
                          <CardTitle>All Assets ({filteredAllAssets.length})</CardTitle>
                          <div className="flex items-center gap-2">
                              <Badge variant="outline" className="border-transparent bg-success/10 text-success hover:bg-success/20">Available: {filteredAllAssets.filter(a => !a.owner).length}</Badge>
                              <Badge variant="outline" className="border-transparent bg-primary/10 text-primary hover:bg-primary/20">Deployed: {filteredAllAssets.filter(a => !!a.owner).length}</Badge>
                          </div>
                      </div>
                      <div className="flex items-center gap-2">
                          <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search..." value={allAssetsSearchQuery} onChange={(e) => setAllAssetsSearchQuery(e.target.value)} className="pl-10 w-64" /></div>
                          <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
                          <Button variant="outline" disabled><Columns className="mr-2 h-4 w-4"/>Columns</Button>
                          <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
                          <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
                          <Button disabled><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
                      </div>
                  </div>
              </CardHeader>
              <CardContent>
                  <div className="rounded-md border">
                  <Table>
                      <TableHeader>
                          <TableRow>
                              <TableHead className="px-4"><Checkbox /></TableHead>
                              <TableHead>Image</TableHead>
                              <TableHead>ID</TableHead>
                              <TableHead>Product</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Checkout/In</TableHead>
                              <TableHead>Asset Name</TableHead>
                              <TableHead>Serial</TableHead>
                              <TableHead>Warranty</TableHead>
                              <TableHead>End of Life</TableHead>
                              <TableHead>Order Number</TableHead>
                              <TableHead>Purchase Date</TableHead>
                              <TableHead>Purchase Cost</TableHead>
                              <TableHead>Category</TableHead>
                              <TableHead>Group</TableHead>
                              <TableHead>Manufacturer</TableHead>
                              <TableHead>Supplier</TableHead>
                              <TableHead>Depreciation</TableHead>
                              <TableHead>Location</TableHead>
                              <TableHead>Department</TableHead>
                              <TableHead>Notes</TableHead>
                              <TableHead>Actions</TableHead>
                          </TableRow>
                      </TableHeader>
                      <TableBody>
                          {paginatedAllAssets.length > 0 ? paginatedAllAssets.map(asset => {
                              const warrantyDate = asset.warranty_expiry ? new Date(asset.warranty_expiry) : null;
                              const eolDate = asset.end_of_life_date ? new Date(asset.end_of_life_date) : null;
                              return (
                              <TableRow key={asset.id}>
                                  <TableCell className="px-4"><Checkbox/></TableCell>
                                  <TableCell><img src={asset.image_url || 'https://placehold.co/60'} alt={asset.item_name || 'Asset'} className="w-10 h-10 object-cover rounded-md" /></TableCell>
                                  <TableCell><Link href={`/asset/${asset.id}`} className="text-primary hover:underline">{asset.item_code}</Link></TableCell>
                                  <TableCell>{asset.item_name}</TableCell>
                                  <TableCell>
                                    {asset.owner ? (
                                      <Badge variant="default" className="bg-primary/10 text-primary">
                                        <div className="flex items-center gap-2">
                                          <User className="h-3 w-3" /><span>Deployed to {asset.owner}</span>
                                        </div>
                                      </Badge>
                                    ) : (
                                      <Badge variant="success" className="bg-success/10 text-success">Ready to Deploy</Badge>
                                    )}
                                  </TableCell>
                                  <TableCell>
                                      {asset.owner ? (
                                          <Button variant="secondary" size="sm" onClick={() => openCheckinDialog(asset)}>&lt;</Button>
                                      ) : (
                                          <Button variant="outline" size="sm" onClick={() => openCheckoutDialog(asset)}>&gt;</Button>
                                      )}
                                  </TableCell>
                                  <TableCell>{asset.asset_name || '-'}</TableCell>
                                  <TableCell>{asset.serial_number}</TableCell>
                                  <TableCell>{warrantyDate ? `${formatDistanceToNowStrict(warrantyDate, { addSuffix: true })} (${format(warrantyDate, 'MMM d, yyyy')})` : 'N/A'}</TableCell>
                                  <TableCell>{eolDate ? `${formatDistanceToNowStrict(eolDate, { addSuffix: true })} (${format(eolDate, 'MMM d, yyyy')})` : 'N/A'}</TableCell>
                                  <TableCell>{asset.order_number || 'N/A'}</TableCell>
                                  <TableCell>{asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : 'N/A'}</TableCell>
                                  <TableCell>{formatCurrency(asset.purchase_value, asset.original_currency)}</TableCell>
                                  <TableCell><Link href={`/data-manage/categories`} className="text-primary hover:underline">{asset.groups?.categories?.name || 'N/A'}</Link></TableCell>
                                  <TableCell><Link href={`/data-manage/groups`} className="text-primary hover:underline">{asset.groups?.name || 'N/A'}</Link></TableCell>
                                  <TableCell><Link href={`/data-manage/manufacturers`} className="text-primary hover:underline">{asset.manufacturer || 'N/A'}</Link></TableCell>
                                  <TableCell><Link href={`/data-manage/suppliers`} className="text-primary hover:underline">{asset.supplier || 'N/A'}</Link></TableCell>
                                  <TableCell><Link href={`/data-manage/depreciations`} className="text-primary hover:underline">{asset.depreciation ? `${asset.depreciation}%`: '-'}</Link></TableCell>
                                  <TableCell><Link href={`/data-manage/locations/${asset.location_id}`} className="text-primary hover:underline">{asset.locations?.name || 'N/A'}</Link></TableCell>
                                  <TableCell><Link href={`/data-manage/departments`} className="text-primary hover:underline">{asset.departments?.name || 'N/A'}</Link></TableCell>
                                  <TableCell>{asset.notes || '-'}</TableCell>
                                  <TableCell>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild><Button aria-haspopup="true" size="icon" variant="ghost"><MoreHorizontal className="h-4 w-4" /><span className="sr-only">Toggle menu</span></Button></DropdownMenuTrigger>
                                      <DropdownMenuContent align="end"><DropdownMenuLabel>Actions</DropdownMenuLabel><DropdownMenuItem onClick={() => openEditDialog(asset)}>Edit</DropdownMenuItem><DropdownMenuItem onClick={() => openDeleteDialog(asset)} className="text-destructive">Delete</DropdownMenuItem></DropdownMenuContent>
                                    </DropdownMenu>
                                  </TableCell>
                              </TableRow>
                              )
                          }) : (
                              <TableRow><TableCell colSpan={22} className="h-24 text-center">No assets at this location.</TableCell></TableRow>
                          )}
                      </TableBody>
                  </Table>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground"><span>Show</span><Select value={String(allAssetsRowsPerPage)} onValueChange={(value) => { setAllAssetsRowsPerPage(Number(value)); setAllAssetsPage(1); }}><SelectTrigger className="w-20"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="10">10</SelectItem><SelectItem value="20">20</SelectItem><SelectItem value="50">50</SelectItem></SelectContent></Select><span>items per page</span></div>
                      <div className="flex items-center gap-2"><Button variant="outline" onClick={() => setAllAssetsPage(p => Math.max(1, p - 1))} disabled={allAssetsPage === 1}>&lt; Prev</Button><span>{allAssetsPage} of {totalAllAssetsPages || 1}</span><Button variant="outline" onClick={() => setAllAssetsPage(p => Math.min(totalAllAssetsPages, p + 1))} disabled={allAssetsPage >= totalAllAssetsPages}>Next &gt;</Button></div>
                  </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="accessories">
            <Card>
                <CardHeader>
                    <div className="flex flex-wrap justify-between items-center gap-4">
                        <CardTitle>Accessories ({filteredAccessories.length})</CardTitle>
                        <div className="flex items-center gap-2 flex-wrap">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input placeholder="Search..." value={accessoriesSearchQuery} onChange={(e) => setAccessoriesSearchQuery(e.target.value)} className="pl-10 w-full sm:w-auto"/>
                            </div>
                            <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
                            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
                            <Dialog open={isAccessoryFormOpen} onOpenChange={setIsAccessoryFormOpen}>
                              <DialogTrigger asChild>
                                <Button onClick={() => openAccessoryFormDialog(null)}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                                <DialogHeader>
                                    <DialogTitle>Create Accessory</DialogTitle>
                                    <DialogDescription>Fill out the form below to add a new accessory.</DialogDescription>
                                </DialogHeader>
                                <CreateAccessoryForm onAccessoryCreated={handleAccessoryFormSubmitted} />
                              </DialogContent>
                            </Dialog>
                        </div>
                    </div>
                </CardHeader>
                 <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Image</TableHead>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Available</TableHead>
                                    <TableHead>Total</TableHead>
                                    <TableHead>Category</TableHead>
                                    <TableHead>Manufacturer</TableHead>
                                    <TableHead>Model No.</TableHead>
                                    <TableHead>Purchase Cost</TableHead>
                                    <TableHead>Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {paginatedAccessories.length > 0 ? (
                                    paginatedAccessories.map((acc) => (
                                    <TableRow key={acc.id}>
                                        <TableCell><img src={acc.image_url || 'https://placehold.co/60'} alt={acc.item_name || 'Accessory'} className="w-10 h-10 object-cover rounded-md" /></TableCell>
                                        <TableCell>
                                            <Link href={`/asset/accessories/${acc.item_code}`} className="font-medium text-primary hover:underline">
                                                {acc.item_name}
                                            </Link>
                                        </TableCell>
                                        <TableCell>{acc.available_count}</TableCell>
                                        <TableCell>{acc.total_count}</TableCell>
                                        <TableCell>{(acc as any).groups?.categories?.name || '-'}</TableCell>
                                        <TableCell>{acc.manufacturer || '-'}</TableCell>
                                        <TableCell>{acc.model_number || '-'}</TableCell>
                                        <TableCell>{formatCurrency(acc.purchase_value, acc.original_currency)}</TableCell>
                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                <DropdownMenuContent>
                                                    <DropdownMenuItem onClick={() => openAccessoryFormDialog(acc)}>Edit</DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => openAccessoryDeleteDialog(acc)} className="text-destructive">Delete</DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={9} className="h-24 text-center">No accessories found.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                     <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>Show</span>
                            <Select value={String(accessoriesRowsPerPage)} onValueChange={(value) => { setAccessoriesRowsPerPage(Number(value)); setAccessoriesPage(1); }}>
                            <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="10">10</SelectItem>
                                <SelectItem value="20">20</SelectItem>
                                <SelectItem value="50">50</SelectItem>
                            </SelectContent>
                            </Select>
                            <span>items per page</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" onClick={() => setAccessoriesPage(p => Math.max(1, p - 1))} disabled={accessoriesPage === 1}>&lt; Prev</Button>
                            <span>{accessoriesPage} of {totalAccessoriesPages || 1}</span>
                            <Button variant="outline" onClick={() => setAccessoriesPage(p => Math.min(totalAccessoriesPages, p + 1))} disabled={accessoriesPage >= totalAccessoriesPages}>Next &gt;</Button>
                        </div>
                    </div>
                 </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="consumables"><Card><CardHeader><CardTitle>Consumables ({location.consumables_count})</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">Consumables assigned to this location will appear here.</p></CardContent></Card></TabsContent>
          <TabsContent value="components">
            <Card>
                <CardHeader>
                    <div className="flex flex-wrap justify-between items-center gap-4">
                        <CardTitle>Components ({filteredComponents.length})</CardTitle>
                        <div className="flex items-center gap-2 flex-wrap">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input placeholder="Search..." value={componentsSearchQuery} onChange={(e) => setComponentsSearchQuery(e.target.value)} className="pl-10 w-full sm:w-auto"/>
                            </div>
                            <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
                            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
                            <Dialog open={isComponentFormOpen} onOpenChange={setIsComponentFormOpen}>
                              <DialogTrigger asChild>
                                <Button onClick={() => openComponentFormDialog(null)}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                                <DialogHeader>
                                    <DialogTitle>Create Component</DialogTitle>
                                    <DialogDescription>Fill out the form below to add a new component.</DialogDescription>
                                </DialogHeader>
                                <CreateComponentForm onComponentCreated={handleComponentFormSubmitted} />
                              </DialogContent>
                            </Dialog>
                        </div>
                    </div>
                </CardHeader>
                 <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Image</TableHead>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Available</TableHead>
                                    <TableHead>Total</TableHead>
                                    <TableHead>Category</TableHead>
                                    <TableHead>Manufacturer</TableHead>
                                    <TableHead>Model No.</TableHead>
                                    <TableHead>Purchase Cost</TableHead>
                                    <TableHead>Read/Write Speed</TableHead>
                                    <TableHead>Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {paginatedComponents.length > 0 ? (
                                    paginatedComponents.map((comp) => (
                                    <TableRow key={comp.id}>
                                        <TableCell><img src={comp.image_url || 'https://placehold.co/60'} alt={comp.item_name || 'Component'} className="w-10 h-10 object-cover rounded-md" /></TableCell>
                                        <TableCell>
                                            <Link href={`/asset/components/${comp.item_code}`} className="font-medium text-primary hover:underline">
                                                {comp.item_name}
                                            </Link>
                                        </TableCell>
                                        <TableCell>{comp.available_count}</TableCell>
                                        <TableCell>{comp.total_count}</TableCell>
                                        <TableCell>{(comp as any).groups?.categories?.name || '-'}</TableCell>
                                        <TableCell>{comp.manufacturer || '-'}</TableCell>
                                        <TableCell>{comp.model_number || '-'}</TableCell>
                                        <TableCell>{formatCurrency(comp.purchase_value, comp.original_currency)}</TableCell>
                                        <TableCell>{(comp as any).read_write_speed || '-'}</TableCell>
                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                <DropdownMenuContent>
                                                    <DropdownMenuItem onClick={() => openComponentFormDialog(comp)}>Edit</DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => openComponentDeleteDialog(comp)} className="text-destructive">Delete</DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={10} className="h-24 text-center">
                                          No components found.
                                          <Button variant="link" className="p-1 h-auto" onClick={() => openComponentFormDialog(null)}>+ New Component</Button>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                     <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>Show</span>
                            <Select value={String(componentsRowsPerPage)} onValueChange={(value) => { setComponentsRowsPerPage(Number(value)); setComponentsPage(1); }}>
                            <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="10">10</SelectItem>
                                <SelectItem value="20">20</SelectItem>
                                <SelectItem value="50">50</SelectItem>
                            </SelectContent>
                            </Select>
                            <span>items per page</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" onClick={() => setComponentsPage(p => Math.max(1, p - 1))} disabled={componentsPage === 1}>&lt; Prev</Button>
                            <span>{componentsPage} of {totalComponentsPages || 1}</span>
                            <Button variant="outline" onClick={() => setComponentsPage(p => Math.min(totalComponentsPages, p + 1))} disabled={componentsPage >= totalComponentsPages}>Next &gt;</Button>
                        </div>
                    </div>
                 </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="licenses">
            <Card>
                <CardHeader>
                    <div className="flex flex-wrap justify-between items-center gap-4">
                        <CardTitle>Licenses ({filteredLicenses.length})</CardTitle>
                        <div className="flex items-center gap-2 flex-wrap">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input placeholder="Search..." value={licensesSearchQuery} onChange={(e) => setLicensesSearchQuery(e.target.value)} className="pl-10 w-full sm:w-auto"/>
                            </div>
                            <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
                            <Button variant="outline" disabled><Columns className="mr-2 h-4 w-4"/>Columns</Button>
                            <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
                            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
                            <Button onClick={() => openLicenseFormDialog(null)}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="px-4"><Checkbox /></TableHead>
                                    <TableHead>NAME</TableHead>
                                    <TableHead>PRODUCT</TableHead>
                                    <TableHead>SEATS</TableHead>
                                    <TableHead>EXPIRATION</TableHead>
                                    <TableHead>MANUFACTURER</TableHead>
                                    <TableHead>CATEGORY</TableHead>
                                    <TableHead>ACTIONS</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {paginatedLicenses.length > 0 ? (
                                    paginatedLicenses.map((license) => {
                                        const assignedSeats = license.assignments?.length || 0;
                                        return (
                                        <TableRow key={license.id}>
                                            <TableCell className="px-4"><Checkbox /></TableCell>
                                            <TableCell>
                                                <Link href={`/asset/licenses/${license.id}`} className="font-medium text-primary hover:underline">{license.name}</Link>
                                            </TableCell>
                                            <TableCell>{license.product}</TableCell>
                                            <TableCell>{assignedSeats} / {license.total_seats}</TableCell>
                                            <TableCell>{license.expiration_date ? format(new Date(license.expiration_date), 'PPP') : '-'}</TableCell>
                                            <TableCell>{license.manufacturer || '-'}</TableCell>
                                            <TableCell>{(license as any).categories?.name || '-'}</TableCell>
                                            <TableCell>
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                    <DropdownMenuContent>
                                                        <DropdownMenuItem onClick={() => openLicenseFormDialog(license)}>Edit</DropdownMenuItem>
                                                        <DropdownMenuItem onClick={() => openLicenseDeleteDialog(license)} className="text-destructive">Delete</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                        )
                                    })
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={8} className="h-24 text-center">
                                            <p className="mb-4">No Licenses Found</p>
                                            <Button onClick={() => openLicenseFormDialog(null)}>+ New License</Button>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                    <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>Show</span>
                            <Select value={String(licensesRowsPerPage)} onValueChange={(value) => { setLicensesRowsPerPage(Number(value)); setLicensesPage(1); }}>
                            <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="10">10</SelectItem>
                                <SelectItem value="20">20</SelectItem>
                                <SelectItem value="50">50</SelectItem>
                            </SelectContent>
                            </Select>
                            <span>items per page</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" onClick={() => setLicensesPage(p => Math.max(1, p - 1))} disabled={licensesPage === 1}>&lt; Prev</Button>
                            <span>{licensesPage} of {totalLicensesPages || 1}</span>
                            <Button variant="outline" onClick={() => setLicensesPage(p => Math.min(totalLicensesPages, p + 1))} disabled={licensesPage >= totalLicensesPages}>Next &gt;</Button>
                        </div>
                    </div>
                </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="employees">
             <Card>
                <CardHeader>
                    <div className="flex flex-wrap justify-between items-center gap-4">
                        <CardTitle>Employees ({filteredEmployees.length})</CardTitle>
                        <div className="flex items-center gap-2 flex-wrap">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input placeholder="Search..." value={employeesSearchQuery} onChange={(e) => setEmployeesSearchQuery(e.target.value)} className="pl-10 w-full sm:w-auto"/>
                            </div>
                            <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
                            <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
                            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
                            <Button variant="outline" disabled><RefreshCw className="mr-2 h-4 w-4"/>Synchronization</Button>
                            <Button onClick={() => setEmployeeFormOpen(true)}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
                        </div>
                    </div>
                </CardHeader>
                 <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="px-4 w-[50px]"><Checkbox disabled /></TableHead>
                                    <TableHead>NAME</TableHead>
                                    <TableHead>EMAIL</TableHead>
                                    <TableHead>TITLE</TableHead>
                                    <TableHead>DEPARTMENT</TableHead>
                                    <TableHead>MANAGER</TableHead>
                                    <TableHead>NOTES</TableHead>
                                    <TableHead>BADGE NUMBER</TableHead>
                                    <TableHead className="text-center"><Tag className="h-5 w-5 inline-block" /></TableHead>
                                    <TableHead className="text-center"><Keyboard className="h-5 w-5 inline-block" /></TableHead>
                                    <TableHead className="text-center"><Droplet className="h-5 w-5 inline-block" /></TableHead>
                                    <TableHead className="text-center"><Barcode className="h-5 w-5 inline-block" /></TableHead>
                                    <TableHead className="text-center">EDIT</TableHead>
                                    <TableHead className="text-center">DELETE</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {paginatedEmployees.length > 0 ? (
                                    paginatedEmployees.map((employee) => (
                                    <TableRow key={employee.id}>
                                        <TableCell className="px-4"><Checkbox /></TableCell>
                                        <TableCell className="font-medium">
                                            <Link href={`/data-manage/employees/${employee.id}`} className="text-primary hover:underline">
                                                <div className="flex items-center gap-2">
                                                    <span>{employee.name || 'N/A'}</span>
                                                    {employee.archived && <Badge variant="secondary">Archived</Badge>}
                                                </div>
                                            </Link>
                                        </TableCell>
                                        <TableCell>{employee.email || 'N/A'}</TableCell>
                                        <TableCell>{employee.title || 'N/A'}</TableCell>
                                        <TableCell>{employee.departments?.name || 'N/A'}</TableCell>
                                        <TableCell>{employee.manager?.name || 'N/A'}</TableCell>
                                        <TableCell>{employee.notes || '-'}</TableCell>
                                        <TableCell>{employee.badge_number || 'N/A'}</TableCell>
                                        <TableCell className="text-center">{employee.assets_count}</TableCell>
                                        <TableCell className="text-center">{employee.accessories_count}</TableCell>
                                        <TableCell className="text-center">{employee.consumables_count}</TableCell>
                                        <TableCell className="text-center">{employee.licenses_count}</TableCell>
                                        <TableCell className="text-center">
                                            <Button variant="ghost" size="icon" onClick={() => openEmployeeEditDialog(employee)}>
                                                <Edit className="h-4 w-4" />
                                            </Button>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <Button variant="ghost" size="icon" onClick={() => openEmployeeDeleteDialog(employee)} className="text-destructive hover:text-destructive">
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                    <TableCell colSpan={14} className="h-24 text-center">
                                        No employees at this location.
                                    </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                     <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>Show</span>
                            <Select value={String(employeesRowsPerPage)} onValueChange={(value) => { setEmployeesRowsPerPage(Number(value)); setEmployeesPage(1); }}>
                            <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="10">10</SelectItem>
                                <SelectItem value="20">20</SelectItem>
                                <SelectItem value="50">50</SelectItem>
                                <SelectItem value="100">100</SelectItem>
                            </SelectContent>
                            </Select>
                            <span>items per page</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" onClick={() => setEmployeesPage(p => Math.max(1, p - 1))} disabled={employeesPage === 1}>{'< Prev'}</Button>
                            <span>{employeesPage} of {totalEmployeesPages || 1}</span>
                            <Button variant="outline" onClick={() => setEmployeesPage(p => Math.min(totalEmployeesPages, p + 1))} disabled={employeesPage >= totalEmployeesPages}>{'Next >'}</Button>
                        </div>
                    </div>
                 </CardContent>
             </Card>
          </TabsContent>
        </Tabs>
      </div>

       <Dialog open={isCheckinOpen} onOpenChange={setIsCheckinOpen}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                <DialogTitle>Check-in Asset: {selectedAssetForAction?.item_name}</DialogTitle>
                <DialogDescription>Review the current checkout details and check the asset back into inventory.</DialogDescription>
                </DialogHeader>
                {selectedAssetForAction && <CheckinForm part={selectedAssetForAction} onCheckin={handleActionComplete} tableName="asset_parts" />}
            </DialogContent>
        </Dialog>
        
        <Dialog open={isCheckoutOpen} onOpenChange={setIsCheckoutOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader><DialogTitle>Checkout: {selectedAssetForAction?.item_name}</DialogTitle><DialogDescription>Fill out the form below to checkout this asset.</DialogDescription></DialogHeader>
                {selectedAssetForAction && <CheckoutForm part={selectedAssetForAction} onCheckout={handleActionComplete} tableName="asset_parts"/>}
            </DialogContent>
        </Dialog>

        {selectedAssetForAction && (
            <>
                <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
                    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                        <DialogTitle>Edit Asset Part</DialogTitle>
                        <DialogDescription>
                            Update the details for "{selectedAssetForAction.item_name}".
                        </DialogDescription>
                        </DialogHeader>
                        <EditPartForm
                        part={selectedAssetForAction}
                        onPartUpdated={handleActionComplete}
                        tableName="asset_parts"
                        />
                    </DialogContent>
                </Dialog>
                <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                    <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete the part
                        "{selectedAssetForAction?.item_name}" from the database.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteConfirm}>
                        Continue
                        </AlertDialogAction>
                    </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </>
        )}
        <Dialog open={isEmployeeFormOpen} onOpenChange={setEmployeeFormOpen}>
            <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
            <DialogHeader>
                <DialogTitle>{selectedEmployee ? 'Edit Employee' : 'Create New Employee'}</DialogTitle>
            </DialogHeader>
            <div className="flex-grow overflow-y-auto pr-6 -mr-6">
                <EmployeeForm employee={selectedEmployee} onFormSubmitted={handleEmployeeFormSubmitted} />
            </div>
            </DialogContent>
        </Dialog>
        <AlertDialog open={isEmployeeDeleteDialogOpen} onOpenChange={setEmployeeDeleteDialogOpen}>
            <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the employee "{selectedEmployee?.name}".
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleEmployeeDeleteConfirm}>Delete</AlertDialogAction>
            </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
        <Dialog open={isLicenseFormOpen} onOpenChange={setIsLicenseFormOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{selectedLicense ? 'Edit License' : 'Create New License'}</DialogTitle>
                </DialogHeader>
                <LicenseForm license={selectedLicense} onFormSubmitted={handleLicenseFormSubmitted} />
            </DialogContent>
        </Dialog>
        <AlertDialog open={isLicenseDeleteDialogOpen} onOpenChange={setIsLicenseDeleteDialogOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                    This action will permanently delete the license "{selectedLicense?.name}".
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleLicenseDeleteConfirm}>Delete</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
        <Dialog open={isAccessoryFormOpen} onOpenChange={setIsAccessoryFormOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
                <DialogTitle>{selectedAccessory ? 'Edit Accessory' : 'Create Accessory'}</DialogTitle>
            </DialogHeader>
            {selectedAccessory ? (
                <EditAccessoryForm accessory={selectedAccessory} onAccessoryUpdated={handleAccessoryFormSubmitted} />
            ) : (
                <CreateAccessoryForm onAccessoryCreated={handleAccessoryFormSubmitted} />
            )}
            </DialogContent>
        </Dialog>
        <AlertDialog open={isAccessoryDeleteDialogOpen} onOpenChange={setIsAccessoryDeleteDialogOpen}>
            <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action will permanently delete "{selectedAccessory?.item_name}" and all its items.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleAccessoryDeleteConfirm}>Delete</AlertDialogAction>
            </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
        <Dialog open={isComponentFormOpen} onOpenChange={setIsComponentFormOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
                <DialogTitle>{selectedComponent ? 'Edit Component' : 'Create Component'}</DialogTitle>
            </DialogHeader>
            {selectedComponent ? (
                <EditComponentForm component={selectedComponent} onComponentUpdated={handleComponentFormSubmitted} />
            ) : (
                <CreateComponentForm onComponentCreated={handleComponentFormSubmitted} />
            )}
            </DialogContent>
        </Dialog>
        <AlertDialog open={isComponentDeleteDialogOpen} onOpenChange={setIsComponentDeleteDialogOpen}>
            <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action will permanently delete "{selectedComponent?.item_name}" and all its items.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleComponentDeleteConfirm}>Delete</AlertDialogAction>
            </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    </AppLayout>
  );
}
