'use client';

import { useEffect } from 'react';
import { useAppSettings } from '@/contexts/AppSettingsContext';

export function FaviconUpdater() {
  const { settings } = useAppSettings();

  useEffect(() => {
    const faviconUrl = settings.logo_url || '/favicon.ico';

    // 1. Find and remove all existing favicon link elements to clear cache/states
    const existingLinks = document.querySelectorAll("link[rel*='icon']");
    existingLinks.forEach((el) => el.parentNode?.removeChild(el));

    // 2. Create a brand-new link element
    const link = document.createElement('link');
    link.rel = 'shortcut icon';
    link.href = faviconUrl;

    // 3. Set the correct MIME type based on file extension
    if (faviconUrl.endsWith('.png')) {
      link.type = 'image/png';
    } else if (faviconUrl.endsWith('.svg')) {
      link.type = 'image/svg+xml';
    } else if (faviconUrl.endsWith('.gif')) {
      link.type = 'image/gif';
    } else {
      link.type = 'image/x-icon';
    }

    // 4. Append to head to force browser update
    document.getElementsByTagName('head')[0].appendChild(link);
  }, [settings.logo_url]);

  return null;
}
