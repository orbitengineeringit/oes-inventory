import { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Plus, Edit, Loader2, AlertTriangle, Printer, FileText, Ban, Download } from 'lucide-react';
import { CategoryIcon } from '@/components/ui/category-icon';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DeliveryChallan } from '@/components/outward/DeliveryChallan';
import { IssueSlip } from '@/components/outward/IssueSlip';
import { SearchableMaterialSelect } from '@/components/ui/searchable-material-select';
import { TransactionDetailDialog } from '@/components/inventory/TransactionDetailDialog';
import { AdvancedFilters } from '@/components/ui/advanced-filters';
import { resolveHsnCode } from '@/lib/hsnResolver';

const Outward = () => {
  const { currentEmployee } = useEmployeeSession();
  const { user } = useAuth();
  const userId = user?.id;

  const [transactions, setTransactions] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [purposes, setPurposes] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Advanced filter state
  const [typeFilter, setTypeFilter] = useState('all');
  const [purposeFilter, setPurposeFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewTransaction, setViewTransaction] = useState<any | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<any | null>(null);
  const [markWrongOpen, setMarkWrongOpen] = useState(false);
  const [markWrongTransaction, setMarkWrongTransaction] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Challan & Issue Slip state
  const [challanOpen, setChallanOpen] = useState(false);
  const [challanData, setChallanData] = useState<any>(null);
  const [issueSlipOpen, setIssueSlipOpen] = useState(false);
  const [issueSlipData, setIssueSlipData] = useState<any>(null);

  // Form state
  const [issueType, setIssueType] = useState<'employee' | 'site'>('employee');
  const [materialId, setMaterialId] = useState('');
  const [quantity, setQuantity] = useState('1');
  // Get today's date for validation
  const today = new Date().toISOString().split('T')[0];
  const [transactionDate, setTransactionDate] = useState(today);
  const [issuedBy, setIssuedBy] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [siteEmployeeId, setSiteEmployeeId] = useState('');
  const [purposeId, setPurposeId] = useState('');
  const [fromLocationId, setFromLocationId] = useState('');
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [poNumber, setPoNumber] = useState('');

  // Available serial numbers from inventory for selection
  const [availableSerialNumbers, setAvailableSerialNumbers] = useState<string[]>([]);
  const [selectedSerialNumbers, setSelectedSerialNumbers] = useState<string[]>([]);

  // Stock validation
  const [availableStock, setAvailableStock] = useState<number>(0);
  const [stockWarning, setStockWarning] = useState('');

  // Check if selected purpose is "installation"
  const [isInstallation, setIsInstallation] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  // Fetch available serial numbers when material or location changes
  useEffect(() => {
    if (materialId && fromLocationId) {
      const inv = inventory.find(i => i.material_id === materialId && i.store_location_id === fromLocationId);
      const serials = inv?.serial_numbers || [];
      setAvailableSerialNumbers(serials);
      setSelectedSerialNumbers([]);
    } else if (materialId) {
      // Get all serial numbers for this material across all locations
      const allSerials = inventory
        .filter(i => i.material_id === materialId)
        .flatMap(i => i.serial_numbers || []);
      setAvailableSerialNumbers(allSerials);
      setSelectedSerialNumbers([]);
    } else {
      setAvailableSerialNumbers([]);
      setSelectedSerialNumbers([]);
    }
  }, [materialId, fromLocationId, inventory]);

  // Check if purpose is installation
  useEffect(() => {
    if (purposeId) {
      const purpose = purposes.find(p => p.id === purposeId);
      const purposeName = purpose?.name?.toLowerCase() || '';
      setIsInstallation(purposeName.includes('installation'));
      // Clear expected return date if installation
      if (purposeName.includes('installation')) {
        setExpectedReturnDate('');
      }
    } else {
      setIsInstallation(false);
    }
  }, [purposeId, purposes]);

  useEffect(() => {
    // Check available stock when material or location changes
    // Skip stock warning when editing (stock was already deducted)
    if (editingTransaction) {
      if (materialId && fromLocationId) {
        const inv = inventory.find(i => i.material_id === materialId && i.store_location_id === fromLocationId);
        setAvailableStock((inv?.quantity || 0) + (editingTransaction.quantity || 0));
      } else if (materialId) {
        const totalStock = inventory
          .filter(i => i.material_id === materialId)
          .reduce((sum, i) => sum + (i.quantity || 0), 0);
        setAvailableStock(totalStock + (editingTransaction.quantity || 0));
      }
      setStockWarning('');
      return;
    }

    if (materialId && fromLocationId) {
      const inv = inventory.find(i => i.material_id === materialId && i.store_location_id === fromLocationId);
      const stock = inv?.quantity || 0;
      setAvailableStock(stock);

      if (parseInt(quantity) > stock) {
        setStockWarning(`Only ${stock} units available in stock!`);
      } else {
        setStockWarning('');
      }
    } else if (materialId) {
      const totalStock = inventory
        .filter(i => i.material_id === materialId)
        .reduce((sum, i) => sum + (i.quantity || 0), 0);
      setAvailableStock(totalStock);

      if (parseInt(quantity) > totalStock) {
        setStockWarning(`Only ${totalStock} units available in total stock!`);
      } else {
        setStockWarning('');
      }
    }
  }, [materialId, fromLocationId, quantity, inventory, editingTransaction]);

  const fetchData = async () => {
    try {
      const [txRes, matRes, empRes, siteRes, purRes, locRes, invRes] = await Promise.all([
        supabase
          .from('material_transactions')
          .select('*, materials(name, unit, material_type, hsn_code, categories(name, default_hsn_code)), employees(name), sites(name, location, contact_phone), purposes(name), store_locations:from_location_id(name)')
          .in('transaction_type', ['issue_employee', 'issue_site', 'outward'])
          .eq('is_cancelled', false)
          .order('created_at', { ascending: false }),
        supabase.from('materials').select('*').eq('is_active', true).order('name'),
        supabase.from('employees').select('id, name, designation_id, status, is_active').eq('is_active', true).neq('status', 'left').order('name'),
        supabase.from('sites').select('*').eq('is_active', true).eq('status', 'active').order('name'),
        supabase.from('purposes').select('*').eq('is_active', true).order('name'),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name'),
        supabase.from('inventory').select('*')
      ]);

      // Enrich transactions with searchable computed fields
      const enrichedTransactions = (txRes.data || []).map((tx: any) => ({
        ...tx,
        material_name: tx.materials?.name || '',
        employee_name: tx.employees?.name || '',
        site_name: tx.sites?.name || '',
        purpose_name: tx.purposes?.name || '',
        location_name: tx.store_locations?.name || ''
      }));

      setTransactions(enrichedTransactions);
      setMaterials(matRes.data || []);
      setEmployees(empRes.data || []);
      setSites(siteRes.data || []);
      setPurposes(purRes.data || []);
      setLocations(locRes.data || []);
      setInventory(invRes.data || []);
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const openAddDialog = () => {
    setEditingTransaction(null);
    setIssueType('employee');
    setMaterialId('');
    setQuantity('1');
    setTransactionDate(today);
    setIssuedBy('');
    setEmployeeId('');
    setSiteId('');
    setSiteEmployeeId('');
    setPurposeId('');
    setFromLocationId('');
    setExpectedReturnDate('');
    setRemarks('');
    setPoNumber('');
    setSelectedSerialNumbers([]);
    setAvailableStock(0);
    setStockWarning('');
    setIsInstallation(false);
    setDialogOpen(true);
  };

  const openEditDialog = (tx: any) => {
    setEditingTransaction(tx);
    setIssueType(tx.transaction_type === 'issue_site' ? 'site' : 'employee');
    setMaterialId(tx.material_id || '');
    setQuantity(String(tx.quantity || 1));
    setTransactionDate(tx.transaction_date || new Date().toISOString().split('T')[0]);
    setIssuedBy(tx.issued_by || '');
    setEmployeeId(tx.issue_to_employee_id || '');
    setSiteId(tx.issue_to_site_id || '');
    setSiteEmployeeId('');
    setPurposeId(tx.purpose_id || '');
    setFromLocationId(tx.from_location_id || '');
    setExpectedReturnDate(tx.expected_return_date || '');
    setRemarks(tx.remarks || '');
    setPoNumber(tx.po_number || '');
    setSelectedSerialNumbers(tx.serial_numbers || []);
    setDialogOpen(true);
  };

  const toggleSerialNumber = (serial: string) => {
    setSelectedSerialNumbers(prev => {
      if (prev.includes(serial)) {
        return prev.filter(s => s !== serial);
      }
      // Don't allow selecting more than quantity
      const qty = parseInt(quantity) || 1;
      if (prev.length >= qty) {
        toast.warning(`You can only select ${qty} serial number(s)`);
        return prev;
      }
      return [...prev, serial];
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
    if (issueType === 'employee' && !employeeId) {
      toast.error('Employee is required');
      return;
    }
    if (issueType === 'site' && !siteId) {
      toast.error('Site is required');
      return;
    }

    // Stock validation for new entries
    if (!editingTransaction) {
      let stockToCheck = availableStock;
      if (fromLocationId) {
        const inv = inventory.find(i => i.material_id === materialId && i.store_location_id === fromLocationId);
        stockToCheck = inv?.quantity || 0;
      }

      if (parseInt(quantity) > stockToCheck) {
        toast.error(`Insufficient stock! Only ${stockToCheck} units available.`);
        return;
      }
    }

    setSaving(true);
    try {
      const material = materials.find(m => m.id === materialId);
      const employee = employees.find(e => e.id === employeeId);
      const siteEmployee = employees.find(e => e.id === siteEmployeeId);
      const site = sites.find(s => s.id === siteId);
      const purpose = purposes.find(p => p.id === purposeId);
      const location = locations.find(l => l.id === fromLocationId);

      const txData = {
        transaction_type: issueType === 'site' ? 'issue_site' as const : 'issue_employee' as const,
        material_id: materialId,
        quantity: parseInt(quantity),
        transaction_date: transactionDate,
        issued_by: issuedBy.trim() || null,
        issue_to_employee_id: issueType === 'employee' ? employeeId : (issueType === 'site' ? siteEmployeeId || null : null),
        issue_to_site_id: issueType === 'site' ? siteId : null,
        purpose_id: purposeId || null,
        from_location_id: fromLocationId || null,
        expected_return_date: isInstallation ? null : (expectedReturnDate || null),
        remarks: remarks.trim() || null,
        po_number: poNumber.trim() || null,
        serial_numbers: selectedSerialNumbers,
        created_by: userId || null
      };

      if (editingTransaction) {
        const oldQuantity = editingTransaction.quantity || 0;
        const newQuantity = parseInt(quantity);
        const quantityDiff = newQuantity - oldQuantity;
        const oldLocationId = editingTransaction.from_location_id;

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
          performed_by: issuedBy || 'System',
          employee_id: issueType === 'employee' ? employeeId : siteEmployeeId || null,
          employee_name: employee?.name || siteEmployee?.name,
          site_id: issueType === 'site' ? siteId : null,
          site_name: site?.name,
          from_location: location?.name,
          edit_reason: 'Transaction updated',
          old_value: String(oldQuantity),
          new_value: String(newQuantity),
          field_changed: 'quantity',
          serial_numbers: selectedSerialNumbers,
          created_by: userId || null
        });

        // Update inventory: adjust quantity difference for outward (deduction)
        if (oldLocationId === fromLocationId && fromLocationId) {
          // Same location - adjust the difference (outward = deduct more if qty increased)
          const { data: existingInv } = await supabase
            .from('inventory')
            .select('*')
            .eq('material_id', materialId)
            .eq('store_location_id', fromLocationId)
            .maybeSingle();

          if (existingInv) {
            const { error: updateError } = await supabase
              .from('inventory')
              .update({ quantity: Math.max(0, (existingInv.quantity || 0) - quantityDiff) })
              .eq('id', existingInv.id);
            if (updateError) console.error('Inventory update error:', updateError);
          }
        } else {
          // Location changed - restore old location stock, deduct from new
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
                .update({ quantity: (oldInv.quantity || 0) + oldQuantity })
                .eq('id', oldInv.id);
            }
          }

          if (fromLocationId) {
            const { data: newInv } = await supabase
              .from('inventory')
              .select('*')
              .eq('material_id', materialId)
              .eq('store_location_id', fromLocationId)
              .maybeSingle();

            if (newInv) {
              await supabase
                .from('inventory')
                .update({ quantity: Math.max(0, (newInv.quantity || 0) - newQuantity) })
                .eq('id', newInv.id);
            }
          }
        }

        // Update corresponding material_assignment
        const assignmentUpdate: any = {
          material_id: materialId,
          quantity: parseInt(quantity),
          assigned_to_employee_id: issueType === 'employee' ? employeeId : siteEmployeeId || null,
          assigned_to_site_id: issueType === 'site' ? siteId : null,
          expected_return_date: isInstallation ? null : (expectedReturnDate || null),
        };

        await supabase
          .from('material_assignments')
          .update(assignmentUpdate)
          .eq('transaction_id', editingTransaction.id)
          .eq('is_active', true);

        toast.success('Outward entry updated successfully');
      } else {
        const { data: newTx, error } = await supabase
          .from('material_transactions')
          .insert(txData)
          .select()
          .single();

        if (error) throw error;

        await supabase.from('material_history').insert({
          transaction_id: newTx.id,
          action_type: issueType === 'site' ? 'issue_site' : 'issue_employee',
          material_id: materialId,
          material_name: material?.name,
          quantity: parseInt(quantity),
          performed_by: issuedBy || 'System',
          employee_id: issueType === 'employee' ? employeeId : siteEmployeeId || null,
          employee_name: employee?.name || siteEmployee?.name,
          site_id: issueType === 'site' ? siteId : null,
          site_name: site?.name,
          from_location: location?.name,
          po_number: poNumber.trim() || null,
          remarks: remarks.trim() || null,
          serial_numbers: selectedSerialNumbers,
          created_by: userId || null
        });

        // Update inventory - decrease stock and remove serial numbers
        if (fromLocationId) {
          const { data: existingInv } = await supabase
            .from('inventory')
            .select('*')
            .eq('material_id', materialId)
            .eq('store_location_id', fromLocationId)
            .single();

          if (existingInv) {
            // Remove selected serial numbers from inventory
            const remainingSerials = (existingInv.serial_numbers || []).filter(
              (s: string) => !selectedSerialNumbers.includes(s)
            );
            await supabase
              .from('inventory')
              .update({
                quantity: Math.max(0, (existingInv.quantity || 0) - parseInt(quantity)),
                serial_numbers: remainingSerials
              })
              .eq('id', existingInv.id);
          }
        }

        // Create assignment
        await supabase.from('material_assignments').insert({
          material_id: materialId,
          transaction_id: newTx.id,
          quantity: parseInt(quantity),
          assigned_to_employee_id: issueType === 'employee' ? employeeId : siteEmployeeId || null,
          assigned_to_site_id: issueType === 'site' ? siteId : null,
          expected_return_date: isInstallation ? null : (expectedReturnDate || null)
        });

        toast.success('Outward entry created successfully');
      }

      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save entry');
    } finally {
      setSaving(false);
    }
  };

  const getTypeBadge = (type: string) => {
    if (type === 'issue_employee') return { label: 'To Employee', className: 'bg-blue-500/10 text-blue-600' };
    if (type === 'issue_site') return { label: 'To Site', className: 'bg-purple-500/10 text-purple-600' };
    return { label: 'Outward', className: 'bg-orange-500/10 text-orange-600' };
  };

  const openChallan = (item: any) => {
    setChallanData({
      challan_number: item.challan_number || `DC-${item.id.substring(0, 8).toUpperCase()}`,
      transaction_date: item.transaction_date,
      material_name: item.materials?.name || 'Unknown Material',
      quantity: item.quantity,
      unit: item.materials?.unit || 'pcs',
      serial_numbers: item.serial_numbers || [],
      issued_to_name: item.employees?.name || item.sites?.name || 'Unknown',
      issued_to_type: item.transaction_type === 'issue_site' ? 'site' : 'employee',
      issued_by: item.issued_by || '-',
      from_location: item.store_locations?.name,
      purpose: item.purposes?.name,
      po_number: item.po_number,
      remarks: item.remarks,
      condition: item.condition,
      rate: item.rate,
      expected_return_date: item.expected_return_date,
      material_type: item.materials?.material_type,
      category_name: item.materials?.categories?.name,
      hsn_code: resolveHsnCode({
        materialHsnCode: item.materials?.hsn_code,
        categoryDefaultHsn: item.materials?.categories?.default_hsn_code,
        materialName: item.materials?.name,
        categoryName: item.materials?.categories?.name,
      }),
      site_location: item.sites?.location,
      site_contact: item.sites?.contact_phone,
    });
    setChallanOpen(true);
  };

  const columns = [
    {
      key: 'challan_number',
      header: 'Challan No.',
      render: (item: any) => (
        <span className="font-mono text-xs font-medium text-primary">
          {item.challan_number || '-'}
        </span>
      )
    },
    {
      key: 'transaction_date',
      header: 'Date',
      render: (item: any) => new Date(item.transaction_date).toLocaleDateString()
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
    {
      key: 'type',
      header: 'Type',
      render: (item: any) => {
        const badge = getTypeBadge(item.transaction_type);
        return <Badge variant="outline" className={badge.className}>{badge.label}</Badge>;
      }
    },
    {
      key: 'issued_to',
      header: 'Issued To',
      render: (item: any) => item.employees?.name || item.sites?.name || '-'
    },
    { key: 'issued_by', header: 'Issued By', render: (item: any) => item.issued_by || '-' },
    {
      key: 'purpose',
      header: 'Purpose',
      render: (item: any) => item.purposes?.name || '-'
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
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          {/* Delivery Challan - only for site/outward dispatches */}
          {item.transaction_type !== 'issue_employee' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openChallan(item)}
              title="Print Delivery Challan"
            >
              <Printer className="h-4 w-4" />
            </Button>
          )}
          {/* Issue Slip - only for internal employee issues */}
          {item.transaction_type === 'issue_employee' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setIssueSlipData({
                  challan_number: item.challan_number || `IS-${item.id.substring(0, 8).toUpperCase()}`,
                  transaction_date: item.transaction_date,
                  material_name: item.materials?.name || 'Unknown Material',
                  quantity: item.quantity,
                  unit: item.materials?.unit || 'pcs',
                  serial_numbers: item.serial_numbers || [],
                  issued_to_name: item.employees?.name || 'Unknown',
                  issued_to_type: 'employee',
                  issued_by: item.issued_by || '-',
                  from_location: item.store_locations?.name,
                  purpose: item.purposes?.name,
                  po_number: item.po_number,
                  remarks: item.remarks,
                  condition: item.condition,
                  expected_return_date: item.expected_return_date,
                  material_type: item.materials?.material_type,
                  category_name: item.materials?.categories?.name,
                  hsn_code: resolveHsnCode({
                    materialHsnCode: item.materials?.hsn_code,
                    categoryDefaultHsn: item.materials?.categories?.default_hsn_code,
                    materialName: item.materials?.name,
                    categoryName: item.materials?.categories?.name,
                  }),
                });
                setIssueSlipOpen(true);
              }}
              title="Print Issue Slip"
            >
              <FileText className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => openEditDialog(item)}>
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => { setMarkWrongTransaction(item); setCancelReason(''); setMarkWrongOpen(true); }}
            title="Mark as wrong entry"
          >
            <Ban className="h-4 w-4" />
          </Button>
        </div>
      )
    }
  ];

  // Advanced filter configuration
  const filterConfig = useMemo(() => [
    {
      key: 'type',
      label: 'All Types',
      value: typeFilter,
      onChange: setTypeFilter,
      options: [
        { value: 'all', label: 'All Types' },
        { value: 'issue_employee', label: 'To Employee' },
        { value: 'issue_site', label: 'To Site' },
      ]
    },
    {
      key: 'purpose',
      label: 'All Purposes',
      value: purposeFilter,
      onChange: setPurposeFilter,
      options: [
        { value: 'all', label: 'All Purposes' },
        ...purposes.map(p => ({ value: p.id, label: p.name }))
      ]
    },
    {
      key: 'location',
      label: 'All Locations',
      value: locationFilter,
      onChange: setLocationFilter,
      options: [
        { value: 'all', label: 'All Locations' },
        ...locations.map(l => ({ value: l.id, label: l.name }))
      ]
    }
  ], [purposes, locations, typeFilter, purposeFilter, locationFilter]);

  // Filter transactions based on advanced filters
  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx => {
      const matchesType = typeFilter === 'all' || tx.transaction_type === typeFilter;
      const matchesPurpose = purposeFilter === 'all' || tx.purpose_id === purposeFilter;
      const matchesLocation = locationFilter === 'all' || tx.from_location_id === locationFilter;
      return matchesType && matchesPurpose && matchesLocation;
    });
  }, [transactions, typeFilter, purposeFilter, locationFilter]);

  return (
    <>
      <PageHeader
        title="Outward Entry"
        description="Issue materials to employees or sites"
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => {
                import('xlsx').then(XLSX => {
                  const exportData = filteredTransactions.map((t: any) => ({
                    'Date': t.transaction_date || '',
                    'Challan No': t.challan_number || '',
                    'Material': t.material_name || '',
                    'Quantity': t.quantity || 0,
                    'Type': t.transaction_type === 'issue_employee' ? 'Employee' : t.transaction_type === 'issue_site' ? 'Site' : t.transaction_type,
                    'Issued To': t.employee_name || t.site_name || '',
                    'Purpose': t.purpose_name || '',
                    'Location': t.location_name || '',
                    'Issued By': t.issued_by || '',
                    'PO No': t.po_number || '',
                    'Remarks': t.remarks || '',
                    'Status': t.is_cancelled ? 'Cancelled' : 'Active',
                  }));
                  const ws = XLSX.utils.json_to_sheet(exportData);
                  const wb = XLSX.utils.book_new();
                  XLSX.utils.book_append_sheet(wb, ws, 'Outward');
                  XLSX.writeFile(wb, `Outward_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
                  toast.success('Outward data exported to Excel');
                });
              }}
            >
              <Download className="h-4 w-4" />
              Export Excel
            </Button>
            <Button onClick={openAddDialog}>
              <Plus className="h-4 w-4 mr-2" />
              New Outward
            </Button>
          </div>
        }
      />

      <AdvancedFilters filters={filterConfig} />

      <div className="bg-background/80 backdrop-blur-md border rounded-[32px] overflow-hidden shadow-xl p-2 sm:p-4">
        <DataTable
          data={filteredTransactions}
          columns={columns}
          searchPlaceholder="Search by material, employee, site, issued by, purpose, challan, date..."
          searchKeys={['material_name', 'employee_name', 'site_name', 'issued_by', 'po_number', 'transaction_date', 'purpose_name', 'remarks', 'challan_number', 'location_name']}
          isLoading={loading}
          emptyMessage="No outward entries found"
          className="border-none"
          onRowClick={(item) => { setViewTransaction(item); setViewDialogOpen(true); }}
        />
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTransaction ? 'Edit Outward Entry' : 'New Outward Entry'}
            </DialogTitle>
            <DialogDescription>
              {editingTransaction ? 'Update the outward entry details.' : 'Issue materials to an employee or site.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <Tabs value={issueType} onValueChange={(v) => setIssueType(v as 'employee' | 'site')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="employee">Issue to Employee</TabsTrigger>
                <TabsTrigger value="site">Issue to Site</TabsTrigger>
              </TabsList>
            </Tabs>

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
                <Label htmlFor="quantity">Quantity * {availableStock > 0 && <span className="text-xs text-muted-foreground">(Available: {availableStock})</span>}</Label>
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  max={availableStock || undefined}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
            </div>

            {stockWarning && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{stockWarning}</AlertDescription>
              </Alert>
            )}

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

            {/* Serial Number Selection from Inventory */}
            {availableSerialNumbers.length > 0 && (
              <div className="space-y-2">
                <Label>Select Serial Numbers ({selectedSerialNumbers.length}/{quantity} selected)</Label>
                <div className="grid grid-cols-2 gap-2 max-h-[200px] overflow-y-auto p-2 border rounded-lg bg-muted/30">
                  {availableSerialNumbers.map((serial, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Checkbox
                        id={`serial-${index}`}
                        checked={selectedSerialNumbers.includes(serial)}
                        onCheckedChange={() => toggleSerialNumber(serial)}
                      />
                      <label
                        htmlFor={`serial-${index}`}
                        className="text-sm font-mono cursor-pointer"
                      >
                        {serial}
                      </label>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Select {quantity} serial number(s) from inventory
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="issuedBy">Issued By</Label>
              <Input
                id="issuedBy"
                value={issuedBy}
                onChange={(e) => setIssuedBy(e.target.value)}
                placeholder="Name of issuer"
              />
            </div>

            {issueType === 'employee' ? (
              <div className="space-y-2">
                <Label htmlFor="employee">Issue To Employee *</Label>
                <Select value={employeeId} onValueChange={setEmployeeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((e) => (
                      <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="site">Issue To Site *</Label>
                  <Select value={siteId} onValueChange={setSiteId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select site" />
                    </SelectTrigger>
                    <SelectContent>
                      {sites.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="siteEmployee">Taken By Employee</Label>
                  <Select value={siteEmployeeId} onValueChange={setSiteEmployeeId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select employee who took it" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fromLocation">From Location</Label>
                <Select value={fromLocationId} onValueChange={setFromLocationId}>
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

              <div className="space-y-2">
                <Label htmlFor="purpose">Purpose</Label>
                <Select value={purposeId} onValueChange={setPurposeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select purpose" />
                  </SelectTrigger>
                  <SelectContent>
                    {purposes.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="poNumber">PO Number</Label>
                <Input
                  id="poNumber"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder="PO number"
                />
              </div>

              {/* Hide expected return date if purpose is installation */}
              {!isInstallation && (
                <div className="space-y-2">
                  <Label htmlFor="expectedReturn">Expected Return Date</Label>
                  <Input
                    id="expectedReturn"
                    type="date"
                    value={expectedReturnDate}
                    min={today}
                    onChange={(e) => setExpectedReturnDate(e.target.value)}
                    onKeyDown={(e) => e.preventDefault()}
                  />
                </div>
              )}
            </div>

            {isInstallation && (
              <p className="text-xs text-muted-foreground italic">
                * Expected return date not applicable for installation purposes
              </p>
            )}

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
            <Button onClick={handleSave} disabled={saving || !!stockWarning}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingTransaction ? 'Update' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delivery Challan Modal */}
      <DeliveryChallan
        open={challanOpen}
        onClose={() => setChallanOpen(false)}
        data={challanData}
      />

      {/* Issue Slip Modal */}
      <IssueSlip
        open={issueSlipOpen}
        onClose={() => setIssueSlipOpen(false)}
        data={issueSlipData}
      />

      {/* View Detail Dialog */}
      <TransactionDetailDialog
        open={viewDialogOpen}
        onClose={() => setViewDialogOpen(false)}
        transaction={viewTransaction}
        type="outward"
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
              This will cancel the entry and restore the inventory. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {markWrongTransaction && (
              <div className="p-3 bg-muted/50 rounded-lg text-sm space-y-1">
                <p><span className="font-semibold">Material:</span> {markWrongTransaction.materials?.name}</p>
                <p><span className="font-semibold">Quantity:</span> {markWrongTransaction.quantity}</p>
                <p><span className="font-semibold">Issued To:</span> {markWrongTransaction.employees?.name || markWrongTransaction.sites?.name || '-'}</p>
              </div>
            )}
            <div className="space-y-2">
              <Label>Reason for marking wrong *</Label>
              <Textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Wrong material issued, incorrect quantity, wrong employee..."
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

                  // Restore inventory - add back the quantity that was deducted
                  if (markWrongTransaction.from_location_id && markWrongTransaction.material_id) {
                    const { data: inv } = await supabase
                      .from('inventory')
                      .select('*')
                      .eq('material_id', markWrongTransaction.material_id)
                      .eq('store_location_id', markWrongTransaction.from_location_id)
                      .maybeSingle();

                    if (inv) {
                      await supabase
                        .from('inventory')
                        .update({ quantity: (inv.quantity || 0) + markWrongTransaction.quantity })
                        .eq('id', inv.id);
                    }
                  }

                  // Deactivate the assignment
                  await supabase
                    .from('material_assignments')
                    .update({ is_active: false, status: 'cancelled' })
                    .eq('transaction_id', markWrongTransaction.id);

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

                  toast.success('Entry marked as wrong and inventory restored');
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

export default Outward;
