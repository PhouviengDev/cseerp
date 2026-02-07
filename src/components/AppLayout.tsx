'use client';

import { AuthSession } from '@supabase/supabase-js';
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  Boxes,
  FilePlus2,
  FileOutput,
  FileSymlink,
  History,
  Replace,
  FileText,
  ChevronDown,
  ArrowRightLeft,
  ShoppingCart,
  FileStack,
  Users,
  FlaskConical,
  Archive,
  Database,
} from 'lucide-react';
import { Header } from './Header';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import { cn } from '@/lib/utils';

interface AppLayoutProps {
  session: AuthSession | null;
  children: React.ReactNode;
}

export function AppLayout({ session, children }: AppLayoutProps) {
  const pathname = usePathname();
  const isActive = (path: string) => pathname === path;
  const isSubMenuActive = (path: string) => pathname.startsWith(path);
  const [isReportsOpen, setReportsOpen] = useState(isSubMenuActive('/reports'));
  const [isTransactionsOpen, setTransactionsOpen] = useState(
    isSubMenuActive('/receive') || isSubMenuActive('/issue')
  );
  const [isPurchasingOpen, setPurchasingOpen] = useState(
    isSubMenuActive('/requests') || isSubMenuActive('/order') || isSubMenuActive('/suppliers')
  );
  const [isDataManageOpen, setDataManageOpen] = useState(isSubMenuActive('/data-manage'));
  const [isTypesOpen, setTypesOpen] = useState(isSubMenuActive('/data-manage/types'));
  const [isAssetOpen, setAssetOpen] = useState(isSubMenuActive('/asset'));


  return (
    <div className="flex min-h-screen w-full">
      <Sidebar>
        <SidebarRail />
        <SidebarHeader className="border-b p-0">
          <h2 className="flex h-14 items-center justify-center text-lg font-semibold">ISA</h2>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={isActive('/')}
                tooltip={{ children: 'Dashboard' }}
              >
                <Link href="/">
                  <LayoutDashboard />
                  <span>Dashboard</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={isActive('/catalog')}
                tooltip={{ children: 'Spare Part' }}
              >
                <Link href="/catalog">
                  <Boxes />
                  <span>Spare Part</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={isActive('/inventory')}
                tooltip={{ children: 'Inventory' }}
              >
                <Link href="/inventory">
                  <FlaskConical />
                  <span>Inventory</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <Collapsible open={isAssetOpen} onOpenChange={setAssetOpen} asChild>
                <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                        tooltip={{ children: 'Asset' }}
                        isActive={isSubMenuActive('/asset')}
                        className='justify-between'
                        >
                        <div className='flex items-center gap-2'>
                            <Archive />
                            <span>Asset</span>
                        </div>
                        <ChevronDown className={cn('h-4 w-4 transition-transform', isAssetOpen && 'rotate-180')} />
                        </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <SidebarMenuSub>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/asset')}>
                            <Link href="/asset">
                                All Assets
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/asset/products')}>
                            <Link href="/asset/products">
                                Products
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                         <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/asset/accessories')}>
                            <Link href="/asset/accessories">
                                Accessories
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                         <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/asset/consumables')}>
                            <Link href="/asset/consumables">
                                Consumables
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                         <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/asset/components')}>
                            <Link href="/asset/components">
                                Components
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                         <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/asset/licenses')}>
                            <Link href="/asset/licenses">
                                Licenses
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/asset/maintenances')}>
                            <Link href="/asset/maintenances">
                                Maintenances
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/asset/bulk-checkout')}>
                            <Link href="/asset/bulk-checkout">
                                Bulk Checkout Assets
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                         <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/asset/bulk-checkin')}>
                            <Link href="/asset/bulk-checkin">
                                Bulk Checkin Assets
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        </SidebarMenuSub>
                    </CollapsibleContent>
                </SidebarMenuItem>
             </Collapsible>

            <Collapsible open={isTransactionsOpen} onOpenChange={setTransactionsOpen} asChild>
                <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                        tooltip={{ children: 'Transactions' }}
                        isActive={isSubMenuActive('/receive') || isSubMenuActive('/issue')}
                        className='justify-between'
                        >
                        <div className='flex items-center gap-2'>
                            <ArrowRightLeft />
                            <span>Transactions</span>
                        </div>
                        <ChevronDown className={cn('h-4 w-4 transition-transform', isTransactionsOpen && 'rotate-180')} />
                        </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <SidebarMenuSub>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/receive')}>
                            <Link href="/receive">
                                Receive
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/issue')}>
                            <Link href="/issue">
                                Issue
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        </SidebarMenuSub>
                    </CollapsibleContent>
                </SidebarMenuItem>
             </Collapsible>

            <Collapsible open={isPurchasingOpen} onOpenChange={setPurchasingOpen} asChild>
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton
                    tooltip={{ children: 'Purchasing' }}
                    isActive={isSubMenuActive('/requests') || isSubMenuActive('/order') || isSubMenuActive('/suppliers')}
                    className="justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <ShoppingCart />
                      <span>Purchasing</span>
                    </div>
                    <ChevronDown className={cn('h-4 w-4 transition-transform', isPurchasingOpen && 'rotate-180')} />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild isActive={isActive('/requests')}>
                        <Link href="/requests">
                          Purchase Requests
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild isActive={isActive('/order')}>
                        <Link href="/order">
                          Purchase Orders
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                     <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild isActive={isActive('/suppliers')}>
                        <Link href="/suppliers">
                          Suppliers
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
            
            <SidebarSeparator />

            <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive('/movement')} tooltip={{ children: 'Movement' }}>
                    <Link href="/movement">
                        <History />
                        <span>Movement</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={isActive('/transfer')} tooltip={{ children: 'Transfer' }}>
                <Link href="/transfer">
                  <Replace />
                  <span>Transfer</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <Collapsible open={isDataManageOpen} onOpenChange={setDataManageOpen} asChild>
                <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                        tooltip={{ children: 'Data Management' }}
                        isActive={isSubMenuActive('/data-manage')}
                        className='justify-between'
                        >
                        <div className='flex items-center gap-2'>
                            <Database />
                            <span>Data Manage</span>
                        </div>
                        <ChevronDown className={cn('h-4 w-4 transition-transform', isDataManageOpen && 'rotate-180')} />
                        </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <SidebarMenuSub>
                        <Collapsible open={isTypesOpen} onOpenChange={setTypesOpen} asChild>
                            <SidebarMenuItem className="ml-0 pl-0">
                              <CollapsibleTrigger asChild>
                                  <SidebarMenuSubButton isActive={isSubMenuActive('/data-manage/types')} className='justify-between w-full'>
                                    <span>Types</span>
                                    <ChevronDown className={cn('h-4 w-4 transition-transform', isTypesOpen && 'rotate-180')} />
                                  </SidebarMenuSubButton>
                              </CollapsibleTrigger>
                              <CollapsibleContent>
                                  <SidebarMenuSub>
                                      <SidebarMenuSubItem>
                                          <SidebarMenuSubButton asChild isActive={isActive('/data-manage/types/s-types')}>
                                            <Link href="/data-manage/types/s-types">S-Types</Link>
                                          </SidebarMenuSubButton>
                                      </SidebarMenuSubItem>
                                       <SidebarMenuSubItem>
                                          <SidebarMenuSubButton asChild isActive={isActive('/data-manage/types/i-types')}>
                                            <Link href="/data-manage/types/i-types">I-Types</Link>
                                          </SidebarMenuSubButton>
                                      </SidebarMenuSubItem>
                                       <SidebarMenuSubItem>
                                          <SidebarMenuSubButton asChild isActive={isActive('/data-manage/types/a-types')}>
                                            <Link href="/data-manage/types/a-types">A-Types</Link>
                                          </SidebarMenuSubButton>
                                      </SidebarMenuSubItem>
                                  </SidebarMenuSub>
                              </CollapsibleContent>
                            </SidebarMenuItem>
                          </Collapsible>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/categories')}>
                            <Link href="/data-manage/categories">
                                Categories
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/groups')}>
                            <Link href="/data-manage/groups">
                                Groups
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/locations')}>
                            <Link href="/data-manage/locations">
                                Locations
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/departments')}>
                            <Link href="/data-manage/departments">
                                Departments
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/employees')}>
                            <Link href="/data-manage/employees">
                                Employees
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/suppliers')}>
                            <Link href="/data-manage/suppliers">
                                Suppliers
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/manufacturers')}>
                            <Link href="/data-manage/manufacturers">
                                Manufacturers
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/statuses')}>
                            <Link href="/data-manage/statuses">
                                Statuses
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/depreciations')}>
                            <Link href="/data-manage/depreciations">
                                Depreciations
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/kits')}>
                            <Link href="/data-manage/kits">
                                Kits
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/picklist-checkout')}>
                            <Link href="/data-manage/picklist-checkout">
                                Picklist Checkout
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                         <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/data-manage/recycle-bin')}>
                            <Link href="/data-manage/recycle-bin">
                                Recycle Bin
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        </SidebarMenuSub>
                    </CollapsibleContent>
                </SidebarMenuItem>
             </Collapsible>
            
            <SidebarSeparator />

             <Collapsible open={isReportsOpen} onOpenChange={setReportsOpen} asChild>
                <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                        tooltip={{ children: 'Reports' }}
                        isActive={isSubMenuActive('/reports')}
                        className='justify-between'
                        >
                        <div className='flex items-center gap-2'>
                            <FileText />
                            <span>Reports</span>
                        </div>
                        <ChevronDown className={cn('h-4 w-4 transition-transform', isReportsOpen && 'rotate-180')} />
                        </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <SidebarMenuSub>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/reports/purchasing-list')}>
                            <Link href="/reports/purchasing-list">
                                Purchasing
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/reports/monthly-report')}>
                            <Link href="/reports/monthly-report">
                                Monthly Report
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/reports/received-list')}>
                            <Link href="/reports/received-list">
                                Received Report
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/reports/issued-list')}>
                            <Link href="/reports/issued-list">
                                Issued Report
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        </SidebarMenuSub>
                    </CollapsibleContent>
                </SidebarMenuItem>
             </Collapsible>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>

      <div className="flex flex-col flex-1">
        <Header session={session} />
        <SidebarInset>{children}</SidebarInset>
      </div>
    </div>
  );
}
