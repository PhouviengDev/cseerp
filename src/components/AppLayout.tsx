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
  FileText,
  HelpCircle,
  Compass,
  Cpu,
  Ticket,
  ChevronRight,
  ClipboardCheck,
  Lock,
} from 'lucide-react';
import { Header } from './Header';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { useRole } from '@/contexts/RoleContext';
import { useToast } from '@/hooks/use-toast';
 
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
          { href: '/asset/dashboard-a', label: 'Assets (D-A)', exact: true },
          { href: '/', label: 'Inventory (D-I)', exact: true },
          { href: '/dashboard/d-s', label: 'Spares (D-S)', exact: true },
        ],
      },
    ]
  },
  {
    group: "Inventory",
    items: [
      {
        label: 'Assets',
        icon: Archive,
        href: '/asset',
        subItems: [
          { href: '/asset', label: 'All Assets', exact: true },
          { href: '/asset/licenses', label: 'Licenses', exact: true },
          { href: '/asset/disposal', label: 'Disposal', exact: true },
          { href: '/asset/scan-barcode', label: 'Labeling Hub (QR)', exact: true },
        ],
      },
      { href: '/inventory', icon: FlaskConical, label: 'Inventory' },
      { href: '/catalog', icon: Boxes, label: 'Spare Parts' },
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
          { href: '/data-manage/types/a-types', label: 'Types' },
          { href: '/data-manage/categories', label: 'Categories' },
          { href: '/data-manage/groups', label: 'Groups' },
          { href: '/data-manage/locations', label: 'Locations' },
          { href: '/data-manage/departments', label: 'Departments' },
          { href: '/data-manage/projects', label: 'Projects' },
          { href: '/data-manage/floors', label: 'Floors' },
          { href: '/data-manage/employees', label: 'Employees' },
          { href: '/data-manage/suppliers', label: 'Suppliers' },
          { href: '/data-manage/colors', label: 'Colors' },
        ],
      },
      {
        label: 'Reports Hub',
        icon: FileText,
        href: '/reports/activity',
        subItems: [
          { href: '/reports/activity', label: 'Activity Report', exact: true },
          { href: '/reports/asset-report', label: 'Asset Report', exact: true },
          { href: '/reports/spare-parts', label: 'Spare Parts Report', exact: true },
          { href: '/reports/depreciation', label: 'Depreciation', exact: true },
          { href: '/reports/inventory', label: 'Inventory Report', exact: true },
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
  const [loadingSession, setLoadingSession] = useState(true);
  const sessionRef = useRef<AuthSession | null>(initialSession);
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());
  const [mounted, setMounted] = useState(false);
  const { t, language } = useLanguage();
  const { settings: appSettings } = useAppSettings();
  const { hasAccess, isAdmin, role, permissions, loading: roleLoading } = useRole();
  const { toast } = useToast();
  const router = useRouter();

  // Filter sidebar navigation groups based on permissions
  const filteredNavGroups = navGroups.map(group => {
    const filteredItems = group.items.map(item => {
      if (item.subItems) {
        const filteredSubs = item.subItems.filter(sub => hasAccess(item.label, sub.href));
        if (filteredSubs.length === 0) return null;
        return { ...item, subItems: filteredSubs };
      }
      return hasAccess(item.label, null) ? item : null;
    }).filter((item): item is NonNullable<typeof item> => item !== null);

    return { ...group, items: filteredItems };
  }).filter(group => group.items.length > 0);

  // Route protection logic
  useEffect(() => {
    if (!mounted) return;

    // Allow auth-related, settings, help, public pages, etc.
    const bypassRoutes = ['/login', '/unauthorized'];
    if (bypassRoutes.includes(pathname)) return;

    // Do not run route protection if we are still verifying/loading the session
    if (loadingSession) return;

    // If there is no active session and the page is not bypassed, redirect to login
    if (!session) {
      router.push('/login');
      return;
    }

    // Wait for role data to finish loading before enforcing access
    if (roleLoading) return;

    // If role hasn't been determined yet, don't enforce (still initializing)
    if (!role) return;

    // Admin has access to everything
    if (isAdmin) return;

    // Check if the path corresponds to any item in our navGroups
    let pathFoundInNav = false;
    let isPathAllowed = false;

    for (const group of navGroups) {
      for (const item of group.items) {
        if (item.subItems) {
          for (const sub of item.subItems) {
            const match = sub.exact ? pathname === sub.href : pathname.startsWith(sub.href);
            if (match) {
              pathFoundInNav = true;
              if (hasAccess(item.label, sub.href)) {
                isPathAllowed = true;
              }
              break;
            }
          }
        } else if (item.href) {
          const match = pathname.startsWith(item.href);
          if (match) {
            pathFoundInNav = true;
            if (hasAccess(item.label, null)) {
              isPathAllowed = true;
            }
            break;
          }
        }
        if (pathFoundInNav) break;
      }
      if (pathFoundInNav) break;
    }

    if (pathname.startsWith('/settings')) {
      pathFoundInNav = true;
      isPathAllowed = false; // non-admins have no access to settings at all
    }

    if (pathFoundInNav && !isPathAllowed) {
      // Find the first allowed route to redirect to
      let fallbackRoute = '/';
      outer:
      for (const group of navGroups) {
        for (const item of group.items) {
          if (item.subItems) {
            for (const sub of item.subItems) {
              if (hasAccess(item.label, sub.href)) {
                fallbackRoute = sub.href;
                break outer;
              }
            }
          } else if (item.href && hasAccess(item.label, null)) {
            fallbackRoute = item.href;
            break outer;
          }
        }
      }

      // Only redirect if we're not already on the fallback route
      if (pathname !== fallbackRoute) {
        router.push(fallbackRoute);
      }
      
      if (pathname !== '/') {
        toast({
          title: t('Access Denied'),
          description: t("You don't have permission to access this page."),
          variant: 'destructive',
        });
      }
    }
  }, [pathname, mounted, session, loadingSession, roleLoading, role, isAdmin, hasAccess, router, t, toast]);
  
  useEffect(() => {
    setMounted(true);
    const getSession = async () => {
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        sessionRef.current = currentSession;
        setSession(currentSession);
      } catch (err) {
        console.error('Error fetching session:', err);
      } finally {
        setLoadingSession(false);
      }
    };
    getSession();
 
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      sessionRef.current = newSession;
      setSession(newSession);
      setLoadingSession(false);
    });
 
    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, []);
 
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
 
  if (!mounted) return null;
 
  return (
    <div className="flex min-h-screen w-full bg-white" suppressHydrationWarning>
      <Sidebar collapsible="icon" className="border-none bg-slate-50/50" suppressHydrationWarning>
        <SidebarHeader className="h-24 sm:h-28 flex items-center justify-center border-b border-slate-100/70 mb-2 px-3">
            <Link href="/" className="flex items-center gap-3.5 group px-1">
              {appSettings?.logo_url ? (
                <div className="size-12 sm:size-[52px] rounded-2xl flex-shrink-0 group-hover:scale-105 transition-transform duration-300 flex items-center justify-center">
                  <img src={appSettings.logo_url} alt="Logo" className="h-full w-full object-contain" />
                </div>
              ) : (
                <div className="size-12 sm:size-[52px] rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform duration-300 flex-shrink-0">
                  <Cpu className="h-6 w-6 text-white/90 animate-in zoom-in duration-700" />
                </div>
              )}
              <div className="flex flex-col group-data-[collapsible=icon]:hidden">
                <span className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-tight">{(language === 'lo' && appSettings?.app_name_lo) ? appSettings.app_name_lo : (appSettings?.app_name || 'ISA SYSTEM')}</span>
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider mt-0.5">{(language === 'lo' && appSettings?.app_subtitle_lo) ? appSettings.app_subtitle_lo : (appSettings?.app_subtitle || 'Enterprise')}</span>
              </div>
            </Link>
        </SidebarHeader>
        <SidebarContent className="px-3 pb-4 gap-1">
          {filteredNavGroups.map((group) => {
            let groupLabel = group.group;
            let showLabel = true;

            if (group.group === 'Intelligence') {
              groupLabel = appSettings?.label_intelligence || 'Intelligence';
              showLabel = appSettings?.show_intelligence ?? true;
            } else if (group.group === 'Inventory') {
              groupLabel = appSettings?.label_inventory || 'Inventory';
              showLabel = appSettings?.show_inventory ?? true;
            } else if (group.group === 'Operational Flow') {
              groupLabel = appSettings?.label_operational_flow || 'Operational Flow';
              showLabel = appSettings?.show_operational_flow ?? true;
            } else if (group.group === 'System Governance') {
              groupLabel = appSettings?.label_system_governance || 'System Governance';
              showLabel = appSettings?.show_system_governance ?? true;
            }

            return (
              <SidebarGroup key={group.group} className="py-0.5">
                {showLabel && (
                  <SidebarGroupLabel className="px-4 text-[9px] font-black uppercase tracking-[0.25em] text-slate-400 mb-0.5 mt-0.5 group-data-[collapsible=icon]:hidden">
                    {t(groupLabel)}
                  </SidebarGroupLabel>
                )}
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
                                  tooltip={t(item.label)} 
                                  isActive={isItemActive}
                                  className={cn(
                                    "h-10 px-4 rounded-xl transition-all duration-300",
                                    isItemActive 
                                      ? "!text-white hover:!text-white font-bold !bg-gradient-to-r !from-blue-600 !to-blue-500 shadow-md shadow-blue-500/25 data-[active=true]:!text-white data-[active=true]:!bg-blue-600 data-[active=true]:hover:!text-white" 
                                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-100/60"
                                  )}
                                >
                                  <item.icon className={cn("size-5 transition-transform duration-300", isItemActive ? "!text-white" : "text-slate-400 group-hover/collapsible:scale-110")} />
                                  <span className={cn("text-[14px]", isItemActive ? "!text-white font-bold" : "")}>{t(item.label)}</span>
                                  <ChevronDown className={cn(
                                    "ml-auto h-3.5 w-3.5 shrink-0 transition-transform duration-300",
                                    isItemActive ? "!text-white" : "opacity-40 text-slate-400",
                                    isOpen && "rotate-180"
                                  )} />
                                </SidebarMenuButton>
                              </CollapsibleTrigger>
                              <CollapsibleContent>
                                <SidebarMenuSub className="ml-[18px] pl-0 border-none space-y-1 mt-1 relative gap-0">
                                  {item.subItems.map((subItem, subIndex) => {
                                    const isSubActive = isActive(subItem.href, (subItem as any).exact);
                                    const isLast = subIndex === item.subItems!.length - 1;
                                    return (
                                      <SidebarMenuSubItem key={subItem.href} className="relative pl-6 py-0.5">
                                        {/* Curved Branch Line System */}
                                        <div className="absolute left-0 top-0 w-4 h-[18px] border-l border-b border-slate-200 rounded-bl-xl" />
                                        
                                        {/* Vertical line continuation for next items */}
                                        {!isLast && (
                                          <div className="absolute left-0 top-[18px] bottom-[-4px] w-px bg-slate-200" />
                                        )}
                                        
                                        <SidebarMenuSubButton asChild isActive={isSubActive} className={cn(
                                          "h-9 rounded-xl transition-all duration-300 relative px-4 w-full justify-start",
                                          isSubActive 
                                            ? "!text-blue-600 data-[active=true]:!text-blue-600 font-bold bg-slate-100/80 shadow-sm" 
                                            : "text-slate-400 hover:text-slate-900 hover:bg-slate-100/50"
                                        )}>
                                          <Link href={subItem.href} onClick={() => setOpenMobile(false)}>
                                            <span className={cn("text-[13px] tracking-tight", isSubActive ? "!text-blue-600 font-bold" : "text-slate-400")}>
                                              {t(subItem.label)}
                                            </span>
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
                            tooltip={t(item.label)}
                            className={cn(
                               "h-10 px-4 rounded-xl transition-all duration-300",
                              isItemActive 
                                ? "!text-white hover:!text-white font-bold !bg-gradient-to-r !from-blue-600 !to-blue-500 shadow-md shadow-blue-500/25 data-[active=true]:!text-white data-[active=true]:!bg-blue-600 data-[active=true]:hover:!text-white" 
                                : "text-slate-500 hover:text-slate-900 hover:bg-slate-100/60"
                            )}
                          >
                            <Link href={item.href!} onClick={() => setOpenMobile(false)}>
                              <item.icon className={cn("size-5 transition-transform duration-300", isItemActive ? "!text-white" : "text-slate-400")} />
                              <span className={cn("text-[14px]", isItemActive ? "!text-white font-bold" : "")}>{t(item.label)}</span>
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroup>
              );
            })}
        </SidebarContent>
        <div className="mt-auto p-4 border-t border-slate-50 group-data-[collapsible=icon]:hidden">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild className="h-10 px-4 text-slate-400 hover:text-slate-900 transition-all duration-200">
                <Link href="#" onClick={() => setOpenMobile(false)}>
                  <HelpCircle className="size-5" />
                  <span className="text-[13px] font-medium">{t('Support Center')}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </div>
      </Sidebar>
 
      <div className="flex flex-1 flex-col overflow-hidden h-screen bg-white min-w-0">
        <Header session={session} />
        <SidebarInset className="flex-1 min-h-0 min-w-0 overflow-y-auto bg-[#F8FAFC] rounded-tl-[2.5rem] shadow-[inset_0_2px_10px_rgba(0,0,0,0.03)] border-t border-l border-slate-200/60">
          {!isAdmin && role === 'user' && (!permissions || permissions.length === 0) ? (
            <div className="flex flex-col items-center justify-center min-h-[70vh] p-8 text-center select-none">
              <div className="h-16 w-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mb-4 text-amber-600 shadow-sm">
                <Lock className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-800 mb-2">
                {t('No Menu Access Assigned')}
              </h2>
              <p className="text-sm text-slate-500 max-w-md leading-relaxed">
                {t('Your account is active, but an ERP Administrator has not assigned menu access to your role yet. Please contact the administrator.')}
              </p>
            </div>
          ) : (
            children
          )}
        </SidebarInset>
      </div>
    </div>
  );
}