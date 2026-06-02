'use client';

import { BrandingSettingsForm } from '@/components/BrandingSettingsForm';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';

export default function BrandingSettingsPage() {
  const { t } = useLanguage();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Branding')}</CardTitle>
      </CardHeader>
      <CardContent>
        <BrandingSettingsForm />
      </CardContent>
    </Card>
  );
}
