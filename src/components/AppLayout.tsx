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

const itemColorMap: Record<string, { bg: string, text: string, activeBg: string }> = {
  'Dashboards': { bg: 'bg-indigo-500/10', text: 'text-indigo-600', activeBg: 'bg-indigo-600' },
  'Assets': { bg: 'bg-blue-500/10', text: 'text-[#0071E3]', activeBg: 'bg-[#0071E3]' },
  'Inventory': { bg: 'bg-emerald-500/10', text: 'text-emerald-600', activeBg: 'bg-emerald-600' },
  'Spare Parts': { bg: 'bg-amber-500/10', text: 'text-amber-600', activeBg: 'bg-amber-600' },
  'Transactions': { bg: 'bg-sky-500/10', text: 'text-sky-600', activeBg: 'bg-sky-600' },
  'Purchasing': { bg: 'bg-rose-500/10', text: 'text-rose-600', activeBg: 'bg-rose-600' },
  'Site Transfer': { bg: 'bg-cyan-500/10', text: 'text-cyan-600', activeBg: 'bg-cyan-600' },
  'Data Manage': { bg: 'bg-slate-500/10', text: 'text-slate-600', activeBg: 'bg-slate-700' },
  'Reports Hub': { bg: 'bg-purple-500/10', text: 'text-purple-600', activeBg: 'bg-purple-600' },
  'Inspections': { bg: 'bg-teal-500/10', text: 'text-teal-600', activeBg: 'bg-teal-600' },
};
 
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
      <Sidebar collapsible="icon" className="!border-r-0 group-data-[side=left]:!border-r-0 !border-none bg-white shadow-none" suppressHydrationWarning>
        <SidebarHeader className="h-14 flex flex-row items-center justify-center bg-white px-4 pt-1.5 pb-0 shrink-0 !border-none !border-r-0">
            <Link href="/" className="flex items-center justify-center gap-3 group mt-1">
              {appSettings?.logo_url ? (
                <div className="h-11 w-11 min-w-11 min-h-11 rounded-xl flex-shrink-0 group-hover:scale-105 transition-transform duration-200 flex items-center justify-center overflow-hidden">
                  <img src={appSettings.logo_url} alt="Logo" className="h-full w-full object-contain" />
                </div>
              ) : (
                <div className="h-11 w-11 min-w-11 min-h-11 rounded-xl bg-gradient-to-br from-[#0071E3] to-[#005bb5] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform duration-200 flex-shrink-0 text-white">
                  <Cpu className="h-5.5 w-5.5" />
                </div>
              )}
              <div className="flex flex-col justify-center group-data-[collapsible=icon]:hidden min-w-0">
                <span className="text-[17.5px] font-bold text-slate-900 tracking-tight leading-tight truncate">
                  {(language === 'lo' && appSettings?.app_name_lo) ? appSettings.app_name_lo : (appSettings?.app_name || 'ISA SYSTEM')}
                </span>
                <span className="text-[12.5px] font-semibold text-blue-600 tracking-normal mt-0.5 truncate">
                  {(language === 'lo' && appSettings?.app_subtitle_lo) ? appSettings.app_subtitle_lo : (appSettings?.app_subtitle || 'Enterprise')}
                </span>
              </div>
            </Link>
        </SidebarHeader>
        <SidebarContent className="px-2.5 pb-4 gap-0.5 overflow-y-auto no-scrollbar scroll-smooth">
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
                  <SidebarGroupLabel className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400/80 select-none group-data-[collapsible=icon]:hidden">
                    {t(groupLabel)}
                  </SidebarGroupLabel>
                )}
                <SidebarMenu className="gap-0.5">
                    {group.items.map((item) => {
                      const hasSubItems = !!item.subItems;
                      const isSubItemActive = hasSubItems && item.subItems!.some(sub => isActive(sub.href, (sub as any).exact));
                      const isItemActive = hasSubItems ? isSubItemActive : isActive(item.href!);
                      const colors = itemColorMap[item.label] || { bg: 'bg-slate-100', text: 'text-slate-600', activeBg: 'bg-[#0071E3]' };
                      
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
                                  isActive={isSubItemActive}
                                  className={cn(
                                    "h-9 px-2.5 rounded-xl transition-all duration-150 group/btn select-none",
                                    isSubItemActive 
                                      ? "bg-black/[0.04] text-slate-900 font-semibold" 
                                      : "text-slate-600 hover:text-slate-900 hover:bg-black/[0.03]"
                                  )}
                                >
                                  <div className={cn(
                                    "h-7 w-7 rounded-[8px] flex items-center justify-center transition-all duration-150 shrink-0",
                                    isSubItemActive 
                                      ? "bg-[#0071E3] text-white shadow-xs" 
                                      : cn(colors.bg, colors.text, "group-hover/btn:scale-105")
                                  )}>
                                    <item.icon className="h-3.5 w-3.5" />
                                  </div>
                                  <span className="text-[13px] tracking-tight">{t(item.label)}</span>
                                  <ChevronDown className={cn(
                                    "ml-auto h-3 w-3 shrink-0 transition-transform duration-200 text-slate-400 group-hover/btn:text-slate-600",
                                    isOpen && "rotate-180"
                                  )} />
                                </SidebarMenuButton>
                              </CollapsibleTrigger>
                              <CollapsibleContent>
                                <SidebarMenuSub className="!mx-0 !px-0 !translate-x-0 !border-l-0 border-none flex flex-col py-0.5 space-y-0.5">
                                  {item.subItems.map((subItem) => {
                                    const isSubActive = isActive(subItem.href, (subItem as any).exact);
                                    return (
                                      <SidebarMenuSubItem key={subItem.href}>
                                        <Link 
                                          href={subItem.href} 
                                          onClick={() => setOpenMobile(false)} 
                                          className={cn(
                                            "flex items-center h-8 w-full rounded-lg transition-colors duration-150 group/sub select-none pr-2",
                                            isSubActive 
                                              ? "text-[#0071E3] font-medium" 
                                              : "text-slate-600 hover:text-slate-900 font-normal hover:bg-black/[0.02]"
                                          )}
                                        >
                                          <svg
                                            width="48"
                                            height="32"
                                            viewBox="0 0 48 32"
                                            fill="none"
                                            className={cn(
                                              "shrink-0 overflow-visible transition-colors",
                                              isSubActive ? "text-[#0071E3]" : "text-slate-300 group-hover/sub:text-slate-400"
                                            )}
                                          >
                                            <path
                                              d="M 24 -4 V 12 A 4 4 0 0 0 28 16 H 33"
                                              stroke="currentColor"
                                              strokeWidth="1.25"
                                              strokeLinecap="round"
                                            />
                                            <circle
                                              cx="35.5"
                                              cy="16"
                                              r="2.2"
                                              stroke="currentColor"
                                              strokeWidth={isSubActive ? "1.5" : "1.25"}
                                              fill="white"
                                            />
                                            {isSubActive && (
                                              <circle
                                                cx="35.5"
                                                cy="16"
                                                r="1.1"
                                                fill="currentColor"
                                              />
                                            )}
                                          </svg>
                                          <span className="text-[13px] tracking-tight truncate">
                                            {t(subItem.label)}
                                          </span>
                                        </Link>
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
                              "h-9 px-2.5 rounded-xl transition-all duration-150 group/btn select-none",
                              isItemActive 
                                ? "!bg-[#0071E3] !text-white font-medium shadow-[0_1px_3px_rgba(0,113,227,0.3)] data-[active=true]:!bg-[#0071E3] data-[active=true]:!text-white" 
                                : "text-slate-600 hover:text-slate-900 hover:bg-black/[0.03]"
                            )}
                          >
                            <Link href={item.href!} onClick={() => setOpenMobile(false)} className="flex items-center gap-2.5 w-full">
                              <div className={cn(
                                "h-7 w-7 rounded-[8px] flex items-center justify-center transition-all duration-150 shrink-0",
                                isItemActive 
                                  ? "bg-white/20 text-white" 
                                  : cn(colors.bg, colors.text, "group-hover/btn:scale-105")
                              )}>
                                <item.icon className="h-3.5 w-3.5" />
                              </div>
                              <span className="text-[13px] tracking-tight">{t(item.label)}</span>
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
        <div className="mt-auto p-2.5 border-t border-black/[0.04] group-data-[collapsible=icon]:hidden">
          <Link 
            href="#" 
            onClick={() => setOpenMobile(false)}
            className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-black/[0.03] transition-all duration-150 group text-slate-600 hover:text-slate-900"
          >
            <div className="h-7 w-7 rounded-[8px] bg-black/[0.04] flex items-center justify-center text-slate-500 group-hover:text-[#0071E3] transition-colors shrink-0">
              <HelpCircle className="h-3.5 w-3.5" />
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12px] font-medium text-slate-700 group-hover:text-slate-900 leading-tight truncate">
                  {t('Support Center')}
                </span>
                <span className="size-1.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" title="System Operational" />
              </div>
              <span className="text-[9.5px] text-slate-400 font-medium truncate mt-0.5">
                {language === 'lo' ? 'ຊ່ວຍເຫຼືອ & ແນະນຳ' : 'Help & Documentation'}
              </span>
            </div>
          </Link>
        </div>
      </Sidebar>
 
      <div className="flex flex-1 flex-col overflow-hidden h-screen bg-white min-w-0">
        <Header session={session} />
        <SidebarInset className="flex-1 min-h-0 min-w-0 overflow-y-auto !bg-[#F5F2ED] rounded-tl-[2.5rem] border-t border-l border-slate-200/70 shadow-[inset_0_2px_12px_rgba(0,0,0,0.025)]">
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