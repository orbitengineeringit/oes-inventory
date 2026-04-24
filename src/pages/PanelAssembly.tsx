import { useState, useEffect } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/ui/data-table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Plus, Eye, Package, Wrench, Play, CheckCircle2, Truck, Users } from 'lucide-react';
import CreatePanelDialog from '@/components/panel/CreatePanelDialog';
import PanelDetailDialog from '@/components/panel/PanelDetailDialog';

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  planning: { label: 'Planning', color: 'bg-blue-500/10 text-blue-600 border-blue-300', icon: Package },
  assembly: { label: 'Assembly', color: 'bg-orange-500/10 text-orange-600 border-orange-300', icon: Wrench },
  testing: { label: 'Testing', color: 'bg-purple-500/10 text-purple-600 border-purple-300', icon: Play },
  ready: { label: 'Ready', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-300', icon: CheckCircle2 },
  dispatched: { label: 'Dispatched', color: 'bg-indigo-500/10 text-indigo-600 border-indigo-300', icon: Truck },
};

const PRIORITY_CONFIG: Record<string, { label: string; variant: 'destructive' | 'secondary' | 'outline' }> = {
  urgent: { label: 'Urgent', variant: 'destructive' },
  high: { label: 'High', variant: 'secondary' },
  normal: { label: 'Normal', variant: 'outline' },
  low: { label: 'Low', variant: 'outline' },
};

const PanelAssembly = () => {
  const { user } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [bomItems, setBomItems] = useState<any[]>([]);
  const [teamCounts, setTeamCounts] = useState<Record<string, number>>({});
  const [teamMembers, setTeamMembers] = useState<any[]>([]);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [projRes, siteRes, matRes, invRes, empRes, teamRes] = await Promise.all([
        supabase.from('panel_projects').select('*, sites(name)').order('created_at', { ascending: false }),
        supabase.from('sites').select('*').eq('is_active', true).order('name'),
        supabase.from('materials').select('*, categories(name)').eq('is_active', true).order('name'),
        supabase.from('inventory').select('*'),
        supabase.from('employees').select('id, name, designation_id, status, is_active').eq('is_active', true).order('name'),
        supabase.from('panel_team_members').select('panel_project_id'),
      ]);
      setProjects(projRes.data || []);
      setSites(siteRes.data || []);
      setMaterials(matRes.data || []);
      setInventory(invRes.data || []);
      setEmployees(empRes.data || []);
      
      // Build team counts map
      const counts: Record<string, number> = {};
      (teamRes.data || []).forEach((t: any) => {
        counts[t.panel_project_id] = (counts[t.panel_project_id] || 0) + 1;
      });
      setTeamCounts(counts);
    } catch {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const fetchBOM = async (projectId: string) => {
    const { data } = await supabase.from('panel_bom').select('*, materials(name, unit, categories(name))').eq('panel_project_id', projectId);
    setBomItems(data || []);
  };

  const fetchTeam = async (projectId: string) => {
    const { data } = await supabase.from('panel_team_members').select('*, employees(name, mobile)').eq('panel_project_id', projectId);
    setTeamMembers(data || []);
  };

  const openDetail = async (project: any) => {
    setSelectedProject(project);
    await Promise.all([fetchBOM(project.id), fetchTeam(project.id)]);
    setDetailOpen(true);
  };

  const handleDetailRefresh = async () => {
    if (!selectedProject) return;
    await Promise.all([
      fetchBOM(selectedProject.id),
      fetchData(),
    ]);
    // Refresh selected project
    const { data } = await supabase.from('panel_projects').select('*, sites(name)').eq('id', selectedProject.id).single();
    if (data) setSelectedProject(data);
  };

  const handleTeamRefresh = async () => {
    if (selectedProject) await fetchTeam(selectedProject.id);
  };

  const columns = [
    {
      key: 'name', header: 'Panel Name',
      render: (item: any) => (
        <div>
          <span className="font-semibold">{item.name}</span>
          <p className="text-xs text-muted-foreground">{item.panel_type}</p>
        </div>
      ),
    },
    {
      key: 'site', header: 'Site',
      render: (item: any) => <Badge variant="outline">{item.sites?.name || '-'}</Badge>,
    },
    {
      key: 'client_name', header: 'Client',
      render: (item: any) => <span className="text-sm">{item.client_name || '-'}</span>,
    },
    {
      key: 'team', header: 'Team',
      render: (item: any) => {
        const count = teamCounts[item.id] || 0;
        return count > 0 ? (
          <Badge variant="secondary" className="text-[10px]">
            <Users className="h-3 w-3 mr-1" />{count}
          </Badge>
        ) : <span className="text-xs text-muted-foreground">-</span>;
      },
    },
    {
      key: 'priority', header: 'Priority',
      render: (item: any) => {
        const cfg = PRIORITY_CONFIG[item.priority] || PRIORITY_CONFIG.normal;
        return <Badge variant={cfg.variant} className="text-[10px]">{cfg.label}</Badge>;
      },
    },
    {
      key: 'status', header: 'Status',
      render: (item: any) => {
        const cfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.planning;
        return <Badge variant="outline" className={cfg.color}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'estimated_completion_date', header: 'Expected By',
      render: (item: any) => (
        <span className="text-sm">
          {item.estimated_completion_date ? new Date(item.estimated_completion_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '-'}
        </span>
      ),
    },
    {
      key: 'created_at', header: 'Created',
      render: (item: any) => new Date(item.created_at).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
    },
    {
      key: 'actions', header: 'Actions',
      render: (item: any) => (
        <Button variant="outline" size="sm" onClick={() => openDetail(item)}>
          <Eye className="h-4 w-4 mr-1" /> View
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Panel Assembly"
        description="Create panels from inventory materials, track stages, and dispatch to sites"
        action={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4 mr-2" />New Panel Project</Button>}
      />

      <DataTable
        data={projects}
        columns={columns}
        searchPlaceholder="Search panels..."
        searchKeys={['name', 'panel_type', 'client_name', 'project_reference']}
        isLoading={loading}
        emptyMessage="No panel projects yet"
      />

      <CreatePanelDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        sites={sites}
        employees={employees}
        materials={materials}
        inventory={inventory}
        userId={user?.id}
        onCreated={fetchData}
      />

      <PanelDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        project={selectedProject}
        bomItems={bomItems}
        teamMembers={teamMembers}
        employees={employees}
        materials={materials}
        inventory={inventory}
        onRefresh={handleDetailRefresh}
        onRefreshTeam={handleTeamRefresh}
      />
    </div>
  );
};

export default PanelAssembly;
