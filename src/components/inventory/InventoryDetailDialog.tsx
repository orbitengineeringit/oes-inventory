import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Package, MapPin, TrendingDown, CheckCircle2, XCircle, AlertTriangle, X, Boxes, Hash, Clock, ArrowDownToLine, ArrowUpFromLine, Truck } from 'lucide-react';
import { CategoryIcon } from '@/components/ui/category-icon';
import { cn } from '@/lib/utils';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

interface InventoryItem {
  id: string;
  material_id: string;
  material_name: string;
  category_id: string | null;
  category_name: string | null;
  unit: string;
  store_location_id: string;
  location_name: string;
  quantity: number;
  reorder_level: number;
  image_url: string | null;
  packing_size?: number | null;
}

interface RecentTransaction {
  id: string;
  transaction_type: string;
  quantity: number;
  transaction_date: string;
  vendor_name?: string;
  remarks?: string;
  challan_number?: string;
  invoice_number?: string;
  is_cancelled?: boolean;
}

interface Props {
  open: boolean;
  onClose: () => void;
  item: InventoryItem | null;
}

export const InventoryDetailDialog = ({ open, onClose, item }: Props) => {
  const [imageExpanded, setImageExpanded] = useState(false);
  const [recentTransactions, setRecentTransactions] = useState<RecentTransaction[]>([]);
  const [serialNumbers, setSerialNumbers] = useState<string[]>([]);
  const [materialDetails, setMaterialDetails] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    if (open && item) {
      fetchDetails();
    } else {
      setRecentTransactions([]);
      setSerialNumbers([]);
      setMaterialDetails(null);
    }
  }, [open, item]);

  const fetchDetails = async () => {
    if (!item) return;
    setLoadingDetails(true);
    try {
      const [txRes, invRes, matRes] = await Promise.all([
        supabase
          .from('material_transactions')
          .select('id, transaction_type, quantity, transaction_date, remarks, challan_number, invoice_number, is_cancelled, vendor_id')
          .eq('material_id', item.material_id)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('inventory')
          .select('serial_numbers')
          .eq('id', item.id)
          .single(),
        supabase
          .from('materials')
          .select('*, categories(name)')
          .eq('id', item.material_id)
          .single()
      ]);

      // Get vendor names for transactions
      const txData = txRes.data || [];
      const vendorIds = txData.filter(t => t.vendor_id).map(t => t.vendor_id);
      let vendorMap: Record<string, string> = {};
      if (vendorIds.length > 0) {
        const { data: vendors } = await supabase.from('vendors').select('id, name').in('id', vendorIds);
        vendors?.forEach(v => { vendorMap[v.id] = v.name; });
      }

      setRecentTransactions(txData.map(t => ({
        ...t,
        vendor_name: t.vendor_id ? vendorMap[t.vendor_id] : undefined
      })));

      setSerialNumbers(invRes.data?.serial_numbers || []);
      setMaterialDetails(matRes.data);
    } catch (e) {
      console.error('Failed to fetch details', e);
    } finally {
      setLoadingDetails(false);
    }
  };

  if (!item) return null;

  const isLow = item.quantity > 0 && item.quantity <= item.reorder_level;
  const isOut = item.quantity <= 0;

  // Packing calculation
  const packingSize = item.packing_size || materialDetails?.packing_size;
  const boxes = packingSize ? Math.floor(item.quantity / packingSize) : null;
  const loose = packingSize ? item.quantity % packingSize : null;

  const lastInward = recentTransactions.find(t => t.transaction_type === 'inward' && !t.is_cancelled);
  const lastOutward = recentTransactions.find(t => (t.transaction_type === 'outward' || t.transaction_type === 'issue_employee' || t.transaction_type === 'issue_site') && !t.is_cancelled);

  const txTypeLabel = (type: string) => {
    const map: Record<string, { label: string; color: string }> = {
      inward: { label: 'Inward', color: 'bg-emerald-500' },
      outward: { label: 'Outward', color: 'bg-blue-500' },
      issue_employee: { label: 'Issue', color: 'bg-orange-500' },
      issue_site: { label: 'Site Issue', color: 'bg-purple-500' },
      return: { label: 'Return', color: 'bg-teal-500' },
      transfer: { label: 'Transfer', color: 'bg-indigo-500' },
      adjustment: { label: 'Adjust', color: 'bg-amber-500' },
    };
    return map[type] || { label: type, color: 'bg-muted' };
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => { if (!o) { setImageExpanded(false); onClose(); } }}>
        <DialogContent
          className="sm:max-w-md max-h-[90vh] overflow-y-auto"
          onInteractOutside={(e) => { if (imageExpanded) e.preventDefault(); }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-primary" />
              Stock Details
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Image */}
            {item.image_url && (
              <div
                className="relative w-full aspect-square max-h-64 rounded-xl overflow-hidden border border-border cursor-pointer group"
                onClick={() => setImageExpanded(true)}
              >
                <img
                  src={item.image_url}
                  alt={item.material_name}
                  className="w-full h-full object-contain bg-muted/30 group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                  <span className="opacity-0 group-hover:opacity-100 text-white text-xs font-bold bg-black/50 px-3 py-1 rounded-full transition-opacity">
                    Click to enlarge
                  </span>
                </div>
              </div>
            )}

            {!item.image_url && (
              <div className="w-full h-32 rounded-xl bg-muted/30 border border-dashed border-border flex items-center justify-center">
                <CategoryIcon categoryName={item.category_name} size="md" />
              </div>
            )}

            {/* Material Name & Status */}
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold">{item.material_name}</h3>
                {item.category_name && (
                  <Badge variant="outline" className="mt-1 bg-muted/50 font-normal">{item.category_name}</Badge>
                )}
              </div>
              <div>
                {isOut ? (
                  <Badge variant="destructive" className="flex items-center gap-1">
                    <XCircle className="h-3 w-3" /> Out of Stock
                  </Badge>
                ) : isLow ? (
                  <Badge className="bg-orange-500 text-white flex items-center gap-1">
                    <TrendingDown className="h-3 w-3" /> Low Stock
                  </Badge>
                ) : (
                  <Badge className="bg-emerald-500 text-white flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> In Stock
                  </Badge>
                )}
              </div>
            </div>

            <Separator />

            {/* Stock Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-muted/30 text-center">
                <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Available</p>
                <p className={cn(
                  "text-3xl font-black",
                  isOut ? "text-destructive" : isLow ? "text-orange-500" : "text-foreground"
                )}>
                  {item.quantity}
                </p>
                <p className="text-xs text-muted-foreground">{item.unit}</p>
              </div>
              <div className="p-4 rounded-xl bg-muted/30 text-center">
                <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Reorder Level</p>
                <p className="text-3xl font-black text-foreground">{item.reorder_level}</p>
                <p className="text-xs text-muted-foreground">{item.unit}</p>
              </div>
            </div>

            {/* Packing Breakdown */}
            {packingSize && packingSize > 1 && item.quantity > 0 && (
              <div className="p-4 rounded-xl bg-primary/5 border border-primary/10">
                <div className="flex items-center gap-2 mb-3">
                  <Boxes className="h-4 w-4 text-primary" />
                  <span className="text-sm font-bold text-primary">Packing Breakdown</span>
                  <Badge variant="outline" className="ml-auto text-[10px]">1 box = {packingSize} {item.unit}</Badge>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-2 rounded-lg bg-background">
                    <p className="text-2xl font-black text-foreground">{boxes}</p>
                    <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Full Box{boxes !== 1 ? 'es' : ''}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-background">
                    <p className="text-2xl font-black text-orange-500">{loose}</p>
                    <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Loose</p>
                  </div>
                  <div className="p-2 rounded-lg bg-background">
                    <p className="text-2xl font-black text-foreground">{item.quantity}</p>
                    <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Total {item.unit}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Location */}
            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/20 border border-border/50">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{item.location_name}</span>
            </div>

            {/* Material Details */}
            {materialDetails && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Material Info</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {materialDetails.serial_number && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/20">
                      <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                      <div>
                        <p className="text-[10px] text-muted-foreground">Serial No.</p>
                        <p className="font-medium">{materialDetails.serial_number}</p>
                      </div>
                    </div>
                  )}
                  {materialDetails.material_type && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/20">
                      <Package className="h-3.5 w-3.5 text-muted-foreground" />
                      <div>
                        <p className="text-[10px] text-muted-foreground">Type</p>
                        <p className="font-medium capitalize">{materialDetails.material_type.replace('_', ' ')}</p>
                      </div>
                    </div>
                  )}
                  {materialDetails.min_stock != null && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/20">
                      <TrendingDown className="h-3.5 w-3.5 text-muted-foreground" />
                      <div>
                        <p className="text-[10px] text-muted-foreground">Min Stock</p>
                        <p className="font-medium">{materialDetails.min_stock}</p>
                      </div>
                    </div>
                  )}
                  {materialDetails.max_stock != null && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/20">
                      <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground" />
                      <div>
                        <p className="text-[10px] text-muted-foreground">Max Stock</p>
                        <p className="font-medium">{materialDetails.max_stock}</p>
                      </div>
                    </div>
                  )}
                </div>
                {materialDetails.description && (
                  <p className="text-xs text-muted-foreground bg-muted/20 p-2 rounded-lg">{materialDetails.description}</p>
                )}
              </div>
            )}

            {/* Serial Numbers */}
            {serialNumbers.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Serial Numbers</p>
                <div className="flex flex-wrap gap-1.5">
                  {serialNumbers.map((sn, i) => (
                    <Badge key={i} variant="outline" className="text-xs font-mono bg-muted/30">{sn}</Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Last Inward / Outward */}
            {(lastInward || lastOutward) && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Last Activity</p>
                <div className="grid grid-cols-1 gap-2">
                  {lastInward && (
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                      <ArrowDownToLine className="h-4 w-4 text-emerald-500" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-emerald-600">Last Inward</p>
                        <p className="text-sm font-medium">{lastInward.quantity} {item.unit}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">{lastInward.transaction_date ? format(new Date(lastInward.transaction_date), 'dd MMM yy') : '-'}</p>
                        {lastInward.vendor_name && <p className="text-[10px] text-muted-foreground truncate max-w-[100px]">{lastInward.vendor_name}</p>}
                      </div>
                    </div>
                  )}
                  {lastOutward && (
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-blue-500/5 border border-blue-500/10">
                      <ArrowUpFromLine className="h-4 w-4 text-blue-500" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-blue-600">Last Outward</p>
                        <p className="text-sm font-medium">{lastOutward.quantity} {item.unit}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">{lastOutward.transaction_date ? format(new Date(lastOutward.transaction_date), 'dd MMM yy') : '-'}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Recent Transactions */}
            {recentTransactions.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Recent Transactions</p>
                <div className="space-y-1.5">
                  {recentTransactions.slice(0, 5).map(tx => {
                    const typeInfo = txTypeLabel(tx.transaction_type);
                    return (
                      <div key={tx.id} className={cn("flex items-center gap-3 p-2.5 rounded-lg bg-muted/20 text-sm", tx.is_cancelled && "opacity-50 line-through")}>
                        <div className={cn("h-2 w-2 rounded-full shrink-0", typeInfo.color)} />
                        <span className="font-medium text-xs">{typeInfo.label}</span>
                        <span className="font-bold">{tx.quantity} {item.unit}</span>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {tx.transaction_date ? format(new Date(tx.transaction_date), 'dd MMM') : '-'}
                        </span>
                        {tx.is_cancelled && <Badge variant="destructive" className="text-[8px] px-1 py-0">Cancelled</Badge>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Warning */}
            {isLow && !isOut && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-600">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-sm font-medium">Stock is below reorder level. Consider restocking.</span>
              </div>
            )}
            {isOut && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive">
                <XCircle className="h-4 w-4" />
                <span className="text-sm font-medium">This item is out of stock!</span>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={imageExpanded} onOpenChange={setImageExpanded}>
        <DialogContent
          className="max-w-[95vw] w-auto border-0 bg-black/95 p-2 shadow-none sm:rounded-xl"
          showCloseButton={false}
        >
          {item.image_url && (
            <div className="relative flex items-center justify-center">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-2 top-2 z-10 text-white hover:bg-white/15 hover:text-white"
                onClick={() => setImageExpanded(false)}
              >
                <X className="h-6 w-6" />
              </Button>
              <img
                src={item.image_url}
                alt={item.material_name}
                className="max-h-[85vh] max-w-[92vw] rounded-lg object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
