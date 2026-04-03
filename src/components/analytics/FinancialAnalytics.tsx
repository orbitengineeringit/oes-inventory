import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, ComposedChart, Line, Area, AreaChart,
  Treemap, Scatter, ScatterChart, ZAxis
} from 'recharts';
import {
  IndianRupee, TrendingUp, TrendingDown, Truck, PieChart as PieChartIcon,
  BarChart3, Layers, ArrowUpRight, ArrowDownRight, Wallet, Receipt,
  Target, ExternalLink, Package, Calculator, Activity
} from 'lucide-react';
import { format, eachMonthOfInterval, startOfMonth, endOfMonth } from 'date-fns';
import { cn } from '@/lib/utils';

const EXTENDED_COLORS = [
  '#f97316', '#3b82f6', '#10b981', '#8b5cf6', '#ef4444',
  '#06b6d4', '#ec4899', '#f59e0b', '#6366f1', '#14b8a6',
  '#d946ef', '#84cc16', '#0ea5e9', '#e11d48', '#a855f7',
  '#22c55e', '#f43f5e', '#0891b2', '#c026d3', '#65a30d',
];

const TOOLTIP_STYLE = {
  borderRadius: '12px',
  border: '1px solid hsl(var(--border))',
  background: 'hsl(var(--background))',
  fontSize: '12px',
  boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
};

type DrillDownState = {
  open: boolean;
  title: string;
  description: string;
  data: any[];
  columns: { key: string; label: string; render?: (value: any, row: any) => React.ReactNode }[];
};

interface FinancialAnalyticsProps {
  transactions: any[];
  inventory: any[];
  vendors: any[];
  categories: any[];
  materials: any[];
  cutoff: Date;
  setDrill: (drill: DrillDownState) => void;
}

const ClickHint = () => (
  <span className="inline-flex items-center gap-0.5 text-[9px] text-muted-foreground/60 ml-1">
    <ExternalLink className="h-2.5 w-2.5" /> Click for details
  </span>
);

