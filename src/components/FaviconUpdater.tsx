'use client';

import { useEffect } from 'react';
import { useAppSettings } from '@/contexts/AppSettingsContext';

export function FaviconUpdater() {
  const { settings } = useAppSettings();

  useEffect(() => {
    // Locate the shortcut/icon link element or create one if it doesn't exist
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.getElementsByTagName('head')[0].appendChild(link);
    }
    
    // Set href to the custom logo URL if present, otherwise default to public favicon
    link.href = settings.logo_url || '/favicon.ico';
  }, [settings.logo_url]);

  return null;
}
