import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdmin, RbacService, UserRoleRecord } from './rbac-service';
import { supabase } from './supabase';

export interface SyncedUserProfile {
  username: string;
  fullNameLa: string;
  fullNameEn: string;
  displayName: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  branch: string;
  empId: string | number;
  rawApiData: any;
}

/**
 * Extracts and normalizes profile fields from the External API response
 */
export function extractUserProfile(apiUser: any, loginUser: string, targetEmail: string): SyncedUserProfile {
  const username = (apiUser?.USER_NAME || apiUser?.username || (!loginUser.includes('@') ? loginUser : '')).trim().toUpperCase();
  const fullNameLa = apiUser?.FULL_NAME_LA || apiUser?.fullNameLa || '';
  const fullNameEn = apiUser?.FULL_NAME_EN || apiUser?.fullNameEn || '';
  const displayName = fullNameLa || fullNameEn || apiUser?.name || username || targetEmail;
  const phone = apiUser?.MOBILE || apiUser?.phone || apiUser?.tel || '';
  const department = apiUser?.TEAM_NAME || apiUser?.SEC_NAME || apiUser?.department || '';
  const position = apiUser?.POS_NAME || apiUser?.POS_NAME_EN || apiUser?.position || '';
  const branch = apiUser?.BR_NAME || apiUser?.branch || '';
  const empId = apiUser?.EMP_ID || apiUser?.emp_id || apiUser?.id || '';

  return {
    username,
    fullNameLa,
    fullNameEn,
    displayName,
    email: targetEmail.trim().toLowerCase(),
    phone,
    department,
    position,
    branch,
    empId,
    rawApiData: apiUser,
  };
}

/**
 * Synchronizes 100% of user information and credentials from API login into Supabase:
 * 1. Supabase Auth (auth.users): Stores encrypted password and complete metadata for offline login.
 * 2. RBAC Table (public.user_roles): Stores user role, active state, username, display name, and raw data.
 * 3. Employees Table (public.employees): Links or syncs employee profile if matched.
 */
export async function syncApiUserToSupabase(params: {
  loginPass: string;
  targetEmail: string;
  authenticatedUser: any;
  loginUser: string;
}): Promise<{
  authUserId: string | null;
  erpUser: UserRoleRecord | null;
}> {
  const admin = getSupabaseAdmin();
  const profile = extractUserProfile(params.authenticatedUser, params.loginUser, params.targetEmail);

  let authUserId: string | null = null;

  if (admin) {
    try {
      // 1. Supabase Auth: Search existing user by email or username
      const { data: listData, error: listErr } = await admin.auth.admin.listUsers();
      let existingAuthUser = null;

      if (!listErr && listData?.users) {
        existingAuthUser = listData.users.find(
          (u: any) =>
            u.email?.toLowerCase() === profile.email.toLowerCase() ||
            (profile.username && u.user_metadata?.username?.toUpperCase() === profile.username)
        );
      }

      const userMetadata = {
        username: profile.username,
        full_name_la: profile.fullNameLa,
        full_name_en: profile.fullNameEn,
        display_name: profile.displayName,
        phone: profile.phone,
        department: profile.department,
        position: profile.position,
        branch: profile.branch,
        emp_id: profile.empId,
        raw_api_data: profile.rawApiData,
        last_api_login: new Date().toISOString(),
        auth_source: 'external_api',
      };

      if (existingAuthUser) {
        // Update user password and user_metadata so offline fallback password is always current
        const { data: updatedData, error: updateErr } = await admin.auth.admin.updateUserById(
          existingAuthUser.id,
          {
            password: params.loginPass,
            user_metadata: userMetadata,
            email_confirm: true,
          }
        );

        if (!updateErr && updatedData?.user) {
          authUserId = updatedData.user.id;
        } else {
          authUserId = existingAuthUser.id;
          console.warn('[AuthSync] Notice updating auth user:', updateErr?.message);
        }
      } else {
        // Create confirmed user in Supabase Auth
        const { data: createdData, error: createErr } = await admin.auth.admin.createUser({
          email: profile.email,
          password: params.loginPass,
          email_confirm: true,
          user_metadata: userMetadata,
        });

        if (!createErr && createdData?.user) {
          authUserId = createdData.user.id;
        } else {
          console.warn('[AuthSync] Notice creating auth user:', createErr?.message);
        }
      }

      // 2. Link with Employees table if applicable
      if (authUserId && (profile.username || profile.email)) {
        try {
          const filter = profile.username 
            ? `badge_number.eq.${profile.username},email.eq.${profile.email}` 
            : `email.eq.${profile.email}`;
          
          const { data: matchedEmp } = await admin
            .from('employees')
            .select('id, user_id')
            .or(filter)
            .maybeSingle();

          if (matchedEmp && !matchedEmp.user_id) {
            await admin
              .from('employees')
              .update({ user_id: authUserId, name: profile.displayName })
              .eq('id', matchedEmp.id);
          }
        } catch (empErr) {
          // Non-critical, ignore if employees table differs
        }
      }
    } catch (authErr) {
      console.error('[AuthSync] Error syncing to Supabase Auth:', authErr);
    }
  }

  // 3. Sync to public.user_roles via RbacService
  let erpUser: UserRoleRecord | null = null;
  try {
    erpUser = await RbacService.enrollUser({
      userId: authUserId || undefined,
      email: profile.email,
      username: profile.username,
      displayName: profile.displayName,
    });

    // Try updating optional extended columns if available in user_roles
    if (admin && erpUser?.id) {
      try {
        await admin
          .from('user_roles')
          .update({
            user_id: authUserId || erpUser.user_id,
            phone: profile.phone,
            department: profile.department,
            position: profile.position,
            branch: profile.branch,
            emp_id: String(profile.empId),
            raw_data: profile.rawApiData,
            updated_at: new Date().toISOString(),
          })
          .eq('id', erpUser.id);
      } catch {
        // If extended columns don't exist yet, standard enrollUser already saved core info
      }
    }
  } catch (rbacErr) {
    console.warn('[AuthSync] RBAC enrollment warning:', rbacErr);
  }

  return { authUserId, erpUser };
}

