import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { EmployeePinVerification } from '@/components/employee/EmployeePinVerification';
import { toast } from 'sonner';
import { Plus, Eye, FileText, Clock, CheckCircle, User, LogOut, Search, ChevronLeft, ChevronRight, Loader2, Filter, Zap } from 'lucide-react';
import { RequestStatusBadge, type RequestStatus } from '@/components/requests/RequestStatusBadge';
import { formatDistanceToNow, format } from 'date-fns';

interface MaterialRequest {
  id: string;
  request_number: string;
  material_name: string;
  model_no: string | null;
  request_type?: 'purchase' | 'other';
  quantity: number;
  unit: string;
  project_name: string | null;
  site_id: string | null;
  required_date: string | null;
  status: RequestStatus;
  priority?: string;
  created_at: string;
  requested_by_employee_id: string | null;
  assigned_manager_ids: string[] | null;
  sites?: { name: string } | null;
}

// Designation names for workflow access
const MANAGER_DESIGNATIONS = ['Manager', 'Project Manager', 'Operations Manager', 'Sales Manager'];
const OWNER_DESIGNATION = 'Owner';
const ACCOUNTS_DESIGNATION = 'Accounts';
const ADMIN_DESIGNATION = 'Admin';

const MaterialRequests = () => {
  const navigate = useNavigate();
  const { currentEmployee, isVerified, logout } = useEmployeeSession();
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [showPinDialog, setShowPinDialog] = useState(false);
  const [employees, setEmployees] = useState<Map<string, string>>(new Map());
  const [sites, setSites] = useState<{ id: string; name: string }[]>([]);
  
  // Search and pagination state
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Advanced filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [requestTypeFilter, setRequestTypeFilter] = useState('all');
  const [siteFilter, setSiteFilter] = useState('all');

  // Get current employee designation
  const currentDesignation = currentEmployee?.designation_name || '';
  const isManager = MANAGER_DESIGNATIONS.includes(currentDesignation);
  const isOwner = currentDesignation === OWNER_DESIGNATION;
  const isAccounts = currentDesignation === ACCOUNTS_DESIGNATION;
  const isCEOAdmin = currentDesignation === ADMIN_DESIGNATION;
  const isService = !isManager && !isOwner && !isAccounts && !isCEOAdmin;

  useEffect(() => {
    fetchRequests();
    fetchEmployees();
    fetchSites();
  }, []);

  const fetchRequests = async () => {
    try {
      const { data, error } = await supabase
        .from('material_requests')
        .select('*, sites(name)')
        .neq('status', 'draft') // Never show drafts since they don't exist anymore
        .order('created_at', { ascending: false });

      if (error) throw error;
      // Filter out any legacy drafts from the data
      const filteredData = (data || []).filter(r => r.status !== 'draft') as MaterialRequest[];
      setRequests(filteredData);
    } catch (error: any) {
      toast.error('Failed to fetch requests');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const { data } = await supabase
        .from('employees')
        .select('id, name')
        .eq('is_active', true);
      
      const empMap = new Map<string, string>();
      (data || []).forEach(e => empMap.set(e.id, e.name));
      setEmployees(empMap);
    } catch (error) {
      console.error('Error fetching employees:', error);
    }
  };

  const fetchSites = async () => {
    try {
      const { data } = await supabase
        .from('sites')
        .select('id, name')
        .eq('is_active', true)
        .order('name');
      
      setSites(data || []);
    } catch (error) {
      console.error('Error fetching sites:', error);
    }
  };

  // Check if current employee is an assigned manager
  const isAssignedManager = (request: MaterialRequest) => {
    if (!currentEmployee || !request.assigned_manager_ids) return false;
    return request.assigned_manager_ids.includes(currentEmployee.id);
  };

  // Filter requests based on designation and workflow visibility
  const getFilteredRequests = () => {
    let filtered = requests;
    
    if (currentEmployee) {
      switch (activeTab) {
        case 'my':
          filtered = requests.filter(r => r.requested_by_employee_id === currentEmployee.id);
          break;
        
        case 'pending':
          filtered = requests.filter(r => {
            // Manager: Show submitted requests assigned to them
            if (isManager && isAssignedManager(r) && r.status === 'submitted') return true;
            // Manager: Show requests pending quotation where they are assigned
            if (isManager && isAssignedManager(r) && ['manager_approved', 'quotation_pending', 'quotation_added'].includes(r.status)) return true;
            // Owner: Show requests with quotation_added status
            if (isOwner && r.status === 'quotation_added') return true;
            // Owner: Show re_quotation_requested
            if (isOwner && r.status === 're_quotation_requested') return true;
            // Admin (CEO): Show quotation_added for under-threshold approval
            if (isCEOAdmin && r.status === 'quotation_added') return true;
            // Accounts: Show payment_pending
            if (isAccounts && r.status === 'payment_pending') return true;
            return false;
          });
          break;
        
        default:
          // Filter based on designation visibility
          filtered = requests.filter(r => {
            // Service can see their own requests
            if (r.requested_by_employee_id === currentEmployee.id) return true;
            // Manager can see submitted and beyond (except owner-stage requests without quotation)
            if (isManager && isAssignedManager(r)) return true;
            // Owner can see requests with quotation_added and beyond
            if (isOwner && ['quotation_added', 'owner_approved', 'owner_rejected', 're_quotation_requested', 'payment_pending', 'payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated'].includes(r.status)) return true;
            // Admin (CEO) can see all requests except drafts
            if (isCEOAdmin) return true;
            // Accounts can see payment_pending and beyond
            if (isAccounts && ['payment_pending', 'payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated'].includes(r.status)) return true;
            return false;
          });
      }
    }
    
    // Apply advanced filters
    if (statusFilter !== 'all') {
      filtered = filtered.filter(r => r.status === statusFilter);
    }
    if (requestTypeFilter !== 'all') {
      filtered = filtered.filter(r => (r.request_type || 'purchase') === requestTypeFilter);
    }
    if (siteFilter !== 'all') {
      filtered = filtered.filter(r => r.site_id === siteFilter);
    }
    
    // Apply search filter across ALL columns
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(r => {
        const requestNumber = r.request_number?.toLowerCase() || '';
        const materialName = r.material_name?.toLowerCase() || '';
        const requestedByName = (r.requested_by_employee_id ? employees.get(r.requested_by_employee_id) || '' : '').toLowerCase();
        const quantity = `${r.quantity} ${r.unit}`.toLowerCase();
        const projectName = r.project_name?.toLowerCase() || '';
        const siteName = r.sites?.name?.toLowerCase() || '';
        const status = r.status?.toLowerCase() || '';
        const requestType = (r.request_type || '').toLowerCase();
        const createdDate = format(new Date(r.created_at), 'dd/MM/yyyy').toLowerCase();
        
        return (
          requestNumber.includes(query) ||
          materialName.includes(query) ||
          requestedByName.includes(query) ||
          quantity.includes(query) ||
          projectName.includes(query) ||
          siteName.includes(query) ||
          status.includes(query) ||
          requestType.includes(query) ||
          createdDate.includes(query)
        );
      });
    }
    
    return filtered;
  };

  const filteredData = getFilteredRequests();
  const totalPages = Math.ceil(filteredData.length / pageSize);
  const paginatedData = filteredData.slice((page - 1) * pageSize, page * pageSize);

  // Stats based on designation
  const myRequests = requests.filter(r => r.requested_by_employee_id === currentEmployee?.id).length;
  
  // Pending count based on designation
  const getPendingCount = () => {
    if (!currentEmployee) return 0;
    if (isManager) {
      return requests.filter(r => isAssignedManager(r) && ['submitted', 'manager_approved', 'quotation_pending'].includes(r.status)).length;
    }
    if (isOwner) {
      return requests.filter(r => r.status === 'quotation_added').length;
    }
    if (isCEOAdmin) {
      return requests.filter(r => r.status === 'quotation_added').length;
    }
    if (isAccounts) {
      return requests.filter(r => r.status === 'payment_pending').length;
    }
    return 0;
  };
  
  const pendingApproval = getPendingCount();
  const completed = requests.filter(r => r.status === 'inventory_updated').length;

  return (
    <>
      <PageHeader
        title="Material Requests"
        description="Create and track material procurement requests"
        action={
          <div className="flex items-center gap-2">
            {isVerified && currentEmployee && (
              <>
                <Badge variant="outline" className="flex items-center gap-1 hidden sm:flex">
                  <User className="h-3 w-3" />
                  {currentEmployee.name}
                  {currentEmployee.designation_name && (
                    <span className="text-xs text-muted-foreground">({currentEmployee.designation_name})</span>
                  )}
                </Badge>
                <Button variant="ghost" size="sm" onClick={logout} title="Logout">
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            )}
            <Button onClick={() => navigate('/material-requests/new')}>
              <Plus className="h-4 w-4 mr-2" />
              New Request
            </Button>
          </div>
        }
      />

      {/* Current Employee Indicator */}
      {!isVerified && (
        <Card className="mb-4 border-blue-500/50 bg-blue-500/10">
          <CardContent className="py-3 flex items-center justify-between">
            <span className="text-sm">Verify your identity to see your requests</span>
            <Button onClick={() => setShowPinDialog(true)} size="sm" variant="outline">
              Verify
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        <Card className="cursor-pointer hover:bg-muted/50" onClick={() => setActiveTab('my')}>
          <CardContent className="p-3 sm:p-4 flex items-center gap-2 sm:gap-3">
            <FileText className="h-6 w-6 sm:h-8 sm:w-8 text-primary shrink-0" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-muted-foreground truncate">My Requests</p>
              <p className="text-xl sm:text-2xl font-bold">{myRequests}</p>
            </div>
          </CardContent>
        </Card>
        {(isManager || isOwner || isAccounts || isCEOAdmin) && (
          <Card className="cursor-pointer hover:bg-muted/50" onClick={() => setActiveTab('pending')}>
            <CardContent className="p-3 sm:p-4 flex items-center gap-2 sm:gap-3">
              <Clock className="h-6 w-6 sm:h-8 sm:w-8 text-orange-500 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-muted-foreground truncate">Pending Action</p>
                <p className="text-xl sm:text-2xl font-bold text-orange-500">{pendingApproval}</p>
              </div>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardContent className="p-3 sm:p-4 flex items-center gap-2 sm:gap-3">
            <CheckCircle className="h-6 w-6 sm:h-8 sm:w-8 text-green-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-muted-foreground truncate">Completed</p>
              <p className="text-xl sm:text-2xl font-bold text-green-500">{completed}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setPage(1); }} className="mb-4">
        <TabsList className="w-full flex flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="all" className="flex-1 min-w-[60px] text-xs sm:text-sm">All</TabsTrigger>
          <TabsTrigger value="my" className="flex-1 min-w-[60px] text-xs sm:text-sm">My Requests</TabsTrigger>
          {(isManager || isOwner || isAccounts || isCEOAdmin) && pendingApproval > 0 && (
            <TabsTrigger value="pending" className="flex-1 min-w-[80px] text-xs sm:text-sm relative">
              Pending
              <span className="ml-1 bg-orange-500 text-white text-xs px-1 py-0.5 rounded-full">
                {pendingApproval}
              </span>
            </TabsTrigger>
          )}
        </TabsList>
      </Tabs>

      {/* Search and Filters */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by request #, material, requester, project, status..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
        </div>
        
        {/* Advanced Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="submitted">Submitted</SelectItem>
              <SelectItem value="manager_approved">Manager Approved</SelectItem>
              <SelectItem value="quotation_pending">Quotation Pending</SelectItem>
              <SelectItem value="quotation_added">Quotation Added</SelectItem>
              <SelectItem value="owner_approved">Owner Approved</SelectItem>
              <SelectItem value="payment_pending">Payment Pending</SelectItem>
              <SelectItem value="payment_completed">Payment Completed</SelectItem>
              <SelectItem value="inward_pending">Inward Pending</SelectItem>
              <SelectItem value="inventory_updated">Completed</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={requestTypeFilter} onValueChange={(v) => { setRequestTypeFilter(v); setPage(1); }}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="purchase">Purchase</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={siteFilter} onValueChange={(v) => { setSiteFilter(v); setPage(1); }}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All Sites" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sites</SelectItem>
              {sites.map((site) => (
                <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Table with horizontal scroll on mobile */}
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <ScrollArea className="w-full">
            <div className="min-w-[800px]">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="whitespace-nowrap">Request #</TableHead>
                    <TableHead className="whitespace-nowrap">Material</TableHead>
                    <TableHead className="whitespace-nowrap">Requested By</TableHead>
                    <TableHead className="whitespace-nowrap">Qty</TableHead>
                    <TableHead className="whitespace-nowrap">Project/Site</TableHead>
                    <TableHead className="whitespace-nowrap">Status</TableHead>
                    <TableHead className="whitespace-nowrap">Created</TableHead>
                    <TableHead className="whitespace-nowrap"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="h-32 text-center">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : paginatedData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                        No requests found
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedData.map((item) => (
                      <TableRow key={item.id} className="hover:bg-muted/30">
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {item.priority === 'urgent' && <Zap className="h-4 w-4 text-orange-500" />}
                            <span className="font-mono font-medium">{item.request_number}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{item.material_name}</p>
                            {item.model_no && <p className="text-xs text-muted-foreground">{item.model_no}</p>}
                            {(item.request_type || 'purchase') && (
                              <p className="text-xs text-muted-foreground mt-1">
                                {(item.request_type || 'purchase') === 'other' ? 'Other Request' : 'Purchase Request'}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {item.requested_by_employee_id ? employees.get(item.requested_by_employee_id) || 'Unknown' : '-'}
                          </span>
                        </TableCell>
                        <TableCell>{item.quantity} {item.unit}</TableCell>
                        <TableCell>
                          <div>
                            {item.project_name && <p className="font-medium">{item.project_name}</p>}
                            {item.sites?.name && <p className="text-xs text-muted-foreground">{item.sites.name}</p>}
                          </div>
                        </TableCell>
                        <TableCell><RequestStatusBadge status={item.status} /></TableCell>
                        <TableCell>{formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}</TableCell>
                        <TableCell>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => navigate(`/material-requests/${item.id}`)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground text-center sm:text-left">
              Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, filteredData.length)} of {filteredData.length}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm whitespace-nowrap">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <EmployeePinVerification
        open={showPinDialog}
        onClose={() => setShowPinDialog(false)}
        onSuccess={() => {
          setShowPinDialog(false);
          fetchRequests();
        }}
      />
    </>
  );
};

export default MaterialRequests;