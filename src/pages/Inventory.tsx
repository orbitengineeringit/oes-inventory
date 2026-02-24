import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { AlertTriangle, MapPin, PackagePlus, Package as PackageIcon, TrendingDown, XCircle } from 'lucide-react';
import { AddStockDialog } from '@/components/inventory/AddStockDialog';
import { CategoryIcon } from '@/components/ui/category-icon';
import { SkeletonCards } from '@/components/ui/skeleton-table';

interface InventoryItem {
  id: string;
  material_id: string;
  material_name: string;
  category_id: string | null;
  category_name: string | null;
  unit: string;
  store_location_id: string;
  location_name: string;
  quantity: number;
  reorder_level: number;
}

const Inventory = () => {
  const [searchParams] = useSearchParams();
  const categoryFromUrl = searchParams.get('category');
  
  const [inventoryData, setInventoryData] = useState<InventoryItem[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Add Stock dialog
  const [addStockOpen, setAddStockOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  
  // Filters
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>(categoryFromUrl || 'all');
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
              category_id: material.category_id || null,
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
            category_id: material.category_id || null,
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
      if (item.category_id !== selectedCategory) return false;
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
          <CategoryIcon categoryName={item.category_name} />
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
      key: 'actions',
      header: 'Actions',
      render: (item: InventoryItem) => (
        item.store_location_id ? (
          <Button
            variant="outline"
            size="sm"
            className="text-green-600 border-green-300 hover:bg-green-50 dark:hover:bg-green-950/30"
            onClick={() => { setSelectedItem(item); setAddStockOpen(true); }}
          >
            <PackagePlus className="h-4 w-4 mr-1" />
            Add Stock
          </Button>
        ) : <span className="text-xs text-muted-foreground">No location</span>
      )
    }
  ];

  return (
    <>
      <PageHeader
        title="Inventory List"
        description="View current stock levels across all locations"
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <Card 
          className={`cursor-pointer transition-all hover:shadow-md ${stockFilter === 'all' && selectedCategory === 'all' ? 'ring-2 ring-primary border-primary' : ''}`}
          onClick={() => { setStockFilter('all'); setSelectedCategory('all'); }}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Items</div>
                <div className="text-2xl font-bold mt-1">{totalItems}</div>
              </div>
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <PackageIcon className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card 
          className={`cursor-pointer transition-all hover:shadow-md ${stockFilter === 'in' ? 'ring-2 ring-primary border-primary' : ''}`}
          onClick={() => setStockFilter('in')}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Stock</div>
                <div className="text-2xl font-bold mt-1">{totalStock.toLocaleString()}</div>
              </div>
              <div className="h-10 w-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                <PackageIcon className="h-5 w-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card 
          className={`cursor-pointer transition-all hover:shadow-md ${stockFilter === 'low' ? 'ring-2 ring-orange-500 border-orange-300' : 'border-orange-200'}`}
          onClick={() => setStockFilter('low')}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-orange-600 uppercase tracking-wider">Low Stock</div>
                <div className="text-2xl font-bold text-orange-600 mt-1">{lowStockCount}</div>
              </div>
              <div className="h-10 w-10 rounded-xl bg-orange-500/10 flex items-center justify-center">
                <TrendingDown className="h-5 w-5 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card 
          className={`cursor-pointer transition-all hover:shadow-md ${stockFilter === 'out' ? 'ring-2 ring-destructive border-destructive/50' : 'border-destructive/20'}`}
          onClick={() => setStockFilter('out')}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-destructive uppercase tracking-wider">Out of Stock</div>
                <div className="text-2xl font-bold text-destructive mt-1">{outOfStockCount}</div>
              </div>
              <div className="h-10 w-10 rounded-xl bg-destructive/10 flex items-center justify-center">
                <XCircle className="h-5 w-5 text-destructive" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
        <Select value={selectedLocation} onValueChange={setSelectedLocation}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Location" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Locations</SelectItem>
            {locations.map((l) => (
              <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={selectedCategory} onValueChange={setSelectedCategory}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={stockFilter} onValueChange={setStockFilter}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Stock" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stock</SelectItem>
            <SelectItem value="in">In Stock</SelectItem>
            <SelectItem value="low">Low Stock</SelectItem>
            <SelectItem value="out">Out of Stock</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        data={filteredData}
        columns={columns}
        searchPlaceholder="Search by material name, category, location, quantity..."
        searchKeys={['material_name', 'category_name', 'location_name', 'quantity', 'unit']}
        isLoading={loading}
        emptyMessage="No inventory data found"
      />

      <AddStockDialog
        open={addStockOpen}
        onClose={() => { setAddStockOpen(false); setSelectedItem(null); }}
        item={selectedItem}
        onSuccess={fetchData}
      />
    </>
  );
};

export default Inventory;