import { supabase } from '@/integrations/supabase/client';

interface NotifyParams {
  title: string;
  message: string;
  requestId: string;
  type?: 'info' | 'success' | 'warning' | 'error';
}

// Notify all managers (project_manager, operations_manager, sales_manager)
export const notifyManagers = async ({ title, message, requestId, type = 'info' }: NotifyParams) => {
  try {
    await supabase.rpc('notify_managers', {
      _title: title,
      _message: message,
      _request_id: requestId,
      _type: type,
    });
  } catch (error) {
    console.error('Failed to notify managers:', error);
  }
};

// Notify a specific role
export const notifyRole = async (role: 'employee' | 'project_manager' | 'operations_manager' | 'sales_manager' | 'owner' | 'accounts' | 'store' | 'admin', params: NotifyParams) => {
  try {
    await supabase.rpc('notify_role', {
      _role: role,
      _title: params.title,
      _message: params.message,
      _request_id: params.requestId,
      _type: params.type || 'info',
    });
  } catch (error) {
    console.error(`Failed to notify ${role}:`, error);
  }
};

// Notify specific employees by their IDs (for assigned managers)
export const notifyEmployees = async (employeeIds: string[], params: NotifyParams) => {
  try {
    const notifications = employeeIds.map(employeeId => ({
      user_id: employeeId,
      title: params.title,
      message: params.message,
      request_id: params.requestId,
      type: params.type || 'info',
    }));

    if (notifications.length > 0) {
      await supabase.from('notifications').insert(notifications);
    }
  } catch (error) {
    console.error('Failed to notify employees:', error);
  }
};

// Notify the request creator
export const notifyCreator = async (creatorId: string, params: NotifyParams) => {
  try {
    await supabase.from('notifications').insert({
      user_id: creatorId,
      title: params.title,
      message: params.message,
      request_id: params.requestId,
      type: params.type || 'info',
    });
  } catch (error) {
    console.error('Failed to notify creator:', error);
  }
};
