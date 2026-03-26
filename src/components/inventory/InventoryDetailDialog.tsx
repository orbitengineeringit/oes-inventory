import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Package, MapPin, TrendingDown, CheckCircle2, XCircle, AlertTriangle, X } from 'lucide-react';
import { CategoryIcon } from '@/components/ui/category-icon';
import { cn } from '@/lib/utils';
import { useState } from 'react';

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
}

interface Props {
  open: boolean;
  onClose: () => void;
  item: InventoryItem | null;
}

export const InventoryDetailDialog = ({ open, onClose, item }: Props) => {
  const [imageExpanded, setImageExpanded] = useState(false);

  if (!item) return null;

  const isLow = item.quantity > 0 && item.quantity <= item.reorder_level;
  const isOut = item.quantity <= 0;

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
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

            {/* Location */}
            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/20 border border-border/50">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{item.location_name}</span>
            </div>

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

      {/* Full-screen image preview */}
      {imageExpanded && item.image_url && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setImageExpanded(false)}
        >
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-4 right-4 text-white hover:bg-white/20 z-10"
            onClick={() => setImageExpanded(false)}
          >
            <X className="h-6 w-6" />
          </Button>
          <img
            src={item.image_url}
            alt={item.material_name}
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
};
