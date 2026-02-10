"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { AuthSession } from "@supabase/supabase-js";
import { useRouter, useSearchParams } from "next/navigation";
import { AppLayout } from "@/components/AppLayout";
import type { License, LicenseAssignment, Employee, Category, Location, Department } from "@/types";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { PlusCircle, Search, Edit, Trash2, Filter, Download, Columns } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import Link from "next/link";

/* ================= TYPES ================= */

type LicenseWithRelations = License & {
  license_assignments: LicenseAssignment[];
  categories: Category | null;
  locations: Location | null;
  departments: Department | null;
};

/* ================= SKELETON ================= */

function LicensesSkeleton() {
  return (
    <div className="p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

/* ================= PAGE ================= */

export default function LicensesClient() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [licenses, setLicenses] = useState<LicenseWithRelations[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const router = useRouter();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const filter = searchParams.get("filter");

  /* ================= FETCH ================= */

  const fetchLicenses = async () => {
    setLoading(true);
    try {
      const [{ data, error }, emp] = await Promise.all([
        supabase
          .from("licenses")
          .select("*, license_assignments(*), categories(*), locations(*), departments(*)"),
        supabase.from("employees").select("name,email"),
      ]);

      if (error) throw error;

      setLicenses(data ?? []);
      setEmployees(emp.data ?? []);
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  /* ================= AUTH ================= */

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.replace("/login");
        return;
      }
      setSession(data.session);
      fetchLicenses();
    });
  }, []);

  /* ================= FILTER ================= */

  const filteredLicenses = useMemo(() => {
    let data = licenses;

    if (filter === "expired") {
      data = data.filter(
        l => l.expiration_date && new Date(l.expiration_date) < new Date()
      );
    }

    return data.filter(l =>
      l.name?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [licenses, searchQuery, filter]);

  /* ================= RENDER ================= */

  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <LicensesSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-8">
        <div className="flex justify-between mb-4">
          <h1 className="text-2xl font-bold">
            Licenses ({filteredLicenses.length})
          </h1>

          <div className="flex gap-2">
            <Input
              placeholder="Search..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            <Button><PlusCircle className="mr-2 h-4 w-4" />New</Button>
          </div>
        </div>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead />
                <TableHead>Name</TableHead>
                <TableHead>Seats</TableHead>
                <TableHead>Expiration</TableHead>
                <TableHead>Edit</TableHead>
                <TableHead>Delete</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {filteredLicenses.map(l => {
                const used = l.license_assignments?.length ?? 0;
                const total = l.total_seats ?? 0;

                return (
                  <TableRow key={l.id}>
                    <TableCell><Checkbox /></TableCell>

                    <TableCell>
                      <Link href={`/asset/licenses/${l.id}`} className="text-primary">
                        {l.name}
                      </Link>
                    </TableCell>

                    <TableCell>
                      {total - used}/{total}
                      <Progress value={(used / total) * 100} />
                    </TableCell>

                    <TableCell>
                      {l.expiration_date
                        ? format(new Date(l.expiration_date), "PPP")
                        : "-"}
                    </TableCell>

                    <TableCell>
                      <Button size="icon" variant="ghost">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </TableCell>

                    <TableCell>
                      <Button size="icon" variant="ghost" className="text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </AppLayout>
  );
}