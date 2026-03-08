import { useState, useEffect, useMemo, useCallback } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Search,
  Clock,
  ArrowDownToLine,
  ArrowUpFromLine,
  RotateCcw,
  Edit,
  ChevronLeft,
  ChevronRight,
  Package,
  History as HistoryIcon,
  Filter
} from 'lucide-react';
import { AdvancedFilters } from '@/components/ui/advanced-filters';
import { HistoryDetailDialog } from '@/components/history/HistoryDetailDialog';
import { SkeletonCards, SkeletonTimeline } from '@/components/ui/skeleton-table';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

const ACTION_BADGES: Record<string, { label: string; className: string }> = {
  inward: { label: 'Inward', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
  outward: { label: 'Outward', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
  issue_employee: { label: 'Issue (Employee)', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  issue_site: { label: 'Issue (Site)', className: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
  return: { label: 'Return', className: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
  edit: { label: 'Edited', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' },
  transfer: { label: 'Transfer', className: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20' },
  status_change: { label: 'Status', className: 'bg-slate-500/10 text-slate-600 border-slate-500/20' },
};

const getActionIcon = (type: string) => {
  switch (type) {
    case 'inward': return <ArrowDownToLine className="h-4 w-4 text-green-600" />;
    case 'outward':
    case 'issue_employee':
    case 'issue_site': return <ArrowUpFromLine className="h-4 w-4 text-orange-600" />;
    case 'return': return <RotateCcw className="h-4 w-4 text-blue-600" />;
    case 'edit': return <Edit className="h-4 w-4 text-yellow-600" />;
    default: return <Clock className="h-4 w-4 text-muted-foreground" />;
  }
};

const History = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => { fetchHistory(); }, []);

  const fetchHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('material_history')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;

      const userIds = [...new Set((data || []).map(h => h.created_by).filter(Boolean))];
      let profileMap = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: profiles } = await supabase.from('profiles').select('id, email').in('id', userIds);
        profiles?.forEach(p => profileMap.set(p.id, p.email || ''));
      }

      setHistory((data || []).map(h => ({
        ...h,
        user_email: h.created_by ? profileMap.get(h.created_by) || h.performed_by : h.performed_by
      })));
    } catch (error) {
      toast.error('Failed to fetch history');
    } finally {
      setLoading(false);
    }
  };

  const getDateFilterRange = useCallback((filter: string) => {
    const now = new Date();
    switch (filter) {
      case 'today': return new Date(now.getFullYear(), now.getMonth(), now.getDate());
      case 'week': { const d = new Date(now); d.setDate(d.getDate() - 7); return d; }
      case 'month': { const d = new Date(now); d.setMonth(d.getMonth() - 1); return d; }
      default: return null;
    }
  }, []);

  const filteredHistory = useMemo(() => {
    const q = search.toLowerCase().trim();
    const dateStart = getDateFilterRange(dateFilter);

    return history.filter((item) => {
      if (q && !(
        item.material_name?.toLowerCase().includes(q) ||
        item.performed_by?.toLowerCase().includes(q) ||
        item.user_email?.toLowerCase().includes(q) ||
        item.employee_name?.toLowerCase().includes(q) ||
        item.site_name?.toLowerCase().includes(q) ||
        item.vendor_name?.toLowerCase().includes(q) ||
        item.invoice_number?.toLowerCase().includes(q) ||
        item.remarks?.toLowerCase().includes(q)
      )) return false;

      if (actionFilter !== 'all' && item.action_type !== actionFilter) return false;
      if (dateStart && new Date(item.created_at) < dateStart) return false;
      return true;
    });
  }, [history, search, actionFilter, dateFilter, getDateFilterRange]);

  const totalPages = Math.ceil(filteredHistory.length / PAGE_SIZE);
  const paginatedHistory = useMemo(
    () => filteredHistory.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredHistory, page]
  );

  const groupedHistory = useMemo(() => {
    const groups: Record<string, any[]> = {};
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();

    paginatedHistory.forEach(item => {
      const date = new Date(item.created_at);
      let groupKey = date.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });

      if (date.toDateString() === today) groupKey = 'Today';
      else if (date.toDateString() === yesterday) groupKey = 'Yesterday';

      if (!groups[groupKey]) groups[groupKey] = [];
      groups[groupKey].push(item);
    });
    return groups;
  }, [paginatedHistory]);

  const summaryStats = useMemo(() => {
    const last24h = new Date(Date.now() - 86400000);
    const recent = history.filter(h => new Date(h.created_at) > last24h);
    return {
      total: filteredHistory.length,
      inwards: recent.filter(h => h.action_type === 'inward').length,
      outwards: recent.filter(h => h.action_type === 'outward' || h.action_type.startsWith('issue')).length,
      recentCount: recent.length
    };
  }, [history, filteredHistory]);

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  }, []);

  const filterConfig = [
    {
      key: 'action', label: 'All Actions', value: actionFilter, onChange: (v: string) => { setActionFilter(v); setPage(1); },
      options: [
        { value: 'all', label: 'All Actions' },
        { value: 'inward', label: 'Inward' },
        { value: 'issue_employee', label: 'Issue (Employee)' },
        { value: 'issue_site', label: 'Issue (Site)' },
        { value: 'return', label: 'Return' },
        { value: 'edit', label: 'Edited' },
        { value: 'transfer', label: 'Transfer' },
      ]
    },
    {
      key: 'date', label: 'All Time', value: dateFilter, onChange: (v: string) => { setDateFilter(v); setPage(1); },
      options: [
        { value: 'all', label: 'All Time' },
        { value: 'today', label: 'Today' },
        { value: 'week', label: 'Last 7 Days' },
        { value: 'month', label: 'Last 30 Days' },
      ]
    }
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Activity Stream" description="Live audit trail of all inventory movements" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCards count={4} />
        </div>
        <div className="space-y-6 mt-8">
          <SkeletonTimeline count={8} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <PageHeader
          title="Activity Stream"
          description="Complete historical record of every inventory movement and adjustment"
          className="pb-0 mb-0"
        />

        {/* Search and Filters Hub */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-background/40 backdrop-blur-xl p-3 rounded-[24px] border border-white/20 shadow-xl w-full lg:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search stream..."
              value={search}
              onChange={handleSearchChange}
              className="pl-9 h-10 bg-muted/20 border-none rounded-xl focus-visible:ring-primary/30"
            />
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <AdvancedFilters filters={filterConfig} className="mb-0 grid-cols-2 gap-4" />
          </div>
        </div>
      </div>

      {/* Grouped Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Records', value: summaryStats.total, icon: HistoryIcon, color: 'blue' },
          { label: 'Past 24 Hours', value: summaryStats.recentCount, icon: Clock, color: 'purple' },
          { label: 'Recent Inwards', value: summaryStats.inwards, icon: ArrowDownToLine, color: 'emerald' },
          { label: 'Recent Outwards', value: summaryStats.outwards, icon: ArrowUpFromLine, color: 'orange' }
        ].map((stat, i) => (
          <div key={i} className="bg-background/40 backdrop-blur-md border border-white/10 p-4 rounded-[24px] shadow-sm flex items-center gap-4 group hover:border-primary/30 transition-all">
            <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center bg-muted/50 transition-transform group-hover:scale-110",
              stat.color === 'blue' ? 'text-blue-600' :
                stat.color === 'purple' ? 'text-purple-600' :
                  stat.color === 'emerald' ? 'text-emerald-600' : 'text-orange-600'
            )}>
              <stat.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">{stat.label}</p>
              <h4 className="text-xl font-black">{stat.value}</h4>
            </div>
          </div>
        ))}
      </div>

      {/* Timeline View */}
      <div className="relative">
        {paginatedHistory.length === 0 ? (
          <Card className="rounded-[32px] border-dashed py-20 bg-background/20">
            <CardContent className="flex flex-col items-center justify-center text-center">
              <div className="h-16 w-16 rounded-full bg-muted/50 flex items-center justify-center mb-4">
                <Search className="h-8 w-8 text-muted-foreground opacity-40" />
              </div>
              <h3 className="font-bold text-lg" >No activities found</h3>
              <p className="text-muted-foreground text-sm max-w-xs mx-auto">Try adjusting your search or filters to see more historical data.</p>
              <Button variant="link" className="mt-2" onClick={() => { setSearch(''); setActionFilter('all'); setDateFilter('all'); }}>
                Clear all filters
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-10">
            {Object.entries(groupedHistory).map(([groupKey, items]) => (
              <div key={groupKey} className="space-y-4">
                <div className="flex items-center gap-4">
                  <h3 className="font-black text-sm uppercase tracking-[0.2em] text-muted-foreground/80 flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                    {groupKey}
                  </h3>
                  <div className="h-[1px] flex-1 bg-gradient-to-r from-muted to-transparent" />
                </div>

                <div className="flex flex-col gap-3 ml-2 border-l-2 border-muted/30 pl-6 pb-2">
                  {items.map((item) => {
                    const badge = ACTION_BADGES[item.action_type] || { label: item.action_type, className: '' };
                    return (
                      <div
                        key={item.id}
                        className="relative group cursor-pointer"
                        onClick={() => { setSelectedItem(item); setDetailOpen(true); }}
                      >
                        {/* Timeline Dot */}
                        <div className="absolute -left-[31px] top-6 h-3 w-3 rounded-full border-2 border-background bg-muted-foreground group-hover:bg-primary transition-colors z-10 shadow-sm" />

                        <Card className="rounded-[24px] border-none shadow-md hover:shadow-xl transition-all duration-300 bg-background/60 backdrop-blur-sm group-hover:bg-background/80 group-hover:-translate-y-0.5">
                          <CardContent className="p-4 sm:p-5">
                            <div className="flex flex-col md:flex-row md:items-center gap-4">
                              <div className={cn("h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 shadow-inner group-hover:rotate-3 transition-transform",
                                badge.className.includes('green') ? 'bg-green-500/10' :
                                  badge.className.includes('orange') ? 'bg-orange-500/10' :
                                    badge.className.includes('blue') ? 'bg-blue-500/10' :
                                      badge.className.includes('purple') ? 'bg-purple-500/10' :
                                        badge.className.includes('teal') ? 'bg-teal-500/10' :
                                          badge.className.includes('yellow') ? 'bg-yellow-500/10' : 'bg-muted/50'
                              )}>
                                {getActionIcon(item.action_type)}
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-1">
                                  <Badge variant="outline" className={cn("text-[9px] font-black uppercase tracking-tighter h-5", badge.className)}>
                                    {badge.label}
                                  </Badge>
                                  <h4 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                                    {item.material_name || 'Generic Material'}
                                  </h4>
                                  {item.quantity && (
                                    <span className="text-[10px] font-black bg-primary/10 text-primary px-2 py-0.5 rounded-full ring-1 ring-primary/20">
                                      QTY: {item.quantity}
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-[11px] text-muted-foreground mt-2 font-medium">
                                  <div className="flex items-center gap-1.5 min-w-[120px]">
                                    <span className="text-foreground/70">Performed by:</span>
                                    <span className="text-foreground font-bold">{item.user_email || item.performed_by}</span>
                                  </div>

                                  {item.site_name && (
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-foreground/70">Location:</span>
                                      <span className="text-foreground font-bold px-1.5 py-0.5 rounded bg-blue-500/5 text-blue-600 border border-blue-500/10">{item.site_name}</span>
                                    </div>
                                  )}

                                  {item.employee_name && (
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-foreground/70">Issued to:</span>
                                      <span className="text-foreground font-bold px-1.5 py-0.5 rounded bg-purple-500/5 text-purple-600 border border-purple-500/10">{item.employee_name}</span>
                                    </div>
                                  )}
                                </div>

                                {item.field_changed && (
                                  <div className="mt-3 p-2 rounded-xl bg-yellow-500/5 border border-yellow-500/10 inline-block overflow-hidden max-w-full">
                                    <p className="text-[10px] text-yellow-700 font-bold truncate">
                                      ✏️ MODIFIED {item.field_changed.toUpperCase()}:
                                      <span className="text-muted-foreground mx-2 line-through opacity-50">{item.old_value}</span>
                                      <span className="text-yellow-600">→ {item.new_value}</span>
                                    </p>
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center border-t md:border-t-0 md:border-l border-muted/20 pt-3 md:pt-0 md:pl-6 shrink-0 gap-2">
                                <div className="flex items-center gap-1.5 text-foreground font-black text-sm tabular-nums">
                                  <Clock className="h-3 w-3 text-muted-foreground" />
                                  {new Date(item.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                                </div>
                                <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest bg-muted/30 px-2 py-0.5 rounded-full">
                                  Ref: #{item.id.split('-')[0]}
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-6 border-t border-muted/20">
          <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
            Showing <span className="text-foreground">{(page - 1) * PAGE_SIZE + 1}</span> to {Math.min(page * PAGE_SIZE, filteredHistory.length)} of {filteredHistory.length} entries
          </p>
          <div className="flex items-center gap-1.5 bg-background/50 p-1.5 rounded-2xl border shadow-sm">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 rounded-xl hover:bg-primary/10 transition-colors"
              onClick={() => { setPage(p => Math.max(1, p - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              disabled={page === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
              let pn: number;
              if (totalPages <= 5) pn = i + 1;
              else if (page <= 3) pn = i + 1;
              else if (page >= totalPages - 2) pn = totalPages - 4 + i;
              else pn = page - 2 + i;

              const isActive = page === pn;
              return (
                <Button
                  key={pn}
                  variant={isActive ? 'default' : 'ghost'}
                  size="sm"
                  className={cn("h-8 w-8 p-0 text-xs font-bold rounded-xl transition-all", isActive ? "shadow-md scale-110" : "hover:bg-primary/10")}
                  onClick={() => { setPage(pn); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                >
                  {pn}
                </Button>
              );
            })}

            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 rounded-xl hover:bg-primary/10 transition-colors"
              onClick={() => { setPage(p => Math.min(totalPages, p + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              disabled={page === totalPages}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <HistoryDetailDialog
        open={detailOpen}
        onClose={() => { setDetailOpen(false); setSelectedItem(null); }}
        item={selectedItem}
      />
    </div>
  );
};

export default History;
