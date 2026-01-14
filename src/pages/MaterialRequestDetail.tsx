import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useUserRoles } from '@/hooks/useUserRoles';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, Check, X, Plus, FileText } from 'lucide-react';
import { RequestStatusBadge, type RequestStatus } from '@/components/requests/RequestStatusBadge';
import { RequestWorkflowProgress } from '@/components/requests/RequestWorkflowProgress';
import { formatDistanceToNow } from 'date-fns';

const MaterialRequestDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const { isManager, isOwner, isAccounts, isStore } = useUserRoles();
  
  const [request, setRequest] = useState<any>(null);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  
  // Action dialogs
  const [approveDialog, setApproveDialog] = useState(false);
  const [rejectDialog, setRejectDialog] = useState(false);
  const [quotationDialog, setQuotationDialog] = useState(false);
  const [paymentDialog, setPaymentDialog] = useState(false);
  const [remarks, setRemarks] = useState('');
  
  // Quotation form
  const [quotationForm, setQuotationForm] = useState({ vendor_name: '', amount: '', lead_time: '', remarks: '' });
  
  // Payment form
  const [paymentForm, setPaymentForm] = useState({ mode: '', reference: '', remarks: '' });

  useEffect(() => {
    if (id) fetchData();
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
    } catch (error) {
      toast.error('Failed to load request');
      navigate('/material-requests');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (newStatus: RequestStatus, additionalData: any = {}) => {
    setActionLoading(true);
    try {
      const updateData: any = { status: newStatus, ...additionalData };
      
      if (newStatus === 'manager_approved') {
        updateData.manager_approved_by = user?.id;
        updateData.manager_approved_at = new Date().toISOString();
        updateData.manager_remarks = remarks;
        updateData.status = 'quotation_pending';
      } else if (newStatus === 'owner_approved') {
        updateData.owner_approved_by = user?.id;
        updateData.owner_approved_at = new Date().toISOString();
        updateData.owner_remarks = remarks;
      } else if (newStatus === 'payment_completed') {
        updateData.payment_completed_by = user?.id;
        updateData.payment_completed_at = new Date().toISOString();
        updateData.payment_mode = paymentForm.mode;
        updateData.payment_reference = paymentForm.reference;
        updateData.payment_remarks = paymentForm.remarks;
      }

      await supabase.from('material_requests').update(updateData).eq('id', id);
      
      await supabase.from('request_status_history').insert([{
        request_id: id,
        from_status: request.status,
        to_status: newStatus,
        changed_by: user?.id,
        remarks: remarks || additionalData.remarks,
      }] as any);

      toast.success('Status updated successfully');
      setApproveDialog(false);
      setRejectDialog(false);
      setPaymentDialog(false);
      setRemarks('');
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddQuotation = async () => {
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
        created_by: user?.id,
      }] as any);

      // Update status if first quotation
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
    setActionLoading(true);
    try {
      await supabase.from('request_quotations').update({ is_selected: false }).eq('request_id', id);
      await supabase.from('request_quotations').update({ 
        is_selected: true, 
        selected_by: user?.id, 
        selected_at: new Date().toISOString() 
      }).eq('id', quotationId);
      
      await supabase.from('material_requests').update({ 
        selected_quotation_id: quotationId,
        status: 'owner_approved' 
      }).eq('id', id);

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

  const canApprove = (isManager() && request.status === 'submitted') ||
    (isOwner() && request.status === 'quotation_added') ||
    (isAccounts() && request.status === 'owner_approved');

  const canAddQuotation = isManager() && ['manager_approved', 'quotation_pending', 'quotation_added'].includes(request.status);
  const canSelectQuotation = isOwner() && request.status === 'quotation_added' && quotations.length > 0;
  const canCompletePayment = isAccounts() && request.status === 'owner_approved';

  return (
    <MainLayout>
      <PageHeader
        title={`Request ${request.request_number}`}
        description={request.material_name}
        action={
          <Button variant="outline" onClick={() => navigate('/material-requests')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        }
      />

      {/* Workflow Progress */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <RequestWorkflowProgress status={request.status} />
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        {/* Main Details */}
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
                <div><span className="text-muted-foreground">Model:</span> {request.model_no || '-'}</div>
                <div><span className="text-muted-foreground">Quantity:</span> {request.quantity} {request.unit}</div>
                <div><span className="text-muted-foreground">Required:</span> {request.required_date ? new Date(request.required_date).toLocaleDateString() : '-'}</div>
                <div><span className="text-muted-foreground">Project:</span> {request.project_name || '-'}</div>
                <div><span className="text-muted-foreground">Site:</span> {request.sites?.name || '-'}</div>
              </div>
              {request.reason && (
                <div className="pt-2">
                  <span className="text-muted-foreground text-sm">Reason:</span>
                  <p className="mt-1">{request.reason}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quotations */}
          {(quotations.length > 0 || canAddQuotation) && (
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
                  <p className="text-muted-foreground text-sm">No quotations yet</p>
                ) : (
                  <div className="space-y-3">
                    {quotations.map((q) => (
                      <div key={q.id} className={`p-3 border rounded-lg ${q.is_selected ? 'border-green-500 bg-green-50' : ''}`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">{q.vendor_name}</p>
                            <p className="text-lg font-bold">₹{q.amount.toLocaleString()}</p>
                            {q.lead_time && <p className="text-sm text-muted-foreground">Lead time: {q.lead_time}</p>}
                          </div>
                          {canSelectQuotation && !q.is_selected && (
                            <Button size="sm" onClick={() => handleSelectQuotation(q.id)} disabled={actionLoading}>
                              Select & Approve
                            </Button>
                          )}
                          {q.is_selected && <span className="text-green-600 text-sm font-medium">✓ Selected</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar - Actions & History */}
        <div className="space-y-6">
          {/* Actions */}
          {(canApprove || canCompletePayment) && (
            <Card>
              <CardHeader>
                <CardTitle>Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {canApprove && (
                  <>
                    <Button className="w-full" onClick={() => setApproveDialog(true)}>
                      <Check className="h-4 w-4 mr-2" /> Approve
                    </Button>
                    <Button variant="destructive" className="w-full" onClick={() => setRejectDialog(true)}>
                      <X className="h-4 w-4 mr-2" /> Reject
                    </Button>
                  </>
                )}
                {canCompletePayment && (
                  <Button className="w-full" onClick={() => setPaymentDialog(true)}>
                    <Check className="h-4 w-4 mr-2" /> Complete Payment
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* History */}
          <Card>
            <CardHeader>
              <CardTitle>History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {history.map((h) => (
                  <div key={h.id} className="text-sm border-l-2 pl-3 py-1">
                    <p className="font-medium"><RequestStatusBadge status={h.to_status} size="sm" /></p>
                    {h.remarks && <p className="text-muted-foreground">{h.remarks}</p>}
                    <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(h.created_at), { addSuffix: true })}</p>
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
          <DialogHeader><DialogTitle>Approve Request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Remarks (Optional)</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialog(false)}>Cancel</Button>
            <Button onClick={() => handleStatusChange(isManager() ? 'manager_approved' : isOwner() ? 'owner_approved' : 'payment_completed')} disabled={actionLoading}>
              {actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialog} onOpenChange={setRejectDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject Request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Reason *</Label><Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Please provide rejection reason" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialog(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => handleStatusChange('manager_rejected')} disabled={actionLoading || !remarks}>
              {actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quotation Dialog */}
      <Dialog open={quotationDialog} onOpenChange={setQuotationDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Quotation</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Vendor Name *</Label><Input value={quotationForm.vendor_name} onChange={(e) => setQuotationForm({...quotationForm, vendor_name: e.target.value})} /></div>
            <div><Label>Amount (₹) *</Label><Input type="number" value={quotationForm.amount} onChange={(e) => setQuotationForm({...quotationForm, amount: e.target.value})} /></div>
            <div><Label>Lead Time</Label><Input value={quotationForm.lead_time} onChange={(e) => setQuotationForm({...quotationForm, lead_time: e.target.value})} placeholder="e.g. 7 days" /></div>
            <div><Label>Remarks</Label><Textarea value={quotationForm.remarks} onChange={(e) => setQuotationForm({...quotationForm, remarks: e.target.value})} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQuotationDialog(false)}>Cancel</Button>
            <Button onClick={handleAddQuotation} disabled={actionLoading}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Add Quotation</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={paymentDialog} onOpenChange={setPaymentDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Complete Payment</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Payment Mode</Label><Input value={paymentForm.mode} onChange={(e) => setPaymentForm({...paymentForm, mode: e.target.value})} placeholder="e.g. Bank Transfer, UPI" /></div>
            <div><Label>Reference No.</Label><Input value={paymentForm.reference} onChange={(e) => setPaymentForm({...paymentForm, reference: e.target.value})} /></div>
            <div><Label>Remarks</Label><Textarea value={paymentForm.remarks} onChange={(e) => setPaymentForm({...paymentForm, remarks: e.target.value})} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDialog(false)}>Cancel</Button>
            <Button onClick={() => handleStatusChange('payment_completed')} disabled={actionLoading}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Complete Payment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default MaterialRequestDetail;
