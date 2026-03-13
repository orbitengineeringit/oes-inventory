import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ArrowDownToLine, ArrowUpFromLine, RotateCcw, Edit, Clock, Package, MapPin, User, FileText, Hash } from 'lucide-react';

interface HistoryItem {
  id: string;
  action_type: string;
  material_name: string | null;
  material_id: string | null;
  quantity: number | null;
  performed_by: string | null;
  employee_name: string | null;
  site_name: string | null;
  vendor_name: string | null;
  from_location: string | null;
  to_location: string | null;
  condition: string | null;
  invoice_number: string | null;
  po_number: string | null;
  field_changed: string | null;
  old_value: string | null;
  new_value: string | null;
  edit_reason: string | null;
  remarks: string | null;
  serial_numbers: string[] | null;
  created_at: string;
  created_by: string | null;
  transaction_id: string | null;
  user_email?: string | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  item: HistoryItem | null;
}

const getActionBadge = (type: string) => {
  const variants: Record<string, { label: string; className: string }> = {
    inward: { label: 'Inward', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
    outward: { label: 'Outward', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
    issue_employee: { label: 'Issue (Employee)', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
    issue_site: { label: 'Issue (Site)', className: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
    return: { label: 'Return', className: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
    edit: { label: 'Edited', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' },
    transfer: { label: 'Transfer', className: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20' },
    status_change: { label: 'Status Change', className: 'bg-slate-500/10 text-slate-600 border-slate-500/20' },
    adjustment: { label: 'Adjustment', className: 'bg-pink-500/10 text-pink-600 border-pink-500/20' },
  };
  return variants[type] || { label: type, className: '' };
};

const getActionIcon = (type: string) => {
  switch (type) {
    case 'inward': return <ArrowDownToLine className="h-5 w-5 text-green-600" />;
    case 'outward':
    case 'issue_employee':
    case 'issue_site': return <ArrowUpFromLine className="h-5 w-5 text-orange-600" />;
    case 'return': return <RotateCcw className="h-5 w-5 text-blue-600" />;
    case 'edit': return <Edit className="h-5 w-5 text-yellow-600" />;
    default: return <Clock className="h-5 w-5 text-muted-foreground" />;
  }
};

const DetailRow = ({ label, value, icon: Icon }: { label: string; value: string | null | undefined; icon?: any }) => {
  if (!value) return null;
  return (
    <div className="flex justify-between items-center py-2 border-b border-dashed border-muted last:border-b-0">
      <span className="text-sm text-muted-foreground flex items-center gap-2">
        {Icon && <Icon className="h-3.5 w-3.5" />}
        {label}
      </span>
      <span className="text-sm font-medium text-right max-w-[60%]">{value}</span>
    </div>
  );
};

export const HistoryDetailDialog = ({ open, onClose, item }: Props) => {
  if (!item) return null;

  const badge = getActionBadge(item.action_type);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {getActionIcon(item.action_type)}
            History Detail
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Header Info */}
          <div className="flex items-center justify-between">
            <Badge variant="outline" className={`${badge.className} text-sm px-3 py-1`}>
              {badge.label}
            </Badge>
            <div className="text-right">
              <div className="text-sm font-medium">{new Date(item.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
              <div className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}</div>
            </div>
          </div>

          <Separator />

          {/* Material Info */}
          <div>
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Material Information</h4>
            <DetailRow icon={Package} label="Material" value={item.material_name} />
            <DetailRow label="Quantity" value={item.quantity?.toString()} />
            <DetailRow label="Condition" value={item.condition ? item.condition.charAt(0).toUpperCase() + item.condition.slice(1) : null} />
          </div>

          {/* Serial Numbers */}
          {item.serial_numbers && item.serial_numbers.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Serial Numbers ({item.serial_numbers.length})</h4>
              <div className="flex flex-wrap gap-1 max-h-[120px] overflow-y-auto">
                {item.serial_numbers.map((sn, i) => (
                  <Badge key={i} variant="secondary" className="font-mono text-xs">{sn}</Badge>
                ))}
              </div>
            </div>
          )}

          {/* People & Places */}
          {(item.performed_by || item.employee_name || item.site_name || item.vendor_name || (item as any).user_email) && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">People & Places</h4>
              <DetailRow icon={User} label="Performed By" value={item.performed_by} />
              {(item as any).user_email && (item as any).user_email !== item.performed_by && (
                <DetailRow label="User Account" value={(item as any).user_email} />
              )}
              <DetailRow label="Employee" value={item.employee_name} />
              <DetailRow label="Site" value={item.site_name} />
              <DetailRow label="Vendor" value={item.vendor_name} />
            </div>
          )}

          {/* Location */}
          {(item.from_location || item.to_location) && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Location</h4>
              <DetailRow icon={MapPin} label="From" value={item.from_location} />
              <DetailRow icon={MapPin} label="To" value={item.to_location} />
            </div>
          )}

          {/* References */}
          {(item.invoice_number || item.po_number || item.transaction_id) && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">References</h4>
              <DetailRow icon={FileText} label="Invoice No." value={item.invoice_number} />
              <DetailRow icon={Hash} label="PO No." value={item.po_number} />
              <DetailRow label="Transaction ID" value={item.transaction_id ? item.transaction_id.substring(0, 8).toUpperCase() : null} />
              <DetailRow label="Record ID" value={item.id ? item.id.substring(0, 8).toUpperCase() : null} />
            </div>
          )}

          {/* Edit Details */}
          {item.action_type === 'edit' && (item.field_changed || item.old_value || item.new_value) && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Edit Details</h4>
              <DetailRow label="Field Changed" value={item.field_changed} />
              <div className="flex items-center gap-2 py-2">
                <div className="flex-1 p-2 bg-red-50 dark:bg-red-950/30 rounded border border-red-200 dark:border-red-900">
                  <div className="text-xs text-red-600 dark:text-red-400">Old Value</div>
                  <div className="text-sm font-medium">{item.old_value || '-'}</div>
                </div>
                <span className="text-muted-foreground">→</span>
                <div className="flex-1 p-2 bg-green-50 dark:bg-green-950/30 rounded border border-green-200 dark:border-green-900">
                  <div className="text-xs text-green-600 dark:text-green-400">New Value</div>
                  <div className="text-sm font-medium">{item.new_value || '-'}</div>
                </div>
              </div>
              <DetailRow label="Reason" value={item.edit_reason} />
            </div>
          )}

          {/* Remarks */}
          {item.remarks && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Remarks</h4>
              <div className="p-3 bg-muted rounded-lg text-sm italic">{item.remarks}</div>
            </div>
          )}

          {/* Timestamp Footer */}
          <Separator />
          <div className="text-xs text-muted-foreground space-y-1">
            <div className="flex justify-between">
              <span>Created</span>
              <span>{new Date(item.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}</span>
            </div>
            {item.created_by && (
              <div className="flex justify-between">
                <span>Created By (ID)</span>
                <span className="font-mono">{item.created_by.substring(0, 8).toUpperCase()}</span>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
