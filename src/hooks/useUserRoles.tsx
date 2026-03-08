import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export type AppRole = 'employee' | 'project_manager' | 'operations_manager' | 'sales_manager' | 'owner' | 'accounts' | 'store' | 'admin';

interface UserRolesContextType {
  roles: AppRole[];
  loading: boolean;
  hasRole: (role: AppRole) => boolean;
  isManager: () => boolean;
  isOwner: () => boolean;
  isAccounts: () => boolean;
  isStore: () => boolean;
  isAdmin: () => boolean;
  isCEO: () => boolean;
  canApproveRequests: () => boolean;
  canManageRoles: () => boolean;
  refetchRoles: () => Promise<void>;
}

const UserRolesContext = createContext<UserRolesContextType | undefined>(undefined);

export const UserRolesProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRoles = async () => {
    if (!user) {
      setRoles([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);

      if (error) throw error;
      
      const userRoles = data?.map(r => r.role as AppRole) || [];
      setRoles(userRoles);
    } catch (error) {
      console.error('Error fetching roles:', error);
      setRoles([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, [user]);

  const hasRole = (role: AppRole) => roles.includes(role);
  
  const isManager = () => 
    roles.some(r => ['project_manager', 'operations_manager', 'sales_manager'].includes(r));
  
  const isOwner = () => hasRole('owner');
  
  const isAccounts = () => hasRole('accounts');
  
  const isStore = () => hasRole('store');
  
  // Owner is the admin of the system
  const isAdmin = () => hasRole('owner');
  
  // CEO/Admin role - can approve under-threshold requests
  const isCEO = () => hasRole('admin');
  
  const canApproveRequests = () => isManager() || isOwner() || isAccounts() || isStore() || isCEO();
  
  // Only owner can manage roles
  const canManageRoles = () => isOwner();

  return (
    <UserRolesContext.Provider value={{ 
      roles, 
      loading, 
      hasRole, 
      isManager, 
      isOwner, 
      isAccounts, 
      isStore,
      isAdmin,
      isCEO,
      canApproveRequests,
      canManageRoles,
      refetchRoles: fetchRoles 
    }}>
      {children}
    </UserRolesContext.Provider>
  );
};

export const useUserRoles = () => {
  const context = useContext(UserRolesContext);
  if (context === undefined) {
    throw new Error('useUserRoles must be used within a UserRolesProvider');
  }
  return context;
};
