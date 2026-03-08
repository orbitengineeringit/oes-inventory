import * as React from 'react';
import { Check, ChevronsUpDown, Search, Package } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

interface Material {
  id: string;
  name: string;
  unit?: string;
  category_name?: string;
}

interface SearchableMaterialSelectProps {
  materials: Material[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export const SearchableMaterialSelect = React.forwardRef<HTMLButtonElement, SearchableMaterialSelectProps>(({
  materials,
  value,
  onChange,
  placeholder = 'Select material',
  disabled = false,
}, ref) => {
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');

  const selectedMaterial = materials.find((m) => m.id === value);

  // Filter materials based on search query
  const filteredMaterials = React.useMemo(() => {
    if (!searchQuery.trim()) return materials;
    
    const query = searchQuery.toLowerCase();
    return materials.filter(
      (m) =>
        m.name.toLowerCase().includes(query) ||
        (m.category_name?.toLowerCase().includes(query)) ||
        (m.unit?.toLowerCase().includes(query))
    );
  }, [materials, searchQuery]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          ref={ref}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
          disabled={disabled}
        >
          <div className="flex items-center gap-2 truncate">
            <Package className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {selectedMaterial ? selectedMaterial.name : placeholder}
            </span>
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start" portal={false}>
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search materials..."
            value={searchQuery}
            onValueChange={setSearchQuery}
          />
          <CommandList className="max-h-60 overflow-y-auto overscroll-contain [&>div]:overflow-visible" style={{ pointerEvents: 'auto' }}>
            <CommandEmpty>No material found.</CommandEmpty>
            <CommandGroup>
              {filteredMaterials.map((material) => (
                <CommandItem
                  key={material.id}
                  value={material.id}
                  onSelect={() => {
                    onChange(material.id);
                    setOpen(false);
                    setSearchQuery('');
                  }}
                  className="flex items-center justify-between"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">{material.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {material.category_name && `${material.category_name}`}
                      {material.category_name && material.unit && ' • '}
                      {material.unit && `${material.unit}`}
                    </span>
                  </div>
                  <Check
                    className={cn(
                      'h-4 w-4',
                      value === material.id ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
});
SearchableMaterialSelect.displayName = 'SearchableMaterialSelect';
