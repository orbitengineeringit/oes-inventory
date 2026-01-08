import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Package, AlertTriangle, MapPin } from 'lucide-react';

interface InventoryItem {
  id: string;
  material_id: string;
  material_name: string;
  category_name: string | null;
  unit: string;
  store_location_id: string;
  location_name: string;
  quantity: number;
  reorder_level: number;
}

const Inventory = () => {
  const [inventoryData, setInventoryData] = useState<InventoryItem[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<string>('all');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [invRes, matRes, locRes, catRes] = await Promise.all([
        supabase.from('inventory').select('*'),
        supabase.from('materials').select('*, categories(name)').eq('is_active', true),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name'),
        supabase.from('categories').select('*').eq('is_active', true).order('name')
      ]);

      const materials = matRes.data || [];
      const inventory = invRes.data || [];
      const locs = locRes.data || [];
      
      setLocations(locs);
      setCategories(catRes.data || []);

      // Build inventory list - combine material info with inventory quantities
      const inventoryList: InventoryItem[] = [];
      
      // Group inventory by material and location
      materials.forEach(material => {
        const materialInventory = inventory.filter(i => i.material_id === material.id);
        
        if (materialInventory.length > 0) {
          materialInventory.forEach(inv => {
            const location = locs.find(l => l.id === inv.store_location_id);
            inventoryList.push({
              id: inv.id,
              material_id: material.id,
              material_name: material.name,
              category_name: material.categories?.name || null,
              unit: material.unit || 'pcs',
              store_location_id: inv.store_location_id,
              location_name: location?.name || 'Unknown',
              quantity: inv.quantity || 0,
              reorder_level: material.reorder_level || 10
            });
          });
        } else {
          // Material with no inventory yet - show with 0 quantity
          inventoryList.push({
            id: `no-inv-${material.id}`,
            material_id: material.id,
            material_name: material.name,
            category_name: material.categories?.name || null,
            unit: material.unit || 'pcs',
            store_location_id: '',
            location_name: 'Not assigned',
            quantity: 0,
            reorder_level: material.reorder_level || 10
          });
        }
      });

      setInventoryData(inventoryList);
    } catch (error) {
      toast.error('Failed to fetch inventory data');
    } finally {
      setLoading(false);
    }
  };

  // Apply filters
  const filteredData = inventoryData.filter(item => {
    if (selectedLocation !== 'all' && item.store_location_id !== selectedLocation) return false;
    if (selectedCategory !== 'all') {
      const material = inventoryData.find(i => i.material_id === item.material_id);
      if (material?.category_name !== selectedCategory) return false;
    }
    if (stockFilter === 'low' && item.quantity > item.reorder_level) return false;
    if (stockFilter === 'out' && item.quantity > 0) return false;
    if (stockFilter === 'in' && item.quantity <= 0) return false;
    return true;
  });

  // Calculate stats
  const totalItems = inventoryData.length;
  const totalStock = inventoryData.reduce((sum, i) => sum + i.quantity, 0);
  const lowStockCount = inventoryData.filter(i => i.quantity > 0 && i.quantity <= i.reorder_level).length;
  const outOfStockCount = inventoryData.filter(i => i.quantity <= 0).length;

  const columns = [
    {
      key: 'material_name',
      header: 'Material',
      render: (item: InventoryItem) => (
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium">{item.material_name}</span>
        </div>
      )
    },
    {
      key: 'category_name',
      header: 'Category',
      render: (item: InventoryItem) => (
        <Badge variant="outline">{item.category_name || '-'}</Badge>
      )
    },
    {
      key: 'location_name',
      header: 'Location',
      render: (item: InventoryItem) => (
        <div className="flex items-center gap-1">
          <MapPin className="h-3 w-3 text-muted-foreground" />
          {item.location_name}
        </div>
      )
    },
    {
      key: 'quantity',
      header: 'Stock Qty',
      render: (item: InventoryItem) => {
        const isLow = item.quantity > 0 && item.quantity <= item.reorder_level;
        const isOut = item.quantity <= 0;
        return (
          <div className="flex items-center gap-2">
            <span className={`font-semibold ${isOut ? 'text-destructive' : isLow ? 'text-orange-500' : ''}`}>
              {item.quantity}
            </span>
            <span className="text-muted-foreground text-xs">{item.unit}</span>
            {isLow && !isOut && (
              <Badge variant="outline" className="bg-orange-500/10 text-orange-600 text-xs">
                <AlertTriangle className="h-3 w-3 mr-1" />
                Low
              </Badge>
            )}
            {isOut && (
              <Badge variant="destructive" className="text-xs">
                Out of Stock
              </Badge>
            )}
          </div>
        );
      }
    },
    {
      key: 'reorder_level',
      header: 'Reorder Level',
      render: (item: InventoryItem) => item.reorder_level
    }
  ];

  return (
    <MainLayout>
      <PageHeader
        title="Inventory List"
        description="View current stock levels across all locations"
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Total Items</div>
            <div className="text-2xl font-bold">{totalItems}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Total Stock</div>
            <div className="text-2xl font-bold">{totalStock}</div>
          </CardContent>
        </Card>
        <Card className="border-orange-200">
          <CardContent className="p-4">
            <div className="text-sm text-orange-600">Low Stock</div>
            <div className="text-2xl font-bold text-orange-600">{lowStockCount}</div>
          </CardContent>
        </Card>
        <Card className="border-destructive/50">
          <CardContent className="p-4">
            <div className="text-sm text-destructive">Out of Stock</div>
            <div className="text-2xl font-bold text-destructive">{outOfStockCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-6">
        <div className="w-48">
          <Select value={selectedLocation} onValueChange={setSelectedLocation}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by location" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Locations</SelectItem>
              {locations.map((l) => (
                <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-48">
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-48">
          <Select value={stockFilter} onValueChange={setStockFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Stock status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stock</SelectItem>
              <SelectItem value="in">In Stock</SelectItem>
              <SelectItem value="low">Low Stock</SelectItem>
              <SelectItem value="out">Out of Stock</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <DataTable
        data={filteredData}
        columns={columns}
        searchPlaceholder="Search materials..."
        searchKeys={['material_name', 'location_name']}
        isLoading={loading}
        emptyMessage="No inventory data found"
      />
    </MainLayout>
  );
};

export default Inventory;