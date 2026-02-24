import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Loader2, PackagePlus } from 'lucide-react';

interface AddStockDialogProps {
  open: boolean;
  onClose: () => void;
  item: {
    material_id: string;
    material_name: string;
    store_location_id: string;
    location_name: string;
    quantity: number;
    unit: string;
  } | null;
  onSuccess: () => void;
}

export const AddStockDialog = ({ open, onClose, item, onSuccess }: AddStockDialogProps) => {
  const { user } = useAuth();
  const [addQuantity, setAddQuantity] = useState('1');
  const [remarks, setRemarks] = useState('');
  const [serialNumbers, setSerialNumbers] = useState<string[]>(['']);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setAddQuantity('1');
      setRemarks('');
      setSerialNumbers(['']);
    }
  }, [open]);

  useEffect(() => {
    const qty = parseInt(addQuantity) || 1;
    setSerialNumbers(prev => {
      if (qty > prev.length) return [...prev, ...Array(qty - prev.length).fill('')];
      return prev.slice(0, qty);
    });
  }, [addQuantity]);

  const updateSerialNumber = (index: number, value: string) => {
    setSerialNumbers(prev => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  };

  const handleAddStock = async () => {
    if (!item) return;
    const qty = parseInt(addQuantity);
    if (!qty || qty <= 0) {
      toast.error('Please enter a valid quantity');
      return;
    }

    setSaving(true);
    try {
      const serialNumbersArray = serialNumbers.filter(s => s.trim());

      // Update inventory
      const { data: existingInv } = await supabase
        .from('inventory')
        .select('*')
        .eq('material_id', item.material_id)
        .eq('store_location_id', item.store_location_id)
        .maybeSingle();

      if (existingInv) {
        const existingSerials = existingInv.serial_numbers || [];
        await supabase
          .from('inventory')
          .update({
            quantity: (existingInv.quantity || 0) + qty,
            serial_numbers: [...existingSerials, ...serialNumbersArray]
          })
          .eq('id', existingInv.id);
      } else {
        await supabase.from('inventory').insert({
          material_id: item.material_id,
          store_location_id: item.store_location_id,
          quantity: qty,
          serial_numbers: serialNumbersArray
        });
      }

      // Create history log
      await supabase.from('material_history').insert({
        action_type: 'inward' as any,
        material_id: item.material_id,
        material_name: item.material_name,
        quantity: qty,
        performed_by: user?.email || 'System',
        to_location: item.location_name,
        old_value: String(item.quantity),
        new_value: String(item.quantity + qty),
        field_changed: 'stock_addition',
        remarks: remarks.trim() || `Stock added: +${qty} ${item.unit}`,
        serial_numbers: serialNumbersArray,
        created_by: user?.id || null
      });

      toast.success(`Added ${qty} ${item.unit} to ${item.material_name}`);
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to add stock');
    } finally {
      setSaving(false);
    }
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackagePlus className="h-5 w-5 text-green-600" />
            Add Stock
          </DialogTitle>
          <DialogDescription>
            Add quantity to <strong>{item.material_name}</strong> at <strong>{item.location_name}</strong>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="p-3 bg-muted rounded-lg">
            <div className="text-sm text-muted-foreground">Current Stock</div>
            <div className="text-2xl font-bold">{item.quantity} <span className="text-sm font-normal text-muted-foreground">{item.unit}</span></div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="addQty">Quantity to Add *</Label>
            <Input
              id="addQty"
              type="number"
              min="1"
              value={addQuantity}
              onChange={(e) => setAddQuantity(e.target.value)}
            />
          </div>

          {parseInt(addQuantity) > 0 && (
            <div className="space-y-2">
              <Label>Serial Numbers ({parseInt(addQuantity)} items)</Label>
              <div className="grid grid-cols-2 gap-2 max-h-[150px] overflow-y-auto p-2 border rounded-lg bg-muted/30">
                {serialNumbers.map((serial, index) => (
                  <div key={index} className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground w-6">{index + 1}.</span>
                    <Input
                      value={serial}
                      onChange={(e) => updateSerialNumber(index, e.target.value)}
                      placeholder={`Serial #${index + 1}`}
                      className="h-8 text-sm font-mono"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="remarks">Remarks</Label>
            <Textarea
              id="remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Reason for adding stock"
              rows={2}
            />
          </div>

          <div className="p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-900">
            <div className="text-sm text-green-700 dark:text-green-400">
              New Stock: <strong>{item.quantity} + {parseInt(addQuantity) || 0} = {item.quantity + (parseInt(addQuantity) || 0)} {item.unit}</strong>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleAddStock} disabled={saving} className="bg-green-600 hover:bg-green-700">
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Add Stock
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
