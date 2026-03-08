import { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, AreaChart, Area } from 'recharts';
import { SkeletonCards } from '@/components/ui/skeleton-table';
import { TrendingUp, TrendingDown, Package, ArrowDownToLine, ArrowUpFromLine, RotateCcw, BarChart3, PieChart as PieChartIcon, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, subDays, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, eachMonthOfInterval } from 'date-fns';

const COLORS = ['#f97316', '#3b82f6', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899', '#f59e0b', '#6366f1', '#14b8a6'];

const Analytics = () => {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('30');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [sites, setSites] = useState<any[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [txRes, matRes, catRes, invRes, siteRes] = await Promise.all([
        supabase.from('material_transactions').select('*, materials(name, category_id, material_type), sites(name), employees(name)').eq('is_cancelled', false).order('created_at', { ascending: false }),
        supabase.from('materials').select('*, categories(name)').eq('is_active', true),
        supabase.from('categories').select('*').eq('is_active', true),
        supabase.from('inventory').select('*, materials(name, category_id)'),
        supabase.from('sites').select('*').eq('is_active', true),
      ]);
      setTransactions(txRes.data || []);
      setMaterials(matRes.data || []);
      setCategories(catRes.data || []);
      setInventory(invRes.data || []);
      setSites(siteRes.data || []);
    } catch (error) {
      console.error('Analytics fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    const days = parseInt(period);
    const cutoff = subDays(new Date(), days);
    return transactions.filter(tx => new Date(tx.created_at) >= cutoff);
  }, [transactions, period]);

  // Summary stats
  const stats = useMemo(() => {
    const inwardTxs = filteredTransactions.filter(tx => tx.transaction_type === 'inward');
    const outwardTxs = filteredTransactions.filter(tx => ['issue_employee', 'issue_site', 'outward'].includes(tx.transaction_type));
    const returnTxs = filteredTransactions.filter(tx => tx.transaction_type === 'return');
    
    const totalInward = inwardTxs.reduce((sum, tx) => sum + (tx.quantity || 0), 0);
    const totalOutward = outwardTxs.reduce((sum, tx) => sum + (tx.quantity || 0), 0);
    const totalReturns = returnTxs.reduce((sum, tx) => sum + (tx.quantity || 0), 0);
    const totalStock = inventory.reduce((sum, inv) => sum + (inv.quantity || 0), 0);
    const totalValue = inwardTxs.reduce((sum, tx) => sum + ((tx.quantity || 0) * (tx.rate || 0)), 0);
    
    return { totalInward, totalOutward, totalReturns, totalStock, totalValue, inwardCount: inwardTxs.length, outwardCount: outwardTxs.length, returnCount: returnTxs.length };
  }, [filteredTransactions, inventory]);

  // Trend data (daily)
  const trendData = useMemo(() => {
    const days = parseInt(period);
    const start = subDays(new Date(), days);
    const end = new Date();
    
    if (days <= 60) {
      const allDays = eachDayOfInterval({ start, end });
      return allDays.map(day => {
        const dayStr = format(day, 'yyyy-MM-dd');
        const dayTxs = filteredTransactions.filter(tx => format(new Date(tx.created_at), 'yyyy-MM-dd') === dayStr);
        return {
          date: format(day, 'dd MMM'),
          inward: dayTxs.filter(tx => tx.transaction_type === 'inward').reduce((s, tx) => s + (tx.quantity || 0), 0),
          outward: dayTxs.filter(tx => ['issue_employee', 'issue_site', 'outward'].includes(tx.transaction_type)).reduce((s, tx) => s + (tx.quantity || 0), 0),
          returns: dayTxs.filter(tx => tx.transaction_type === 'return').reduce((s, tx) => s + (tx.quantity || 0), 0),
        };
      });
    } else {
      const months = eachMonthOfInterval({ start, end });
      return months.map(month => {
        const monthStart = startOfMonth(month);
        const monthEnd = endOfMonth(month);
        const monthTxs = filteredTransactions.filter(tx => {
          const d = new Date(tx.created_at);
          return d >= monthStart && d <= monthEnd;
        });
        return {
          date: format(month, 'MMM yy'),
          inward: monthTxs.filter(tx => tx.transaction_type === 'inward').reduce((s, tx) => s + (tx.quantity || 0), 0),
          outward: monthTxs.filter(tx => ['issue_employee', 'issue_site', 'outward'].includes(tx.transaction_type)).reduce((s, tx) => s + (tx.quantity || 0), 0),
          returns: monthTxs.filter(tx => tx.transaction_type === 'return').reduce((s, tx) => s + (tx.quantity || 0), 0),
        };
      });
    }
  }, [filteredTransactions, period]);

  // Category distribution
  const categoryData = useMemo(() => {
    const catMap: Record<string, number> = {};
    inventory.forEach(inv => {
      const mat = materials.find(m => m.id === inv.material_id);
      const catName = mat?.categories?.name || 'Uncategorized';
      catMap[catName] = (catMap[catName] || 0) + (inv.quantity || 0);
    });
    return Object.entries(catMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);
  }, [inventory, materials]);

  // Top materials by movement
  const topMaterials = useMemo(() => {
    const matMap: Record<string, { name: string; inward: number; outward: number }> = {};
    filteredTransactions.forEach(tx => {
      const name = tx.materials?.name || 'Unknown';
      if (!matMap[name]) matMap[name] = { name, inward: 0, outward: 0 };
      if (tx.transaction_type === 'inward') matMap[name].inward += tx.quantity || 0;
      if (['issue_employee', 'issue_site', 'outward'].includes(tx.transaction_type)) matMap[name].outward += tx.quantity || 0;
    });
    return Object.values(matMap).sort((a, b) => (b.inward + b.outward) - (a.inward + a.outward)).slice(0, 8);
  }, [filteredTransactions]);

  // Site-wise distribution
  const siteData = useMemo(() => {
    const siteMap: Record<string, number> = {};
    filteredTransactions.filter(tx => tx.issue_to_site_id && ['issue_site', 'outward'].includes(tx.transaction_type)).forEach(tx => {
      const siteName = tx.sites?.name || 'Unknown';
      siteMap[siteName] = (siteMap[siteName] || 0) + (tx.quantity || 0);
    });
    return Object.entries(siteMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [filteredTransactions]);

  // Material type distribution
  const materialTypeData = useMemo(() => {
    const typeMap: Record<string, number> = { material: 0, accessory: 0, tool: 0 };
    materials.forEach(m => {
      typeMap[m.material_type || 'material']++;
    });
    return Object.entries(typeMap).filter(([, v]) => v > 0).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      value
    }));
  }, [materials]);

  if (loading) {
    return (
      <>
        <PageHeader title="Analytics" description="Data analysis and insights" />
        <SkeletonCards count={4} />
      </>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title="Analytics & Reports" description="Complete data analysis of your inventory movements" className="pb-0 mb-0" />
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 Days</SelectItem>
            <SelectItem value="30">Last 30 Days</SelectItem>
            <SelectItem value="90">Last 3 Months</SelectItem>
            <SelectItem value="180">Last 6 Months</SelectItem>
            <SelectItem value="365">Last 1 Year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Inward', value: stats.totalInward.toLocaleString(), count: `${stats.inwardCount} entries`, icon: ArrowDownToLine, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
          { label: 'Total Outward', value: stats.totalOutward.toLocaleString(), count: `${stats.outwardCount} entries`, icon: ArrowUpFromLine, color: 'text-orange-600', bg: 'bg-orange-500/10' },
          { label: 'Total Returns', value: stats.totalReturns.toLocaleString(), count: `${stats.returnCount} entries`, icon: RotateCcw, color: 'text-blue-600', bg: 'bg-blue-500/10' },
          { label: 'Current Stock', value: stats.totalStock.toLocaleString(), count: 'Total units', icon: Package, color: 'text-purple-600', bg: 'bg-purple-500/10' },
          { label: 'Inward Value', value: `₹${stats.totalValue.toLocaleString()}`, count: 'Purchase value', icon: TrendingUp, color: 'text-indigo-600', bg: 'bg-indigo-500/10' },
        ].map((stat, i) => (
          <Card key={i} className="border-none shadow-md bg-background/60 backdrop-blur-md">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{stat.label}</p>
                  <p className="text-2xl font-black tracking-tight mt-1">{stat.value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{stat.count}</p>
                </div>
                <div className={cn("p-2.5 rounded-xl", stat.bg)}>
                  <stat.icon className={cn("h-5 w-5", stat.color)} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Trend Chart */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Movement Trends</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="inwardGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="outwardGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="returnGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--background))' }} />
                <Legend />
                <Area type="monotone" dataKey="inward" name="Inward" stroke="#10b981" fill="url(#inwardGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="outward" name="Outward" stroke="#f97316" fill="url(#outwardGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="returns" name="Returns" stroke="#3b82f6" fill="url(#returnGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Distribution Pie */}
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <PieChartIcon className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Stock by Category</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            {categoryData.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No inventory data</p>
            ) : (
              <div className="flex flex-col items-center">
                <div className="h-[220px] sm:h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={categoryData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                        {categoryData.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--background))', fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2 px-1">
                  {categoryData.map((entry, idx) => (
                    <div key={entry.name} className="flex items-center gap-1.5 text-[10px] sm:text-xs text-muted-foreground">
                      <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                      <span className="truncate max-w-[100px] sm:max-w-[140px]">{entry.name} ({entry.value})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Material Type Distribution */}
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <PieChartIcon className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Material Type Breakdown</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            {materialTypeData.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No data</p>
            ) : (
              <div className="flex flex-col items-center">
                <div className="h-[220px] sm:h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={materialTypeData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                        {materialTypeData.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--background))', fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 mt-2">
                  {materialTypeData.map((entry, idx) => (
                    <div key={entry.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                      <span>{entry.name}: {entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Materials Bar Chart */}
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Top Materials by Movement</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-1 sm:px-6">
            {topMaterials.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No transactions in this period</p>
            ) : (
              <div className="h-[300px] sm:h-[320px] w-full overflow-x-auto overflow-y-hidden">
                <div className="min-w-[400px] h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topMaterials} layout="vertical" margin={{ left: 10, right: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--background))', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="inward" name="Inward" fill="#10b981" radius={[0, 4, 4, 0]} />
                      <Bar dataKey="outward" name="Outward" fill="#f97316" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Site-wise Distribution */}
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Materials Sent to Sites</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-1 sm:px-6">
            {siteData.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No site dispatches in this period</p>
            ) : (
              <div className="h-[300px] sm:h-[320px] w-full overflow-x-auto overflow-y-hidden">
                <div className="min-w-[400px] h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={siteData} margin={{ left: 10, right: 10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" angle={-35} textAnchor="end" height={60} interval={0} />
                      <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--background))', fontSize: '12px' }} />
                      <Bar dataKey="value" name="Qty Sent" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Analytics;
