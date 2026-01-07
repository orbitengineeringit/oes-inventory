import { useEffect, useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import {
  Package,
  Users,
  Building2,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Clock,
  Loader2
} from 'lucide-react';

interface DashboardStats {
  totalMaterials: number;
  totalEmployees: number;
  totalSites: number;
  lowStockCount: number;
  recentTransactions: any[];
}

const Dashboard = () => {
  const [stats, setStats] = useState<DashboardStats>({
    totalMaterials: 0,
    totalEmployees: 0,
    totalSites: 0,
    lowStockCount: 0,
    recentTransactions: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [materialsRes, employeesRes, sitesRes, historyRes] = await Promise.all([
          supabase.from('materials').select('id', { count: 'exact' }).eq('is_active', true),
          supabase.from('employees').select('id', { count: 'exact' }).eq('is_active', true),
          supabase.from('sites').select('id', { count: 'exact' }).eq('is_active', true),
          supabase.from('material_history')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(10)
        ]);

        setStats({
          totalMaterials: materialsRes.count || 0,
          totalEmployees: employeesRes.count || 0,
          totalSites: sitesRes.count || 0,
          lowStockCount: 0,
          recentTransactions: historyRes.data || []
        });
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const getActionBadge = (actionType: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      inward: { label: 'Inward', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
      outward: { label: 'Outward', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
      issue_employee: { label: 'Issued', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
      issue_site: { label: 'Site Issue', className: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
      return: { label: 'Returned', className: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
      edit: { label: 'Edited', className: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' },
    };
    return variants[actionType] || { label: actionType, className: '' };
  };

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
        title="Dashboard"
        description="Overview of your inventory and materials"
      />

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          title="Total Materials"
          value={stats.totalMaterials}
          icon={Package}
          subtitle="Active items in inventory"
        />
        <StatCard
          title="Employees"
          value={stats.totalEmployees}
          icon={Users}
          subtitle="Active employees"
        />
        <StatCard
          title="Active Sites"
          value={stats.totalSites}
          icon={Building2}
          subtitle="Ongoing projects"
        />
        <StatCard
          title="Low Stock Alerts"
          value={stats.lowStockCount}
          icon={AlertTriangle}
          subtitle="Items below reorder level"
          iconClassName="bg-destructive/10"
        />
      </div>

      {/* Quick Actions & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <a
              href="/inward"
              className="flex items-center gap-3 p-4 rounded-lg bg-green-500/10 hover:bg-green-500/20 transition-colors"
            >
              <ArrowDownToLine className="h-5 w-5 text-green-600" />
              <span className="font-medium text-green-700">New Inward</span>
            </a>
            <a
              href="/outward"
              className="flex items-center gap-3 p-4 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 transition-colors"
            >
              <ArrowUpFromLine className="h-5 w-5 text-orange-600" />
              <span className="font-medium text-orange-700">New Outward</span>
            </a>
            <a
              href="/materials"
              className="flex items-center gap-3 p-4 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 transition-colors"
            >
              <Package className="h-5 w-5 text-blue-600" />
              <span className="font-medium text-blue-700">Add Material</span>
            </a>
            <a
              href="/employees"
              className="flex items-center gap-3 p-4 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 transition-colors"
            >
              <Users className="h-5 w-5 text-purple-600" />
              <span className="font-medium text-purple-700">Add Employee</span>
            </a>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.recentTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <Clock className="h-8 w-8 mb-2" />
                <p>No recent activity</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.recentTransactions.map((tx) => {
                  const badge = getActionBadge(tx.action_type);
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between py-2 border-b border-border last:border-0"
                    >
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className={badge.className}>
                          {badge.label}
                        </Badge>
                        <div>
                          <p className="text-sm font-medium">{tx.material_name || 'Material'}</p>
                          <p className="text-xs text-muted-foreground">
                            {tx.performed_by || 'System'} • Qty: {tx.quantity || '-'}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(tx.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default Dashboard;
