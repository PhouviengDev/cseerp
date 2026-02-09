'use client';

import { EmailNotificationsForm } from '@/components/EmailNotificationsForm';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export default function EmailNotificationsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Email Notifications</CardTitle>
      </CardHeader>
      <CardContent>
        <EmailNotificationsForm />
      </CardContent>
    </Card>
  );
}
