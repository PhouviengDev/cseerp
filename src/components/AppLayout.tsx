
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
  const isReportsActive = (path: string) => pathname.startsWith(path);
  const [isReportsOpen, setReportsOpen] = useState(isReportsActive('/reports'));

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar>
        <SidebarRail />
        <SidebarHeader className="border-b">
          <h2 className="text-lg font-semibold">S P M</h2>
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
                tooltip={{ children: 'Catalog' }}
              >
                <Link href="/catalog">
                  <Boxes />
                  <span>Catalog</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            
            <SidebarMenuItem>
              <SidebarMenuButton 
                asChild
                isActive={isActive('/receive')}
                tooltip={{ children: 'Receive' }}>
                 <Link href="/receive">
                  <FilePlus2 />
                  <span>Receive</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={isActive('/issue')}
                tooltip={{ children: 'Issue' }}
              >
                <Link href="/issue">
                  <FileOutput />
                  <span>Issue</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            
            <SidebarSeparator />

            <SidebarMenuItem>
              <SidebarMenuButton tooltip={{ children: 'Order' }}>
                <FileSymlink />
                <span>Order</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            
            <SidebarMenuItem>
              <SidebarMenuButton tooltip={{ children: 'Movement' }}>
                <History />
                <span>Movement</span>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton tooltip={{ children: 'Transfer' }}>
                <Replace />
                <span>Transfer</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            
            <SidebarSeparator />

             <Collapsible open={isReportsOpen} onOpenChange={setReportsOpen} asChild>
                <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                        tooltip={{ children: 'Reports' }}
                        isActive={isReportsActive('/reports')}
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
                                Create purchasing list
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
                                Received List
                            </Link>
                            </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={isActive('/reports/issued-list')}>
                            <Link href="/reports/issued-list">
                                Issued List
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
