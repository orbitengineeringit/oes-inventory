-- Update Manager policy to also allow re_quotation_requested status
DROP POLICY IF EXISTS "Managers can update requests" ON public.material_requests;
CREATE POLICY "Managers can update requests"
ON public.material_requests
FOR UPDATE
USING (is_manager(auth.uid()) AND status IN ('submitted'::request_status, 'manager_approved'::request_status, 'quotation_pending'::request_status, 'quotation_added'::request_status, 're_quotation_requested'::request_status));