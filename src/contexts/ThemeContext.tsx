'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type ThemeMode = 'soft-mint' | 'liquid-glass' | 'apple-pro' | 'cyber-tech' | 'light' | 'dark' | 'matrix' | 'electric-violet';

export interface ThemeConfig {
  id: ThemeMode;
  name: string;
  nameLo: string;
  description: string;
  descriptionLo: string;
  icon: 'Mint' | 'Layers' | 'Apple' | 'Cpu' | 'Sun' | 'Moon' | 'Terminal' | 'Sparkles';
  badge?: string;
  badgeColor?: string;
  colors: {
    primary: string;
    bg: string;
    card: string;
    accent: string;
    border: string;
  };
  isDark: boolean;
}

export const AVAILABLE_THEMES: ThemeConfig[] = [
  {
    id: 'soft-mint',
    name: 'Soft Mint Serene',
    nameLo: 'ມິນທ໌ ອ່ອນໂຍນ ສະອາດ',
    description: 'Pastel Porcelain, Fresh Mint & Airy Clean Surfaces',
    descriptionLo: 'ພື້ນຫຼັງສີໄຂ່ມຸກນຸ່ມນວນ, ສີຂຽວມິນທ໌ ແລະ ຮູບແບບສະບາຍຕາ',
    icon: 'Mint',
    badge: 'SOFT MINT',
    badgeColor: 'bg-emerald-500/15 text-emerald-700 border border-emerald-300/40',
    colors: {
      primary: '#2AC59C',
      bg: '#F4F7FB',
      card: '#FFFFFF',
      accent: '#00BFA5',
      border: '#E4EBF3',
    },
    isDark: false,
  },
  {
    id: 'liquid-glass',
    name: 'Liquid Glass Aurora',
    nameLo: 'ແກ້ວອໍໂຣຣາ ພຣີມຽມ',
    description: 'Ethereal Aurora Ambient, Frosted Glass & Apple Controls',
    descriptionLo: 'ຮູບແບບແກ້ວໂປ່ງແສງອໍໂຣຣາ, ຂອບມົນ ແລະ ປຸ່ມສະໄຕລ໌ Apple',
    icon: 'Layers',
    badge: 'AURORA GLASS',
    badgeColor: 'bg-indigo-500/15 text-indigo-700 border border-indigo-300/40',
    colors: {
      primary: '#4F46E5',
      bg: '#F0F4FC',
      card: 'rgba(255, 255, 255, 0.72)',
      accent: '#EC4899',
      border: 'rgba(255, 255, 255, 0.85)',
    },
    isDark: false,
  },
  {
    id: 'apple-pro',
    name: 'Apple Titanium Pro',
    nameLo: 'ແອບເປີ ໄທທານຽມ ໂປຣ',
    description: 'Space Titanium, Frosted Glass & Cupertino Blue',
    descriptionLo: 'ຮູບແບບ ແອບເປີ ພຣີມຽມ ໄທທານຽມ ແລະ ແກ້ວໂປ່ງແສງ',
    icon: 'Apple',
    badge: 'APPLE PRO',
    badgeColor: 'bg-white/10 text-white border border-white/20',
    colors: {
      primary: '#2997FF',
      bg: '#000000',
      card: '#1C1C1E',
      accent: '#0071E3',
      border: 'rgba(255, 255, 255, 0.2)',
    },
    isDark: true,
  },
  {
    id: 'cyber-tech',
    name: 'Modern High-Tech',
    nameLo: 'ໄຮເທັກ ໄຊເບີ',
    description: 'Futuristic HUD, Neon Cyan & Electric Sapphire',
    descriptionLo: 'ຮູບແບບອະນາຄົດ, ສີຟ້າໄຊເບີ ແລະ ນີອອນສະຫວ່າງ',
    icon: 'Cpu',
    badge: 'HIGH-TECH',
    badgeColor: 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30',
    colors: {
      primary: '#00F0FF',
      bg: '#070B14',
      card: '#0D1527',
      accent: '#3B82F6',
      border: '#00F0FF',
    },
    isDark: true,
  },
  {
    id: 'light',
    name: 'Clean Light',
    nameLo: 'ແຈ້ງສະອາດ',
    description: 'Crisp, Modern Enterprise Light Workspace',
    descriptionLo: 'ຮູບແບບແຈ້ງ ສະອາດ ແລະ ມາດຕະຖານ',
    icon: 'Sun',
    badge: 'DEFAULT',
    badgeColor: 'bg-blue-50 text-blue-600 border border-blue-200',
    colors: {
      primary: '#2563EB',
      bg: '#F8FAFC',
      card: '#FFFFFF',
      accent: '#F1F5F9',
      border: '#E2E8F0',
    },
    isDark: false,
  },
  {
    id: 'dark',
    name: 'Midnight Obsidian',
    nameLo: 'ມືດ ມິດໄນທ໌',
    description: 'Stealth Titanium, Deep Graphite & Sapphire',
    descriptionLo: 'ຮູບແບບດຳເຂັ້ມ ທັນສະໄໝ ແລະ ສະບາຍຕາ',
    icon: 'Moon',
    colors: {
      primary: '#60A5FA',
      bg: '#090A0F',
      card: '#121520',
      accent: '#1E293B',
      border: '#2A334A',
    },
    isDark: true,
  },
  {
    id: 'matrix',
    name: 'Matrix Terminal',
    nameLo: 'ມາທຣິກສ໌ ຂຽວ',
    description: 'Tactical Cyber Terminal & Emerald Glow',
    descriptionLo: 'ຮູບແບບຈໍຄວບຄຸມ ໄອທີ ສີຂຽວນີອອນ',
    icon: 'Terminal',
    badge: 'TERMINAL',
    badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    colors: {
      primary: '#10B981',
      bg: '#030704',
      card: '#08160C',
      accent: '#064E3B',
      border: '#10B981',
    },
    isDark: true,
  },
  {
    id: 'electric-violet',
    name: 'Electric Violet',
    nameLo: 'ນີອອນ ມ່ວງ',
    description: 'Cosmic Deep Space & Ultraviolet Tech',
    descriptionLo: 'ຮູບແບບອາວະກາດ ສີມ່ວງນີອອນ',
    icon: 'Sparkles',
    colors: {
      primary: '#A855F7',
      bg: '#080612',
      card: '#130E2A',
      accent: '#3B0764',
      border: '#A855F7',
    },
    isDark: true,
  },
];

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  currentThemeConfig: ThemeConfig;
  availableThemes: ThemeConfig[];
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('calm-navy');
  const [mounted, setMounted] = useState(false);

  const applyThemeToDom = useCallback((targetTheme: ThemeMode) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-theme', targetTheme);
    const config = AVAILABLE_THEMES.find((t) => t.id === targetTheme);
    if (config?.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem('theme') as ThemeMode;
    if (saved && AVAILABLE_THEMES.some((t) => t.id === saved)) {
      setThemeState(saved);
      applyThemeToDom(saved);
    } else {
      setThemeState('soft-mint');
      applyThemeToDom('soft-mint');
      try {
        localStorage.setItem('theme', 'soft-mint');
      } catch (e) {}
    }
  }, [applyThemeToDom]);

  const setTheme = useCallback(
    (newTheme: ThemeMode) => {
      setThemeState(newTheme);
      applyThemeToDom(newTheme);
      try {
        localStorage.setItem('theme', newTheme);
      } catch (e) {
        console.error('Failed to save theme in localStorage', e);
      }
    },
    [applyThemeToDom]
  );

  const currentThemeConfig =
    AVAILABLE_THEMES.find((t) => t.id === theme) || AVAILABLE_THEMES[0];

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        currentThemeConfig,
        availableThemes: AVAILABLE_THEMES,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
