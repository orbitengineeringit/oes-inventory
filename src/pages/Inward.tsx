import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { useAuth } from '@/hooks/useAuth';
import { useUserRoles } from '@/hooks/useUserRoles';
import { toast } from 'sonner';
import { Plus, Edit, Loader2, UserPlus, Search, ShieldAlert } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';

type MaterialCondition = Database['public']['Enums']['material_condition'];

const Inward = () => {
  const { currentEmployee } = useEmployeeSession();
  const { user } = useAuth();
  const userId = user?.id;
  const { isStore, isOwner, loading: rolesLoading } = useUserRoles();
  
  // Role-based access: Only store and owner can perform inward
  const canPerformInward = isStore() || isOwner();
  
  const [transactions, setTransactions] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [vendorDialogOpen, setVendorDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<any | null>(null);

  // Form state
  const [materialId, setMaterialId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().split('T')[0]);
  const [receivedBy, setReceivedBy] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [rate, setRate] = useState('');
  const [condition, setCondition] = useState<MaterialCondition>('new');
  const [locationId, setLocationId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [requestId, setRequestId] = useState('');
  
  // Dynamic serial numbers based on quantity
  const [serialNumbers, setSerialNumbers] = useState<string[]>(['']);

  // New vendor form with phone validation
  const [newVendorName, setNewVendorName] = useState('');
  const [newVendorPhone, setNewVendorPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  // Update serial number fields when quantity changes
  useEffect(() => {
    const qty = parseInt(quantity) || 1;
    setSerialNumbers(prev => {
      if (qty > prev.length) {
        return [...prev, ...Array(qty - prev.length).fill('')];
      }
      return prev.slice(0, qty);
    });
  }, [quantity]);

  const fetchData = async () => {
    try {
      const [txRes, matRes, venRes, locRes] = await Promise.all([
        supabase
          .from('material_transactions')
          .select('*, materials(name), vendors(name), store_locations:to_location_id(name)')
          .eq('transaction_type', 'inward')
          .eq('is_cancelled', false)
          .order('created_at', { ascending: false }),
        supabase.from('materials').select('*').eq('is_active', true).order('name'),
        supabase.from('vendors').select('*').eq('is_active', true).order('name'),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name')
      ]);
      setTransactions(txRes.data || []);
      setMaterials(matRes.data || []);
      setVendors(venRes.data || []);
      setLocations(locRes.data || []);
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const openAddDialog = () => {
    setEditingTransaction(null);
    setMaterialId('');
    setQuantity('1');
    setTransactionDate(new Date().toISOString().split('T')[0]);
    setReceivedBy('');
    setVendorId('');
    setInvoiceNumber('');
    setPoNumber('');
    setRate('');
    setCondition('new');
    setLocationId('');
    setRemarks('');
    setSerialNumbers(['']);
    setRequestId('');
    setDialogOpen(true);
  };

  const openEditDialog = (tx: any) => {
    setEditingTransaction(tx);
    setMaterialId(tx.material_id || '');
    setQuantity(String(tx.quantity || 1));
    setTransactionDate(tx.transaction_date || new Date().toISOString().split('T')[0]);
    setReceivedBy(tx.received_by || '');
    setVendorId(tx.vendor_id || '');
    setInvoiceNumber(tx.invoice_number || '');
    setPoNumber(tx.po_number || '');
    setRate(String(tx.rate || ''));
    setCondition(tx.condition || 'new');
    setLocationId(tx.to_location_id || '');
    setRemarks(tx.remarks || '');
    setSerialNumbers(Array(tx.quantity || 1).fill(''));
    setRequestId('');
    setDialogOpen(true);
  };

  // Phone validation - only digits allowed
  const handlePhoneChange = (value: string) => {
    const digitsOnly = value.replace(/\D/g, '');
    setNewVendorPhone(digitsOnly);
    if (value !== digitsOnly && value.length > 0) {
      setPhoneError('Only numbers are allowed');
    } else {
      setPhoneError('');
    }
  };

  const handleAddVendor = async () => {
    if (!newVendorName.trim()) {
      toast.error('Vendor name is required');
      return;
    }

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('vendors')
        .insert({ name: newVendorName.trim(), phone: newVendorPhone.trim() || null })
        .select()
        .single();

      if (error) throw error;

      setVendors([...vendors, data]);
      setVendorId(data.id);
      setVendorDialogOpen(false);
      setNewVendorName('');
      setNewVendorPhone('');
      toast.success('Vendor added successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to add vendor');
    } finally {
      setSaving(false);
    }
  };

  const updateSerialNumber = (index: number, value: string) => {
    setSerialNumbers(prev => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  };

  const handleSave = async () => {
    if (!materialId) {
      toast.error('Material is required');
      return;
    }
    if (!quantity || parseInt(quantity) <= 0) {
      toast.error('Valid quantity is required');
      return;
    }

    setSaving(true);
    try {
      const material = materials.find(m => m.id === materialId);
      const vendor = vendors.find(v => v.id === vendorId);
      const location = locations.find(l => l.id === locationId);

      // Store serial numbers as array, not in remarks
      const serialNumbersArray = serialNumbers.filter(s => s.trim());

      const txData = {
        transaction_type: 'inward' as const,
        material_id: materialId,
        quantity: parseInt(quantity),
        transaction_date: transactionDate,
        received_by: receivedBy.trim() || null,
        vendor_id: vendorId || null,
        invoice_number: invoiceNumber.trim() || null,
        po_number: poNumber.trim() || null,
        rate: rate ? parseFloat(rate) : null,
        condition,
        to_location_id: locationId || null,
        remarks: remarks.trim() || null,
        serial_numbers: serialNumbersArray,
        created_by: userId || null
      };

      if (editingTransaction) {
        const { error } = await supabase
          .from('material_transactions')
          .update(txData)
          .eq('id', editingTransaction.id);
        
        if (error) throw error;

        await supabase.from('material_history').insert({
          transaction_id: editingTransaction.id,
          action_type: 'edit',
          material_id: materialId,
          material_name: material?.name,
          quantity: parseInt(quantity),
          performed_by: receivedBy || 'System',
          vendor_name: vendor?.name,
          serial_numbers: serialNumbersArray,
          to_location: location?.name,
          edit_reason: 'Transaction updated',
          remarks: remarks.trim() || null,
          created_by: userId || null
        });

        toast.success('Inward entry updated successfully');
      } else {
        const { data: newTx, error } = await supabase
          .from('material_transactions')
          .insert(txData)
          .select()
          .single();
        
        if (error) throw error;

        await supabase.from('material_history').insert({
          transaction_id: newTx.id,
          action_type: 'inward',
          material_id: materialId,
          material_name: material?.name,
          quantity: parseInt(quantity),
          performed_by: receivedBy || 'System',
          vendor_id: vendorId || null,
          vendor_name: vendor?.name,
          to_location: location?.name,
          condition,
          invoice_number: invoiceNumber.trim() || null,
          po_number: poNumber.trim() || null,
          remarks: remarks.trim() || null,
          serial_numbers: serialNumbersArray,
          created_by: userId || null
        });
        
        // Update inventory with serial numbers
        const { data: existingInv } = await supabase
          .from('inventory')
          .select('*')
          .eq('material_id', materialId)
          .eq('store_location_id', locationId)
          .single();

        if (existingInv) {
          const existingSerials = existingInv.serial_numbers || [];
          await supabase
            .from('inventory')
            .update({ 
              quantity: (existingInv.quantity || 0) + parseInt(quantity),
              serial_numbers: [...existingSerials, ...serialNumbersArray]
            })
            .eq('id', existingInv.id);
        } else if (locationId) {
          await supabase.from('inventory').insert({
            material_id: materialId,
            store_location_id: locationId,
            quantity: parseInt(quantity),
            serial_numbers: serialNumbersArray
          });
        }

        // If request ID is provided, complete the material request workflow
        if (requestId.trim()) {
          const reqNumber = requestId.trim().toUpperCase();
          const { data: reqData } = await supabase
            .from('material_requests')
            .select('id, status')
            .or(`request_number.eq.${reqNumber},id.eq.${reqNumber}`)
            .single();

          if (reqData) {
            await supabase
              .from('material_requests')
              .update({
                status: 'inventory_updated',
                inward_transaction_id: newTx.id,
                inward_completed_at: new Date().toISOString(),
                inward_quantity: parseInt(quantity),
                inward_remarks: remarks || null
              })
              .eq('id', reqData.id);

            await supabase.from('request_status_history').insert({
              request_id: reqData.id,
              from_status: reqData.status,
              to_status: 'inventory_updated',
              changed_by: userId,
              changed_by_name: currentEmployee?.name || 'System',
              remarks: 'Inward completed via manual entry'
            });

            toast.success('Material request workflow completed!');
          } else {
            toast.warning('Request ID not found, but inward entry was created');
          }
        }

        toast.success('Inward entry created successfully');
      }

      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save entry');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'transaction_date',
      header: 'Date',
      render: (item: any) => new Date(item.transaction_date).toLocaleDateString()
    },
    {
      key: 'material',
      header: 'Material',
      render: (item: any) => item.materials?.name || '-'
    },
    { key: 'quantity', header: 'Qty' },
    { key: 'received_by', header: 'Received By', render: (item: any) => item.received_by || '-' },
    {
      key: 'vendor',
      header: 'Vendor',
      render: (item: any) => item.vendors?.name || '-'
    },
    { key: 'invoice_number', header: 'Invoice No.', render: (item: any) => item.invoice_number || '-' },
    { key: 'po_number', header: 'PO No.', render: (item: any) => item.po_number || '-' },
    {
      key: 'serial',
      header: 'Serial Numbers',
      render: (item: any) => {
        const serials = item.serial_numbers || [];
        if (serials.length === 0) return '-';
        const display = serials.slice(0, 2).join(', ');
        return (
          <span className="text-xs font-mono" title={serials.join(', ')}>
            {display}{serials.length > 2 ? ` +${serials.length - 2}` : ''}
          </span>
        );
      }
    },
    {
      key: 'condition',
      header: 'Condition',
      render: (item: any) => (
        <Badge variant="outline" className="capitalize">{item.condition || 'new'}</Badge>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: any) => (
        <Button variant="ghost" size="sm" onClick={() => openEditDialog(item)}>
          <Edit className="h-4 w-4" />
        </Button>
      )
    }
  ];

  if (rolesLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </MainLayout>
    );
  }

  if (!canPerformInward) {
    return (
      <MainLayout>
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <ShieldAlert className="h-16 w-16 text-destructive" />
          <h2 className="text-xl font-semibold">Access Denied</h2>
          <p className="text-muted-foreground">Only Store and Owner roles can access Inward Entry.</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PageHeader
        title="Inward Entry"
        description="Record incoming materials and stock"
        action={
          <Button onClick={openAddDialog}>
            <Plus className="h-4 w-4 mr-2" />
            New Inward
          </Button>
        }
      />

      <DataTable
        data={transactions}
        columns={columns}
        searchPlaceholder="Search by receiver, invoice, serial..."
        searchKeys={['received_by', 'invoice_number', 'remarks']}
        isLoading={loading}
        emptyMessage="No inward entries found"
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTransaction ? 'Edit Inward Entry' : 'New Inward Entry'}
            </DialogTitle>
            <DialogDescription>
              {editingTransaction ? 'Update the inward entry details.' : 'Add a new inward entry to your inventory.'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* Link to Material Request */}
            {!editingTransaction && (
              <div className="space-y-2 p-3 bg-muted/50 rounded-lg border border-dashed">
                <Label htmlFor="requestId" className="flex items-center gap-2">
                  <Search className="h-4 w-4" />
                  Link to Material Request (Optional)
                </Label>
                <Input
                  id="requestId"
                  value={requestId}
                  onChange={(e) => setRequestId(e.target.value)}
                  placeholder="Enter Request ID (e.g., MR25-0001)"
                  className="font-mono"
                />
                <p className="text-xs text-muted-foreground">
                  If this inward is for a material request, enter the request number to complete its workflow automatically.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="material">Material *</Label>
                <Select value={materialId} onValueChange={setMaterialId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select material" />
                  </SelectTrigger>
                  <SelectContent>
                    {materials.map((m) => (
                      <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity *</Label>
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
              />
            </div>

            {/* Dynamic Serial Number Fields */}
            {parseInt(quantity) > 0 && (
              <div className="space-y-2">
                <Label>Serial Numbers ({parseInt(quantity)} items)</Label>
                <div className="grid grid-cols-2 gap-2 max-h-[200px] overflow-y-auto p-2 border rounded-lg bg-muted/30">
                  {serialNumbers.map((serial, index) => (
                    <div key={index} className="flex items-center gap-1">
                      <span className="text-xs text-muted-foreground w-6">{index + 1}.</span>
                      <Input
                        value={serial}
                        onChange={(e) => updateSerialNumber(index, e.target.value)}
                        placeholder={`Serial #${index + 1}`}
                        className="h-8 text-sm font-mono"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="receivedBy">Received By</Label>
              <Input
                id="receivedBy"
                value={receivedBy}
                onChange={(e) => setReceivedBy(e.target.value)}
                placeholder="Name of receiver"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="vendor">Vendor/Supplier (Optional)</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setVendorDialogOpen(true)}
                  className="h-6 px-2 text-xs"
                >
                  <UserPlus className="h-3 w-3 mr-1" />
                  Add New
                </Button>
              </div>
              <Select value={vendorId} onValueChange={setVendorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select vendor (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Store Location</Label>
              <Select value={locationId} onValueChange={setLocationId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((l) => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="invoice">Invoice/Challan No.</Label>
                <Input
                  id="invoice"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="Invoice number"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="po">PO Number</Label>
                <Input
                  id="po"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder="PO number"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="rate">Rate/Price</Label>
                <Input
                  id="rate"
                  type="number"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="condition">Condition</Label>
                <Select value={condition} onValueChange={(v) => setCondition(v as MaterialCondition)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">New</SelectItem>
                    <SelectItem value="good">Good</SelectItem>
                    <SelectItem value="used">Used</SelectItem>
                    <SelectItem value="damaged">Damaged</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="remarks">Remarks</Label>
              <Textarea
                id="remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Additional notes"
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingTransaction ? 'Update' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Vendor Dialog */}
      <Dialog open={vendorDialogOpen} onOpenChange={setVendorDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Vendor</DialogTitle>
            <DialogDescription>Add a new vendor to the system.</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="vendorName">Vendor Name *</Label>
              <Input
                id="vendorName"
                value={newVendorName}
                onChange={(e) => setNewVendorName(e.target.value)}
                placeholder="Enter vendor name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vendorPhone">Phone Number</Label>
              <Input
                id="vendorPhone"
                value={newVendorPhone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="Enter phone number"
                className={phoneError ? 'border-destructive' : ''}
              />
              {phoneError && <p className="text-xs text-destructive">{phoneError}</p>}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setVendorDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddVendor} disabled={saving || !newVendorName.trim()}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Add Vendor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default Inward;