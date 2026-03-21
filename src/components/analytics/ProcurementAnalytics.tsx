import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, ComposedChart, Line, Area, AreaChart
} from 'recharts';
import {
  Truck, ShoppingCart, Clock, TrendingUp, Target, Star, AlertCircle,
  IndianRupee, BarChart3, Zap, CheckCircle2, XCircle, Timer, ExternalLink,
  ArrowRightLeft, Package
} from 'lucide-react';
import { format, differenceInDays, differenceInHours } from 'date-fns';
import { cn } from '@/lib/utils';

const EXTENDED_COLORS = [
  '#f97316', '#3b82f6', '#10b981', '#8b5cf6', '#ef4444',
  '#06b6d4', '#ec4899', '#f59e0b', '#6366f1', '#14b8a6',
  '#d946ef', '#84cc16', '#0ea5e9', '#e11d48', '#a855f7',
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

interface ProcurementAnalyticsProps {
  requests: any[];
  quotations: any[];
  transactions: any[];
  vendors: any[];
  cutoff: Date;
  setDrill: (drill: DrillDownState) => void;
}

const ClickHint = () => (
  <span className="inline-flex items-center gap-0.5 text-[9px] text-muted-foreground/60 ml-1">
    <ExternalLink className="h-2.5 w-2.5" /> Click for details
  </span>
);

const ProcurementAnalytics = ({ requests, quotations, transactions, vendors, cutoff, setDrill }: ProcurementAnalyticsProps) => {

  const filteredRequests = useMemo(() =>
    requests.filter(r => new Date(r.created_at) >= cutoff),
    [requests, cutoff]
  );

  // ── 1. Request Summary Stats ──
  const requestStats = useMemo(() => {
    const total = filteredRequests.length;
    const completed = filteredRequests.filter(r => ['inward_completed', 'inventory_updated'].includes(r.status)).length;
    const pending = filteredRequests.filter(r => !['inward_completed', 'inventory_updated', 'cancelled', 'manager_rejected', 'owner_rejected'].includes(r.status)).length;
    const rejected = filteredRequests.filter(r => ['manager_rejected', 'owner_rejected', 'cancelled'].includes(r.status)).length;
    const urgent = filteredRequests.filter(r => r.priority === 'urgent').length;
    const avgValue = quotations.filter(q => q.is_selected).reduce((s, q) => s + (q.amount || 0), 0) / (quotations.filter(q => q.is_selected).length || 1);

    return { total, completed, pending, rejected, urgent, avgValue };
  }, [filteredRequests, quotations]);

  // ── 2. Request Status Distribution ──
  const statusDistribution = useMemo(() => {
    const statusMap: Record<string, number> = {};
    filteredRequests.forEach(r => {
      const label = r.status.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
      statusMap[label] = (statusMap[label] || 0) + 1;
    });
    return Object.entries(statusMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filteredRequests]);

  // ── 3. Vendor Performance (delivery time, order count, avg value) ──
  const vendorPerformance = useMemo(() => {
    const vMap: Record<string, {
      name: string; orders: number; totalValue: number; deliveryDays: number[];
      materials: Set<string>; lastOrder: string;
    }> = {};

    // From transactions (inward) - actual deliveries
    const inwardTxs = transactions.filter(tx => tx.transaction_type === 'inward' && tx.vendor_id && new Date(tx.created_at) >= cutoff);
    inwardTxs.forEach(tx => {
      const name = tx.vendors?.name || 'Unknown';
      if (!vMap[name]) vMap[name] = { name, orders: 0, totalValue: 0, deliveryDays: [], materials: new Set(), lastOrder: '' };
      vMap[name].orders++;
      vMap[name].totalValue += (tx.quantity || 0) * (tx.rate || 0);
      vMap[name].materials.add(tx.materials?.name || 'Unknown');
      if (!vMap[name].lastOrder || tx.created_at > vMap[name].lastOrder) vMap[name].lastOrder = tx.created_at;
    });

    // Calculate delivery time from requests that have inward_completed_at
    filteredRequests.filter(r => r.inward_completed_at && r.owner_approved_at).forEach(r => {
      const vName = r.vendor_name || 'Unknown';
      if (vMap[vName]) {
        const days = differenceInDays(new Date(r.inward_completed_at), new Date(r.owner_approved_at));
        if (days >= 0) vMap[vName].deliveryDays.push(days);
      }
    });

    return Object.values(vMap).map(v => ({
      name: v.name,
      orders: v.orders,
      totalValue: v.totalValue,
      avgDeliveryDays: v.deliveryDays.length > 0 ? Math.round(v.deliveryDays.reduce((s, d) => s + d, 0) / v.deliveryDays.length) : null,
      materialsCount: v.materials.size,
      lastOrder: v.lastOrder ? format(new Date(v.lastOrder), 'dd MMM yyyy') : '-',
      avgOrderValue: v.orders > 0 ? Math.round(v.totalValue / v.orders) : 0,
    })).sort((a, b) => b.totalValue - a.totalValue);
  }, [transactions, filteredRequests, cutoff]);

  // ── 4. Request Turnaround Time (avg time at each stage) ──
  const turnaroundData = useMemo(() => {
    const stages: { key: string; label: string; from: string; to: string }[] = [
      { key: 'submission', label: 'Draft → Submitted', from: 'created_at', to: 'created_at' },
      { key: 'manager', label: 'Submitted → Manager Approval', from: 'created_at', to: 'manager_approved_at' },
      { key: 'owner', label: 'Manager → Owner Approval', from: 'manager_approved_at', to: 'owner_approved_at' },
      { key: 'payment', label: 'Owner → Payment', from: 'owner_approved_at', to: 'payment_completed_at' },
      { key: 'delivery', label: 'Payment → Delivery', from: 'payment_completed_at', to: 'inward_completed_at' },
    ];

    return stages.map(stage => {
      const durations: number[] = [];
      filteredRequests.forEach(r => {
        const fromDate = r[stage.from];
        const toDate = r[stage.to];
        if (fromDate && toDate && stage.from !== stage.to) {
          const hours = differenceInHours(new Date(toDate), new Date(fromDate));
          if (hours >= 0) durations.push(hours);
        }
      });
      const avgHours = durations.length > 0 ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length) : 0;
      return {
        stage: stage.label,
        avgHours,
        avgDays: Math.round(avgHours / 24 * 10) / 10,
        count: durations.length,
        displayTime: avgHours < 24 ? `${avgHours}h` : `${(avgHours / 24).toFixed(1)}d`,
      };
    }).filter(s => s.count > 0);
  }, [filteredRequests]);

  // ── 5. Material Price Comparison (same material, different vendors) ──
  const priceComparison = useMemo(() => {
    const matMap: Record<string, { name: string; vendors: Record<string, { rate: number; date: string; qty: number }[]> }> = {};
    
    const inwardTxs = transactions.filter(tx => tx.transaction_type === 'inward' && tx.rate && tx.vendor_id);
    inwardTxs.forEach(tx => {
      const matName = tx.materials?.name || 'Unknown';
      const vendorName = tx.vendors?.name || 'Unknown';
      if (!matMap[matName]) matMap[matName] = { name: matName, vendors: {} };
      if (!matMap[matName].vendors[vendorName]) matMap[matName].vendors[vendorName] = [];
      matMap[matName].vendors[vendorName].push({
        rate: tx.rate,
        date: tx.created_at,
        qty: tx.quantity || 0,
      });
    });

    return Object.values(matMap)
      .filter(m => Object.keys(m.vendors).length >= 1)
      .map(m => {
        const vendorEntries = Object.entries(m.vendors).map(([vendor, entries]) => {
          const rates = entries.map(e => e.rate);
          return {
            vendor,
            avgRate: Math.round(rates.reduce((s, r) => s + r, 0) / rates.length),
            minRate: Math.min(...rates),
            maxRate: Math.max(...rates),
            orders: entries.length,
            lastRate: entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]?.rate || 0,
            lastDate: entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]?.date || '',
          };
        });
        const bestVendor = vendorEntries.sort((a, b) => a.avgRate - b.avgRate)[0];
        return {
          material: m.name,
          vendorCount: vendorEntries.length,
          vendors: vendorEntries,
          bestVendor: bestVendor?.vendor || '-',
          bestRate: bestVendor?.avgRate || 0,
          priceRange: vendorEntries.length > 1
            ? `₹${Math.min(...vendorEntries.map(v => v.minRate)).toLocaleString()} - ₹${Math.max(...vendorEntries.map(v => v.maxRate)).toLocaleString()}`
            : `₹${bestVendor?.avgRate.toLocaleString() || 0}`,
        };
      })
      .sort((a, b) => b.vendorCount - a.vendorCount)
      .slice(0, 20);
  }, [transactions]);

  // ── 6. Most Demanded Materials ──
  const demandData = useMemo(() => {
    const matMap: Record<string, { name: string; requestCount: number; totalQty: number; urgentCount: number }> = {};
    filteredRequests.forEach(r => {
      const name = r.material_name || 'Unknown';
      if (!matMap[name]) matMap[name] = { name, requestCount: 0, totalQty: 0, urgentCount: 0 };
      matMap[name].requestCount++;
      matMap[name].totalQty += r.quantity || 0;
      if (r.priority === 'urgent') matMap[name].urgentCount++;
    });
    return Object.values(matMap).sort((a, b) => b.requestCount - a.requestCount).slice(0, 12);
  }, [filteredRequests]);

  // ── 7. Approval Rate ──
  const approvalData = useMemo(() => {
    const approved = filteredRequests.filter(r => !['manager_rejected', 'owner_rejected', 'cancelled', 'draft'].includes(r.status)).length;
    const rejected = filteredRequests.filter(r => ['manager_rejected', 'owner_rejected', 'cancelled'].includes(r.status)).length;
    const pending = filteredRequests.filter(r => r.status === 'submitted').length;
    return [
      { name: 'Approved', value: approved, fill: '#10b981' },
      { name: 'Rejected', value: rejected, fill: '#ef4444' },
      { name: 'Pending', value: pending, fill: '#f59e0b' },
    ].filter(d => d.value > 0);
  }, [filteredRequests]);

  // ── 8. Monthly Procurement Trend ──
  const procurementTrend = useMemo(() => {
    const monthMap: Record<string, { month: string; requests: number; value: number; approved: number }> = {};
    filteredRequests.forEach(r => {
      const month = format(new Date(r.created_at), 'MMM yy');
      if (!monthMap[month]) monthMap[month] = { month, requests: 0, value: 0, approved: 0 };
      monthMap[month].requests++;
      if (!['manager_rejected', 'owner_rejected', 'cancelled', 'draft'].includes(r.status)) {
        monthMap[month].approved++;
      }
    });
    // Add quotation values
    quotations.filter(q => q.is_selected).forEach(q => {
      const req = requests.find(r => r.id === q.request_id);
      if (req) {
        const month = format(new Date(req.created_at), 'MMM yy');
        if (monthMap[month]) monthMap[month].value += q.amount || 0;
      }
    });
    return Object.values(monthMap);
  }, [filteredRequests, quotations, requests]);

  // ── Drill Helpers ──
  const openRequestDrill = (filterFn?: (r: any) => boolean, title?: string) => {
    const filtered = filterFn ? filteredRequests.filter(filterFn) : filteredRequests;
    setDrill({
      open: true,
      title: title || 'Material Requests',
      description: `${filtered.length} requests`,
      data: filtered.slice(0, 100).map(r => ({
        request: r.request_number,
        material: r.material_name,
        qty: `${r.quantity} ${r.unit || 'pcs'}`,
        priority: r.priority,
        status: r.status.replace(/_/g, ' '),
        date: format(new Date(r.created_at), 'dd MMM yyyy'),
        vendor: r.vendor_name || '-',
      })),
      columns: [
        { key: 'request', label: 'Request #', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
        { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'qty', label: 'Qty' },
        { key: 'priority', label: 'Priority', render: (v: string) => <Badge variant={v === 'urgent' ? 'destructive' : 'secondary'} className="text-[10px] capitalize">{v}</Badge> },
        { key: 'status', label: 'Status', render: (v: string) => <Badge variant="outline" className="text-[10px] capitalize">{v}</Badge> },
        { key: 'date', label: 'Date' },
      ],
    });
  };

  const openVendorPerfDrill = (vendorName?: string) => {
    const inwardTxs = transactions.filter(tx =>
      tx.transaction_type === 'inward' && tx.vendor_id && new Date(tx.created_at) >= cutoff &&
      (!vendorName || tx.vendors?.name === vendorName)
    );
    setDrill({
      open: true,
      title: vendorName ? `Vendor: ${vendorName}` : 'All Vendor Deliveries',
      description: `${inwardTxs.length} deliveries`,
      data: inwardTxs.slice(0, 100).map(tx => ({
        date: format(new Date(tx.created_at), 'dd MMM yyyy'),
        material: tx.materials?.name || '-',
        qty: tx.quantity || 0,
        rate: tx.rate ? `₹${tx.rate.toLocaleString()}` : '-',
        total: tx.rate ? `₹${((tx.quantity || 0) * tx.rate).toLocaleString()}` : '-',
        vendor: tx.vendors?.name || '-',
        invoice: tx.invoice_number || '-',
      })),
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'qty', label: 'Qty', render: (v: number) => <span className="font-mono">{v}</span> },
        { key: 'rate', label: 'Rate' },
        { key: 'total', label: 'Total' },
        { key: 'vendor', label: 'Vendor' },
        { key: 'invoice', label: 'Invoice' },
      ],
    });
  };

  const openPriceCompDrill = (materialName: string) => {
    const item = priceComparison.find(p => p.material === materialName);
    if (!item) return;
    const allEntries = item.vendors.flatMap(v =>
      (transactions.filter(tx =>
        tx.transaction_type === 'inward' && tx.materials?.name === materialName && tx.vendors?.name === v.vendor && tx.rate
      )).map(tx => ({
        date: format(new Date(tx.created_at), 'dd MMM yyyy'),
        vendor: tx.vendors?.name || '-',
        rate: `₹${tx.rate.toLocaleString()}`,
        qty: tx.quantity || 0,
        total: `₹${((tx.quantity || 0) * tx.rate).toLocaleString()}`,
      }))
    );
    setDrill({
      open: true,
      title: `Price History: ${materialName}`,
      description: `${allEntries.length} purchase records across ${item.vendorCount} vendors`,
      data: allEntries.slice(0, 100),
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'vendor', label: 'Vendor', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'rate', label: 'Rate', render: (v: string) => <span className="font-mono text-emerald-600">{v}</span> },
        { key: 'qty', label: 'Qty', render: (v: number) => <span className="font-mono">{v}</span> },
        { key: 'total', label: 'Total' },
      ],
    });
  };

  return (
    <div className="space-y-6 mt-4">
      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Requests', value: requestStats.total, icon: ShoppingCart, color: 'text-blue-600', bg: 'bg-blue-500/10', filter: () => true },
          { label: 'Completed', value: requestStats.completed, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-500/10', filter: (r: any) => ['inward_completed', 'inventory_updated'].includes(r.status) },
          { label: 'In Progress', value: requestStats.pending, icon: Timer, color: 'text-amber-600', bg: 'bg-amber-500/10', filter: (r: any) => !['inward_completed', 'inventory_updated', 'cancelled', 'manager_rejected', 'owner_rejected'].includes(r.status) },
          { label: 'Rejected', value: requestStats.rejected, icon: XCircle, color: 'text-red-600', bg: 'bg-red-500/10', filter: (r: any) => ['manager_rejected', 'owner_rejected', 'cancelled'].includes(r.status) },
          { label: 'Urgent', value: requestStats.urgent, icon: Zap, color: 'text-orange-600', bg: 'bg-orange-500/10', filter: (r: any) => r.priority === 'urgent' },
          { label: 'Avg Quotation', value: `₹${Math.round(requestStats.avgValue).toLocaleString()}`, icon: IndianRupee, color: 'text-purple-600', bg: 'bg-purple-500/10', filter: () => true },
        ].map((stat, i) => (
          <Card
            key={i}
            className="border-none shadow-md bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all duration-200"
            onClick={() => openRequestDrill(stat.filter, stat.label + ' Requests')}
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground truncate">{stat.label}</p>
                  <p className="text-xl font-black tracking-tight mt-0.5">{stat.value}</p>
                </div>
                <div className={cn("p-2 rounded-xl shrink-0", stat.bg)}>
                  <stat.icon className={cn("h-4 w-4", stat.color)} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Row: Request Status + Approval Rate */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Request Status Distribution */}
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-xl transition-shadow"
          onClick={() => openRequestDrill()}>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Request Status Distribution <ClickHint /></CardTitle>
                <CardDescription className="text-xs">Current status of all requests</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            {statusDistribution.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No requests</p>
            ) : (
              <div className="h-[280px] w-full overflow-x-auto overflow-y-hidden">
                <div className="min-w-[400px] h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusDistribution} margin={{ bottom: 50, left: 10, right: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={{ fontSize: 8 }} stroke="hsl(var(--muted-foreground))" angle={-45} textAnchor="end" height={70} interval={0} />
                      <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="value" name="Requests" radius={[4, 4, 0, 0]}>
                        {statusDistribution.map((_, idx) => (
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

        {/* Approval Rate */}
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-xl transition-shadow"
          onClick={() => openRequestDrill()}>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Approval Rate <ClickHint /></CardTitle>
                <CardDescription className="text-xs">Request approval vs rejection ratio</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <div className="flex flex-col items-center">
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={approvalData} cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={2} dataKey="value" stroke="none">
                      {approvalData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.fill} className="cursor-pointer hover:opacity-80 transition-opacity" />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 mt-1">
                {approvalData.map(entry => (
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

      {/* Turnaround Time */}
      {turnaroundData.length > 0 && (
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Request Turnaround Time</CardTitle>
                <CardDescription className="text-xs">Average time spent at each workflow stage</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-1 sm:px-6">
            <div className="h-[260px] w-full overflow-x-auto overflow-y-hidden">
              <div className="min-w-[400px] h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={turnaroundData} margin={{ bottom: 50, left: 10, right: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="stage" tick={{ fontSize: 8 }} stroke="hsl(var(--muted-foreground))" angle={-30} textAnchor="end" height={70} interval={0} />
                    <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" label={{ value: 'Hours', angle: -90, position: 'insideLeft', style: { fontSize: 10 } }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number) => [`${value} hours (${(value / 24).toFixed(1)} days)`, 'Avg Time']} />
                    <Bar dataKey="avgHours" name="Avg Hours" fill="#6366f1" radius={[4, 4, 0, 0]}>
                      {turnaroundData.map((_, idx) => (
                        <Cell key={idx} fill={EXTENDED_COLORS[idx % EXTENDED_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            {/* Summary cards below */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-4">
              {turnaroundData.map((stage, i) => (
                <div key={i} className="bg-muted/30 rounded-lg p-3 text-center">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground truncate">{stage.stage.split('→')[1]?.trim() || stage.stage}</p>
                  <p className="text-lg font-black mt-0.5">{stage.displayTime}</p>
                  <p className="text-[10px] text-muted-foreground">{stage.count} requests</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Most Demanded Materials */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Most Demanded Materials</CardTitle>
              <CardDescription className="text-xs">Materials with highest request frequency</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-1 sm:px-6">
          {demandData.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">No request data</p>
          ) : (
            <div className="h-[320px] w-full overflow-x-auto overflow-y-hidden">
              <div className="min-w-[400px] h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={demandData} layout="vertical" margin={{ left: 10, right: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="requestCount" name="Requests" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="totalQty" name="Total Qty" fill="#10b981" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="urgentCount" name="Urgent" fill="#ef4444" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Vendor Performance Table */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Vendor Performance <ClickHint /></CardTitle>
              <CardDescription className="text-xs">Delivery time, order frequency & value analysis</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-0 sm:px-6">
          {vendorPerformance.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">No vendor data</p>
          ) : (
            <div className="max-h-[400px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">#</TableHead>
                    <TableHead className="text-xs">Vendor</TableHead>
                    <TableHead className="text-xs text-center">Orders</TableHead>
                    <TableHead className="text-xs text-center hidden sm:table-cell">Materials</TableHead>
                    <TableHead className="text-xs text-center">Avg Delivery</TableHead>
                    <TableHead className="text-xs text-right">Avg Order ₹</TableHead>
                    <TableHead className="text-xs text-right">Total ₹</TableHead>
                    <TableHead className="text-xs hidden sm:table-cell">Last Order</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendorPerformance.map((v, i) => (
                    <TableRow key={i} className="cursor-pointer hover:bg-muted/50" onClick={() => openVendorPerfDrill(v.name)}>
                      <TableCell className="text-xs py-2 font-mono text-muted-foreground">{i + 1}</TableCell>
                      <TableCell className="text-xs font-medium py-2">{v.name}</TableCell>
                      <TableCell className="text-xs text-center py-2 font-mono">{v.orders}</TableCell>
                      <TableCell className="text-xs text-center py-2 font-mono hidden sm:table-cell">{v.materialsCount}</TableCell>
                      <TableCell className="text-xs text-center py-2">
                        {v.avgDeliveryDays !== null ? (
                          <Badge variant={v.avgDeliveryDays <= 3 ? 'default' : v.avgDeliveryDays <= 7 ? 'secondary' : 'destructive'} className="text-[10px]">
                            {v.avgDeliveryDays} days
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-right py-2 font-mono">₹{v.avgOrderValue.toLocaleString()}</TableCell>
                      <TableCell className="text-xs text-right py-2 font-mono">₹{v.totalValue.toLocaleString()}</TableCell>
                      <TableCell className="text-xs py-2 text-muted-foreground hidden sm:table-cell">{v.lastOrder}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Material Price Comparison */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Material Price Comparison <ClickHint /></CardTitle>
              <CardDescription className="text-xs">Compare rates across vendors for same material</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-0 sm:px-6">
          {priceComparison.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">No price data available</p>
          ) : (
            <div className="max-h-[400px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Material</TableHead>
                    <TableHead className="text-xs text-center">Vendors</TableHead>
                    <TableHead className="text-xs text-center">Price Range</TableHead>
                    <TableHead className="text-xs">Best Vendor</TableHead>
                    <TableHead className="text-xs text-right">Best Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {priceComparison.map((item, i) => (
                    <TableRow key={i} className="cursor-pointer hover:bg-muted/50" onClick={() => openPriceCompDrill(item.material)}>
                      <TableCell className="text-xs font-medium py-2">{item.material}</TableCell>
                      <TableCell className="text-xs text-center py-2">
                        <Badge variant="outline" className="text-[10px]">{item.vendorCount}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-center py-2 font-mono">{item.priceRange}</TableCell>
                      <TableCell className="text-xs py-2">
                        <span className="flex items-center gap-1">
                          <Star className="h-3 w-3 text-amber-500" />
                          {item.bestVendor}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-right py-2 font-mono text-emerald-600">₹{item.bestRate.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Procurement Monthly Trend */}
      {procurementTrend.length > 0 && (
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Procurement Trend</CardTitle>
                <CardDescription className="text-xs">Monthly request volume & approved value</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={procurementTrend}>
                  <defs>
                    <linearGradient id="procG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis yAxisId="left" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar yAxisId="left" dataKey="requests" name="Total Requests" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="left" dataKey="approved" name="Approved" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="value" name="Approved Value" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ProcurementAnalytics;
