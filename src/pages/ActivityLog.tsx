import { useState, useEffect, useMemo, useCallback } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Search, User, Clock, ArrowDownToLine, ArrowUpFromLine, RotateCcw, Edit, ChevronLeft, ChevronRight } from 'lucide-react';
import { SkeletonCards, SkeletonTimeline } from '@/components/ui/skeleton-table';

const PAGE_SIZE = 25;

const ACTION_BADGES: Record<string, { label: string; className: string }> = {
  inward: { label: 'Inward', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
  issue_employee: { label: 'Issue', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  issue_site: { label: 'Issue (Site)', className: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
  return: { label: 'Return', className: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
  edit: { label: 'Edit', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' },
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

const ActivityLog = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [page, setPage] = useState(1);

  useEffect(() => { fetchHistory(); }, []);

  const fetchHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('material_history')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (error) throw error;

      const userIds = [...new Set((data || []).map(h => h.created_by).filter(Boolean))];
      let profileMap = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: profiles } = await supabase.from('profiles').select('id, email, full_name').in('id', userIds);
        profiles?.forEach(p => profileMap.set(p.id, p.email || p.full_name || 'Unknown'));
      }

      setHistory((data || []).map(h => ({
        ...h,
        user_email: h.created_by ? profileMap.get(h.created_by) || h.performed_by || 'Unknown' : h.performed_by || 'System'
      })));
    } catch (error) {
      toast.error('Failed to fetch activity log');
    } finally {
      setLoading(false);
    }
  };

  const uniqueUsers = useMemo(() => {
    const users = new Set<string>();
    history.forEach(h => { if (h.user_email) users.add(h.user_email); });
    return Array.from(users).sort();
  }, [history]);

  const getDateRange = useCallback((filter: string) => {
    const now = new Date();
    switch (filter) {
      case 'today': return new Date(now.getFullYear(), now.getMonth(), now.getDate());
      case 'week': { const d = new Date(now); d.setDate(d.getDate() - 7); return d; }
      case 'month': { const d = new Date(now); d.setMonth(d.getMonth() - 1); return d; }
      default: return null;
    }
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    const dateStart = getDateRange(dateFilter);

    return history.filter(item => {
      if (q && !(
        item.material_name?.toLowerCase().includes(q) ||
        item.user_email?.toLowerCase().includes(q) ||
        item.performed_by?.toLowerCase().includes(q) ||
        item.remarks?.toLowerCase().includes(q)
      )) return false;

      if (userFilter !== 'all' && item.user_email !== userFilter) return false;
      if (actionFilter !== 'all' && item.action_type !== actionFilter) return false;
      if (dateStart && new Date(item.created_at) < dateStart) return false;
      return true;
    });
  }, [history, search, userFilter, actionFilter, dateFilter, getDateRange]);

  const userSummary = useMemo(() => {
    const summary = new Map<string, number>();
    history.forEach(h => {
      const email = h.user_email || 'Unknown';
      summary.set(email, (summary.get(email) || 0) + 1);
    });
    return Array.from(summary.entries()).sort((a, b) => b[1] - a[1]);
  }, [history]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginatedData = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  }, []);

  if (loading) {
    return (
      <>
        <PageHeader title="Activity Log" description="Track all user actions and system activities" />
        <div className="space-y-4">
          <SkeletonCards count={4} />
          <SkeletonTimeline count={6} />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Activity Log" description="Track all user actions and system activities" />

      {/* User Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-6">
        {userSummary.slice(0, 8).map(([email, count]) => (
          <Card
            key={email}
            className={`cursor-pointer transition-all hover:shadow-md ${userFilter === email ? 'ring-2 ring-primary border-primary' : ''}`}
            onClick={() => { setUserFilter(userFilter === email ? 'all' : email); setPage(1); }}
          >
            <CardContent className="p-3">
              <div className="flex items-center gap-2 mb-1">
                <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-3 w-3 text-primary" />
                </div>
                <span className="text-xs text-muted-foreground truncate">{email}</span>
              </div>
              <div className="text-xl font-bold">{count}</div>
              <div className="text-[11px] text-muted-foreground">actions</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <Select value={userFilter} onValueChange={(v) => { setUserFilter(v); setPage(1); }}>
          <SelectTrigger><SelectValue placeholder="All Users" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            {uniqueUsers.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v); setPage(1); }}>
          <SelectTrigger><SelectValue placeholder="All Actions" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="inward">Inward</SelectItem>
            <SelectItem value="issue_employee">Issue (Employee)</SelectItem>
            <SelectItem value="issue_site">Issue (Site)</SelectItem>
            <SelectItem value="return">Return</SelectItem>
            <SelectItem value="edit">Edited</SelectItem>
          </SelectContent>
        </Select>
        <Select value={dateFilter} onValueChange={(v) => { setDateFilter(v); setPage(1); }}>
          <SelectTrigger><SelectValue placeholder="All Time" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Time</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="week">Last 7 Days</SelectItem>
            <SelectItem value="month">Last 30 Days</SelectItem>
          </SelectContent>
        </Select>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search..." value={search} onChange={handleSearchChange} className="pl-9" />
        </div>
      </div>

      {/* Summary */}
      <div className="mb-3">
        <Badge variant="secondary" className="text-xs px-3 py-1">{filtered.length} activities</Badge>
      </div>

      {/* Timeline */}
      <div className="space-y-2">
        {paginatedData.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Clock className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No activity found</p>
            </CardContent>
          </Card>
        ) : (
          paginatedData.map(item => {
            const badge = ACTION_BADGES[item.action_type] || { label: item.action_type, className: '' };
            return (
              <Card key={item.id} className="hover:shadow-lg transition-all group border-l-4"
                style={{ borderLeftColor: badge.className.includes('green') ? '#16a34a' : badge.className.includes('orange') ? '#ea580c' : badge.className.includes('blue') ? '#2563eb' : badge.className.includes('teal') ? '#0d9488' : badge.className.includes('yellow') ? '#ca8a04' : '#64748b' }}
              >
                <CardContent className="p-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-muted/80 group-hover:bg-primary/10 transition-colors shrink-0">
                      {getActionIcon(item.action_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <Badge variant="outline" className={`text-[11px] font-semibold ${badge.className}`}>{badge.label}</Badge>
                        <span className="text-sm font-bold">{item.material_name || 'Unknown'}</span>
                        {item.quantity && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">×{item.quantity}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <User className="h-3 w-3" />
                        <span className="font-medium text-foreground">{item.user_email}</span>
                        <span>•</span>
                        <span>{new Date(item.created_at).toLocaleDateString('en-US', { day: '2-digit', month: 'short' })} {new Date(item.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}</span>
                      </div>
                      {item.remarks && (
                        <p className="text-[11px] text-muted-foreground mt-1 truncate italic">{item.remarks}</p>
                      )}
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
    </>
  );
};

export default ActivityLog;
