'use client';

import React from 'react';
import { useTheme, ThemeConfig } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Activity, Layers, Cpu, Sun, Moon, Terminal, Sparkles, Check, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';

const AppleIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 170 170" fill="currentColor" className={className}>
    <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.04-7.59-7.71-11.66-14-4.9-7.53-8.91-16.14-12.02-25.82-3.11-9.68-4.67-19.12-4.67-28.32 0-14.04 3.73-25.56 11.19-34.56 7.46-9 16.9-13.59 28.33-13.78 5.48 0 11.24 1.48 17.29 4.43 6.05 2.96 10.05 4.5 12.02 4.62 1.54 0 5.79-1.67 12.74-5 6.95-3.34 13.06-4.87 18.33-4.6 13.62.8 24.36 5.85 32.22 15.15-11.9 7.22-17.73 17.1-17.5 29.64.21 9.94 4.09 18.25 11.63 24.93 4.14 3.65 8.87 6.38 14.19 8.19-2.34 7.02-5.19 14.37-8.56 22.02zM119.22 31.84c0-7.72 2.76-14.88 8.28-21.49 5.53-6.61 12.39-10.35 20.59-11.22.13 1.03.2 1.94.2 2.74 0 7.46-2.9 14.84-8.71 22.14-5.81 7.3-12.87 11.38-21.19 12.24-.13-1.02-.2-1.89-.2-2.61z" />
  </svg>
);

