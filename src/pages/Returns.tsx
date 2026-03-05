import { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { RotateCcw, Loader2, CheckCircle2 } from 'lucide-react';
import { CategoryIcon } from '@/components/ui/category-icon';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import type { Database } from '@/integrations/supabase/types';
import { AdvancedFilters } from '@/components/ui/advanced-filters';

type MaterialCondition = Database['public']['Enums']['material_condition'];

// All purposes now allow returns (including installation for unused items)

const Returns = () => {
  const { currentEmployee } = useEmployeeSession();
  const { user } = useAuth();
  const userId = user?.id;
  const [assignments, setAssignments] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [purposes, setPurposes] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<any | null>(null);
  const [markUsedOpen, setMarkUsedOpen] = useState(false);
  const [markUsedAssignment, setMarkUsedAssignment] = useState<any | null>(null);
  const [markingUsed, setMarkingUsed] = useState(false);
  // Advanced filter state
  const [assigneeTypeFilter, setAssigneeTypeFilter] = useState('all');
  const [materialFilter, setMaterialFilter] = useState('all');

  // Form state
  const [returnQuantity, setReturnQuantity] = useState('');
  const [returnedBy, setReturnedBy] = useState('');
  const [returnDate, setReturnDate] = useState(new Date().toISOString().split('T')[0]);
  const [returnCondition, setReturnCondition] = useState<MaterialCondition>('good');
  const [toLocationId, setToLocationId] = useState('');
  const [remarks, setRemarks] = useState('');

  // Get today's date for min date restriction
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [assignRes, locRes, purRes, matRes] = await Promise.all([
      supabase
          .from('material_assignments')
          .select('*, materials(name, material_type, categories(name)), employees(name), sites(name), material_transactions(purpose_id, challan_number, purposes(name))')
          .eq('is_active', true)
          .eq('status', 'assigned')
          .order('assigned_date', { ascending: false }),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name'),
        supabase.from('purposes').select('*').eq('is_active', true).order('name'),
        supabase.from('materials').select('id, name').eq('is_active', true).order('name')
      ]);
      
      // All assignments are now returnable (including installation - for unused items)
      const allAssignments = assignRes.data || [];
      
      // Enrich assignments with searchable computed fields and purpose info
      const enrichedAssignments = allAssignments.map((a: any) => {
        const purposeName = a.material_transactions?.purposes?.name || '';
        const materialType = a.materials?.material_type || 'material';
        return {
          ...a,
          material_name: a.materials?.name || '',
          employee_name: a.employees?.name || '',
          site_name: a.sites?.name || '',
          challan_number: a.material_transactions?.challan_number || '',
          purpose_name: purposeName,
          is_installation: purposeName.toLowerCase().includes('installation'),
          material_type: materialType,
          is_returnable: materialType === 'accessory' || materialType === 'tool',
        };
      });
      
      setAssignments(enrichedAssignments);
      setLocations(locRes.data || []);
      setPurposes(purRes.data || []);
      setMaterials(matRes.data || []);
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const openReturnDialog = (assignment: any) => {
    setSelectedAssignment(assignment);
    setReturnQuantity(String(assignment.quantity));
    setReturnedBy('');
    setReturnDate(new Date().toISOString().split('T')[0]);
    setReturnCondition('good');
    setToLocationId('');
    setRemarks('');
    setDialogOpen(true);
  };

  const handleReturn = async () => {
    if (!returnQuantity || parseInt(returnQuantity) <= 0) {
      toast.error('Valid quantity is required');
      return;
    }
    if (parseInt(returnQuantity) > selectedAssignment.quantity) {
      toast.error('Return quantity cannot exceed assigned quantity');
      return;
    }
    if (!toLocationId) {
      toast.error('Please select a return location');
      return;
    }

    setSaving(true);
    try {
      const location = locations.find(l => l.id === toLocationId);
      const material = selectedAssignment.materials;
      const employee = selectedAssignment.employees;
      const site = selectedAssignment.sites;

      // Create return transaction
      const { data: newTx, error: txError } = await supabase
        .from('material_transactions')
        .insert({
          transaction_type: 'return',
          material_id: selectedAssignment.material_id,
          quantity: parseInt(returnQuantity),
          transaction_date: returnDate,
          returned_by: returnedBy.trim() || null,
          return_condition: returnCondition,
          to_location_id: toLocationId || null,
          remarks: remarks.trim() || null,
          created_by: userId || null
        })
        .select()
        .single();

      if (txError) throw txError;

      // Log in history
      await supabase.from('material_history').insert({
        transaction_id: newTx.id,
        action_type: 'return',
        material_id: selectedAssignment.material_id,
        material_name: material?.name,
        quantity: parseInt(returnQuantity),
        performed_by: returnedBy || 'System',
        employee_id: employee?.id,
        employee_name: employee?.name,
        site_id: site?.id,
        site_name: site?.name,
        to_location: location?.name,
        condition: returnCondition,
        remarks: remarks.trim() || null,
        created_by: userId || null
      });

      // Update assignment
      const remainingQty = selectedAssignment.quantity - parseInt(returnQuantity);
      if (remainingQty <= 0) {
        await supabase
          .from('material_assignments')
          .update({
            status: 'returned',
            is_active: false,
            actual_return_date: returnDate,
            return_condition: returnCondition
          })
          .eq('id', selectedAssignment.id);
      } else {
        await supabase
          .from('material_assignments')
          .update({ quantity: remainingQty })
          .eq('id', selectedAssignment.id);
      }

      // Update inventory
      if (toLocationId) {
        const { data: existingInv } = await supabase
          .from('inventory')
          .select('*')
          .eq('material_id', selectedAssignment.material_id)
          .eq('store_location_id', toLocationId)
          .single();

        if (existingInv) {
          await supabase
            .from('inventory')
            .update({ quantity: existingInv.quantity + parseInt(returnQuantity) })
            .eq('id', existingInv.id);
        } else {
          await supabase.from('inventory').insert({
            material_id: selectedAssignment.material_id,
            store_location_id: toLocationId,
            quantity: parseInt(returnQuantity)
          });
        }
      }

      toast.success('Return recorded successfully');
      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to process return');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkAsUsed = async () => {
    if (!markUsedAssignment) return;
    setMarkingUsed(true);
    try {
      const material = markUsedAssignment.materials;
      const employee = markUsedAssignment.employees;
      const site = markUsedAssignment.sites;

      // Mark assignment as fully used (not returnable anymore)
      await supabase
        .from('material_assignments')
        .update({
          status: 'used',
          is_active: false,
          actual_return_date: new Date().toISOString().split('T')[0],
        })
        .eq('id', markUsedAssignment.id);

      // Log in history
      await supabase.from('material_history').insert({
        action_type: 'status_change',
        material_id: markUsedAssignment.material_id,
        material_name: material?.name,
        quantity: markUsedAssignment.quantity,
        performed_by: user?.email || 'System',
        employee_id: employee?.id,
        employee_name: employee?.name,
        site_id: site?.id,
        site_name: site?.name,
        field_changed: 'status',
        old_value: 'assigned',
        new_value: 'used (fully consumed)',
        remarks: `All ${markUsedAssignment.quantity} units marked as fully used/consumed. No return expected.`,
        created_by: userId || null,
      });

      toast.success('Item marked as fully used — removed from returns');
      setMarkUsedOpen(false);
      setMarkUsedAssignment(null);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to mark as used');
    } finally {
      setMarkingUsed(false);
    }
  };

  const columns = [
    {
      key: 'assigned_date',
      header: 'Assigned Date',
      render: (item: any) => new Date(item.assigned_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })
    },
    {
      key: 'material',
      header: 'Material',
      render: (item: any) => (
        <div className="flex items-center gap-2">
          <CategoryIcon categoryName={item.materials?.categories?.name || item.category_name} />
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-medium">{item.materials?.name || '-'}</span>
            {item.material_type === 'accessory' && (
              <Badge variant="outline" className="text-[9px] bg-cyan-500/10 text-cyan-600 border-cyan-300">Accessory</Badge>
            )}
            {item.material_type === 'tool' && (
              <Badge variant="outline" className="text-[9px] bg-amber-500/10 text-amber-600 border-amber-300">Tool</Badge>
            )}
            {item.is_installation && (
              <Badge variant="outline" className="ml-0.5 text-[10px] bg-amber-500/10 text-amber-600 border-amber-300">Installation</Badge>
            )}
          </div>
        </div>
      )
    },
    { key: 'quantity', header: 'Qty' },
    {
      key: 'assigned_to',
      header: 'Assigned To',
      render: (item: any) => {
        if (item.employees?.name) {
          return <Badge variant="outline" className="bg-blue-500/10 text-blue-600">👤 {item.employees.name}</Badge>;
        }
        if (item.sites?.name) {
          return <Badge variant="outline" className="bg-purple-500/10 text-purple-600">🏗️ {item.sites.name}</Badge>;
        }
        return '-';
      }
    },
    {
      key: 'expected_return',
      header: 'Expected Return',
      render: (item: any) => item.expected_return_date 
        ? new Date(item.expected_return_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) 
        : '-'
    },
    {
      key: 'challan_number',
      header: 'Issue Slip / Challan',
      render: (item: any) => item.challan_number 
        ? <Badge variant="outline" className="font-mono text-xs">{item.challan_number}</Badge>
        : <span className="text-xs text-muted-foreground">-</span>
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: any) => (
        <Badge variant="outline" className="bg-orange-500/10 text-orange-600">
          {item.status?.charAt(0).toUpperCase() + item.status?.slice(1) || 'Assigned'}
        </Badge>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: any) => (
        <div className="flex gap-1">
          <Button variant="outline" size="sm" onClick={() => openReturnDialog(item)}>
            <RotateCcw className="h-4 w-4 mr-1" />
            Return
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-emerald-600 border-emerald-300 hover:bg-emerald-50"
            onClick={() => {
              setMarkUsedAssignment(item);
              setMarkUsedOpen(true);
            }}
          >
            <CheckCircle2 className="h-4 w-4 mr-1" />
            Used
          </Button>
        </div>
      )
    }
  ];

  // Advanced filter configuration
  const filterConfig = useMemo(() => [
    {
      key: 'assigneeType',
      label: 'All Assignees',
      value: assigneeTypeFilter,
      onChange: setAssigneeTypeFilter,
      options: [
        { value: 'all', label: 'All Assignees' },
        { value: 'employee', label: 'Employees Only' },
        { value: 'site', label: 'Sites Only' },
      ]
    },
    {
      key: 'material',
      label: 'All Materials',
      value: materialFilter,
      onChange: setMaterialFilter,
      options: [
        { value: 'all', label: 'All Materials' },
        ...materials.map(m => ({ value: m.id, label: m.name }))
      ]
    }
  ], [materials, assigneeTypeFilter, materialFilter]);

  // Filter assignments based on advanced filters
  const filteredAssignments = useMemo(() => {
    return assignments.filter(a => {
      const matchesAssigneeType = assigneeTypeFilter === 'all' || 
        (assigneeTypeFilter === 'employee' && a.assigned_to_employee_id) ||
        (assigneeTypeFilter === 'site' && a.assigned_to_site_id);
      const matchesMaterial = materialFilter === 'all' || a.material_id === materialFilter;
      return matchesAssigneeType && matchesMaterial;
    });
  }, [assignments, assigneeTypeFilter, materialFilter]);

  return (
    <>
      <PageHeader
        title="Returns"
        description="Process material returns from employees and sites (Including unused installation items)"
      />

      <AdvancedFilters filters={filterConfig} />

      <DataTable
        data={filteredAssignments}
        columns={columns}
        searchPlaceholder="Search by material, employee, site, quantity, status..."
        searchKeys={['material_name', 'employee_name', 'site_name', 'quantity', 'status', 'challan_number']}
        isLoading={loading}
        emptyMessage="No pending returns"
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Process Return</DialogTitle>
          </DialogHeader>
          
          {selectedAssignment && (
            <div className="space-y-4 py-4">
              <div className="p-3 bg-muted rounded-lg space-y-1">
                <p className="font-medium">{selectedAssignment.materials?.name}</p>
                <p className="text-sm text-muted-foreground">
                  Assigned to: {selectedAssignment.employees?.name || selectedAssignment.sites?.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  Qty: {selectedAssignment.quantity}
                </p>
                {selectedAssignment.purpose_name && (
                  <p className="text-sm text-muted-foreground">
                    Purpose: <span className="font-medium text-foreground">{selectedAssignment.purpose_name}</span>
                  </p>
                )}
                {selectedAssignment.material_transactions?.challan_number && (
                  <p className="text-sm text-muted-foreground">
                    Original Challan: <span className="font-mono font-medium text-foreground">{selectedAssignment.material_transactions.challan_number}</span>
                  </p>
                )}
              </div>

              {selectedAssignment.is_installation && (
                <div className="p-3 rounded-lg border border-amber-300 bg-amber-500/10 text-sm">
                  <p className="font-medium text-amber-700">⚠️ Installation Item</p>
                  <p className="text-muted-foreground mt-1">Only return unused/leftover items. Used items should not be returned.</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="returnQty">Return Quantity *</Label>
                  <Input
                    id="returnQty"
                    type="number"
                    min="1"
                    max={selectedAssignment.quantity}
                    value={returnQuantity}
                    onChange={(e) => setReturnQuantity(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="returnDate">Return Date</Label>
                  <Input
                    id="returnDate"
                    type="date"
                    value={returnDate}
                    min={today}
                    onChange={(e) => setReturnDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="returnedBy">Returned By</Label>
                <Input
                  id="returnedBy"
                  value={returnedBy}
                  onChange={(e) => setReturnedBy(e.target.value)}
                  placeholder="Name of person returning"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="condition">Condition</Label>
                  <Select value={returnCondition} onValueChange={(v) => setReturnCondition(v as MaterialCondition)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="good">Good</SelectItem>
                      <SelectItem value="used">Used</SelectItem>
                      <SelectItem value="damaged">Damaged</SelectItem>
                      <SelectItem value="scrap">Scrap</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="toLocation">Return To Location *</Label>
                  <Select value={toLocationId} onValueChange={setToLocationId}>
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
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleReturn} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Process Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={markUsedOpen} onOpenChange={setMarkUsedOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mark as Fully Used?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>This will mark all <strong>{markUsedAssignment?.quantity}</strong> units of <strong>{markUsedAssignment?.materials?.name}</strong> as fully used/consumed.</p>
                <p>The item will be removed from the returns list and <strong>will NOT be added back to inventory</strong>.</p>
                {markUsedAssignment?.material_transactions?.challan_number && (
                  <p>Challan: <span className="font-mono font-medium">{markUsedAssignment.material_transactions.challan_number}</span></p>
                )}
                <p className="text-destructive font-medium">This action cannot be undone.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={markingUsed}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleMarkAsUsed} disabled={markingUsed}>
              {markingUsed && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Yes, Mark as Used
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default Returns;