/**
 * Supabase Fallback Authentication:
 * When External API has a connection failure or is down, authenticates directly
 * against Supabase PostgreSQL database using cached credentials & profiles.
 */
export async function authenticateWithSupabaseFallback(params: {
  loginUser: string;
  loginPass: string;
}): Promise<{
  success: boolean;
  error?: string;
  session?: any;
  user?: any;
  email?: string;
  password?: string;
  erpRole?: string;
  erpUser?: UserRoleRecord | null;
  auth_mode: string;
  status: number;
}> {
  const admin = getSupabaseAdmin();
  const cleanInput = params.loginUser.trim();
  let targetEmail = cleanInput;

  // 1. Resolve user email and RBAC profile from Supabase PostgreSQL
  let userRecord: UserRoleRecord | null = null;

  if (admin) {
    try {
      const { data, error } = await admin
        .from('user_roles')
        .select('*')
        .or(`email.ilike.${cleanInput},username.ilike.${cleanInput}`)
        .maybeSingle();

      if (!error && data) {
        userRecord = data as UserRoleRecord;
        targetEmail = userRecord.email;
      }
    } catch (e) {
      console.warn('[Supabase Fallback] user_roles query failed:', e);
    }
  }

  // If still not an email format, append standard corporate domain
  if (!targetEmail.includes('@')) {
    targetEmail = `${cleanInput.toLowerCase()}@csenergy.la`;
  }

  // 2. Authenticate directly against Supabase Auth
  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email: targetEmail,
    password: params.loginPass,
  });

  if (signInError || !signInData?.user) {
    return {
      success: false,
      error: 'External authentication server is unreachable, and offline login credentials could not be verified. Please check your username and password.',
      status: 401,
      auth_mode: 'supabase_fallback_failed',
    };
  }

  // 3. Verify account active state
  if (userRecord && userRecord.is_active === false) {
    return {
      success: false,
      error: 'Your account has been deactivated by an ERP Administrator.',
      status: 403,
      auth_mode: 'supabase_fallback',
    };
  }

  // 4. Extract cached user metadata saved from previous API logins
  const meta = signInData.user.user_metadata || {};
  const cachedUser = {
    USER_NAME: meta.username || userRecord?.username || cleanInput,
    FULL_NAME_LA: meta.full_name_la || userRecord?.display_name || '',
    FULL_NAME_EN: meta.full_name_en || '',
    name: userRecord?.display_name || meta.display_name || cleanInput,
    EMAIL: targetEmail,
    MOBILE: meta.phone || '',
    TEAM_NAME: meta.department || '',
    POS_NAME: meta.position || '',
    BR_NAME: meta.branch || '',
    EMP_ID: meta.emp_id || '',
    ...(meta.raw_api_data || {}),
  };

  return {
    success: true,
    auth_mode: 'supabase_fallback',
    session: signInData.session,
    user: cachedUser,
    email: targetEmail,
    password: params.loginPass,
    erpRole: userRecord?.role || 'user',
    erpUser: userRecord,
    status: 200,
  };
}
