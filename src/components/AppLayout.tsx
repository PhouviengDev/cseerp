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
  SidebarMenuSubItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  Boxes,
  History,
  Replace,
  ShoppingCart,
  Database,
  Archive,
  FlaskConical,
  ChevronDown,
  ClipboardCheck,
  FileText,
  HelpCircle,
} from 'lucide-react';
import { Header } from './Header';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface AppLayoutProps {
  session: AuthSession | null;
  children: React.ReactNode;
}

const navItems = [
  {
    label: 'Dashboard',
    icon: LayoutDashboard,
    href: '/',
    subItems: [
      { href: '/', label: 'D-I', exact: true },
      { href: '/dashboard/d-s', label: 'D-S', exact: true },
      { href: '/asset/dashboard-a', label: 'D-A', exact: true },
    ],
  },
  { href: '/catalog', icon: Boxes, label: 'Spare Part' },
  { href: '/inventory', icon: FlaskConical, label: 'Inventory' },
  {
    label: 'Asset',
    icon: Archive,
    href: '/asset',
    subItems: [
      { href: '/asset', label: 'All Assets', exact: true },
      { href: '/asset/licenses', label: 'Licenses', exact: true },
      { href: '/asset/disposal', label: 'Disposal', exact: true },
      { href: '/asset/scan-barcode', label: 'Labeling Hub (QR)', exact: true },
    ],
  },
  {
    label: 'Transactions',
    icon: Replace,
    href: '/receive',
    subItems: [
      { href: '/receive', label: 'Receive / Returns', exact: true },
      { href: '/issue', label: 'Issue / Checkout', exact: true },
    ],
  },
  {
    label: 'Purchasing',
    icon: ShoppingCart,
    href: '/requests',
    subItems: [
      { href: '/requests', label: 'Purchase Requests', exact: true },
      { href: '/order', label: 'Purchase Orders', exact: true },
    ],
  },
  { href: '/movement', icon: History, label: 'Movement' },
  { href: '/transfer', icon: Replace, label: 'Transfer' },
  {
    label: 'Data Manage',
    icon: Database,
    href: '/data-manage',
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
      { href: '/data-manage/colors', label: 'Colors' },
      { href: '/data-manage/statuses', label: 'Statuses' },
      { href: '/data-manage/kits', label: 'Kits' },
      { href: '/data-manage/picklist-checkout', label: 'Picklist Checkout' },
      { href: '/data-manage/recycle-bin', label: 'Recycle Bin' },
    ],
  },
  {
    label: 'Reports',
    icon: FileText,
    href: '/reports/activity',
    subItems: [
      { href: '/reports/activity', label: 'Activity Report', exact: true },
      { href: '/reports/asset-report', label: 'Asset Report', exact: true },
      { href: '/reports/depreciation', label: 'Depreciation', exact: true },
      { href: '/reports/inspections', label: 'Inspection Report', exact: true },
    ],
  },
  { href: '/inspections', icon: ClipboardCheck, label: 'Inspections' },
];

