import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader2, Save, IndianRupee } from 'lucide-react';

export const ThresholdSetting = () => {
  const [threshold, setThreshold] = useState('1000');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchThreshold();
  }, []);

  const fetchThreshold = async () => {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'admin_approval_threshold')
        .single();

      if (data) setThreshold(data.value);
    } catch (error) {
      console.error('Error fetching threshold:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveThreshold = async () => {
    const amount = parseInt(threshold);
    if (isNaN(amount) || amount < 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('app_settings')
        .update({ value: String(amount), updated_at: new Date().toISOString() })
        .eq('key', 'admin_approval_threshold');

      if (error) throw error;
      toast.success('Threshold updated successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to update threshold');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader2 className="h-5 w-5 animate-spin" />;

  return (
    <div className="space-y-4">
      <div className="p-4 bg-muted/50 rounded-lg space-y-1">
        <p className="text-sm font-medium">How it works:</p>
        <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
          <li>Material requests with quotation amount <strong>under this threshold</strong> can be approved by Admin (CEO) directly</li>
          <li>Requests <strong>at or above this threshold</strong> require Owner's final approval as usual</li>
          <li>All requests remain visible to Owner regardless of amount</li>
        </ul>
      </div>

      <div className="space-y-2">
        <Label htmlFor="threshold">Admin Approval Threshold (₹)</Label>
        <div className="flex gap-2">
          <div className="relative flex-1">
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
          <Button onClick={saveThreshold} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Save
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Current: Admin (CEO) can approve requests up to ₹{parseInt(threshold).toLocaleString()} without Owner approval
        </p>
      </div>
    </div>
  );
};
