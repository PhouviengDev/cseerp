import * as fs from 'fs';
import * as path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppRole, DEFAULT_ROLE_PERMISSIONS } from './rbac-defaults';

export interface UserRoleRecord {
  id: string;
  user_id: string;
  email: string;
  username?: string;
  display_name: string;
  role: AppRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RolePermissionRecord {
  menu_key: string;
  sub_menu_href: string | null;
  can_access: boolean;
}

/**
 * Dynamically resolves the Supabase Admin client using the service_role key.
 * Can hot-reload from .env.local if not yet set in process.env.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://spb-hisa.cselao.la';
  let supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseServiceKey || supabaseServiceKey.trim().length < 20) {
    try {
      const envPath = path.join(process.cwd(), '.env.local');
      if (fs.existsSync(envPath)) {
        const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
        for (const line of lines) {
          const match = line.match(/^SUPABASE_SERVICE_ROLE_KEY\s*=\s*["']?([^"'\r\n]+)["']?/);
          if (match && match[1]) {
            supabaseServiceKey = match[1].trim();
            break;
          }
        }
      }
    } catch {}
  }

  const DEFAULT_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpYXQiOjE3Njc3NDkwNzMsImV4cCI6MTg5MzQ1NjAwMCwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlzcyI6InN1cGFiYXNlIn0.Gw396AhRNm47GtM9H41Uk2LfheZltd8jSfPZQTcAP0E';
  const keyToUse = supabaseServiceKey || DEFAULT_SERVICE_ROLE_KEY;
  if (supabaseUrl && keyToUse) {
    return createClient(supabaseUrl, keyToUse.trim(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return null;
}

export const RbacService = {
  /**
   * Returns all users from Supabase PostgreSQL user_roles table
   */
  async getAllUsers(): Promise<UserRoleRecord[]> {
    const admin = getSupabaseAdmin();
    if (!admin) return [];

    try {
      const { data, error } = await admin
        .from('user_roles')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error fetching users from Supabase:', error);
        return [];
      }
      return (data || []) as UserRoleRecord[];
    } catch (err) {
      console.error('Failed to query user_roles in Supabase:', err);
      return [];
    }
  },

  /**
   * Retrieves single user by UUID, email, or username from Supabase
   */
  async getUser(identifier: string): Promise<UserRoleRecord | null> {
    const admin = getSupabaseAdmin();
    if (!admin) return null;

    const cleanId = identifier.trim().toLowerCase();
    try {
      const { data, error } = await admin
        .from('user_roles')
        .select('*')
        .or(`user_id.eq.${identifier},email.eq.${cleanId},username.eq.${identifier.toUpperCase()}`)
        .maybeSingle();

      if (error) {
        console.warn('Error fetching user from Supabase:', error);
        return null;
      }
      return data as UserRoleRecord | null;
    } catch (err) {
      console.error('Failed to query user in Supabase:', err);
      return null;
    }
  },

  /**
   * Enrolls a user into the ERP RBAC system in Supabase
   */
  async enrollUser(params: {
    userId?: string;
    email: string;
    username?: string;
    displayName?: string;
    role?: AppRole;
  }): Promise<UserRoleRecord> {
    const admin = getSupabaseAdmin();
    const email = params.email.trim().toLowerCase();
    const username = (params.username || '').trim().toUpperCase();
    const displayName = params.displayName || username || email;

    const initialAdmins = (process.env.INITIAL_ADMIN_USERS || 'CSE173,CSE891,phouvieng.k@csenergy.la,bouala.c@csenergy.la,admin@csenergy.la')
      .split(',')
      .map(s => s.trim().toLowerCase());

    const isExplicitAdmin = 
      initialAdmins.includes(username.toLowerCase()) || 
      initialAdmins.includes(email.toLowerCase()) ||
      params.role === 'admin';

    let role: AppRole = isExplicitAdmin ? 'admin' : (params.role || 'user');

    if (admin) {
      try {
        // Check if user already exists
        const { data: existing } = await admin
          .from('user_roles')
          .select('*')
          .or(`email.eq.${email},username.eq.${username}`)
          .maybeSingle();

        if (existing) {
          const updatePayload: any = { updated_at: new Date().toISOString() };
          let needsUpdate = false;

          if (isExplicitAdmin && existing.role !== 'admin') {
            updatePayload.role = 'admin';
            needsUpdate = true;
          }
          if (params.userId && existing.user_id !== params.userId) {
            updatePayload.user_id = params.userId;
            needsUpdate = true;
          }
          if (displayName && existing.display_name !== displayName) {
            updatePayload.display_name = displayName;
            needsUpdate = true;
          }
          if (username && (!existing.username || existing.username !== username)) {
            updatePayload.username = username;
            needsUpdate = true;
          }

          if (needsUpdate) {
            const { data: updated } = await admin
              .from('user_roles')
              .update(updatePayload)
              .eq('id', existing.id)
              .select()
              .single();
            return (updated || existing) as UserRoleRecord;
          }
          return existing as UserRoleRecord;
        }

        const newRow = {
          user_id: params.userId || `uid_${Date.now()}`,
          email,
          username,
          display_name: displayName,
          role,
          is_active: true,
        };

        const { data: inserted, error } = await admin
          .from('user_roles')
          .insert(newRow)
          .select()
          .single();

        if (!error && inserted) {
          return inserted as UserRoleRecord;
        }
      } catch (e) {
        console.error('Supabase enrollUser error:', e);
      }
    }

    return {
      id: `usr_${Date.now()}`,
      user_id: params.userId || `uid_${Date.now()}`,
      email,
      username,
      display_name: displayName,
      role,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  },

  /**
   * Updates a user's role in Supabase PostgreSQL
   */
  async updateUserRole(identifier: string, newRole: AppRole): Promise<UserRoleRecord | null> {
    const admin = getSupabaseAdmin();
    if (!admin) return null;

    try {
      const { data, error } = await admin
        .from('user_roles')
        .update({ role: newRole, updated_at: new Date().toISOString() })
        .or(`id.eq.${identifier},user_id.eq.${identifier},email.eq.${identifier.toLowerCase()}`)
        .select()
        .maybeSingle();

      if (error) {
        console.error('Error updating user role in Supabase:', error);
        return null;
      }
      return data as UserRoleRecord;
    } catch (err) {
      console.error('Failed to update user role in Supabase:', err);
      return null;
    }
  },

  /**
   * Toggles active / inactive status in Supabase PostgreSQL
   */
  async toggleUserActive(identifier: string, isActive?: boolean): Promise<UserRoleRecord | null> {
    const admin = getSupabaseAdmin();
    if (!admin) return null;

    try {
      const currentUser = await this.getUser(identifier);
      const newActive = isActive !== undefined ? isActive : !currentUser?.is_active;

      const { data, error } = await admin
        .from('user_roles')
        .update({ is_active: newActive, updated_at: new Date().toISOString() })
        .or(`id.eq.${identifier},user_id.eq.${identifier},email.eq.${identifier.toLowerCase()}`)
        .select()
        .maybeSingle();

      if (error) {
        console.error('Error toggling user active in Supabase:', error);
        return null;
      }
      return data as UserRoleRecord;
    } catch (err) {
      console.error('Failed to toggle active in Supabase:', err);
      return null;
    }
  },

  /**
   * Removes user from Supabase PostgreSQL user_roles table
   */
  async deleteUser(identifier: string): Promise<boolean> {
    const admin = getSupabaseAdmin();
    if (!admin) return false;

    try {
      const { error } = await admin
        .from('user_roles')
        .delete()
        .or(`id.eq.${identifier},user_id.eq.${identifier},email.eq.${identifier.toLowerCase()}`);

      if (error) {
        console.error('Error deleting user from Supabase:', error);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Failed to delete user in Supabase:', err);
      return false;
    }
  },

  /**
   * Gets accessible permissions for a role from Supabase PostgreSQL
   */
  async getRolePermissions(role: AppRole): Promise<RolePermissionRecord[]> {
    if (role === 'admin') return [];

    const admin = getSupabaseAdmin();
    if (admin) {
      try {
        const { data, error } = await admin
          .from('role_permissions')
          .select('menu_key, sub_menu_href, can_access')
          .eq('role', role)
          .eq('can_access', true);

        if (!error && data) {
          return data as RolePermissionRecord[];
        }
      } catch (err) {
        console.error('Error fetching role_permissions from Supabase:', err);
      }
    }

    return DEFAULT_ROLE_PERMISSIONS[role]?.map(d => ({ ...d, can_access: true })) || [];
  },

  /**
   * Saves permissions for a role in Supabase PostgreSQL role_permissions table
   */
  async saveRolePermissions(role: AppRole, permissions: RolePermissionRecord[]): Promise<boolean> {
    const admin = getSupabaseAdmin();
    if (!admin) return false;

    try {
      // 1. Clear existing permissions for this role
      await admin.from('role_permissions').delete().eq('role', role);

      // 2. Insert new permissions if any
      if (permissions.length > 0) {
        const rows = permissions.map(p => ({
          role,
          menu_key: p.menu_key,
          sub_menu_href: p.sub_menu_href || null,
          can_access: p.can_access,
        }));
        const { error } = await admin.from('role_permissions').insert(rows);
        if (error) {
          console.error('Error inserting role_permissions into Supabase:', error);
          return false;
        }
      }
      return true;
    } catch (err) {
      console.error('Failed to save role_permissions in Supabase:', err);
      return false;
    }
  }
};
