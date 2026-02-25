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
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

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
  outOfStockCount: number;
  pendingRequests: number;
  recentTransactions: any[];
  lowStockItems: { id: string; name: string; quantity: number; unit: string }[];
  totalStockValue: number;
  categoriesWithCount: CategoryWithCount[];
}

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [userName, setUserName] = useState('');
  const [stats, setStats] = useState<DashboardStats>({
    totalMaterials: 0,
    totalEmployees: 0,
    totalSites: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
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

  // Fetch user name from profiles
  useEffect(() => {
    const fetchUserName = async () => {
      if (!user) return;
      // First try metadata from signup
      const metaName = user.user_metadata?.full_name;
      if (metaName) { setUserName(metaName); return; }
      // Fallback to profiles table
      const { data } = await supabase.from('profiles').select('full_name, email').eq('id', user.id).maybeSingle();
      if (data?.full_name) setUserName(data.full_name);
      else if (data?.email) setUserName(data.email.split('@')[0]);
      else if (user.email) setUserName(user.email.split('@')[0]);
    };
    fetchUserName();
  }, [user]);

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
        let outOfStockCount = 0;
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

          if (qty === 0) {
            outOfStockCount++;
          } else if (qty <= 5) {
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
          outOfStockCount,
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
    <div className="space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tighter text-foreground">
            {getGreeting()}, <span className="text-primary italic">{userName || 'there'}!</span>
          </h1>
          <p className="text-muted-foreground font-medium mt-1">
            Here's what's happening with Orbit Engineering today.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-background/50 backdrop-blur-md p-2 rounded-2xl border shadow-sm">
          <Calendar className="h-4 w-4 text-primary" />
          <span className="text-sm font-bold">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} • {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}</span>
        </div>
      </div>

      {/* Stats Grid - Ultra Premium */}
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4 sm:gap-6">
        {[
          {
            title: "Total Items",
            value: stats.totalMaterials,
            icon: Package,
            color: "blue",
            subtitle: "Unique Materials",
            gradient: "from-blue-500/20 to-indigo-500/10",
            iconColor: "text-blue-600 dark:text-blue-400",
            borderColor: "border-blue-500/20",
            path: "/inventory"
          },
          {
            title: "Total Stock",
            value: stats.totalStockValue.toLocaleString(),
            icon: TrendingUp,
            color: "emerald",
            subtitle: "Total Units Available",
            gradient: "from-emerald-500/20 to-teal-500/10",
            iconColor: "text-emerald-600 dark:text-emerald-400",
            borderColor: "border-emerald-500/20",
            path: "/inventory?filter=in"
          },
          {
            title: "Low Stock",
            value: stats.lowStockCount,
            icon: AlertTriangle,
            color: "orange",
            subtitle: "Items Running Low",
            gradient: "from-orange-500/20 to-amber-500/10",
            iconColor: "text-orange-600 dark:text-orange-400",
            borderColor: "border-orange-500/30",
            alert: stats.lowStockCount > 0,
            path: "/inventory?filter=low"
          },
          {
            title: "Out of Stock",
            value: stats.outOfStockCount,
            icon: AlertTriangle,
            color: "destructive",
            subtitle: "Needs Immediate Action",
            gradient: "from-red-500/20 to-rose-500/10",
            iconColor: "text-red-600 dark:text-red-400",
            borderColor: "border-red-500/40",
            alert: stats.outOfStockCount > 0,
            path: "/inventory?filter=out"
          },
          {
            title: "Sites",
            value: stats.totalSites,
            icon: Building2,
            color: "purple",
            subtitle: "Active Locations",
            gradient: "from-purple-500/20 to-violet-500/10",
            iconColor: "text-purple-600 dark:text-purple-400",
            borderColor: "border-purple-500/20",
            path: "/sites"
          },
          {
            title: "Requests",
            value: stats.pendingRequests,
            icon: FileText,
            color: "indigo",
            subtitle: "Pending Approval",
            gradient: "from-indigo-500/20 to-blue-500/10",
            iconColor: "text-indigo-600 dark:text-indigo-400",
            borderColor: "border-indigo-500/20",
            alert: stats.pendingRequests > 0,
            path: "/material-requests"
          }
        ].map((stat, i) => (
          <div
            key={i}
            onClick={() => navigate(stat.path)}
            className={cn(
              "group relative overflow-hidden p-6 rounded-[32px] border-2 transition-all duration-500 hover:scale-[1.03] hover:shadow-[0_20px_50px_rgba(0,0,0,0.1)] bg-background/40 backdrop-blur-xl cursor-pointer",
              stat.borderColor,
              stat.alert && "shadow-[0_0_20px_rgba(239,68,68,0.1)] animate-pulse-subtle"
            )}
          >
            {/* Background Decorative Gradient */}
            <div className={cn("absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity duration-500", stat.gradient)} />

            {/* Abstract Background Icon */}
            <div className={cn("absolute -right-6 -bottom-6 opacity-[0.03] group-hover:opacity-[0.08] transition-all duration-700 group-hover:scale-110", stat.iconColor)}>
              <stat.icon className="h-32 w-32 rotate-12" />
            </div>

            <div className="flex flex-col gap-4 relative z-10">
              <div className={cn(
                "h-12 w-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:rotate-6 bg-white/10 dark:bg-black/20 backdrop-blur-md border border-white/20 dark:border-white/5",
                stat.iconColor
              )}>
                <stat.icon className="h-6 w-6" />
              </div>

              <div>
                <div className="flex items-baseline gap-1">
                  <h3 className="text-3xl font-black tracking-tighter leading-none group-hover:translate-x-1 transition-transform">{stat.value}</h3>
                </div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground/80 mt-2">{stat.title}</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <div className={cn("h-1 w-1 rounded-full", stat.alert ? "bg-red-500" : "bg-muted-foreground/30")} />
                  <p className="text-[10px] font-semibold text-muted-foreground/60">{stat.subtitle}</p>
                </div>
              </div>
            </div>

            {/* Hover Glow Effect */}
            <div className={cn(
              "absolute top-0 right-0 w-32 h-32 blur-[60px] rounded-full -translate-y-1/2 translate-x-1/2 opacity-0 group-hover:opacity-40 transition-opacity duration-700",
              stat.color === 'emerald' ? 'bg-emerald-500' :
                stat.color === 'orange' ? 'bg-orange-500' :
                  stat.color === 'destructive' ? 'bg-red-500' :
                    stat.color === 'blue' ? 'bg-blue-500' :
                      stat.color === 'purple' ? 'bg-purple-500' : 'bg-indigo-500'
            )} />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Recent Activity Card */}
          <Card className="rounded-[32px] border-none shadow-xl bg-background/40 backdrop-blur-md overflow-hidden">
            <CardHeader className="border-b bg-muted/20 pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <div className="h-6 w-1 rounded-full bg-primary" />
                  <CardTitle className="text-lg font-bold">Live Inventory Stream</CardTitle>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search live..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8 h-8 w-[160px] text-xs bg-muted/40 border-none rounded-lg focus-visible:ring-primary/30"
                    />
                  </div>
                  <Select value={actionFilter} onValueChange={setActionFilter}>
                    <SelectTrigger className="h-8 w-[110px] text-xs bg-muted/40 border-none rounded-lg">
                      <SelectValue placeholder="Action" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="all">All Stream</SelectItem>
                      <SelectItem value="inward">Inwards</SelectItem>
                      <SelectItem value="issue_employee">Empl Issued</SelectItem>
                      <SelectItem value="issue_site">Site Issued</SelectItem>
                      <SelectItem value="return">Returns</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {filteredTransactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground opacity-40">
                  <Clock className="h-10 w-10 mb-3" />
                  <p className="font-bold">Quiet on the floor today</p>
                </div>
              ) : (
                <div className="divide-y divide-border/30">
                  {filteredTransactions.slice(0, 10).map((tx) => {
                    const badge = getActionBadge(tx.action_type);
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between p-4 hover:bg-primary/5 transition-colors group cursor-default"
                      >
                        <div className="flex items-center gap-4">
                          <div className={cn("px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter border", badge.className)}>
                            {badge.label}
                          </div>
                          <div>
                            <p className="text-sm font-bold group-hover:text-primary transition-colors">{tx.material_name || 'Generic Material'}</p>
                            <p className="text-[11px] text-muted-foreground font-medium">
                              <span className="text-foreground/70">{tx.performed_by || 'Unknown'}</span>
                              <span className="mx-1.5 opacity-30">•</span>
                              Qty: <span className="font-bold text-foreground/80">{tx.quantity || '-'}</span>
                              {tx.employee_name && <><span className="mx-1.5 opacity-30">•</span><span>{tx.employee_name}</span></>}
                              {tx.site_name && <><span className="mx-1.5 opacity-30">•</span><span>{tx.site_name}</span></>}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-bold text-muted-foreground/60 flex items-center gap-1 justify-end uppercase">
                            <Clock className="h-3 w-3" />
                            {formatDistanceToNow(new Date(tx.created_at), { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="p-4 bg-muted/10 border-t">
                <Button
                  variant="ghost"
                  className="w-full text-xs font-bold text-primary hover:bg-primary/5"
                  onClick={() => navigate('/history')}
                >
                  Explore Complete Audit Logs →
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Quick Actions - Floating Power */}
          <Card className="rounded-[32px] border-none shadow-xl bg-gradient-to-br from-primary/10 to-transparent backdrop-blur-md overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold">Fast Commands</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 p-4">
              {[
                { label: 'Inward', icon: ArrowDownToLine, color: 'emerald', path: '/inward' },
                { label: 'Outward', icon: ArrowUpFromLine, color: 'orange', path: '/outward' },
                { label: 'New Req', icon: FileText, color: 'blue', path: '/material-requests/new' },
                { label: 'Inventory', icon: Package, color: 'purple', path: '/inventory' }
              ].map((btn, i) => (
                <Button
                  key={i}
                  variant="ghost"
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 h-auto py-5 rounded-2xl border transition-all hover:scale-105 active:scale-95 group shadow-sm",
                    `bg-${btn.color}-500/5 border-${btn.color}-500/20 hover:bg-${btn.color}-500/20 hover:border-${btn.color}-500/40`
                  )}
                  onClick={() => navigate(btn.path)}
                >
                  <btn.icon className={cn("h-6 w-6 transition-transform group-hover:-translate-y-1", `text-${btn.color}-600`)} />
                  <span className={cn("font-bold text-[11px] uppercase tracking-wider", `text-${btn.color}-700`)}>{btn.label}</span>
                </Button>
              ))}
            </CardContent>
          </Card>

          {/* Low Stock Alerts - Urgent Look */}
          {stats.lowStockItems.length > 0 && (
            <Card className="rounded-[32px] border-none shadow-xl bg-destructive/5 dark:bg-destructive/10 backdrop-blur-md overflow-hidden border-l-4 border-l-destructive">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-bold text-destructive flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 animate-pulse" />
                  Urgent Reorder
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 space-y-3">
                {stats.lowStockItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-background/50 border border-destructive/10 hover:border-destructive/30 transition-colors"
                  >
                    <p className="font-bold text-sm truncate pr-2">{item.name}</p>
                    <div className="flex flex-col items-end shrink-0">
                      <span className="text-xs font-black text-destructive">{item.quantity} {item.unit}</span>
                      <span className="text-[10px] text-muted-foreground uppercase opacity-60">Remaining</span>
                    </div>
                  </div>
                ))}
                <Button
                  variant="destructive"
                  size="sm"
                  className="w-full mt-2 rounded-xl font-bold uppercase tracking-tighter text-[10px]"
                  onClick={() => navigate('/inventory')}
                >
                  Manage Stock Levels
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Category Quick Switch */}
          <Card className="rounded-[32px] border-none shadow-xl bg-background/40 backdrop-blur-md">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold">Quick Categories</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="flex flex-wrap gap-2">
                {stats.categoriesWithCount.slice(0, 8).map((cat) => (
                  <Badge
                    key={cat.id}
                    variant="secondary"
                    className="px-3 py-1.5 rounded-full cursor-pointer hover:bg-primary hover:text-white transition-all font-bold text-[10px] uppercase tracking-widest border-none shadow-sm"
                    onClick={() => handleCategoryClick(cat.id, cat.name)}
                  >
                    {cat.name} ({cat.count})
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
