import { Badge } from '@/components/ui/badge';

export type RequestStatus = 
  | 'submitted'
  | 'manager_approved'
  | 'manager_rejected'
  | 'quotation_pending'
  | 'quotation_added'
  | 'owner_approved'
  | 'owner_rejected'
  | 're_quotation_requested'
  | 'payment_pending'
  | 'payment_completed'
  | 'inward_pending'
  | 'inward_completed'
  | 'inventory_updated'
  | 'cancelled';

interface Props {
  status: RequestStatus;
  size?: 'sm' | 'default';
}

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string }> = {
  submitted: { label: 'Submitted', variant: 'outline', className: 'bg-blue-500/10 text-blue-600 border-blue-300' },
  manager_approved: { label: 'Manager Approved', variant: 'outline', className: 'bg-green-500/10 text-green-600 border-green-300' },
  manager_rejected: { label: 'Manager Rejected', variant: 'destructive' },
  quotation_pending: { label: 'Quotation Pending', variant: 'outline', className: 'bg-orange-500/10 text-orange-600 border-orange-300' },
  quotation_added: { label: 'Quotation Added', variant: 'outline', className: 'bg-purple-500/10 text-purple-600 border-purple-300' },
  owner_approved: { label: 'Owner Approved', variant: 'outline', className: 'bg-emerald-500/10 text-emerald-600 border-emerald-300' },
  owner_rejected: { label: 'Owner Rejected', variant: 'destructive' },
  re_quotation_requested: { label: 'Re-quotation Requested', variant: 'outline', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-300' },
  payment_pending: { label: 'Payment Pending', variant: 'outline', className: 'bg-amber-500/10 text-amber-600 border-amber-300' },
  payment_completed: { label: 'Payment Completed', variant: 'outline', className: 'bg-teal-500/10 text-teal-600 border-teal-300' },
  inward_pending: { label: 'Inward Pending', variant: 'outline', className: 'bg-indigo-500/10 text-indigo-600 border-indigo-300' },
  inward_completed: { label: 'Inward Completed', variant: 'outline', className: 'bg-cyan-500/10 text-cyan-600 border-cyan-300' },
  inventory_updated: { label: 'Completed', variant: 'default', className: 'bg-green-600 text-white' },
  cancelled: { label: 'Cancelled', variant: 'destructive' },
  approved: { label: 'Approved', variant: 'outline', className: 'bg-green-500/10 text-green-600 border-green-300' },
};

export const RequestStatusBadge = ({ status, size = 'default' }: Props) => {
  // Normalize status - handle snake_case and other variations
  const normalizedStatus = status?.toLowerCase?.() || status;
  const config = statusConfig[normalizedStatus] || { 
    label: status ? status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) : 'Unknown', 
    variant: 'secondary' as const 
  };
  
  return (
    <Badge 
      variant={config.variant} 
      className={`${config.className || ''} ${size === 'sm' ? 'text-xs px-1.5 py-0' : ''}`}
    >
      {config.label}
    </Badge>
  );
};
