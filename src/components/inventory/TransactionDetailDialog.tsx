import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ArrowDownToLine, ArrowUpFromLine, Package, MapPin, User, FileText, Calendar, Hash, IndianRupee } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  transaction: any | null;
  type: 'inward' | 'outward';
}

const DetailRow = ({ label, value, icon: Icon }: { label: string; value: string | null | undefined; icon?: any }) => {
  if (!value) return null;
  return (
    <div className="flex justify-between items-center py-2.5 border-b border-dashed border-muted last:border-b-0">
      <span className="text-sm text-muted-foreground flex items-center gap-2">
        {Icon && <Icon className="h-3.5 w-3.5" />}
        {label}
      </span>
      <span className="text-sm font-medium text-right max-w-[60%]">{value}</span>
    </div>
  );
};

export const TransactionDetailDialog = ({ open, onClose, transaction, type }: Props) => {
  if (!transaction) return null;

  const isInward = type === 'inward';
  const serials = transaction.serial_numbers || [];

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isInward
              ? <ArrowDownToLine className="h-5 w-5 text-green-600" />
              : <ArrowUpFromLine className="h-5 w-5 text-orange-600" />
            }
            {isInward ? 'Inward Entry Details' : 'Outward Entry Details'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <Badge
              variant="outline"
              className={`text-sm px-3 py-1 ${isInward
                ? 'bg-green-500/10 text-green-600 border-green-500/20'
                : 'bg-orange-500/10 text-orange-600 border-orange-500/20'
              }`}
            >
              {isInward ? 'Inward' : transaction.transaction_type === 'issue_site' ? 'Issue (Site)' : 'Issue (Employee)'}
            </Badge>
            <div className="text-right">
              <div className="text-sm font-medium">
                {new Date(transaction.transaction_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
              </div>
              {transaction.created_at && (
                <div className="text-xs text-muted-foreground">
                  {new Date(transaction.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Material Info */}
          <div>
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Material Information</h4>
            <DetailRow icon={Package} label="Material" value={transaction.materials?.name} />
            <DetailRow label="Category" value={transaction.materials?.categories?.name} />
            <DetailRow label="Quantity" value={`${transaction.quantity} ${transaction.materials?.unit || 'pcs'}`} />
            <DetailRow label="Condition" value={transaction.condition ? transaction.condition.charAt(0).toUpperCase() + transaction.condition.slice(1) : null} />
            {isInward && <DetailRow icon={IndianRupee} label="Rate/Price" value={transaction.rate ? `₹${Number(transaction.rate).toLocaleString('en-IN')}` : null} />}
            {isInward && transaction.rate && transaction.quantity && (
              <DetailRow label="Total Amount" value={`₹${(Number(transaction.rate) * transaction.quantity).toLocaleString('en-IN')}`} />
            )}
          </div>

          {/* Serial Numbers */}
          {serials.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Serial Numbers</h4>
              <div className="flex flex-wrap gap-1">
                {serials.map((sn: string, i: number) => (
                  <Badge key={i} variant="secondary" className="font-mono text-xs">{sn}</Badge>
                ))}
              </div>
            </div>
          )}

          {/* People */}
          <div>
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">People</h4>
            {isInward ? (
              <>
                <DetailRow icon={User} label="Received By" value={transaction.received_by} />
                <DetailRow label="Vendor" value={transaction.vendors?.name} />
              </>
            ) : (
              <>
                <DetailRow icon={User} label="Issued By" value={transaction.issued_by} />
                <DetailRow label="Issued To (Employee)" value={transaction.employees?.name} />
                <DetailRow label="Issued To (Site)" value={transaction.sites?.name} />
                {transaction.sites?.location && (
                  <DetailRow icon={MapPin} label="Site Location" value={transaction.sites.location} />
                )}
                {transaction.sites?.contact_phone && (
                  <DetailRow label="Site Contact" value={transaction.sites.contact_phone} />
                )}
              </>
            )}
          </div>

          {/* Location & Purpose */}
          <div>
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Location & Purpose</h4>
            {isInward ? (
              <DetailRow icon={MapPin} label="Store Location" value={transaction.store_locations?.name} />
            ) : (
              <DetailRow icon={MapPin} label="From Location" value={transaction.store_locations?.name} />
            )}
            {!isInward && <DetailRow label="Purpose" value={transaction.purposes?.name} />}
            {!isInward && <DetailRow icon={Calendar} label="Expected Return" value={
              transaction.expected_return_date
                ? new Date(transaction.expected_return_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                : null
            } />}
          </div>

          {/* References */}
          {(transaction.invoice_number || transaction.po_number || transaction.challan_number) && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">References</h4>
              <DetailRow icon={FileText} label="Challan No." value={transaction.challan_number} />
              <DetailRow icon={Hash} label="Invoice No." value={transaction.invoice_number} />
              <DetailRow label="PO No." value={transaction.po_number} />
            </div>
          )}

          {/* Remarks */}
          {transaction.remarks && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Remarks</h4>
              <div className="p-3 bg-muted rounded-lg text-sm italic">{transaction.remarks}</div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
