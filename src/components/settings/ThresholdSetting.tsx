import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader2, Save, IndianRupee, Info } from 'lucide-react';

export const ThresholdSetting = () => {
  const [threshold, setThreshold] = useState('1000');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchThreshold();
  }, []);

  const fetchThreshold = async () => {
    try {
      const { data } = await supabase
        .from('app_settings')
        .select('key, value')
        .eq('key', 'manager_approval_threshold')
        .maybeSingle();

      if (data) setThreshold(data.value);
    } catch (error) {
      console.error('Error fetching threshold:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveThreshold = async () => {
    const amt = parseInt(threshold);
    if (isNaN(amt) || amt < 0) {
      toast.error('Please enter a valid threshold amount');
      return;
    }

    setSaving(true);
    try {
      await supabase
        .from('app_settings')
        .update({ value: String(amt), updated_at: new Date().toISOString() })
        .eq('key', 'manager_approval_threshold');

      toast.success('Threshold updated successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to update threshold');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader2 className="h-5 w-5 animate-spin" />;

  return (
    <div className="space-y-6">
      {/* Info Box */}
      <div className="p-4 bg-muted/50 rounded-lg space-y-2">
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 mt-0.5 text-primary" />
          <div>
            <p className="text-sm font-medium">Approval Threshold System</p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside mt-1">
              <li><strong>≤ ₹{parseInt(threshold).toLocaleString()}:</strong> Manager or Admin (CEO) can final approve (skip Owner)</li>
              <li><strong>&gt; ₹{parseInt(threshold).toLocaleString()}:</strong> Owner approval required</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Threshold Input */}
      <div className="space-y-2">
        <Label htmlFor="threshold" className="flex items-center gap-2">
          Approval Threshold
        </Label>
        <div className="relative">
          <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="threshold"
            type="number"
            min="0"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            className="pl-9"
            placeholder="1000"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Requests with quotation at or below this amount can be approved by Manager or Admin (CEO) without Owner approval
        </p>
      </div>

      <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded border border-emerald-200 dark:border-emerald-900">
        <p className="text-xs text-emerald-700 dark:text-emerald-300">
          <strong>Owner:</strong> All requests above ₹{parseInt(threshold).toLocaleString()} require Owner approval
        </p>
      </div>

      <Button onClick={saveThreshold} disabled={saving} className="w-full sm:w-auto">
        {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
        Save Threshold
      </Button>
    </div>
  );
};
