'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

interface AppSettings {
  app_name: string;
  app_subtitle: string;
  app_name_lo: string;
  app_subtitle_lo: string;
  logo_url: string;
  show_intelligence: boolean;
  label_intelligence: string;
  show_inventory: boolean;
  label_inventory: string;
  show_operational_flow: boolean;
  label_operational_flow: string;
  show_system_governance: boolean;
  label_system_governance: string;
}

interface AppSettingsContextType {
  settings: AppSettings;
  updateSettings: (newSettings: Partial<AppSettings>) => Promise<void>;
  loading: boolean;
}

const defaultSettings: AppSettings = {
  app_name: 'ISA SYSTEM',
  app_subtitle: 'Enterprise',
  app_name_lo: '',
  app_subtitle_lo: '',
  logo_url: '',
  show_intelligence: true,
  label_intelligence: 'Intelligence',
  show_inventory: true,
  label_inventory: 'Inventory',
  show_operational_flow: true,
  label_operational_flow: 'Operational Flow',
  show_system_governance: true,
  label_system_governance: 'System Governance',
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
            app_name_lo: data.app_name_lo || defaultSettings.app_name_lo,
            app_subtitle_lo: data.app_subtitle_lo || defaultSettings.app_subtitle_lo,
            logo_url: data.logo_url || defaultSettings.logo_url,
            show_intelligence: data.show_intelligence !== undefined ? data.show_intelligence : defaultSettings.show_intelligence,
            label_intelligence: data.label_intelligence || defaultSettings.label_intelligence,
            show_inventory: data.show_inventory !== undefined ? data.show_inventory : defaultSettings.show_inventory,
            label_inventory: data.label_inventory || defaultSettings.label_inventory,
            show_operational_flow: data.show_operational_flow !== undefined ? data.show_operational_flow : defaultSettings.show_operational_flow,
            label_operational_flow: data.label_operational_flow || defaultSettings.label_operational_flow,
            show_system_governance: data.show_system_governance !== undefined ? data.show_system_governance : defaultSettings.show_system_governance,
            label_system_governance: data.label_system_governance || defaultSettings.label_system_governance,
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
