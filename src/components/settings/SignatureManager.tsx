import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Loader2, Trash2, Upload } from 'lucide-react';

interface Signature {
  id: string;
  name: string;
  designation: string | null;
  role: string;
  image_url: string;
  is_active: boolean;
}

const ROLE_OPTIONS = [
  { value: 'issued_by', label: 'Issued By' },
  { value: 'received_by', label: 'Received By' },
  { value: 'authorized_by', label: 'Authorized By' },
];

export const SignatureManager = () => {
  const [signatures, setSignatures] = useState<Signature[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [role, setRole] = useState('authorized_by');
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    fetchSignatures();
  }, []);

  const fetchSignatures = async () => {
    const { data } = await supabase
      .from('signatures')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    const sigs = (data as Signature[]) || [];
    // Bucket is private — convert stored URLs/paths to short-lived signed URLs for preview
    const withSigned = await Promise.all(sigs.map(async (s) => {
      try {
        const marker = '/signatures/';
        const idx = s.image_url.indexOf(marker);
        const path = idx >= 0 ? s.image_url.substring(idx + marker.length) : s.image_url;
        const { data: signed } = await supabase.storage
          .from('signatures')
          .createSignedUrl(decodeURIComponent(path), 600);
        return { ...s, image_url: signed?.signedUrl || s.image_url };
      } catch {
        return s;
      }
    }));
    setSignatures(withSigned);
    setLoading(false);
  };

  const handleUpload = async () => {
    if (!name.trim()) { toast.error('Name is required'); return; }
    if (!file) { toast.error('Please select a signature image'); return; }

    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const fileName = `${Date.now()}-${name.replace(/\s+/g, '_')}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('signatures')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Store the storage path (not a URL) — bucket is private and the
      // app generates short-lived signed URLs at render time.
      const { error } = await supabase.from('signatures').insert({
        name: name.trim(),
        designation: designation.trim() || null,
        role,
        image_url: fileName,
      } as any);

      if (error) throw error;

      toast.success('Signature added');
      setName('');
      setDesignation('');
      setRole('authorized_by');
      setFile(null);
      // Reset file input
      const fileInput = document.getElementById('sig-file') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      fetchSignatures();
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await supabase.from('signatures').update({ is_active: false } as any).eq('id', id);
    toast.success('Signature removed');
    fetchSignatures();
  };

  if (loading) return <Loader2 className="h-5 w-5 animate-spin" />;

  return (
    <div className="space-y-4">
      {/* Upload Form */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label>Name *</Label>
          <Input value={name} onChange={e => setName(e.target.value)} placeholder="Person name" />
        </div>
        <div className="space-y-1">
          <Label>Designation</Label>
          <Input value={designation} onChange={e => setDesignation(e.target.value)} placeholder="e.g. Store In-Charge" />
        </div>
        <div className="space-y-1">
          <Label>Signature Role *</Label>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {ROLE_OPTIONS.map(r => (
                <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Signature Image *</Label>
          <Input
            id="sig-file"
            type="file"
            accept="image/*"
            onChange={e => setFile(e.target.files?.[0] || null)}
          />
        </div>
      </div>
      <Button onClick={handleUpload} disabled={uploading || !name.trim() || !file} size="sm">
        {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
        Upload Signature
      </Button>

      {/* Existing Signatures */}
      {signatures.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
          {signatures.map(sig => (
            <div key={sig.id} className="border rounded-lg p-3 flex items-start gap-3 bg-muted/30">
              <img src={sig.image_url} alt={sig.name} className="w-16 h-12 object-contain border rounded bg-white" />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">{sig.name}</div>
                {sig.designation && <div className="text-xs text-muted-foreground">{sig.designation}</div>}
                <div className="text-xs text-primary mt-0.5">
                  {ROLE_OPTIONS.find(r => r.value === sig.role)?.label || sig.role}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => handleDelete(sig.id)} className="shrink-0 text-destructive hover:text-destructive">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {signatures.length === 0 && (
        <p className="text-sm text-muted-foreground italic">No signatures uploaded yet. Upload signatures to use them in Delivery Challans and Issue Slips.</p>
      )}
    </div>
  );
};
