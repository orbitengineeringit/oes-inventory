import { useState, useEffect } from 'react';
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
import { toast } from 'sonner';
import { Plus, Edit, Loader2, UserPlus, Package, Ban, Download } from 'lucide-react';
import { TransactionDetailDialog } from '@/components/inventory/TransactionDetailDialog';
import { CategoryIcon } from '@/components/ui/category-icon';
import type { Database } from '@/integrations/supabase/types';
import { RequestSearchableSelect } from '@/components/ui/request-searchable-select';
import { SearchableMaterialSelect } from '@/components/ui/searchable-material-select';
import { notifyCreator } from '@/lib/notifications';

type MaterialCondition = Database['public']['Enums']['material_condition'];

interface EligibleRequest {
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

const Inward = () => {
  const { currentEmployee } = useEmployeeSession();
  const { user } = useAuth();
  const userId = user?.id;

  const [transactions, setTransactions] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [eligibleRequests, setEligibleRequests] = useState<EligibleRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [vendorDialogOpen, setVendorDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<any | null>(null);
  const [viewTransaction, setViewTransaction] = useState<any | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [markWrongOpen, setMarkWrongOpen] = useState(false);
  const [markWrongTransaction, setMarkWrongTransaction] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Form state
  const [materialId, setMaterialId] = useState('');
  const [quantity, setQuantity] = useState('1');
  // Get today's date for validation
  const today = new Date().toISOString().split('T')[0];
  const [transactionDate, setTransactionDate] = useState(today);
  const [receivedBy, setReceivedBy] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [rate, setRate] = useState('');
  const [condition, setCondition] = useState<MaterialCondition>('new');
  const [locationId, setLocationId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState('');

  // Dynamic serial numbers based on quantity
  const [serialNumbers, setSerialNumbers] = useState<string[]>(['']);

  // New vendor form with phone validation
  const [newVendorName, setNewVendorName] = useState('');
  const [newVendorPhone, setNewVendorPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');

  // Filters
  const [vendorFilter, setVendorFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');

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

  // Auto-fill form when request is selected
  useEffect(() => {
    if (selectedRequestId && eligibleRequests.length > 0) {
      const selectedReq = eligibleRequests.find(r => r.id === selectedRequestId);
      if (selectedReq) {
        // Auto-fill quantity from request
        setQuantity(String(selectedReq.quantity));
        // Update serial numbers array
        setSerialNumbers(Array(selectedReq.quantity).fill(''));
      }
    }
  }, [selectedRequestId, eligibleRequests]);

  const fetchData = async () => {
    try {
      const [txRes, matRes, venRes, locRes, reqRes] = await Promise.all([
        supabase
          .from('material_transactions')
          .select('*, materials(name, categories(name)), vendors(name), store_locations:to_location_id(name)')
          .eq('transaction_type', 'inward')
          .eq('is_cancelled', false)
          .order('created_at', { ascending: false }),
        supabase.from('materials').select('*').eq('is_active', true).order('name'),
        supabase.from('vendors').select('*').eq('is_active', true).order('name'),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name'),
        // Fetch ONLY payment-completed requests that are pending inward
        supabase
          .from('material_requests')
          .select(`
            id,
            request_number,
            material_name,
            model_no,
            quantity,
            unit,
            request_type,
            status,
            created_at,
            requested_by_employee_id,
            sites(name, location)
          `)
          .in('status', ['payment_completed', 'inward_pending'])
          .order('created_at', { ascending: false })
      ]);

      // Enrich transactions with searchable computed fields
      const enrichedTransactions = (txRes.data || []).map((tx: any) => ({
        ...tx,
        material_name: tx.materials?.name || '',
        vendor_name: tx.vendors?.name || '',
        location_name: tx.store_locations?.name || ''
      }));

      setTransactions(enrichedTransactions);
      setMaterials(matRes.data || []);
      setVendors(venRes.data || []);
      setLocations(locRes.data || []);

      // Process eligible requests with full context
      if (reqRes.data) {
        // Get employee names for requesters
        const employeeIds = reqRes.data
          .map(r => r.requested_by_employee_id)
          .filter((id): id is string => !!id);

        let employeeMap = new Map<string, string>();
        if (employeeIds.length > 0) {
          const { data: employees } = await supabase
            .from('employees')
            .select('id, name')
            .in('id', employeeIds);

          employees?.forEach(e => employeeMap.set(e.id, e.name));
        }

        const processed: EligibleRequest[] = reqRes.data.map(r => ({
          id: r.id,
          request_number: r.request_number,
          material_name: r.material_name,
          model_no: r.model_no,
          quantity: r.quantity,
          unit: r.unit,
          request_type: r.request_type,
          status: r.status,
          created_at: r.created_at,
          site_name: (r.sites as any)?.name || null,
          site_location: (r.sites as any)?.location || null,
          requester_name: r.requested_by_employee_id ? employeeMap.get(r.requested_by_employee_id) || null : null,
          requested_by_employee_id: r.requested_by_employee_id
        }));

        setEligibleRequests(processed);
      }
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
    setTransactionDate(today);
    setReceivedBy('');
    setVendorId('');
    setInvoiceNumber('');
    setPoNumber('');
    setRate('');
    setCondition('new');
    setLocationId('');
    setRemarks('');
    setSerialNumbers(['']);
    setSelectedRequestId('');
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
    setSelectedRequestId('');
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
        const oldQuantity = editingTransaction.quantity || 0;
        const newQuantity = parseInt(quantity);
        const quantityDiff = newQuantity - oldQuantity;
        const oldLocationId = editingTransaction.to_location_id;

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
          quantity: newQuantity,
          performed_by: receivedBy || 'System',
          vendor_name: vendor?.name,
          serial_numbers: serialNumbersArray,
          to_location: location?.name,
          edit_reason: 'Transaction updated',
          old_value: String(oldQuantity),
          new_value: String(newQuantity),
          field_changed: 'quantity',
          remarks: remarks.trim() || null,
          created_by: userId || null
        });

        // Update inventory: adjust quantity difference
        if (oldLocationId === locationId && locationId) {
          // Same location - just adjust the difference
          const { data: existingInv, error: invError } = await supabase
            .from('inventory')
            .select('*')
            .eq('material_id', materialId)
            .eq('store_location_id', locationId)
            .maybeSingle();

          if (existingInv) {
            const { error: updateError } = await supabase
              .from('inventory')
              .update({ quantity: Math.max(0, (existingInv.quantity || 0) + quantityDiff) })
              .eq('id', existingInv.id);
            if (updateError) console.error('Inventory update error:', updateError);
          } else {
            // No inventory record exists - create one with the new quantity
            const { error: insertError } = await supabase.from('inventory').insert({
              material_id: materialId,
              store_location_id: locationId,
              quantity: newQuantity,
              serial_numbers: serialNumbersArray
            });
            if (insertError) console.error('Inventory insert error:', insertError);
          }
        } else {
          // Location changed - remove from old, add to new
          if (oldLocationId) {
            const { data: oldInv } = await supabase
              .from('inventory')
              .select('*')
              .eq('material_id', editingTransaction.material_id)
              .eq('store_location_id', oldLocationId)
              .maybeSingle();

            if (oldInv) {
              await supabase
                .from('inventory')
                .update({ quantity: Math.max(0, (oldInv.quantity || 0) - oldQuantity) })
                .eq('id', oldInv.id);
            }
          }

          if (locationId) {
            const { data: newInv } = await supabase
              .from('inventory')
              .select('*')
              .eq('material_id', materialId)
              .eq('store_location_id', locationId)
              .maybeSingle();

            if (newInv) {
              await supabase
                .from('inventory')
                .update({ quantity: (newInv.quantity || 0) + newQuantity })
                .eq('id', newInv.id);
            } else {
              await supabase.from('inventory').insert({
                material_id: materialId,
                store_location_id: locationId,
                quantity: newQuantity,
                serial_numbers: serialNumbersArray
              });
            }
          }
        }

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

        // If a request is selected from dropdown, complete the workflow
        if (selectedRequestId) {
          const selectedReq = eligibleRequests.find(r => r.id === selectedRequestId);

          if (selectedReq) {
            await supabase
              .from('material_requests')
              .update({
                status: 'inventory_updated',
                inward_transaction_id: newTx.id,
                inward_completed_at: new Date().toISOString(),
                inward_quantity: parseInt(quantity),
                inward_remarks: remarks || null
              })
              .eq('id', selectedRequestId);

            await supabase.from('request_status_history').insert({
              request_id: selectedRequestId,
              from_status: selectedReq.status as any,
              to_status: 'inventory_updated' as any,
              changed_by: userId,
              changed_by_name: currentEmployee?.name || 'System',
              remarks: `Inward completed. Qty: ${quantity}. ${remarks || ''}`
            });

            // Notify the creator that the request is complete
            if (selectedReq.requested_by_employee_id) {
              await notifyCreator(selectedReq.requested_by_employee_id, {
                title: 'Request Completed',
                message: `Your request ${selectedReq.request_number} for ${selectedReq.material_name} has been completed. Material has been added to inventory.`,
                requestId: selectedRequestId,
                type: 'success',
              });
            }

            toast.success('Material request workflow completed!');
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

  // formatRequestOption moved to RequestSearchableSelect component

  const columns = [
    {
      key: 'transaction_date',
      header: 'Date',
      render: (item: any) => new Date(item.transaction_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })
    },
    {
      key: 'material',
      header: 'Material',
      render: (item: any) => (
        <div className="flex items-center gap-2">
          <CategoryIcon categoryName={item.materials?.categories?.name || item.category_name} />
          <span className="font-medium">{item.materials?.name || '-'}</span>
        </div>
      )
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
      key: 'remarks',
      header: 'Remarks',
      render: (item: any) => item.remarks
        ? <span className="text-xs text-muted-foreground max-w-[150px] truncate block" title={item.remarks}>{item.remarks}</span>
        : <span className="text-muted-foreground">-</span>
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: any) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); openEditDialog(item); }}>
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={(e) => { e.stopPropagation(); setMarkWrongTransaction(item); setCancelReason(''); setMarkWrongOpen(true); }}
            title="Mark as wrong entry"
          >
            <Ban className="h-4 w-4" />
          </Button>
        </div>
      )
    }
  ];

  return (
    <>
      <PageHeader
        title="Inward Entry"
        description="Record incoming materials and stock"
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => {
                import('xlsx').then(XLSX => {
                  const exportData = (filteredTransactions || transactions).map((t: any) => ({
                    'Date': t.transaction_date || '',
                    'Material': t.material_name || '',
                    'Quantity': t.quantity || 0,
                    'Unit': t.unit || '',
                    'Rate (₹)': t.rate || 0,
                    'Total (₹)': (t.quantity || 0) * (t.rate || 0),
                    'Vendor': t.vendor_name || '',
                    'Invoice No': t.invoice_number || '',
                    'PO No': t.po_number || '',
                    'Condition': t.condition || '',
                    'Location': t.location_name || '',
                    'Received By': t.received_by || '',
                    'Remarks': t.remarks || '',
                    'Status': t.is_cancelled ? 'Cancelled' : 'Active',
                  }));
                  const ws = XLSX.utils.json_to_sheet(exportData);
                  const wb = XLSX.utils.book_new();
                  XLSX.utils.book_append_sheet(wb, ws, 'Inward');
                  XLSX.writeFile(wb, `Inward_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
                  toast.success('Inward data exported to Excel');
                });
              }}
            >
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
            <Button onClick={openAddDialog}>
              <Plus className="h-4 w-4 mr-2" />
              New Inward
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
        <Select value={vendorFilter} onValueChange={setVendorFilter}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All Vendors" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Vendors</SelectItem>
            {vendors.map((v) => (
              <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={conditionFilter} onValueChange={setConditionFilter}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All Conditions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Conditions</SelectItem>
            <SelectItem value="new">New</SelectItem>
            <SelectItem value="good">Good</SelectItem>
            <SelectItem value="used">Used</SelectItem>
            <SelectItem value="damaged">Damaged</SelectItem>
          </SelectContent>
        </Select>
        <Select value={locationFilter} onValueChange={setLocationFilter}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All Locations" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Locations</SelectItem>
            {locations.map((l) => (
              <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-background/80 backdrop-blur-md border rounded-[32px] overflow-hidden shadow-xl p-2 sm:p-4">
        <DataTable
          data={transactions.filter(tx => {
            if (vendorFilter !== 'all' && tx.vendor_id !== vendorFilter) return false;
            if (conditionFilter !== 'all' && tx.condition !== conditionFilter) return false;
            if (locationFilter !== 'all' && tx.to_location_id !== locationFilter) return false;
            return true;
          })}
          columns={columns}
          searchPlaceholder="Search by material, date, receiver, invoice, serial, vendor, condition..."
          searchKeys={['material_name', 'transaction_date', 'received_by', 'invoice_number', 'po_number', 'remarks', 'vendor_name', 'location_name', 'condition', 'serial_numbers']}
          isLoading={loading}
          emptyMessage="No inward entries found"
          className="border-none"
          onRowClick={(item) => { setViewTransaction(item); setViewDialogOpen(true); }}
        />
      </div>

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
            {/* Link to Material Request - DROPDOWN ONLY (NO manual typing) */}
            {!editingTransaction && eligibleRequests.length > 0 && (
              <div className="space-y-2 p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-900">
                <Label className="flex items-center gap-2 text-green-700 dark:text-green-400">
                  <Package className="h-4 w-4" />
                  Link to Material Request (Payment Completed)
                </Label>
                <RequestSearchableSelect
                  requests={eligibleRequests}
                  value={selectedRequestId}
                  onValueChange={setSelectedRequestId}
                  placeholder="Search & select a payment-completed request..."
                />
                <p className="text-xs text-green-600 dark:text-green-500">
                  ✓ Type anything to search. Selecting a request will auto-complete the workflow.
                </p>
              </div>
            )}

            {!editingTransaction && eligibleRequests.length === 0 && (
              <div className="p-3 bg-muted/50 rounded-lg border border-dashed text-center">
                <p className="text-sm text-muted-foreground">
                  No payment-completed requests available for inward.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="material">Material *</Label>
                <SearchableMaterialSelect
                  materials={materials.map(m => ({
                    id: m.id,
                    name: m.name,
                    unit: m.unit || 'pcs',
                    category_name: (m as any).categories?.name
                  }))}
                  value={materialId}
                  onChange={setMaterialId}
                  placeholder="Search & select material"
                />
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
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                value={transactionDate}
                min={today}
                onChange={(e) => setTransactionDate(e.target.value)}
                onKeyDown={(e) => e.preventDefault()}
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

      {/* View Detail Dialog */}
      <TransactionDetailDialog
        open={viewDialogOpen}
        onClose={() => setViewDialogOpen(false)}
        transaction={viewTransaction}
        type="inward"
      />

      {/* Mark Entry Wrong Dialog */}
      <Dialog open={markWrongOpen} onOpenChange={setMarkWrongOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Ban className="h-5 w-5" />
              Mark Entry as Wrong
            </DialogTitle>
            <DialogDescription>
              This will cancel the entry and reverse the inventory changes. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {markWrongTransaction && (
              <div className="p-3 bg-muted/50 rounded-lg text-sm space-y-1">
                <p><span className="font-semibold">Material:</span> {markWrongTransaction.materials?.name}</p>
                <p><span className="font-semibold">Quantity:</span> {markWrongTransaction.quantity}</p>
                <p><span className="font-semibold">Date:</span> {new Date(markWrongTransaction.transaction_date).toLocaleDateString('en-IN')}</p>
              </div>
            )}
            <div className="space-y-2">
              <Label>Reason for marking wrong *</Label>
              <Textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Wrong material selected, incorrect quantity, duplicate entry..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMarkWrongOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!cancelReason.trim() || saving}
              onClick={async () => {
                if (!markWrongTransaction || !cancelReason.trim()) return;
                setSaving(true);
                try {
                  // Mark transaction as cancelled
                  await supabase
                    .from('material_transactions')
                    .update({ is_cancelled: true, cancel_reason: cancelReason.trim() })
                    .eq('id', markWrongTransaction.id);

                  // Reverse inventory - deduct quantity that was incorrectly added
                  if (markWrongTransaction.to_location_id && markWrongTransaction.material_id) {
                    const { data: inv } = await supabase
                      .from('inventory')
                      .select('*')
                      .eq('material_id', markWrongTransaction.material_id)
                      .eq('store_location_id', markWrongTransaction.to_location_id)
                      .maybeSingle();

                    if (inv) {
                      await supabase
                        .from('inventory')
                        .update({ quantity: Math.max(0, (inv.quantity || 0) - markWrongTransaction.quantity) })
                        .eq('id', inv.id);
                    }
                  }

                  // Log in history
                  await supabase.from('material_history').insert({
                    transaction_id: markWrongTransaction.id,
                    action_type: 'edit',
                    material_id: markWrongTransaction.material_id,
                    material_name: markWrongTransaction.materials?.name,
                    quantity: markWrongTransaction.quantity,
                    performed_by: 'System',
                    edit_reason: `Entry marked as wrong: ${cancelReason.trim()}`,
                    remarks: cancelReason.trim(),
                    created_by: userId || null
                  });

                  toast.success('Entry marked as wrong and inventory reversed');
                  setMarkWrongOpen(false);
                  setMarkWrongTransaction(null);
                  fetchData();
                } catch (error: any) {
                  toast.error(error.message || 'Failed to mark entry');
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Mark as Wrong
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Inward;
