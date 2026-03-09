
-- Allow creator to delete their own submitted requests
CREATE POLICY "Users can delete own submitted requests"
ON public.material_requests
FOR DELETE
USING (created_by = auth.uid() AND status = 'submitted'::request_status);

-- Allow managers to update quotation_added to re_quotation_requested
-- Update existing manager update policy to include re_quotation
DROP POLICY IF EXISTS "Managers can update requests" ON public.material_requests;
CREATE POLICY "Managers can update requests"
ON public.material_requests
FOR UPDATE
USING (is_manager(auth.uid()) AND status IN ('submitted'::request_status, 'manager_approved'::request_status, 'quotation_pending'::request_status, 'quotation_added'::request_status));

-- Update Admin policy to also allow re-quotation request
DROP POLICY IF EXISTS "Admin can update requests for approval" ON public.material_requests;
CREATE POLICY "Admin can update requests for approval"
ON public.material_requests
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role) AND status IN ('quotation_added'::request_status, 're_quotation_requested'::request_status));

-- Update Owner policy to also allow re-quotation
DROP POLICY IF EXISTS "Owner can update requests" ON public.material_requests;
CREATE POLICY "Owner can update requests"
ON public.material_requests
FOR UPDATE
USING (has_role(auth.uid(), 'owner'::app_role) AND status IN ('quotation_added'::request_status, 'owner_approved'::request_status, 're_quotation_requested'::request_status));
