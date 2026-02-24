import { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Search, Loader2, User, Clock, ArrowDownToLine, ArrowUpFromLine, RotateCcw, Edit } from 'lucide-react';

const ActivityLog = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      // Fetch history with user emails
      const { data, error } = await supabase
        .from('material_history')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);

      if (error) throw error;

      // Get profile emails for created_by users
      const userIds = [...new Set((data || []).map(h => h.created_by).filter(Boolean))];
      let profileMap = new Map<string, string>();

      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, email, full_name')
          .in('id', userIds);

        profiles?.forEach(p => profileMap.set(p.id, p.email || p.full_name || 'Unknown'));
      }

      const enriched = (data || []).map(h => ({
        ...h,
        user_email: h.created_by ? profileMap.get(h.created_by) || h.performed_by || 'Unknown' : h.performed_by || 'System'
      }));

      setHistory(enriched);
    } catch (error) {
      toast.error('Failed to fetch activity log');
    } finally {
      setLoading(false);
    }
  };

  const uniqueUsers = useMemo(() => {
    const users = new Set<string>();
    history.forEach(h => {
      if (h.user_email) users.add(h.user_email);
    });
    return Array.from(users).sort();
  }, [history]);

  const getDateRange = (filter: string) => {
    const now = new Date();
    switch (filter) {
      case 'today': return { start: new Date(now.setHours(0, 0, 0, 0)) };
      case 'week': { const d = new Date(now); d.setDate(d.getDate() - 7); return { start: d }; }
      case 'month': { const d = new Date(now); d.setMonth(d.getMonth() - 1); return { start: d }; }
      default: return null;
    }
  };

  const filtered = useMemo(() => {
    return history.filter(item => {
      const matchesSearch = !search ||
        item.material_name?.toLowerCase().includes(search.toLowerCase()) ||
        item.user_email?.toLowerCase().includes(search.toLowerCase()) ||
        item.performed_by?.toLowerCase().includes(search.toLowerCase()) ||
        item.remarks?.toLowerCase().includes(search.toLowerCase());

      const matchesUser = userFilter === 'all' || item.user_email === userFilter;
      const matchesAction = actionFilter === 'all' || item.action_type === actionFilter;
      const range = getDateRange(dateFilter);
      const matchesDate = !range || new Date(item.created_at) >= range.start;

      return matchesSearch && matchesUser && matchesAction && matchesDate;
    });
  }, [history, search, userFilter, actionFilter, dateFilter]);

  // Group by user for summary
  const userSummary = useMemo(() => {
    const summary = new Map<string, number>();
    history.forEach(h => {
      const email = h.user_email || 'Unknown';
      summary.set(email, (summary.get(email) || 0) + 1);
    });
    return Array.from(summary.entries()).sort((a, b) => b[1] - a[1]);
  }, [history]);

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

  const getActionBadge = (type: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      inward: { label: 'Inward', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
      issue_employee: { label: 'Issue', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
      issue_site: { label: 'Issue (Site)', className: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
      return: { label: 'Return', className: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
      edit: { label: 'Edit', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' },
    };
    return variants[type] || { label: type, className: '' };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Activity Log"
        description="Track all user actions and system activities"
      />

      {/* User Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-6">
        {userSummary.slice(0, 8).map(([email, count]) => (
          <Card
            key={email}
            className={`cursor-pointer transition-all hover:shadow-md ${userFilter === email ? 'ring-2 ring-primary' : ''}`}
            onClick={() => setUserFilter(userFilter === email ? 'all' : email)}
          >
            <CardContent className="p-3">
              <div className="flex items-center gap-2 mb-1">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground truncate">{email}</span>
              </div>
              <div className="text-xl font-bold">{count}</div>
              <div className="text-xs text-muted-foreground">actions</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <Select value={userFilter} onValueChange={setUserFilter}>
          <SelectTrigger>
            <SelectValue placeholder="All Users" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            {uniqueUsers.map(u => (
              <SelectItem key={u} value={u}>{u}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger>
            <SelectValue placeholder="All Actions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="inward">Inward</SelectItem>
            <SelectItem value="issue_employee">Issue (Employee)</SelectItem>
            <SelectItem value="issue_site">Issue (Site)</SelectItem>
            <SelectItem value="return">Return</SelectItem>
            <SelectItem value="edit">Edited</SelectItem>
          </SelectContent>
        </Select>
        <Select value={dateFilter} onValueChange={setDateFilter}>
          <SelectTrigger>
            <SelectValue placeholder="All Time" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Time</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="week">Last 7 Days</SelectItem>
            <SelectItem value="month">Last 30 Days</SelectItem>
          </SelectContent>
        </Select>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Activity Timeline */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Clock className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No activity found</p>
            </CardContent>
          </Card>
        ) : (
          filtered.map(item => {
            const badge = getActionBadge(item.action_type);
            return (
              <Card key={item.id} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-muted">
                      {getActionIcon(item.action_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <Badge variant="outline" className={badge.className}>
                          {badge.label}
                        </Badge>
                        <span className="text-sm font-medium">{item.material_name || 'Unknown'}</span>
                        {item.quantity && (
                          <span className="text-sm text-muted-foreground">Qty: {item.quantity}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <User className="h-3 w-3" />
                        <span className="font-medium text-foreground">{item.user_email}</span>
                        <span>•</span>
                        <span>{new Date(item.created_at).toLocaleString()}</span>
                      </div>
                      {item.remarks && (
                        <p className="text-xs text-muted-foreground mt-1 truncate">{item.remarks}</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </>
  );
};

export default ActivityLog;