export function AppLayout({ session: initialSession, children }: AppLayoutProps) {
  const pathname = usePathname();
  const [session, setSession] = useState<AuthSession | null>(initialSession);
  const sessionRef = useRef<AuthSession | null>(initialSession);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
    const getSession = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = currentSession;
        setSession(currentSession);
      }
    };
    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (newSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = newSession;
        setSession(newSession);
      }
    });

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, []);
  
  const isActive = useCallback((path: string, exact = false) => {
    if (exact || path.startsWith('/reports/')) return pathname === path;
    
    if (path === '/') {
      return pathname === '/' || pathname.startsWith('/dashboard') || pathname.startsWith('/asset/dashboard-a');
    }
    
    if (path === '/asset') {
      return pathname === '/asset' || (pathname.startsWith('/asset/') && !pathname.startsWith('/asset/licenses') && !pathname.startsWith('/asset/scan-barcode') && !pathname.startsWith('/asset/dashboard-a'));
    }
    
    if (path === '/inspections') {
      return pathname.startsWith('/inspections');
    }

    if (path === '/data-manage') return pathname.startsWith('/data-manage');
    
    if (path === '/receive') return ['/receive', '/issue'].some(p => pathname.startsWith(p));
    if (path === '/requests') return ['/requests', '/order'].some(p => pathname.startsWith(p));
    
    return pathname.startsWith(path);
  }, [pathname]);

  useEffect(() => {
    if (!mounted) return;
    const activeSection = navItems.find(item => 
      item.subItems && (
        isActive(item.href!) || 
        item.subItems.some(sub => isActive(sub.href, (sub as any).exact))
      )
    );
    if (activeSection) {
      setOpenSection(activeSection.label);
    } else {
      setOpenSection(null);
    }
  }, [pathname, isActive, mounted]);

  if (!mounted) {
    return (
      <div className="flex min-h-screen w-full bg-white" suppressHydrationWarning>
        <div className="flex-1 flex flex-col bg-white">
          <div className="flex-1 min-h-0 bg-[#F8FAFC] rounded-tl-[2.5rem] border-t border-l">
            {children}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full bg-white" suppressHydrationWarning>
      <Sidebar collapsible="icon" className="border-none bg-white" suppressHydrationWarning>
        <SidebarRail />
        <SidebarHeader className="h-20 flex items-center justify-center">
          <Link href="/" className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-primary flex items-center justify-center">
              <Boxes className="h-5 w-5 text-white" />
            </div>
            <span className="group-data-[collapsible=icon]:hidden text-lg font-bold text-slate-900 tracking-tight">ISA SYSTEM</span>
          </Link>
        </SidebarHeader>
        <SidebarContent className="px-4 pb-4">
          <SidebarMenu className="gap-2">
            {navItems.map((item) => {
              const hasSubItems = !!item.subItems;
              const isSectionActive = hasSubItems 
                ? (isActive(item.href!) || item.subItems!.some(sub => isActive(sub.href, (sub as any).exact)))
                : isActive(item.href!);
              
              if (item.subItems) {
                return (
                  <Collapsible
                    key={item.label}
                    asChild
                    open={openSection === item.label}
                    onOpenChange={(isOpen) => {
                      if (isOpen) setOpenSection(item.label);
                      else setOpenSection(null);
                    }}
                    className="group/collapsible"
                  >
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton 
                          tooltip={item.label} 
                          isActive={isSectionActive}
                          className={cn(
                            "h-11 px-4 rounded-xl transition-all duration-200",
                            isSectionActive ? "bg-primary/10 text-primary font-bold shadow-sm" : "text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                          )}
                        >
                          <item.icon className={cn("size-5", isSectionActive ? "text-primary" : "text-slate-400")} />
                          <span className="text-sm">{item.label}</span>
                          <ChevronDown className="ml-auto h-4 w-4 shrink-0 opacity-50 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub className="border-l-0 ml-4 pl-4 space-y-1 mt-1">
                          {item.subItems.map((subItem) => (
                            <SidebarMenuSubItem key={subItem.href}>
                              <SidebarMenuSubButton asChild isActive={isActive(subItem.href, (subItem as any).exact)} className={cn(
                                "h-9 rounded-lg transition-all",
                                isActive(subItem.href, (subItem as any).exact) ? "text-primary font-semibold" : "text-slate-400 hover:text-slate-600"
                              )}>
                                <Link href={subItem.href}>
                                  <span className="text-[13px] truncate">{subItem.label}</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                );
              }

              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton 
                    asChild 
                    isActive={isSectionActive} 
                    tooltip={item.label}
                    className={cn(
                      "h-11 px-4 rounded-xl transition-all duration-200",
                      isSectionActive ? "bg-primary/10 text-primary font-bold shadow-sm" : "text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                    )}
                  >
                    <Link href={item.href!}>
                      <item.icon className={cn("size-5", isSectionActive ? "text-primary" : "text-slate-400")} />
                      <span className="text-sm">{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
            
            <div className="pt-4 mt-4 border-t border-slate-50 group-data-[collapsible=icon]:hidden">
              <SidebarMenuItem>
                <SidebarMenuButton className="h-11 px-4 text-slate-400 hover:text-slate-600 rounded-xl">
                  <HelpCircle className="size-5" />
                  <span className="text-sm">Help / support</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </div>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>

      <div className="flex flex-1 flex-col overflow-hidden h-screen bg-white">
        <Header session={session} />
        <SidebarInset className="flex-1 min-h-0 overflow-y-auto bg-[#F8FAFC] rounded-tl-[2.5rem] shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] border-t border-l">
          {children}
        </SidebarInset>
      </div>
    </div>
  );
}
