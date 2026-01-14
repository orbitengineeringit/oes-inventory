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
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Loader2, Save, Send, ArrowLeft, Clock } from 'lucide-react';
import { debounce } from '@/lib/utils';

const MaterialRequestForm = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const isEditing = !!id && id !== 'new';

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  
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

  useEffect(() => {
    fetchDropdownData();
    if (isEditing) {
      fetchRequest();
    }
  }, [id]);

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
      
      if (data.created_by !== user?.id) {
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
    debounce(async (data: typeof formData) => {
      if (!user || !data.material_name.trim()) return;
      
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
              created_by: user.id,
              status: 'draft' as const,
            }])
            .select()
            .single();

          if (!error && newRequest) {
            setFormData(prev => ({ ...prev, id: newRequest.id, request_number: newRequest.request_number }));
            // Update URL without navigation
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
    [user]
  );

  const handleChange = (field: string, value: any) => {
    const newData = { ...formData, [field]: value };
    setFormData(newData);
    
    // Trigger auto-save
    if (formData.status === 'draft') {
      autoSave(newData);
    }
  };

  const handleSaveDraft = async () => {
    if (!formData.material_name.trim()) {
      toast.error('Material name is required');
      return;
    }

    if (!user) {
      toast.error('You must be logged in');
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
            created_by: user.id,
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

    if (!user) {
      toast.error('You must be logged in');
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
            created_by: user.id,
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
        changed_by: user.id,
        remarks: 'Request submitted for manager approval',
      });

      // Notify managers
      await supabase.rpc('notify_managers', {
        _title: 'New Material Request',
        _message: `A new material request for ${formData.material_name} requires your approval`,
        _request_id: requestId,
        _type: 'info',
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
          <Button variant="outline" onClick={() => navigate('/material-requests')} size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        }
      />

      {/* Auto-save indicator */}
      {formData.status === 'draft' && (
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
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="model_no">Model No.</Label>
              <Input
                id="model_no"
                value={formData.model_no}
                onChange={(e) => handleChange('model_no', e.target.value)}
                placeholder="Model/Part number"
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
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unit">Unit</Label>
                <Select value={formData.unit} onValueChange={(v) => handleChange('unit', v)}>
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
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="site_id">Site</Label>
              <Select value={formData.site_id} onValueChange={(v) => handleChange('site_id', v)}>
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
              />
            </div>
          </CardContent>
        </Card>

        {/* Vendor & Remarks */}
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
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vendor_contact">Vendor Contact</Label>
              <Input
                id="vendor_contact"
                value={formData.vendor_contact}
                onChange={(e) => handleChange('vendor_contact', e.target.value)}
                placeholder="Phone / Email"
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
              />
            </div>
          </CardContent>
        </Card>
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
          disabled={saving}
          className="w-full sm:w-auto"
        >
          {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          <Save className="h-4 w-4 mr-2" />
          Save Draft
        </Button>
        <Button 
          onClick={handleSubmit} 
          disabled={submitting}
          className="w-full sm:w-auto"
        >
          {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          <Send className="h-4 w-4 mr-2" />
          Submit Request
        </Button>
      </div>
    </MainLayout>
  );
};

export default MaterialRequestForm;
