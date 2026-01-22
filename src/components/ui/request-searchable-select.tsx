import * as React from "react";
import { Check, Search, X, Package, User, MapPin, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";

export interface EligibleRequest {
  id: string;
  request_number: string;
  material_name: string;
  model_no: string | null;
  quantity: number;
  unit: string | null;
  request_type: string;
  status: string;
  created_at: string;
  site_name: string | null;
  site_location: string | null;
  requester_name: string | null;
  requested_by_employee_id: string | null;
}

interface RequestSearchableSelectProps {
  requests: EligibleRequest[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function RequestSearchableSelect({
  requests,
  value,
  onValueChange,
  placeholder = "Select a payment-completed request...",
  className,
  disabled = false,
}: RequestSearchableSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const selectedRequest = requests.find((r) => r.id === value);

  // Filter requests based on search - searches ALL visible fields
  const filteredRequests = React.useMemo(() => {
    if (!searchQuery.trim()) return requests;
    
    const query = searchQuery.toLowerCase().trim();
    return requests.filter((req) => {
      const searchableText = [
        req.request_number,
        req.material_name,
        req.model_no,
        req.request_type,
        req.requester_name,
        `${req.quantity} ${req.unit || 'pcs'}`,
        req.site_name,
        req.site_location,
        req.status === 'payment_completed' ? 'inward pending' : req.status,
        formatDistanceToNow(new Date(req.created_at), { addSuffix: true })
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      
      return searchableText.includes(query);
    });
  }, [requests, searchQuery]);

  const formatSelectedLabel = (req: EligibleRequest) => {
    return `${req.request_number} - ${req.material_name} (${req.quantity} ${req.unit || 'pcs'})`;
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "w-full justify-between font-normal h-auto min-h-10 py-2 border-green-300 dark:border-green-800",
            !value && "text-muted-foreground",
            className
          )}
          disabled={disabled}
        >
          <span className="truncate text-left">
            {selectedRequest ? formatSelectedLabel(selectedRequest) : placeholder}
          </span>
          <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-[var(--radix-popover-trigger-width)] p-0" 
        align="start"
      >
        {/* Search Input */}
        <div className="flex items-center border-b px-3 bg-muted/50">
          <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
          <input
            placeholder="Type anything to search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
            autoFocus
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="p-1 hover:bg-muted rounded"
            >
              <X className="h-4 w-4 opacity-50" />
            </button>
          )}
        </div>

        {/* Results Count */}
        <div className="px-3 py-1.5 text-xs text-muted-foreground border-b bg-muted/30">
          {filteredRequests.length} request{filteredRequests.length !== 1 ? 's' : ''} found
        </div>

        {/* Results List */}
        <ScrollArea className="max-h-[400px]">
          {filteredRequests.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              No requests match your search.
            </div>
          ) : (
            <div className="p-1">
              {filteredRequests.map((req) => {
                const isSelected = value === req.id;
                const timeAgo = formatDistanceToNow(new Date(req.created_at), { addSuffix: true });
                const statusLabel = 'Inward Pending';
                
                return (
                  <button
                    key={req.id}
                    onClick={() => {
                      onValueChange(req.id === value ? "" : req.id);
                      setOpen(false);
                      setSearchQuery("");
                    }}
                    className={cn(
                      "w-full text-left p-3 rounded-md cursor-pointer transition-colors",
                      "hover:bg-accent focus:bg-accent focus:outline-none",
                      isSelected && "bg-accent",
                      "border-b border-border/50 last:border-b-0"
                    )}
                  >
                    <div className="flex flex-col gap-1.5">
                      {/* Row 1: Request Number + Type + Check */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-primary text-sm">
                            {req.request_number}
                          </span>
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {req.request_type}
                          </Badge>
                        </div>
                        {isSelected && (
                          <Check className="h-4 w-4 text-primary shrink-0" />
                        )}
                      </div>
                      
                      {/* Row 2: Material Name */}
                      <div className="flex items-center gap-1.5 text-sm">
                        <Package className="h-3 w-3 text-muted-foreground shrink-0" />
                        <span className="font-medium">{req.material_name}</span>
                        {req.model_no && (
                          <span className="text-muted-foreground text-xs">({req.model_no})</span>
                        )}
                      </div>
                      
                      {/* Row 3: Requester + Quantity */}
                      {req.requester_name && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <User className="h-3 w-3 shrink-0" />
                          <span>{req.requester_name} – {req.quantity} {req.unit || 'pcs'}</span>
                        </div>
                      )}
                      
                      {/* Row 4: Site Location */}
                      {req.site_name && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span>
                            {req.site_name}
                            {req.site_location && `, ${req.site_location}`}
                          </span>
                        </div>
                      )}
                      
                      {/* Row 5: Status + Time */}
                      <div className="flex items-center gap-2 text-xs pt-0.5">
                        <Badge variant="secondary" className="text-[10px] py-0">
                          {statusLabel}
                        </Badge>
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Clock className="h-3 w-3 shrink-0" />
                          {timeAgo}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
