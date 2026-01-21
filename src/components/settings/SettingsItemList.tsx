import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Plus, X } from 'lucide-react';

type SettingsItem = {
  id: string;
  name: string;
};

type Props = {
  items: SettingsItem[];
  newValue: string;
  setNewValue: (v: string) => void;
  placeholder: string;
  saving: boolean;
  onAdd: () => void;
  onDelete: (id: string, name: string) => void;
};

export const SettingsItemList = ({
  items,
  newValue,
  setNewValue,
  placeholder,
  saving,
  onAdd,
  onDelete,
}: Props) => {
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          placeholder={placeholder}
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onAdd()}
          className="flex-1"
        />
        <Button
          onClick={onAdd}
          disabled={saving || !newValue.trim()}
          size="sm"
          className="shrink-0"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-1 px-3 py-1.5 bg-muted rounded-full text-sm"
          >
            <span className="truncate max-w-[150px]">{item.name}</span>
            <button
              onClick={() => onDelete(item.id, item.name)}
              className="ml-1 p-0.5 hover:bg-destructive/20 rounded-full shrink-0"
              disabled={saving}
            >
              <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
