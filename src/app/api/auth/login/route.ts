import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { RbacService } from '@/lib/rbac-service';
import { syncApiUserToSupabase, authenticateWithSupabaseFallback } from '@/lib/auth-sync';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { identifier, username, user_name, email, password } = body;
    const loginUser = (user_name || identifier || username || email || '').trim();
    const loginPass = password || '';

    if (!loginUser || !loginPass) {
      return NextResponse.json(
        { success: false, error: 'Please enter both User Name and Password.' },
        { status: 400 }
      );
    }

    const DEFAULT_LOGIN_API_URL = 'http://114.129.29.42:2024/api/login';
    const DEFAULT_LOGIN_API_KEY = 'CSE-PROJECT-CENTER';
    const DEFAULT_LOGIN_API_HEADER = 'x-api-key';
    const DEFAULT_LOGIN_PROJECT_ID = 'PR0001';
    const DEFAULT_LOGIN_DETAIL = '1';

    const loginApiUrl = process.env.LOGIN_API_URL || process.env.NEXT_PUBLIC_LOGIN_API_URL || DEFAULT_LOGIN_API_URL;
    const loginApiKey = process.env.LOGIN_API_KEY !== undefined ? process.env.LOGIN_API_KEY : DEFAULT_LOGIN_API_KEY;
    const loginApiHeader = process.env.LOGIN_API_HEADER || DEFAULT_LOGIN_API_HEADER;
    const loginProjectId = process.env.LOGIN_PROJECT_ID || DEFAULT_LOGIN_PROJECT_ID;
    const loginDetail = process.env.LOGIN_DETAIL || DEFAULT_LOGIN_DETAIL;
    let loginApiPrefix = process.env.LOGIN_API_PREFIX;
    if (loginApiPrefix === undefined) {
      loginApiPrefix = loginApiHeader.toLowerCase().includes('api-key') ? '' : 'Bearer ';
    }

    let authenticatedUser: any = null;
    let apiConnectionError: string | null = null;

    // =========================================================================
    // PRIORITY 1: Authenticate with External API
    // =========================================================================
    if (loginApiUrl) {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };

      if (loginApiKey) {
        headers[loginApiHeader] = loginApiPrefix ? `${loginApiPrefix}${loginApiKey}` : loginApiKey;
      }

      const payload = {
        project_id: body.project_id || loginProjectId,
        user_name: loginUser,
        password: loginPass,
        detail: body.detail !== undefined ? String(body.detail) : loginDetail,
      };

      let apiResponse: Response | null = null;

      try {
        // Set a 12-second timeout so remote servers have sufficient time to respond
        apiResponse = await fetch(loginApiUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          cache: 'no-store',
          signal: AbortSignal.timeout(12000),
        });

        // 502/503/504 Bad Gateway or Service Unavailable means server connection error
        if (!apiResponse.ok && [500, 502, 503, 504].includes(apiResponse.status)) {
          apiConnectionError = `External API server error: HTTP ${apiResponse.status} ${apiResponse.statusText}`;
        }
      } catch (fetchErr: any) {
        // Network offline, DNS lookup failure, connection refused, or timeout
        apiConnectionError = fetchErr.message || 'Cannot reach external login server';
        console.warn(`[Auth Priority 1] Connection error to ${loginApiUrl}:`, apiConnectionError);
      }

      // If External API responded without server/connection error:
      if (apiResponse && !apiConnectionError) {
        let data: any = {};
        try {
          data = await apiResponse.json();
        } catch {
          const text = await apiResponse.text();
          apiConnectionError = `Non-JSON response from API: ${text.slice(0, 100)}`;
        }

        if (!apiConnectionError) {
          const isCseSuccess = data?.ERROR_CODE === '00' || data?.ERROR_CODE === 0 || data?.ERROR_CODE === '0';
          const isStandardSuccess = Boolean(data?.success || data?.token || data?.access_token || data?.jwt || data?.user);
          const isDataArraySuccess = Array.isArray(data?.DATA) && data.DATA.length > 0;

          if (isCseSuccess || isStandardSuccess || isDataArraySuccess) {
            // API Login SUCCESS!
            authenticatedUser =
              (Array.isArray(data?.DATA) && data.DATA[0]) ||
              data?.DATA ||
              data?.user ||
              data?.data ||
              data;

            // Normalize email
            let targetEmail = loginUser;
            if (authenticatedUser?.EMAIL) {
              targetEmail = authenticatedUser.EMAIL;
            } else if (authenticatedUser?.email) {
              targetEmail = authenticatedUser.email;
            } else if (!loginUser.includes('@')) {
              targetEmail = `${loginUser.toLowerCase()}@csenergy.la`;
            }

            // Sync ALL information and credentials from API to Supabase Database
            const { erpUser } = await syncApiUserToSupabase({
              loginPass,
              targetEmail,
              authenticatedUser,
              loginUser,
            });

            // Check if deactivated
            if (erpUser && erpUser.is_active === false) {
              return NextResponse.json({
                success: false,
                error: 'Your account has been deactivated by an ERP Administrator. Please contact support.',
              }, { status: 403 });
            }

            return NextResponse.json({
              success: true,
              auth_mode: 'api_priority',
              email: targetEmail,
              password: loginPass,
              user: authenticatedUser,
              erpRole: erpUser?.role || 'user',
              erpUser,
            });
          } else {
            // External API is online and explicitly reported invalid credentials.
            // Check if it might be a local-only Supabase account before denying:
            const fallbackResult = await authenticateWithSupabaseFallback({ loginUser, loginPass });
            if (fallbackResult.success) {
              return NextResponse.json(fallbackResult);
            }

            const errorDesc = data?.ERROR_DESC || data?.error || data?.message || data?.msg || 'Invalid User Name or Password';
            return NextResponse.json({
              success: false,
              error: errorDesc,
              raw: data,
            }, { status: 401 });
          }
        }
      }
    }

    // =========================================================================
    // FALLBACK: When External API has a Connection Error or is Down
    // Authenticate directly with Supabase Database to preserve service availability
    // =========================================================================
    console.warn(`[Auth Fallback] Activating Supabase Database authentication. Reason: ${apiConnectionError || 'Direct Supabase login'}`);

    const fallbackResult = await authenticateWithSupabaseFallback({
      loginUser,
      loginPass,
    });

    if (fallbackResult.success) {
      return NextResponse.json({
        ...fallbackResult,
        connectionNotice: apiConnectionError 
          ? `External API offline (${apiConnectionError}). Logged in via Supabase Database.` 
          : undefined,
      });
    }

    return NextResponse.json({
      success: false,
      error: fallbackResult.error || 'Authentication failed. Please verify your credentials.',
    }, { status: fallbackResult.status || 401 });

  } catch (err: any) {
    console.error('[Auth API] Unhandled exception:', err);
    return NextResponse.json({
      success: false,
      error: err.message || 'An unexpected error occurred during login.',
    }, { status: 500 });
  }
}
