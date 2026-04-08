import { useState, useEffect } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchableCategorySelect } from '@/components/ui/searchable-category-select';
import { CategoryIcon } from '@/components/ui/category-icon';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Edit, Loader2, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ImageUpload } from '@/components/ui/image-upload';
import type { Database } from '@/integrations/supabase/types';

type Material = Database['public']['Tables']['materials']['Row'];
type Category = Database['public']['Tables']['categories']['Row'];
type StoreLocation = Database['public']['Tables']['store_locations']['Row'];

interface EnrichedMaterial extends Material {
  category_name: string;
  location_name: string;
}

const Materials = () => {
  const [materials, setMaterials] = useState<EnrichedMaterial[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<StoreLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');

  // Form state - simplified
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [description, setDescription] = useState('');
  const [locationId, setLocationId] = useState('');
  const [materialType, setMaterialType] = useState<Database['public']['Enums']['material_type']>('material');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [packingSize, setPackingSize] = useState<string>('');
  const [hsnCode, setHsnCode] = useState<string>('');
  // Validation errors
  const [nameError, setNameError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [unitError, setUnitError] = useState('');
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [matRes, catRes, locRes] = await Promise.all([
        supabase.from('materials').select('*, categories(name), store_locations(name)').eq('is_active', true).order('name'),
        supabase.from('categories').select('*').eq('is_active', true).order('name'),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name')
      ]);

      // Enrich materials with searchable computed fields
      const enrichedMaterials = (matRes.data || []).map((m: any) => ({
        ...m,
        category_name: m.categories?.name || '',
        location_name: m.store_locations?.name || ''
      }));

      setMaterials(enrichedMaterials);
      setCategories(catRes.data || []);
      setLocations(locRes.data || []);
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const clearErrors = () => {
    setNameError('');
    setCategoryError('');
    setUnitError('');
    setLocationError('');
  };

  const openAddDialog = () => {
    setEditingMaterial(null);
    setName('');
    setCategoryId('');
    setUnit('pcs');
    setDescription('');
    setLocationId('');
    setMaterialType('material');
    setImageUrl(null);
    setPackingSize('');
    setHsnCode('');
    clearErrors();
    setDialogOpen(true);
  };

  const openEditDialog = (material: Material) => {
    setEditingMaterial(material);
    setName(material.name);
    setCategoryId(material.category_id || '');
    setUnit(material.unit || 'pcs');
    setDescription(material.description || '');
    setLocationId(material.store_location_id || '');
    setMaterialType((material as any).material_type || 'material');
    setImageUrl((material as any).image_url || null);
    setPackingSize((material as any).packing_size ? String((material as any).packing_size) : '');
    setHsnCode((material as any).hsn_code || '');
    clearErrors();
    setDialogOpen(true);
  };

  // Validate name on blur
  const validateNameOnBlur = () => {
    if (!name.trim()) {
      setNameError('Name is required');
    } else {
      setNameError('');
    }
  };

  const handleSave = async () => {
    // Clear previous errors
    clearErrors();

    let hasErrors = false;

    // Validate name (required)
    if (!name.trim()) {
      setNameError('Name is required');
      hasErrors = true;
    }

    // Validate category (required)
    if (!categoryId) {
      setCategoryError('Category is required');
      hasErrors = true;
    }

    // Validate unit (required)
    if (!unit) {
      setUnitError('Unit is required');
      hasErrors = true;
    }

    // Validate location (required)
    if (!locationId) {
      setLocationError('Store location is required');
      hasErrors = true;
    }

    if (hasErrors) {
      toast.error('Please fill all required fields');
      return;
    }

    setSaving(true);
    try {
      const materialData = {
        name: name.trim(),
        category_id: categoryId || null,
        unit: unit.trim() || 'pcs',
        description: description.trim() || null,
        store_location_id: locationId || null,
        material_type: materialType,
        image_url: imageUrl,
        packing_size: packingSize ? parseInt(packingSize, 10) : null,
        hsn_code: hsnCode.trim() || null
      } as any;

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
    {
      key: 'name',
      header: 'Material',
      className: 'w-[50%] md:w-auto',
      render: (item: any) => (
        <div className="flex items-center gap-2">
          {item.image_url ? (
            <img src={item.image_url} alt={item.name} className="h-8 w-8 rounded-md object-cover border border-border flex-shrink-0" loading="lazy" />
          ) : (
            <CategoryIcon categoryName={getCategoryName(item.category_id)} />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="font-medium text-sm truncate max-w-[140px] sm:max-w-none">{item.name}</span>
              {item.material_type && item.material_type !== 'material' && (
                <Badge variant="outline" className={cn("text-[9px] flex-shrink-0",
                  item.material_type === 'accessory' ? 'bg-cyan-500/10 text-cyan-600 border-cyan-300' :
                  item.material_type === 'tool' ? 'bg-amber-500/10 text-amber-600 border-amber-300' :
                  item.material_type === 'it_asset' ? 'bg-purple-500/10 text-purple-600 border-purple-300' :
                  item.material_type === 'electrical' ? 'bg-blue-500/10 text-blue-600 border-blue-300' :
                  item.material_type === 'safety' ? 'bg-red-500/10 text-red-600 border-red-300' :
                  item.material_type === 'instrument' ? 'bg-teal-500/10 text-teal-600 border-teal-300' :
                  item.material_type === 'furniture' ? 'bg-yellow-500/10 text-yellow-600 border-yellow-300' :
                  'bg-muted'
                )}>
                  {item.material_type === 'it_asset' ? 'IT Asset' :
                   item.material_type.charAt(0).toUpperCase() + item.material_type.slice(1)}
                </Badge>
              )}
            </div>
            {/* Show category & location inline on mobile */}
            <div className="md:hidden text-[10px] text-muted-foreground mt-0.5 truncate max-w-[160px]">
              {getCategoryName(item.category_id)} • {getLocationName(item.store_location_id)}
            </div>
          </div>
        </div>
      )
    },
    {
      key: 'category_id',
      header: 'Category',
      hideOnMobile: true as const,
      render: (item: Material) => (
        <Badge variant="outline" className="font-medium">{getCategoryName(item.category_id)}</Badge>
      )
    },
    {
      key: 'unit',
      header: 'Unit',
      render: (item: Material) => (
        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-muted whitespace-nowrap">{item.unit || 'pcs'}</span>
      )
    },
    {
      key: 'store_location_id',
      header: 'Location',
      hideOnMobile: true,
      render: (item: Material) => (
        <div className="flex items-center gap-1.5 text-sm whitespace-nowrap">
          <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          {getLocationName(item.store_location_id)}
        </div>
      )
    },
    {
      key: 'description',
      header: 'Description',
      hideOnMobile: true,
      render: (item: Material) => (
        <span className="text-xs text-muted-foreground max-w-[200px] truncate block">
          {item.description || '-'}
        </span>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: Material) => (
        <Button variant="ghost" size="sm" onClick={() => openEditDialog(item)} className="hover:bg-primary/10">
          <Edit className="h-4 w-4" />
        </Button>
      )
    }
  ];

  // Apply filters
  const filteredMaterials = materials.filter(m => {
    if (categoryFilter !== 'all' && m.category_id !== categoryFilter) return false;
    if (locationFilter !== 'all' && m.store_location_id !== locationFilter) return false;
    return true;
  });

  return (
    <>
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

      {/* Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-2 gap-3 mb-4">
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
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

      <div className="bg-background/80 backdrop-blur-md border rounded-2xl sm:rounded-[32px] overflow-hidden shadow-xl p-1.5 sm:p-4">
        <DataTable
          data={filteredMaterials}
          columns={columns}
          searchPlaceholder="Search materials..."
          searchKeys={['name', 'description', 'category_name', 'unit', 'location_name']}
          isLoading={loading}
          emptyMessage="No materials found. Add your first material!"
          className="border-none"
        />
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingMaterial ? 'Edit Material' : 'Add Material'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Photo</Label>
              <ImageUpload value={imageUrl} onChange={setImageUrl} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError('');
                }}
                onBlur={validateNameOnBlur}
                placeholder="Material name"
                className={nameError ? 'border-destructive' : ''}
              />
              {nameError && <p className="text-xs text-destructive">{nameError}</p>}
            </div>

            <div className="space-y-2">
              <Label>Material Type *</Label>
              <Select value={materialType} onValueChange={(v: any) => setMaterialType(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="material">Material (consumable)</SelectItem>
                  <SelectItem value="accessory">Accessory (returnable)</SelectItem>
                  <SelectItem value="tool">Tool (returnable)</SelectItem>
                  <SelectItem value="it_asset">IT Asset (laptop, printer etc.)</SelectItem>
                  <SelectItem value="electrical">Electrical Component</SelectItem>
                  <SelectItem value="safety">Safety Equipment</SelectItem>
                  <SelectItem value="instrument">Measuring Instrument</SelectItem>
                  <SelectItem value="furniture">Furniture & Fixture</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[10px] text-muted-foreground">Accessories & Tools must be returned after use</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category *</Label>
                <SearchableCategorySelect
                  categories={categories}
                  value={categoryId}
                  onChange={(v) => {
                    setCategoryId(v);
                    setCategoryError('');
                  }}
                  placeholder="Select category"
                  error={!!categoryError}
                />
                {categoryError && <p className="text-xs text-destructive">{categoryError}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="unit">Unit *</Label>
                <Select
                  value={unit}
                  onValueChange={(v) => {
                    setUnit(v);
                    setUnitError('');
                  }}
                >
                  <SelectTrigger className={unitError ? 'border-destructive' : ''}>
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
                {unitError && <p className="text-xs text-destructive">{unitError}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Store Location *</Label>
              <Select
                value={locationId}
                onValueChange={(v) => {
                  setLocationId(v);
                  setLocationError('');
                }}
              >
                <SelectTrigger className={locationError ? 'border-destructive' : ''}>
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((l) => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {locationError && <p className="text-xs text-destructive">{locationError}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="packingSize">Packing Size (per box)</Label>
              <Input
                id="packingSize"
                type="number"
                value={packingSize}
                onChange={(e) => setPackingSize(e.target.value)}
                placeholder="e.g. 100 (leave empty if not packed)"
                min="1"
              />
              <p className="text-[10px] text-muted-foreground">How many pieces in one box/pack? Shows box + loose count in inventory.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="hsnCode">HSN Code</Label>
              <Input
                id="hsnCode"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                placeholder="e.g. 85423900"
              />
              <p className="text-[10px] text-muted-foreground">HSN code for GST classification. Shows on Delivery Challans.</p>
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
    </>
  );
};

export default Materials;