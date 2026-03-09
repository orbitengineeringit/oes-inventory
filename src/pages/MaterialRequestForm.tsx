import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Send, ArrowLeft, User, Shield, Zap } from 'lucide-react';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { useAuth } from '@/hooks/useAuth';
import { EmployeePinVerification } from '@/components/employee/EmployeePinVerification';
import { ManagerSelector } from '@/components/employee/ManagerSelector';
import { MaterialPriceHistory } from '@/components/requests/MaterialPriceHistory';
import { notifyEmployees } from '@/lib/notifications';

const MaterialRequestForm = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { currentEmployee, isVerified } = useEmployeeSession();
  const { user } = useAuth();
  const userId = user?.id;
  
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPinDialog, setShowPinDialog] = useState(false);
  
  // Dropdown data
  const [sites, setSites] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);

  // Get today's date for min date restriction
  const today = new Date().toISOString().split('T')[0];

  // Form state - NO DRAFT STATUS
  const [formData, setFormData] = useState({
    request_type: 'purchase',
    material_name: '',
    model_no: '',
    quantity: 1,
    unit: 'pcs',
    project_name: '',
    site_id: '',
    required_date: today,
    preferred_vendor_id: '',
    vendor_name: '',
    vendor_contact: '',
    vendor_address: '',
    remarks: '',
    reason: '',
    priority: 'normal', // 'normal' or 'urgent'
  });

  const [selectedManagerIds, setSelectedManagerIds] = useState<string[]>([]);

  // Validation errors
  const [materialNameError, setMaterialNameError] = useState('');
  const [quantityError, setQuantityError] = useState('');
  const [managerError, setManagerError] = useState('');

  useEffect(() => {
    fetchDropdownData();
  }, []);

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

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear errors on change
    if (field === 'material_name') setMaterialNameError('');
    if (field === 'quantity') setQuantityError('');
  };

  const handleManagerChange = (ids: string[]) => {
    setSelectedManagerIds(ids);
    setManagerError('');
  };

  const clearErrors = () => {
    setMaterialNameError('');
    setQuantityError('');
    setManagerError('');
  };

  // Direct Submit - No Draft
  const handleSubmit = async () => {
    clearErrors();
    let hasErrors = false;

    // Validation
    if (!formData.material_name.trim()) {
      setMaterialNameError('Material name is required');
      hasErrors = true;
    }
    if (!formData.quantity || formData.quantity < 1) {
      setQuantityError('Quantity must be greater than 0');
      hasErrors = true;
    }
    if (selectedManagerIds.length === 0) {
      setManagerError('Please select at least one manager for approval');
      hasErrors = true;
    }
    if (selectedManagerIds.length > 3) {
      setManagerError('You can select maximum 3 managers');
      hasErrors = true;
    }

    if (hasErrors) {
      toast.error('Please fix the validation errors');
      return;
    }

    if (!currentEmployee) {
      toast.error('Please verify your identity first');
      setShowPinDialog(true);
      return;
    }

    setSubmitting(true);
    try {
      const requestNumber = `MR-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
      
      const saveData = {
        request_number: requestNumber,
        request_type: formData.request_type,
        material_name: formData.material_name.trim(),
        model_no: formData.model_no.trim() || null,
        quantity: formData.quantity,
        unit: formData.unit,
        project_name: formData.project_name.trim() || null,
        site_id: formData.site_id || null,
        required_date: formData.required_date || null,
        preferred_vendor_id: formData.preferred_vendor_id || null,
        vendor_name: formData.vendor_name.trim() || null,
        vendor_contact: formData.vendor_contact.trim() || null,
        vendor_address: formData.vendor_address.trim() || null,
        remarks: formData.remarks.trim() || null,
        reason: formData.reason.trim() || null,
        priority: formData.priority,
        status: 'submitted' as const,
        current_stage: 'submitted',
        assigned_manager_ids: selectedManagerIds,
        requested_by_employee_id: currentEmployee.id,
        created_by: userId,
      };

      const { data, error } = await supabase
        .from('material_requests')
        .insert([saveData])
        .select()
        .single();

      if (error) throw error;

      // Record status history - First entry
      await supabase.from('request_status_history').insert({
        request_id: data.id,
        from_status: null,
        to_status: 'submitted',
        changed_by: userId,
        changed_by_name: currentEmployee.name,
        remarks: `Request submitted by ${currentEmployee.name} (${currentEmployee.designation_name || 'Service'})${formData.priority === 'urgent' ? ' - URGENT' : ''}`,
      });

      // Notify assigned managers about the new request
      if (selectedManagerIds.length > 0) {
        await notifyEmployees(selectedManagerIds, {
          title: formData.priority === 'urgent' ? '🚨 URGENT Material Request' : 'New Material Request',
          message: `${currentEmployee.name} has submitted ${formData.priority === 'urgent' ? 'an URGENT ' : 'a '}request for ${formData.material_name} (${data.request_number}). Your approval is required.`,
          requestId: data.id,
          type: formData.priority === 'urgent' ? 'warning' : 'info',
        });
      }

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
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="New Material Request"
        description="Create a material procurement request"
        action={
          <div className="flex items-center gap-2">
            {isVerified && currentEmployee && (
              <Badge variant="outline" className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {currentEmployee.name}
                {currentEmployee.designation_name && (
                  <span className="text-xs text-muted-foreground">({currentEmployee.designation_name})</span>
                )}
              </Badge>
            )}
            <Button variant="outline" onClick={() => navigate('/material-requests')} size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </div>
        }
      />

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
            {/* Priority Toggle */}
            <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
              <div className="flex items-center gap-2">
                <Zap className={`h-4 w-4 ${formData.priority === 'urgent' ? 'text-orange-500' : 'text-muted-foreground'}`} />
                <div>
                  <Label className="text-sm font-medium">Urgent Request</Label>
                  <p className="text-xs text-muted-foreground">Mark as urgent for priority handling</p>
                </div>
              </div>
              <Switch
                checked={formData.priority === 'urgent'}
                onCheckedChange={(checked) => handleChange('priority', checked ? 'urgent' : 'normal')}
                disabled={!isVerified}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="request_type">Request Type</Label>
              <Select
                value={formData.request_type}
                onValueChange={(v) => handleChange('request_type', v)}
                disabled={!isVerified}
              >
                <SelectTrigger id="request_type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="purchase">Purchase</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="material_name">Material Name *</Label>
              <Input
                id="material_name"
                value={formData.material_name}
                onChange={(e) => handleChange('material_name', e.target.value)}
                placeholder="Enter material name"
                disabled={!isVerified}
                className={materialNameError ? 'border-destructive' : ''}
              />
              {materialNameError && <p className="text-xs text-destructive">{materialNameError}</p>}
              
              {/* Show price history for this material */}
              {formData.material_name.trim().length >= 3 && (
                <MaterialPriceHistory materialName={formData.material_name} compact />
              )}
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
                  className={quantityError ? 'border-destructive' : ''}
                />
                {quantityError && <p className="text-xs text-destructive">{quantityError}</p>}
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
                min={today}
                onChange={(e) => handleChange('required_date', e.target.value)}
                disabled={!isVerified}
              />
            </div>
          </CardContent>
        </Card>

        {/* Manager Selection & Vendor */}
        <div className="space-y-4">
          {/* Manager Selection - ONLY MANAGERS, NO OWNER */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">Approval Routing</CardTitle>
            </CardHeader>
            <CardContent>
              <ManagerSelector
                selectedIds={selectedManagerIds}
                onChange={handleManagerChange}
                disabled={!isVerified}
                maxSelection={3}
              />
              {managerError && <p className="text-xs text-destructive mt-2">{managerError}</p>}
              <p className="text-xs text-muted-foreground mt-2">
                Select up to 3 managers for approval. Owner will see the request only after manager approval and quotation.
              </p>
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
                  placeholder="Any additional notes..."
                  rows={2}
                  disabled={!isVerified}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Submit Button */}
      <div className="flex justify-end mt-6">
        <Button
          onClick={handleSubmit}
          disabled={submitting || !isVerified}
          size="lg"
          className={formData.priority === 'urgent' ? 'bg-orange-500 hover:bg-orange-600' : ''}
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Submitting...
            </>
          ) : (
            <>
              <Send className="h-4 w-4 mr-2" />
              {formData.priority === 'urgent' ? 'Submit Urgent Request' : 'Submit Request'}
            </>
          )}
        </Button>
      </div>

      <EmployeePinVerification
        open={showPinDialog}
        onClose={() => setShowPinDialog(false)}
        onSuccess={() => setShowPinDialog(false)}
      />
    </>
  );
};

export default MaterialRequestForm;
