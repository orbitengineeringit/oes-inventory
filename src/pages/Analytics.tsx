import { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, AreaChart, Area, RadialBarChart, RadialBar,
  ComposedChart, Line
} from 'recharts';
import { SkeletonCards } from '@/components/ui/skeleton-table';
import {
  TrendingUp, TrendingDown, Package, ArrowDownToLine, ArrowUpFromLine, RotateCcw,
  BarChart3, PieChart as PieChartIcon, Activity, AlertTriangle, Users, MapPin,
  Truck, DollarSign, Layers, ShieldAlert, ArrowUpDown, Clock, Gauge
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, subDays, startOfMonth, endOfMonth, eachDayOfInterval, eachMonthOfInterval, differenceInDays } from 'date-fns';

// Extended color palette - 30 unique colors to avoid repetition
const EXTENDED_COLORS = [
  '#f97316', '#3b82f6', '#10b981', '#8b5cf6', '#ef4444',
  '#06b6d4', '#ec4899', '#f59e0b', '#6366f1', '#14b8a6',
  '#d946ef', '#84cc16', '#0ea5e9', '#e11d48', '#a855f7',
  '#22c55e', '#f43f5e', '#0891b2', '#c026d3', '#65a30d',
  '#7c3aed', '#059669', '#dc2626', '#2563eb', '#ca8a04',
  '#9333ea', '#16a34a', '#ea580c', '#4f46e5', '#0d9488',
];

const TOOLTIP_STYLE = {
  borderRadius: '12px',
  border: '1px solid hsl(var(--border))',
  background: 'hsl(var(--background))',
  fontSize: '12px',
  boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
};

