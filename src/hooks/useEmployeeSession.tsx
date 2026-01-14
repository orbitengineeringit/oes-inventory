import { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface Employee {
  id: string;
  name: string;
  designation_id: string | null;
  designation_name?: string;
}

interface EmployeeSessionContextType {
  currentEmployee: Employee | null;
  isVerified: boolean;
  verifyPin: (employeeId: string, pin: string) => Promise<boolean>;
  logout: () => void;
  setCurrentEmployee: (employee: Employee | null) => void;
}

const EmployeeSessionContext = createContext<EmployeeSessionContextType | undefined>(undefined);

export const EmployeeSessionProvider = ({ children }: { children: ReactNode }) => {
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(() => {
    // Restore from session storage
    const saved = sessionStorage.getItem('current_employee');
    return saved ? JSON.parse(saved) : null;
  });
  const [isVerified, setIsVerified] = useState(() => {
    return sessionStorage.getItem('employee_verified') === 'true';
  });

  const verifyPin = useCallback(async (employeeId: string, pin: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.rpc('verify_employee_pin', {
        _employee_id: employeeId,
        _pin: pin
      });

      if (error) {
        console.error('PIN verification error:', error);
        return false;
      }

      if (data) {
        // Fetch employee details
        const { data: empData } = await supabase
          .from('employees')
          .select('id, name, designation_id, designations(name)')
          .eq('id', employeeId)
          .single();

        if (empData) {
          const employee: Employee = {
            id: empData.id,
            name: empData.name,
            designation_id: empData.designation_id,
            designation_name: (empData.designations as any)?.name
          };
          setCurrentEmployee(employee);
          setIsVerified(true);
          sessionStorage.setItem('current_employee', JSON.stringify(employee));
          sessionStorage.setItem('employee_verified', 'true');
        }
        return true;
      }

      return false;
    } catch (error) {
      console.error('PIN verification error:', error);
      return false;
    }
  }, []);

  const logout = useCallback(() => {
    setCurrentEmployee(null);
    setIsVerified(false);
    sessionStorage.removeItem('current_employee');
    sessionStorage.removeItem('employee_verified');
  }, []);

  return (
    <EmployeeSessionContext.Provider value={{ 
      currentEmployee, 
      isVerified, 
      verifyPin, 
      logout,
      setCurrentEmployee 
    }}>
      {children}
    </EmployeeSessionContext.Provider>
  );
};

export const useEmployeeSession = () => {
  const context = useContext(EmployeeSessionContext);
  if (context === undefined) {
    throw new Error('useEmployeeSession must be used within an EmployeeSessionProvider');
  }
  return context;
};
