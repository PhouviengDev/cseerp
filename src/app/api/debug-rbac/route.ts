import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import * as fs from 'fs';
import * as path from 'path';

export async function GET() {
  try {
    // Check user_roles table
    const { data: roles, error: rolesError } = await (supabase as any)
      .from('user_roles')
      .select('*');

    // Get current auth session from server side
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();

    const debugInfo = {
      timestamp: new Date().toISOString(),
      roles,
      rolesError,
      session: session ? {
        id: session.user.id,
        email: session.user.email,
      } : null,
      sessionError,
    };

    const filePath = path.join(process.cwd(), 'debug_user_roles.json');
    fs.writeFileSync(filePath, JSON.stringify(debugInfo, null, 2));

    return NextResponse.json({ success: true, debugInfo });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message });
  }
}
