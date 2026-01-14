import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useEmployeeSession } from '@/hooks/useEmployeeSession';
import { toast } from 'sonner';
import { Loader2, Lock, User } from 'lucide-react';

interface Employee {
  id: string;
  name: string;
  designation_id: string | null;
  designations?: { name: string } | null;
  pin_set_at?: string | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
}

export const EmployeePinVerification = ({ open, onClose, onSuccess, title = 'Verify Identity' }: Props) => {
  const { verifyPin, setCurrentEmployee } = useEmployeeSession();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchingEmployees, setFetchingEmployees] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  useEffect(() => {
    if (open) {
      fetchEmployees();
    }
  }, [open]);

  const fetchEmployees = async () => {
    setFetchingEmployees(true);
    try {
      const { data, error } = await supabase
        .from('employees')
        .select('id, name, designation_id, designations(name)')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;

      // Check which employees have PIN set
      const employeesWithPinStatus = await Promise.all(
        (data || []).map(async (emp) => {
          const { data: hasPin } = await supabase.rpc('employee_has_pin', { _employee_id: emp.id });
          return { ...emp, pin_set_at: hasPin ? 'set' : null };
        })
      );

      setEmployees(employeesWithPinStatus);
    } catch (error) {
      console.error('Error fetching employees:', error);
      toast.error('Failed to load employees');
    } finally {
      setFetchingEmployees(false);
    }
  };

  const handleEmployeeSelect = (empId: string) => {
    setSelectedEmployeeId(empId);
    setPin('');
    setNewPin('');
    setConfirmPin('');
    
    const emp = employees.find(e => e.id === empId);
    setNeedsSetup(!emp?.pin_set_at);
  };

  const handleSetupPin = async () => {
    if (newPin.length < 4) {
      toast.error('PIN must be at least 4 digits');
      return;
    }
    if (newPin !== confirmPin) {
      toast.error('PINs do not match');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('set_employee_pin', {
        _employee_id: selectedEmployeeId,
        _old_pin: '',
        _new_pin: newPin
      });

      if (error) throw error;
      if (!data) throw new Error('Failed to set PIN');

      toast.success('PIN set successfully!');
      
      // Auto-verify with new PIN
      const verified = await verifyPin(selectedEmployeeId, newPin);
      if (verified) {
        onSuccess();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to set PIN');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!selectedEmployeeId) {
      toast.error('Please select your name');
      return;
    }
    if (!pin) {
      toast.error('Please enter your PIN');
      return;
    }

    setLoading(true);
    try {
      const verified = await verifyPin(selectedEmployeeId, pin);
      if (verified) {
        toast.success('Verified successfully!');
        onSuccess();
      } else {
        toast.error('Invalid PIN');
      }
    } catch (error) {
      toast.error('Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const selectedEmployee = employees.find(e => e.id === selectedEmployeeId);

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            {title}
          </DialogTitle>
        </DialogHeader>

        {fetchingEmployees ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : employees.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            No employees found. Please add employees first.
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Select Your Name</Label>
              <Select value={selectedEmployeeId} onValueChange={handleEmployeeSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Select your name..." />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground" />
                        {emp.name}
                        {emp.designations && (
                          <span className="text-muted-foreground text-xs">
                            ({(emp.designations as any).name})
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedEmployeeId && (
              needsSetup ? (
                <div className="space-y-4 border rounded-lg p-4 bg-muted/50">
                  <p className="text-sm text-muted-foreground">
                    First time? Set up your 4-digit PIN. Remember it - this is your unique identity.
                  </p>
                  <div className="space-y-2">
                    <Label>Create PIN (4+ digits)</Label>
                    <Input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 4+ digit PIN"
                      maxLength={8}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Confirm PIN</Label>
                    <Input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="Re-enter PIN"
                      maxLength={8}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Enter Your PIN</Label>
                  <Input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter your PIN"
                    maxLength={8}
                    onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
                  />
                </div>
              )
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {selectedEmployeeId && (
            needsSetup ? (
              <Button onClick={handleSetupPin} disabled={loading || !newPin || !confirmPin}>
                {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Set PIN & Continue
              </Button>
            ) : (
              <Button onClick={handleVerify} disabled={loading || !pin}>
                {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Verify
              </Button>
            )
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
