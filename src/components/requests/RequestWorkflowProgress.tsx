import { Check, Circle, Clock, X } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import type { RequestStatus } from './RequestStatusBadge';

interface Props {
  status: RequestStatus;
}

// Workflow steps - NO DRAFT
const workflowSteps = [
  { key: 'submitted', label: 'Submitted', shortLabel: 'Submit' },
  { key: 'manager_approved', label: 'Manager Approval', shortLabel: 'Manager' },
  { key: 'quotation_added', label: 'Quotation', shortLabel: 'Quote' },
  { key: 'owner_approved', label: 'Owner Approval', shortLabel: 'Owner' },
  { key: 'payment_completed', label: 'Payment', shortLabel: 'Payment' },
  { key: 'inward_completed', label: 'Inward', shortLabel: 'Inward' },
  { key: 'inventory_updated', label: 'Completed', shortLabel: 'Done' },
];

const statusOrder: Record<string, number> = {
  submitted: 0,
  manager_approved: 1,
  manager_rejected: 1,
  quotation_pending: 2,
  quotation_added: 2,
  owner_approved: 3,
  owner_rejected: 3,
  re_quotation_requested: 2,
  payment_pending: 4,
  payment_completed: 4,
  inward_pending: 5,
  inward_completed: 5,
  inventory_updated: 6,
  cancelled: -1,
};

const rejectedStatuses = ['manager_rejected', 'owner_rejected', 'cancelled'];

// Status that shows the step is "in progress" but not yet complete
const inProgressStatuses: Record<string, number> = {
  quotation_pending: 2,
  payment_pending: 4,
  inward_pending: 5,
};

export const RequestWorkflowProgress = ({ status }: Props) => {
  const currentIndex = statusOrder[status] ?? 0;
  const isRejected = rejectedStatuses.includes(status);
  const isInProgress = status in inProgressStatuses;
  const isMobile = useIsMobile();

  return (
    <div className="w-full py-2 sm:py-4 overflow-x-auto">
      <div className={`flex items-center ${isMobile ? 'min-w-max px-2' : 'justify-between'}`}>
        {workflowSteps.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = index === currentIndex;
          const isPending = index > currentIndex;

          // Special handling for pending states
          let effectiveCompleted = isCompleted;
          if (status === 'payment_pending' && index <= 3) effectiveCompleted = true;
          if (status === 'inward_pending' && index <= 4) effectiveCompleted = true;

          const showInProgress = isCurrent && isInProgress && !isRejected;

          return (
            <div 
              key={step.key} 
              className={`flex flex-col items-center relative ${isMobile ? 'flex-shrink-0 w-14' : 'flex-1'}`}
            >
              {/* Connector line */}
              {index > 0 && (
                <div
                  className={`absolute top-3 sm:top-4 right-1/2 h-0.5 ${
                    effectiveCompleted ? 'bg-green-500' : 'bg-muted'
                  } ${isMobile ? 'w-14' : 'w-full'}`}
                  style={{ zIndex: 0 }}
                />
              )}
              
              {/* Step circle */}
              <div
                className={`relative z-10 flex items-center justify-center rounded-full border-2 ${
                  isMobile ? 'w-6 h-6' : 'w-8 h-8'
                } ${
                  isRejected && isCurrent
                    ? 'bg-destructive border-destructive text-destructive-foreground'
                    : effectiveCompleted
                    ? 'bg-green-500 border-green-500 text-white'
                    : showInProgress
                    ? 'bg-amber-500 border-amber-500 text-white'
                    : isCurrent
                    ? 'bg-primary border-primary text-primary-foreground'
                    : 'bg-background border-muted text-muted-foreground'
                }`}
              >
                {isRejected && isCurrent ? (
                  <X className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'}`} />
                ) : effectiveCompleted ? (
                  <Check className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'}`} />
                ) : showInProgress ? (
                  <Clock className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'}`} />
                ) : isCurrent ? (
                  <Clock className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'}`} />
                ) : (
                  <Circle className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'}`} />
                )}
              </div>
              
              {/* Step label */}
              <span
                className={`mt-1 sm:mt-2 text-center leading-tight ${
                  isMobile ? 'text-[10px] w-14' : 'text-xs'
                } ${
                  isCurrent ? 'font-semibold text-foreground' : 'text-muted-foreground'
                }`}
              >
                {isMobile ? step.shortLabel : step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
