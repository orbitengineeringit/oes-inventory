import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Plus, Loader2, X, Shield, UserPlus } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

const ROLE_LABELS: Record<AppRole, string> = {
  employee: 'Employee',
  project_manager: 'Project Manager',
  operations_manager: 'Operations Manager',
  sales_manager: 'Sales Manager',
  owner: 'Owner',
  accounts: 'Accounts',
  store: 'Store'
};

const Settings = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Dropdown data
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [purposes, setPurposes] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  
  // Role management
  const [users, setUsers] = useState<any[]>([]);
  const [userRoles, setUserRoles] = useState<Record<string, AppRole[]>>({});
  const [selectedUser, setSelectedUser] = useState('');
  const [selectedRole, setSelectedRole] = useState<AppRole | ''>('');

  // New item inputs
  const [newDesignation, setNewDesignation] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newPurpose, setNewPurpose] = useState('');
  
  // Vendor form with validation
  const [newVendorName, setNewVendorName] = useState('');
  const [newVendorPhone, setNewVendorPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      const [desRes, catRes, locRes, purRes, venRes, profilesRes, rolesRes] = await Promise.all([
        supabase.from('designations').select('*').eq('is_active', true).order('name'),
        supabase.from('categories').select('*').eq('is_active', true).order('name'),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name'),
        supabase.from('purposes').select('*').eq('is_active', true).order('name'),
        supabase.from('vendors').select('*').eq('is_active', true).order('name'),
        supabase.from('profiles').select('*').order('full_name'),
        supabase.from('user_roles').select('*')
      ]);
      
      setDesignations(desRes.data || []);
      setCategories(catRes.data || []);
      setLocations(locRes.data || []);
      setPurposes(purRes.data || []);
      setVendors(venRes.data || []);
      setUsers(profilesRes.data || []);
      
      // Group roles by user
      const rolesMap: Record<string, AppRole[]> = {};
      (rolesRes.data || []).forEach((r: any) => {
        if (!rolesMap[r.user_id]) rolesMap[r.user_id] = [];
        rolesMap[r.user_id].push(r.role);
      });
      setUserRoles(rolesMap);
    } catch (error) {
      toast.error('Failed to fetch settings');
    } finally {
      setLoading(false);
    }
  };

  const addItem = async (table: 'designations' | 'categories' | 'store_locations' | 'purposes', name: string, setNew: (v: string) => void) => {
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from(table).insert({ name: name.trim() } as any);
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

  const addVendor = async () => {
    if (!newVendorName.trim()) {
      toast.error('Vendor name is required');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('vendors').insert({ 
        name: newVendorName.trim(), 
        phone: newVendorPhone.trim() || null 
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
        fetchAll();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add vendor');
    } finally {
      setSaving(false);
    }
  };

  type TableName = 'designations' | 'categories' | 'store_locations' | 'purposes' | 'vendors';

  const deactivateItem = async (table: TableName, id: string) => {
    setSaving(true);
    try {
      const { error } = await supabase.from(table).update({ is_active: false } as any).eq('id', id);
      if (error) throw error;
      toast.success('Removed successfully');
      fetchAll();
    } catch (error: any) {
      toast.error(error.message || 'Failed to remove item');
    } finally {
      setSaving(false);
    }
  };

  const addRoleToUser = async () => {
    if (!selectedUser || !selectedRole) {
      toast.error('Select user and role');
      return;
    }

    // Check if already has this role
    if (userRoles[selectedUser]?.includes(selectedRole)) {
      toast.error('User already has this role');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('user_roles').insert({
        user_id: selectedUser,
        role: selectedRole
      } as any);
      if (error) throw error;
      toast.success('Role assigned successfully');
      setSelectedRole('');
      fetchAll();
    } catch (error: any) {
      toast.error(error.message || 'Failed to assign role');
    } finally {
      setSaving(false);
    }
  };

  const removeRole = async (userId: string, role: AppRole) => {
    setSaving(true);
    try {
      const { error } = await supabase.from('user_roles')
        .delete()
        .eq('user_id', userId)
        .eq('role', role);
      if (error) throw error;
      toast.success('Role removed');
      fetchAll();
    } catch (error: any) {
      toast.error(error.message || 'Failed to remove role');
    } finally {
      setSaving(false);
    }
  };

  // Assign all roles to current user (for testing)
  const assignAllRolesToMe = async () => {
    if (!user) return;
    
    setSaving(true);
    try {
      const allRoles: AppRole[] = ['employee', 'project_manager', 'operations_manager', 'sales_manager', 'owner', 'accounts', 'store'];
      const existingRoles = userRoles[user.id] || [];
      const rolesToAdd = allRoles.filter(r => !existingRoles.includes(r));
      
      if (rolesToAdd.length === 0) {
        toast.info('You already have all roles');
        return;
      }

      for (const role of rolesToAdd) {
        await supabase.from('user_roles').insert({ user_id: user.id, role } as any);
      }
      
      toast.success('All roles assigned to you');
      fetchAll();
    } catch (error: any) {
      toast.error(error.message || 'Failed to assign roles');
    } finally {
      setSaving(false);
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
        />
        <Button 
          onClick={() => addItem(table, newValue, setNewValue)} 
          disabled={saving || !newValue.trim()}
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
            <span>{item.name}</span>
            <button
              onClick={() => deactivateItem(table, item.id)}
              className="ml-1 p-0.5 hover:bg-destructive/20 rounded-full"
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
        description="Manage dropdown options, roles, and system configuration"
      />

      <Tabs defaultValue="roles" className="space-y-6">
        <TabsList className="grid grid-cols-3 lg:grid-cols-6 w-full">
          <TabsTrigger value="roles">Roles</TabsTrigger>
          <TabsTrigger value="designations">Designations</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="locations">Locations</TabsTrigger>
          <TabsTrigger value="purposes">Purposes</TabsTrigger>
          <TabsTrigger value="vendors">Vendors</TabsTrigger>
        </TabsList>

        {/* Roles Tab */}
        <TabsContent value="roles">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    User Role Management
                  </CardTitle>
                  <CardDescription>Assign roles to control access to different features</CardDescription>
                </div>
                <Button onClick={assignAllRolesToMe} disabled={saving} variant="outline">
                  <UserPlus className="h-4 w-4 mr-2" />
                  Assign All Roles to Me
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Add Role Form */}
              <div className="flex flex-wrap gap-4 p-4 border rounded-lg bg-muted/30">
                <div className="flex-1 min-w-[200px]">
                  <Label>Select User</Label>
                  <Select value={selectedUser} onValueChange={setSelectedUser}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select user" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.full_name || u.email || u.id.slice(0, 8)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 min-w-[200px]">
                  <Label>Select Role</Label>
                  <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as AppRole)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(ROLE_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button onClick={addRoleToUser} disabled={saving || !selectedUser || !selectedRole}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />}
                    Add Role
                  </Button>
                </div>
              </div>

              {/* User Roles List */}
              <div className="space-y-4">
                {users.filter(u => userRoles[u.id]?.length > 0).map((u) => (
                  <div key={u.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{u.full_name || u.email || 'Unknown User'}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(userRoles[u.id] || []).map((role) => (
                        <Badge key={role} variant="secondary" className="flex items-center gap-1">
                          {ROLE_LABELS[role]}
                          <button
                            onClick={() => removeRole(u.id, role)}
                            className="ml-1 hover:text-destructive"
                            disabled={saving}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
                {users.filter(u => userRoles[u.id]?.length > 0).length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No roles assigned yet. Use the form above to assign roles.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="designations">
          <Card>
            <CardHeader>
              <CardTitle>Designations</CardTitle>
              <CardDescription>Manage employee designations</CardDescription>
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

        <TabsContent value="categories">
          <Card>
            <CardHeader>
              <CardTitle>Categories</CardTitle>
              <CardDescription>Manage material categories</CardDescription>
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

        <TabsContent value="locations">
          <Card>
            <CardHeader>
              <CardTitle>Store Locations</CardTitle>
              <CardDescription>Manage store/warehouse locations</CardDescription>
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

        <TabsContent value="purposes">
          <Card>
            <CardHeader>
              <CardTitle>Purposes</CardTitle>
              <CardDescription>Manage issue/outward purposes (e.g. Installation, Maintenance, etc.)</CardDescription>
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

        <TabsContent value="vendors">
          <Card>
            <CardHeader>
              <CardTitle>Vendors</CardTitle>
              <CardDescription>Manage vendors/suppliers</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <Label>Vendor Name *</Label>
                    <Input
                      placeholder="Enter vendor name"
                      value={newVendorName}
                      onChange={(e) => setNewVendorName(e.target.value)}
                    />
                  </div>
                  <div className="flex-1">
                    <Label>Phone (Optional)</Label>
                    <Input
                      placeholder="Phone number"
                      value={newVendorPhone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      inputMode="numeric"
                      pattern="[0-9]*"
                    />
                    {phoneError && <p className="text-xs text-destructive mt-1">{phoneError}</p>}
                  </div>
                  <div className="flex items-end">
                    <Button 
                      onClick={addVendor} 
                      disabled={saving || !newVendorName.trim()}
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />}
                      Add
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {vendors.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-1 px-3 py-1.5 bg-muted rounded-full text-sm"
                    >
                      <span>{item.name}</span>
                      {item.phone && <span className="text-muted-foreground text-xs">({item.phone})</span>}
                      <button
                        onClick={() => deactivateItem('vendors', item.id)}
                        className="ml-1 p-0.5 hover:bg-destructive/20 rounded-full"
                        disabled={saving}
                      >
                        <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </MainLayout>
  );
};

export default Settings;
