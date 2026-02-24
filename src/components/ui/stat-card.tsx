import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    positive: boolean;
  };
  className?: string;
  iconClassName?: string;
}

export const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  className,
  iconClassName,
}: StatCardProps) => {
  return (
    <div className={cn(
      "relative overflow-hidden bg-background/50 backdrop-blur-sm rounded-[24px] border border-border/50 p-4 sm:p-5 hover:shadow-2xl hover:border-primary/40 transition-all duration-500 group premium-shadow",
      className
    )}>
      <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-primary/5 group-hover:bg-primary/10 transition-colors duration-500 -z-1" />

      <div className="flex flex-col h-full justify-between gap-4 relative z-10">
        <div className="flex items-center justify-between">
          <div className={cn(
            "p-2.5 sm:p-3 rounded-2xl bg-primary/10 text-primary shrink-0 group-hover:scale-110 group-hover:rotate-6 transition-all duration-500 shadow-sm",
            iconClassName
          )}>
            <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          {trend && (
            <div className={cn(
              "px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-0.5",
              trend.positive ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-600"
            )}>
              {trend.positive ? '↑' : '↓'} {Math.abs(trend.value)}%
            </div>
          )}
        </div>

        <div className="space-y-1">
          <p className="text-[10px] sm:text-[11px] font-black uppercase text-muted-foreground/60 tracking-[0.2em]">{title}</p>
          <div className="flex items-baseline gap-1">
            <p className="text-3xl sm:text-4xl font-black tracking-tighter group-hover:text-primary transition-colors duration-300">{value}</p>
            {subtitle && (
              <p className="text-[10px] sm:text-xs font-bold text-muted-foreground/50 lowercase">{subtitle}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
