'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { MapPin, Target, ShieldCheck, Briefcase } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// Types for provinces and projects
export interface ProvinceData {
  id: string;
  nameEn: string;
  nameLao: string;
  projects: string[];
  color: string;
  path: string; // SVG Path
  pinX: number;  // Absolute position percentages for pins
  pinY: number;
  pins: { type: 'green' | 'yellow' | 'red'; count: number; name: string }[];
}

interface LaosMapProps {
  selectedProject: string | null;
  onSelectProject: (projectName: string | null) => void;
  projectData: any[];
}

export function LaosMap({ selectedProject, onSelectProject, projectData }: LaosMapProps) {
  const [hoveredProvince, setHoveredProvince] = useState<ProvinceData | null>(null);

  // High-fidelity stylized SVG paths for Laos provinces (mapped to viewBox="0 0 600 750")
  const provinces: ProvinceData[] = [
    {
      id: 'phongsaly',
      nameEn: 'Phongsaly',
      nameLao: 'ຜົ້ງສາລີ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M200,60 L230,50 L270,70 L280,105 L260,135 L225,160 L180,150 L195,120 L180,95 Z',
      pinX: 38,
      pinY: 14,
      pins: []
    },
    {
      id: 'luangnamtha',
      nameEn: 'Luang Namtha',
      nameLao: 'ຫຼວງນ້ຳທາ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M140,140 L180,150 L225,160 L200,200 L180,205 L155,185 L125,200 L110,180 Z',
      pinX: 27,
      pinY: 23,
      pins: []
    },
    {
      id: 'bokeo',
      nameEn: 'Bokeo',
      nameLao: 'ບໍ່ແກ້ວ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M110,180 L125,200 L115,225 L105,245 L70,245 L85,210 Z',
      pinX: 16,
      pinY: 30,
      pins: []
    },
    {
      id: 'oudomxay',
      nameEn: 'Oudomxay',
      nameLao: 'ອຸດົມໄຊ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M225,160 L260,135 L285,155 L310,180 L295,225 L255,225 L245,205 L200,200 Z',
      pinX: 42,
      pinY: 24,
      pins: []
    },
    {
      id: 'luangprabang',
      nameEn: 'Luang Prabang',
      nameLao: 'ຫຼວງພະບາງ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M295,225 L310,180 L345,195 L375,230 L370,265 L320,290 L285,280 L285,255 Z',
      pinX: 55,
      pinY: 32,
      pins: []
    },
    {
      id: 'huaphanh',
      nameEn: 'Huaphanh',
      nameLao: 'ຫົວພັນ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M345,195 L400,210 L450,230 L455,260 L440,290 L400,270 L370,265 Z',
      pinX: 68,
      pinY: 33,
      pins: []
    },
    {
      id: 'xayaboury',
      nameEn: 'Xayaboury',
      nameLao: 'ໄຊຍະບູລີ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M180,205 L245,205 L255,225 L285,255 L285,280 L250,305 L245,340 L195,355 L165,335 L190,290 L130,295 L115,260 L140,260 Z',
      pinX: 30,
      pinY: 39,
      pins: []
    },
    {
      id: 'xiengkhouang',
      nameEn: 'Xieng Khouang',
      nameLao: 'ຊຽງຂວາງ',
      projects: ['NNG3APC'],
      color: 'fill-[#3B82F6]/30 hover:fill-[#3B82F6]/50 stroke-[#3B82F6]',
      path: 'M320,290 L370,265 L400,270 L440,290 L460,320 L405,360 L360,335 L335,335 Z',
      pinX: 63,
      pinY: 41,
      pins: [{ type: 'green', count: 1, name: 'NNG3APC' }]
    },
    {
      id: 'xaysomboun',
      nameEn: 'Xaysomboun',
      nameLao: 'ໄຊສົມບູນ',
      projects: ['NPPC'],
      color: 'fill-[#3B82F6]/35 hover:fill-[#3B82F6]/50 stroke-[#3B82F6]',
      path: 'M335,335 L360,335 L405,360 L425,395 L395,410 L345,390 L340,365 Z',
      pinX: 62,
      pinY: 50,
      pins: [{ type: 'green', count: 1, name: 'NPPC' }]
    },
    {
      id: 'vientiane_province',
      nameEn: 'Vientiane Province',
      nameLao: 'ວຽງຈັນ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M250,305 L285,280 L320,290 L335,335 L340,365 L345,390 L310,400 L275,370 L250,380 L235,355 Z',
      pinX: 47,
      pinY: 46,
      pins: []
    },
    {
      id: 'vientiane_capital',
      nameEn: 'Vientiane Capital',
      nameLao: 'ນະຄອນຫຼວງ',
      projects: ['CSE'],
      color: 'fill-[#3B82F6]/35 hover:fill-[#3B82F6]/50 stroke-[#3B82F6]',
      path: 'M310,400 L345,390 L395,410 L370,430 L325,430 L295,415 Z',
      pinX: 52,
      pinY: 56,
      pins: [{ type: 'green', count: 1, name: 'CSE' }]
    },
    {
      id: 'bolikhamxay',
      nameEn: 'Bolikhamxay',
      nameLao: 'ບໍລິຄຳໄຊ',
      projects: [],
      color: 'fill-[#3B82F6]/30 hover:fill-[#3B82F6]/55 stroke-[#3B82F6]',
      path: 'M395,410 L425,395 L460,320 L480,350 L520,380 L525,410 L505,435 L470,435 L430,470 L395,430 Z',
      pinX: 78,
      pinY: 53,
      pins: [{ type: 'green', count: 1, name: 'Active Project' }]
    },
    {
      id: 'khammouane',
      nameEn: 'Khammouane',
      nameLao: 'ຄຳມ່ວນ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M525,410 L560,420 L600,455 L630,500 L560,545 L545,510 L505,435 Z',
      pinX: 82,
      pinY: 67,
      pins: []
    },
    {
      id: 'savannakhet',
      nameEn: 'Savannakhet',
      nameLao: 'ສະຫວັນນະເຂດ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M560,545 L630,500 L660,510 L685,580 L675,615 L590,610 L565,580 Z',
      pinX: 84,
      pinY: 78,
      pins: []
    },
    {
      id: 'salavan',
      nameEn: 'Salavan',
      nameLao: 'ສາລະວັນ',
      projects: [],
      color: 'fill-[#3B82F6]/20 hover:fill-[#3B82F6]/40 stroke-[#3B82F6]/60',
      path: 'M590,610 L675,615 L710,615 L755,670 L720,705 L660,705 Z',
      pinX: 86,
      pinY: 88,
      pins: [
        { type: 'green', count: 1, name: 'Site A' },
        { type: 'yellow', count: 1, name: 'Site B' }
      ]
    },
    {
      id: 'sekong',
      nameEn: 'Sekong',
      nameLao: 'ເຊກອງ',
      projects: ['NEMPC'],
      color: 'fill-[#3B82F6]/35 hover:fill-[#3B82F6]/50 stroke-[#3B82F6]',
      path: 'M720,705 L755,670 L795,690 L810,740 L765,770 Z',
      pinX: 95,
      pinY: 93,
      pins: [
        { type: 'green', count: 2, name: 'NEMPC' },
        { type: 'yellow', count: 1, name: 'Substation' },
        { type: 'red', count: 1, name: 'Alert Unit' }
      ]
    },
    {
      id: 'champasak',
      nameEn: 'Champasak',
      nameLao: 'ຈຳປາສັກ',
      projects: ['XNN1PC'],
      color: 'fill-[#3B82F6]/35 hover:fill-[#3B82F6]/50 stroke-[#3B82F6]',
      path: 'M660,705 L720,705 L765,770 L750,810 L700,815 L665,785 Z',
      pinX: 81,
      pinY: 96,
      pins: [{ type: 'green', count: 1, name: 'XNN1PC' }]
    },
    {
      id: 'attapeu',
      nameEn: 'Attapeu',
      nameLao: 'ອັດຕະປື',
      projects: ['NK2PC', 'NK3PC'],
      color: 'fill-[#3B82F6]/40 hover:fill-[#3B82F6]/55 stroke-[#3B82F6]',
      path: 'M765,770 L810,740 L830,760 L800,830 L750,810 Z',
      pinX: 91,
      pinY: 98,
      pins: [
        { type: 'green', count: 2, name: 'NK2PC & NK3PC' }
      ]
    }
  ];

  // Helper to trigger selection
  const handleProvinceClick = (prov: ProvinceData) => {
    if (prov.projects.length > 0) {
      // If we clicked an active project province and it's already selected, clear filter
      if (selectedProject && prov.projects.includes(selectedProject)) {
        onSelectProject(null);
      } else {
        // Select the first project in this province
        onSelectProject(prov.projects[0]);
      }
    } else {
      onSelectProject(null);
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center p-2">
      {/* Interactive Title / Breadcrumb */}
      <div className="absolute top-2 left-4 z-20 flex flex-col items-start gap-1">
        <Badge className="bg-slate-900 text-white border-none px-3.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-[0.25em] flex items-center gap-2 shadow-2xl">
          <Target className="h-3 w-3 text-emerald-400 animate-pulse" />
          Interactive Asset Projects Map
        </Badge>
      </div>

      {/* Map Card Container */}
      <div className="relative w-full h-full min-h-[500px] flex items-center justify-center select-none bg-slate-50/20 rounded-[2.5rem] border border-slate-100/50 shadow-inner overflow-hidden p-4">
        {/* SVG vector map of Laos (100% crisp, responsive scale) */}
        <svg 
          viewBox="50 40 800 820" 
          className="w-full h-full drop-shadow-[0_20px_50px_rgba(15,23,42,0.15)] filter max-h-[520px]"
        >
          {/* Background Grid Pattern */}
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="#e2e8f0" opacity="0.4" />
            </pattern>
          </defs>
          <rect x="50" y="40" width="800" height="820" fill="url(#grid)" className="pointer-events-none" />

          {/* Laos Boundary Outer Shadow/Glow */}
          <g className="pointer-events-none opacity-20 filter blur-xl">
            {provinces.map((prov) => (
              <path
                key={`shadow-${prov.id}`}
                d={prov.path}
                fill="#1E3A8A"
              />
            ))}
          </g>

          {/* Interactive Province Paths */}
          <g className="transition-all duration-300">
            {provinces.map((prov) => {
              const isSelected = selectedProject && prov.projects.includes(selectedProject);
              const hasProjects = prov.projects.length > 0;
              return (
                <path
                  key={prov.id}
                  d={prov.path}
                  className={cn(
                    "transition-all duration-300 cursor-pointer stroke-white stroke-[1.5] filter hover:brightness-110",
                    isSelected 
                      ? "fill-emerald-500 stroke-white drop-shadow-[0_0_15px_rgba(16,185,129,0.5)]" 
                      : hasProjects
                        ? "fill-[#1E5D9C]" 
                        : "fill-[#1C4E80]"
                  )}
                  onMouseEnter={() => setHoveredProvince(prov)}
                  onMouseLeave={() => setHoveredProvince(null)}
                  onClick={() => handleProvinceClick(prov)}
                />
              );
            })}
          </g>

          {/* Text Labels for Provinces */}
          <g className="pointer-events-none">
            {provinces.map((prov) => {
              // Extract label coordinates from pins to make sure they are aligned
              const provLabelCoords: Record<string, {x: number, y: number}> = {
                phongsaly: { x: 230, y: 100 },
                luangnamtha: { x: 170, y: 175 },
                bokeo: { x: 95, y: 225 },
                oudomxay: { x: 250, y: 180 },
                luangprabang: { x: 330, y: 240 },
                huaphanh: { x: 410, y: 245 },
                xayaboury: { x: 200, y: 280 },
                xiengkhouang: { x: 380, y: 310 },
                xaysomboun: { x: 375, y: 375 },
                vientiane_province: { x: 290, y: 350 },
                vientiane_capital: { x: 335, y: 415 },
                bolikhamxay: { x: 450, y: 430 },
                khammouane: { x: 550, y: 480 },
                savannakhet: { x: 620, y: 565 },
                salavan: { x: 660, y: 650 },
                sekong: { x: 760, y: 710 },
                champasak: { x: 710, y: 760 },
                attapeu: { x: 780, y: 790 },
              };
              
              const coord = provLabelCoords[prov.id] || { x: 200, y: 200 };
              const hasProjects = prov.projects.length > 0;
              const isSelected = selectedProject && prov.projects.includes(selectedProject);

              return (
                <g key={`label-${prov.id}`}>
                  {/* Lao Text */}
                  <text
                    x={coord.x}
                    y={coord.y}
                    textAnchor="middle"
                    className={cn(
                      "font-sans text-[10px] font-bold fill-white/80 tracking-wide transition-all duration-300 pointer-events-none",
                      hasProjects && "fill-white font-extrabold text-[11px]",
                      isSelected && "fill-emerald-100 text-[12px]"
                    )}
                  >
                    {prov.nameLao}
                  </text>
                  {/* Eng Sub */}
                  <text
                    x={coord.x}
                    y={coord.y + 11}
                    textAnchor="middle"
                    className={cn(
                      "font-sans text-[6px] tracking-widest uppercase fill-slate-200/60 transition-all duration-300 pointer-events-none",
                      hasProjects && "fill-slate-100 font-bold",
                      isSelected && "fill-emerald-200/90 opacity-100"
                    )}
                  >
                    {prov.nameEn}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Floating Custom HTML Pins overlay for rich interactive micro-animations */}
        {provinces.map((prov) => {
          if (prov.pins.length === 0) return null;

          const isSelected = selectedProject && prov.projects.includes(selectedProject);

          return (
            <div
              key={`pins-overlay-${prov.id}`}
              className="absolute pointer-events-auto cursor-pointer group/pin"
              style={{ left: `${prov.pinX}%`, top: `${prov.pinY}%` }}
              onClick={() => handleProvinceClick(prov)}
              onMouseEnter={() => setHoveredProvince(prov)}
              onMouseLeave={() => setHoveredProvince(null)}
            >
              {/* Stacked multiple pins display */}
              <div className="relative flex items-center justify-center">
                {/* Ping animation */}
                <span className={cn(
                  "absolute inline-flex h-6 w-6 rounded-full opacity-75 animate-ping",
                  isSelected ? "bg-emerald-400" : "bg-sky-400"
                )} />

                {/* Pin shape */}
                <div className={cn(
                  "relative flex items-center justify-center size-7 rounded-full shadow-lg border border-white transform transition-transform group-hover/pin:scale-125 duration-300",
                  isSelected ? "bg-emerald-500 text-white" : "bg-sky-600 text-white"
                )}>
                  <MapPin className="size-4 animate-bounce" />

                  {/* Multi-badge count indicators if province has multiple pins */}
                  {prov.pins.length > 1 && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[8px] font-black text-white border border-white">
                      {prov.pins.length}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Hover / Tooltip HUD overlay */}
        {hoveredProvince && (
          <div className="absolute bottom-4 left-4 right-4 bg-slate-900/95 backdrop-blur-md border border-slate-800 text-white rounded-2xl p-3.5 shadow-2xl flex flex-col gap-1.5 animate-in fade-in slide-in-from-bottom-2 duration-300 pointer-events-none z-30">
            <div className="flex justify-between items-center">
              <div>
                <span className="text-[9px] uppercase tracking-widest text-emerald-400 font-extrabold">Laos Territory Map</span>
                <h4 className="text-sm font-bold text-white tracking-tight flex items-center gap-1.5">
                  {hoveredProvince.nameLao} <span className="text-slate-400 text-xs font-normal">({hoveredProvince.nameEn})</span>
                </h4>
              </div>
              <Badge className={cn(
                "px-2.5 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider border-none",
                hoveredProvince.projects.length > 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-800 text-slate-400"
              )}>
                {hoveredProvince.projects.length > 0 ? 'Active Projects' : 'No Assets'}
              </Badge>
            </div>

            {hoveredProvince.projects.length > 0 ? (
              <div className="space-y-1.5 border-t border-slate-800 pt-2 mt-0.5">
                <div className="flex items-center gap-2">
                  <Briefcase className="size-3.5 text-emerald-400" />
                  <span className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">
                    Associated Portfolios:
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {hoveredProvince.projects.map((proj) => (
                    <Badge 
                      key={proj} 
                      className={cn(
                        "text-[9px] font-bold px-2 py-0.5 rounded-md border-none",
                        selectedProject === proj ? "bg-emerald-500 text-white" : "bg-slate-800 text-slate-300"
                      )}
                    >
                      {proj}
                    </Badge>
                  ))}
                </div>
                <p className="text-[8px] text-slate-400 font-medium italic mt-1">
                  Click province to filter all dashboard telemetry by this project.
                </p>
              </div>
            ) : (
              <p className="text-[9px] text-slate-400 font-medium italic border-t border-slate-800 pt-2 mt-0.5">
                Standard territory scope. Select an active region to filter database assets.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Interactive Legend & Project Quick-Filter Row */}
      <div className="w-full flex flex-wrap justify-center gap-2.5 mt-3 pt-2 border-t border-slate-100">
        <Badge 
          onClick={() => onSelectProject(null)}
          className={cn(
            "cursor-pointer px-3.5 py-1.5 rounded-full text-[9px] font-bold uppercase tracking-wider transition-all border-none",
            selectedProject === null 
              ? "bg-primary text-white shadow-md shadow-primary/20 scale-105" 
              : "bg-slate-100 text-slate-500 hover:bg-slate-200"
          )}
        >
          All Projects
        </Badge>
        {projectData.map((proj, idx) => {
          const isSelected = selectedProject === proj.name;
          return (
            <Badge
              key={proj.name}
              onClick={() => onSelectProject(proj.name)}
              className={cn(
                "cursor-pointer px-3.5 py-1.5 rounded-full text-[9px] font-bold uppercase tracking-wider transition-all border-none flex items-center gap-1.5",
                isSelected 
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20 scale-105" 
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              )}
            >
              <span className="size-1.5 rounded-full bg-emerald-400" />
              {proj.name} ({proj.count})
            </Badge>
          );
        })}
      </div>
    </div>
  );
}
