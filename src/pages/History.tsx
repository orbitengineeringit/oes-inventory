import { useState, useEffect, useMemo, useCallback } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Search, Clock, ArrowDownToLine, ArrowUpFromLine, RotateCcw, Edit, ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { CategoryIcon } from '@/components/ui/category-icon';
import { AdvancedFilters } from '@/components/ui/advanced-filters';
import { HistoryDetailDialog } from '@/components/history/HistoryDetailDialog';
import { SkeletonCards, SkeletonTimeline } from '@/components/ui/skeleton-table';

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

  // Reset page when filters change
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
      <>
        <PageHeader title="History" description="Complete audit trail of all material transactions" />
        <div className="space-y-4">
          <SkeletonCards count={2} />
          <SkeletonTimeline count={6} />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="History" description="Complete audit trail of all material transactions" />

      {/* Summary strip */}
      <div className="flex flex-wrap gap-2 mb-4">
        <Badge variant="secondary" className="text-sm px-3 py-1">
          {filteredHistory.length} records
        </Badge>
        {actionFilter !== 'all' && (
          <Badge variant="outline" className={ACTION_BADGES[actionFilter]?.className}>
            {ACTION_BADGES[actionFilter]?.label}
          </Badge>
        )}
      </div>

      <AdvancedFilters filters={filterConfig} />

      <div className="mb-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by material, person, site, invoice..."
            value={search}
            onChange={handleSearchChange}
            className="pl-9"
          />
        </div>
      </div>

      <div className="space-y-2">
        {paginatedHistory.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Clock className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No history found</p>
            </CardContent>
          </Card>
        ) : (
          paginatedHistory.map((item) => {
            const badge = ACTION_BADGES[item.action_type] || { label: item.action_type, className: '' };
            return (
              <Card
                key={item.id}
                className="hover:shadow-lg transition-all cursor-pointer hover:border-primary/40 group border-l-4"
                style={{ borderLeftColor: badge.className.includes('green') ? '#16a34a' : badge.className.includes('orange') ? '#ea580c' : badge.className.includes('blue') ? '#2563eb' : badge.className.includes('teal') ? '#0d9488' : badge.className.includes('yellow') ? '#ca8a04' : badge.className.includes('purple') ? '#9333ea' : '#64748b' }}
                onClick={() => { setSelectedItem(item); setDetailOpen(true); }}
              >
                <CardContent className="p-3 sm:p-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-muted/80 group-hover:bg-primary/10 transition-colors shrink-0">
                      {getActionIcon(item.action_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1.5">
                        <Badge variant="outline" className={`text-[11px] font-semibold ${badge.className}`}>
                          {badge.label}
                        </Badge>
                        <span className="text-sm font-bold truncate">
                          {item.material_name || 'Unknown Material'}
                        </span>
                        {item.quantity && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                            ×{item.quantity}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-muted-foreground space-y-0.5">
                        {item.user_email && (
                          <p>👤 <span className="text-foreground font-medium">{item.user_email}</span></p>
                        )}
                        {item.employee_name && <p>Employee: <span className="text-foreground">{item.employee_name}</span></p>}
                        {item.site_name && <p>🏗️ Site: <span className="text-foreground">{item.site_name}</span></p>}
                        {item.field_changed && (
                          <p className="text-yellow-600 font-medium">
                            ✏️ {item.field_changed}: "{item.old_value}" → "{item.new_value}"
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                      <p className="font-semibold text-foreground">{new Date(item.created_at).toLocaleDateString()}</p>
                      <p>{new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-xs text-muted-foreground">
            Page <span className="font-semibold text-foreground">{page}</span> of <span className="font-semibold text-foreground">{totalPages}</span>
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
              let pn: number;
              if (totalPages <= 5) pn = i + 1;
              else if (page <= 3) pn = i + 1;
              else if (page >= totalPages - 2) pn = totalPages - 4 + i;
              else pn = page - 2 + i;
              return (
                <Button key={pn} variant={page === pn ? 'default' : 'outline'} size="sm" className="h-8 w-8 p-0 text-xs" onClick={() => setPage(pn)}>
                  {pn}
                </Button>
              );
            })}
            <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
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
    </>
  );
};

export default History;
