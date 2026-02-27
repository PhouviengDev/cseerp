'use client';

import { AuthSession } from '@supabase/supabase-js';
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarRail,
  SidebarGroupLabel,
  SidebarMenuSubItem,
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  Boxes,
  History,
  Replace,
  FileText,
  ShoppingCart,
  Database,
  Archive,
  FlaskConical,
  ChevronDown,
  ClipboardCheck,
} from 'lucide-react';
import { Header } from './Header';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useState, useEffect } from 'react';

interface AppLayoutProps {
  session: AuthSession | null;
  children: React.ReactNode;
}

export function AppLayout({ session, children }: AppLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  
  const isActive = (path: string, exact = false) => {
    if (exact) return pathname === path;
    if (path === '/dashboard') return pathname === '/' || pathname.startsWith('/dashboard') || pathname.startsWith('/asset/dashboard-a');
    // For nested routes, we want to match the parent
    if (path === '/asset') return pathname.startsWith('/asset');
    if (path === '/data-manage') return pathname.startsWith('/data-manage');
    if (path === '/reports') return pathname.startsWith('/reports');
    if (path === '/transactions') return ['/receive', '/issue'].some(p => pathname.startsWith(p));
    if (path === '/purchasing') return ['/requests', '/order'].some(p => pathname.startsWith(p));
    return pathname.startsWith(path);
  };

  const navItems = [
    {
      label: 'Dashboard',
      icon: LayoutDashboard,
      href: '/dashboard',
      color: 'text-chart-1',
      subItems: [
        { href: '/', label: 'D-I', exact: true },
        { href: '/dashboard/d-s', label: 'D-S' },
        { href: '/asset/dashboard-a', label: 'D-A' },
      ],
    },
    { href: '/catalog', icon: Boxes, label: 'Spare Part', color: 'text-chart-2' },
    { href: '/inventory', icon: FlaskConical, label: 'Inventory', color: 'text-chart-3' },
    {
      label: 'Asset',
      icon: Archive,
      href: '/asset',
      color: 'text-chart-4',
      subItems: [
        { href: '/asset', label: 'All Assets', exact: true },
        { href: '/asset/licenses', label: 'Licenses' },
        { href: '/asset/depreciation', label: 'Depreciation' },
        { href: '/asset/scan-barcode', label: 'Print Barcodes' },
      ],
    },
    {
      label: 'Transactions',
      icon: Replace,
      href: '/transactions', // A placeholder parent href
      color: 'text-chart-5',
      subItems: [
        { href: '/receive', label: 'Receive' },
        { href: '/issue', label: 'Issue' },
      ],
    },
    {
      label: 'Purchasing',
      icon: ShoppingCart,
      href: '/purchasing', // A placeholder parent href
      color: 'text-chart-1',
      subItems: [
        { href: '/requests', label: 'Purchase Requests' },
        { href: '/order', label: 'Purchase Orders' },
      ],
    },
    { href: '/movement', icon: History, label: 'Movement', color: 'text-chart-2' },
    { href: '/transfer', icon: Replace, label: 'Transfer', color: 'text-chart-3' },
    {
      label: 'Data Manage',
      icon: Database,
      href: '/data-manage',
      color: 'text-chart-4',
      subItems: [
        { href: '/data-manage/types', label: 'Types' },
        { href: '/data-manage/categories', label: 'Categories' },
        { href: '/data-manage/groups', label: 'Groups' },
        { href: '/data-manage/locations', label: 'Locations' },
        { href: '/data-manage/departments', label: 'Departments' },
        { href: '/data-manage/projects', label: 'Projects' },
        { href: '/data-manage/floors', label: 'Floors' },
        { href: '/data-manage/employees', label: 'Employees' },
        { href: '/data-manage/suppliers', label: 'Suppliers' },
        { href: '/data-manage/manufacturers', label: 'Manufacturers' },
        { href: '/data-manage/statuses', label: 'Statuses' },
        { href: '/data-manage/depreciations', label: 'Depreciations' },
        { href: '/data-manage/kits', label: 'Kits' },
        { href: '/data-manage/picklist-checkout', label: 'Picklist Checkout' },
        { href: '/data-manage/recycle-bin', label: 'Recycle Bin' },
      ],
    },
    {
      label: 'Reports',
      icon: FileText,
      href: '/reports',
      color: 'text-chart-5',
      subItems: [
        { href: '/reports/activity', label: 'Activity Report' },
        { href: '/reports/asset-report', label: 'Asset Report' },
        { href: '/reports/depreciation', label: 'Depreciation' },
        { href: '/reports/purchasing-list', label: 'Purchasing' },
        { href: '/reports/monthly-report', label: 'Monthly Report' },
        { href: '/reports/received-list', label: 'Received Report' },
        { href: '/reports/issued-list', label: 'Issued Report' },
      ],
    },
    { href: '/inspections', icon: ClipboardCheck, label: 'Inspections', color: 'text-chart-1' },
  ];

  const [openSubMenus, setOpenSubMenus] = useState<string[]>([]);

  useEffect(() => {
    const activeMenu = navItems.find(item => item.subItems && isActive(item.href!));
    if (activeMenu && !openSubMenus.includes(activeMenu.label)) {
      setOpenSubMenus(prev => [...prev, activeMenu.label]);
    }
  }, [pathname]);

  const toggleSubMenu = (label: string) => {
    setOpenSubMenus(prev =>
      prev.includes(label)
        ? prev.filter(item => item !== label)
        : [...prev, label]
    );
  };

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar>
        <SidebarRail />
        <SidebarHeader className="border-b p-0">
          <Link href="/" className="flex h-14 items-center justify-center gap-2 text-lg font-semibold">
            <Boxes className="h-6 w-6 text-primary" />
            <span className="group-data-[collapsible=icon]:hidden">ISA</span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            {navItems.map((item) => (
              <SidebarMenuItem key={item.label || item.href}>
                {item.subItems ? (
                  <>
                     <SidebarMenuButton
                        isActive={isActive(item.href!)}
                        tooltip={{ children: item.label }}
                        onClick={() => toggleSubMenu(item.label)}
                      >
                        <item.icon className={cn(item.color)} />
                        <span>{item.label}</span>
                        <ChevronDown className={cn(
                            "ml-auto h-4 w-4 shrink-0 transition-transform duration-200",
                            openSubMenus.includes(item.label) && "rotate-180"
                        )} />
                    </SidebarMenuButton>
                    {openSubMenus.includes(item.label) && (
                         <SidebarMenuSub>
                            {item.subItems.map((subItem) => (
                                <SidebarMenuSubItem key={subItem.href}>
                                    <SidebarMenuSubButton asChild isActive={isActive(subItem.href, subItem.exact)}>
                                        <Link href={subItem.href}>{subItem.label}</Link>
                                    </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                            ))}
                        </SidebarMenuSub>
                    )}
                  </>
                ) : (
                  <SidebarMenuButton asChild isActive={isActive(item.href!, item.exact)} tooltip={{ children: item.label }}>
                    <Link href={item.href!}>
                      <item.icon className={cn(item.color)} />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>

      <div className="flex flex-1 flex-col overflow-hidden h-screen">
        <Header session={session} />
        <SidebarInset className="flex-1 overflow-y-auto">{children}</SidebarInset>
      </div>
    </div>
  );
}
