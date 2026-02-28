'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, Columns, Filter } from 'lucide-react';

const RecycleBinTabContent = ({
  title,
  tableHeaders,
}: {
  title: string;
  tableHeaders: string[];
}) => {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <CardTitle>{title} (0)</CardTitle>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search..."
              className="pl-10 w-full sm:w-auto"
              disabled
            />
          </div>
          <Button variant="outline" disabled>
            <Columns className="mr-2 h-4 w-4" /> Columns
          </Button>
          <Button variant="outline" disabled>
            <Filter className="mr-2 h-4 w-4" /> Filter
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {tableHeaders.map((header) => (
                  <TableHead key={header}>{header}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell
                  colSpan={tableHeaders.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  No {title} Found
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Show</span>
            <Select defaultValue="20">
              <SelectTrigger className="w-20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
              </SelectContent>
            </Select>
            <span>items per page</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled>
              {'< Prev'}
            </Button>
            <div className="w-10 text-center p-2 bg-primary text-primary-foreground rounded-md text-sm">
              1
            </div>
            <Button variant="outline" size="sm" disabled>
              {'Next >'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default function RecycleBinPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const getSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
      }
      setLoading(false);
    };

    getSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <div className="p-8">Loading...</div>
      </AppLayout>
    );
  }

  const assetHeaders = [
    'Image',
    'Asset Name',
    'Serial',
    'Type',
    'Deleted On',
    'Actions',
  ];
  const accessoryHeaders = [
    'Image',
    'Name',
    'Category',
    'Qty',
    'Deleted On',
    'Actions',
  ];
  const componentHeaders = [
    'Image',
    'Name',
    'Category',
    'Qty',
    'Deleted On',
    'Actions',
  ];
  const consumableHeaders = [
    'Image',
    'Name',
    'Category',
    'Qty',
    'Deleted On',
    'Actions',
  ];
  const licenseHeaders = [
    'Name',
    'Product',
    'Type',
    'Category',
    'Deleted On',
    'Actions',
  ];

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <h1 className="text-2xl font-bold mb-4">Recycle Bin</h1>
        <Tabs defaultValue="licenses" className="w-full">
          <TabsList>
            <TabsTrigger value="assets">Assets (0)</TabsTrigger>
            <TabsTrigger value="accessories">Accessories (0)</TabsTrigger>
            <TabsTrigger value="components">Components (0)</TabsTrigger>
            <TabsTrigger value="consumables">Consumables (0)</TabsTrigger>
            <TabsTrigger value="licenses">Licenses (0)</TabsTrigger>
          </TabsList>
          <TabsContent value="assets" className="mt-4">
            <RecycleBinTabContent title="Assets" tableHeaders={assetHeaders} />
          </TabsContent>
          <TabsContent value="accessories" className="mt-4">
            <RecycleBinTabContent
              title="Accessories"
              tableHeaders={accessoryHeaders}
            />
          </TabsContent>
          <TabsContent value="components" className="mt-4">
            <RecycleBinTabContent
              title="Components"
              tableHeaders={componentHeaders}
            />
          </TabsContent>
          <TabsContent value="consumables" className="mt-4">
            <RecycleBinTabContent
              title="Consumables"
              tableHeaders={consumableHeaders}
            />
          </TabsContent>
          <TabsContent value="licenses" className="mt-4">
            <RecycleBinTabContent
              title="Licenses"
              tableHeaders={licenseHeaders}
            />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
