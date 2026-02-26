'use client';

import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { LogOut, Settings, User, Bell, Trash2, ArrowLeft, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { SidebarTrigger } from './ui/sidebar';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { ScrollArea } from './ui/scroll-area';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatDistanceToNow, isPast, addDays, startOfToday } from 'date-fns';
import { cn } from '@/lib/utils';

interface HeaderProps {
  session: AuthSession | null;
}

interface Notification {
  id: string;
  title: string;
  description: string;
  time: string;
  type: 'alert' | 'info' | 'warning';
}

export function Header({ session }: HeaderProps) {
  const router = useRouter();
  const [notificationList, setNotificationList] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = async () => {
    if (!session) return;
    setLoading(true);
    try {
      const today = startOfToday();
      const thirtyDaysFromNow = addDays(today, 30);

      // 1. Fetch assets due back or overdue
      const { data: assetsDue } = await supabase
        .from('asset_parts')
        .select('id, item_name, owner, expected_return_date')
        .not('owner', 'is', null)
        .not('expected_return_date', 'is', null);

      // 2. Fetch accessories due back or overdue
      const { data: accessoriesDue } = await supabase
        .from('accessories')
        .select('id, item_name, owner, expected_return_date')
        .not('owner', 'is', null)
        .not('expected_return_date', 'is', null);

      // 3. Fetch expiring licenses
      const { data: licensesExpiring } = await supabase
        .from('licenses')
        .select('id, name, expiration_date')
        .not('expiration_date', 'is', null);

      // 4. Low stock check
      const [spareRes, invRes, assetRes] = await Promise.all([
        supabase.from('spare_parts').select('item_name, remaining_quantity, minimum_quantity'),
        supabase.from('inventory_parts').select('item_name, remaining_quantity, minimum_quantity'),
        supabase.from('asset_parts').select('item_name, remaining_quantity, minimum_quantity'),
      ]);

      const newNotifications: Notification[] = [];

      // Process Assets
      assetsDue?.forEach(asset => {
        const dueDate = new Date(asset.expected_return_date);
        if (dueDate <= thirtyDaysFromNow) {
          newNotifications.push({
            id: `asset-due-${asset.id}`,
            title: isPast(dueDate) ? 'Asset Overdue' : 'Asset Due Back Soon',
            description: `Asset "${asset.item_name}" is due back from ${asset.owner} ${formatDistanceToNow(dueDate, { addSuffix: true })}.`,
            time: formatDistanceToNow(new Date(), { addSuffix: true }),
            type: isPast(dueDate) ? 'alert' : 'warning',
          });
        }
      });

      // Process Accessories
      accessoriesDue?.forEach(acc => {
        const dueDate = new Date(acc.expected_return_date);
        if (dueDate <= thirtyDaysFromNow) {
          newNotifications.push({
            id: `acc-due-${acc.id}`,
            title: isPast(dueDate) ? 'Accessory Overdue' : 'Accessory Due Back Soon',
            description: `Accessory "${acc.item_name}" is due back from ${acc.owner} ${formatDistanceToNow(dueDate, { addSuffix: true })}.`,
            time: formatDistanceToNow(new Date(), { addSuffix: true }),
            type: isPast(dueDate) ? 'alert' : 'warning',
          });
        }
      });

      // Process Licenses
      licensesExpiring?.forEach(lic => {
        const expDate = new Date(lic.expiration_date);
        if (expDate <= thirtyDaysFromNow) {
          newNotifications.push({
            id: `lic-exp-${lic.id}`,
            title: isPast(expDate) ? 'License Expired' : 'License Expiring Soon',
            description: `License "${lic.name}" ${isPast(expDate) ? 'expired' : 'expires'} ${formatDistanceToNow(expDate, { addSuffix: true })}.`,
            time: formatDistanceToNow(new Date(), { addSuffix: true }),
            type: isPast(expDate) ? 'alert' : 'warning',
          });
        }
      });

      // Process Low Stock
      const processLowStock = (data: any[] | null) => {
        data?.forEach(item => {
          if (item.minimum_quantity > 0 && item.remaining_quantity < item.minimum_quantity) {
            newNotifications.push({
              id: `low-stock-${item.item_name}`,
              title: 'Low Stock Alert',
              description: `Item "${item.item_name}" is low on stock (${item.remaining_quantity} remaining, minimum ${item.minimum_quantity}).`,
              time: formatDistanceToNow(new Date(), { addSuffix: true }),
              type: 'alert',
            });
          }
        });
      };

      processLowStock(spareRes.data);
      processLowStock(invRes.data);
      processLowStock(assetRes.data);

      setNotificationList(newNotifications.sort((a, b) => b.id.localeCompare(a.id)));
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // Refresh every 5 minutes
    const interval = setInterval(fetchNotifications, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [session]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };
  
  const getInitials = (email: string | undefined) => {
    if (!email) return 'U';
    return email.substring(0, 2).toUpperCase();
  }

  const clearAllNotifications = () => {
    setNotificationList([]);
  };

  const deleteNotification = (id: string) => {
    setNotificationList(notificationList.filter(n => n.id !== id));
  };

  return (
    <header className="flex h-14 items-center justify-between gap-4 bg-transparent px-4 lg:px-6">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="md:hidden" />
      </div>

      {session && (
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
               <Button variant="ghost" size="icon" className="relative h-8 w-8 rounded-full text-muted-foreground transition-colors hover:text-foreground">
                <Bell className="h-5 w-5" />
                {notificationList.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-full w-full bg-destructive"></span>
                    </span>
                )}
                <span className="sr-only">Notifications</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-80 md:w-96 p-0" align="end">
               <div className="flex items-center justify-between p-4 border-b">
                 <div className="flex items-center gap-2">
                    <h3 className="font-semibold">Notifications</h3>
                    {loading && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                 </div>
                 <Button variant="outline" size="sm" onClick={clearAllNotifications} disabled={notificationList.length === 0}>
                   Clear All
                 </Button>
               </div>
               <ScrollArea className="h-[300px]">
                 {notificationList.length > 0 ? (
                    notificationList.map((notification) => (
                      <div key={notification.id} className="flex items-start gap-3 p-4 border-b last:border-b-0 hover:bg-muted/50 transition-colors">
                        <div className="flex-shrink-0">
                           <span className={cn(
                             "flex h-8 w-8 items-center justify-center rounded-full",
                             notification.type === 'alert' ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
                           )}>
                             <ArrowLeft className="h-4 w-4 -rotate-45" />
                           </span>
                        </div>
                        <div className="flex-1 space-y-1">
                          <p className="text-sm font-medium">{notification.title}</p>
                          <p className="text-sm text-muted-foreground leading-snug">{notification.description}</p>
                          <p className="text-xs text-muted-foreground">{notification.time}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => deleteNotification(notification.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))
                 ) : (
                   <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                     No new notifications
                   </div>
                 )}
               </ScrollArea>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                <Avatar className="h-8 w-8">
                  <AvatarFallback>{getInitials(session.user.email)}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">
                    {session.user.email}
                  </p>
                  <p className="text-xs leading-none text-muted-foreground">
                    Admin
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <User className="mr-2 h-4 w-4" />
                <span>Profile</span>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/settings">
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>Sign Out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </header>
  );
}
