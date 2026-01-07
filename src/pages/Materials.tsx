import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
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
import { toast } from 'sonner';
import { Plus, Edit, Loader2 } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';

type Material = Database['public']['Tables']['materials']['Row'];
type Category = Database['public']['Tables']['categories']['Row'];
type StoreLocation = Database['public']['Tables']['store_locations']['Row'];

const Materials = () => {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<StoreLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [description, setDescription] = useState('');
  const [minStock, setMinStock] = useState('0');
  const [maxStock, setMaxStock] = useState('100');
  const [reorderLevel, setReorderLevel] = useState('10');
  const [locationId, setLocationId] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [matRes, catRes, locRes] = await Promise.all([
        supabase.from('materials').select('*').eq('is_active', true).order('name'),
        supabase.from('categories').select('*').eq('is_active', true).order('name'),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name')
      ]);
      setMaterials(matRes.data || []);
      setCategories(catRes.data || []);
      setLocations(locRes.data || []);
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const openAddDialog = () => {
    setEditingMaterial(null);
    setName('');
    setSerialNumber('');
    setCategoryId('');
    setUnit('pcs');
    setDescription('');
    setMinStock('0');
    setMaxStock('100');
    setReorderLevel('10');
    setLocationId('');
    setDialogOpen(true);
  };

  const openEditDialog = (material: Material) => {
    setEditingMaterial(material);
    setName(material.name);
    setSerialNumber(material.serial_number || '');
    setCategoryId(material.category_id || '');
    setUnit(material.unit || 'pcs');
    setDescription(material.description || '');
    setMinStock(String(material.min_stock || 0));
    setMaxStock(String(material.max_stock || 100));
    setReorderLevel(String(material.reorder_level || 10));
    setLocationId(material.store_location_id || '');
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }

    setSaving(true);
    try {
      const materialData = {
        name: name.trim(),
        serial_number: serialNumber.trim() || null,
        category_id: categoryId || null,
        unit: unit.trim() || 'pcs',
        description: description.trim() || null,
        min_stock: parseInt(minStock) || 0,
        max_stock: parseInt(maxStock) || 100,
        reorder_level: parseInt(reorderLevel) || 10,
        store_location_id: locationId || null
      };

      if (editingMaterial) {
        const { error } = await supabase
          .from('materials')
          .update(materialData)
          .eq('id', editingMaterial.id);
        
        if (error) throw error;
        toast.success('Material updated successfully');
      } else {
        const { error } = await supabase
          .from('materials')
          .insert(materialData);
        
        if (error) throw error;
        toast.success('Material added successfully');
      }

      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save material');
    } finally {
      setSaving(false);
    }
  };

  const getCategoryName = (id: string | null) => {
    if (!id) return '-';
    return categories.find(c => c.id === id)?.name || '-';
  };

  const getLocationName = (id: string | null) => {
    if (!id) return '-';
    return locations.find(l => l.id === id)?.name || '-';
  };

  const columns = [
    { key: 'name', header: 'Name' },
    { key: 'serial_number', header: 'Serial No.', render: (item: Material) => item.serial_number || '-' },
    {
      key: 'category_id',
      header: 'Category',
      render: (item: Material) => (
        <Badge variant="outline">{getCategoryName(item.category_id)}</Badge>
      )
    },
    { key: 'unit', header: 'Unit', render: (item: Material) => item.unit || 'pcs' },
    {
      key: 'store_location_id',
      header: 'Location',
      render: (item: Material) => getLocationName(item.store_location_id)
    },
    {
      key: 'reorder_level',
      header: 'Reorder Level',
      render: (item: Material) => item.reorder_level || 0
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: Material) => (
        <Button variant="ghost" size="sm" onClick={() => openEditDialog(item)}>
          <Edit className="h-4 w-4" />
        </Button>
      )
    }
  ];

  return (
    <MainLayout>
      <PageHeader
        title="Materials"
        description="Manage your material inventory"
        action={
          <Button onClick={openAddDialog}>
            <Plus className="h-4 w-4 mr-2" />
            Add Material
          </Button>
        }
      />

      <DataTable
        data={materials}
        columns={columns}
        searchPlaceholder="Search materials..."
        searchKeys={['name', 'serial_number']}
        isLoading={loading}
        emptyMessage="No materials found. Add your first material!"
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingMaterial ? 'Edit Material' : 'Add Material'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Material name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="serial">Serial/Batch No.</Label>
                <Input
                  id="serial"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="Serial number"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="unit">Unit</Label>
                <Select value={unit} onValueChange={setUnit}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pcs">Pieces (pcs)</SelectItem>
                    <SelectItem value="kg">Kilograms (kg)</SelectItem>
                    <SelectItem value="meter">Meters</SelectItem>
                    <SelectItem value="liter">Liters</SelectItem>
                    <SelectItem value="box">Box</SelectItem>
                    <SelectItem value="set">Set</SelectItem>
                  </SelectContent>
                </Select>
              </div>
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

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Material description"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="minStock">Min Stock</Label>
                <Input
                  id="minStock"
                  type="number"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxStock">Max Stock</Label>
                <Input
                  id="maxStock"
                  type="number"
                  value={maxStock}
                  onChange={(e) => setMaxStock(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reorderLevel">Reorder Level</Label>
                <Input
                  id="reorderLevel"
                  type="number"
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingMaterial ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default Materials;
