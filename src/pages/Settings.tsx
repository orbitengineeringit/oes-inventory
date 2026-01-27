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
import { Plus, Loader2, X, Users, AlertTriangle, Mail, Shield } from 'lucide-react';
import { SettingsItemList } from '@/components/settings/SettingsItemList';
import { useUserRoles } from '@/hooks/useUserRoles';

type TableName = 'designations' | 'categories' | 'store_locations' | 'purposes' | 'vendors' | 'allowed_emails';

const Settings = () => {
  const { isOwner } = useUserRoles();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Dropdown data
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [purposes, setPurposes] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [allowedEmails, setAllowedEmails] = useState<any[]>([]);

  // New item inputs
  const [newDesignation, setNewDesignation] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newPurpose, setNewPurpose] = useState('');
  const [newAllowedEmail, setNewAllowedEmail] = useState('');
  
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

      // Fetch allowed emails only if owner
      if (isOwner()) {
        const { data: emailsData } = await supabase
          .from('allowed_emails')
          .select('*')
          .order('email');
        setAllowedEmails(emailsData || []);
      }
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

  // Phone validation - ONLY digits allowed, real-time validation
  const handlePhoneChange = (value: string) => {
    // Only allow digits - strip anything else immediately
    const digitsOnly = value.replace(/\D/g, '');
    
    // Limit to 10 digits max
    const limitedValue = digitsOnly.slice(0, 10);
    setNewVendorPhone(limitedValue);
    
    // Show error if non-digits were entered
    if (value !== digitsOnly && value.length > 0) {
      setPhoneError('Only numbers are allowed');
    } else if (limitedValue.length > 0 && limitedValue.length !== 10) {
      setPhoneError(`Phone must be exactly 10 digits (${limitedValue.length}/10)`);
    } else {
      setPhoneError('');
    }
  };

  // Validate phone on blur
  const validatePhoneOnBlur = () => {
    if (newVendorPhone.trim()) {
      if (newVendorPhone.length !== 10) {
        setPhoneError('Phone number must be exactly 10 digits');
      } else {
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
      if (deleteConfirm.table === 'allowed_emails') {
        // Hard delete for allowed_emails
        const { error } = await supabase
          .from('allowed_emails')
          .delete()
          .eq('id', deleteConfirm.id);
        if (error) throw error;
      } else {
        // Soft delete for other tables
        const { error } = await supabase
          .from(deleteConfirm.table)
          .update({ is_active: false } as any)
          .eq('id', deleteConfirm.id);
        if (error) throw error;
      }
      toast.success('Removed successfully');
      fetchAll();
    } catch (error: any) {
      toast.error(error.message || 'Failed to remove item');
    } finally {
      setSaving(false);
      setDeleteConfirm({ open: false, table: null, id: '', name: '' });
    }
  };

  const addAllowedEmail = async () => {
    const trimmedEmail = newAllowedEmail.trim().toLowerCase();
    if (!trimmedEmail) {
      toast.error('Email is required');
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('allowed_emails').insert({ email: trimmedEmail });
      if (error) {
        if (error.message.includes('duplicate') || error.message.includes('unique')) {
          toast.error('This email is already in the allowed list');
        } else {
          throw error;
        }
      } else {
        toast.success('Email added to allowed list');
        setNewAllowedEmail('');
        fetchAll();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add email');
    } finally {
      setSaving(false);
    }
  };

  // ItemList moved to a separate component to prevent input focus loss on re-render.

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
          {isOwner() && (
            <TabsTrigger value="access" className="flex-1 min-w-[60px] text-xs sm:text-sm">
              <Shield className="h-3 w-3 mr-1" />
              Access
            </TabsTrigger>
          )}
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
              <SettingsItemList
                items={designations}
                newValue={newDesignation}
                setNewValue={setNewDesignation}
                placeholder="Add new designation..."
                saving={saving}
                onAdd={() => addItem('designations', newDesignation, setNewDesignation)}
                onDelete={(id, name) => openDeleteConfirm('designations', id, name)}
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
              <SettingsItemList
                items={categories}
                newValue={newCategory}
                setNewValue={setNewCategory}
                placeholder="Add new category..."
                saving={saving}
                onAdd={() => addItem('categories', newCategory, setNewCategory)}
                onDelete={(id, name) => openDeleteConfirm('categories', id, name)}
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
              <SettingsItemList
                items={locations}
                newValue={newLocation}
                setNewValue={setNewLocation}
                placeholder="Add new location..."
                saving={saving}
                onAdd={() => addItem('store_locations', newLocation, setNewLocation)}
                onDelete={(id, name) => openDeleteConfirm('store_locations', id, name)}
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
              <SettingsItemList
                items={purposes}
                newValue={newPurpose}
                setNewValue={setNewPurpose}
                placeholder="Add new purpose..."
                saving={saving}
                onAdd={() => addItem('purposes', newPurpose, setNewPurpose)}
                onDelete={(id, name) => openDeleteConfirm('purposes', id, name)}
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

        {/* Access Control Tab - Owner Only */}
        {isOwner() && (
          <TabsContent value="access">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Shield className="h-5 w-5" />
                  Access Control - Allowed Emails
                </CardTitle>
                <CardDescription>
                  Manage which email addresses can sign up and login to this system. 
                  Only emails in this list will be able to access the application.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    type="email"
                    placeholder="Enter email to allow access..."
                    value={newAllowedEmail}
                    onChange={(e) => setNewAllowedEmail(e.target.value)}
                    className="flex-1"
                    onKeyDown={(e) => e.key === 'Enter' && addAllowedEmail()}
                  />
                  <Button 
                    onClick={addAllowedEmail} 
                    disabled={saving || !newAllowedEmail.trim()}
                    size="sm"
                    className="shrink-0"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />}
                    Add Email
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {allowedEmails.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-2">
                      No emails added yet. Add an email to allow user access.
                    </p>
                  ) : (
                    allowedEmails.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-1 px-3 py-1.5 bg-green-100 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-full text-sm"
                      >
                        <Mail className="h-3 w-3 text-green-600 dark:text-green-400" />
                        <span className="truncate max-w-[200px]">{item.email}</span>
                        <button
                          onClick={() => openDeleteConfirm('allowed_emails', item.id, item.email)}
                          className="ml-1 p-0.5 hover:bg-destructive/20 rounded-full shrink-0"
                          disabled={saving}
                        >
                          <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
                {allowedEmails.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Total: {allowedEmails.length} email(s) can access this system
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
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