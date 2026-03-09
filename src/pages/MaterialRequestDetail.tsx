import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { useAuth } from '@/hooks/useAuth';
import { EmployeePinVerification } from '@/components/employee/EmployeePinVerification';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, Check, X, Plus, User, CreditCard, Package, Clock, AlertCircle, Shield, RotateCcw, Pencil, Trash2, Zap } from 'lucide-react';
import { RequestStatusBadge, type RequestStatus } from '@/components/requests/RequestStatusBadge';
import { RequestWorkflowProgress } from '@/components/requests/RequestWorkflowProgress';
import { MaterialPriceHistory } from '@/components/requests/MaterialPriceHistory';
import { format } from 'date-fns';
import { notifyRole, notifyCreator, notifyEmployees } from '@/lib/notifications';

// Designation names for workflow access
const MANAGER_DESIGNATIONS = ['Manager', 'Project Manager', 'Operations Manager', 'Sales Manager'];
const OWNER_DESIGNATION = 'Owner';
const ACCOUNTS_DESIGNATION = 'Accounts';
const STORE_DESIGNATION = 'Store';
const ADMIN_DESIGNATION = 'Admin';

const MaterialRequestDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { currentEmployee, isVerified } = useEmployeeSession();
  const { user } = useAuth();
  const userId = user?.id;
  
  const [request, setRequest] = useState<any>(null);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showPinDialog, setShowPinDialog] = useState(false);
  const [employees, setEmployees] = useState<Map<string, string>>(new Map());
  
  const [approveDialog, setApproveDialog] = useState(false);
  const [rejectDialog, setRejectDialog] = useState(false);
  const [quotationDialog, setQuotationDialog] = useState(false);
  const [ownerApproveDialog, setOwnerApproveDialog] = useState(false);
  const [ownerRejectDialog, setOwnerRejectDialog] = useState(false);
  const [adminApproveDialog, setAdminApproveDialog] = useState(false);
  const [managerFinalApproveDialog, setManagerFinalApproveDialog] = useState(false);
  const [reQuotationDialog, setReQuotationDialog] = useState(false);
  const [paymentDialog, setPaymentDialog] = useState(false);
  const [inwardDialog, setInwardDialog] = useState(false);
  const [markCompleteDialog, setMarkCompleteDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [managerThreshold, setManagerThreshold] = useState(1000);
  const [adminThreshold, setAdminThreshold] = useState(5000);
  
  const [quotationForm, setQuotationForm] = useState({ vendor_name: '', amount: '', lead_time: '', remarks: '' });
  const [paymentForm, setPaymentForm] = useState({ mode: '', reference: '', remarks: '' });
  const [inwardForm, setInwardForm] = useState({ quantity: '', remarks: '' });

  // Get current employee designation
  const currentDesignation = currentEmployee?.designation_name || '';
  const isManager = MANAGER_DESIGNATIONS.includes(currentDesignation);
  const isOwner = currentDesignation === OWNER_DESIGNATION;
  const isAccounts = currentDesignation === ACCOUNTS_DESIGNATION;
  const isStore = currentDesignation === STORE_DESIGNATION;
  const isCEOAdmin = currentDesignation === ADMIN_DESIGNATION;

  useEffect(() => {
    if (id) {
      fetchData();
      fetchEmployees();
      fetchThresholds();
    }
  }, [id]);

  const fetchData = async () => {
    try {
      const [reqRes, quotRes, histRes] = await Promise.all([
        supabase.from('material_requests').select('*, sites(name)').eq('id', id).single(),
        supabase.from('request_quotations').select('*').eq('request_id', id).order('created_at'),
        supabase.from('request_status_history').select('*').eq('request_id', id).order('created_at', { ascending: false }),
      ]);
      
      if (reqRes.error) throw reqRes.error;
      setRequest(reqRes.data);
      setQuotations(quotRes.data || []);
      setHistory(histRes.data || []);
      
      if (reqRes.data) {
        setInwardForm(prev => ({ ...prev, quantity: String(reqRes.data.quantity || '') }));
      }
    } catch (error) {
      toast.error('Failed to load request');
      navigate('/material-requests');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    const { data } = await supabase.from('employees').select('id, name').eq('is_active', true);
    const empMap = new Map<string, string>();
    (data || []).forEach(e => empMap.set(e.id, e.name));
    setEmployees(empMap);
  };

  const fetchThresholds = async () => {
    try {
      const { data } = await supabase
        .from('app_settings')
        .select('key, value')
        .in('key', ['manager_approval_threshold', 'admin_approval_threshold']);
      
      if (data) {
        data.forEach(item => {
          if (item.key === 'manager_approval_threshold') setManagerThreshold(parseInt(item.value) || 1000);
          if (item.key === 'admin_approval_threshold') setAdminThreshold(parseInt(item.value) || 5000);
        });
      }
    } catch (error) {
      console.error('Error fetching thresholds:', error);
    }
  };

  const isAssignedManager = () => {
    if (!currentEmployee || !request?.assigned_manager_ids) return false;
    return request.assigned_manager_ids.includes(currentEmployee.id);
  };

  const isCreator = () => {
    return currentEmployee && request?.requested_by_employee_id === currentEmployee.id;
  };

  const logHistory = async (fromStatus: RequestStatus | null, toStatus: RequestStatus, customRemarks?: string) => {
    await supabase.from('request_status_history').insert([{
      request_id: id,
      from_status: fromStatus,
      to_status: toStatus,
      changed_by: userId,
      changed_by_name: `${currentEmployee?.name} (${currentDesignation})`,
      remarks: customRemarks || remarks,
    }]);
  };

  // MANAGER APPROVAL
  const handleManagerApprove = async () => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    setActionLoading(true);
    try {
      await supabase.from('material_requests').update({
        status: 'quotation_pending',
        manager_approved_by: userId,
        manager_approved_at: new Date().toISOString(),
        manager_remarks: remarks,
      }).eq('id', id);
      await logHistory(request.status, 'quotation_pending', `Manager approved. ${remarks || ''}`);
      if (request.requested_by_employee_id) {
        await notifyCreator(request.requested_by_employee_id, {
          title: 'Request Approved by Manager', message: `Your request ${request.request_number} for ${request.material_name} has been approved by ${currentEmployee.name}. Awaiting quotation.`, requestId: id!, type: 'success',
        });
      }
      toast.success('Request approved! Now add quotations.');
      setApproveDialog(false); setRemarks(''); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to approve'); }
    finally { setActionLoading(false); }
  };

  // MANAGER REJECT
  const handleManagerReject = async () => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    if (!remarks.trim()) { toast.error('Rejection reason is required'); return; }
    setActionLoading(true);
    try {
      await supabase.from('material_requests').update({ status: 'manager_rejected', manager_remarks: remarks }).eq('id', id);
      await logHistory(request.status, 'manager_rejected', `Rejected by Manager: ${remarks}`);
      if (request.requested_by_employee_id) {
        await notifyCreator(request.requested_by_employee_id, {
          title: 'Request Rejected', message: `Your request ${request.request_number} for ${request.material_name} has been rejected by ${currentEmployee.name}. Reason: ${remarks}`, requestId: id!, type: 'error',
        });
      }
      toast.success('Request rejected');
      setRejectDialog(false); setRemarks(''); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to reject'); }
    finally { setActionLoading(false); }
  };

  // ADD QUOTATION (Manager only)
  const handleAddQuotation = async () => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    if (!quotationForm.vendor_name || !quotationForm.amount) { toast.error('Vendor and amount are required'); return; }
    setActionLoading(true);
    try {
      await supabase.from('request_quotations').insert([{
        request_id: id, vendor_name: quotationForm.vendor_name, amount: parseFloat(quotationForm.amount),
        lead_time: quotationForm.lead_time, remarks: quotationForm.remarks, created_by: userId,
      }]);
      await supabase.from('material_requests').update({ status: 'quotation_added' }).eq('id', id);
      await logHistory(request.status, 'quotation_added', `Quotation added by ${currentEmployee.name}: ₹${quotationForm.amount} from ${quotationForm.vendor_name}`);
      await notifyRole('owner', { title: 'Quotation Added - Approval Required', message: `Quotation of ₹${quotationForm.amount} from ${quotationForm.vendor_name} has been added for request ${request.request_number} (${request.material_name}).`, requestId: id!, type: 'info' });
      await notifyRole('admin', { title: 'Quotation Added - Review', message: `Quotation of ₹${quotationForm.amount} from ${quotationForm.vendor_name} added for request ${request.request_number} (${request.material_name}).`, requestId: id!, type: 'info' });
      toast.success('Quotation added');
      setQuotationDialog(false); setQuotationForm({ vendor_name: '', amount: '', lead_time: '', remarks: '' }); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to add quotation'); }
    finally { setActionLoading(false); }
  };

  // MANAGER FINAL APPROVE (Tier 1 - under manager threshold)
  const handleManagerFinalApprove = async (quotationId?: string) => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    setActionLoading(true);
    try {
      if (quotationId) {
        await supabase.from('request_quotations').update({ is_selected: false }).eq('request_id', id);
        await supabase.from('request_quotations').update({ is_selected: true, selected_by: userId, selected_at: new Date().toISOString() }).eq('id', quotationId);
      }
      await supabase.from('material_requests').update({
        status: 'payment_pending', selected_quotation_id: quotationId || null,
        owner_approved_by: userId, owner_approved_at: new Date().toISOString(),
        owner_remarks: `Approved by Manager (Tier 1) - Under ₹${managerThreshold} threshold. ${remarks || ''}`,
      }).eq('id', id);
      await logHistory(request.status, 'payment_pending', `Manager final approved (Tier 1) - Under ₹${managerThreshold}. ${remarks || ''}`);
      await notifyRole('accounts', { title: 'Payment Required', message: `Request ${request.request_number} for ${request.material_name} approved by Manager (Tier 1). Payment is pending.`, requestId: id!, type: 'info' });
      await notifyRole('owner', { title: 'Request Approved by Manager (Tier 1)', message: `Request ${request.request_number} (₹${getSelectedQuotationAmount() || 'N/A'}) was approved by ${currentEmployee.name} (Manager) as it's under the ₹${managerThreshold} threshold.`, requestId: id!, type: 'info' });
      if (request.requested_by_employee_id) {
        await notifyCreator(request.requested_by_employee_id, { title: 'Request Approved', message: `Your request ${request.request_number} has been approved. Payment is in process.`, requestId: id!, type: 'success' });
      }
      toast.success('Request approved (Tier 1)! Payment pending.');
      setManagerFinalApproveDialog(false); setRemarks(''); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to approve'); }
    finally { setActionLoading(false); }
  };

  // ADMIN (CEO) APPROVE - Tier 2
  const handleAdminApprove = async (quotationId?: string) => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    setActionLoading(true);
    try {
      if (quotationId) {
        await supabase.from('request_quotations').update({ is_selected: false }).eq('request_id', id);
        await supabase.from('request_quotations').update({ is_selected: true, selected_by: userId, selected_at: new Date().toISOString() }).eq('id', quotationId);
      }
      await supabase.from('material_requests').update({
        status: 'payment_pending', selected_quotation_id: quotationId || null,
        owner_approved_by: userId, owner_approved_at: new Date().toISOString(),
        owner_remarks: `Approved by Admin (CEO) - Under ₹${adminThreshold} threshold. ${remarks || ''}`,
      }).eq('id', id);
      await logHistory(request.status, 'payment_pending', `Admin (CEO) approved (Tier 2) - Under ₹${adminThreshold}. ${remarks || ''}`);
      await notifyRole('accounts', { title: 'Payment Required', message: `Request ${request.request_number} for ${request.material_name} approved by Admin (CEO). Payment is pending.`, requestId: id!, type: 'info' });
      await notifyRole('owner', { title: 'Request Approved by Admin (CEO)', message: `Request ${request.request_number} (₹${getSelectedQuotationAmount() || 'N/A'}) was approved by ${currentEmployee.name} (Admin/CEO) as it's under the ₹${adminThreshold} threshold.`, requestId: id!, type: 'info' });
      if (request.requested_by_employee_id) {
        await notifyCreator(request.requested_by_employee_id, { title: 'Request Approved by Admin', message: `Your request ${request.request_number} has been approved. Payment is in process.`, requestId: id!, type: 'success' });
      }
      toast.success('Request approved (Tier 2)! Payment pending.');
      setAdminApproveDialog(false); setRemarks(''); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to approve'); }
    finally { setActionLoading(false); }
  };

  // RE-QUOTATION REQUEST (Owner or Admin)
  const handleReQuotation = async () => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    if (!remarks.trim()) { toast.error('Reason for re-quotation is required'); return; }
    setActionLoading(true);
    try {
      await supabase.from('material_requests').update({ status: 're_quotation_requested', owner_remarks: remarks }).eq('id', id);
      await logHistory(request.status, 're_quotation_requested', `Re-quotation requested by ${currentEmployee.name} (${currentDesignation}): ${remarks}`);
      if (request.assigned_manager_ids?.length > 0) {
        await notifyEmployees(request.assigned_manager_ids, { title: 'Re-quotation Requested', message: `${currentEmployee.name} (${currentDesignation}) has requested new quotations for request ${request.request_number}. Reason: ${remarks}`, requestId: id!, type: 'warning' });
      }
      toast.success('Re-quotation requested');
      setReQuotationDialog(false); setRemarks(''); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed'); }
    finally { setActionLoading(false); }
  };

  // OWNER APPROVE
  const handleOwnerApprove = async (quotationId?: string) => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    setActionLoading(true);
    try {
      if (quotationId) {
        await supabase.from('request_quotations').update({ is_selected: false }).eq('request_id', id);
        await supabase.from('request_quotations').update({ is_selected: true, selected_by: userId, selected_at: new Date().toISOString() }).eq('id', quotationId);
      }
      await supabase.from('material_requests').update({
        status: 'payment_pending', selected_quotation_id: quotationId || null,
        owner_approved_by: userId, owner_approved_at: new Date().toISOString(), owner_remarks: remarks,
      }).eq('id', id);
      await logHistory(request.status, 'payment_pending', `Owner approved. ${remarks || ''}`);
      await notifyRole('accounts', { title: 'Payment Required', message: `Request ${request.request_number} for ${request.material_name} has been approved by Owner. Payment is pending.`, requestId: id!, type: 'info' });
      if (request.requested_by_employee_id) {
        await notifyCreator(request.requested_by_employee_id, { title: 'Request Approved by Owner', message: `Your request ${request.request_number} has been approved by Owner. Payment is in process.`, requestId: id!, type: 'success' });
      }
      toast.success('Request approved! Payment pending.');
      setOwnerApproveDialog(false); setRemarks(''); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to approve'); }
    finally { setActionLoading(false); }
  };

  // OWNER REJECT
  const handleOwnerReject = async () => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    if (!remarks.trim()) { toast.error('Rejection reason is required'); return; }
    setActionLoading(true);
    try {
      await supabase.from('material_requests').update({ status: 'owner_rejected', owner_remarks: remarks }).eq('id', id);
      await logHistory(request.status, 'owner_rejected', `Rejected by Owner: ${remarks}`);
      if (request.requested_by_employee_id) {
        await notifyCreator(request.requested_by_employee_id, { title: 'Request Rejected by Owner', message: `Your request ${request.request_number} for ${request.material_name} has been rejected by Owner. Reason: ${remarks}`, requestId: id!, type: 'error' });
      }
      if (request.assigned_manager_ids?.length > 0) {
        await notifyEmployees(request.assigned_manager_ids, { title: 'Request Rejected by Owner', message: `Request ${request.request_number} has been rejected by Owner. Reason: ${remarks}`, requestId: id!, type: 'warning' });
      }
      toast.success('Request rejected');
      setOwnerRejectDialog(false); setRemarks(''); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to reject'); }
    finally { setActionLoading(false); }
  };

  // PAYMENT
  const handlePaymentComplete = async () => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    if (!paymentForm.mode) { toast.error('Payment mode is required'); return; }
    if (!paymentForm.reference.trim()) { toast.error('Payment reference number is required'); return; }
    setActionLoading(true);
    try {
      await supabase.from('material_requests').update({
        status: 'inward_pending', payment_completed_by: userId, payment_completed_at: new Date().toISOString(),
        payment_mode: paymentForm.mode, payment_reference: paymentForm.reference, payment_remarks: paymentForm.remarks,
      }).eq('id', id);
      await logHistory(request.status, 'inward_pending', `Payment completed. Mode: ${paymentForm.mode}, Ref: ${paymentForm.reference}. ${paymentForm.remarks || ''}`);
      await notifyRole('store', { title: 'Inward Pending', message: `Payment completed for request ${request.request_number} (${request.material_name}). Material inward is pending.`, requestId: id!, type: 'info' });
      if (request.requested_by_employee_id) {
        await notifyCreator(request.requested_by_employee_id, { title: 'Payment Completed', message: `Payment has been completed for your request ${request.request_number}. Material inward is pending.`, requestId: id!, type: 'success' });
      }
      toast.success('Payment marked complete! Inward pending.');
      setPaymentDialog(false); setPaymentForm({ mode: '', reference: '', remarks: '' }); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to mark payment'); }
    finally { setActionLoading(false); }
  };

  // INWARD
  const handleInwardComplete = async () => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    if (!inwardForm.quantity) { toast.error('Quantity is required'); return; }
    setActionLoading(true);
    try {
      await supabase.from('material_requests').update({
        status: 'inventory_updated', inward_completed_at: new Date().toISOString(),
        inward_quantity: parseInt(inwardForm.quantity) || request.quantity, inward_remarks: inwardForm.remarks,
      }).eq('id', id);
      await logHistory(request.status, 'inventory_updated', `Inward completed. Qty: ${inwardForm.quantity}. ${inwardForm.remarks || ''}`);
      if (request.requested_by_employee_id) {
        await notifyCreator(request.requested_by_employee_id, { title: 'Request Completed', message: `Your request ${request.request_number} for ${request.material_name} has been completed.`, requestId: id!, type: 'success' });
      }
      toast.success('Inward completed! Request is now complete.');
      setInwardDialog(false); setInwardForm({ quantity: '', remarks: '' }); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to complete inward'); }
    finally { setActionLoading(false); }
  };

  // MANUAL COMPLETE
  const handleMarkComplete = async () => {
    if (!isVerified || !currentEmployee) { setShowPinDialog(true); return; }
    setActionLoading(true);
    try {
      await supabase.from('material_requests').update({
        status: 'inventory_updated', inward_completed_at: new Date().toISOString(),
        inward_quantity: request.quantity, inward_remarks: `Manually marked as completed by ${currentEmployee.name}. ${remarks || ''}`,
      }).eq('id', id);
      await logHistory(request.status, 'inventory_updated', `Manually marked as completed by ${currentEmployee.name}. ${remarks || ''}`);
      if (request.requested_by_employee_id && request.requested_by_employee_id !== currentEmployee.id) {
        await notifyCreator(request.requested_by_employee_id, { title: 'Request Completed', message: `Your request ${request.request_number} has been marked as completed by ${currentEmployee.name}.`, requestId: id!, type: 'success' });
      }
      toast.success('Request marked as completed!');
      setMarkCompleteDialog(false); setRemarks(''); fetchData();
    } catch (error: any) { toast.error(error.message || 'Failed to mark complete'); }
    finally { setActionLoading(false); }
  };

  // DELETE REQUEST
  const handleDelete = async () => {
    setActionLoading(true);
    try {
      // Delete quotations first
      await supabase.from('request_quotations').delete().eq('request_id', id);
      // Delete status history
      await supabase.from('request_status_history').delete().eq('request_id', id);
      // Delete notifications
      await supabase.from('notifications').delete().eq('request_id', id);
      // Delete the request
      const { error } = await supabase.from('material_requests').delete().eq('id', id);
      if (error) throw error;
      toast.success('Request deleted');
      navigate('/material-requests');
    } catch (error: any) { toast.error(error.message || 'Failed to delete'); }
    finally { setActionLoading(false); }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  }

  if (!request) return null;

  // DESIGNATION-BASED ACCESS CONTROL
  const canManagerApprove = isManager && isAssignedManager() && request.status === 'submitted';
  const canAddQuotation = isManager && isAssignedManager() && ['quotation_pending', 'quotation_added', 're_quotation_requested'].includes(request.status);
  const canOwnerApprove = isOwner && request.status === 'quotation_added' && quotations.length > 0;
  const canAccountsPayment = isAccounts && request.status === 'payment_pending';
  const canStoreInward = isStore && request.status === 'inward_pending';

  // Helper to get the selected/max quotation amount
  const getSelectedQuotationAmount = (): number | null => {
    const selected = quotations.find(q => q.is_selected);
    if (selected) return selected.amount;
    if (quotations.length > 0) return Math.min(...quotations.map(q => q.amount));
    return null;
  };

  const quotationAmount = getSelectedQuotationAmount();

  // Multi-tier logic
  const isUnderManagerThreshold = quotationAmount !== null && quotationAmount <= managerThreshold;
  const isUnderAdminThreshold = quotationAmount !== null && quotationAmount <= adminThreshold;

  // Tier 1: Manager final approve if under manager threshold
  const canManagerFinalApprove = isManager && isAssignedManager() && request.status === 'quotation_added' && quotations.length > 0 && isUnderManagerThreshold;
  // Tier 2: Admin approve if under admin threshold
  const canAdminApprove = isCEOAdmin && request.status === 'quotation_added' && quotations.length > 0 && isUnderAdminThreshold;
  // Admin can also re-quotation
  const canAdminReQuotation = isCEOAdmin && request.status === 'quotation_added';
  // Owner can re-quotation
  const canOwnerReQuotation = isOwner && request.status === 'quotation_added';

  // Edit: Creator can edit submitted requests
  const canEdit = isCreator() && request.status === 'submitted';
  // Delete: Creator (submitted) or Owner/Admin
  const canDelete = (isCreator() && request.status === 'submitted') || isOwner || isCEOAdmin;

  // Visibility
  const canViewQuotations = isManager || isCEOAdmin || (isOwner && ['quotation_added', 'owner_approved', 'payment_pending', 'payment_completed', 'inward_pending', 'inward_completed', 'inventory_updated', 're_quotation_requested'].includes(request.status)) || isAccounts || isStore;

  return (
    <>
      <PageHeader
        title={
          <div className="flex items-center gap-2 flex-wrap">
            <span>Request {request.request_number}</span>
            {request.priority === 'urgent' && (
              <Badge className="bg-orange-500 text-white text-xs"><Zap className="h-3 w-3 mr-1" />Urgent</Badge>
            )}
          </div>
        }
        description={request.material_name}
        action={
          <div className="flex items-center gap-2">
            {canEdit && (
              <Button variant="outline" size="sm" onClick={() => navigate(`/material-requests/edit/${id}`)}>
                <Pencil className="h-4 w-4 mr-1" /> Edit
              </Button>
            )}
            {canDelete && (
              <Button variant="destructive" size="sm" onClick={() => setDeleteDialog(true)}>
                <Trash2 className="h-4 w-4 mr-1" /> Delete
              </Button>
            )}
            {isVerified && currentEmployee && (
              <Badge variant="outline" className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {currentEmployee.name}
                <span className="text-xs text-muted-foreground">({currentDesignation})</span>
              </Badge>
            )}
            <Button variant="outline" onClick={() => navigate('/material-requests')}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Back
            </Button>
          </div>
        }
      />

      {/* PIN Verification Warning */}
      {!isVerified && (
        <Card className="mb-4 border-yellow-500/50 bg-yellow-500/10">
          <CardContent className="py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-yellow-600" />
              <span className="text-sm">Verify your identity to perform actions</span>
            </div>
            <Button onClick={() => setShowPinDialog(true)} size="sm">Verify</Button>
          </CardContent>
        </Card>
      )}

      {/* Workflow Progress */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <RequestWorkflowProgress status={request.status} />
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Request Details */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle>Request Details</CardTitle>
                <div className="flex items-center gap-2">
                  {request.priority === 'urgent' && <Badge className="bg-orange-500 text-white"><Zap className="h-3 w-3 mr-1" />Urgent</Badge>}
                  <RequestStatusBadge status={request.status} />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 text-sm">
                <div><span className="text-muted-foreground">Request Type:</span> <strong>{(request.request_type || 'purchase') === 'other' ? 'Other' : 'Purchase'}</strong></div>
                <div><span className="text-muted-foreground">Material:</span> <strong>{request.material_name}</strong></div>
                <div><span className="text-muted-foreground">Requested By:</span> <strong>{employees.get(request.requested_by_employee_id) || '-'}</strong></div>
                <div><span className="text-muted-foreground">Quantity:</span> {request.quantity} {request.unit}</div>
                <div><span className="text-muted-foreground">Required:</span> {request.required_date ? new Date(request.required_date).toLocaleDateString() : '-'}</div>
                <div><span className="text-muted-foreground">Project:</span> {request.project_name || '-'}</div>
                <div><span className="text-muted-foreground">Site:</span> {request.sites?.name || '-'}</div>
                <div><span className="text-muted-foreground">Priority:</span> <Badge variant={request.priority === 'urgent' ? 'destructive' : 'secondary'} className="text-xs">{request.priority === 'urgent' ? 'Urgent' : 'Normal'}</Badge></div>
                {request.reason && <div className="col-span-2"><span className="text-muted-foreground">Reason:</span> {request.reason}</div>}
              </div>
              
              {/* Assigned Managers */}
              {request.assigned_manager_ids && request.assigned_manager_ids.length > 0 && (
                <div className="pt-2 border-t">
                  <p className="text-sm text-muted-foreground mb-2">Assigned Managers:</p>
                  <div className="flex flex-wrap gap-2">
                    {request.assigned_manager_ids.map((managerId: string) => (
                      <Badge key={managerId} variant="secondary">{employees.get(managerId) || 'Unknown'}</Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Approval Info Cards */}
              {request.manager_approved_by && (
                <div className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900 rounded-lg text-sm">
                  <p className="font-semibold text-green-800 dark:text-green-200">Manager Approved</p>
                  <p className="text-green-700 dark:text-green-300">{employees.get(request.manager_approved_by) || 'Unknown'}</p>
                  {request.manager_approved_at && <p className="text-green-600 dark:text-green-400 text-xs">{format(new Date(request.manager_approved_at), 'PPpp')}</p>}
                  {request.manager_remarks && <p className="mt-1 italic">"{request.manager_remarks}"</p>}
                </div>
              )}
              
              {request.owner_approved_by && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-lg text-sm">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-200">Approved</p>
                  <p className="text-emerald-700 dark:text-emerald-300">{employees.get(request.owner_approved_by) || 'Unknown'}</p>
                  {request.owner_approved_at && <p className="text-emerald-600 dark:text-emerald-400 text-xs">{format(new Date(request.owner_approved_at), 'PPpp')}</p>}
                  {request.owner_remarks && <p className="mt-1 italic">"{request.owner_remarks}"</p>}
                </div>
              )}
              
              {request.payment_completed_by && (
                <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg text-sm">
                  <p className="font-semibold text-blue-800 dark:text-blue-200">Payment Completed</p>
                  {request.payment_mode && <p className="text-blue-700 dark:text-blue-300">Mode: {request.payment_mode}</p>}
                  {request.payment_reference && <p className="text-blue-700 dark:text-blue-300">Reference: {request.payment_reference}</p>}
                  {request.payment_completed_at && <p className="text-blue-600 dark:text-blue-400 text-xs">{format(new Date(request.payment_completed_at), 'PPpp')}</p>}
                </div>
              )}
              
              {request.inward_completed_at && (
                <div className="p-3 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 rounded-lg text-sm">
                  <p className="font-semibold text-purple-800 dark:text-purple-200">Inward Completed</p>
                  {request.inward_quantity && <p className="text-purple-700 dark:text-purple-300">Quantity Received: {request.inward_quantity}</p>}
                  {request.inward_completed_at && <p className="text-purple-600 dark:text-purple-400 text-xs">{format(new Date(request.inward_completed_at), 'PPpp')}</p>}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quotations */}
          {canViewQuotations && (quotations.length > 0 || canAddQuotation) && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Quotations</CardTitle>
                  {canAddQuotation && (
                    <Button size="sm" onClick={() => setQuotationDialog(true)}>
                      <Plus className="h-4 w-4 mr-1" /> Add Quotation
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {quotations.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No quotations yet.</p>
                ) : (
                  <div className="space-y-3">
                    {quotations.map((q) => (
                      <div key={q.id} className={`p-4 border rounded-lg ${q.is_selected ? 'border-green-500 bg-green-50 dark:bg-green-950/30' : ''}`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">{q.vendor_name}</p>
                            <p className="text-2xl font-bold">₹{q.amount.toLocaleString()}</p>
                            {q.lead_time && <p className="text-sm text-muted-foreground">Lead time: {q.lead_time}</p>}
                            {q.remarks && <p className="text-sm mt-1 italic">"{q.remarks}"</p>}
                            {/* Tier indicator */}
                            <div className="mt-1">
                              {q.amount <= managerThreshold && <Badge variant="secondary" className="text-xs">Tier 1 (Manager)</Badge>}
                              {q.amount > managerThreshold && q.amount <= adminThreshold && <Badge variant="secondary" className="text-xs">Tier 2 (Admin)</Badge>}
                              {q.amount > adminThreshold && <Badge variant="secondary" className="text-xs">Tier 3 (Owner)</Badge>}
                            </div>
                          </div>
                          {q.is_selected && <Badge className="bg-green-600">✓ Selected</Badge>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Price History */}
          <MaterialPriceHistory materialName={request.material_name} currentAmount={getSelectedQuotationAmount() || undefined} />
        </div>

        {/* Sidebar - Actions & History */}
        <div className="space-y-6">
          {/* MANAGER ACTIONS */}
          {canManagerApprove && (
            <Card className="border-primary">
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Check className="h-5 w-5 text-primary" />Manager Actions</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <Button className="w-full" onClick={() => setApproveDialog(true)}><Check className="h-4 w-4 mr-2" /> Approve</Button>
                <Button variant="destructive" className="w-full" onClick={() => setRejectDialog(true)}><X className="h-4 w-4 mr-2" /> Reject</Button>
              </CardContent>
            </Card>
          )}

          {/* MANAGER QUOTATION ACTION */}
          {canAddQuotation && (
            <Card className="border-orange-500">
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Plus className="h-5 w-5 text-orange-500" />Add Quotation</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">Add vendor quotations.</p>
                <Button className="w-full" onClick={() => setQuotationDialog(true)}><Plus className="h-4 w-4 mr-2" /> Add Quotation</Button>
              </CardContent>
            </Card>
          )}

          {/* TIER 1: MANAGER FINAL APPROVE (under manager threshold) */}
          {canManagerFinalApprove && (
            <Card className="border-blue-500">
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Shield className="h-5 w-5 text-blue-500" />Manager Quick Approve (Tier 1)</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-950/30 rounded text-xs">
                  Quotation ≤ ₹{managerThreshold.toLocaleString()} — You can approve directly.
                </div>
                {quotations.map((q) => (
                  <Button key={q.id} variant="outline" className="w-full justify-start text-left h-auto py-3"
                    onClick={() => { setManagerFinalApproveDialog(true); (window as any).__selectedQuotationId = q.id; }}>
                    <div><p className="font-medium">{q.vendor_name}</p><p className="text-lg font-bold">₹{q.amount.toLocaleString()}</p></div>
                  </Button>
                ))}
              </CardContent>
            </Card>
          )}

          {/* TIER 2: ADMIN (CEO) ACTIONS */}
          {canAdminApprove && (
            <Card className="border-cyan-500">
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Shield className="h-5 w-5 text-cyan-600" />Admin (CEO) Actions (Tier 2)</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="p-2 bg-cyan-50 dark:bg-cyan-950/30 rounded text-xs">
                  Quotation ≤ ₹{adminThreshold.toLocaleString()} — You can approve without Owner.
                </div>
                {quotations.map((q) => (
                  <Button key={q.id} variant="outline" className="w-full justify-start text-left h-auto py-3"
                    onClick={() => { setAdminApproveDialog(true); (window as any).__selectedQuotationId = q.id; }}>
                    <div><p className="font-medium">{q.vendor_name}</p><p className="text-lg font-bold">₹{q.amount.toLocaleString()}</p></div>
                  </Button>
                ))}
              </CardContent>
            </Card>
          )}

          {/* ADMIN RE-QUOTATION */}
          {canAdminReQuotation && !canAdminApprove && (
            <Card className="border-cyan-500 border-dashed">
              <CardContent className="py-4">
                <Button variant="outline" className="w-full" onClick={() => setReQuotationDialog(true)}>
                  <RotateCcw className="h-4 w-4 mr-2" /> Request Re-quotation
                </Button>
              </CardContent>
            </Card>
          )}

          {/* OWNER ACTIONS */}
          {canOwnerApprove && (
            <Card className="border-emerald-500">
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Check className="h-5 w-5 text-emerald-500" />Owner Actions</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">Review quotations and approve to proceed to payment.</p>
                {quotations.map((q) => (
                  <Button key={q.id} variant="outline" className="w-full justify-start text-left h-auto py-3"
                    onClick={() => { setOwnerApproveDialog(true); (window as any).__selectedQuotationId = q.id; }}>
                    <div><p className="font-medium">{q.vendor_name}</p><p className="text-lg font-bold">₹{q.amount.toLocaleString()}</p></div>
                  </Button>
                ))}
                <Separator />
                <Button variant="outline" className="w-full" onClick={() => setReQuotationDialog(true)}>
                  <RotateCcw className="h-4 w-4 mr-2" /> Request Re-quotation
                </Button>
                <Button variant="destructive" className="w-full" onClick={() => setOwnerRejectDialog(true)}><X className="h-4 w-4 mr-2" /> Reject</Button>
              </CardContent>
            </Card>
          )}

          {/* OWNER RE-QUOTATION (when status is quotation_added but shown separately) */}
          {canOwnerReQuotation && !canOwnerApprove && (
            <Card className="border-emerald-500 border-dashed">
              <CardContent className="py-4">
                <Button variant="outline" className="w-full" onClick={() => setReQuotationDialog(true)}>
                  <RotateCcw className="h-4 w-4 mr-2" /> Request Re-quotation
                </Button>
              </CardContent>
            </Card>
          )}

          {/* ACCOUNTS PAYMENT */}
          {canAccountsPayment && (
            <Card className="border-blue-500">
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><CreditCard className="h-5 w-5 text-blue-500" />Payment Action</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">Record payment details.</p>
                <Button className="w-full" onClick={() => setPaymentDialog(true)}><CreditCard className="h-4 w-4 mr-2" /> Mark Payment Done</Button>
              </CardContent>
            </Card>
          )}

          {/* STORE INWARD */}
          {canStoreInward && (
            <Card className="border-purple-500">
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Package className="h-5 w-5 text-purple-500" />Inward Action</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">Complete the inward.</p>
                <Button className="w-full" onClick={() => setInwardDialog(true)}><Package className="h-4 w-4 mr-2" /> Complete Inward</Button>
              </CardContent>
            </Card>
          )}

          {/* MANUAL COMPLETE */}
          {isVerified && !['inventory_updated', 'cancelled', 'draft'].includes(request.status) && (
            <Card className="border-dashed">
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Check className="h-5 w-5 text-muted-foreground" />Manual Complete</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">If workflow is stuck, manually mark complete.</p>
                <Button variant="outline" className="w-full" onClick={() => setMarkCompleteDialog(true)}><Check className="h-4 w-4 mr-2" /> Mark as Completed</Button>
              </CardContent>
            </Card>
          )}

          {/* TIMELINE */}
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Clock className="h-5 w-5" />Timeline</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No history yet</p>
                ) : (
                  history.map((h) => (
                    <div key={h.id} className="text-sm border-l-2 border-primary/30 pl-3 py-1">
                      <RequestStatusBadge status={h.to_status} size="sm" />
                      {h.changed_by_name && <p className="text-xs font-medium mt-1">{h.changed_by_name}</p>}
                      <p className="text-xs text-muted-foreground">{format(new Date(h.created_at), 'PPpp')}</p>
                      {h.remarks && <p className="text-xs mt-1 italic text-muted-foreground">"{h.remarks}"</p>}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ========== DIALOGS ========== */}
      
      {/* Manager Approve */}
      <Dialog open={approveDialog} onOpenChange={setApproveDialog}>
        <DialogContent><DialogHeader><DialogTitle>Approve Request</DialogTitle><DialogDescription>Approve and proceed to add quotations.</DialogDescription></DialogHeader>
          <div className="space-y-3"><Label>Remarks (Optional)</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Add remarks..." /></div>
          <DialogFooter><Button variant="outline" onClick={() => { setApproveDialog(false); setRemarks(''); }}>Cancel</Button><Button onClick={handleManagerApprove} disabled={actionLoading}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Approve</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manager Reject */}
      <Dialog open={rejectDialog} onOpenChange={setRejectDialog}>
        <DialogContent><DialogHeader><DialogTitle>Reject Request</DialogTitle><DialogDescription>Provide a reason for rejection.</DialogDescription></DialogHeader>
          <div className="space-y-3"><Label>Reason *</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Enter rejection reason..." /></div>
          <DialogFooter><Button variant="outline" onClick={() => { setRejectDialog(false); setRemarks(''); }}>Cancel</Button><Button variant="destructive" onClick={handleManagerReject} disabled={actionLoading || !remarks.trim()}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Reject</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quotation */}
      <Dialog open={quotationDialog} onOpenChange={setQuotationDialog}>
        <DialogContent><DialogHeader><DialogTitle>Add Quotation</DialogTitle><DialogDescription>Add vendor quotation details.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div><Label>Vendor Name *</Label><Input value={quotationForm.vendor_name} onChange={(e) => setQuotationForm({...quotationForm, vendor_name: e.target.value})} placeholder="Vendor name" /></div>
            <div><Label>Amount (₹) *</Label><Input type="number" value={quotationForm.amount} onChange={(e) => setQuotationForm({...quotationForm, amount: e.target.value})} placeholder="0" /></div>
            <div><Label>Lead Time</Label><Input value={quotationForm.lead_time} onChange={(e) => setQuotationForm({...quotationForm, lead_time: e.target.value})} placeholder="e.g., 3-5 days" /></div>
            <div><Label>Remarks</Label><Textarea value={quotationForm.remarks} onChange={(e) => setQuotationForm({...quotationForm, remarks: e.target.value})} placeholder="Additional notes..." /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setQuotationDialog(false)}>Cancel</Button><Button onClick={handleAddQuotation} disabled={actionLoading || !quotationForm.vendor_name || !quotationForm.amount}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Add Quotation</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manager Final Approve (Tier 1) */}
      <Dialog open={managerFinalApproveDialog} onOpenChange={setManagerFinalApproveDialog}>
        <DialogContent><DialogHeader><DialogTitle>Manager Quick Approve (Tier 1)</DialogTitle><DialogDescription>Approve directly — amount is under ₹{managerThreshold.toLocaleString()} threshold.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded border text-sm">This will skip Admin/Owner approval and send directly to Accounts for payment.</div>
            <Label>Remarks (Optional)</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Add remarks..." />
          </div>
          <DialogFooter><Button variant="outline" onClick={() => { setManagerFinalApproveDialog(false); setRemarks(''); }}>Cancel</Button><Button onClick={() => handleManagerFinalApprove((window as any).__selectedQuotationId)} disabled={actionLoading}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Approve</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Owner Approve */}
      <Dialog open={ownerApproveDialog} onOpenChange={setOwnerApproveDialog}>
        <DialogContent><DialogHeader><DialogTitle>Approve Request</DialogTitle><DialogDescription>Approve to proceed to payment.</DialogDescription></DialogHeader>
          <div className="space-y-3"><Label>Remarks (Optional)</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Add remarks..." /></div>
          <DialogFooter><Button variant="outline" onClick={() => { setOwnerApproveDialog(false); setRemarks(''); }}>Cancel</Button><Button onClick={() => handleOwnerApprove((window as any).__selectedQuotationId)} disabled={actionLoading}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Approve</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Admin Approve (Tier 2) */}
      <Dialog open={adminApproveDialog} onOpenChange={setAdminApproveDialog}>
        <DialogContent><DialogHeader><DialogTitle>Admin (CEO) Approve (Tier 2)</DialogTitle><DialogDescription>Approve — under ₹{adminThreshold.toLocaleString()} threshold.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="p-3 bg-cyan-50 dark:bg-cyan-950/30 rounded border text-sm">This will skip Owner approval and send directly to Accounts for payment.</div>
            <Label>Remarks (Optional)</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Add remarks..." />
          </div>
          <DialogFooter><Button variant="outline" onClick={() => { setAdminApproveDialog(false); setRemarks(''); }}>Cancel</Button><Button onClick={() => handleAdminApprove((window as any).__selectedQuotationId)} disabled={actionLoading}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Approve</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Re-quotation */}
      <Dialog open={reQuotationDialog} onOpenChange={setReQuotationDialog}>
        <DialogContent><DialogHeader><DialogTitle>Request Re-quotation</DialogTitle><DialogDescription>Request new quotations from the assigned manager.</DialogDescription></DialogHeader>
          <div className="space-y-3"><Label>Reason *</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Why do you need new quotations?" /></div>
          <DialogFooter><Button variant="outline" onClick={() => { setReQuotationDialog(false); setRemarks(''); }}>Cancel</Button><Button onClick={handleReQuotation} disabled={actionLoading || !remarks.trim()}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Request Re-quotation</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Owner Reject */}
      <Dialog open={ownerRejectDialog} onOpenChange={setOwnerRejectDialog}>
        <DialogContent><DialogHeader><DialogTitle>Reject Request</DialogTitle><DialogDescription>Provide a reason.</DialogDescription></DialogHeader>
          <div className="space-y-3"><Label>Reason *</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Enter rejection reason..." /></div>
          <DialogFooter><Button variant="outline" onClick={() => { setOwnerRejectDialog(false); setRemarks(''); }}>Cancel</Button><Button variant="destructive" onClick={handleOwnerReject} disabled={actionLoading || !remarks.trim()}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Reject</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment */}
      <Dialog open={paymentDialog} onOpenChange={setPaymentDialog}>
        <DialogContent><DialogHeader><DialogTitle>Mark Payment Complete</DialogTitle><DialogDescription>Enter payment details.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div><Label>Payment Mode *</Label>
              <Select value={paymentForm.mode} onValueChange={(v) => setPaymentForm({...paymentForm, mode: v})}>
                <SelectTrigger><SelectValue placeholder="Select payment mode" /></SelectTrigger>
                <SelectContent><SelectItem value="cash">Cash</SelectItem><SelectItem value="bank_transfer">Bank Transfer</SelectItem><SelectItem value="upi">UPI</SelectItem><SelectItem value="cheque">Cheque</SelectItem><SelectItem value="credit">Credit</SelectItem></SelectContent>
              </Select>
            </div>
            <div><Label>Reference Number *</Label><Input value={paymentForm.reference} onChange={(e) => setPaymentForm({...paymentForm, reference: e.target.value})} placeholder="Transaction/Cheque number" /></div>
            <div><Label>Remarks</Label><Textarea value={paymentForm.remarks} onChange={(e) => setPaymentForm({...paymentForm, remarks: e.target.value})} placeholder="Optional remarks..." /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setPaymentDialog(false)}>Cancel</Button><Button onClick={handlePaymentComplete} disabled={actionLoading || !paymentForm.mode || !paymentForm.reference.trim()}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Complete Payment</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inward */}
      <Dialog open={inwardDialog} onOpenChange={setInwardDialog}>
        <DialogContent><DialogHeader><DialogTitle>Complete Inward</DialogTitle><DialogDescription>Mark the material as received.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div><Label>Quantity Received *</Label><Input type="number" value={inwardForm.quantity} onChange={(e) => setInwardForm({...inwardForm, quantity: e.target.value})} placeholder={String(request.quantity)} /></div>
            <div><Label>Remarks</Label><Textarea value={inwardForm.remarks} onChange={(e) => setInwardForm({...inwardForm, remarks: e.target.value})} placeholder="Optional remarks..." /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setInwardDialog(false)}>Cancel</Button><Button onClick={handleInwardComplete} disabled={actionLoading || !inwardForm.quantity}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Complete Inward</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual Complete */}
      <Dialog open={markCompleteDialog} onOpenChange={setMarkCompleteDialog}>
        <DialogContent><DialogHeader><DialogTitle>Mark as Completed</DialogTitle><DialogDescription>Manually close the workflow.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="p-3 bg-yellow-50 dark:bg-yellow-950/30 rounded border text-sm text-yellow-800 dark:text-yellow-200">⚠️ This will bypass normal workflow steps.</div>
            <Label>Reason / Remarks</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Why are you marking this as complete manually?" />
          </div>
          <DialogFooter><Button variant="outline" onClick={() => { setMarkCompleteDialog(false); setRemarks(''); }}>Cancel</Button><Button onClick={handleMarkComplete} disabled={actionLoading}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Mark as Completed</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={deleteDialog} onOpenChange={setDeleteDialog}>
        <DialogContent><DialogHeader><DialogTitle>Delete Request</DialogTitle><DialogDescription>Are you sure you want to delete this request? This action cannot be undone.</DialogDescription></DialogHeader>
          <div className="p-3 bg-destructive/10 rounded border border-destructive/30 text-sm">
            <p><strong>{request.request_number}</strong> — {request.material_name}</p>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setDeleteDialog(false)}>Cancel</Button><Button variant="destructive" onClick={handleDelete} disabled={actionLoading}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <EmployeePinVerification open={showPinDialog} onClose={() => setShowPinDialog(false)} onSuccess={() => setShowPinDialog(false)} />
    </>
  );
};

export default MaterialRequestDetail;
