import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { EmployeePinVerification } from '@/components/employee/EmployeePinVerification';
import { toast } from 'sonner';
import { Plus, Eye, FileText, Clock, CheckCircle, User, LogOut } from 'lucide-react';
import { RequestStatusBadge, type RequestStatus } from '@/components/requests/RequestStatusBadge';
import { formatDistanceToNow } from 'date-fns';

interface MaterialRequest {
  id: string;
  request_number: string;
  material_name: string;
  model_no: string | null;
  quantity: number;
  unit: string;
  project_name: string | null;
  site_id: string | null;
  required_date: string | null;
  status: RequestStatus;
  created_at: string;
  requested_by_employee_id: string | null;
  assigned_manager_ids: string[] | null;
  sites?: { name: string } | null;
}

// Designation names for workflow access
const MANAGER_DESIGNATIONS = ['Manager', 'Project Manager', 'Operations Manager', 'Sales Manager'];
const OWNER_DESIGNATION = 'Owner';
const ACCOUNTS_DESIGNATION = 'Accounts';

const MaterialRequests = () => {
  const navigate = useNavigate();
  const { currentEmployee, isVerified, logout } = useEmployeeSession();
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [showPinDialog, setShowPinDialog] = useState(false);
  const [employees, setEmployees] = useState<Map<string, string>>(new Map());

  // Get current employee designation
  const currentDesignation = currentEmployee?.designation_name || '';
  const isManager = MANAGER_DESIGNATIONS.includes(currentDesignation);
  const isOwner = currentDesignation === OWNER_DESIGNATION;
  const isAccounts = currentDesignation === ACCOUNTS_DESIGNATION;
  const isService = !isManager && !isOwner && !isAccounts;

  useEffect(() => {
    fetchRequests();
    fetchEmployees();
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

  // Check if current employee is an assigned manager
  const isAssignedManager = (request: MaterialRequest) => {
    if (!currentEmployee || !request.assigned_manager_ids) return false;
    return request.assigned_manager_ids.includes(currentEmployee.id);
  };

  // Filter requests based on designation and workflow visibility
  const getFilteredRequests = () => {
    if (!currentEmployee) {
      // Show all non-draft requests for anonymous users
      return requests;
    }

    switch (activeTab) {
      case 'my':
        return requests.filter(r => r.requested_by_employee_id === currentEmployee.id);
      
      case 'pending':
        return requests.filter(r => {
          // Manager: Show submitted requests assigned to them
          if (isManager && isAssignedManager(r) && r.status === 'submitted') return true;
          // Manager: Show requests pending quotation where they are assigned
          if (isManager && isAssignedManager(r) && ['manager_approved', 'quotation_pending', 'quotation_added'].includes(r.status)) return true;
          // Owner: Show requests with quotation_added status
          if (isOwner && r.status === 'quotation_added') return true;
          // Owner: Show re_quotation_requested
          if (isOwner && r.status === 're_quotation_requested') return true;
          // Accounts: Show payment_pending
          if (isAccounts && r.status === 'payment_pending') return true;
          return false;
        });
      
      default:
        // Filter based on designation visibility
        return requests.filter(r => {
          // Service can see their own requests
          if (r.requested_by_employee_id === currentEmployee.id) return true;
          // Manager can see submitted and beyond (except owner-stage requests without quotation)
          if (isManager && isAssignedManager(r)) return true;
          // Owner can see requests with quotation_added and beyond
          if (isOwner && ['quotation_added', 'owner_approved', 'owner_rejected', 're_quotation_requested', 'payment_pending', 'payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated'].includes(r.status)) return true;
          // Accounts can see payment_pending and beyond
          if (isAccounts && ['payment_pending', 'payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated'].includes(r.status)) return true;
          return false;
        });
    }
  };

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
    if (isAccounts) {
      return requests.filter(r => r.status === 'payment_pending').length;
    }
    return 0;
  };
  
  const pendingApproval = getPendingCount();
  const completed = requests.filter(r => r.status === 'inventory_updated').length;

  const columns = [
    {
      key: 'request_number',
      header: 'Request #',
      render: (item: MaterialRequest) => (
        <span className="font-mono font-medium">{item.request_number}</span>
      )
    },
    {
      key: 'material_name',
      header: 'Material',
      render: (item: MaterialRequest) => (
        <div>
          <p className="font-medium">{item.material_name}</p>
          {item.model_no && <p className="text-xs text-muted-foreground">{item.model_no}</p>}
        </div>
      )
    },
    {
      key: 'requested_by',
      header: 'Requested By',
      render: (item: MaterialRequest) => (
        <span className="text-sm">
          {item.requested_by_employee_id ? employees.get(item.requested_by_employee_id) || 'Unknown' : '-'}
        </span>
      )
    },
    {
      key: 'quantity',
      header: 'Qty',
      render: (item: MaterialRequest) => `${item.quantity} ${item.unit}`
    },
    {
      key: 'project_name',
      header: 'Project/Site',
      render: (item: MaterialRequest) => (
        <div>
          {item.project_name && <p className="font-medium">{item.project_name}</p>}
          {item.sites?.name && <p className="text-xs text-muted-foreground">{item.sites.name}</p>}
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: MaterialRequest) => <RequestStatusBadge status={item.status} />
    },
    {
      key: 'created_at',
      header: 'Created',
      render: (item: MaterialRequest) => formatDistanceToNow(new Date(item.created_at), { addSuffix: true })
    },
    {
      key: 'actions',
      header: '',
      render: (item: MaterialRequest) => (
        <Button 
          variant="ghost" 
          size="sm"
          onClick={() => navigate(`/material-requests/${item.id}`)}
        >
          <Eye className="h-4 w-4" />
        </Button>
      )
    }
  ];

  return (
    <MainLayout>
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
        {(isManager || isOwner || isAccounts) && (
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
      <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-4">
        <TabsList className="w-full flex flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="all" className="flex-1 min-w-[60px] text-xs sm:text-sm">All</TabsTrigger>
          <TabsTrigger value="my" className="flex-1 min-w-[60px] text-xs sm:text-sm">My Requests</TabsTrigger>
          {(isManager || isOwner || isAccounts) && pendingApproval > 0 && (
            <TabsTrigger value="pending" className="flex-1 min-w-[80px] text-xs sm:text-sm relative">
              Pending
              <span className="ml-1 bg-orange-500 text-white text-xs px-1 py-0.5 rounded-full">
                {pendingApproval}
              </span>
            </TabsTrigger>
          )}
        </TabsList>
      </Tabs>

      <DataTable
        data={getFilteredRequests()}
        columns={columns}
        searchPlaceholder="Search requests..."
        searchKeys={['request_number', 'material_name', 'project_name']}
        isLoading={loading}
        emptyMessage="No requests found"
      />

      <EmployeePinVerification
        open={showPinDialog}
        onClose={() => setShowPinDialog(false)}
        onSuccess={() => {
          setShowPinDialog(false);
          fetchRequests();
        }}
      />
    </MainLayout>
  );
};

export default MaterialRequests;
