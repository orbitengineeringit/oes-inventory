import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Edit, Loader2 } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';

type Site = Database['public']['Tables']['sites']['Row'];
type SiteStatus = Database['public']['Enums']['site_status'];

const Sites = () => {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingSite, setEditingSite] = useState<Site | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [clientName, setClientName] = useState('');
  const [status, setStatus] = useState<SiteStatus>('active');
  const [startDate, setStartDate] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const { data } = await supabase
        .from('sites')
        .select('*')
        .eq('is_active', true)
        .order('name');
      setSites(data || []);
    } catch (error) {
      toast.error('Failed to fetch sites');
    } finally {
      setLoading(false);
    }
  };

  // Get today's date in YYYY-MM-DD format
  const today = new Date().toISOString().split('T')[0];

  const openAddDialog = () => {
    setEditingSite(null);
    setName('');
    setLocation('');
    setClientName('');
    setStatus('active');
    setStartDate(today); // Auto-fill with current date
    setContactPerson('');
    setContactPhone('');
    setDialogOpen(true);
  };

  const openEditDialog = (site: Site) => {
    setEditingSite(site);
    setName(site.name);
    setLocation(site.location || '');
    setClientName(site.client_name || '');
    setStatus(site.status || 'active');
    setStartDate(site.start_date || '');
    setContactPerson(site.contact_person || '');
    setContactPhone(site.contact_phone || '');
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Site name is required');
      return;
    }
    if (!location.trim()) {
      toast.error('Location is required');
      return;
    }
    if (!clientName.trim()) {
      toast.error('Client name is required');
      return;
    }

    setSaving(true);
    try {
      const siteData = {
        name: name.trim(),
        location: location.trim() || null,
        client_name: clientName.trim() || null,
        status,
        start_date: startDate || null,
        contact_person: contactPerson.trim() || null,
        contact_phone: contactPhone.trim() || null
      };

      if (editingSite) {
        const { error } = await supabase
          .from('sites')
          .update(siteData)
          .eq('id', editingSite.id);
        
        if (error) throw error;
        toast.success('Site updated successfully');
      } else {
        const { error } = await supabase
          .from('sites')
          .insert(siteData);
        
        if (error) throw error;
        toast.success('Site added successfully');
      }

      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save site');
    } finally {
      setSaving(false);
    }
  };

  const getStatusBadge = (s: string | null) => {
    const variants: Record<string, string> = {
      active: 'bg-green-500/10 text-green-600 border-green-500/20',
      completed: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
      on_hold: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
      cancelled: 'bg-red-500/10 text-red-600 border-red-500/20'
    };
    return variants[s || 'active'] || '';
  };

  const formatStatus = (s: string | null) => {
    if (!s) return 'Active';
    return s.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const columns = [
    { key: 'name', header: 'Site Name' },
    { key: 'location', header: 'Location', render: (item: Site) => item.location || '-' },
    { key: 'client_name', header: 'Client', render: (item: Site) => item.client_name || '-' },
    {
      key: 'status',
      header: 'Status',
      render: (item: Site) => (
        <Badge variant="outline" className={getStatusBadge(item.status)}>
          {formatStatus(item.status)}
        </Badge>
      )
    },
    { key: 'contact_person', header: 'Contact', render: (item: Site) => item.contact_person || '-' },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: Site) => (
        <Button variant="ghost" size="sm" onClick={() => openEditDialog(item)}>
          <Edit className="h-4 w-4" />
        </Button>
      )
    }
  ];

  return (
    <MainLayout>
      <PageHeader
        title="Sites"
        description="Manage your project sites"
        action={
          <Button onClick={openAddDialog}>
            <Plus className="h-4 w-4 mr-2" />
            Add Site
          </Button>
        }
      />

      <DataTable
        data={sites}
        columns={columns}
        searchPlaceholder="Search by site name, location, client, contact, status..."
        searchKeys={['name', 'location', 'client_name', 'contact_person', 'contact_phone', 'status']}
        isLoading={loading}
        emptyMessage="No sites found. Add your first site!"
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingSite ? 'Edit Site' : 'Add Site'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Site Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Site name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Location *</Label>
              <Input
                id="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Site address/location"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="client">Client Name *</Label>
                <Input
                  id="client"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Client name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as SiteStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date *</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                min={today}
                onChange={(e) => setStartDate(e.target.value)}
                onKeyDown={(e) => e.preventDefault()}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contactPerson">Contact Person</Label>
                <Input
                  id="contactPerson"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Contact name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contactPhone">Contact Phone</Label>
                <Input
                  id="contactPhone"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Phone number"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingSite ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default Sites;
