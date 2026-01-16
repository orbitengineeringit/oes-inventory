import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { useAuth } from '@/hooks/useAuth';
import { useUserRoles } from '@/hooks/useUserRoles';
import { EmployeePinVerification } from '@/components/employee/EmployeePinVerification';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, Check, X, Plus, User, CreditCard, Package } from 'lucide-react';
import { RequestStatusBadge, type RequestStatus } from '@/components/requests/RequestStatusBadge';
import { RequestWorkflowProgress } from '@/components/requests/RequestWorkflowProgress';
import { formatDistanceToNow } from 'date-fns';

const MaterialRequestDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { currentEmployee, isVerified } = useEmployeeSession();
  const { user } = useAuth();
  const userId = user?.id;
  const { isManager, isOwner, isAccounts, isStore } = useUserRoles();
  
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
  const [paymentDialog, setPaymentDialog] = useState(false);
  const [inwardDialog, setInwardDialog] = useState(false);
  const [remarks, setRemarks] = useState('');
  
  const [quotationForm, setQuotationForm] = useState({ vendor_name: '', amount: '', lead_time: '', remarks: '' });
  const [paymentForm, setPaymentForm] = useState({ mode: '', reference: '', remarks: '' });
  const [inwardForm, setInwardForm] = useState({ quantity: '', remarks: '' });

  useEffect(() => {
    if (id) {
      fetchData();
      fetchEmployees();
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
      
      // Pre-fill inward quantity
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

  const isAssignedManager = () => {
    if (!currentEmployee || !request?.assigned_manager_ids) return false;
    return request.assigned_manager_ids.includes(currentEmployee.id);
  };

  const handleStatusChange = async (newStatus: RequestStatus, additionalData: any = {}) => {
    if (!isVerified || !currentEmployee) {
      setShowPinDialog(true);
      return;
    }

    setActionLoading(true);
    try {
      const updateData: any = { status: newStatus, ...additionalData };
      
      if (newStatus === 'manager_approved') {
        updateData.manager_approved_by = userId;
        updateData.manager_approved_at = new Date().toISOString();
        updateData.manager_remarks = remarks;
        updateData.status = 'quotation_pending';
      } else if (newStatus === 'owner_approved') {
        updateData.owner_approved_by = userId;
        updateData.owner_approved_at = new Date().toISOString();
        updateData.owner_remarks = remarks;
        updateData.status = 'payment_pending';
      } else if (newStatus === 'payment_completed') {
        updateData.payment_completed_by = userId;
        updateData.payment_completed_at = new Date().toISOString();
        updateData.payment_mode = paymentForm.mode;
        updateData.payment_reference = paymentForm.reference;
        updateData.payment_remarks = paymentForm.remarks;
        updateData.status = 'inward_pending';
      } else if (newStatus === 'inward_completed') {
        updateData.inward_completed_at = new Date().toISOString();
        updateData.inward_quantity = parseInt(inwardForm.quantity) || request.quantity;
        updateData.inward_remarks = inwardForm.remarks;
        updateData.status = 'inventory_updated';
      }

      await supabase.from('material_requests').update(updateData).eq('id', id);
      
      await supabase.from('request_status_history').insert([{
        request_id: id,
        from_status: request.status,
        to_status: updateData.status || newStatus,
        changed_by: userId,
        changed_by_name: currentEmployee.name,
        remarks: remarks || additionalData.remarks || paymentForm.remarks || inwardForm.remarks,
      }]);

      toast.success('Status updated successfully');
      setApproveDialog(false);
      setRejectDialog(false);
      setPaymentDialog(false);
      setInwardDialog(false);
      setRemarks('');
      setPaymentForm({ mode: '', reference: '', remarks: '' });
      setInwardForm({ quantity: '', remarks: '' });
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddQuotation = async () => {
    if (!isVerified || !currentEmployee) {
      setShowPinDialog(true);
      return;
    }
    if (!quotationForm.vendor_name || !quotationForm.amount) {
      toast.error('Vendor and amount are required');
      return;
    }
    
    setActionLoading(true);
    try {
      await supabase.from('request_quotations').insert([{
        request_id: id,
        vendor_name: quotationForm.vendor_name,
        amount: parseFloat(quotationForm.amount),
        lead_time: quotationForm.lead_time,
        remarks: quotationForm.remarks,
        created_by: userId,
      }]);

      if (quotations.length === 0) {
        await supabase.from('material_requests').update({ status: 'quotation_added' }).eq('id', id);
      }

      toast.success('Quotation added');
      setQuotationDialog(false);
      setQuotationForm({ vendor_name: '', amount: '', lead_time: '', remarks: '' });
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to add quotation');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSelectQuotation = async (quotationId: string) => {
    if (!isVerified || !currentEmployee) {
      setShowPinDialog(true);
      return;
    }
    
    setActionLoading(true);
    try {
      await supabase.from('request_quotations').update({ is_selected: false }).eq('request_id', id);
      await supabase.from('request_quotations').update({ 
        is_selected: true, 
        selected_by: userId, 
        selected_at: new Date().toISOString() 
      }).eq('id', quotationId);
      
      // After selecting quotation, move to owner_approved -> payment_pending
      await supabase.from('material_requests').update({ 
        selected_quotation_id: quotationId,
        status: 'payment_pending',
        owner_approved_by: userId,
        owner_approved_at: new Date().toISOString(),
      }).eq('id', id);

      await supabase.from('request_status_history').insert([{
        request_id: id,
        from_status: request.status,
        to_status: 'payment_pending',
        changed_by: userId,
        changed_by_name: currentEmployee.name,
        remarks: 'Quotation selected and approved',
      }]);

      toast.success('Quotation selected and approved');
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to select quotation');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </MainLayout>
    );
  }

  if (!request) return null;

  // Role-based access control for workflow actions
  const canApprove = isManager() && isAssignedManager() && request.status === 'submitted';
  const canAddQuotation = isManager() && isAssignedManager() && ['manager_approved', 'quotation_pending', 'quotation_added'].includes(request.status);
  const canSelectQuotation = isOwner() && request.status === 'quotation_added' && quotations.length > 0;
  const canMarkPayment = isAccounts() && request.status === 'payment_pending';
  const canMarkInward = isStore() && request.status === 'inward_pending';

  return (
    <MainLayout>
      <PageHeader
        title={`Request ${request.request_number}`}
        description={request.material_name}
        action={
          <div className="flex items-center gap-2">
            {isVerified && currentEmployee && (
              <Badge variant="outline" className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {currentEmployee.name}
              </Badge>
            )}
            <Button variant="outline" onClick={() => navigate('/material-requests')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </div>
        }
      />

      <Card className="mb-6">
        <CardContent className="pt-4">
          <RequestWorkflowProgress status={request.status} />
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Request Details</CardTitle>
                <RequestStatusBadge status={request.status} />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 text-sm">
                <div><span className="text-muted-foreground">Material:</span> <strong>{request.material_name}</strong></div>
                <div><span className="text-muted-foreground">Requested By:</span> <strong>{employees.get(request.requested_by_employee_id) || '-'}</strong></div>
                <div><span className="text-muted-foreground">Quantity:</span> {request.quantity} {request.unit}</div>
                <div><span className="text-muted-foreground">Required:</span> {request.required_date ? new Date(request.required_date).toLocaleDateString() : '-'}</div>
                <div><span className="text-muted-foreground">Project:</span> {request.project_name || '-'}</div>
                <div><span className="text-muted-foreground">Site:</span> {request.sites?.name || '-'}</div>
              </div>
              
              {/* Show approval info */}
              {request.manager_approved_by && (
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm">
                  <p><strong>Manager Approved:</strong> {employees.get(request.manager_approved_by) || 'Unknown'}</p>
                  {request.manager_approved_at && (
                    <p className="text-muted-foreground text-xs">{new Date(request.manager_approved_at).toLocaleString()}</p>
                  )}
                  {request.manager_remarks && <p className="mt-1">Remarks: {request.manager_remarks}</p>}
                </div>
              )}
              
              {request.owner_approved_by && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm">
                  <p><strong>Owner Approved:</strong> {employees.get(request.owner_approved_by) || 'Unknown'}</p>
                  {request.owner_approved_at && (
                    <p className="text-muted-foreground text-xs">{new Date(request.owner_approved_at).toLocaleString()}</p>
                  )}
                  {request.owner_remarks && <p className="mt-1">Remarks: {request.owner_remarks}</p>}
                </div>
              )}
              
              {request.payment_completed_by && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm">
                  <p><strong>Payment Completed</strong></p>
                  {request.payment_mode && <p>Mode: {request.payment_mode}</p>}
                  {request.payment_reference && <p>Reference: {request.payment_reference}</p>}
                  {request.payment_completed_at && (
                    <p className="text-muted-foreground text-xs">{new Date(request.payment_completed_at).toLocaleString()}</p>
                  )}
                </div>
              )}
              
              {request.inward_completed_at && (
                <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg text-sm">
                  <p><strong>Inward Completed</strong></p>
                  {request.inward_quantity && <p>Quantity Received: {request.inward_quantity}</p>}
                  {request.inward_completed_at && (
                    <p className="text-muted-foreground text-xs">{new Date(request.inward_completed_at).toLocaleString()}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {(quotations.length > 0 || canAddQuotation) && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Quotations</CardTitle>
                  {canAddQuotation && (
                    <Button size="sm" onClick={() => setQuotationDialog(true)}>
                      <Plus className="h-4 w-4 mr-1" /> Add
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {quotations.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No quotations yet</p>
                ) : (
                  <div className="space-y-3">
                    {quotations.map((q) => (
                      <div key={q.id} className={`p-3 border rounded-lg ${q.is_selected ? 'border-green-500 bg-green-50' : ''}`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">{q.vendor_name}</p>
                            <p className="text-lg font-bold">₹{q.amount.toLocaleString()}</p>
                          </div>
                          {canSelectQuotation && !q.is_selected && (
                            <Button size="sm" onClick={() => handleSelectQuotation(q.id)} disabled={actionLoading}>
                              Select
                            </Button>
                          )}
                          {q.is_selected && <span className="text-green-600 text-sm">✓ Selected</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {/* Action Cards based on status */}
          {canApprove && (
            <Card>
              <CardHeader><CardTitle>Manager Actions</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <Button className="w-full" onClick={() => setApproveDialog(true)}>
                  <Check className="h-4 w-4 mr-2" /> Approve
                </Button>
                <Button variant="destructive" className="w-full" onClick={() => setRejectDialog(true)}>
                  <X className="h-4 w-4 mr-2" /> Reject
                </Button>
              </CardContent>
            </Card>
          )}

          {canMarkPayment && (
            <Card>
              <CardHeader><CardTitle>Payment Action</CardTitle></CardHeader>
              <CardContent>
                <Button className="w-full" onClick={() => setPaymentDialog(true)}>
                  <CreditCard className="h-4 w-4 mr-2" /> Mark Payment Done
                </Button>
              </CardContent>
            </Card>
          )}

          {canMarkInward && (
            <Card>
              <CardHeader><CardTitle>Inward Action</CardTitle></CardHeader>
              <CardContent>
                <Button className="w-full" onClick={() => setInwardDialog(true)}>
                  <Package className="h-4 w-4 mr-2" /> Complete Inward
                </Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>History</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {history.map((h) => (
                  <div key={h.id} className="text-sm border-l-2 pl-3 py-1">
                    <RequestStatusBadge status={h.to_status} size="sm" />
                    {h.changed_by_name && <p className="text-xs text-muted-foreground">by {h.changed_by_name}</p>}
                    <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(h.created_at), { addSuffix: true })}</p>
                    {h.remarks && <p className="text-xs mt-1 italic">{h.remarks}</p>}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Approve Dialog */}
      <Dialog open={approveDialog} onOpenChange={setApproveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Request</DialogTitle>
            <DialogDescription>Approve this material request and move to quotation stage.</DialogDescription>
          </DialogHeader>
          <div><Label>Remarks</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional remarks..." /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialog(false)}>Cancel</Button>
            <Button onClick={() => handleStatusChange('manager_approved')} disabled={actionLoading}>
              {actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialog} onOpenChange={setRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Request</DialogTitle>
            <DialogDescription>Reject this material request with a reason.</DialogDescription>
          </DialogHeader>
          <div><Label>Reason *</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Enter rejection reason..." /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialog(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => handleStatusChange('manager_rejected')} disabled={actionLoading || !remarks}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quotation Dialog */}
      <Dialog open={quotationDialog} onOpenChange={setQuotationDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Quotation</DialogTitle>
            <DialogDescription>Add a vendor quotation for this request.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Vendor *</Label><Input value={quotationForm.vendor_name} onChange={(e) => setQuotationForm({...quotationForm, vendor_name: e.target.value})} placeholder="Vendor name" /></div>
            <div><Label>Amount (₹) *</Label><Input type="number" value={quotationForm.amount} onChange={(e) => setQuotationForm({...quotationForm, amount: e.target.value})} placeholder="0" /></div>
            <div><Label>Lead Time</Label><Input value={quotationForm.lead_time} onChange={(e) => setQuotationForm({...quotationForm, lead_time: e.target.value})} placeholder="e.g., 3-5 days" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQuotationDialog(false)}>Cancel</Button>
            <Button onClick={handleAddQuotation} disabled={actionLoading}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={paymentDialog} onOpenChange={setPaymentDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Payment Complete</DialogTitle>
            <DialogDescription>Record payment details for this material request.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Payment Mode *</Label>
              <Select value={paymentForm.mode} onValueChange={(v) => setPaymentForm({...paymentForm, mode: v})}>
                <SelectTrigger><SelectValue placeholder="Select payment mode" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="credit">Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Reference Number</Label><Input value={paymentForm.reference} onChange={(e) => setPaymentForm({...paymentForm, reference: e.target.value})} placeholder="Transaction/Cheque number" /></div>
            <div><Label>Remarks</Label><Textarea value={paymentForm.remarks} onChange={(e) => setPaymentForm({...paymentForm, remarks: e.target.value})} placeholder="Optional remarks..." /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDialog(false)}>Cancel</Button>
            <Button onClick={() => handleStatusChange('payment_completed')} disabled={actionLoading || !paymentForm.mode}>
              {actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Complete Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inward Dialog */}
      <Dialog open={inwardDialog} onOpenChange={setInwardDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete Inward</DialogTitle>
            <DialogDescription>Mark the material as received and complete the workflow.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Quantity Received *</Label>
              <Input 
                type="number" 
                value={inwardForm.quantity} 
                onChange={(e) => setInwardForm({...inwardForm, quantity: e.target.value})} 
                placeholder={String(request.quantity)}
              />
            </div>
            <div><Label>Remarks</Label><Textarea value={inwardForm.remarks} onChange={(e) => setInwardForm({...inwardForm, remarks: e.target.value})} placeholder="Optional remarks..." /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInwardDialog(false)}>Cancel</Button>
            <Button onClick={() => handleStatusChange('inward_completed')} disabled={actionLoading || !inwardForm.quantity}>
              {actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Complete Inward
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EmployeePinVerification open={showPinDialog} onClose={() => setShowPinDialog(false)} onSuccess={() => setShowPinDialog(false)} />
    </MainLayout>
  );
};

export default MaterialRequestDetail;