export function ThemeSelector() {
  const { theme, setTheme, availableThemes, currentThemeConfig } = useTheme();
  const { language } = useLanguage();

  const getThemeIcon = (icon: ThemeConfig['icon'], className?: string) => {
    switch (icon) {
      case 'Mint':
        return <Activity className={className} />;
      case 'Layers':
        return <Layers className={className} />;
      case 'Apple':
        return <AppleIcon className={className} />;
      case 'Cpu':
        return <Cpu className={className} />;
      case 'Sun':
        return <Sun className={className} />;
      case 'Moon':
        return <Moon className={className} />;
      case 'Terminal':
        return <Terminal className={className} />;
      case 'Sparkles':
        return <Sparkles className={className} />;
      default:
        return <Palette className={className} />;
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "relative h-8 w-8 rounded-full transition-all duration-300",
            theme === 'soft-mint' && "text-[#2AC59C] bg-[#2AC59C]/10 ring-1.5 ring-[#2AC59C]/30 shadow-xs hover:bg-[#2AC59C]/20 hover:text-[#2AC59C]",
            theme === 'liquid-glass' && "text-indigo-600 bg-white/70 backdrop-blur-xl ring-1.5 ring-white/90 shadow-[0_4px_16px_rgba(79,70,229,0.15)] hover:bg-white/90 hover:text-indigo-700",
            theme === 'apple-pro' && "text-white bg-white/10 ring-1 ring-white/25 shadow-[0_0_15px_rgba(255,255,255,0.15)] hover:bg-white/15 hover:text-white",
            theme === 'cyber-tech' && "text-cyan-400 bg-cyan-950/40 ring-1 ring-cyan-500/50 shadow-[0_0_12px_rgba(0,240,255,0.3)] hover:bg-cyan-900/50 hover:text-cyan-300",
            theme === 'matrix' && "text-emerald-400 bg-emerald-950/40 ring-1 ring-emerald-500/50 shadow-[0_0_12px_rgba(16,185,129,0.3)] hover:bg-emerald-900/50 hover:text-emerald-300",
            theme === 'electric-violet' && "text-purple-400 bg-purple-950/40 ring-1 ring-purple-500/50 shadow-[0_0_12px_rgba(168,85,247,0.3)] hover:bg-purple-900/50 hover:text-purple-300",
            theme === 'dark' && "text-slate-200 bg-slate-800 ring-1 ring-slate-700 hover:bg-slate-700",
            theme === 'light' && "text-slate-600 hover:text-slate-900 ring-1.5 ring-slate-200/80 hover:ring-blue-400/50 bg-slate-50/80 hover:bg-white"
          )}
          title={language === 'lo' ? 'ເລືອກຮູບແບບທີມ' : 'Select Visual Theme'}
        >
          {getThemeIcon(
            currentThemeConfig.icon,
            cn(
              "h-4 w-4 transition-transform duration-300",
              theme === 'cyber-tech' && "animate-pulse"
            )
          )}
          {theme === 'soft-mint' && (
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#2AC59C] shadow-[0_0_6px_#2ac59c]"></span>
            </span>
          )}
          {theme === 'liquid-glass' && (
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-gradient-to-r from-indigo-500 to-pink-500 shadow-[0_0_6px_#ec4899]"></span>
            </span>
          )}
          {theme === 'apple-pro' && (
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#2997FF] shadow-[0_0_8px_#2997ff]"></span>
            </span>
          )}
          {theme === 'cyber-tech' && (
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400 shadow-[0_0_6px_#00f0ff]"></span>
            </span>
          )}
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className={cn(
          "w-84 p-2 rounded-2xl border shadow-2xl overflow-hidden backdrop-blur-2xl transition-all",
          theme === 'soft-mint' && "bg-[#F9FBFC]/95 border-[#E2EAF2] text-slate-800 shadow-[0_20px_50px_rgba(71,100,137,0.12)]",
          theme === 'liquid-glass' && "bg-white/85 border-white/90 text-slate-800 shadow-[0_20px_50px_rgba(79,70,229,0.18)]",
          theme === 'apple-pro' && "bg-[#18181b]/95 border-white/15 text-[#F5F5F7] shadow-[0_15px_40px_rgba(0,0,0,0.8)]",
          theme === 'cyber-tech' && "bg-[#0B1224]/95 border-cyan-500/30 text-slate-100 shadow-[0_10px_35px_rgba(0,240,255,0.15)]",
          theme === 'matrix' && "bg-[#061209]/95 border-emerald-500/30 text-slate-100 shadow-[0_10px_35px_rgba(16,185,129,0.15)]",
          theme === 'electric-violet' && "bg-[#110B24]/95 border-purple-500/30 text-slate-100 shadow-[0_10px_35px_rgba(168,85,247,0.15)]",
          theme === 'dark' && "bg-[#121624]/95 border-slate-700 text-slate-100",
          theme === 'light' && "bg-white/95 border-slate-200 text-slate-900"
        )}
        align="end"
      >
        <div className="px-3 py-2 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <Palette className={cn(
                "h-3.5 w-3.5",
                theme === 'soft-mint' ? "text-[#2AC59C]" : theme === 'liquid-glass' ? "text-indigo-600" : theme === 'apple-pro' ? "text-[#2997FF]" : theme === 'cyber-tech' ? "text-cyan-400" : "text-blue-600"
              )} />
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {language === 'lo' ? 'ຮູບແບບສີສັນ & ທີມ' : 'Visual Themes'}
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {language === 'lo' ? 'ເລືອກຮູບແບບການສະແດງຜົນ' : 'Select display environment'}
            </p>
          </div>

          <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold bg-primary/10 text-primary border border-primary/20">
            {availableThemes.length} {language === 'lo' ? 'ທີມ' : 'Themes'}
          </span>
        </div>

        <DropdownMenuSeparator className={cn(
          "my-1",
          theme === 'soft-mint' && "bg-[#E2EAF2]",
          theme === 'liquid-glass' && "bg-slate-200/60",
          theme === 'apple-pro' && "bg-white/10",
          theme === 'cyber-tech' && "bg-cyan-500/20",
          theme === 'matrix' && "bg-emerald-500/20",
          theme === 'electric-violet' && "bg-purple-500/20",
          theme === 'dark' && "bg-slate-700/60",
          theme === 'light' && "bg-slate-100"
        )} />

        <div className="space-y-1 my-1">
          {availableThemes.map((tItem) => {
            const isSelected = theme === tItem.id;
            return (
              <DropdownMenuItem
                key={tItem.id}
                onClick={() => setTheme(tItem.id)}
                className={cn(
                  "flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all duration-200 group border",
                  isSelected
                    ? tItem.id === 'soft-mint'
                      ? "bg-[#2AC59C]/10 border-[#2AC59C]/30 text-slate-900 shadow-xs font-semibold"
                      : tItem.id === 'liquid-glass'
                      ? "bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10 border-indigo-200/80 text-indigo-900 shadow-sm"
                      : tItem.id === 'apple-pro'
                      ? "bg-white/[0.08] border-white/20 text-white shadow-[0_4px_16px_rgba(0,0,0,0.5)]"
                      : tItem.id === 'cyber-tech'
                      ? "bg-cyan-950/60 border-cyan-500/40 text-cyan-200 shadow-[0_0_15px_rgba(0,240,255,0.15)]"
                      : tItem.id === 'matrix'
                      ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-200 shadow-[0_0_15px_rgba(16,185,129,0.15)]"
                      : tItem.id === 'electric-violet'
                      ? "bg-purple-950/60 border-purple-500/40 text-purple-200 shadow-[0_0_15px_rgba(168,85,247,0.15)]"
                      : tItem.id === 'dark'
                      ? "bg-slate-800/90 border-slate-600 text-white shadow-sm"
                      : "bg-blue-50/80 border-blue-200 text-blue-900 shadow-sm"
                    : "border-transparent hover:bg-slate-100/70 dark:hover:bg-white/[0.04]"
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Theme Icon Badge */}
                  <div
                    className={cn(
                      "h-9 w-9 rounded-xl flex items-center justify-center shrink-0 border transition-transform duration-200 group-hover:scale-105",
                      tItem.id === 'calm-navy' && "bg-[#111A3B] border-[#111A3B] text-white shadow-sm",
                      tItem.id === 'soft-mint' && "bg-[#2AC59C]/15 border-[#2AC59C]/30 text-[#2AC59C] shadow-xs",
                      tItem.id === 'liquid-glass' && "bg-gradient-to-br from-indigo-500 to-pink-500 text-white shadow-[0_4px_12px_rgba(79,70,229,0.3)] border-white/40",
                      tItem.id === 'apple-pro' && "bg-white/10 border-white/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]",
                      tItem.id === 'cyber-tech' && "bg-cyan-950/80 border-cyan-500/50 text-cyan-300 shadow-[0_0_10px_rgba(0,240,255,0.25)]",
                      tItem.id === 'matrix' && "bg-emerald-950/80 border-emerald-500/50 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)]",
                      tItem.id === 'electric-violet' && "bg-purple-950/80 border-purple-500/50 text-purple-300 shadow-[0_0_10px_rgba(168,85,247,0.25)]",
                      tItem.id === 'dark' && "bg-slate-800 border-slate-700 text-slate-300",
                      tItem.id === 'light' && "bg-slate-100 border-slate-200 text-blue-600"
                    )}
                  >
                    {getThemeIcon(tItem.icon, "h-4 w-4")}
                  </div>

                  {/* Theme Info */}
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold truncate">
                        {language === 'lo' ? tItem.nameLo : tItem.name}
                      </span>
                      {tItem.badge && (
                        <span className={cn("text-[9px] font-bold px-1.5 py-0.2 rounded-md", tItem.badgeColor)}>
                          {tItem.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground truncate max-w-[155px]">
                      {language === 'lo' ? tItem.descriptionLo : tItem.description}
                    </span>
                  </div>
                </div>

                {/* Right side: Color Preview & Checkmark */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Color Swatch Dots */}
                  <div className="flex items-center -space-x-1.5">
                    <span
                      className="inline-block h-3.5 w-3.5 rounded-full ring-1 ring-black/20"
                      style={{ backgroundColor: tItem.colors.bg }}
                    />
                    <span
                      className="inline-block h-3.5 w-3.5 rounded-full ring-1 ring-black/20"
                      style={{ backgroundColor: tItem.colors.primary }}
                    />
                  </div>

                  {isSelected && (
                    <div className={cn(
                      "h-5 w-5 rounded-full flex items-center justify-center text-white",
                      tItem.id === 'soft-mint' && "bg-[#2AC59C] text-white shadow-xs",
                      tItem.id === 'liquid-glass' && "bg-gradient-to-r from-indigo-600 to-pink-600 text-white shadow-sm",
                      tItem.id === 'apple-pro' && "bg-[#2997FF] text-white shadow-[0_0_8px_#2997ff]",
                      tItem.id === 'cyber-tech' && "bg-cyan-500 text-slate-950 shadow-[0_0_8px_#00f0ff]",
                      tItem.id === 'matrix' && "bg-emerald-500 text-slate-950 shadow-[0_0_8px_#10b981]",
                      tItem.id === 'electric-violet' && "bg-purple-500 text-white shadow-[0_0_8px_#a855f7]",
                      tItem.id === 'dark' && "bg-blue-500 text-white",
                      tItem.id === 'light' && "bg-blue-600 text-white"
                    )}>
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    </div>
                  )}
                </div>
              </DropdownMenuItem>
            );
          })}
        </div>

        <div className={cn(
          "mt-2 pt-2 px-2.5 pb-1 border-t text-[10px] text-muted-foreground flex items-center justify-between",
          theme === 'soft-mint' && "border-[#E2EAF2] text-slate-500",
          theme === 'liquid-glass' && "border-slate-200/60 text-slate-500",
          theme === 'apple-pro' && "border-white/10 text-white/60",
          theme === 'cyber-tech' && "border-cyan-500/20 text-cyan-400/70",
          theme === 'matrix' && "border-emerald-500/20 text-emerald-400/70",
          theme === 'electric-violet' && "border-purple-500/20 text-purple-400/70",
          theme === 'dark' && "border-slate-700/60",
          theme === 'light' && "border-slate-100"
        )}>
          <span>{language === 'lo' ? 'ບັນທຶກອັດຕະໂນມັດ' : 'Auto-saved to device'}</span>
          <span className="font-mono text-[9px] uppercase tracking-wider opacity-60">
            {theme}
          </span>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
