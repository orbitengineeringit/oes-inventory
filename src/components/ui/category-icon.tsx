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
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const CATEGORY_ICON_MAP: Record<string, { icon: LucideIcon; color: string }> = {
  electrical: { icon: Zap, color: 'text-yellow-600 bg-yellow-500/10' },
  plumbing: { icon: Pipette, color: 'text-blue-600 bg-blue-500/10' },
  painting: { icon: Paintbrush, color: 'text-pink-600 bg-pink-500/10' },
  safety: { icon: ShieldCheck, color: 'text-green-600 bg-green-500/10' },
  hardware: { icon: Wrench, color: 'text-slate-600 bg-slate-500/10' },
  tools: { icon: Hammer, color: 'text-orange-600 bg-orange-500/10' },
  fasteners: { icon: Cog, color: 'text-zinc-600 bg-zinc-500/10' },
  cable: { icon: Cable, color: 'text-indigo-600 bg-indigo-500/10' },
  wiring: { icon: Cable, color: 'text-indigo-600 bg-indigo-500/10' },
  measurement: { icon: Ruler, color: 'text-teal-600 bg-teal-500/10' },
  lighting: { icon: Lightbulb, color: 'text-amber-600 bg-amber-500/10' },
  machinery: { icon: Drill, color: 'text-red-600 bg-red-500/10' },
  construction: { icon: HardHat, color: 'text-orange-700 bg-orange-500/10' },
  meter: { icon: Gauge, color: 'text-cyan-600 bg-cyan-500/10' },
};

function matchCategory(name: string): { icon: LucideIcon; color: string } {
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(CATEGORY_ICON_MAP)) {
    if (lower.includes(key)) return val;
  }
  return { icon: Package, color: 'text-primary bg-primary/10' };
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
