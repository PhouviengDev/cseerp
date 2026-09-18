import { NextResponse } from 'next/server';
import { RbacService } from '@/lib/rbac-service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const identifier = searchParams.get('id') || searchParams.get('email') || searchParams.get('username') || '';

    if (!identifier) {
      return NextResponse.json({ success: false, error: 'Identifier is required.' }, { status: 400 });
    }

    const user = await RbacService.getUser(identifier);
    if (!user) {
      return NextResponse.json({
        success: true,
        user: null,
        role: 'user',
        isAdmin: false,
        permissions: [],
      });
    }

    const permissions = await RbacService.getRolePermissions(user.role);

    return NextResponse.json({
      success: true,
      user,
      role: user.role,
      isAdmin: user.role === 'admin',
      is_active: user.is_active,
      permissions,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
