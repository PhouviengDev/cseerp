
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
} from 'lucide-react';
import { Header } from './Header';
import { usePathname } from 'next/navigation';
import Link from 'next/link';

interface AppLayoutProps {
  session: AuthSession | null;
  children: React.ReactNode;
}

export function AppLayout({ session, children }: AppLayoutProps) {
  const pathname = usePathname();
  const isActive = (path: string) => pathname === path;

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar>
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

            <SidebarMenuItem>
              <SidebarMenuButton tooltip={{ children: 'Reports' }}>
                <FileText />
                <span>Reports</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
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
