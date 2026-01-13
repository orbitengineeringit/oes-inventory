import { Check, Circle, Clock, X } from 'lucide-react';
import type { RequestStatus } from './RequestStatusBadge';

interface Props {
  status: RequestStatus;
}

const workflowSteps = [
  { key: 'draft', label: 'Draft' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'manager_approved', label: 'Manager Approval' },
  { key: 'quotation_added', label: 'Quotation' },
  { key: 'owner_approved', label: 'Owner Approval' },
  { key: 'payment_completed', label: 'Payment' },
  { key: 'inward_completed', label: 'Inward' },
  { key: 'inventory_updated', label: 'Completed' },
];

const statusOrder: Record<string, number> = {
  draft: 0,
  submitted: 1,
  manager_approved: 2,
  manager_rejected: 2,
  quotation_pending: 3,
  quotation_added: 3,
  owner_approved: 4,
  owner_rejected: 4,
  re_quotation_requested: 3,
  payment_pending: 5,
  payment_completed: 5,
  inward_pending: 6,
  inward_completed: 6,
  inventory_updated: 7,
  cancelled: -1,
};

const rejectedStatuses = ['manager_rejected', 'owner_rejected', 'cancelled'];

export const RequestWorkflowProgress = ({ status }: Props) => {
  const currentIndex = statusOrder[status] ?? 0;
  const isRejected = rejectedStatuses.includes(status);

  return (
    <div className="w-full py-4">
      <div className="flex items-center justify-between">
        {workflowSteps.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = index === currentIndex;
          const isPending = index > currentIndex;

          return (
            <div key={step.key} className="flex flex-col items-center flex-1 relative">
              {/* Connector line */}
              {index > 0 && (
                <div
                  className={`absolute top-4 right-1/2 w-full h-0.5 -translate-y-1/2 ${
                    isCompleted ? 'bg-green-500' : 'bg-muted'
                  }`}
                  style={{ zIndex: 0 }}
                />
              )}
              
              {/* Step circle */}
              <div
                className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                  isRejected && isCurrent
                    ? 'bg-destructive border-destructive text-destructive-foreground'
                    : isCompleted
                    ? 'bg-green-500 border-green-500 text-white'
                    : isCurrent
                    ? 'bg-primary border-primary text-primary-foreground'
                    : 'bg-background border-muted text-muted-foreground'
                }`}
              >
                {isRejected && isCurrent ? (
                  <X className="h-4 w-4" />
                ) : isCompleted ? (
                  <Check className="h-4 w-4" />
                ) : isCurrent ? (
                  <Clock className="h-4 w-4" />
                ) : (
                  <Circle className="h-4 w-4" />
                )}
              </div>
              
              {/* Step label */}
              <span
                className={`mt-2 text-xs text-center ${
                  isCurrent ? 'font-semibold text-foreground' : 'text-muted-foreground'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
