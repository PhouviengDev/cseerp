import { NextResponse } from 'next/server';
import { RbacService } from '@/lib/rbac-service';
import { AppRole } from '@/lib/rbac-defaults';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const role = (searchParams.get('role') || 'user') as AppRole;

    const permissions = await RbacService.getRolePermissions(role);
    return NextResponse.json({ success: true, role, permissions });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { role, permissions } = body;

    if (!role) {
      return NextResponse.json({ success: false, error: 'Role is required.' }, { status: 400 });
    }

    if (!Array.isArray(permissions)) {
      return NextResponse.json({ success: false, error: 'Permissions must be an array.' }, { status: 400 });
    }

    await RbacService.saveRolePermissions(role as AppRole, permissions);
    return NextResponse.json({ success: true, message: `Permissions for ${role} updated successfully.` });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