const Analytics = () => {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('30');
  const [activeTab, setActiveTab] = useState('overview');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [txRes, matRes, catRes, invRes, siteRes, empRes, vendRes] = await Promise.all([
        supabase.from('material_transactions').select('*, materials(name, category_id, material_type, unit), sites(name), employees(name), vendors(name)').eq('is_cancelled', false).order('created_at', { ascending: false }),
        supabase.from('materials').select('*, categories(name)').eq('is_active', true),
        supabase.from('categories').select('*').eq('is_active', true),
        supabase.from('inventory').select('*, materials(name, category_id, min_stock, max_stock, reorder_level, unit, categories(name))'),
        supabase.from('sites').select('*').eq('is_active', true),
        supabase.from('employees').select('*, designations(name)').eq('is_active', true),
        supabase.from('vendors').select('*').eq('is_active', true),
      ]);
      setTransactions(txRes.data || []);
      setMaterials(matRes.data || []);
      setCategories(catRes.data || []);
      setInventory(invRes.data || []);
      setSites(siteRes.data || []);
      setEmployees(empRes.data || []);
      setVendors(vendRes.data || []);
    } catch (error) {
      console.error('Analytics fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  const days = parseInt(period);
  const cutoff = useMemo(() => subDays(new Date(), days), [days]);

  const filteredTransactions = useMemo(() =>
    transactions.filter(tx => new Date(tx.created_at) >= cutoff),
    [transactions, cutoff]
  );

  // ── Summary Stats ──
  const stats = useMemo(() => {
    const inwardTxs = filteredTransactions.filter(tx => tx.transaction_type === 'inward');
    const outwardTxs = filteredTransactions.filter(tx => ['issue_employee', 'issue_site', 'outward'].includes(tx.transaction_type));
    const returnTxs = filteredTransactions.filter(tx => tx.transaction_type === 'return');
    const transferTxs = filteredTransactions.filter(tx => tx.transaction_type === 'transfer');

    const totalInward = inwardTxs.reduce((s, tx) => s + (tx.quantity || 0), 0);
    const totalOutward = outwardTxs.reduce((s, tx) => s + (tx.quantity || 0), 0);
    const totalReturns = returnTxs.reduce((s, tx) => s + (tx.quantity || 0), 0);
    const totalStock = inventory.reduce((s, inv) => s + (inv.quantity || 0), 0);
    const totalValue = inwardTxs.reduce((s, tx) => s + ((tx.quantity || 0) * (tx.rate || 0)), 0);
    const avgDaily = days > 0 ? Math.round(filteredTransactions.length / days) : 0;
    const netFlow = totalInward + totalReturns - totalOutward;

    return {
      totalInward, totalOutward, totalReturns, totalStock, totalValue,
      inwardCount: inwardTxs.length, outwardCount: outwardTxs.length,
      returnCount: returnTxs.length, transferCount: transferTxs.length,
      avgDaily, netFlow, totalTransactions: filteredTransactions.length,
      uniqueMaterials: new Set(filteredTransactions.map(tx => tx.material_id)).size,
    };
  }, [filteredTransactions, inventory, days]);

  // ── Trend Data ──
  const trendData = useMemo(() => {
    const start = cutoff;
    const end = new Date();
    if (days <= 60) {
      return eachDayOfInterval({ start, end }).map(day => {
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
      return eachMonthOfInterval({ start, end }).map(month => {
        const ms = startOfMonth(month); const me = endOfMonth(month);
        const mTxs = filteredTransactions.filter(tx => { const d = new Date(tx.created_at); return d >= ms && d <= me; });
        return {
          date: format(month, 'MMM yy'),
          inward: mTxs.filter(tx => tx.transaction_type === 'inward').reduce((s, tx) => s + (tx.quantity || 0), 0),
          outward: mTxs.filter(tx => ['issue_employee', 'issue_site', 'outward'].includes(tx.transaction_type)).reduce((s, tx) => s + (tx.quantity || 0), 0),
          returns: mTxs.filter(tx => tx.transaction_type === 'return').reduce((s, tx) => s + (tx.quantity || 0), 0),
        };
      });
    }
  }, [filteredTransactions, cutoff, days]);

  // ── Category Distribution (unique colors per category) ──
  const categoryData = useMemo(() => {
    const catMap: Record<string, number> = {};
    inventory.forEach(inv => {
      const catName = inv.materials?.categories?.name || 'Uncategorized';
      catMap[catName] = (catMap[catName] || 0) + (inv.quantity || 0);
    });
    return Object.entries(catMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [inventory]);

  // ── Top Materials ──
  const topMaterials = useMemo(() => {
    const matMap: Record<string, { name: string; inward: number; outward: number; returns: number }> = {};
    filteredTransactions.forEach(tx => {
      const name = tx.materials?.name || 'Unknown';
      if (!matMap[name]) matMap[name] = { name, inward: 0, outward: 0, returns: 0 };
      if (tx.transaction_type === 'inward') matMap[name].inward += tx.quantity || 0;
      if (['issue_employee', 'issue_site', 'outward'].includes(tx.transaction_type)) matMap[name].outward += tx.quantity || 0;
      if (tx.transaction_type === 'return') matMap[name].returns += tx.quantity || 0;
    });
    return Object.values(matMap).sort((a, b) => (b.inward + b.outward + b.returns) - (a.inward + a.outward + a.returns)).slice(0, 12);
  }, [filteredTransactions]);

  // ── Site Distribution ──
  const siteData = useMemo(() => {
    const siteMap: Record<string, { sent: number; returned: number }> = {};
    filteredTransactions.forEach(tx => {
      if (tx.issue_to_site_id && ['issue_site', 'outward'].includes(tx.transaction_type)) {
        const name = tx.sites?.name || 'Unknown';
        if (!siteMap[name]) siteMap[name] = { sent: 0, returned: 0 };
        siteMap[name].sent += tx.quantity || 0;
      }
      if (tx.transaction_type === 'return' && tx.issue_to_site_id) {
        const name = tx.sites?.name || 'Unknown';
        if (!siteMap[name]) siteMap[name] = { sent: 0, returned: 0 };
        siteMap[name].returned += tx.quantity || 0;
      }
    });
    return Object.entries(siteMap)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.sent - a.sent)
      .slice(0, 10);
  }, [filteredTransactions]);

  // ── Material Type Distribution ──
  const materialTypeData = useMemo(() => {
    const typeMap: Record<string, number> = {};
    materials.forEach(m => { typeMap[m.material_type || 'material'] = (typeMap[m.material_type || 'material'] || 0) + 1; });
    return Object.entries(typeMap).filter(([, v]) => v > 0).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1), value
    }));
  }, [materials]);

  // ── Low Stock Alerts ──
  const lowStockItems = useMemo(() => {
    return inventory
      .filter(inv => {
        const reorder = inv.materials?.reorder_level || inv.materials?.min_stock || 0;
        return reorder > 0 && (inv.quantity || 0) <= reorder;
      })
      .map(inv => ({
        name: inv.materials?.name || 'Unknown',
        category: inv.materials?.categories?.name || '-',
        current: inv.quantity || 0,
        reorder: inv.materials?.reorder_level || inv.materials?.min_stock || 0,
        max: inv.materials?.max_stock || 100,
        unit: inv.materials?.unit || 'pcs',
        percentage: Math.round(((inv.quantity || 0) / (inv.materials?.max_stock || 100)) * 100),
      }))
      .sort((a, b) => a.percentage - b.percentage);
  }, [inventory]);

  // ── Vendor Analysis ──
  const vendorData = useMemo(() => {
    const vMap: Record<string, { name: string; transactions: number; totalQty: number; totalValue: number }> = {};
    filteredTransactions.filter(tx => tx.transaction_type === 'inward' && tx.vendor_id).forEach(tx => {
      const name = tx.vendors?.name || 'Unknown';
      if (!vMap[name]) vMap[name] = { name, transactions: 0, totalQty: 0, totalValue: 0 };
      vMap[name].transactions++;
      vMap[name].totalQty += tx.quantity || 0;
      vMap[name].totalValue += (tx.quantity || 0) * (tx.rate || 0);
    });
    return Object.values(vMap).sort((a, b) => b.totalValue - a.totalValue).slice(0, 10);
  }, [filteredTransactions]);

  // ── Employee Issuance ──
  const employeeData = useMemo(() => {
    const empMap: Record<string, { name: string; issued: number; returned: number; pending: number }> = {};
    filteredTransactions.forEach(tx => {
      if (tx.issue_to_employee_id && tx.transaction_type === 'issue_employee') {
        const name = tx.employees?.name || 'Unknown';
        if (!empMap[name]) empMap[name] = { name, issued: 0, returned: 0, pending: 0 };
        empMap[name].issued += tx.quantity || 0;
      }
    });
    filteredTransactions.forEach(tx => {
      if (tx.transaction_type === 'return' && tx.issue_to_employee_id) {
        const name = tx.employees?.name || 'Unknown';
        if (empMap[name]) empMap[name].returned += tx.quantity || 0;
      }
    });
    Object.values(empMap).forEach(emp => { emp.pending = emp.issued - emp.returned; });
    return Object.values(empMap).sort((a, b) => b.issued - a.issued).slice(0, 10);
  }, [filteredTransactions]);

  // ── Transaction Type Breakdown ──
  const txTypeData = useMemo(() => {
    const typeMap: Record<string, number> = {};
    filteredTransactions.forEach(tx => {
      const label = tx.transaction_type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
      typeMap[label] = (typeMap[label] || 0) + 1;
    });
    return Object.entries(typeMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filteredTransactions]);

  // ── Inward Value Trend ──
  const valueTrend = useMemo(() => {
    const start = cutoff;
    const end = new Date();
    const months = eachMonthOfInterval({ start, end });
    return months.map(month => {
      const ms = startOfMonth(month); const me = endOfMonth(month);
      const mTxs = filteredTransactions.filter(tx => {
        const d = new Date(tx.created_at);
        return tx.transaction_type === 'inward' && d >= ms && d <= me;
      });
      return {
        date: format(month, 'MMM yy'),
        value: mTxs.reduce((s, tx) => s + ((tx.quantity || 0) * (tx.rate || 0)), 0),
        count: mTxs.length,
      };
    });
  }, [filteredTransactions, cutoff]);

  // ── Stock Utilization (overstocked / understocked) ──
  const stockHealth = useMemo(() => {
    let ok = 0, low = 0, critical = 0, over = 0;
    inventory.forEach(inv => {
      const qty = inv.quantity || 0;
      const min = inv.materials?.min_stock || 0;
      const max = inv.materials?.max_stock || 100;
      const reorder = inv.materials?.reorder_level || min;
      if (qty <= 0) critical++;
      else if (qty <= reorder) low++;
      else if (qty > max) over++;
      else ok++;
    });
    return [
      { name: 'Healthy', value: ok, fill: '#10b981' },
      { name: 'Low Stock', value: low, fill: '#f59e0b' },
      { name: 'Critical', value: critical, fill: '#ef4444' },
      { name: 'Overstocked', value: over, fill: '#3b82f6' },
    ].filter(d => d.value > 0);
  }, [inventory]);

  if (loading) {
    return (
      <>
        <PageHeader title="Analytics & Reports" description="Detailed data analysis" />
        <SkeletonCards count={6} />
      </>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title="Analytics & Reports" description="Comprehensive inventory data analysis & insights" className="pb-0 mb-0" />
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

      {/* Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto">
          <TabsTrigger value="overview" className="gap-1.5 text-xs sm:text-sm">
            <Activity className="h-3.5 w-3.5" /> Overview
          </TabsTrigger>
          <TabsTrigger value="inventory" className="gap-1.5 text-xs sm:text-sm">
            <Package className="h-3.5 w-3.5" /> Inventory
          </TabsTrigger>
          <TabsTrigger value="operations" className="gap-1.5 text-xs sm:text-sm">
            <ArrowUpDown className="h-3.5 w-3.5" /> Operations
          </TabsTrigger>
          <TabsTrigger value="financial" className="gap-1.5 text-xs sm:text-sm">
            <DollarSign className="h-3.5 w-3.5" /> Financial
          </TabsTrigger>
        </TabsList>

        {/* ══════════════════ OVERVIEW TAB ══════════════════ */}
        <TabsContent value="overview" className="space-y-6 mt-4">
          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Inward', value: stats.totalInward.toLocaleString(), sub: `${stats.inwardCount} entries`, icon: ArrowDownToLine, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
              { label: 'Total Outward', value: stats.totalOutward.toLocaleString(), sub: `${stats.outwardCount} entries`, icon: ArrowUpFromLine, color: 'text-orange-600', bg: 'bg-orange-500/10' },
              { label: 'Returns', value: stats.totalReturns.toLocaleString(), sub: `${stats.returnCount} entries`, icon: RotateCcw, color: 'text-blue-600', bg: 'bg-blue-500/10' },
              { label: 'Current Stock', value: stats.totalStock.toLocaleString(), sub: 'Total units', icon: Package, color: 'text-purple-600', bg: 'bg-purple-500/10' },
              { label: 'Net Flow', value: (stats.netFlow >= 0 ? '+' : '') + stats.netFlow.toLocaleString(), sub: stats.netFlow >= 0 ? 'Stock growing' : 'Stock shrinking', icon: stats.netFlow >= 0 ? TrendingUp : TrendingDown, color: stats.netFlow >= 0 ? 'text-emerald-600' : 'text-red-600', bg: stats.netFlow >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10' },
              { label: 'Avg Daily', value: stats.avgDaily.toString(), sub: 'Transactions/day', icon: Clock, color: 'text-indigo-600', bg: 'bg-indigo-500/10' },
            ].map((stat, i) => (
              <Card key={i} className="border-none shadow-md bg-background/60 backdrop-blur-md">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground truncate">{stat.label}</p>
                      <p className="text-xl font-black tracking-tight mt-0.5">{stat.value}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{stat.sub}</p>
                    </div>
                    <div className={cn("p-2 rounded-xl shrink-0", stat.bg)}>
                      <stat.icon className={cn("h-4 w-4", stat.color)} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Movement Trends */}
          <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-lg">Movement Trends</CardTitle>
                  <CardDescription className="text-xs">Inward, outward & return quantities over time</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[300px] sm:h-[340px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="inG" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="outG" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="retG" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area type="monotone" dataKey="inward" name="Inward" stroke="#10b981" fill="url(#inG)" strokeWidth={2} />
                    <Area type="monotone" dataKey="outward" name="Outward" stroke="#f97316" fill="url(#outG)" strokeWidth={2} />
                    <Area type="monotone" dataKey="returns" name="Returns" stroke="#3b82f6" fill="url(#retG)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Transaction Type & Stock Health */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Transaction Type Breakdown */}
            <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-lg">Transaction Breakdown</CardTitle>
                    <CardDescription className="text-xs">{stats.totalTransactions} total transactions</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-2 sm:px-6">
                <div className="flex flex-col items-center">
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={txTypeData} cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={2} dataKey="value" stroke="none">
                          {txTypeData.map((_, idx) => (
                            <Cell key={idx} fill={EXTENDED_COLORS[idx % EXTENDED_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-1 px-1">
                    {txTypeData.map((entry, idx) => (
                      <div key={entry.name} className="flex items-center gap-1.5 text-[10px] sm:text-xs text-muted-foreground">
                        <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: EXTENDED_COLORS[idx % EXTENDED_COLORS.length] }} />
                        <span className="truncate">{entry.name} ({entry.value})</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Stock Health */}
            <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Gauge className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-lg">Stock Health Overview</CardTitle>
                    <CardDescription className="text-xs">{inventory.length} items tracked</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-2 sm:px-6">
                <div className="flex flex-col items-center">
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={stockHealth} cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={2} dataKey="value" stroke="none">
                          {stockHealth.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 mt-1">
                    {stockHealth.map(entry => (
                      <div key={entry.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: entry.fill }} />
                        <span>{entry.name}: {entry.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ══════════════════ INVENTORY TAB ══════════════════ */}
        <TabsContent value="inventory" className="space-y-6 mt-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
              <CardContent className="p-4">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Total Items</p>
                <p className="text-2xl font-black mt-0.5">{materials.length}</p>
                <p className="text-[10px] text-muted-foreground">Active materials</p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
              <CardContent className="p-4">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Categories</p>
                <p className="text-2xl font-black mt-0.5">{categories.length}</p>
                <p className="text-[10px] text-muted-foreground">Active categories</p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
              <CardContent className="p-4 flex items-start gap-2">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Low Stock</p>
                  <p className="text-2xl font-black mt-0.5 text-amber-600">{lowStockItems.length}</p>
                  <p className="text-[10px] text-muted-foreground">Below reorder</p>
                </div>
                {lowStockItems.length > 0 && <AlertTriangle className="h-4 w-4 text-amber-500 mt-1 shrink-0" />}
              </CardContent>
            </Card>
            <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
              <CardContent className="p-4">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Items Moved</p>
                <p className="text-2xl font-black mt-0.5">{stats.uniqueMaterials}</p>
                <p className="text-[10px] text-muted-foreground">In selected period</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Category Distribution - FIXED: stroke="none" removes white lines, unique colors */}
            <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <PieChartIcon className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-lg">Stock by Category</CardTitle>
                    <CardDescription className="text-xs">{categoryData.length} categories</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-2 sm:px-6">
                {categoryData.length === 0 ? (
                  <p className="text-center text-muted-foreground py-10">No inventory data</p>
                ) : (
                  <div className="flex flex-col items-center">
                    <div className="h-[260px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={categoryData} cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={1} dataKey="value" stroke="none">
                            {categoryData.map((_, idx) => (
                              <Cell key={idx} fill={EXTENDED_COLORS[idx % EXTENDED_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={TOOLTIP_STYLE} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2 px-1 max-h-[120px] overflow-y-auto">
                      {categoryData.map((entry, idx) => (
                        <div key={entry.name} className="flex items-center gap-1.5 text-[10px] sm:text-xs text-muted-foreground">
                          <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: EXTENDED_COLORS[idx % EXTENDED_COLORS.length] }} />
                          <span className="truncate max-w-[120px]">{entry.name} ({entry.value})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Material Type Breakdown */}
            <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <PieChartIcon className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-lg">Material Type Breakdown</CardTitle>
                    <CardDescription className="text-xs">Material vs Accessory vs Tool</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-2 sm:px-6">
                <div className="flex flex-col items-center">
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={materialTypeData} cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={2} dataKey="value" stroke="none">
                          {materialTypeData.map((_, idx) => (
                            <Cell key={idx} fill={EXTENDED_COLORS[idx % EXTENDED_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 mt-2">
                    {materialTypeData.map((entry, idx) => (
                      <div key={entry.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: EXTENDED_COLORS[idx % EXTENDED_COLORS.length] }} />
                        <span>{entry.name}: {entry.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Low Stock Alert Table */}
          {lowStockItems.length > 0 && (
            <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-amber-500" />
                  <div>
                    <CardTitle className="text-lg">Low Stock Alerts</CardTitle>
                    <CardDescription className="text-xs">{lowStockItems.length} items need attention</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-0 sm:px-6">
                <div className="max-h-[320px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Material</TableHead>
                        <TableHead className="text-xs">Category</TableHead>
                        <TableHead className="text-xs text-center">Current</TableHead>
                        <TableHead className="text-xs text-center">Reorder</TableHead>
                        <TableHead className="text-xs text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lowStockItems.slice(0, 15).map((item, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-xs font-medium py-2">{item.name}</TableCell>
                          <TableCell className="text-xs text-muted-foreground py-2">{item.category}</TableCell>
                          <TableCell className="text-xs text-center py-2 font-mono">{item.current} {item.unit}</TableCell>
                          <TableCell className="text-xs text-center py-2 font-mono">{item.reorder} {item.unit}</TableCell>
                          <TableCell className="text-center py-2">
                            <Badge variant={item.current === 0 ? 'destructive' : 'secondary'} className="text-[10px]">
                              {item.current === 0 ? 'Out of Stock' : 'Low'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Top Materials by Movement */}
          <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-lg">Top Materials by Movement</CardTitle>
                  <CardDescription className="text-xs">Most active materials in selected period</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-1 sm:px-6">
              {topMaterials.length === 0 ? (
                <p className="text-center text-muted-foreground py-10">No transactions in this period</p>
              ) : (
                <div className="h-[360px] w-full overflow-x-auto overflow-y-hidden">
                  <div className="min-w-[500px] h-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={topMaterials} layout="vertical" margin={{ left: 10, right: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                        <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="inward" name="Inward" fill="#10b981" radius={[0, 4, 4, 0]} />
                        <Bar dataKey="outward" name="Outward" fill="#f97316" radius={[0, 4, 4, 0]} />
                        <Bar dataKey="returns" name="Returns" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════ OPERATIONS TAB ══════════════════ */}
        <TabsContent value="operations" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Site-wise Distribution */}
            <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-lg">Site-wise Dispatch</CardTitle>
                    <CardDescription className="text-xs">Materials sent vs returned per site</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-1 sm:px-6">
                {siteData.length === 0 ? (
                  <p className="text-center text-muted-foreground py-10">No site dispatches</p>
                ) : (
                  <div className="h-[320px] w-full overflow-x-auto overflow-y-hidden">
                    <div className="min-w-[400px] h-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={siteData} margin={{ left: 10, right: 10, bottom: 30 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="name" tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" angle={-35} textAnchor="end" height={60} interval={0} />
                          <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                          <Tooltip contentStyle={TOOLTIP_STYLE} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="sent" name="Sent" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="returned" name="Returned" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Employee Issuance */}
            <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-lg">Employee Material Usage</CardTitle>
                    <CardDescription className="text-xs">Issued, returned & pending quantities</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-1 sm:px-6">
                {employeeData.length === 0 ? (
                  <p className="text-center text-muted-foreground py-10">No employee issuances</p>
                ) : (
                  <div className="h-[320px] w-full overflow-x-auto overflow-y-hidden">
                    <div className="min-w-[400px] h-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={employeeData} layout="vertical" margin={{ left: 10, right: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                          <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                          <Tooltip contentStyle={TOOLTIP_STYLE} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="issued" name="Issued" fill="#f97316" radius={[0, 4, 4, 0]} />
                          <Bar dataKey="returned" name="Returned" fill="#10b981" radius={[0, 4, 4, 0]} />
                          <Bar dataKey="pending" name="Pending" fill="#ef4444" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Vendor Analysis Table */}
          <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-lg">Vendor Analysis</CardTitle>
                  <CardDescription className="text-xs">Top vendors by purchase volume</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-0 sm:px-6">
              {vendorData.length === 0 ? (
                <p className="text-center text-muted-foreground py-10">No vendor data in this period</p>
              ) : (
                <div className="max-h-[320px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">#</TableHead>
                        <TableHead className="text-xs">Vendor</TableHead>
                        <TableHead className="text-xs text-center">Transactions</TableHead>
                        <TableHead className="text-xs text-center">Total Qty</TableHead>
                        <TableHead className="text-xs text-right">Total Value</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {vendorData.map((v, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-xs py-2 font-mono text-muted-foreground">{i + 1}</TableCell>
                          <TableCell className="text-xs font-medium py-2">{v.name}</TableCell>
                          <TableCell className="text-xs text-center py-2">{v.transactions}</TableCell>
                          <TableCell className="text-xs text-center py-2 font-mono">{v.totalQty.toLocaleString()}</TableCell>
                          <TableCell className="text-xs text-right py-2 font-mono">₹{v.totalValue.toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════ FINANCIAL TAB ══════════════════ */}
        <TabsContent value="financial" className="space-y-6 mt-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
              <CardContent className="p-4">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Total Purchase Value</p>
                <p className="text-xl font-black mt-0.5">₹{stats.totalValue.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground">In selected period</p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
              <CardContent className="p-4">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Avg Per Entry</p>
                <p className="text-xl font-black mt-0.5">₹{stats.inwardCount > 0 ? Math.round(stats.totalValue / stats.inwardCount).toLocaleString() : '0'}</p>
                <p className="text-[10px] text-muted-foreground">Per inward entry</p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
              <CardContent className="p-4">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Vendors Used</p>
                <p className="text-xl font-black mt-0.5">{vendorData.length}</p>
                <p className="text-[10px] text-muted-foreground">Active in period</p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
              <CardContent className="p-4">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Top Vendor</p>
                <p className="text-lg font-black mt-0.5 truncate">{vendorData[0]?.name || '-'}</p>
                <p className="text-[10px] text-muted-foreground">{vendorData[0] ? `₹${vendorData[0].totalValue.toLocaleString()}` : 'No data'}</p>
              </CardContent>
            </Card>
          </div>

          {/* Purchase Value Trend */}
          <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-lg">Purchase Value Trend</CardTitle>
                  <CardDescription className="text-xs">Monthly inward purchase values</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {valueTrend.length === 0 ? (
                <p className="text-center text-muted-foreground py-10">No purchase data</p>
              ) : (
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={valueTrend}>
                      <defs>
                        <linearGradient id="valG" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis yAxisId="left" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number, name: string) => [name === 'value' ? `₹${value.toLocaleString()}` : value, name === 'value' ? 'Value' : 'Entries']} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Area yAxisId="left" type="monotone" dataKey="value" name="Value" stroke="#6366f1" fill="url(#valG)" strokeWidth={2} />
                      <Line yAxisId="right" type="monotone" dataKey="count" name="Entries" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Vendor Purchase Comparison */}
          <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-lg">Vendor Purchase Comparison</CardTitle>
                  <CardDescription className="text-xs">Quantity & value comparison across vendors</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-1 sm:px-6">
              {vendorData.length === 0 ? (
                <p className="text-center text-muted-foreground py-10">No vendor data</p>
              ) : (
                <div className="h-[320px] w-full overflow-x-auto overflow-y-hidden">
                  <div className="min-w-[400px] h-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={vendorData} margin={{ left: 10, right: 10, bottom: 30 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="name" tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" angle={-35} textAnchor="end" height={60} interval={0} />
                        <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="totalQty" name="Quantity" fill="#10b981" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="transactions" name="Entries" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Analytics;
