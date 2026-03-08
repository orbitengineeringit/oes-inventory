import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus, IndianRupee, History } from 'lucide-react';
import { format } from 'date-fns';

interface PriceRecord {
  request_number: string;
  material_name: string;
  vendor_name: string;
  amount: number;
  quantity: number;
  unit: string;
  completed_at: string;
  request_id: string;
}

interface Props {
  materialName: string;
  currentAmount?: number;
  compact?: boolean;
}

export const MaterialPriceHistory = ({ materialName, currentAmount, compact = false }: Props) => {
  const [history, setHistory] = useState<PriceRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (materialName.trim().length >= 3) {
      fetchPriceHistory();
    } else {
      setHistory([]);
    }
  }, [materialName]);

  const fetchPriceHistory = async () => {
    setLoading(true);
    try {
      // Find completed requests with same material name that have selected quotations
      const { data: requests, error } = await supabase
        .from('material_requests')
        .select('id, request_number, material_name, quantity, unit, inward_completed_at, selected_quotation_id')
        .eq('status', 'inventory_updated')
        .ilike('material_name', `%${materialName.trim()}%`)
        .not('selected_quotation_id', 'is', null)
        .order('inward_completed_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      if (!requests || requests.length === 0) {
        setHistory([]);
        setLoading(false);
        return;
      }

      // Fetch the selected quotations for these requests
      const quotationIds = requests.map(r => r.selected_quotation_id).filter(Boolean);
      const { data: quotations } = await supabase
        .from('request_quotations')
        .select('id, vendor_name, amount, request_id')
        .in('id', quotationIds);

      const quotationMap = new Map();
      (quotations || []).forEach(q => quotationMap.set(q.request_id, q));

      const priceRecords: PriceRecord[] = requests
        .map(r => {
          const q = quotationMap.get(r.id);
          if (!q) return null;
          return {
            request_number: r.request_number,
            material_name: r.material_name,
            vendor_name: q.vendor_name,
            amount: q.amount,
            quantity: r.quantity,
            unit: r.unit || 'pcs',
            completed_at: r.inward_completed_at || '',
            request_id: r.id,
          };
        })
        .filter(Boolean) as PriceRecord[];

      setHistory(priceRecords);
    } catch (error) {
      console.error('Error fetching price history:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading || history.length === 0) return null;

  const lastRate = history[0]?.amount;
  const avgRate = history.reduce((sum, h) => sum + h.amount, 0) / history.length;
  const minRate = Math.min(...history.map(h => h.amount));
  const maxRate = Math.max(...history.map(h => h.amount));

  // Price trend indicator
  const getTrendIcon = (amount: number) => {
    if (!currentAmount) return null;
    if (amount < currentAmount) return <TrendingUp className="h-3 w-3 text-destructive" />;
    if (amount > currentAmount) return <TrendingDown className="h-3 w-3 text-green-600" />;
    return <Minus className="h-3 w-3 text-muted-foreground" />;
  };

  if (compact) {
    return (
      <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg">
        <div className="flex items-center gap-2 mb-2">
          <History className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-semibold text-blue-800 dark:text-blue-200">Price History ({history.length} records)</span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <span className="text-muted-foreground">Last Rate</span>
            <p className="font-bold">₹{lastRate.toLocaleString()}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Avg Rate</span>
            <p className="font-bold">₹{Math.round(avgRate).toLocaleString()}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Range</span>
            <p className="font-bold">₹{minRate.toLocaleString()} - ₹{maxRate.toLocaleString()}</p>
          </div>
        </div>
        {currentAmount && currentAmount > lastRate && (
          <div className="mt-2 p-2 bg-yellow-100 dark:bg-yellow-950/50 rounded text-xs text-yellow-800 dark:text-yellow-200 flex items-center gap-1">
            <TrendingUp className="h-3 w-3" />
            ⚠️ Current quote ₹{currentAmount.toLocaleString()} is higher than last rate ₹{lastRate.toLocaleString()} ({((currentAmount - lastRate) / lastRate * 100).toFixed(1)}% increase)
          </div>
        )}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <IndianRupee className="h-5 w-5 text-blue-600" />
          Purchase Price History
          <Badge variant="secondary" className="ml-auto">{history.length} records</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-muted/50 rounded-lg">
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Last Rate</p>
            <p className="text-lg font-bold">₹{lastRate.toLocaleString()}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Avg Rate</p>
            <p className="text-lg font-bold">₹{Math.round(avgRate).toLocaleString()}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Min</p>
            <p className="text-lg font-bold text-green-600">₹{minRate.toLocaleString()}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Max</p>
            <p className="text-lg font-bold text-destructive">₹{maxRate.toLocaleString()}</p>
          </div>
        </div>

        {/* Price alert */}
        {currentAmount && currentAmount > lastRate && (
          <div className="p-3 bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-900 rounded-lg text-sm text-yellow-800 dark:text-yellow-200 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 shrink-0" />
            <span>Current quotation ₹{currentAmount.toLocaleString()} is <strong>{((currentAmount - lastRate) / lastRate * 100).toFixed(1)}% higher</strong> than last purchase rate ₹{lastRate.toLocaleString()}</span>
          </div>
        )}
        {currentAmount && currentAmount <= lastRate && (
          <div className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900 rounded-lg text-sm text-green-800 dark:text-green-200 flex items-center gap-2">
            <TrendingDown className="h-4 w-4 shrink-0" />
            <span>Current quotation ₹{currentAmount.toLocaleString()} is at or below last purchase rate ₹{lastRate.toLocaleString()} ✓</span>
          </div>
        )}

        {/* Detailed History */}
        <div className="space-y-2">
          {history.map((h, i) => (
            <div key={h.request_id} className="flex items-center justify-between p-2 rounded border text-sm">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-xs text-muted-foreground">{h.request_number}</span>
                  {currentAmount && getTrendIcon(h.amount)}
                </div>
                <p className="text-xs text-muted-foreground truncate">{h.vendor_name} • {h.quantity} {h.unit}</p>
              </div>
              <div className="text-right shrink-0 ml-2">
                <p className="font-bold">₹{h.amount.toLocaleString()}</p>
                {h.completed_at && (
                  <p className="text-[10px] text-muted-foreground">{format(new Date(h.completed_at), 'dd MMM yy')}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
