import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { SkeletonCards, SkeletonTimeline } from '@/components/ui/skeleton-table';
import { CategoryIcon } from '@/components/ui/category-icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import {
  Package,
  Users,
  Building2,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Clock,
  Loader2,
  Search,
  Filter,
  FileText,
  TrendingUp,
  Calendar
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface CategoryWithCount {
  id: string;
  name: string;
  count: number;
  totalStock: number;
}

interface DashboardStats {
  totalMaterials: number;
  totalEmployees: number;
  totalSites: number;
  lowStockCount: number;
  pendingRequests: number;
  recentTransactions: any[];
  lowStockItems: { id: string; name: string; quantity: number; unit: string }[];
  totalStockValue: number;
  categoriesWithCount: CategoryWithCount[];
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    totalMaterials: 0,
    totalEmployees: 0,
    totalSites: 0,
    lowStockCount: 0,
    pendingRequests: 0,
    recentTransactions: [],
    lowStockItems: [],
    totalStockValue: 0,
    categoriesWithCount: []
  });
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [materialsRes, employeesRes, sitesRes, historyRes, inventoryRes, categoriesRes, requestsRes] = await Promise.all([
          supabase.from('materials').select('id', { count: 'exact' }).eq('is_active', true),
          supabase.from('employees').select('id', { count: 'exact' }).eq('is_active', true),
          supabase.from('sites').select('id', { count: 'exact' }).eq('is_active', true),
          supabase.from('material_history')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50),
          supabase.from('materials')
            .select('id, name, unit, category_id, inventory(quantity)')
            .eq('is_active', true),
          supabase.from('categories').select('*').eq('is_active', true),
          supabase.from('material_requests')
            .select('id', { count: 'exact' })
            .in('status', ['submitted', 'quotation_pending', 'quotation_added', 'owner_approved', 'payment_pending'])
        ]);

        // Calculate stock quantities and identify low stock items
        const materialsWithStock = (inventoryRes.data || []) as any[];
        const categories = (categoriesRes.data || []) as any[];
        
        let totalStock = 0;
        const lowStock: { id: string; name: string; quantity: number; unit: string }[] = [];
        const categoryStockMap: Record<string, { count: number; totalStock: number }> = {};

        // Initialize category map
        categories.forEach(cat => {
          categoryStockMap[cat.id] = { count: 0, totalStock: 0 };
        });

        materialsWithStock.forEach((material) => {
          const qty = material.inventory?.reduce((sum: number, inv: any) => sum + (inv.quantity || 0), 0) || 0;
          totalStock += qty;
          
          // Track by category
          if (material.category_id && categoryStockMap[material.category_id]) {
            categoryStockMap[material.category_id].count++;
            categoryStockMap[material.category_id].totalStock += qty;
          }
          
          if (qty <= 5) {
            lowStock.push({
              id: material.id,
              name: material.name,
              quantity: qty,
              unit: material.unit || 'pcs'
            });
          }
        });

        // Build categories with count
        const categoriesWithCount: CategoryWithCount[] = categories.map(cat => ({
          id: cat.id,
          name: cat.name,
          count: categoryStockMap[cat.id]?.count || 0,
          totalStock: categoryStockMap[cat.id]?.totalStock || 0
        })).filter(c => c.count > 0).sort((a, b) => b.totalStock - a.totalStock);

        // Sort by quantity (lowest first)
        lowStock.sort((a, b) => a.quantity - b.quantity);

        setStats({
          totalMaterials: materialsRes.count || 0,
          totalEmployees: employeesRes.count || 0,
          totalSites: sitesRes.count || 0,
          lowStockCount: lowStock.length,
          pendingRequests: requestsRes.count || 0,
          recentTransactions: historyRes.data || [],
          lowStockItems: lowStock.slice(0, 5),
          totalStockValue: totalStock,
          categoriesWithCount
        });
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  // Filter recent transactions
  const filteredTransactions = stats.recentTransactions.filter((tx) => {
    // Search filter
    const matchesSearch = !searchTerm || 
      tx.material_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.performed_by?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.employee_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.site_name?.toLowerCase().includes(searchTerm.toLowerCase());

    // Date filter
    let matchesDate = true;
    if (dateFilter !== 'all') {
      const txDate = new Date(tx.created_at);
      const now = new Date();
      if (dateFilter === 'today') {
        matchesDate = txDate.toDateString() === now.toDateString();
      } else if (dateFilter === 'week') {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        matchesDate = txDate >= weekAgo;
      } else if (dateFilter === 'month') {
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        matchesDate = txDate >= monthAgo;
      }
    }

    // Action filter
    const matchesAction = actionFilter === 'all' || tx.action_type === actionFilter;

    return matchesSearch && matchesDate && matchesAction;
  });

  const getActionBadge = (actionType: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      inward: { label: 'Inward', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
      outward: { label: 'Outward', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
      issue_employee: { label: 'Issued', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
      issue_site: { label: 'Site Issue', className: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
      return: { label: 'Returned', className: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
      edit: { label: 'Edited', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' },
    };
    return variants[actionType] || { label: actionType, className: '' };
  };

  const handleCategoryClick = (categoryId: string, categoryName: string) => {
    // Navigate to inventory filtered by category
    navigate(`/inventory?category=${categoryId}`);
  };

  if (loading) {
    return (
      <>
        <PageHeader title="Dashboard" description="Overview of your inventory and materials" />
        <div className="space-y-6">
          <SkeletonCards count={6} />
          <SkeletonCards count={4} />
          <SkeletonTimeline count={4} />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Overview of your inventory and materials"
      />

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4 mb-6 sm:mb-8">
        <StatCard
          title="Materials"
          value={stats.totalMaterials}
          icon={Package}
          subtitle="Active"
        />
        <StatCard
          title="Stock"
          value={stats.totalStockValue.toLocaleString()}
          icon={TrendingUp}
          subtitle="Units"
        />
        <StatCard
          title="Sites"
          value={stats.totalSites}
          icon={Building2}
          subtitle="Active"
        />
        <StatCard
          title="Employees"
          value={stats.totalEmployees}
          icon={Users}
          subtitle="Members"
        />
        <StatCard
          title="Pending"
          value={stats.pendingRequests}
          icon={FileText}
          subtitle="Requests"
          iconClassName={stats.pendingRequests > 0 ? "bg-orange-500/10" : ""}
        />
        <StatCard
          title="Low Stock"
          value={stats.lowStockCount}
          icon={AlertTriangle}
          subtitle="Reorder"
          iconClassName={stats.lowStockCount > 0 ? "bg-destructive/10" : "bg-green-500/10"}
        />
      </div>

      {/* Category Cards - Click to see history */}
      {stats.categoriesWithCount.length > 0 && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Package className="h-5 w-5" />
              Inventory by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2 sm:gap-3">
              {stats.categoriesWithCount.slice(0, 12).map((cat) => (
                  <div
                    key={cat.id}
                    onClick={() => handleCategoryClick(cat.id, cat.name)}
                    className="p-4 rounded-xl border bg-card hover:bg-accent hover:border-primary/40 hover:shadow-lg cursor-pointer transition-all duration-300 group"
                  >
                    <div className="flex items-center gap-2.5 mb-3">
                      <CategoryIcon categoryName={cat.name} size="md" />
                      <p className="font-semibold text-sm truncate group-hover:text-primary transition-colors">{cat.name}</p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold tracking-tight">{cat.count}</span>
                      <span className="text-xs text-muted-foreground font-medium">items</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 font-medium">
                      {cat.totalStock.toLocaleString()} units in stock
                    </p>
                  </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Low Stock Alerts Section */}
      {stats.lowStockItems.length > 0 && (
        <Card className="mb-6 border-destructive/20 bg-destructive/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Low Stock Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {stats.lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-background border border-destructive/20"
                >
                  <div>
                    <p className="font-medium text-sm">{item.name}</p>
                  </div>
                  <Badge variant="destructive" className="text-xs">
                    {item.quantity} {item.unit}
                  </Badge>
                </div>
              ))}
            </div>
            <Button
              variant="link"
              className="mt-4 p-0 h-auto text-primary"
              onClick={() => navigate('/inventory')}
            >
              View all inventory →
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Recently Issued Items */}
      {stats.recentTransactions.filter(t => ['issue_employee', 'issue_site', 'outward'].includes(t.action_type)).length > 0 && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <ArrowUpFromLine className="h-5 w-5" />
              Recently Issued Items
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.recentTransactions
                .filter(t => ['issue_employee', 'issue_site', 'outward'].includes(t.action_type))
                .slice(0, 5)
                .map((tx) => {
                  const badge = getActionBadge(tx.action_type);
                  return (
                    <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg border">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className={badge.className}>{badge.label}</Badge>
                        <div>
                          <p className="text-sm font-medium">{tx.material_name || 'Material'}</p>
                          <p className="text-xs text-muted-foreground">
                            Qty: {tx.quantity} • {tx.employee_name || tx.site_name || '-'}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(tx.created_at), { addSuffix: true })}
                      </span>
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="flex items-center justify-start gap-3 h-auto p-4 bg-green-500/10 hover:bg-green-500/20 border-green-500/20"
              onClick={() => navigate('/inward')}
            >
              <ArrowDownToLine className="h-5 w-5 text-green-600" />
              <span className="font-medium text-green-700">New Inward</span>
            </Button>
            <Button
              variant="outline"
              className="flex items-center justify-start gap-3 h-auto p-4 bg-orange-500/10 hover:bg-orange-500/20 border-orange-500/20"
              onClick={() => navigate('/outward')}
            >
              <ArrowUpFromLine className="h-5 w-5 text-orange-600" />
              <span className="font-medium text-orange-700">New Outward</span>
            </Button>
            <Button
              variant="outline"
              className="flex items-center justify-start gap-3 h-auto p-4 bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/20"
              onClick={() => navigate('/material-requests/new')}
            >
              <FileText className="h-5 w-5 text-blue-600" />
              <span className="font-medium text-blue-700">New Request</span>
            </Button>
            <Button
              variant="outline"
              className="flex items-center justify-start gap-3 h-auto p-4 bg-purple-500/10 hover:bg-purple-500/20 border-purple-500/20"
              onClick={() => navigate('/materials')}
            >
              <Package className="h-5 w-5 text-purple-600" />
              <span className="font-medium text-purple-700">Add Material</span>
            </Button>
          </CardContent>
        </Card>

        {/* Recent Activity with Filters */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <CardTitle className="text-lg">Recent Activity</CardTitle>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 h-8 w-[140px]"
                  />
                </div>
                <Select value={dateFilter} onValueChange={setDateFilter}>
                  <SelectTrigger className="h-8 w-[100px]">
                    <Calendar className="h-4 w-4 mr-1" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All time</SelectItem>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="week">This week</SelectItem>
                    <SelectItem value="month">This month</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={actionFilter} onValueChange={setActionFilter}>
                  <SelectTrigger className="h-8 w-[110px]">
                    <Filter className="h-4 w-4 mr-1" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All actions</SelectItem>
                    <SelectItem value="inward">Inward</SelectItem>
                    <SelectItem value="issue_employee">To Employee</SelectItem>
                    <SelectItem value="issue_site">To Site</SelectItem>
                    <SelectItem value="return">Return</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <Clock className="h-8 w-8 mb-2" />
                <p>No activity found</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {filteredTransactions.slice(0, 15).map((tx) => {
                  const badge = getActionBadge(tx.action_type);
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between py-2 border-b border-border last:border-0"
                    >
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className={badge.className}>
                          {badge.label}
                        </Badge>
                        <div>
                          <p className="text-sm font-medium">{tx.material_name || 'Material'}</p>
                          <p className="text-xs text-muted-foreground">
                            {tx.performed_by || 'System'} • Qty: {tx.quantity || '-'}
                            {tx.employee_name && ` • ${tx.employee_name}`}
                            {tx.site_name && ` • ${tx.site_name}`}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDistanceToNow(new Date(tx.created_at), { addSuffix: true })}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <Button
              variant="link"
              className="mt-4 p-0 h-auto text-primary"
              onClick={() => navigate('/history')}
            >
              View full history →
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
};

export default Dashboard;
