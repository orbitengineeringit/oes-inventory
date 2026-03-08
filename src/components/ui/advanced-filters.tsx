import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface FilterOption {
  value: string;
  label: string;
}

interface FilterConfig {
  key: string;
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
}

interface AdvancedFiltersProps {
  filters: FilterConfig[];
  className?: string;
}

export function AdvancedFilters({ filters, className = '' }: AdvancedFiltersProps) {
  return (
    <div className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-${Math.min(filters.length, 4)} gap-3 mb-4 ${className}`}>
      {filters.map((filter) => (
        <Select key={filter.key} value={filter.value} onValueChange={filter.onChange}>
          <SelectTrigger className="w-full min-w-[130px] rounded-xl bg-background border border-border">
            <SelectValue placeholder={filter.label} />
          </SelectTrigger>
          <SelectContent>
            {filter.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ))}
    </div>
  );
}
