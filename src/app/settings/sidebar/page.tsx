import { SidebarSettingsForm } from '@/components/SidebarSettingsForm';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export default function SidebarSettingsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sidebar Navigation Groups</CardTitle>
      </CardHeader>
      <CardContent>
        <SidebarSettingsForm />
      </CardContent>
    </Card>
  );
}
