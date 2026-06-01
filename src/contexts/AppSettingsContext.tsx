'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

interface AppSettings {
  app_name: string;
  app_subtitle: string;
  logo_url: string;
}

interface AppSettingsContextType {
  settings: AppSettings;
  updateSettings: (newSettings: Partial<AppSettings>) => Promise<void>;
  loading: boolean;
}

const defaultSettings: AppSettings = {
  app_name: 'ISA SYSTEM',
  app_subtitle: 'Enterprise',
  logo_url: '',
};

const AppSettingsContext = createContext<AppSettingsContextType | undefined>(undefined);

export function AppSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load from localStorage first for instant display
    const cached = localStorage.getItem('app_settings');
    if (cached) {
      try {
        setSettings({ ...defaultSettings, ...JSON.parse(cached) });
      } catch {}
    }

    // Then fetch from Supabase
    const fetchSettings = async () => {
      try {
        const { data, error } = await supabase
          .from('app_settings')
          .select('*')
          .eq('id', 1)
          .single();

        if (data && !error) {
          const fetched: AppSettings = {
            app_name: data.app_name || defaultSettings.app_name,
            app_subtitle: data.app_subtitle || defaultSettings.app_subtitle,
            logo_url: data.logo_url || defaultSettings.logo_url,
          };
          setSettings(fetched);
          localStorage.setItem('app_settings', JSON.stringify(fetched));
        }
      } catch (err) {
        console.warn('Could not fetch app settings:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const updateSettings = useCallback(async (newSettings: Partial<AppSettings>) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    localStorage.setItem('app_settings', JSON.stringify(updated));

    try {
      // Try to upsert (insert or update)
      const { error } = await supabase
        .from('app_settings')
        .upsert({
          id: 1,
          ...updated,
          updated_at: new Date().toISOString(),
        });

      if (error) {
        console.error('Failed to save app settings:', error);
      }
    } catch (err) {
      console.error('Failed to save app settings:', err);
    }
  }, [settings]);

  return (
    <AppSettingsContext.Provider value={{ settings, updateSettings, loading }}>
      {children}
    </AppSettingsContext.Provider>
  );
}

export function useAppSettings() {
  const context = useContext(AppSettingsContext);
  if (!context) {
    throw new Error('useAppSettings must be used within an AppSettingsProvider');
  }
  return context;
}
