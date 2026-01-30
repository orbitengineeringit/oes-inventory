import { useState, useEffect, useMemo } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Search, Loader2, Clock, ArrowDownToLine, ArrowUpFromLine, RotateCcw, Edit } from 'lucide-react';
import { AdvancedFilters } from '@/components/ui/advanced-filters';

const History = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('material_history')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);
      
      if (error) throw error;
      setHistory(data || []);
    } catch (error) {
      toast.error('Failed to fetch history');
    } finally {
      setLoading(false);
    }
  };

  const getActionIcon = (type: string) => {
    switch (type) {
      case 'inward':
        return <ArrowDownToLine className="h-4 w-4 text-green-600" />;
      case 'outward':
      case 'issue_employee':
      case 'issue_site':
        return <ArrowUpFromLine className="h-4 w-4 text-orange-600" />;
      case 'return':
        return <RotateCcw className="h-4 w-4 text-blue-600" />;
      case 'edit':
        return <Edit className="h-4 w-4 text-yellow-600" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getActionBadge = (type: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      inward: { label: 'Inward', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
      outward: { label: 'Outward', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
      issue_employee: { label: 'Issue (Employee)', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
      issue_site: { label: 'Issue (Site)', className: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
      return: { label: 'Return', className: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
      edit: { label: 'Edited', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' },
      transfer: { label: 'Transfer', className: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20' },
    };
    return variants[type] || { label: type, className: '' };
  };

  // Get unique materials from history for filter
  const uniqueMaterials = useMemo(() => {
    const materialSet = new Set<string>();
    history.forEach(h => {
      if (h.material_name) materialSet.add(h.material_name);
    });
    return Array.from(materialSet).sort();
  }, [history]);

  // Date filter helper
  const getDateFilterRange = (filter: string) => {
    const now = new Date();
    switch (filter) {
      case 'today':
        return { start: new Date(now.setHours(0, 0, 0, 0)) };
      case 'week':
        const weekStart = new Date(now);
        weekStart.setDate(weekStart.getDate() - 7);
        return { start: weekStart };
      case 'month':
        const monthStart = new Date(now);
        monthStart.setMonth(monthStart.getMonth() - 1);
        return { start: monthStart };
      default:
        return null;
    }
  };

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const matchesSearch =
        !search ||
        item.material_name?.toLowerCase().includes(search.toLowerCase()) ||
        item.performed_by?.toLowerCase().includes(search.toLowerCase()) ||
        item.employee_name?.toLowerCase().includes(search.toLowerCase()) ||
        item.site_name?.toLowerCase().includes(search.toLowerCase()) ||
        item.vendor_name?.toLowerCase().includes(search.toLowerCase()) ||
        item.invoice_number?.toLowerCase().includes(search.toLowerCase()) ||
        item.remarks?.toLowerCase().includes(search.toLowerCase());

      const matchesAction = actionFilter === 'all' || item.action_type === actionFilter;

      const dateRange = getDateFilterRange(dateFilter);
      const matchesDate = !dateRange || new Date(item.created_at) >= dateRange.start;

      return matchesSearch && matchesAction && matchesDate;
    });
  }, [history, search, actionFilter, dateFilter]);

  // Advanced filter configuration
  const filterConfig = [
    {
      key: 'action',
      label: 'All Actions',
      value: actionFilter,
      onChange: setActionFilter,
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
      key: 'date',
      label: 'All Time',
      value: dateFilter,
      onChange: setDateFilter,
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
      <MainLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PageHeader
        title="History"
        description="Complete audit trail of all material transactions"
      />

      {/* Advanced Filters */}
      <AdvancedFilters filters={filterConfig} />

      {/* Search */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by material, person, employee, site, invoice..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* History Timeline */}
      <div className="space-y-3">
        {filteredHistory.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Clock className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No history found</p>
            </CardContent>
          </Card>
        ) : (
          filteredHistory.map((item) => {
            const badge = getActionBadge(item.action_type);
            return (
              <Card key={item.id} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <div className="p-2 rounded-lg bg-muted">
                      {getActionIcon(item.action_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <Badge variant="outline" className={badge.className}>
                          {badge.label}
                        </Badge>
                        <span className="text-sm font-medium">
                          {item.material_name || 'Unknown Material'}
                        </span>
                        {item.quantity && (
                          <span className="text-sm text-muted-foreground">
                            Qty: {item.quantity}
                          </span>
                        )}
                      </div>

                      <div className="text-sm text-muted-foreground space-y-1">
                        {item.performed_by && (
                          <p>By: <span className="text-foreground">{item.performed_by}</span></p>
                        )}
                        {item.employee_name && (
                          <p>Employee: <span className="text-foreground">{item.employee_name}</span></p>
                        )}
                        {item.site_name && (
                          <p>Site: <span className="text-foreground">{item.site_name}</span></p>
                        )}
                        {item.vendor_name && (
                          <p>Vendor: <span className="text-foreground">{item.vendor_name}</span></p>
                        )}
                        {item.from_location && (
                          <p>From: <span className="text-foreground">{item.from_location}</span></p>
                        )}
                        {item.to_location && (
                          <p>To: <span className="text-foreground">{item.to_location}</span></p>
                        )}
                        {item.condition && (
                          <p>Condition: <span className="text-foreground capitalize">{item.condition}</span></p>
                        )}
                        {item.invoice_number && (
                          <p>Invoice: <span className="text-foreground">{item.invoice_number}</span></p>
                        )}
                        {item.field_changed && (
                          <p className="text-yellow-600">
                            Changed: {item.field_changed} • 
                            "{item.old_value}" → "{item.new_value}"
                          </p>
                        )}
                        {item.edit_reason && (
                          <p>Reason: <span className="text-foreground">{item.edit_reason}</span></p>
                        )}
                        {item.remarks && (
                          <p>Remarks: <span className="text-foreground">{item.remarks}</span></p>
                        )}
                      </div>
                    </div>
                    <div className="text-right text-xs text-muted-foreground whitespace-nowrap">
                      <p>{new Date(item.created_at).toLocaleDateString()}</p>
                      <p>{new Date(item.created_at).toLocaleTimeString()}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </MainLayout>
  );
};

export default History;
