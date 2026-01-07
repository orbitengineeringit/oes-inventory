import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Loader2, X } from 'lucide-react';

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
  const [newVendor, setNewVendor] = useState('');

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
        supabase.from('vendors').select('*').eq('is_active', true).order('name')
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

  const addItem = async (table: 'designations' | 'categories' | 'store_locations' | 'purposes' | 'vendors', name: string, setNew: (v: string) => void) => {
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

  const ItemList = ({ items, table, newValue, setNewValue, placeholder }: {
    items: any[];
    table: TableName;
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
        description="Manage dropdown options and system configuration"
      />

      <Tabs defaultValue="designations" className="space-y-6">
        <TabsList className="grid grid-cols-2 lg:grid-cols-5 w-full">
          <TabsTrigger value="designations">Designations</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="locations">Locations</TabsTrigger>
          <TabsTrigger value="purposes">Purposes</TabsTrigger>
          <TabsTrigger value="vendors">Vendors</TabsTrigger>
        </TabsList>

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
              <CardDescription>Manage issue/outward purposes</CardDescription>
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
              <ItemList
                items={vendors}
                table="vendors"
                newValue={newVendor}
                setNewValue={setNewVendor}
                placeholder="Add new vendor..."
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </MainLayout>
  );
};

export default Settings;
