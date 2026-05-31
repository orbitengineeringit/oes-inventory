import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, ComposedChart, Line,
} from 'recharts';
import {
  Snowflake, Flame, AlertOctagon, TimerReset, MapPin, Repeat,
  IndianRupee, ExternalLink, Activity, TrendingDown, TrendingUp,
} from 'lucide-react';
import { format, differenceInDays, eachMonthOfInterval, startOfMonth, endOfMonth } from 'date-fns';
import { cn } from '@/lib/utils';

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

interface Props {
  transactions: any[];
  inventory: any[];
  materials: any[];
  sites: any[];
  cutoff: Date;
  days: number;
  setDrill: (d: DrillDownState) => void;
}

const ClickHint = () => (
  <span className="inline-flex items-center gap-0.5 text-[9px] text-muted-foreground/60 ml-1">
    <ExternalLink className="h-2.5 w-2.5" /> Click for details
  </span>
);

const OUT_TYPES = ['issue_employee', 'issue_site', 'outward'];

const InsightsAnalytics = ({ transactions, inventory, materials, sites, cutoff, days, setDrill }: Props) => {
  const now = new Date();
  const filteredTxs = useMemo(
    () => transactions.filter(tx => new Date(tx.created_at) >= cutoff && !tx.is_cancelled),
    [transactions, cutoff]
  );

  // Per-material consumption rate (units/day) over the selected period
  const consumptionByMat = useMemo(() => {
    const map: Record<string, number> = {};
    filteredTxs.forEach(tx => {
      if (OUT_TYPES.includes(tx.transaction_type) && tx.material_id) {
        map[tx.material_id] = (map[tx.material_id] || 0) + (tx.quantity || 0);
      }
    });
    return map;
  }, [filteredTxs]);

  // Last movement date per material (any direction, all-time)
  const lastMoveByMat = useMemo(() => {
    const map: Record<string, Date> = {};
    transactions.forEach(tx => {
      if (!tx.material_id) return;
      const d = new Date(tx.created_at);
      if (!map[tx.material_id] || d > map[tx.material_id]) map[tx.material_id] = d;
    });
    return map;
  }, [transactions]);

  // Latest known purchase rate per material
  const lastRateByMat = useMemo(() => {
    const map: Record<string, number> = {};
    const seen: Record<string, Date> = {};
    transactions.forEach(tx => {
      if (tx.transaction_type !== 'inward' || !tx.material_id || !tx.rate) return;
      const d = new Date(tx.created_at);
      if (!seen[tx.material_id] || d > seen[tx.material_id]) {
        seen[tx.material_id] = d;
        map[tx.material_id] = Number(tx.rate) || 0;
      }
    });
    return map;
  }, [transactions]);

  // ── Dead Stock: in stock but no outward movement in 60+ days ──
  const deadStock = useMemo(() => {
    const matStock: Record<string, number> = {};
    inventory.forEach(inv => {
      if (!inv.material_id) return;
      matStock[inv.material_id] = (matStock[inv.material_id] || 0) + (inv.quantity || 0);
    });
    return Object.entries(matStock)
      .filter(([, qty]) => qty > 0)
      .map(([mid, qty]) => {
        const m = materials.find(x => x.id === mid);
        const last = lastMoveByMat[mid];
        const daysIdle = last ? differenceInDays(now, last) : 999;
        const rate = lastRateByMat[mid] || 0;
        return {
          id: mid,
          name: m?.name || 'Unknown',
          category: m?.categories?.name || '-',
          unit: m?.unit || 'pcs',
          quantity: qty,
          daysIdle,
          lastMove: last ? format(last, 'dd MMM yyyy') : 'Never',
          value: qty * rate,
        };
      })
      .filter(x => x.daysIdle >= 60)
      .sort((a, b) => b.value - a.value);
  }, [inventory, materials, lastMoveByMat, lastRateByMat]);

  const deadStockValue = deadStock.reduce((s, x) => s + x.value, 0);

  // ── Fast Movers: highest consumption-per-day in period ──
  const fastMovers = useMemo(() => {
    return Object.entries(consumptionByMat)
      .map(([mid, qty]) => {
        const m = materials.find(x => x.id === mid);
        return {
          id: mid,
          name: m?.name || 'Unknown',
          category: m?.categories?.name || '-',
          unit: m?.unit || 'pcs',
          consumed: qty,
          perDay: +(qty / days).toFixed(2),
        };
      })
      .sort((a, b) => b.consumed - a.consumed)
      .slice(0, 10);
  }, [consumptionByMat, materials, days]);

  // ── Stock-out Forecast: days remaining at current consumption rate ──
  const stockoutForecast = useMemo(() => {
    const matStock: Record<string, number> = {};
    inventory.forEach(inv => {
      if (!inv.material_id) return;
      matStock[inv.material_id] = (matStock[inv.material_id] || 0) + (inv.quantity || 0);
    });
    return Object.entries(consumptionByMat)
      .filter(([, qty]) => qty > 0)
      .map(([mid, qty]) => {
        const m = materials.find(x => x.id === mid);
        const stock = matStock[mid] || 0;
        const perDay = qty / days;
        const daysLeft = perDay > 0 ? Math.floor(stock / perDay) : 999;
        return {
          id: mid,
          name: m?.name || 'Unknown',
          category: m?.categories?.name || '-',
          unit: m?.unit || 'pcs',
          stock,
          perDay: +perDay.toFixed(2),
          daysLeft,
        };
      })
      .filter(x => x.daysLeft <= 30)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 15);
  }, [consumptionByMat, inventory, materials, days]);

  // ── Overdue Returns: outward returnable tx past expected_return_date with no return ──
  const overdueReturns = useMemo(() => {
    // Returnables: track issue tx with expected_return_date in past
    return filteredTxs
      .filter(tx =>
        OUT_TYPES.includes(tx.transaction_type) &&
        tx.expected_return_date &&
        new Date(tx.expected_return_date) < now
      )
      .map(tx => ({
        date: format(new Date(tx.created_at), 'dd MMM yyyy'),
        material: tx.materials?.name || '-',
        quantity: tx.quantity || 0,
        employee: tx.employees?.name || '-',
        site: tx.sites?.name || '-',
        expected: format(new Date(tx.expected_return_date), 'dd MMM yyyy'),
        overdueDays: differenceInDays(now, new Date(tx.expected_return_date)),
      }))
      .sort((a, b) => b.overdueDays - a.overdueDays);
  }, [filteredTxs]);

  // ── Site Cost Ranking: value of materials dispatched per site ──
  const siteCost = useMemo(() => {
    const map: Record<string, { name: string; qty: number; value: number; txs: number }> = {};
    filteredTxs.forEach(tx => {
      if (!OUT_TYPES.includes(tx.transaction_type) || !tx.issue_to_site_id) return;
      const name = tx.sites?.name || 'Unknown';
      const rate = tx.rate || lastRateByMat[tx.material_id] || 0;
      if (!map[name]) map[name] = { name, qty: 0, value: 0, txs: 0 };
      map[name].qty += tx.quantity || 0;
      map[name].value += (tx.quantity || 0) * rate;
      map[name].txs += 1;
    });
    return Object.values(map).sort((a, b) => b.value - a.value).slice(0, 10);
  }, [filteredTxs, lastRateByMat]);

  // ── Monthly Procurement vs Consumption value ──
  const flowComparison = useMemo(() => {
    const months = eachMonthOfInterval({ start: cutoff, end: now });
    return months.map(month => {
      const ms = startOfMonth(month), me = endOfMonth(month);
      const inMs = filteredTxs.filter(tx => {
        const d = new Date(tx.created_at);
        return d >= ms && d <= me;
      });
      const proc = inMs.filter(tx => tx.transaction_type === 'inward')
        .reduce((s, tx) => s + (tx.quantity || 0) * (tx.rate || 0), 0);
      const cons = inMs.filter(tx => OUT_TYPES.includes(tx.transaction_type))
        .reduce((s, tx) => {
          const r = tx.rate || lastRateByMat[tx.material_id] || 0;
          return s + (tx.quantity || 0) * r;
        }, 0);
      return {
        date: format(month, 'MMM yy'),
        procurement: Math.round(proc),
        consumption: Math.round(cons),
        net: Math.round(proc - cons),
      };
    });
  }, [filteredTxs, cutoff, lastRateByMat]);

  // ── KPIs ──
  const totalInventoryValue = useMemo(() => {
    return inventory.reduce((s, inv) => {
      const rate = lastRateByMat[inv.material_id] || 0;
      return s + (inv.quantity || 0) * rate;
    }, 0);
  }, [inventory, lastRateByMat]);

  const periodConsumptionValue = useMemo(() => {
    return filteredTxs
      .filter(tx => OUT_TYPES.includes(tx.transaction_type))
      .reduce((s, tx) => {
        const r = tx.rate || lastRateByMat[tx.material_id] || 0;
        return s + (tx.quantity || 0) * r;
      }, 0);
  }, [filteredTxs, lastRateByMat]);

  // Annualized turnover ratio = (consumption value per year) / avg inventory value
  const turnoverRatio = totalInventoryValue > 0
    ? +((periodConsumptionValue * (365 / days)) / totalInventoryValue).toFixed(2)
    : 0;

  // Coverage days = current inventory value / daily consumption value
  const coverageDays = periodConsumptionValue > 0
    ? Math.round(totalInventoryValue / (periodConsumptionValue / days))
    : 0;

  const fmtINR = (n: number) =>
    n >= 10000000 ? `₹${(n / 10000000).toFixed(2)} Cr`
    : n >= 100000 ? `₹${(n / 100000).toFixed(2)} L`
    : `₹${Math.round(n).toLocaleString('en-IN')}`;

  // ── Drill helpers ──
  const drillDeadStock = () => setDrill({
    open: true,
    title: 'Dead Stock (60+ days idle)',
    description: `${deadStock.length} items • Locked value: ${fmtINR(deadStockValue)}`,
    data: deadStock.map(x => ({
      ...x,
      valueLabel: fmtINR(x.value),
      qtyLabel: `${x.quantity} ${x.unit}`,
    })),
    columns: [
      { key: 'name', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
      { key: 'category', label: 'Category' },
      { key: 'qtyLabel', label: 'Stock', render: (v: string) => <span className="font-mono">{v}</span> },
      { key: 'daysIdle', label: 'Days Idle', render: (v: number) => <Badge variant={v > 180 ? 'destructive' : 'secondary'} className="text-[10px]">{v}d</Badge> },
      { key: 'lastMove', label: 'Last Movement' },
      { key: 'valueLabel', label: 'Locked Value', render: (v: string) => <span className="font-mono">{v}</span> },
    ],
  });

  const drillStockout = () => setDrill({
    open: true,
    title: 'Stock-out Forecast (within 30 days)',
    description: `${stockoutForecast.length} items at risk based on current consumption rate`,
    data: stockoutForecast.map(x => ({ ...x, stockLabel: `${x.stock} ${x.unit}` })),
    columns: [
      { key: 'name', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
      { key: 'category', label: 'Category' },
      { key: 'stockLabel', label: 'Stock', render: (v: string) => <span className="font-mono">{v}</span> },
      { key: 'perDay', label: 'Per Day', render: (v: number) => <span className="font-mono">{v}</span> },
      { key: 'daysLeft', label: 'Days Left', render: (v: number) => <Badge variant={v <= 7 ? 'destructive' : v <= 14 ? 'secondary' : 'outline'} className="text-[10px]">{v}d</Badge> },
    ],
  });

  const drillOverdue = () => setDrill({
    open: true,
    title: 'Overdue Returns',
    description: `${overdueReturns.length} dispatches past expected return date`,
    data: overdueReturns,
    columns: [
      { key: 'date', label: 'Issued On' },
      { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
      { key: 'quantity', label: 'Qty', render: (v: number) => <span className="font-mono">{v}</span> },
      { key: 'employee', label: 'Employee' },
      { key: 'site', label: 'Site' },
      { key: 'expected', label: 'Expected Return' },
      { key: 'overdueDays', label: 'Overdue', render: (v: number) => <Badge variant="destructive" className="text-[10px]">{v}d</Badge> },
    ],
  });

  const drillSite = (siteName?: string) => {
    const rows = filteredTxs
      .filter(tx => OUT_TYPES.includes(tx.transaction_type) && tx.issue_to_site_id && (!siteName || tx.sites?.name === siteName))
      .map(tx => {
        const rate = tx.rate || lastRateByMat[tx.material_id] || 0;
        return {
          date: format(new Date(tx.created_at), 'dd MMM yyyy'),
          material: tx.materials?.name || '-',
          quantity: tx.quantity || 0,
          site: tx.sites?.name || '-',
          value: fmtINR((tx.quantity || 0) * rate),
        };
      });
    setDrill({
      open: true,
      title: siteName ? `Site Spend: ${siteName}` : 'All Site Spend',
      description: `${rows.length} dispatches`,
      data: rows.slice(0, 200),
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'quantity', label: 'Qty', render: (v: number) => <span className="font-mono">{v}</span> },
        { key: 'site', label: 'Site' },
        { key: 'value', label: 'Value', render: (v: string) => <span className="font-mono">{v}</span> },
      ],
    });
  };

  const drillFastMover = (matId?: string) => {
    const rows = filteredTxs
      .filter(tx => OUT_TYPES.includes(tx.transaction_type) && (!matId || tx.material_id === matId))
      .map(tx => ({
        date: format(new Date(tx.created_at), 'dd MMM yyyy'),
        material: tx.materials?.name || '-',
        quantity: tx.quantity || 0,
        site: tx.sites?.name || '-',
        employee: tx.employees?.name || '-',
      }));
    setDrill({
      open: true,
      title: 'Fast Moving Material Issues',
      description: `${rows.length} consumption entries`,
      data: rows.slice(0, 200),
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'material', label: 'Material', render: (v: string) => <span className="font-medium">{v}</span> },
        { key: 'quantity', label: 'Qty', render: (v: number) => <span className="font-mono">{v}</span> },
        { key: 'site', label: 'Site' },
        { key: 'employee', label: 'Employee' },
      ],
    });
  };

  return (
    <div className="space-y-6 mt-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
          <CardContent className="p-4 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Inventory Value</p>
              <p className="text-xl font-black mt-0.5">{fmtINR(totalInventoryValue)}</p>
              <p className="text-[10px] text-muted-foreground">At latest purchase rates</p>
            </div>
            <div className="p-2 rounded-xl bg-emerald-500/10 shrink-0"><IndianRupee className="h-4 w-4 text-emerald-600" /></div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
          <CardContent className="p-4 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Turnover Ratio</p>
              <p className="text-xl font-black mt-0.5">{turnoverRatio}x</p>
              <p className="text-[10px] text-muted-foreground">Annualized</p>
            </div>
            <div className="p-2 rounded-xl bg-indigo-500/10 shrink-0"><Repeat className="h-4 w-4 text-indigo-600" /></div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-md bg-background/60 backdrop-blur-md">
          <CardContent className="p-4 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Stock Coverage</p>
              <p className="text-xl font-black mt-0.5">{coverageDays > 999 ? '999+' : coverageDays}d</p>
              <p className="text-[10px] text-muted-foreground">At current consumption</p>
            </div>
            <div className="p-2 rounded-xl bg-blue-500/10 shrink-0"><Activity className="h-4 w-4 text-blue-600" /></div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-md bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-lg transition" onClick={drillDeadStock}>
          <CardContent className="p-4 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Dead Stock Value</p>
              <p className="text-xl font-black mt-0.5 text-amber-600">{fmtINR(deadStockValue)}</p>
              <p className="text-[10px] text-muted-foreground">{deadStock.length} idle items</p>
            </div>
            <div className="p-2 rounded-xl bg-amber-500/10 shrink-0"><Snowflake className="h-4 w-4 text-amber-600" /></div>
          </CardContent>
        </Card>
      </div>

      {/* Procurement vs Consumption */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Procurement vs Consumption Value</CardTitle>
              <CardDescription className="text-xs">Monthly money flowing in (purchases) vs out (issued)</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={flowComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => v >= 100000 ? `${(v / 100000).toFixed(1)}L` : v.toLocaleString()} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: any) => fmtINR(Number(v))} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="procurement" name="Procurement" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="consumption" name="Consumption" fill="#f97316" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="net" name="Net" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Stock-out forecast + Fast movers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-xl transition" onClick={drillStockout}>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <AlertOctagon className="h-5 w-5 text-red-500" />
              <div>
                <CardTitle className="text-lg">Stock-out Forecast <ClickHint /></CardTitle>
                <CardDescription className="text-xs">Items projected to run out in ≤ 30 days</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-0 sm:px-6">
            {stockoutForecast.length === 0 ? (
              <p className="text-center text-muted-foreground py-8 text-sm">No imminent stock-outs</p>
            ) : (
              <div className="max-h-[320px] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Material</TableHead>
                      <TableHead className="text-xs text-center">Stock</TableHead>
                      <TableHead className="text-xs text-center">/Day</TableHead>
                      <TableHead className="text-xs text-center">Days Left</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stockoutForecast.slice(0, 12).map((x, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs font-medium py-2">{x.name}</TableCell>
                        <TableCell className="text-xs text-center py-2 font-mono">{x.stock} {x.unit}</TableCell>
                        <TableCell className="text-xs text-center py-2 font-mono">{x.perDay}</TableCell>
                        <TableCell className="text-center py-2">
                          <Badge variant={x.daysLeft <= 7 ? 'destructive' : x.daysLeft <= 14 ? 'secondary' : 'outline'} className="text-[10px]">
                            {x.daysLeft}d
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-orange-500" />
              <div>
                <CardTitle className="text-lg">Fast Moving Materials</CardTitle>
                <CardDescription className="text-xs">Highest consumption in selected period</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-1 sm:px-6">
            {fastMovers.length === 0 ? (
              <p className="text-center text-muted-foreground py-8 text-sm">No consumption recorded</p>
            ) : (
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fastMovers} layout="vertical" margin={{ left: 10, right: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="consumed" name="Consumed" fill="#f97316" radius={[0, 4, 4, 0]}
                      onClick={(d: any) => drillFastMover(d.id)} className="cursor-pointer" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dead Stock + Overdue Returns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-xl transition" onClick={drillDeadStock}>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Snowflake className="h-5 w-5 text-amber-500" />
              <div>
                <CardTitle className="text-lg">Dead Stock <ClickHint /></CardTitle>
                <CardDescription className="text-xs">No movement in 60+ days · {fmtINR(deadStockValue)} locked</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-0 sm:px-6">
            {deadStock.length === 0 ? (
              <p className="text-center text-muted-foreground py-8 text-sm">No dead stock — everything is moving</p>
            ) : (
              <div className="max-h-[320px] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Material</TableHead>
                      <TableHead className="text-xs text-center">Stock</TableHead>
                      <TableHead className="text-xs text-center">Idle</TableHead>
                      <TableHead className="text-xs text-right">Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deadStock.slice(0, 12).map((x, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs font-medium py-2">{x.name}</TableCell>
                        <TableCell className="text-xs text-center py-2 font-mono">{x.quantity} {x.unit}</TableCell>
                        <TableCell className="text-xs text-center py-2">
                          <Badge variant={x.daysIdle > 180 ? 'destructive' : 'secondary'} className="text-[10px]">{x.daysIdle}d</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-right py-2 font-mono">{fmtINR(x.value)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md cursor-pointer hover:shadow-xl transition" onClick={drillOverdue}>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <TimerReset className="h-5 w-5 text-red-500" />
              <div>
                <CardTitle className="text-lg">Overdue Returns <ClickHint /></CardTitle>
                <CardDescription className="text-xs">Past expected return date · {overdueReturns.length} pending</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-0 sm:px-6">
            {overdueReturns.length === 0 ? (
              <p className="text-center text-muted-foreground py-8 text-sm">No overdue returns</p>
            ) : (
              <div className="max-h-[320px] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Material</TableHead>
                      <TableHead className="text-xs">Issued To</TableHead>
                      <TableHead className="text-xs text-center">Qty</TableHead>
                      <TableHead className="text-xs text-center">Overdue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {overdueReturns.slice(0, 12).map((x, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs font-medium py-2">{x.material}</TableCell>
                        <TableCell className="text-xs py-2 text-muted-foreground">{x.employee !== '-' ? x.employee : x.site}</TableCell>
                        <TableCell className="text-xs text-center py-2 font-mono">{x.quantity}</TableCell>
                        <TableCell className="text-center py-2">
                          <Badge variant="destructive" className="text-[10px]">{x.overdueDays}d</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Site Cost Ranking */}
      <Card className="border-none shadow-lg bg-background/60 backdrop-blur-md overflow-hidden cursor-pointer hover:shadow-xl transition" onClick={() => drillSite()}>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Site Cost Ranking <ClickHint /></CardTitle>
              <CardDescription className="text-xs">Total value of materials dispatched per site (in period)</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-0 sm:px-6">
          {siteCost.length === 0 ? (
            <p className="text-center text-muted-foreground py-8 text-sm">No site dispatches in this period</p>
          ) : (
            <div className="max-h-[360px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">#</TableHead>
                    <TableHead className="text-xs">Site</TableHead>
                    <TableHead className="text-xs text-center">Dispatches</TableHead>
                    <TableHead className="text-xs text-center">Total Qty</TableHead>
                    <TableHead className="text-xs text-right">Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {siteCost.map((s, i) => (
                    <TableRow key={i} className="cursor-pointer hover:bg-muted/50" onClick={(e) => { e.stopPropagation(); drillSite(s.name); }}>
                      <TableCell className="text-xs py-2 font-mono text-muted-foreground">{i + 1}</TableCell>
                      <TableCell className="text-xs font-medium py-2">{s.name}</TableCell>
                      <TableCell className="text-xs text-center py-2">{s.txs}</TableCell>
                      <TableCell className="text-xs text-center py-2 font-mono">{s.qty.toLocaleString()}</TableCell>
                      <TableCell className="text-xs text-right py-2 font-mono font-semibold">{fmtINR(s.value)}</TableCell>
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

export default InsightsAnalytics;
