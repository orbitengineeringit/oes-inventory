import {
  Wrench,
  Zap,
  Paintbrush,
  HardHat,
  Pipette,
  Ruler,
  Cog,
  Cable,
  Drill,
  Hammer,
  Package,
  Lightbulb,
  ShieldCheck,
  Gauge,
  Plug,
  CircuitBoard,
  Cpu,
  Battery,
  StickyNote,
  Box,
  Link,
  Scissors,
  Disc,
  Paperclip,
  Fan,
  Monitor,
  Shield,
  Laptop,
  ToggleRight,
  Droplet,
  Network,
  GripHorizontal,
  Framer,
  List,
  Shrink,
  Briefcase,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const CATEGORY_ICON_MAP: Record<string, { icon: LucideIcon; color: string }> = {
  electrical: { icon: Zap, color: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-500/15' },
  plumbing: { icon: Pipette, color: 'text-blue-600 bg-blue-100 dark:bg-blue-500/15' },
  painting: { icon: Paintbrush, color: 'text-pink-600 bg-pink-100 dark:bg-pink-500/15' },
  safety: { icon: ShieldCheck, color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-500/15' },
  hardware: { icon: Wrench, color: 'text-slate-600 bg-slate-100 dark:bg-slate-500/15' },
  tools: { icon: Hammer, color: 'text-orange-600 bg-orange-100 dark:bg-orange-500/15' },
  fasteners: { icon: Cog, color: 'text-zinc-600 bg-zinc-100 dark:bg-zinc-500/15' },
  cable: { icon: Cable, color: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-500/15' },
  wire: { icon: Cable, color: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-500/15' },
  wiring: { icon: Cable, color: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-500/15' },
  measurement: { icon: Ruler, color: 'text-teal-600 bg-teal-100 dark:bg-teal-500/15' },
  lighting: { icon: Lightbulb, color: 'text-amber-600 bg-amber-100 dark:bg-amber-500/15' },
  machinery: { icon: Drill, color: 'text-red-600 bg-red-100 dark:bg-red-500/15' },
  construction: { icon: HardHat, color: 'text-orange-700 bg-orange-100 dark:bg-orange-500/15' },
  meter: { icon: Gauge, color: 'text-cyan-600 bg-cyan-100 dark:bg-cyan-500/15' },
  fuse: { icon: Zap, color: 'text-red-500 bg-red-100 dark:bg-red-500/15' },
  ferrule: { icon: Plug, color: 'text-violet-600 bg-violet-100 dark:bg-violet-500/15' },
  ups: { icon: Battery, color: 'text-green-600 bg-green-100 dark:bg-green-500/15' },
  sticker: { icon: StickyNote, color: 'text-rose-500 bg-rose-100 dark:bg-rose-500/15' },
  marker: { icon: StickyNote, color: 'text-rose-500 bg-rose-100 dark:bg-rose-500/15' },
  controller: { icon: Cpu, color: 'text-sky-600 bg-sky-100 dark:bg-sky-500/15' },
  connector: { icon: Link, color: 'text-purple-600 bg-purple-100 dark:bg-purple-500/15' },
  lug: { icon: CircuitBoard, color: 'text-amber-700 bg-amber-100 dark:bg-amber-500/15' },
  asset: { icon: Box, color: 'text-blue-700 bg-blue-100 dark:bg-blue-500/15' },
  site: { icon: HardHat, color: 'text-orange-600 bg-orange-100 dark:bg-orange-500/15' },
  suppli: { icon: Package, color: 'text-teal-600 bg-teal-100 dark:bg-teal-500/15' },
  adapter: { icon: Plug, color: 'text-blue-600 bg-blue-100 dark:bg-blue-500/15' },
  blade: { icon: Scissors, color: 'text-slate-600 bg-slate-100 dark:bg-slate-500/15' },
  knife: { icon: Scissors, color: 'text-slate-600 bg-slate-100 dark:bg-slate-500/15' },
  busing: { icon: Disc, color: 'text-gray-600 bg-gray-100 dark:bg-gray-500/15' },
  clamp: { icon: Paperclip, color: 'text-stone-600 bg-stone-100 dark:bg-stone-500/15' },
  fan: { icon: Fan, color: 'text-cyan-500 bg-cyan-100 dark:bg-cyan-500/15' },
  hmi: { icon: Monitor, color: 'text-blue-500 bg-blue-100 dark:bg-blue-500/15' },
  led: { icon: Lightbulb, color: 'text-yellow-500 bg-yellow-100 dark:bg-yellow-500/15' },
  indicator: { icon: Lightbulb, color: 'text-yellow-500 bg-yellow-100 dark:bg-yellow-500/15' },
  mcb: { icon: Shield, color: 'text-red-600 bg-red-100 dark:bg-red-500/15' },
  pc: { icon: Laptop, color: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-500/15' },
  switch: { icon: ToggleRight, color: 'text-orange-600 bg-orange-100 dark:bg-orange-500/15' },
  valve: { icon: Droplet, color: 'text-blue-600 bg-blue-100 dark:bg-blue-500/15' },
  network: { icon: Network, color: 'text-indigo-500 bg-indigo-100 dark:bg-indigo-500/15' },
  ethernet: { icon: Network, color: 'text-indigo-500 bg-indigo-100 dark:bg-indigo-500/15' },
  rail: { icon: GripHorizontal, color: 'text-zinc-600 bg-zinc-100 dark:bg-zinc-500/15' },
  duct: { icon: Pipette, color: 'text-slate-500 bg-slate-100 dark:bg-slate-500/15' },
  fiber: { icon: Zap, color: 'text-amber-500 bg-amber-100 dark:bg-amber-500/15' },
  glass: { icon: Framer, color: 'text-sky-300 bg-sky-100/50 dark:bg-sky-500/10' },
  junction: { icon: Box, color: 'text-emerald-700 bg-emerald-100 dark:bg-emerald-500/15' },
  box: { icon: Box, color: 'text-emerald-700 bg-emerald-100 dark:bg-emerald-500/15' },
  plier: { icon: Scissors, color: 'text-orange-700 bg-orange-100 dark:bg-orange-500/15' },
  multimeter: { icon: Gauge, color: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-500/15' },
  relay: { icon: Cpu, color: 'text-purple-600 bg-purple-100 dark:bg-purple-500/15' },
  modbus: { icon: Network, color: 'text-teal-600 bg-teal-100 dark:bg-teal-500/15' },
  screw: { icon: Cog, color: 'text-zinc-500 bg-zinc-100 dark:bg-zinc-500/15' },
  shocket: { icon: Plug, color: 'text-blue-500 bg-blue-100 dark:bg-blue-500/15' },
  soldering: { icon: Drill, color: 'text-orange-600 bg-orange-100 dark:bg-orange-500/15' },
  tape: { icon: StickyNote, color: 'text-slate-600 bg-slate-100 dark:bg-slate-500/15' },
  tb: { icon: List, color: 'text-zinc-600 bg-zinc-100 dark:bg-zinc-500/15' },
  tie: { icon: Shrink, color: 'text-gray-500 bg-gray-100 dark:bg-gray-500/15' },
  bag: { icon: Briefcase, color: 'text-stone-700 bg-stone-100 dark:bg-stone-500/15' },
};

function matchCategory(name: string): { icon: LucideIcon; color: string } {
  const lower = name.toLowerCase();

  // High priority specific matches
  if (lower.includes('ethernet') || (lower.includes('switch') && lower.includes('network'))) return CATEGORY_ICON_MAP.network;
  if (lower.includes('rs 485') || lower.includes('modbus')) return CATEGORY_ICON_MAP.modbus;
  if (lower.includes('soldering')) return CATEGORY_ICON_MAP.soldering;

  for (const [key, val] of Object.entries(CATEGORY_ICON_MAP)) {
    if (lower.includes(key)) return val;
  }
  return { icon: Package, color: 'text-primary bg-primary/10 dark:bg-primary/15' };
}

interface CategoryIconProps {
  categoryName: string | null;
  className?: string;
  size?: 'sm' | 'md';
}

export const CategoryIcon = ({ categoryName, className, size = 'sm' }: CategoryIconProps) => {
  const { icon: Icon, color } = matchCategory(categoryName || '');
  const sizeClasses = size === 'sm' ? 'h-7 w-7 p-1.5' : 'h-9 w-9 p-2';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div className={cn('rounded-lg flex items-center justify-center shrink-0', color.split(' ')[1], sizeClasses, className)}>
      <Icon className={cn(iconSize, color.split(' ')[0])} />
    </div>
  );
};
