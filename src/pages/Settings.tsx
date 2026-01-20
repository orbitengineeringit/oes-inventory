import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Loader2, X, Users, AlertTriangle } from 'lucide-react';

type TableName = 'designations' | 'categories' | 'store_locations' | 'purposes' | 'vendors';

const Settings = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Dropdown data
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [purposes, setPurposes] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);

  // New item inputs
  const [newDesignation, setNewDesignation] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newPurpose, setNewPurpose] = useState('');
  
  // Vendor form with validation
  const [newVendorName, setNewVendorName] = useState('');
  const [newVendorPhone, setNewVendorPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');

  // Delete confirmation state
  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    table: TableName | null;
    id: string;
    name: string;
  }>({ open: false, table: null, id: '', name: '' });

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      const [desRes, catRes, locRes, purRes, venRes] = await Promise.all([
        supabase.from('designations').select('*').eq('is_active', true).order('name'),
        supabase.from('categories').select('*').eq('is_active', true).order('name'),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name'),
        supabase.from('purposes').select('*').eq('is_active', true).order('name'),
        supabase.from('vendors').select('*').eq('is_active', true).order('name'),
      ]);
      
      setDesignations(desRes.data || []);
      setCategories(catRes.data || []);
      setLocations(locRes.data || []);
      setPurposes(purRes.data || []);
      setVendors(venRes.data || []);
    } catch (error) {
      toast.error('Failed to fetch settings');
    } finally {
      setLoading(false);
    }
  };

  const addItem = async (table: 'designations' | 'categories' | 'store_locations' | 'purposes', name: string, setNew: (v: string) => void) => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error('Name is required');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from(table).insert({ name: trimmedName } as any);
      if (error) {
        if (error.message.includes('duplicate')) {
          toast.error('This item already exists');
        } else {
          throw error;
        }
      } else {
        toast.success('Added successfully');
        setNew('');
        fetchAll();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add item');
    } finally {
      setSaving(false);
    }
  };

  // Phone validation on blur only - allow any input during typing
  const handlePhoneChange = (value: string) => {
    // Allow typing any character, just store the raw value
    setNewVendorPhone(value);
    // Clear error while typing
    setPhoneError('');
  };

  // Validate phone on blur
  const validatePhoneOnBlur = () => {
    if (newVendorPhone.trim()) {
      const digitsOnly = newVendorPhone.replace(/\D/g, '');
      if (digitsOnly.length !== 10) {
        setPhoneError('Phone number must be exactly 10 digits');
      } else if (newVendorPhone !== digitsOnly) {
        // Auto-correct to digits only
        setNewVendorPhone(digitsOnly);
        setPhoneError('');
      }
    }
  };

  const addVendor = async () => {
    const trimmedName = newVendorName.trim();
    if (!trimmedName) {
      toast.error('Vendor name is required');
      return;
    }

    // Validate phone on submit
    if (newVendorPhone.trim()) {
      const digitsOnly = newVendorPhone.replace(/\D/g, '');
      if (digitsOnly.length !== 10) {
        setPhoneError('Phone number must be exactly 10 digits');
        toast.error('Phone number must be exactly 10 digits');
        return;
      }
    }

    setSaving(true);
    try {
      const phoneDigits = newVendorPhone.replace(/\D/g, '');
      const { error } = await supabase.from('vendors').insert({ 
        name: trimmedName, 
        phone: phoneDigits || null 
      });
      if (error) {
        if (error.message.includes('duplicate')) {
          toast.error('This vendor already exists');
        } else {
          throw error;
        }
      } else {
        toast.success('Vendor added successfully');
        setNewVendorName('');
        setNewVendorPhone('');
        setPhoneError('');
        fetchAll();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add vendor');
    } finally {
      setSaving(false);
    }
  };

  const openDeleteConfirm = (table: TableName, id: string, name: string) => {
    setDeleteConfirm({ open: true, table, id, name });
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm.table || !deleteConfirm.id) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from(deleteConfirm.table)
        .update({ is_active: false } as any)
        .eq('id', deleteConfirm.id);
      
      if (error) throw error;
      toast.success('Removed successfully');
      fetchAll();
    } catch (error: any) {
      toast.error(error.message || 'Failed to remove item');
    } finally {
      setSaving(false);
      setDeleteConfirm({ open: false, table: null, id: '', name: '' });
    }
  };

  const ItemList = ({ items, table, newValue, setNewValue, placeholder }: {
    items: any[];
    table: 'designations' | 'categories' | 'store_locations' | 'purposes';
    newValue: string;
    setNewValue: (v: string) => void;
    placeholder: string;
  }) => (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          placeholder={placeholder}
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addItem(table, newValue, setNewValue)}
          className="flex-1"
        />
        <Button 
          onClick={() => addItem(table, newValue, setNewValue)} 
          disabled={saving || !newValue.trim()}
          size="sm"
          className="shrink-0"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-1 px-3 py-1.5 bg-muted rounded-full text-sm"
          >
            <span className="truncate max-w-[150px]">{item.name}</span>
            <button
              onClick={() => openDeleteConfirm(table, item.id, item.name)}
              className="ml-1 p-0.5 hover:bg-destructive/20 rounded-full shrink-0"
              disabled={saving}
            >
              <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PageHeader
        title="Settings"
        description="Manage dropdown options and system configuration"
      />

      <Tabs defaultValue="designations" className="space-y-4 sm:space-y-6">
        <TabsList className="w-full flex flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="designations" className="flex-1 min-w-[60px] text-xs sm:text-sm">Designations</TabsTrigger>
          <TabsTrigger value="categories" className="flex-1 min-w-[60px] text-xs sm:text-sm">Categories</TabsTrigger>
          <TabsTrigger value="locations" className="flex-1 min-w-[60px] text-xs sm:text-sm">Locations</TabsTrigger>
          <TabsTrigger value="purposes" className="flex-1 min-w-[60px] text-xs sm:text-sm">Purposes</TabsTrigger>
          <TabsTrigger value="vendors" className="flex-1 min-w-[60px] text-xs sm:text-sm">Vendors</TabsTrigger>
        </TabsList>

        {/* Designations Tab */}
        <TabsContent value="designations">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="h-5 w-5" />
                Employee Designations
              </CardTitle>
              <CardDescription>
                Manage employee designations (e.g., Manager, Owner, Store, Accounts). 
                These determine employee roles in the approval workflow.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ItemList
                items={designations}
                table="designations"
                newValue={newDesignation}
                setNewValue={setNewDesignation}
                placeholder="Add new designation..."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Categories Tab */}
        <TabsContent value="categories">
          <Card>
            <CardHeader>
              <CardTitle>Material Categories</CardTitle>
              <CardDescription>Organize materials by category</CardDescription>
            </CardHeader>
            <CardContent>
              <ItemList
                items={categories}
                table="categories"
                newValue={newCategory}
                setNewValue={setNewCategory}
                placeholder="Add new category..."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Locations Tab */}
        <TabsContent value="locations">
          <Card>
            <CardHeader>
              <CardTitle>Store Locations</CardTitle>
              <CardDescription>Manage storage locations for materials</CardDescription>
            </CardHeader>
            <CardContent>
              <ItemList
                items={locations}
                table="store_locations"
                newValue={newLocation}
                setNewValue={setNewLocation}
                placeholder="Add new location..."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Purposes Tab */}
        <TabsContent value="purposes">
          <Card>
            <CardHeader>
              <CardTitle>Issue Purposes</CardTitle>
              <CardDescription>Reasons for material issues</CardDescription>
            </CardHeader>
            <CardContent>
              <ItemList
                items={purposes}
                table="purposes"
                newValue={newPurpose}
                setNewValue={setNewPurpose}
                placeholder="Add new purpose..."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Vendors Tab */}
        <TabsContent value="vendors">
          <Card>
            <CardHeader>
              <CardTitle>Vendors / Suppliers</CardTitle>
              <CardDescription>Manage vendor information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  placeholder="Vendor name"
                  value={newVendorName}
                  onChange={(e) => setNewVendorName(e.target.value)}
                  className="flex-1"
                />
                <div className="flex-1">
                  <Input
                    placeholder="Phone (10 digits, optional)"
                    value={newVendorPhone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    onBlur={validatePhoneOnBlur}
                    maxLength={10}
                    className={phoneError ? 'border-destructive' : ''}
                  />
                  {phoneError && <p className="text-xs text-destructive mt-1">{phoneError}</p>}
                </div>
                <Button 
                  onClick={addVendor} 
                  disabled={saving || !newVendorName.trim()}
                  size="sm"
                  className="shrink-0"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {vendors.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center gap-1 px-3 py-1.5 bg-muted rounded-full text-sm"
                  >
                    <span className="truncate max-w-[150px]">{v.name}</span>
                    {v.phone && <span className="text-muted-foreground text-xs">({v.phone})</span>}
                    <button
                      onClick={() => openDeleteConfirm('vendors', v.id, v.name)}
                      className="ml-1 p-0.5 hover:bg-destructive/20 rounded-full shrink-0"
                      disabled={saving}
                    >
                      <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                    </button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirm.open} onOpenChange={(open) => setDeleteConfirm({ ...deleteConfirm, open })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Are you sure?
            </AlertDialogTitle>
            <AlertDialogDescription>
              You are about to remove <strong>"{deleteConfirm.name}"</strong>. This action will deactivate the item and it will no longer appear in dropdown lists.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleConfirmDelete} 
              disabled={saving}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
};

export default Settings;