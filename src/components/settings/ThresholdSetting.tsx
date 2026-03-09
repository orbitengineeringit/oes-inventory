import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader2, Save, IndianRupee, Info } from 'lucide-react';
import { Separator } from '@/components/ui/separator';

export const ThresholdSetting = () => {
  const [managerThreshold, setManagerThreshold] = useState('1000');
  const [adminThreshold, setAdminThreshold] = useState('5000');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchThresholds();
  }, []);

  const fetchThresholds = async () => {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('key, value')
        .in('key', ['manager_approval_threshold', 'admin_approval_threshold']);

      if (data) {
        data.forEach(item => {
          if (item.key === 'manager_approval_threshold') setManagerThreshold(item.value);
          if (item.key === 'admin_approval_threshold') setAdminThreshold(item.value);
        });
      }
    } catch (error) {
      console.error('Error fetching thresholds:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveThresholds = async () => {
    const managerAmt = parseInt(managerThreshold);
    const adminAmt = parseInt(adminThreshold);

    if (isNaN(managerAmt) || managerAmt < 0) {
      toast.error('Please enter a valid Manager threshold');
      return;
    }
    if (isNaN(adminAmt) || adminAmt < 0) {
      toast.error('Please enter a valid Admin threshold');
      return;
    }
    if (managerAmt >= adminAmt) {
      toast.error('Manager threshold must be less than Admin threshold');
      return;
    }

    setSaving(true);
    try {
      // Update manager threshold
      await supabase
        .from('app_settings')
        .update({ value: String(managerAmt), updated_at: new Date().toISOString() })
        .eq('key', 'manager_approval_threshold');

      // Update admin threshold
      await supabase
        .from('app_settings')
        .update({ value: String(adminAmt), updated_at: new Date().toISOString() })
        .eq('key', 'admin_approval_threshold');

      toast.success('Thresholds updated successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to update thresholds');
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
            <p className="text-sm font-medium">Multi-Tier Approval System</p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside mt-1">
              <li><strong>Tier 1 (Manager):</strong> Quotation ≤ ₹{parseInt(managerThreshold).toLocaleString()} → Manager can final approve (skip Admin/Owner)</li>
              <li><strong>Tier 2 (Admin/CEO):</strong> Quotation ≤ ₹{parseInt(adminThreshold).toLocaleString()} → Admin can approve (skip Owner)</li>
              <li><strong>Tier 3 (Owner):</strong> Quotation &gt; ₹{parseInt(adminThreshold).toLocaleString()} → Owner approval required</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Tier 1: Manager Threshold */}
      <div className="space-y-2">
        <Label htmlFor="managerThreshold" className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-500 text-white text-xs font-bold">1</span>
          Manager Approval Threshold
        </Label>
        <div className="relative">
          <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="managerThreshold"
            type="number"
            min="0"
            value={managerThreshold}
            onChange={(e) => setManagerThreshold(e.target.value)}
            className="pl-9"
            placeholder="1000"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Manager can give final approval for requests up to this amount
        </p>
      </div>

      <Separator />

      {/* Tier 2: Admin Threshold */}
      <div className="space-y-2">
        <Label htmlFor="adminThreshold" className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-cyan-500 text-white text-xs font-bold">2</span>
          Admin (CEO) Approval Threshold
        </Label>
        <div className="relative">
          <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="adminThreshold"
            type="number"
            min="0"
            value={adminThreshold}
            onChange={(e) => setAdminThreshold(e.target.value)}
            className="pl-9"
            placeholder="5000"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Admin (CEO) can approve requests up to this amount (must be higher than Manager threshold)
        </p>
      </div>

      <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded border border-emerald-200 dark:border-emerald-900">
        <p className="text-xs text-emerald-700 dark:text-emerald-300">
          <strong>Tier 3 (Owner):</strong> All requests above ₹{parseInt(adminThreshold).toLocaleString()} require Owner approval
        </p>
      </div>

      <Button onClick={saveThresholds} disabled={saving} className="w-full sm:w-auto">
        {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
        Save Thresholds
      </Button>
    </div>
  );
};
