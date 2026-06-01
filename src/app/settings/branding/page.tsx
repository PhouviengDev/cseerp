import { BrandingSettingsForm } from '@/components/BrandingSettingsForm';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export default function BrandingSettingsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Branding</CardTitle>
      </CardHeader>
      <CardContent>
        <BrandingSettingsForm />
      </CardContent>
    </Card>
  );
}
