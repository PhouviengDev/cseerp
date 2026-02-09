'use client';

import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { LogOut, Settings, User, Bell, Trash2, ArrowLeft } from 'lucide-react';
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
import { useState } from 'react';
import Link from 'next/link';

interface HeaderProps {
  session: AuthSession | null;
}

// Dummy data for notifications
const initialNotifications = [
  {
    id: '1',
    title: 'Accessory Due Back',
    description: 'Accessory Magsafe Charger is due back from Marcel Nitzsche today.',
    time: 'about 2 hours ago',
  },
  {
    id: '2',
    title: 'Asset Due Back',
    description: 'Asset #100018 (Galaxy S24 Ultra) is due back from Esther D. Grasty today.',
    time: 'about 2 hours ago',
  },
  {
    id: '3',
    title: 'License Expiring',
    description: 'Microsoft Office 365 license is expiring in 5 days.',
    time: '1 day ago',
  },
];


export function Header({ session }: HeaderProps) {
  const router = useRouter();
  const [notificationList, setNotificationList] = useState(initialNotifications);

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
                 <h3 className="font-semibold">Notifications</h3>
                 <Button variant="outline" size="sm" onClick={clearAllNotifications} disabled={notificationList.length === 0}>
                   Clear All
                 </Button>
               </div>
               <ScrollArea className="h-[300px]">
                 {notificationList.length > 0 ? (
                    notificationList.map((notification) => (
                      <div key={notification.id} className="flex items-start gap-3 p-4 border-b last:border-b-0">
                        <div className="flex-shrink-0">
                           <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                             <ArrowLeft className="h-4 w-4 -rotate-45" />
                           </span>
                        </div>
                        <div className="flex-1 space-y-1">
                          <p className="text-sm font-medium">{notification.title}</p>
                          <p className="text-sm text-muted-foreground">{notification.description}</p>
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
