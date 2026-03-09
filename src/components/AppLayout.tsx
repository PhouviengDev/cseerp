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
  SidebarGroup,
  SidebarGroupLabel,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  Boxes,
  Replace,
  ShoppingCart,
  Database,
  Archive,
  FlaskConical,
  ChevronDown,
  ClipboardCheck,
  FileText,
  HelpCircle,
  Compass,
  Cpu,
  Ticket,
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

const navGroups = [
  {
    group: "Intelligence",
    items: [
      {
        label: 'Dashboards',
        icon: LayoutDashboard,
        href: '/',
        subItems: [
          { href: '/', label: 'Overview (D-I)', exact: true },
          { href: '/dashboard/d-s', label: 'Spares (D-S)', exact: true },
          { href: '/asset/dashboard-a', label: 'Assets (D-A)', exact: true },
        ],
      },
    ]
  },
  {
    group: "Primary Registry",
    items: [
      { href: '/catalog', icon: Boxes, label: 'Spare Parts' },
      { href: '/inventory', icon: FlaskConical, label: 'Inventory' },
      {
        label: 'Fixed Assets',
        icon: Archive,
        href: '/asset',
        subItems: [
          { href: '/asset', label: 'All Assets', exact: true },
          { href: '/asset/licenses', label: 'Licenses', exact: true },
          { href: '/asset/disposal', label: 'Disposal', exact: true },
          { href: '/asset/scan-barcode', label: 'Labeling Hub (QR)', exact: true },
        ],
      },
    ]
  },
  {
    group: "Operational Flow",
    items: [
      {
        label: 'Transactions',
        icon: Replace,
        href: '/receive',
        subItems: [
          { href: '/receive', label: 'Receive / Returns', exact: true },
          { href: '/issue', label: 'Issue / Checkout', exact: true },
          { href: '/movement', label: 'Movement Log', exact: true },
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
      { href: '/transfer', icon: Compass, label: 'Site Transfer' },
    ]
  },
  {
    group: "System Governance",
    items: [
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
        label: 'Reports Hub',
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
    ]
  }
];

export function AppLayout({ session: initialSession, children }: AppLayoutProps) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const [session, setSession] = useState<AuthSession | null>(initialSession);
  const sessionRef = useRef<AuthSession | null>(initialSession);
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());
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

  // Automatic Sidebar Dismissal on Navigation (Mobile)
  useEffect(() => {
    if (mounted) {
      setOpenMobile(false);
    }
  }, [pathname, setOpenMobile, mounted]);
  
  const isActive = useCallback((path: string, exact = false) => {
    if (exact || path.startsWith('/reports/')) return pathname === path;
    
    if (path === '/') {
      return pathname === '/' || pathname.startsWith('/dashboard') || pathname.startsWith('/asset/dashboard-a');
    }
    
    if (path === '/asset') {
      return pathname === '/asset' || (pathname.startsWith('/asset/') && !pathname.startsWith('/asset/licenses') && !pathname.startsWith('/asset/scan-barcode') && !pathname.startsWith('/asset/dashboard-a') && !pathname.startsWith('/asset/disposal'));
    }
    
    if (path === '/inspections') {
      return pathname.startsWith('/inspections');
    }

    if (path === '/data-manage') return pathname.startsWith('/data-manage');
    
    if (path === '/receive') return ['/receive', '/issue', '/movement'].some(p => pathname.startsWith(p));
    if (path === '/requests') return ['/requests', '/order'].some(p => pathname.startsWith(p));
    
    return pathname.startsWith(path);
  }, [pathname]);

  // Auto-expand active sections
  useEffect(() => {
    if (!mounted) return;
    const currentOpen = new Set<string>();
    navGroups.forEach(group => {
      group.items.forEach(item => {
        if (item.subItems && (isActive(item.href!) || item.subItems.some(sub => isActive(sub.href, (sub as any).exact)))) {
          currentOpen.add(item.label);
        }
      });
    });
    setOpenSections(currentOpen);
  }, [pathname, isActive, mounted]);

  const toggleSection = (label: string) => {
    setOpenSections(prev => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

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
        <SidebarHeader className="h-24 flex items-center justify-center border-b border-slate-50 mb-2">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="size-10 rounded-2xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20 group-hover:scale-110 transition-transform duration-500">
              <Cpu className="h-6 w-6 text-white animate-in zoom-in duration-700" />
            </div>
            <div className="flex flex-col group-data-[collapsible=icon]:hidden">
              <span className="text-sm font-black text-slate-900 tracking-tighter leading-none">ISA SYSTEM</span>
              <span className="text-[10px] font-bold text-primary uppercase tracking-[0.2em] mt-1">Enterprise</span>
            </div>
          </Link>
        </SidebarHeader>
        <SidebarContent className="px-3 pb-4">
          {navGroups.map((group) => (
            <SidebarGroup key={group.group} className="py-2">
              <SidebarGroupLabel className="px-4 text-[9px] font-black uppercase tracking-[0.25em] text-slate-400 mb-2 group-data-[collapsible=icon]:hidden">
                {group.group}
              </SidebarGroupLabel>
              <SidebarMenu className="gap-1">
                {group.items.map((item) => {
                  const hasSubItems = !!item.subItems;
                  const isItemActive = hasSubItems 
                    ? (isActive(item.href!) || item.subItems!.some(sub => isActive(sub.href, (sub as any).exact)))
                    : isActive(item.href!);
                  
                  if (item.subItems) {
                    const isOpen = openSections.has(item.label);
                    return (
                      <Collapsible
                        key={item.label}
                        asChild
                        open={isOpen}
                        onOpenChange={() => toggleSection(item.label)}
                        className="group/collapsible"
                      >
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton 
                              tooltip={item.label} 
                              isActive={isItemActive}
                              className={cn(
                                "h-10 px-4 rounded-xl transition-all duration-300",
                                isItemActive 
                                  ? "bg-primary/5 text-primary font-bold shadow-[inset_0_0_0_1px_rgba(59,130,246,0.1)]" 
                                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                              )}
                            >
                              <item.icon className={cn("size-4.5 transition-transform duration-300", isItemActive ? "text-primary" : "text-slate-400 group-hover/collapsible:scale-110")} />
                              <span className="text-[13px]">{item.label}</span>
                              <ChevronDown className={cn(
                                "ml-auto h-3.5 w-3.5 shrink-0 opacity-40 transition-transform duration-300",
                                isOpen && "rotate-180"
                              )} />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <SidebarMenuSub className="border-l border-slate-100 ml-[25px] pl-4 space-y-0.5 mt-1 animate-in slide-in-from-left-2 duration-300">
                              {item.subItems.map((subItem) => {
                                const isSubActive = isActive(subItem.href, (subItem as any).exact);
                                return (
                                  <SidebarMenuSubItem key={subItem.href}>
                                    <SidebarMenuSubButton asChild isActive={isSubActive} className={cn(
                                      "h-8 rounded-lg transition-all duration-300 relative px-3",
                                      isSubActive 
                                        ? "text-primary font-bold bg-primary/5" 
                                        : "text-slate-400 hover:text-slate-900 hover:bg-slate-50"
                                    )}>
                                      <Link href={subItem.href}>
                                        {isSubActive && (
                                          <>
                                            <div className="absolute -left-[16.5px] top-1/2 -translate-y-1/2 w-[16.5px] h-[1.5px] bg-primary/30 z-0" />
                                            <div className="absolute -left-[16.5px] top-1/2 -translate-y-1/2 size-1 bg-primary rounded-full shadow-[0_0_8px_rgba(59,130,246,0.8)] z-10" />
                                          </>
                                        )}
                                        <span className="text-[12px] tracking-tight">{subItem.label}</span>
                                      </Link>
                                    </SidebarMenuSubButton>
                                  </SidebarMenuSubItem>
                                );
                              })}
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
                        isActive={isItemActive} 
                        tooltip={item.label}
                        className={cn(
                          "h-10 px-4 rounded-xl transition-all duration-300",
                          isItemActive 
                            ? "bg-primary/5 text-primary font-bold shadow-[inset_0_0_0_1px_rgba(59,130,246,0.1)]" 
                            : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                        )}
                      >
                        <Link href={item.href!}>
                          <item.icon className={cn("size-4.5 transition-transform duration-300", isItemActive ? "text-primary" : "text-slate-400")} />
                          <span className="text-[13px]">{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </SidebarContent>
        
        <div className="mt-auto p-4 border-t border-slate-50 group-data-[collapsible=icon]:hidden">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild className="h-10 px-4 text-slate-400 hover:text-slate-900 hover:bg-slate-50 rounded-xl transition-all duration-200">
                <Link href="#">
                  <HelpCircle className="size-4.5" />
                  <span className="text-[13px] font-medium">Support Center</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </div>
      </Sidebar>

      <div className="flex flex-1 flex-col overflow-hidden h-screen bg-white">
        <Header session={session} />
        <SidebarInset className="flex-1 min-h-0 overflow-y-auto bg-[#F8FAFC] rounded-tl-[2.5rem] shadow-[inset_0_2px_10px_rgba(0,0,0,0.03)] border-t border-l border-slate-200/60">
          {children}
        </SidebarInset>
      </div>
    </div>
  );
}
