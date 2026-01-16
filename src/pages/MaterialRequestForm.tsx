import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Save, Send, ArrowLeft, Clock, User, Shield } from 'lucide-react';
import { debounce } from '@/lib/utils';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { useAuth } from '@/hooks/useAuth';
import { EmployeePinVerification } from '@/components/employee/EmployeePinVerification';
import { ManagerSelector } from '@/components/employee/ManagerSelector';

const MaterialRequestForm = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { currentEmployee, isVerified, logout } = useEmployeeSession();
  const { user } = useAuth();
  const userId = user?.id;
  const isEditing = !!id && id !== 'new';

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [showPinDialog, setShowPinDialog] = useState(false);
  
  // Dropdown data
  const [sites, setSites] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);

  // Form state
  const [formData, setFormData] = useState({
    id: '',
    request_number: '',
    material_name: '',
    model_no: '',
    quantity: 1,
    unit: 'pcs',
    project_name: '',
    site_id: '',
    required_date: '',
    preferred_vendor_id: '',
    vendor_name: '',
    vendor_contact: '',
    vendor_address: '',
    remarks: '',
    reason: '',
    status: 'draft' as const,
  });

  const [selectedManagerIds, setSelectedManagerIds] = useState<string[]>([]);

  useEffect(() => {
    fetchDropdownData();
    if (isEditing) {
      fetchRequest();
    }
  }, [id]);

  // Show PIN verification if not verified
  useEffect(() => {
    if (!isVerified) {
      setShowPinDialog(true);
    }
  }, [isVerified]);

  const fetchDropdownData = async () => {
    const [sitesRes, vendorsRes] = await Promise.all([
      supabase.from('sites').select('*').eq('is_active', true).order('name'),
      supabase.from('vendors').select('*').eq('is_active', true).order('name'),
    ]);
    setSites(sitesRes.data || []);
    setVendors(vendorsRes.data || []);
  };

  const fetchRequest = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('material_requests')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;

      // Check if current employee owns this request
      if (isVerified && currentEmployee && data.requested_by_employee_id !== currentEmployee.id) {
        toast.error('You can only edit your own requests');
        navigate('/material-requests');
        return;
      }

      if (data.status !== 'draft') {
        toast.error('Only draft requests can be edited');
        navigate(`/material-requests/${id}`);
        return;
      }

      setFormData({
        id: data.id,
        request_number: data.request_number || '',
        material_name: data.material_name || '',
        model_no: data.model_no || '',
        quantity: data.quantity || 1,
        unit: data.unit || 'pcs',
        project_name: data.project_name || '',
        site_id: data.site_id || '',
        required_date: data.required_date || '',
        preferred_vendor_id: data.preferred_vendor_id || '',
        vendor_name: data.vendor_name || '',
        vendor_contact: data.vendor_contact || '',
        vendor_address: data.vendor_address || '',
        remarks: data.remarks || '',
        reason: data.reason || '',
        status: data.status || 'draft',
      });

      setSelectedManagerIds(data.assigned_manager_ids || []);
      
      if (data.last_auto_saved_at) {
        setLastSaved(new Date(data.last_auto_saved_at));
      }
    } catch (error: any) {
      toast.error('Failed to load request');
      navigate('/material-requests');
    } finally {
      setLoading(false);
    }
  };

  // Auto-save functionality
  const autoSave = useCallback(
    debounce(async (data: typeof formData, managers: string[]) => {
      if (!currentEmployee || !userId || !data.material_name.trim()) return;
      
      setAutoSaving(true);
      try {
        const saveData = {
          material_name: data.material_name,
          model_no: data.model_no || null,
          quantity: data.quantity,
          unit: data.unit,
          project_name: data.project_name || null,
          site_id: data.site_id || null,
          required_date: data.required_date || null,
          preferred_vendor_id: data.preferred_vendor_id || null,
          vendor_name: data.vendor_name || null,
          vendor_contact: data.vendor_contact || null,
          vendor_address: data.vendor_address || null,
          remarks: data.remarks || null,
          reason: data.reason || null,
          last_auto_saved_at: new Date().toISOString(),
          assigned_manager_ids: managers,
        };

        if (data.id) {
          await supabase
            .from('material_requests')
            .update(saveData)
            .eq('id', data.id);
        } else {
          const requestNumber = `MR-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
          const { data: newRequest, error } = await supabase
            .from('material_requests')
            .insert([{
              ...saveData,
              request_number: requestNumber,
              requested_by_employee_id: currentEmployee.id,
              created_by: userId,
              status: 'draft' as const,
            }])
            .select()
            .single();

          if (!error && newRequest) {
            setFormData(prev => ({ ...prev, id: newRequest.id, request_number: newRequest.request_number }));
            window.history.replaceState(null, '', `/material-requests/${newRequest.id}`);
          }
        }
        
        setLastSaved(new Date());
      } catch (error) {
        console.error('Auto-save error:', error);
      } finally {
        setAutoSaving(false);
      }
    }, 2000),
    [currentEmployee]
  );

  const handleChange = (field: string, value: any) => {
    const newData = { ...formData, [field]: value };
    setFormData(newData);
    
    if (formData.status === 'draft' && isVerified) {
      autoSave(newData, selectedManagerIds);
    }
  };

  const handleManagerChange = (ids: string[]) => {
    setSelectedManagerIds(ids);
    if (formData.status === 'draft' && isVerified) {
      autoSave(formData, ids);
    }
  };

  const handleSaveDraft = async () => {
    if (!formData.material_name.trim()) {
      toast.error('Material name is required');
      return;
    }

    if (!currentEmployee) {
      toast.error('Please verify your identity first');
      setShowPinDialog(true);
      return;
    }

    setSaving(true);
    try {
      const saveData = {
        material_name: formData.material_name,
        model_no: formData.model_no || null,
        quantity: formData.quantity,
        unit: formData.unit,
        project_name: formData.project_name || null,
        site_id: formData.site_id || null,
        required_date: formData.required_date || null,
        preferred_vendor_id: formData.preferred_vendor_id || null,
        vendor_name: formData.vendor_name || null,
        vendor_contact: formData.vendor_contact || null,
        vendor_address: formData.vendor_address || null,
        remarks: formData.remarks || null,
        reason: formData.reason || null,
        status: 'draft' as const,
        last_auto_saved_at: new Date().toISOString(),
        assigned_manager_ids: selectedManagerIds,
      };

      if (formData.id) {
        const { error } = await supabase
          .from('material_requests')
          .update(saveData)
          .eq('id', formData.id);
        if (error) throw error;
      } else {
        const requestNumber = `MR-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
        const { data, error } = await supabase
          .from('material_requests')
          .insert([{
            ...saveData,
            request_number: requestNumber,
            requested_by_employee_id: currentEmployee.id,
            created_by: userId,
          }])
          .select()
          .single();

        if (error) throw error;
        setFormData(prev => ({ ...prev, id: data.id, request_number: data.request_number }));
      }

      toast.success('Draft saved successfully');
      setLastSaved(new Date());
    } catch (error: any) {
      console.error('Save error:', error);
      toast.error(error.message || 'Failed to save draft');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    // Validation
    if (!formData.material_name.trim()) {
      toast.error('Material name is required');
      return;
    }
    if (!formData.quantity || formData.quantity < 1) {
      toast.error('Valid quantity is required');
      return;
    }
    if (selectedManagerIds.length === 0) {
      toast.error('Please select at least one manager for approval');
      return;
    }

    if (!currentEmployee) {
      toast.error('Please verify your identity first');
      setShowPinDialog(true);
      return;
    }

    setSubmitting(true);
    try {
      const saveData = {
        material_name: formData.material_name,
        model_no: formData.model_no || null,
        quantity: formData.quantity,
        unit: formData.unit,
        project_name: formData.project_name || null,
        site_id: formData.site_id || null,
        required_date: formData.required_date || null,
        preferred_vendor_id: formData.preferred_vendor_id || null,
        vendor_name: formData.vendor_name || null,
        vendor_contact: formData.vendor_contact || null,
        vendor_address: formData.vendor_address || null,
        remarks: formData.remarks || null,
        reason: formData.reason || null,
        status: 'submitted' as const,
        current_stage: 'submitted',
        assigned_manager_ids: selectedManagerIds,
      };

      let requestId = formData.id;

      if (formData.id) {
        const { error } = await supabase
          .from('material_requests')
          .update(saveData)
          .eq('id', formData.id);
        if (error) throw error;
      } else {
        const requestNumber = `MR-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
        const { data, error } = await supabase
          .from('material_requests')
          .insert([{
            ...saveData,
            request_number: requestNumber,
            requested_by_employee_id: currentEmployee.id,
            created_by: userId,
          }])
          .select()
          .single();

        if (error) throw error;
        requestId = data.id;
      }

      // Record status change
      await supabase.from('request_status_history').insert({
        request_id: requestId,
        from_status: 'draft',
        to_status: 'submitted',
        changed_by: userId,
        changed_by_name: currentEmployee.name,
        remarks: 'Request submitted for manager approval',
      });

      toast.success('Request submitted successfully!');
      navigate('/material-requests');
    } catch (error: any) {
      console.error('Submit error:', error);
      toast.error(error.message || 'Failed to submit request');
    } finally {
      setSubmitting(false);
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

  return (
    <MainLayout>
      <PageHeader
        title={isEditing ? `Edit Request ${formData.request_number}` : 'New Material Request'}
        description="Create a material procurement request"
        action={
          <div className="flex items-center gap-2">
            {isVerified && currentEmployee && (
              <Badge variant="outline" className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {currentEmployee.name}
              </Badge>
            )}
            <Button variant="outline" onClick={() => navigate('/material-requests')} size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </div>
        }
      />

      {/* Auto-save indicator */}
      {formData.status === 'draft' && isVerified && (
        <div className="flex items-center gap-2 mb-4 text-sm text-muted-foreground">
          {autoSaving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : lastSaved ? (
            <>
              <Clock className="h-4 w-4" />
              Last saved: {lastSaved.toLocaleTimeString()}
            </>
          ) : (
            <>
              <Badge variant="secondary">Draft</Badge>
              Changes will be auto-saved
            </>
          )}
        </div>
      )}

      {/* Not verified warning */}
      {!isVerified && (
        <Card className="mb-4 border-yellow-500/50 bg-yellow-500/10">
          <CardContent className="py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-yellow-600" />
              <span>Please verify your identity to create a request</span>
            </div>
            <Button onClick={() => setShowPinDialog(true)} size="sm">
              Verify Now
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:gap-6 lg:grid-cols-2">
        {/* Material Details */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Material Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="material_name">Material Name *</Label>
              <Input
                id="material_name"
                value={formData.material_name}
                onChange={(e) => handleChange('material_name', e.target.value)}
                placeholder="Enter material name"
                disabled={!isVerified}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="model_no">Model No.</Label>
              <Input
                id="model_no"
                value={formData.model_no}
                onChange={(e) => handleChange('model_no', e.target.value)}
                placeholder="Model/Part number"
                disabled={!isVerified}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity *</Label>
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  value={formData.quantity}
                  onChange={(e) => handleChange('quantity', parseInt(e.target.value) || 1)}
                  disabled={!isVerified}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unit">Unit</Label>
                <Select value={formData.unit} onValueChange={(v) => handleChange('unit', v)} disabled={!isVerified}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pcs">Pieces</SelectItem>
                    <SelectItem value="kg">Kilograms</SelectItem>
                    <SelectItem value="ltr">Liters</SelectItem>
                    <SelectItem value="m">Meters</SelectItem>
                    <SelectItem value="box">Box</SelectItem>
                    <SelectItem value="set">Set</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label htmlFor="project_name">Project Name</Label>
              <Input
                id="project_name"
                value={formData.project_name}
                onChange={(e) => handleChange('project_name', e.target.value)}
                placeholder="Project name"
                disabled={!isVerified}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="site_id">Site</Label>
              <Select value={formData.site_id} onValueChange={(v) => handleChange('site_id', v)} disabled={!isVerified}>
                <SelectTrigger>
                  <SelectValue placeholder="Select site" />
                </SelectTrigger>
                <SelectContent>
                  {sites.map((site) => (
                    <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="required_date">Required Date</Label>
              <Input
                id="required_date"
                type="date"
                value={formData.required_date}
                onChange={(e) => handleChange('required_date', e.target.value)}
                disabled={!isVerified}
              />
            </div>
          </CardContent>
        </Card>

        {/* Manager Selection & Vendor */}
        <div className="space-y-4">
          {/* Manager Selection */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">Approval Routing</CardTitle>
            </CardHeader>
            <CardContent>
              <ManagerSelector
                selectedIds={selectedManagerIds}
                onChange={handleManagerChange}
                disabled={!isVerified}
              />
            </CardContent>
          </Card>

          {/* Vendor Preference */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">Vendor Preference (Optional)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="preferred_vendor_id">Select Existing Vendor</Label>
                <Select 
                  value={formData.preferred_vendor_id} 
                  onValueChange={(v) => handleChange('preferred_vendor_id', v)}
                  disabled={!isVerified}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select vendor (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {vendors.map((vendor) => (
                      <SelectItem key={vendor.id} value={vendor.id}>{vendor.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="text-center text-muted-foreground text-sm">— OR —</div>

              <div className="space-y-2">
                <Label htmlFor="vendor_name">New Vendor Name</Label>
                <Input
                  id="vendor_name"
                  value={formData.vendor_name}
                  onChange={(e) => handleChange('vendor_name', e.target.value)}
                  placeholder="Vendor name"
                  disabled={!isVerified}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="vendor_contact">Vendor Contact</Label>
                <Input
                  id="vendor_contact"
                  value={formData.vendor_contact}
                  onChange={(e) => handleChange('vendor_contact', e.target.value)}
                  placeholder="Phone / Email"
                  disabled={!isVerified}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="vendor_address">Vendor Address</Label>
                <Textarea
                  id="vendor_address"
                  value={formData.vendor_address}
                  onChange={(e) => handleChange('vendor_address', e.target.value)}
                  placeholder="Address"
                  rows={2}
                  disabled={!isVerified}
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="reason">Reason / Justification</Label>
                <Textarea
                  id="reason"
                  value={formData.reason}
                  onChange={(e) => handleChange('reason', e.target.value)}
                  placeholder="Why is this material needed?"
                  rows={2}
                  disabled={!isVerified}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="remarks">Additional Remarks</Label>
                <Textarea
                  id="remarks"
                  value={formData.remarks}
                  onChange={(e) => handleChange('remarks', e.target.value)}
                  placeholder="Any additional notes"
                  rows={2}
                  disabled={!isVerified}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row justify-end gap-3 mt-6">
        <Button 
          variant="outline" 
          onClick={() => navigate('/material-requests')}
          className="w-full sm:w-auto"
        >
          Cancel
        </Button>
        <Button 
          variant="secondary" 
          onClick={handleSaveDraft} 
          disabled={saving || !isVerified}
          className="w-full sm:w-auto"
        >
          {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          <Save className="h-4 w-4 mr-2" />
          Save Draft
        </Button>
        <Button 
          onClick={handleSubmit} 
          disabled={submitting || !isVerified}
          className="w-full sm:w-auto"
        >
          {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          <Send className="h-4 w-4 mr-2" />
          Submit Request
        </Button>
      </div>

      {/* PIN Verification Dialog */}
      <EmployeePinVerification
        open={showPinDialog}
        onClose={() => setShowPinDialog(false)}
        onSuccess={() => setShowPinDialog(false)}
        title="Verify Your Identity"
      />
    </MainLayout>
  );
};

export default MaterialRequestForm;
