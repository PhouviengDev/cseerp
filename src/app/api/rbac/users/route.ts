import { NextResponse } from 'next/server';
import { RbacService } from '@/lib/rbac-service';
import { AppRole } from '@/lib/rbac-defaults';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const users = await RbacService.getAllUsers();
    return NextResponse.json({ success: true, users });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, username, displayName, role } = body;

    if (!email && !username) {
      return NextResponse.json({ success: false, error: 'Email or User Name is required.' }, { status: 400 });
    }

    const user = await RbacService.enrollUser({
      email: email || `${username.toLowerCase()}@csenergy.la`,
      username,
      displayName,
      role: (role as AppRole) || 'user',
    });

    return NextResponse.json({ success: true, user });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, role, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'User identifier is required.' }, { status: 400 });
    }

    let updatedUser = null;

    if (role) {
      updatedUser = await RbacService.updateUserRole(id, role as AppRole);
    }

    if (is_active !== undefined) {
      updatedUser = await RbacService.toggleUserActive(id, is_active);
    }

    if (!updatedUser) {
      return NextResponse.json({ success: false, error: 'User not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'User identifier is required.' }, { status: 400 });
    }

    const success = await RbacService.deleteUser(id);
    if (!success) {
      return NextResponse.json({ success: false, error: 'User not found or could not be removed.' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
