'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';

export type AppRole = 'admin' | 'manager' | 'asset' | 'audit' | 'accountant' | 'user' | 'it';

export interface RolePermission {
  menu_key: string;
  sub_menu_href: string | null;
  can_access: boolean;
}

interface UserRoleInfo {
  id: string;
  user_id: string;
  email: string;
  display_name: string;
  role: AppRole;
  is_active: boolean;
}

interface RoleContextType {
  role: AppRole | null;
  userRoleInfo: UserRoleInfo | null;
  isAdmin: boolean;
  permissions: RolePermission[];
  hasAccess: (menuKey: string, subMenuHref?: string | null) => boolean;
  loading: boolean;
  refetch: () => Promise<void>;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<AppRole | null>(null);
  const [userRoleInfo, setUserRoleInfo] = useState<UserRoleInfo | null>(null);
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [loading, setLoading] = useState(true);
  const fetchedRef = useRef(false);
  const fetchCounterRef = useRef(0);

  const fetchRoleData = useCallback(async () => {
    // Track fetch calls to ignore stale results from concurrent fetches
    const thisFetchId = ++fetchCounterRef.current;
    setLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();

      // If a newer fetch was started, abandon this one
      if (thisFetchId !== fetchCounterRef.current) return;

      if (!session?.user) {
        setRole(null);
        setUserRoleInfo(null);
        setPermissions([]);
        setLoading(false);
        return;
      }

      // Fetch user role
      const { data: roleData, error: roleError } = await (supabase as any)
        .from('user_roles')
        .select('*')
        .eq('user_id', session.user.id)
        .single();

      // If a newer fetch was started, abandon this one
      if (thisFetchId !== fetchCounterRef.current) return;

      console.log('RBAC DEBUG: user_id =', session.user.id);
      console.log('RBAC DEBUG: roleData =', roleData);
      console.log('RBAC DEBUG: roleError =', roleError);

      if (roleError || !roleData) {
        // No role assigned — treat as basic user with no permissions
        setRole(null);
        setUserRoleInfo(null);
        setPermissions([]);
        setLoading(false);
        return;
      }

      const userRole = roleData.role as AppRole;
      setRole(userRole);
      setUserRoleInfo(roleData as UserRoleInfo);

      // Admin gets full access — no need to fetch permissions
      if (userRole === 'admin') {
        setPermissions([]);
        setLoading(false);
        return;
      }

      // Fetch permissions for this role
      const { data: permData } = await (supabase as any)
        .from('role_permissions')
        .select('menu_key, sub_menu_href, can_access')
        .eq('role', userRole)
        .eq('can_access', true);

      // If a newer fetch was started, abandon this one
      if (thisFetchId !== fetchCounterRef.current) return;

      setPermissions((permData || []) as RolePermission[]);
    } catch (err) {
      console.error('Failed to fetch role data:', err);
    } finally {
      // Only set loading false if this is still the latest fetch
      if (thisFetchId === fetchCounterRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchRoleData();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        fetchCounterRef.current++; // Cancel any in-flight fetches
        setRole(null);
        setUserRoleInfo(null);
        setPermissions([]);
        setLoading(false);
      } else {
        fetchRoleData();
      }
    });

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [fetchRoleData]);

  const hasAccess = useCallback(
    (menuKey: string, subMenuHref?: string | null): boolean => {
      // Admin always has full access
      if (role === 'admin') return true;

      // No role assigned — no access
      if (!role) return false;

      // Check if there's a specific sub-menu permission
      if (subMenuHref) {
        const subPerm = permissions.find(
          (p) => p.menu_key === menuKey && p.sub_menu_href === subMenuHref
        );
        if (subPerm) return subPerm.can_access;
      }

      // Check if there's a top-level menu permission (sub_menu_href is null = full menu access)
      const menuPerm = permissions.find(
        (p) => p.menu_key === menuKey && p.sub_menu_href === null
      );
      if (menuPerm) return menuPerm.can_access;

      // If we have any sub-menu permissions for this menu, allow the parent
      if (subMenuHref === undefined || subMenuHref === null) {
        const anySubPerm = permissions.find(
          (p) => p.menu_key === menuKey && p.can_access
        );
        if (anySubPerm) return true;
      }

      return false;
    },
    [role, permissions]
  );

  const isAdmin = role === 'admin';

  return (
    <RoleContext.Provider
      value={{ role, userRoleInfo, isAdmin, permissions, hasAccess, loading, refetch: fetchRoleData }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
}
