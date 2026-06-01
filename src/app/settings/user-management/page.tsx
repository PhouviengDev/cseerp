'use client';

import { UserManagementForm } from '@/components/UserManagementForm';
import { Card, CardContent } from '@/components/ui/card';

export default function UserManagementPage() {
  return (
    <Card className="p-6">
      <CardContent className="p-0">
        <UserManagementForm />
      </CardContent>
    </Card>
  );
}
