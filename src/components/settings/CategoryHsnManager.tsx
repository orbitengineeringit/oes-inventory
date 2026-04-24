import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Save, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { resolveHsnCode } from '@/lib/hsnResolver';

interface Category {
  id: string;
  name: string;
  default_hsn_code?: string | null;
}

interface Props {
  categories: Category[];
  onUpdated: () => void;
}

export const CategoryHsnManager = ({ categories, onUpdated }: Props) => {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const getValue = (cat: Category) =>
    drafts[cat.id] !== undefined ? drafts[cat.id] : (cat.default_hsn_code || '');

  const handleSave = async (cat: Category) => {
    const value = (drafts[cat.id] ?? cat.default_hsn_code ?? '').trim();
    setSavingId(cat.id);
    try {
      const { error } = await supabase
        .from('categories')
        .update({ default_hsn_code: value || null })
        .eq('id', cat.id);
      if (error) throw error;
      toast.success(`HSN code saved for ${cat.name}`);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[cat.id];
        return next;
      });
      onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save');
    } finally {
      setSavingId(null);
    }
  };

  const handleAutoSuggest = (cat: Category) => {
    const suggested = resolveHsnCode({ categoryName: cat.name, materialName: cat.name });
    if (suggested) {
      setDrafts((prev) => ({ ...prev, [cat.id]: suggested }));
      toast.info(`Suggested HSN: ${suggested}. Click Save to apply.`);
    } else {
      toast.warning('No automatic HSN match. Please enter manually.');
    }
  };

  if (!categories.length) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        Add categories first, then set their default HSN codes here.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="text-xs text-muted-foreground bg-muted/50 p-3 rounded-lg border">
        💡 Set a default HSN code per category. When a material doesn't have its own HSN,
        the system will use this category default automatically on Delivery Challans & Issue Slips.
      </div>
      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
        {categories.map((cat) => {
          const value = getValue(cat);
          const isDirty = drafts[cat.id] !== undefined && drafts[cat.id] !== (cat.default_hsn_code || '');
          return (
            <div
              key={cat.id}
              className="flex items-center gap-2 p-2 border rounded-lg bg-card hover:bg-muted/30 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{cat.name}</div>
              </div>
              <Input
                value={value}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [cat.id]: e.target.value }))}
                placeholder="HSN code"
                className="w-32 sm:w-40 font-mono text-xs"
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleAutoSuggest(cat)}
                title="Auto-suggest HSN from category name"
                className="h-9 w-9 shrink-0"
              >
                <Sparkles className="h-4 w-4 text-primary" />
              </Button>
              <Button
                size="sm"
                onClick={() => handleSave(cat)}
                disabled={savingId === cat.id || !isDirty}
                className="shrink-0"
              >
                {savingId === cat.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
