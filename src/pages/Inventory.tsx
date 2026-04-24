import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  AlertTriangle,
  MapPin,
  PackagePlus,
  Package as PackageIcon,
  TrendingDown,
  XCircle,
  LayoutGrid,
  List,
  Search,
  ArrowUpDown,
  Filter,
  CheckCircle2,
  Clock,
  ImagePlus,
  Download
} from 'lucide-react';
import { exportToExcel } from '@/lib/exportToExcel';
import { AddStockDialog } from '@/components/inventory/AddStockDialog';
import { InventoryDetailDialog } from '@/components/inventory/InventoryDetailDialog';
import { CategoryIcon } from '@/components/ui/category-icon';
import { SkeletonCards } from '@/components/ui/skeleton-table';
import { ImageUpload } from '@/components/ui/image-upload';
import { cn } from '@/lib/utils';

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
  image_url: string | null;
  packing_size?: number | null;
}

const Inventory = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryFromUrl = searchParams.get('category');
  const filterFromUrl = searchParams.get('filter');

  const [inventoryData, setInventoryData] = useState<InventoryItem[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // View & Sort Settings
  const [viewType, setViewType] = useState<'list' | 'grid'>('grid');
  const [sortBy, setSortBy] = useState<string>('material_name');
  const [searchQuery, setSearchQuery] = useState('');

  // Add Stock dialog
  const [addStockOpen, setAddStockOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

  // Image upload dialog
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [imageEditItem, setImageEditItem] = useState<InventoryItem | null>(null);

  // Detail dialog
  const [detailItem, setDetailItem] = useState<InventoryItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Filters
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>(categoryFromUrl || 'all');
  const [stockFilter, setStockFilter] = useState<string>(filterFromUrl || 'all');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [invRes, matRes, locRes, catRes] = await Promise.all([
        supabase.from('inventory').select('*'),
        supabase.from('materials').select('*, categories(name)').eq('is_active', true).order('name'),
        supabase.from('store_locations').select('*').eq('is_active', true).order('name'),
        supabase.from('categories').select('*').eq('is_active', true).order('name')
      ]);

      const materials = matRes.data || [];
      const inventory = invRes.data || [];
      const locs = locRes.data || [];

      setLocations(locs);
      setCategories(catRes.data || []);

      const inventoryList: InventoryItem[] = [];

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
              category_name: (material as any).categories?.name || null,
              unit: material.unit || 'pcs',
              store_location_id: inv.store_location_id,
              location_name: location?.name || 'Unknown',
              quantity: inv.quantity || 0,
              reorder_level: material.reorder_level || 10,
              image_url: (material as any).image_url || null,
              packing_size: (material as any).packing_size || null
            });
          });
        } else {
          inventoryList.push({
            id: `no-inv-${material.id}`,
            material_id: material.id,
            material_name: material.name,
            category_id: material.category_id || null,
            category_name: (material as any).categories?.name || null,
            unit: material.unit || 'pcs',
            store_location_id: '',
            location_name: 'Not assigned',
            quantity: 0,
            reorder_level: material.reorder_level || 10,
            image_url: (material as any).image_url || null,
            packing_size: (material as any).packing_size || null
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

  // Apply filters and sorting
  const filteredAndSortedData = useMemo(() => {
    let data = inventoryData.filter(item => {
      // Search filter
      const searchMatch = item.material_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.category_name?.toLowerCase() || '').includes(searchQuery.toLowerCase());
      if (!searchMatch) return false;

      // Dropdown filters
      if (selectedLocation !== 'all' && item.store_location_id !== selectedLocation) return false;
      if (selectedCategory !== 'all' && item.category_id !== selectedCategory) return false;

      if (stockFilter === 'low' && (item.quantity > item.reorder_level || item.quantity <= 0)) return false;
      if (stockFilter === 'out' && item.quantity > 0) return false;
      if (stockFilter === 'in' && item.quantity <= 0) return false;

      return true;
    });

    // Sorting
    data.sort((a, b) => {
      if (sortBy === 'material_name') return a.material_name.localeCompare(b.material_name);
      if (sortBy === 'category_name') return (a.category_name || '').localeCompare(b.category_name || '');
      if (sortBy === 'quantity_low') return a.quantity - b.quantity;
      if (sortBy === 'quantity_high') return b.quantity - a.quantity;
      return 0;
    });

    return data;
  }, [inventoryData, searchQuery, selectedLocation, selectedCategory, stockFilter, sortBy]);

  // Calculate stats
  const totalItems = inventoryData.length;
  const totalStock = inventoryData.reduce((sum, i) => sum + i.quantity, 0);
  const lowStockItems = inventoryData.filter(i => i.quantity > 0 && i.quantity <= i.reorder_level);
  const outOfStockItems = inventoryData.filter(i => i.quantity <= 0);

  const columns = [
    {
      key: 'material_name',
      header: 'Material',
      render: (item: InventoryItem) => (
        <div className="flex items-center gap-2">
          {item.image_url ? (
            <img src={item.image_url} alt={item.material_name} className="h-10 w-10 rounded-lg object-cover border border-border" loading="lazy" />
          ) : (
            <>
              <CategoryIcon categoryName={item.category_name} />
              <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-primary" onClick={(e) => { e.stopPropagation(); setImageEditItem(item); setImageDialogOpen(true); }}>
                <ImagePlus className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          <span className="font-medium">{item.material_name}</span>
        </div>
      )
    },
    {
      key: 'category_name',
      header: 'Category',
      render: (item: InventoryItem) => (
        <Badge variant="outline" className="bg-muted/50 font-normal">
          {item.category_name || '-'}
        </Badge>
      )
    },
    {
      key: 'location_name',
      header: 'Location',
      render: (item: InventoryItem) => (
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" />
          {item.location_name}
        </div>
      )
    },
    {
      key: 'quantity',
      header: 'Stock Status',
      render: (item: InventoryItem) => {
        const isLow = item.quantity > 0 && item.quantity <= item.reorder_level;
        const isOut = item.quantity <= 0;
        return (
          <div className="flex items-center gap-3">
            <div className="flex flex-col">
              <span className={cn(
                "font-bold text-lg leading-tight",
                isOut ? 'text-destructive' : isLow ? 'text-orange-500' : 'text-foreground'
              )}>
                {item.quantity}
                <span className="text-muted-foreground text-xs font-normal ml-1">{item.unit}</span>
              </span>
            </div>
            {isLow && !isOut && (
              <Badge className="bg-orange-100 text-orange-600 border-orange-200 hover:bg-orange-100 px-1.5 py-0 text-[10px] uppercase font-bold tracking-wider">
                Low
              </Badge>
            )}
            {isOut && (
              <Badge variant="destructive" className="px-1.5 py-0 text-[10px] uppercase font-bold tracking-wider">
                Out
              </Badge>
            )}
            {!isLow && !isOut && (
              <Badge className="bg-emerald-100 text-emerald-600 border-emerald-200 hover:bg-emerald-100 px-1.5 py-0 text-[10px] uppercase font-bold tracking-wider">
                In Stock
              </Badge>
            )}
          </div>
        );
      }
    },
    {
      key: 'actions',
      header: '',
      render: (item: InventoryItem) => (
        item.store_location_id ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-primary hover:text-primary hover:bg-primary/10"
            onClick={(e) => { e.stopPropagation(); setSelectedItem(item); setAddStockOpen(true); }}
          >
            <PackagePlus className="h-4 w-4 mr-1.5" />
            Add
          </Button>
        ) : null
      )
    }
  ];

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <PageHeader
          title="Inventory Dashboard"
          description="Monitor and manage your material stock levels across all sites"
          className="pb-0 mb-0"
        />
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-2xl gap-2 font-semibold text-xs"
            onClick={() => {
              import('xlsx').then(XLSX => {
                const exportData = filteredAndSortedData.map(item => {
                  const isLow = item.quantity > 0 && item.quantity <= item.reorder_level;
                  const isOut = item.quantity <= 0;
                  const status = isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock';
                  const boxes = item.packing_size && item.packing_size > 0 ? Math.floor(item.quantity / item.packing_size) : '';
                  const loose = item.packing_size && item.packing_size > 0 ? item.quantity % item.packing_size : '';
                  return {
                    'Material Name': item.material_name,
                    'Category': item.category_name || '-',
                    'Location': item.location_name,
                    'Quantity': item.quantity,
                    'Unit': item.unit,
                    'Reorder Level': item.reorder_level,
                    'Status': status,
                    'Packing Size': item.packing_size || '-',
                    'Full Boxes': boxes,
                    'Loose Items': loose,
                  };
                });
                const ws = XLSX.utils.json_to_sheet(exportData);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
                XLSX.writeFile(wb, `Inventory_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
                toast.success('Inventory exported to Excel');
              });
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Export Inventory
          </Button>
          <Button
            variant="default"
            size="sm"
            className="h-9 rounded-2xl gap-2 font-semibold text-xs"
            onClick={async () => {
              toast.info('Preparing complete report...');
              try {
                const XLSX = await import('xlsx');
                const [inwardRes, outwardRes, matRes, vendorRes, empRes, siteRes, locRes, purposeRes] = await Promise.all([
                  supabase.from('material_transactions').select('*').eq('transaction_type', 'inward').order('transaction_date', { ascending: false }).limit(5000),
                  supabase.from('material_transactions').select('*').neq('transaction_type', 'inward').order('transaction_date', { ascending: false }).limit(5000),
                  supabase.from('materials').select('*'),
                  supabase.from('vendors').select('*'),
                  supabase.from('employees').select('id, name, designation_id, status, is_active'),
                  supabase.from('sites').select('*'),
                  supabase.from('store_locations').select('*'),
                  supabase.from('purposes').select('*'),
                ]);
                const mats = matRes.data || [];
                const vends = vendorRes.data || [];
                const emps = empRes.data || [];
                const sts = siteRes.data || [];
                const locs = locRes.data || [];
                const purps = purposeRes.data || [];
                const matMap = Object.fromEntries(mats.map(m => [m.id, m]));
                const vendMap = Object.fromEntries(vends.map(v => [v.id, v]));
                const empMap = Object.fromEntries(emps.map(e => [e.id, e]));
                const siteMap = Object.fromEntries(sts.map(s => [s.id, s]));
                const locMap = Object.fromEntries(locs.map(l => [l.id, l]));
                const purpMap = Object.fromEntries(purps.map(p => [p.id, p]));

                // Sheet 1: Inventory
                const invData = filteredAndSortedData.map(item => {
                  const isLow = item.quantity > 0 && item.quantity <= item.reorder_level;
                  const isOut = item.quantity <= 0;
                  return {
                    'Material Name': item.material_name,
                    'Category': item.category_name || '-',
                    'Location': item.location_name,
                    'Quantity': item.quantity,
                    'Unit': item.unit,
                    'Reorder Level': item.reorder_level,
                    'Status': isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock',
                    'Packing Size': item.packing_size || '-',
                    'Full Boxes': item.packing_size && item.packing_size > 0 ? Math.floor(item.quantity / item.packing_size) : '',
                    'Loose Items': item.packing_size && item.packing_size > 0 ? item.quantity % item.packing_size : '',
                  };
                });

                // Sheet 2: Inward (all details)
                const inData = (inwardRes.data || []).map((t: any) => ({
                  'Date': t.transaction_date || '',
                  'Material': matMap[t.material_id]?.name || '',
                  'Category': matMap[t.material_id]?.category_id ? categories.find(c => c.id === matMap[t.material_id]?.category_id)?.name || '' : '',
                  'Quantity': t.quantity || 0,
                  'Unit': matMap[t.material_id]?.unit || '',
                  'Rate (₹)': t.rate || 0,
                  'Total (₹)': Math.round((t.quantity || 0) * (t.rate || 0) * 100) / 100,
                  'Vendor': vendMap[t.vendor_id]?.name || '',
                  'Invoice No': t.invoice_number || '',
                  'PO No': t.po_number || '',
                  'Condition': t.condition || '',
                  'Location': locMap[t.to_location_id]?.name || '',
                  'Serial Numbers': (t.serial_numbers || []).join(', '),
                  'Received By': t.received_by || '',
                  'Remarks': t.remarks || '',
                  'Status': t.is_cancelled ? `Cancelled - ${t.cancel_reason || ''}` : 'Active',
                }));

                // Sheet 3: Outward (all non-inward transactions)
                const typeLabel = (tt: string) => {
                  const map: Record<string, string> = { issue_employee: 'Issue to Employee', issue_site: 'Issue to Site', outward: 'Outward', return: 'Return', transfer: 'Transfer', adjustment: 'Adjustment' };
                  return map[tt] || tt;
                };
                const outData = (outwardRes.data || []).map((t: any) => ({
                  'Date': t.transaction_date || '',
                  'Challan No': t.challan_number || '',
                  'Material': matMap[t.material_id]?.name || '',
                  'Quantity': t.quantity || 0,
                  'Transaction Type': typeLabel(t.transaction_type),
                  'Issued To / Employee': empMap[t.issue_to_employee_id]?.name || '',
                  'Issued To / Site': siteMap[t.issue_to_site_id]?.name || '',
                  'Purpose': purpMap[t.purpose_id]?.name || '',
                  'From Location': locMap[t.from_location_id]?.name || '',
                  'To Location': locMap[t.to_location_id]?.name || '',
                  'Issued By': t.issued_by || '',
                  'Returned By': t.returned_by || '',
                  'Condition': t.condition || '',
                  'PO No': t.po_number || '',
                  'Serial Numbers': (t.serial_numbers || []).join(', '),
                  'Remarks': t.remarks || '',
                  'Status': t.is_cancelled ? `Cancelled - ${t.cancel_reason || ''}` : 'Active',
                }));

                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(invData), 'Inventory');
                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(inData), 'Inward');
                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(outData), 'Outward');
                XLSX.writeFile(wb, `Complete_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
                toast.success('Complete report exported with 3 sheets!');
              } catch (err) {
                toast.error('Export failed');
              }
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Export All Data
          </Button>
          <div className="flex items-center gap-1.5 bg-background/40 backdrop-blur-xl p-1.5 rounded-[20px] border border-white/20 shadow-xl w-fit">
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "h-9 px-5 rounded-[14px] transition-all duration-500 font-black text-[10px] uppercase tracking-widest",
                viewType === 'grid'
                  ? "bg-gradient-to-r from-primary to-orange-500 text-white shadow-[0_5px_15px_-5px_rgba(249,115,22,0.5)] scale-105 ring-1 ring-white/20"
                  : "text-muted-foreground/60 hover:text-primary hover:bg-primary/10"
              )}
              onClick={() => setViewType('grid')}
            >
              <LayoutGrid className={cn("h-3.5 w-3.5 mr-2 transition-all", viewType === 'grid' ? "rotate-0 scale-110" : "-rotate-12 opacity-50")} />
              Grid
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "h-9 px-5 rounded-[14px] transition-all duration-500 font-black text-[10px] uppercase tracking-widest",
                viewType === 'list'
                  ? "bg-gradient-to-r from-primary to-orange-500 text-white shadow-[0_5px_15px_-5px_rgba(249,115,22,0.5)] scale-105 ring-1 ring-white/20"
                  : "text-muted-foreground/60 hover:text-primary hover:bg-primary/10"
              )}
              onClick={() => setViewType('list')}
            >
              <List className={cn("h-3.5 w-3.5 mr-2 transition-all", viewType === 'list' ? "rotate-0 scale-110" : "rotate-12 opacity-50")} />
              List
            </Button>
          </div>
        </div>
      </div>

      {/* Stats Cards - Enhanced Aesthetics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {[
          {
            label: 'Total Items',
            value: totalItems,
            icon: PackageIcon,
            color: 'primary',
            bg: 'from-blue-500/10 to-indigo-500/5',
            active: stockFilter === 'all' && selectedCategory === 'all',
            onClick: () => { setStockFilter('all'); setSelectedCategory('all'); }
          },
          {
            label: 'Total Stock',
            value: totalStock.toLocaleString(),
            icon: CheckCircle2,
            color: 'emerald',
            bg: 'from-emerald-500/10 to-teal-500/5',
            active: stockFilter === 'in',
            onClick: () => setStockFilter('in')
          },
          {
            label: 'Low Stock',
            value: lowStockItems.length,
            icon: TrendingDown,
            color: 'orange',
            bg: 'from-orange-500/10 to-amber-500/5',
            active: stockFilter === 'low',
            onClick: () => setStockFilter('low')
          },
          {
            label: 'Out of Stock',
            value: outOfStockItems.length,
            icon: XCircle,
            color: 'destructive',
            bg: 'from-red-500/10 to-rose-500/5',
            active: stockFilter === 'out',
            onClick: () => setStockFilter('out')
          }
        ].map((stat, i) => (
          <div
            key={i}
            className={cn(
              "relative overflow-hidden cursor-pointer p-6 rounded-[32px] transition-all duration-500 hover:scale-[1.03] group",
              stat.active
                ? `bg-gradient-to-br ${stat.bg} border-2 border-${stat.color === 'primary' ? 'primary' : stat.color + '-500'}/40 shadow-xl`
                : "border-2 border-transparent bg-background/40 backdrop-blur-xl shadow-md hover:shadow-lg"
            )}
            onClick={stat.onClick}
          >
            <div className={cn(
              "absolute -right-4 -top-4 opacity-5 group-hover:opacity-10 transition-all duration-700 group-hover:rotate-12 group-hover:scale-125",
              stat.color === 'primary' ? 'text-primary' : `text-${stat.color}-500`
            )}>
              <stat.icon className="h-24 w-24" />
            </div>

            <div className="flex flex-col gap-4 relative z-10">
              <div className={cn(
                "h-12 w-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:-translate-y-1",
                stat.color === 'primary' ? "bg-primary text-white" :
                  stat.color === 'emerald' ? "bg-emerald-500 text-white" :
                    stat.color === 'orange' ? "bg-orange-500 text-white" : "bg-destructive text-white"
              )}>
                <stat.icon className="h-6 w-6" />
              </div>

              <div>
                <h3 className={cn(
                  "text-3xl font-black tracking-tighter leading-none mb-1 group-hover:translate-x-1 transition-transform",
                  stat.active ? `text-${stat.color === 'primary' ? 'primary' : stat.color + '-600'}` : "text-foreground"
                )}>
                  {stat.value}
                </h3>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">{stat.label}</p>
              </div>
            </div>

            {/* Selected Indicator */}
            {stat.active && (
              <div className={cn(
                "absolute top-4 right-4 h-2 w-2 rounded-full",
                stat.color === 'primary' ? 'bg-primary' : `bg-${stat.color}-500`
              )} />
            )}
          </div>
        ))}
      </div>

      {/* Filters Bar - More Intuitive */}
      <div className="flex flex-col gap-4 bg-background/60 backdrop-blur-md p-4 rounded-2xl border shadow-sm">
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative w-full md:flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search materials or categories..."
              className="pl-10 h-10 bg-muted/30 border-none focus-visible:ring-1 focus-visible:ring-primary/40 rounded-xl"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0 no-scrollbar">
            <Select value={selectedLocation} onValueChange={setSelectedLocation}>
              <SelectTrigger className="w-[140px] h-10 rounded-xl border-dashed bg-transparent hover:bg-muted/50 border-muted-foreground/20">
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5" />
                  <SelectValue placeholder="Location" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Everywhere</SelectItem>
                {locations.map((l) => (
                  <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-[140px] h-10 rounded-xl border-dashed bg-transparent hover:bg-muted/50 border-muted-foreground/20">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5" />
                  <SelectValue placeholder="Category" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-[150px] h-10 rounded-xl border-dashed bg-transparent hover:bg-muted/50 border-muted-foreground/20">
                <div className="flex items-center gap-2">
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  <SelectValue placeholder="Sort" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="material_name">Sort by Name</SelectItem>
                <SelectItem value="category_name">Sort by Category</SelectItem>
                <SelectItem value="quantity_low">Stock: Low to High</SelectItem>
                <SelectItem value="quantity_high">Stock: High to Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {loading ? (
        viewType === 'grid' ? <SkeletonCards /> : <div className="border rounded-2xl p-8 bg-background/50 h-[400px] flex items-center justify-center">Loading inventory...</div>
      ) : filteredAndSortedData.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-20 border-2 border-dashed rounded-[32px] bg-muted/10 opacity-60 text-center space-y-4">
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
            <PackageIcon className="h-8 w-8 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-xl font-bold">No items found</h3>
            <p className="text-muted-foreground max-w-xs">Try adjusting your filters or search query to find what you're looking for.</p>
          </div>
          <Button variant="outline" className="rounded-xl" onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setSelectedLocation('all'); setStockFilter('all'); }}>
            Reset Filters
          </Button>
        </div>
      ) : viewType === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredAndSortedData.map((item) => {
            const isLow = item.quantity > 0 && item.quantity <= item.reorder_level;
            const isOut = item.quantity <= 0;

            return (
              <Card
                key={item.id}
                className={cn(
                  "group relative flex flex-col h-full transition-all duration-300 border-none shadow-lg hover:shadow-2xl hover:-translate-y-1 overflow-hidden rounded-[24px] cursor-pointer",
                  isOut ? "bg-gradient-to-br from-destructive/5 to-destructive/10" :
                    isLow ? "bg-gradient-to-br from-orange-500/5 to-orange-500/10" :
                      "bg-background/80"
                )}
                onClick={() => { setDetailItem(item); setDetailOpen(true); }}
              >
                {/* Decorative glow */}
                <div className={cn(
                  "absolute inset-0 opacity-0 group-hover:opacity-10 dark:group-hover:opacity-20 transition-opacity pointer-events-none",
                  isOut ? "bg-destructive" : isLow ? "bg-orange-500" : "bg-primary"
                )} />

                <CardContent className="p-5 flex-1 flex flex-col relative z-10">
                  <div className="flex items-start justify-between mb-4">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.material_name}
                        className="h-16 w-16 rounded-xl object-cover border border-border shadow-sm"
                        loading="lazy"
                      />
                    ) : (
                      <CategoryIcon categoryName={item.category_name} size="md" className="shadow-sm" />
                    )}
                    <div className="flex flex-col items-end">
                      <div className="flex items-center gap-1.5 text-muted-foreground text-[11px] font-bold uppercase tracking-tight mb-1">
                        <MapPin className="h-3 w-3" />
                        {item.location_name}
                      </div>
                      <Badge variant="outline" className="text-[10px] h-5 bg-background/50 border-none font-medium">
                        {item.category_name || 'Uncategorized'}
                      </Badge>
                    </div>
                  </div>

                  <div className="space-y-1.5 flex-1">
                    <h3 className="text-lg font-bold leading-tight text-foreground group-hover:text-primary transition-colors line-clamp-2">
                      {item.material_name}
                    </h3>
                  </div>

                  <div className="mt-6 flex flex-col gap-2">
                    <div className="flex justify-between items-end">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Available Stock</span>
                        <div className="flex items-baseline gap-1.5">
                          <span className={cn(
                            "text-3xl font-black tracking-tighter",
                            isOut ? "text-destructive" : isLow ? "text-orange-500" : "text-foreground"
                          )}>
                            {item.quantity}
                          </span>
                          <span className="text-sm font-semibold text-muted-foreground">{item.unit}</span>
                        </div>
                        {item.packing_size && item.packing_size > 1 && item.quantity > 0 && (
                          <p className="text-[10px] text-muted-foreground font-medium">
                            {Math.floor(item.quantity / item.packing_size)} box{Math.floor(item.quantity / item.packing_size) !== 1 ? 'es' : ''} + {item.quantity % item.packing_size} loose
                          </p>
                        )}
                      </div>

                      <div className="mb-1">
                        {isOut ? (
                          <div className="bg-destructive text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter flex items-center gap-1 shadow-lg shadow-destructive/20">
                            <XCircle className="h-3 w-3" />
                            Out of Stock
                          </div>
                        ) : isLow ? (
                          <div className="bg-orange-500 text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter flex items-center gap-1 shadow-lg shadow-orange-500/20">
                            <TrendingDown className="h-3 w-3" />
                            Low Stock
                          </div>
                        ) : (
                          <div className="bg-emerald-500 text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter flex items-center gap-1 shadow-lg shadow-emerald-500/20">
                            <CheckCircle2 className="h-3 w-3" />
                            In Stock
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Stock Progress Bar */}
                    <div className="h-2 w-full bg-muted/50 rounded-full overflow-hidden mt-1 flex">
                      <div
                        className={cn(
                          "h-full transition-all duration-1000",
                          isOut ? "w-0" :
                            isLow ? "bg-orange-500 w-[30%]" :
                              "bg-emerald-500 w-full"
                        )}
                      />
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="p-4 pt-0 relative z-10 flex gap-2">
                  {!item.image_url && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-xl border-dashed text-muted-foreground hover:text-primary hover:border-primary"
                      onClick={(e) => { e.stopPropagation(); setImageEditItem(item); setImageDialogOpen(true); }}
                    >
                      <ImagePlus className="h-3.5 w-3.5 mr-1.5" />
                      Photo
                    </Button>
                  )}
                  {item.store_location_id ? (
                    <Button
                      className="flex-1 rounded-xl bg-primary/10 text-primary hover:bg-primary hover:text-white border-none shadow-none transition-all group-hover:shadow-md"
                      onClick={(e) => { e.stopPropagation(); setSelectedItem(item); setAddStockOpen(true); }}
                    >
                      <PackagePlus className="h-4 w-4 mr-2" />
                      Restock
                    </Button>
                  ) : (
                    <div className="flex-1 text-center text-xs text-muted-foreground italic py-2">
                      Location not assigned
                    </div>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="bg-background/80 backdrop-blur-md border rounded-[32px] overflow-hidden shadow-xl p-2 sm:p-4">
          <DataTable
            data={filteredAndSortedData}
            columns={columns}
            searchPlaceholder="Search materials..."
            searchKeys={['material_name', 'category_name', 'location_name']}
            isLoading={loading}
            emptyMessage="No matching materials found"
            className="border-none"
            onRowClick={(item) => { setDetailItem(item); setDetailOpen(true); }}
          />
        </div>
      )}

      <AddStockDialog
        open={addStockOpen}
        onClose={() => { setAddStockOpen(false); setSelectedItem(null); }}
        item={selectedItem}
        onSuccess={fetchData}
      />

      {/* Image Upload Dialog */}
      <Dialog open={imageDialogOpen} onOpenChange={(open) => { setImageDialogOpen(open); if (!open) setImageEditItem(null); }}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-base">
              {imageEditItem?.material_name} - Photo
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3 py-4">
            <ImageUpload
              value={imageEditItem?.image_url || null}
              onChange={async (url) => {
                if (!imageEditItem) return;
                const { error } = await supabase
                  .from('materials')
                  .update({ image_url: url } as any)
                  .eq('id', imageEditItem.material_id);
                if (error) {
                  toast.error('Failed to update image');
                  return;
                }
                toast.success('Image updated');
                setImageDialogOpen(false);
                setImageEditItem(null);
                fetchData();
              }}
            />
            <p className="text-[10px] text-muted-foreground text-center">Image auto-compressed to WebP for fast loading</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Inventory Detail Dialog */}
      <InventoryDetailDialog
        open={detailOpen}
        onClose={() => { setDetailOpen(false); setDetailItem(null); }}
        item={detailItem}
      />
    </div>
  );
};

export default Inventory;