const FinancialAnalytics = ({ transactions, inventory, vendors, categories, materials, cutoff, setDrill }: FinancialAnalyticsProps) => {

  const filteredTxs = useMemo(() =>
    transactions.filter(tx => new Date(tx.created_at) >= cutoff && !tx.is_cancelled),
    [transactions, cutoff]
  );

  const inwardTxs = useMemo(() => filteredTxs.filter(tx => tx.transaction_type === 'inward'), [filteredTxs]);
  const outwardTxs = useMemo(() => filteredTxs.filter(tx => ['issue_employee', 'issue_site', 'outward'].includes(tx.transaction_type)), [filteredTxs]);

  // ── Summary Stats ──
  const stats = useMemo(() => {
    const totalPurchase = inwardTxs.reduce((s, tx) => s + ((tx.quantity || 0) * (tx.rate || 0)), 0);
    const avgPerEntry = inwardTxs.length > 0 ? totalPurchase / inwardTxs.length : 0;
    const totalUnitsIn = inwardTxs.reduce((s, tx) => s + (tx.quantity || 0), 0);
    const avgCostPerUnit = totalUnitsIn > 0 ? totalPurchase / totalUnitsIn : 0;
    const vendorsUsed = new Set(inwardTxs.filter(tx => tx.vendor_id).map(tx => tx.vendor_id)).size;
    const topVendor = (() => {
      const vMap: Record<string, number> = {};
      inwardTxs.forEach(tx => { const n = tx.vendors?.name || 'Unknown'; vMap[n] = (vMap[n] || 0) + (tx.quantity || 0) * (tx.rate || 0); });
      const sorted = Object.entries(vMap).sort(([, a], [, b]) => b - a);
      return sorted[0] || ['N/A', 0];
    })();

    // Inventory valuation
    const inventoryValue = inventory.reduce((s, inv) => {
      const matTxs = transactions.filter(tx => tx.material_id === inv.material_id && tx.transaction_type === 'inward' && tx.rate);
      const lastRate = matTxs.length > 0 ? matTxs.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0]?.rate || 0 : 0;
      return s + (inv.quantity || 0) * lastRate;
    }, 0);

    // MoM growth
    const now = new Date();
    const thisMonth = inwardTxs.filter(tx => {
      const d = new Date(tx.created_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).reduce((s, tx) => s + (tx.quantity || 0) * (tx.rate || 0), 0);
    const lastMonth = inwardTxs.filter(tx => {
      const d = new Date(tx.created_at);
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return d.getMonth() === lm.getMonth() && d.getFullYear() === lm.getFullYear();
    }).reduce((s, tx) => s + (tx.quantity || 0) * (tx.rate || 0), 0);
    const momGrowth = lastMonth > 0 ? ((thisMonth - lastMonth) / lastMonth) * 100 : 0;

    return { totalPurchase, avgPerEntry, avgCostPerUnit, vendorsUsed, topVendor, inventoryValue, momGrowth, thisMonth, lastMonth };
  }, [inwardTxs, inventory, transactions]);

  // ── Monthly Spending with Cumulative ──
  const monthlySpending = useMemo(() => {
    const start = cutoff;
    const end = new Date();
    const months = eachMonthOfInterval({ start, end });
    let cumulative = 0;
    return months.map(month => {
      const ms = startOfMonth(month);
      const me = endOfMonth(month);
      const mTxs = inwardTxs.filter(tx => { const d = new Date(tx.created_at); return d >= ms && d <= me; });
      const value = mTxs.reduce((s, tx) => s + ((tx.quantity || 0) * (tx.rate || 0)), 0);
      const entries = mTxs.length;
      const units = mTxs.reduce((s, tx) => s + (tx.quantity || 0), 0);
      cumulative += value;
      return { date: format(month, 'MMM yy'), value, entries, units, cumulative, avgRate: units > 0 ? Math.round(value / units) : 0 };
    });
  }, [inwardTxs, cutoff]);

  // ── Cost by Category ──
  const costByCategory = useMemo(() => {
    const catMap: Record<string, { name: string; value: number; qty: number; entries: number }> = {};
    inwardTxs.forEach(tx => {
      const catId = tx.materials?.category_id;
      const cat = categories.find((c: any) => c.id === catId);
      const catName = cat?.name || 'Uncategorized';
      if (!catMap[catName]) catMap[catName] = { name: catName, value: 0, qty: 0, entries: 0 };
      catMap[catName].value += (tx.quantity || 0) * (tx.rate || 0);
      catMap[catName].qty += tx.quantity || 0;
      catMap[catName].entries++;
    });
    return Object.values(catMap).sort((a, b) => b.value - a.value);
  }, [inwardTxs, categories]);

  // ── Vendor Spend Share ──
  const vendorSpend = useMemo(() => {
    const vMap: Record<string, { name: string; value: number; orders: number; qty: number; avgRate: number }> = {};
    inwardTxs.filter(tx => tx.vendor_id).forEach(tx => {
      const name = tx.vendors?.name || 'Unknown';
      if (!vMap[name]) vMap[name] = { name, value: 0, orders: 0, qty: 0, avgRate: 0 };
      vMap[name].value += (tx.quantity || 0) * (tx.rate || 0);
      vMap[name].orders++;
      vMap[name].qty += tx.quantity || 0;
    });
    Object.values(vMap).forEach(v => { v.avgRate = v.qty > 0 ? Math.round(v.value / v.qty) : 0; });
    return Object.values(vMap).sort((a, b) => b.value - a.value);
  }, [inwardTxs]);

  // ── Material Rate Trends (top 5 most purchased materials) ──
  const materialRateTrends = useMemo(() => {
    const matMap: Record<string, { name: string; total: number }> = {};
    inwardTxs.filter(tx => tx.rate).forEach(tx => {
      const name = tx.materials?.name || 'Unknown';
      matMap[name] = { name, total: (matMap[name]?.total || 0) + (tx.quantity || 0) * (tx.rate || 0) };
    });
    const topMats = Object.values(matMap).sort((a, b) => b.total - a.total).slice(0, 5).map(m => m.name);

    const months = eachMonthOfInterval({ start: cutoff, end: new Date() });
    return months.map(month => {
      const ms = startOfMonth(month);
      const me = endOfMonth(month);
      const row: Record<string, any> = { date: format(month, 'MMM yy') };
      topMats.forEach(matName => {
        const mTxs = inwardTxs.filter(tx => {
          const d = new Date(tx.created_at);
          return tx.materials?.name === matName && tx.rate && d >= ms && d <= me;
        });
        const avgRate = mTxs.length > 0 ? mTxs.reduce((s, tx) => s + tx.rate, 0) / mTxs.length : null;
        row[matName] = avgRate ? Math.round(avgRate * 100) / 100 : null;
      });
      return row;
    });
  }, [inwardTxs, cutoff]);

  const topMaterialNames = useMemo(() => {
    const matMap: Record<string, number> = {};
    inwardTxs.filter(tx => tx.rate).forEach(tx => {
      const name = tx.materials?.name || 'Unknown';
      matMap[name] = (matMap[name] || 0) + (tx.quantity || 0) * (tx.rate || 0);
    });
    return Object.entries(matMap).sort(([, a], [, b]) => b - a).slice(0, 5).map(([name]) => name);
  }, [inwardTxs]);

  // ── Cost per Material Type ──
  const costByType = useMemo(() => {
    const typeMap: Record<string, { name: string; value: number; qty: number }> = {};
    inwardTxs.forEach(tx => {
      const type = tx.materials?.material_type || 'material';
      const label = type.charAt(0).toUpperCase() + type.slice(1).replace(/_/g, ' ');
      if (!typeMap[label]) typeMap[label] = { name: label, value: 0, qty: 0 };
      typeMap[label].value += (tx.quantity || 0) * (tx.rate || 0);
      typeMap[label].qty += tx.quantity || 0;
    });
    return Object.values(typeMap).sort((a, b) => b.value - a.value);
  }, [inwardTxs]);

  // ── High Value Transactions ──
  const highValueTxs = useMemo(() => {
    return [...inwardTxs]
      .filter(tx => tx.rate)
      .sort((a, b) => ((b.quantity || 0) * (b.rate || 0)) - ((a.quantity || 0) * (a.rate || 0)))
      .slice(0, 15)
      .map(tx => ({
        date: format(new Date(tx.created_at), 'dd MMM yyyy'),
        material: tx.materials?.name || '-',
        vendor: tx.vendors?.name || '-',
        qty: tx.quantity || 0,
        rate: tx.rate || 0,
        total: (tx.quantity || 0) * (tx.rate || 0),
        invoice: tx.invoice_number || '-',
        unit: tx.materials?.unit || 'pcs',
      }));
  }, [inwardTxs]);

  // ── Outward Cost (materials issued at last known rate) ──
  const outwardCost = useMemo(() => {
    const rateMap: Record<string, number> = {};
    transactions.filter(tx => tx.transaction_type === 'inward' && tx.rate).forEach(tx => {
      rateMap[tx.material_id] = tx.rate;
    });
    return outwardTxs.reduce((s, tx) => s + (tx.quantity || 0) * (rateMap[tx.material_id] || 0), 0);
  }, [outwardTxs, transactions]);

  // ── Drill Helpers ──
  const openCategoryCostDrill = (categoryName?: string) => {
    const filtered = inwardTxs.filter(tx => {
      if (!categoryName) return true;
      const catId = tx.materials?.category_id;
      const cat = categories.find((c: any) => c.id === catId);
      return (cat?.name || 'Uncategorized') === categoryName;
    });
    setDrill({
      open: true,
      title: categoryName ? `Category Cost: ${categoryName}` : 'All Category Purchases',
      description: `${filtered.length} entries | ₹${filtered.reduce((s, tx) => s + (tx.quantity || 0) * (tx.rate || 0), 0).toLocaleString()} total`,
      data: filtered.slice(0, 100).map(tx => ({
        date: format(new Date(tx.created_at), 'dd MMM yyyy'),
        material: tx.materials?.name || '-',
        vendor: tx.vendors?.name || '-',
        qty: tx.quantity || 0,
        rate: `₹${(tx.rate || 0).toLocaleString()}`,
        total: `₹${((tx.quantity || 0) * (tx.rate || 0)).toLocaleString()}`,
        invoice: tx.invoice_number || '-',
      })),
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'vendor', label: 'Vendor' },
        { key: 'qty', label: 'Qty', render: (v: number) => <span className="font-mono">{v}</span> },
        { key: 'rate', label: 'Rate', render: (v: string) => <span className="font-mono text-emerald-600">{v}</span> },
        { key: 'total', label: 'Total', render: (v: string) => <span className="font-mono font-semibold">{v}</span> },
        { key: 'invoice', label: 'Invoice' },
      ],
    });
  };

  const openVendorSpendDrill = (vendorName?: string) => {
    const filtered = inwardTxs.filter(tx => !vendorName || tx.vendors?.name === vendorName);
    setDrill({
      open: true,
      title: vendorName ? `Vendor Spend: ${vendorName}` : 'All Vendor Spending',
      description: `${filtered.length} entries | ₹${filtered.reduce((s, tx) => s + (tx.quantity || 0) * (tx.rate || 0), 0).toLocaleString()} total`,
      data: filtered.slice(0, 100).map(tx => ({
        date: format(new Date(tx.created_at), 'dd MMM yyyy'),
        material: tx.materials?.name || '-',
        category: (() => { const cat = categories.find((c: any) => c.id === tx.materials?.category_id); return cat?.name || '-'; })(),
        qty: tx.quantity || 0,
        rate: `₹${(tx.rate || 0).toLocaleString()}`,
        total: `₹${((tx.quantity || 0) * (tx.rate || 0)).toLocaleString()}`,
        vendor: tx.vendors?.name || '-',
      })),
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'category', label: 'Category' },
        { key: 'qty', label: 'Qty', render: (v: number) => <span className="font-mono">{v}</span> },
        { key: 'rate', label: 'Rate', render: (v: string) => <span className="font-mono text-emerald-600">{v}</span> },
        { key: 'total', label: 'Total', render: (v: string) => <span className="font-mono font-semibold">{v}</span> },
        { key: 'vendor', label: 'Vendor' },
      ],
    });
  };

  const openMonthDrill = (monthLabel?: string) => {
    const filtered = monthLabel
      ? inwardTxs.filter(tx => format(new Date(tx.created_at), 'MMM yy') === monthLabel)
      : inwardTxs;
    setDrill({
      open: true,
      title: monthLabel ? `Purchases: ${monthLabel}` : 'All Purchases',
      description: `${filtered.length} entries | ₹${filtered.reduce((s, tx) => s + (tx.quantity || 0) * (tx.rate || 0), 0).toLocaleString()} total`,
      data: filtered.slice(0, 100).map(tx => ({
        date: format(new Date(tx.created_at), 'dd MMM yyyy'),
        material: tx.materials?.name || '-',
        vendor: tx.vendors?.name || '-',
        qty: tx.quantity || 0,
        unit: tx.materials?.unit || 'pcs',
        rate: `₹${(tx.rate || 0).toLocaleString()}`,
        total: `₹${((tx.quantity || 0) * (tx.rate || 0)).toLocaleString()}`,
      })),
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'vendor', label: 'Vendor' },
        { key: 'qty', label: 'Qty', render: (v: number, row: any) => <span className="font-mono">{v} {row.unit}</span> },
        { key: 'rate', label: 'Rate', render: (v: string) => <span className="font-mono text-emerald-600">{v}</span> },
        { key: 'total', label: 'Total', render: (v: string) => <span className="font-mono font-semibold">{v}</span> },
      ],
    });
  };

  const openHighValueDrill = () => {
    setDrill({
      open: true,
      title: 'High Value Transactions',
      description: `Top ${highValueTxs.length} transactions by total value`,
      data: highValueTxs.map(tx => ({
        ...tx,
        rate: `₹${tx.rate.toLocaleString()}`,
        total: `₹${tx.total.toLocaleString()}`,
      })),
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'vendor', label: 'Vendor' },
        { key: 'qty', label: 'Qty', render: (v: number, row: any) => <span className="font-mono">{v} {row.unit}</span> },
        { key: 'rate', label: 'Rate', render: (v: string) => <span className="font-mono text-emerald-600">{v}</span> },
        { key: 'total', label: 'Total', render: (v: string) => <span className="font-mono font-bold text-primary">{v}</span> },
        { key: 'invoice', label: 'Invoice' },
      ],
    });
  };

  const openTypeCostDrill = (typeName?: string) => {
    const typeKey = typeName?.toLowerCase().replace(/ /g, '_');
    const filtered = inwardTxs.filter(tx => !typeKey || tx.materials?.material_type === typeKey);
    setDrill({
      open: true,
      title: typeName ? `${typeName} Cost Analysis` : 'All Type Costs',
      description: `${filtered.length} entries | ₹${filtered.reduce((s, tx) => s + (tx.quantity || 0) * (tx.rate || 0), 0).toLocaleString()}`,
      data: filtered.slice(0, 100).map(tx => ({
        date: format(new Date(tx.created_at), 'dd MMM yyyy'),
        material: tx.materials?.name || '-',
        type: tx.materials?.material_type || '-',
        vendor: tx.vendors?.name || '-',
        qty: tx.quantity || 0,
        rate: `₹${(tx.rate || 0).toLocaleString()}`,
        total: `₹${((tx.quantity || 0) * (tx.rate || 0)).toLocaleString()}`,
      })),
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'type', label: 'Type', render: (v: string) => <Badge variant="outline" className="text-[10px] capitalize">{v}</Badge> },
        { key: 'vendor', label: 'Vendor' },
        { key: 'qty', label: 'Qty', render: (v: number) => <span className="font-mono">{v}</span> },
        { key: 'rate', label: 'Rate', render: (v: string) => <span className="font-mono text-emerald-600">{v}</span> },
        { key: 'total', label: 'Total', render: (v: string) => <span className="font-mono font-semibold">{v}</span> },
      ],
    });
  };

  const formatCurrency = (v: number) => {
    if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
    if (v >= 1000) return `₹${(v / 1000).toFixed(1)}K`;
    return `₹${Math.round(v).toLocaleString()}`;
  };

  return (
    <div className="space-y-6 mt-4">
      {/* ── KPI Summary Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Total Spend', value: formatCurrency(stats.totalPurchase), icon: Wallet, color: 'text-emerald-600', bg: 'bg-emerald-500/10', click: () => openMonthDrill() },
          { label: 'Inventory Value', value: formatCurrency(stats.inventoryValue), icon: Package, color: 'text-blue-600', bg: 'bg-blue-500/10', click: () => openCategoryCostDrill() },
          { label: 'Outward Cost', value: formatCurrency(outwardCost), icon: ArrowUpRight, color: 'text-orange-600', bg: 'bg-orange-500/10', click: () => openMonthDrill() },
          { label: 'Avg/Entry', value: formatCurrency(stats.avgPerEntry), icon: Calculator, color: 'text-purple-600', bg: 'bg-purple-500/10', click: () => openMonthDrill() },
          { label: 'Avg Cost/Unit', value: formatCurrency(stats.avgCostPerUnit), icon: Receipt, color: 'text-cyan-600', bg: 'bg-cyan-500/10', click: () => openMonthDrill() },
          { label: 'Vendors', value: stats.vendorsUsed.toString(), icon: Truck, color: 'text-indigo-600', bg: 'bg-indigo-500/10', click: () => openVendorSpendDrill() },
          { label: 'This Month', value: formatCurrency(stats.thisMonth), icon: Activity, color: 'text-rose-600', bg: 'bg-rose-500/10', click: () => openMonthDrill(format(new Date(), 'MMM yy')) },
          { label: 'MoM Growth', value: `${stats.momGrowth >= 0 ? '+' : ''}${stats.momGrowth.toFixed(1)}%`, icon: stats.momGrowth >= 0 ? TrendingUp : TrendingDown, color: stats.momGrowth >= 0 ? 'text-emerald-600' : 'text-red-600', bg: stats.momGrowth >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10', click: () => openMonthDrill() },
        ].map((stat, i) => (
          <Card
            key={i}
            className="border-none shadow-md bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all duration-200"
            onClick={stat.click}
          >
            <CardContent className="p-3">
              <div className="flex items-start justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[8px] font-bold uppercase tracking-widest text-muted-foreground truncate">{stat.label}</p>
                  <p className="text-lg font-black tracking-tight mt-0.5">{stat.value}</p>
                </div>
                <div className={cn("p-1.5 rounded-lg shrink-0", stat.bg)}>
                  <stat.icon className={cn("h-3.5 w-3.5", stat.color)} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Monthly Spending + Cumulative ── */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Monthly Spending & Cumulative Trend <ClickHint /></CardTitle>
              <CardDescription className="text-xs">Purchase value with running total — click any bar for details</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {monthlySpending.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">No purchase data</p>
          ) : (
            <>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={monthlySpending}>
                    <defs>
                      <linearGradient id="spendG" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => formatCurrency(v)} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => formatCurrency(v)} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number, name: string) => [
                      `₹${value.toLocaleString()}`,
                      name === 'value' ? 'Monthly Spend' : name === 'cumulative' ? 'Cumulative' : name
                    ]} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar yAxisId="left" dataKey="value" name="Monthly Spend" fill="#6366f1" radius={[4, 4, 0, 0]}
                      onClick={(data) => openMonthDrill(data.date)} className="cursor-pointer" />
                    <Line yAxisId="right" type="monotone" dataKey="cumulative" name="Cumulative" stroke="#f97316" strokeWidth={2.5} dot={{ r: 3, fill: '#f97316' }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              {/* Monthly summary chips */}
              <div className="flex flex-wrap gap-2 mt-3">
                {monthlySpending.filter(m => m.value > 0).map((m, i) => (
                  <div key={i}
                    className="bg-muted/40 rounded-lg px-3 py-1.5 text-center cursor-pointer hover:bg-muted/70 transition-colors"
                    onClick={() => openMonthDrill(m.date)}
                  >
                    <p className="text-[9px] font-bold uppercase text-muted-foreground">{m.date}</p>
                    <p className="text-sm font-black">{formatCurrency(m.value)}</p>
                    <p className="text-[9px] text-muted-foreground">{m.entries} entries · {m.units} units</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Row: Cost by Category + Vendor Spend Share ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cost by Category */}
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-xl transition-shadow"
          onClick={() => openCategoryCostDrill()}>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Cost by Category <ClickHint /></CardTitle>
                <CardDescription className="text-xs">Where your money is going — click a slice for details</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            {costByCategory.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No data</p>
            ) : (
              <div className="flex flex-col items-center">
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={costByCategory} cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={2} dataKey="value" stroke="none"
                        onClick={(_, idx) => { const e = costByCategory[idx]; if (e) openCategoryCostDrill(e.name); }}>
                        {costByCategory.map((_, idx) => (
                          <Cell key={idx} fill={EXTENDED_COLORS[idx % EXTENDED_COLORS.length]} className="cursor-pointer hover:opacity-80 transition-opacity" />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number) => [`₹${value.toLocaleString()}`, 'Cost']} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2 px-1 max-h-[100px] overflow-y-auto">
                  {costByCategory.map((entry, idx) => (
                    <div key={entry.name}
                      className="flex items-center gap-1.5 text-[10px] sm:text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                      onClick={(e) => { e.stopPropagation(); openCategoryCostDrill(entry.name); }}
                    >
                      <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: EXTENDED_COLORS[idx % EXTENDED_COLORS.length] }} />
                      <span className="truncate max-w-[130px]">{entry.name} ({formatCurrency(entry.value)})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Vendor Spend Share */}
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-xl transition-shadow"
          onClick={() => openVendorSpendDrill()}>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <PieChartIcon className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Vendor Spend Distribution <ClickHint /></CardTitle>
                <CardDescription className="text-xs">Spending concentration across vendors</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            {vendorSpend.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No vendor data</p>
            ) : (
              <div className="flex flex-col items-center">
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={vendorSpend} cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={2} dataKey="value" stroke="none"
                        onClick={(_, idx) => { const e = vendorSpend[idx]; if (e) openVendorSpendDrill(e.name); }}>
                        {vendorSpend.map((_, idx) => (
                          <Cell key={idx} fill={EXTENDED_COLORS[idx % EXTENDED_COLORS.length]} className="cursor-pointer hover:opacity-80 transition-opacity" />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number) => [`₹${value.toLocaleString()}`, 'Spend']} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2 px-1 max-h-[100px] overflow-y-auto">
                  {vendorSpend.map((entry, idx) => (
                    <div key={entry.name}
                      className="flex items-center gap-1.5 text-[10px] sm:text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                      onClick={(e) => { e.stopPropagation(); openVendorSpendDrill(entry.name); }}
                    >
                      <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: EXTENDED_COLORS[idx % EXTENDED_COLORS.length] }} />
                      <span className="truncate max-w-[130px]">{entry.name} ({formatCurrency(entry.value)})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Material Rate Trends (Multi-line) ── */}
      {topMaterialNames.length > 0 && materialRateTrends.length > 0 && (
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Material Rate Trends</CardTitle>
                <CardDescription className="text-xs">Price fluctuation of top materials over time — track cost changes</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={materialRateTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `₹${v}`} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number | null) => value ? [`₹${value.toLocaleString()}`, ''] : ['-', '']} />
                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                  {topMaterialNames.map((name, idx) => (
                    <Line key={name} type="monotone" dataKey={name} name={name} stroke={EXTENDED_COLORS[idx % EXTENDED_COLORS.length]}
                      strokeWidth={2} dot={{ r: 3 }} connectNulls />
                  ))}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Cost by Material Type ── */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden cursor-pointer hover:shadow-xl transition-shadow"
        onClick={() => openTypeCostDrill()}>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Cost by Material Type <ClickHint /></CardTitle>
              <CardDescription className="text-xs">Spending distribution across material types</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-1 sm:px-6">
          {costByType.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">No data</p>
          ) : (
            <div className="h-[300px] w-full overflow-x-auto overflow-y-hidden">
              <div className="min-w-[400px] h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={costByType} margin={{ bottom: 30, left: 10, right: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" angle={-20} textAnchor="end" height={50} interval={0} />
                    <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => formatCurrency(v)} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number, name: string) => [
                      name === 'value' ? `₹${value.toLocaleString()}` : value.toLocaleString(),
                      name === 'value' ? 'Cost' : 'Qty'
                    ]} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="value" name="Cost" radius={[4, 4, 0, 0]}
                      onClick={(data) => openTypeCostDrill(data.name)} className="cursor-pointer">
                      {costByType.map((_, idx) => (
                        <Cell key={idx} fill={EXTENDED_COLORS[idx % EXTENDED_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Vendor Spend Comparison Bar ── */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden cursor-pointer hover:shadow-xl transition-shadow"
        onClick={() => openVendorSpendDrill()}>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Vendor Spend Comparison <ClickHint /></CardTitle>
              <CardDescription className="text-xs">Total spend, quantity & average rate per vendor</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-1 sm:px-6">
          {vendorSpend.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">No vendor data</p>
          ) : (
            <div className="h-[320px] w-full overflow-x-auto overflow-y-hidden">
              <div className="min-w-[400px] h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={vendorSpend} margin={{ bottom: 40, left: 10, right: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" angle={-35} textAnchor="end" height={60} interval={0} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => formatCurrency(v)} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number, name: string) => [
                      name === 'value' || name === 'avgRate' ? `₹${value.toLocaleString()}` : value.toLocaleString(), name
                    ]} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar yAxisId="left" dataKey="value" name="Total Spend" fill="#6366f1" radius={[4, 4, 0, 0]}
                      onClick={(data) => openVendorSpendDrill(data.name)} className="cursor-pointer" />
                    <Bar yAxisId="right" dataKey="qty" name="Quantity" fill="#10b981" radius={[4, 4, 0, 0]}
                      onClick={(data) => openVendorSpendDrill(data.name)} className="cursor-pointer" />
                    <Line yAxisId="left" type="monotone" dataKey="avgRate" name="Avg Rate" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── High Value Transactions Table ── */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">High Value Transactions <ClickHint /></CardTitle>
              <CardDescription className="text-xs">Top purchases by total value — click for full list</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-0 sm:px-6">
          {highValueTxs.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">No transactions with rates</p>
          ) : (
            <div className="max-h-[400px] overflow-y-auto cursor-pointer" onClick={openHighValueDrill}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs w-8">#</TableHead>
                    <TableHead className="text-xs">Date</TableHead>
                    <TableHead className="text-xs">Material</TableHead>
                    <TableHead className="text-xs hidden sm:table-cell">Vendor</TableHead>
                    <TableHead className="text-xs text-center">Qty</TableHead>
                    <TableHead className="text-xs text-right">Rate</TableHead>
                    <TableHead className="text-xs text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {highValueTxs.slice(0, 10).map((tx, i) => (
                    <TableRow key={i} className="hover:bg-muted/50">
                      <TableCell className="text-xs py-2 font-mono text-muted-foreground">{i + 1}</TableCell>
                      <TableCell className="text-xs py-2">{tx.date}</TableCell>
                      <TableCell className="text-xs py-2 font-medium">{tx.material}</TableCell>
                      <TableCell className="text-xs py-2 text-muted-foreground hidden sm:table-cell">{tx.vendor}</TableCell>
                      <TableCell className="text-xs text-center py-2 font-mono">{tx.qty} {tx.unit}</TableCell>
                      <TableCell className="text-xs text-right py-2 font-mono text-emerald-600">₹{tx.rate.toLocaleString()}</TableCell>
                      <TableCell className="text-xs text-right py-2 font-mono font-bold">₹{tx.total.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default FinancialAnalytics;
