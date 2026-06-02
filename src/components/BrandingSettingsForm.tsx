'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Save, Upload, X, Cpu, ImageIcon } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function BrandingSettingsForm() {
  const { settings, updateSettings } = useAppSettings();
  const { t } = useLanguage();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [appName, setAppName] = useState(settings.app_name);
  const [appSubtitle, setAppSubtitle] = useState(settings.app_subtitle);
  const [appNameLo, setAppNameLo] = useState(settings.app_name_lo || '');
  const [appSubtitleLo, setAppSubtitleLo] = useState(settings.app_subtitle_lo || '');
  const [logoPreview, setLogoPreview] = useState<string>(settings.logo_url);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: t('Invalid file'),
        description: t('Please select an image file (PNG, JPG, SVG, etc.)'),
        variant: 'destructive',
      });
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: t('File too large'),
        description: t('Please select an image under 2MB.'),
        variant: 'destructive',
      });
      return;
    }

    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setLogoPreview(ev.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    setLogoFile(null);
    setLogoPreview('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let newLogoUrl = settings.logo_url;

      // Upload new logo if selected
      if (logoFile) {
        const fileExt = logoFile.name.split('.').pop();
        const filePath = `branding/logo_${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('images')
          .upload(filePath, logoFile, { upsert: true });

        if (uploadError) {
          toast({
            title: t('Upload failed'),
            description: uploadError.message,
            variant: 'destructive',
          });
          setSaving(false);
          return;
        }

        const { data: { publicUrl } } = supabase.storage
          .from('images')
          .getPublicUrl(filePath);

        newLogoUrl = publicUrl;
      } else if (!logoPreview) {
        // Logo was removed
        newLogoUrl = '';
      }

      await updateSettings({
        app_name: appName || 'ISA SYSTEM',
        app_subtitle: appSubtitle || 'Enterprise',
        app_name_lo: appNameLo,
        app_subtitle_lo: appSubtitleLo,
        logo_url: newLogoUrl,
      });

      toast({
        title: t('Settings Saved'),
        description: t('Branding settings have been updated successfully.'),
      });
    } catch (error) {
      toast({
        title: t('Error'),
        description: t('Failed to save branding settings.'),
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Preview */}
      <Card className="border-dashed">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-muted-foreground">{t('Preview')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-6">
            {/* English Preview */}
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl w-fit">
              {logoPreview ? (
                <div className="size-10 rounded-xl flex-shrink-0">
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div className="size-10 rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center shadow-md flex-shrink-0">
                  <Cpu className="h-5 w-5 text-white/90" />
                </div>
              )}
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">EN</span>
                <span className="text-sm font-black text-slate-900 tracking-tighter leading-none">
                  {appName || 'ISA SYSTEM'}
                </span>
                <span className="text-[10px] font-bold text-primary uppercase tracking-[0.2em] mt-1">
                  {appSubtitle || 'Enterprise'}
                </span>
              </div>
            </div>
            {/* Lao Preview */}
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl w-fit">
              {logoPreview ? (
                <div className="size-10 rounded-xl flex-shrink-0">
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div className="size-10 rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center shadow-md flex-shrink-0">
                  <Cpu className="h-5 w-5 text-white/90" />
                </div>
              )}
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">LO</span>
                <span className="text-sm font-black text-slate-900 tracking-tighter leading-none">
                  {appNameLo || appName || 'ISA SYSTEM'}
                </span>
                <span className="text-[10px] font-bold text-primary uppercase tracking-[0.2em] mt-1">
                  {appSubtitleLo || appSubtitle || 'Enterprise'}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* English Branding Section */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <img src="https://flagcdn.com/w20/gb.png" alt="English" className="h-4 rounded-sm" />
            <CardTitle className="text-sm font-semibold">{t('English Branding')}</CardTitle>
          </div>
          <CardDescription className="text-xs">{t('Primary branding displayed in English mode.')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* App Name */}
          <div className="space-y-2">
            <Label htmlFor="app-name" className="text-sm font-medium">
              {t('Application Name')}
            </Label>
            <Input
              id="app-name"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="ISA SYSTEM"
              className="max-w-md"
            />
            <p className="text-xs text-muted-foreground">
              {t('This is the primary name displayed in the sidebar header.')}
            </p>
          </div>

          {/* App Subtitle */}
          <div className="space-y-2">
            <Label htmlFor="app-subtitle" className="text-sm font-medium">
              {t('Subtitle')}
            </Label>
            <Input
              id="app-subtitle"
              value={appSubtitle}
              onChange={(e) => setAppSubtitle(e.target.value)}
              placeholder="Enterprise"
              className="max-w-md"
            />
            <p className="text-xs text-muted-foreground">
              {t('A short subtitle shown below the application name.')}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Lao Branding Section */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <img src="https://flagcdn.com/w20/la.png" alt="Lao" className="h-4 rounded-sm" />
            <CardTitle className="text-sm font-semibold">{t('Lao Branding')}</CardTitle>
          </div>
          <CardDescription className="text-xs">{t('Translation displayed when the app is set to Lao language. Falls back to English if left empty.')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* App Name Lao */}
          <div className="space-y-2">
            <Label htmlFor="app-name-lo" className="text-sm font-medium">
              {t('Application Name (Lao)')}
            </Label>
            <Input
              id="app-name-lo"
              value={appNameLo}
              onChange={(e) => setAppNameLo(e.target.value)}
              placeholder={t('e.g. ລະບົບ ISA')}
              className="max-w-md"
            />
          </div>

          {/* App Subtitle Lao */}
          <div className="space-y-2">
            <Label htmlFor="app-subtitle-lo" className="text-sm font-medium">
              {t('Subtitle (Lao)')}
            </Label>
            <Input
              id="app-subtitle-lo"
              value={appSubtitleLo}
              onChange={(e) => setAppSubtitleLo(e.target.value)}
              placeholder={t('e.g. ວິສາຫະກິດ')}
              className="max-w-md"
            />
          </div>
        </CardContent>
      </Card>

      {/* Logo Upload */}
      <div className="space-y-3">
        <Label className="text-sm font-medium">{t('Logo')}</Label>
        <div className="flex items-start gap-4">
          {/* Current logo display */}
          <div className="relative group">
            {logoPreview ? (
              <div className="size-20 rounded-xl border border-slate-200 flex items-center justify-center p-1" style={{ backgroundImage: 'linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)', backgroundSize: '10px 10px', backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px' }}>
                <img
                  src={logoPreview}
                  alt="Current logo"
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div className="size-20 rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center bg-slate-50">
                <ImageIcon className="h-8 w-8 text-slate-300" />
              </div>
            )}
            {logoPreview && (
              <button
                type="button"
                onClick={removeLogo}
                className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-destructive text-white flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Upload controls */}
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="gap-2"
            >
              <Upload className="h-4 w-4" />
              {logoPreview ? t('Change Logo') : t('Upload Logo')}
            </Button>
            <p className="text-xs text-muted-foreground">
              PNG ({t('transparent recommended')}), JPG, {t('or')} SVG. {t('Max')} 2MB.<br />
              {t('Recommended')}: 128×128px.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoSelect}
              className="hidden"
            />
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-start pt-2">
        <Button onClick={handleSave} disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? t('Saving...') : t('Save')}
        </Button>
      </div>
    </div>
  );
}
