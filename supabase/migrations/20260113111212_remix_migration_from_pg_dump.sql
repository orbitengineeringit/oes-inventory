CREATE EXTENSION IF NOT EXISTS "pg_graphql";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "plpgsql";
CREATE EXTENSION IF NOT EXISTS "supabase_vault";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";
BEGIN;

--
-- PostgreSQL database dump
--


-- Dumped from database version 17.6
-- Dumped by pg_dump version 18.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'employee',
    'project_manager',
    'operations_manager',
    'sales_manager',
    'owner',
    'accounts',
    'store'
);


--
-- Name: employee_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.employee_status AS ENUM (
    'office',
    'site',
    'left'
);


--
-- Name: material_condition; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.material_condition AS ENUM (
    'new',
    'good',
    'used',
    'damaged',
    'scrap'
);


--
-- Name: request_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.request_status AS ENUM (
    'draft',
    'submitted',
    'manager_approved',
    'manager_rejected',
    'quotation_pending',
    'quotation_added',
    'owner_approved',
    'owner_rejected',
    're_quotation_requested',
    'payment_pending',
    'payment_completed',
    'inward_pending',
    'inward_completed',
    'inventory_updated',
    'cancelled'
);


--
-- Name: site_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.site_status AS ENUM (
    'active',
    'completed',
    'on_hold',
    'cancelled'
);


--
-- Name: transaction_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.transaction_type AS ENUM (
    'inward',
    'outward',
    'issue_employee',
    'issue_site',
    'transfer',
    'receive',
    'return',
    'adjustment',
    'edit',
    'status_change'
);


--
-- Name: generate_request_number(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_request_number() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  year_part TEXT;
  seq_num INTEGER;
  new_number TEXT;
BEGIN
  year_part := TO_CHAR(NOW(), 'YY');
  
  SELECT COALESCE(MAX(CAST(SUBSTRING(request_number FROM 5) AS INTEGER)), 0) + 1
  INTO seq_num
  FROM public.material_requests
  WHERE request_number LIKE 'MR' || year_part || '%';
  
  new_number := 'MR' || year_part || '-' || LPAD(seq_num::TEXT, 4, '0');
  NEW.request_number := new_number;
  
  RETURN NEW;
END;
$$;


--
-- Name: get_user_roles(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_user_roles(_user_id uuid) RETURNS public.app_role[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT ARRAY_AGG(role) FROM public.user_roles WHERE user_id = _user_id
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;


--
-- Name: is_manager(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_manager(_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('project_manager', 'operations_manager', 'sales_manager')
  )
$$;


--
-- Name: notify_managers(text, text, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_managers(_title text, _message text, _request_id uuid, _type text DEFAULT 'info'::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, message, request_id, type)
  SELECT DISTINCT user_id, _title, _message, _request_id, _type
  FROM public.user_roles
  WHERE role IN ('project_manager', 'operations_manager', 'sales_manager');
END;
$$;


--
-- Name: notify_role(public.app_role, text, text, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_role(_role public.app_role, _title text, _message text, _request_id uuid, _type text DEFAULT 'info'::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, message, request_id, type)
  SELECT user_id, _title, _message, _request_id, _type
  FROM public.user_roles
  WHERE role = _role;
END;
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


SET default_table_access_method = heap;

--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: designations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.designations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: employees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employees (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    designation_id uuid,
    mobile text,
    email text,
    status public.employee_status DEFAULT 'office'::public.employee_status,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: inventory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    material_id uuid,
    store_location_id uuid,
    quantity integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: material_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.material_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    material_id uuid,
    transaction_id uuid,
    quantity integer NOT NULL,
    assigned_to_employee_id uuid,
    assigned_to_site_id uuid,
    status text DEFAULT 'assigned'::text,
    assigned_date date DEFAULT CURRENT_DATE,
    expected_return_date date,
    actual_return_date date,
    return_condition public.material_condition,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: material_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.material_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    transaction_id uuid,
    action_type public.transaction_type NOT NULL,
    material_id uuid,
    material_name text,
    quantity integer,
    performed_by text,
    employee_id uuid,
    employee_name text,
    site_id uuid,
    site_name text,
    vendor_id uuid,
    vendor_name text,
    from_location text,
    to_location text,
    field_changed text,
    old_value text,
    new_value text,
    edit_reason text,
    condition public.material_condition,
    invoice_number text,
    po_number text,
    remarks text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: material_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.material_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_number text NOT NULL,
    created_by uuid NOT NULL,
    material_name text NOT NULL,
    model_no text,
    quantity integer DEFAULT 1 NOT NULL,
    unit text DEFAULT 'pcs'::text,
    project_name text,
    site_id uuid,
    required_date date,
    preferred_vendor_id uuid,
    vendor_name text,
    vendor_contact text,
    vendor_address text,
    remarks text,
    reason text,
    status public.request_status DEFAULT 'draft'::public.request_status NOT NULL,
    current_stage text DEFAULT 'draft'::text,
    manager_approved_by uuid,
    manager_approved_at timestamp with time zone,
    manager_remarks text,
    owner_approved_by uuid,
    owner_approved_at timestamp with time zone,
    owner_remarks text,
    selected_quotation_id uuid,
    payment_completed_by uuid,
    payment_completed_at timestamp with time zone,
    payment_mode text,
    payment_reference text,
    payment_remarks text,
    inward_transaction_id uuid,
    inward_completed_at timestamp with time zone,
    inward_quantity integer,
    inward_remarks text,
    last_auto_saved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: material_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.material_transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    transaction_type public.transaction_type NOT NULL,
    material_id uuid,
    quantity integer NOT NULL,
    transaction_date date DEFAULT CURRENT_DATE,
    received_by text,
    vendor_id uuid,
    invoice_number text,
    po_number text,
    rate numeric(10,2),
    condition public.material_condition DEFAULT 'new'::public.material_condition,
    issued_by text,
    issue_to_employee_id uuid,
    issue_to_site_id uuid,
    purpose_id uuid,
    expected_return_date date,
    returned_by text,
    return_condition public.material_condition,
    from_location_id uuid,
    to_location_id uuid,
    remarks text,
    is_cancelled boolean DEFAULT false,
    cancel_reason text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: materials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.materials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    serial_number text,
    category_id uuid,
    unit text DEFAULT 'pcs'::text,
    description text,
    min_stock integer DEFAULT 0,
    max_stock integer DEFAULT 100,
    reorder_level integer DEFAULT 10,
    store_location_id uuid,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    type text DEFAULT 'info'::text,
    request_id uuid,
    link text,
    is_read boolean DEFAULT false,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    email text,
    full_name text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: purposes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purposes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: request_quotations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.request_quotations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id uuid NOT NULL,
    vendor_name text NOT NULL,
    vendor_id uuid,
    amount numeric(12,2) NOT NULL,
    lead_time text,
    remarks text,
    attachment_url text,
    attachment_name text,
    is_selected boolean DEFAULT false,
    selected_by uuid,
    selected_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: request_status_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.request_status_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id uuid NOT NULL,
    from_status public.request_status,
    to_status public.request_status NOT NULL,
    changed_by uuid,
    changed_by_name text,
    remarks text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: sites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    location text,
    client_name text,
    status public.site_status DEFAULT 'active'::public.site_status,
    start_date date,
    contact_person text,
    contact_phone text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: store_locations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.store_locations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: vendors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vendors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    contact_person text,
    phone text,
    email text,
    address text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: categories categories_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_name_key UNIQUE (name);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: designations designations_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.designations
    ADD CONSTRAINT designations_name_key UNIQUE (name);


--
-- Name: designations designations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.designations
    ADD CONSTRAINT designations_pkey PRIMARY KEY (id);


--
-- Name: employees employees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_pkey PRIMARY KEY (id);


--
-- Name: inventory inventory_material_id_store_location_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory
    ADD CONSTRAINT inventory_material_id_store_location_id_key UNIQUE (material_id, store_location_id);


--
-- Name: inventory inventory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory
    ADD CONSTRAINT inventory_pkey PRIMARY KEY (id);


--
-- Name: material_assignments material_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_assignments
    ADD CONSTRAINT material_assignments_pkey PRIMARY KEY (id);


--
-- Name: material_history material_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_history
    ADD CONSTRAINT material_history_pkey PRIMARY KEY (id);


--
-- Name: material_requests material_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_pkey PRIMARY KEY (id);


--
-- Name: material_requests material_requests_request_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_request_number_key UNIQUE (request_number);


--
-- Name: material_transactions material_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_transactions
    ADD CONSTRAINT material_transactions_pkey PRIMARY KEY (id);


--
-- Name: materials materials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.materials
    ADD CONSTRAINT materials_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: purposes purposes_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purposes
    ADD CONSTRAINT purposes_name_key UNIQUE (name);


--
-- Name: purposes purposes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purposes
    ADD CONSTRAINT purposes_pkey PRIMARY KEY (id);


--
-- Name: request_quotations request_quotations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.request_quotations
    ADD CONSTRAINT request_quotations_pkey PRIMARY KEY (id);


--
-- Name: request_status_history request_status_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.request_status_history
    ADD CONSTRAINT request_status_history_pkey PRIMARY KEY (id);


--
-- Name: sites sites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sites
    ADD CONSTRAINT sites_pkey PRIMARY KEY (id);


--
-- Name: store_locations store_locations_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_locations
    ADD CONSTRAINT store_locations_name_key UNIQUE (name);


--
-- Name: store_locations store_locations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_locations
    ADD CONSTRAINT store_locations_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: vendors vendors_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_name_key UNIQUE (name);


--
-- Name: vendors vendors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_pkey PRIMARY KEY (id);


--
-- Name: material_requests generate_request_number_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER generate_request_number_trigger BEFORE INSERT ON public.material_requests FOR EACH ROW WHEN ((new.request_number IS NULL)) EXECUTE FUNCTION public.generate_request_number();


--
-- Name: material_assignments update_assignments_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_assignments_updated_at BEFORE UPDATE ON public.material_assignments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: employees update_employees_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: inventory update_inventory_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_inventory_updated_at BEFORE UPDATE ON public.inventory FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: material_requests update_material_requests_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_material_requests_updated_at BEFORE UPDATE ON public.material_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: materials update_materials_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_materials_updated_at BEFORE UPDATE ON public.materials FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: profiles update_profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: sites update_sites_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_sites_updated_at BEFORE UPDATE ON public.sites FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: material_transactions update_transactions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON public.material_transactions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: vendors update_vendors_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_vendors_updated_at BEFORE UPDATE ON public.vendors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: employees employees_designation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_designation_id_fkey FOREIGN KEY (designation_id) REFERENCES public.designations(id);


--
-- Name: inventory inventory_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory
    ADD CONSTRAINT inventory_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE CASCADE;


--
-- Name: inventory inventory_store_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory
    ADD CONSTRAINT inventory_store_location_id_fkey FOREIGN KEY (store_location_id) REFERENCES public.store_locations(id);


--
-- Name: material_assignments material_assignments_assigned_to_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_assignments
    ADD CONSTRAINT material_assignments_assigned_to_employee_id_fkey FOREIGN KEY (assigned_to_employee_id) REFERENCES public.employees(id);


--
-- Name: material_assignments material_assignments_assigned_to_site_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_assignments
    ADD CONSTRAINT material_assignments_assigned_to_site_id_fkey FOREIGN KEY (assigned_to_site_id) REFERENCES public.sites(id);


--
-- Name: material_assignments material_assignments_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_assignments
    ADD CONSTRAINT material_assignments_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id);


--
-- Name: material_assignments material_assignments_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_assignments
    ADD CONSTRAINT material_assignments_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.material_transactions(id);


--
-- Name: material_history material_history_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_history
    ADD CONSTRAINT material_history_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: material_history material_history_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_history
    ADD CONSTRAINT material_history_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id);


--
-- Name: material_history material_history_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_history
    ADD CONSTRAINT material_history_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id);


--
-- Name: material_history material_history_site_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_history
    ADD CONSTRAINT material_history_site_id_fkey FOREIGN KEY (site_id) REFERENCES public.sites(id);


--
-- Name: material_history material_history_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_history
    ADD CONSTRAINT material_history_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.material_transactions(id);


--
-- Name: material_history material_history_vendor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_history
    ADD CONSTRAINT material_history_vendor_id_fkey FOREIGN KEY (vendor_id) REFERENCES public.vendors(id);


--
-- Name: material_requests material_requests_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: material_requests material_requests_inward_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_inward_transaction_id_fkey FOREIGN KEY (inward_transaction_id) REFERENCES public.material_transactions(id);


--
-- Name: material_requests material_requests_manager_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_manager_approved_by_fkey FOREIGN KEY (manager_approved_by) REFERENCES auth.users(id);


--
-- Name: material_requests material_requests_owner_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_owner_approved_by_fkey FOREIGN KEY (owner_approved_by) REFERENCES auth.users(id);


--
-- Name: material_requests material_requests_payment_completed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_payment_completed_by_fkey FOREIGN KEY (payment_completed_by) REFERENCES auth.users(id);


--
-- Name: material_requests material_requests_preferred_vendor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_preferred_vendor_id_fkey FOREIGN KEY (preferred_vendor_id) REFERENCES public.vendors(id);


--
-- Name: material_requests material_requests_site_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_site_id_fkey FOREIGN KEY (site_id) REFERENCES public.sites(id);


--
-- Name: material_transactions material_transactions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_transactions
    ADD CONSTRAINT material_transactions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: material_transactions material_transactions_from_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_transactions
    ADD CONSTRAINT material_transactions_from_location_id_fkey FOREIGN KEY (from_location_id) REFERENCES public.store_locations(id);


--
-- Name: material_transactions material_transactions_issue_to_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_transactions
    ADD CONSTRAINT material_transactions_issue_to_employee_id_fkey FOREIGN KEY (issue_to_employee_id) REFERENCES public.employees(id);


--
-- Name: material_transactions material_transactions_issue_to_site_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_transactions
    ADD CONSTRAINT material_transactions_issue_to_site_id_fkey FOREIGN KEY (issue_to_site_id) REFERENCES public.sites(id);


--
-- Name: material_transactions material_transactions_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_transactions
    ADD CONSTRAINT material_transactions_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id);


--
-- Name: material_transactions material_transactions_purpose_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_transactions
    ADD CONSTRAINT material_transactions_purpose_id_fkey FOREIGN KEY (purpose_id) REFERENCES public.purposes(id);


--
-- Name: material_transactions material_transactions_to_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_transactions
    ADD CONSTRAINT material_transactions_to_location_id_fkey FOREIGN KEY (to_location_id) REFERENCES public.store_locations(id);


--
-- Name: material_transactions material_transactions_vendor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.material_transactions
    ADD CONSTRAINT material_transactions_vendor_id_fkey FOREIGN KEY (vendor_id) REFERENCES public.vendors(id);


--
-- Name: materials materials_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.materials
    ADD CONSTRAINT materials_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id);


--
-- Name: materials materials_store_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.materials
    ADD CONSTRAINT materials_store_location_id_fkey FOREIGN KEY (store_location_id) REFERENCES public.store_locations(id);


--
-- Name: notifications notifications_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.material_requests(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: request_quotations request_quotations_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.request_quotations
    ADD CONSTRAINT request_quotations_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: request_quotations request_quotations_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.request_quotations
    ADD CONSTRAINT request_quotations_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.material_requests(id) ON DELETE CASCADE;


--
-- Name: request_quotations request_quotations_selected_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.request_quotations
    ADD CONSTRAINT request_quotations_selected_by_fkey FOREIGN KEY (selected_by) REFERENCES auth.users(id);


--
-- Name: request_quotations request_quotations_vendor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.request_quotations
    ADD CONSTRAINT request_quotations_vendor_id_fkey FOREIGN KEY (vendor_id) REFERENCES public.vendors(id);


--
-- Name: request_status_history request_status_history_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.request_status_history
    ADD CONSTRAINT request_status_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES auth.users(id);


--
-- Name: request_status_history request_status_history_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.request_status_history
    ADD CONSTRAINT request_status_history_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.material_requests(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: material_requests Accounts can update for payment; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Accounts can update for payment" ON public.material_requests FOR UPDATE USING ((public.has_role(auth.uid(), 'accounts'::public.app_role) AND (status = ANY (ARRAY['owner_approved'::public.request_status, 'payment_pending'::public.request_status]))));


--
-- Name: material_requests Accounts can view owner approved requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Accounts can view owner approved requests" ON public.material_requests FOR SELECT USING ((public.has_role(auth.uid(), 'accounts'::public.app_role) AND (status = ANY (ARRAY['owner_approved'::public.request_status, 'payment_pending'::public.request_status, 'payment_completed'::public.request_status, 'inward_pending'::public.request_status, 'inward_completed'::public.request_status, 'inventory_updated'::public.request_status]))));


--
-- Name: material_assignments Authenticated users can insert assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert assignments" ON public.material_assignments FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: categories Authenticated users can insert categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: designations Authenticated users can insert designations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert designations" ON public.designations FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: employees Authenticated users can insert employees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert employees" ON public.employees FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: material_history Authenticated users can insert history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert history" ON public.material_history FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: request_status_history Authenticated users can insert history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert history" ON public.request_status_history FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: inventory Authenticated users can insert inventory; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert inventory" ON public.inventory FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: materials Authenticated users can insert materials; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert materials" ON public.materials FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: purposes Authenticated users can insert purposes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert purposes" ON public.purposes FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: sites Authenticated users can insert sites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert sites" ON public.sites FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: store_locations Authenticated users can insert store_locations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert store_locations" ON public.store_locations FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: material_transactions Authenticated users can insert transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert transactions" ON public.material_transactions FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: vendors Authenticated users can insert vendors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert vendors" ON public.vendors FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: material_assignments Authenticated users can update assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update assignments" ON public.material_assignments FOR UPDATE TO authenticated USING (true);


--
-- Name: categories Authenticated users can update categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update categories" ON public.categories FOR UPDATE TO authenticated USING (true);


--
-- Name: designations Authenticated users can update designations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update designations" ON public.designations FOR UPDATE TO authenticated USING (true);


--
-- Name: employees Authenticated users can update employees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update employees" ON public.employees FOR UPDATE TO authenticated USING (true);


--
-- Name: inventory Authenticated users can update inventory; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update inventory" ON public.inventory FOR UPDATE TO authenticated USING (true);


--
-- Name: materials Authenticated users can update materials; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update materials" ON public.materials FOR UPDATE TO authenticated USING (true);


--
-- Name: purposes Authenticated users can update purposes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update purposes" ON public.purposes FOR UPDATE TO authenticated USING (true);


--
-- Name: sites Authenticated users can update sites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update sites" ON public.sites FOR UPDATE TO authenticated USING (true);


--
-- Name: store_locations Authenticated users can update store_locations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update store_locations" ON public.store_locations FOR UPDATE TO authenticated USING (true);


--
-- Name: material_transactions Authenticated users can update transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update transactions" ON public.material_transactions FOR UPDATE TO authenticated USING (true);


--
-- Name: vendors Authenticated users can update vendors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update vendors" ON public.vendors FOR UPDATE TO authenticated USING (true);


--
-- Name: material_assignments Authenticated users can view assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view assignments" ON public.material_assignments FOR SELECT TO authenticated USING (true);


--
-- Name: categories Authenticated users can view categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view categories" ON public.categories FOR SELECT TO authenticated USING (true);


--
-- Name: designations Authenticated users can view designations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view designations" ON public.designations FOR SELECT TO authenticated USING (true);


--
-- Name: employees Authenticated users can view employees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view employees" ON public.employees FOR SELECT TO authenticated USING (true);


--
-- Name: material_history Authenticated users can view history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view history" ON public.material_history FOR SELECT TO authenticated USING (true);


--
-- Name: request_status_history Authenticated users can view history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view history" ON public.request_status_history FOR SELECT TO authenticated USING (true);


--
-- Name: inventory Authenticated users can view inventory; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view inventory" ON public.inventory FOR SELECT TO authenticated USING (true);


--
-- Name: materials Authenticated users can view materials; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view materials" ON public.materials FOR SELECT TO authenticated USING (true);


--
-- Name: profiles Authenticated users can view profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view profiles" ON public.profiles FOR SELECT TO authenticated USING (true);


--
-- Name: purposes Authenticated users can view purposes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view purposes" ON public.purposes FOR SELECT TO authenticated USING (true);


--
-- Name: request_quotations Authenticated users can view quotations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view quotations" ON public.request_quotations FOR SELECT TO authenticated USING (true);


--
-- Name: sites Authenticated users can view sites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view sites" ON public.sites FOR SELECT TO authenticated USING (true);


--
-- Name: store_locations Authenticated users can view store_locations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view store_locations" ON public.store_locations FOR SELECT TO authenticated USING (true);


--
-- Name: material_transactions Authenticated users can view transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view transactions" ON public.material_transactions FOR SELECT TO authenticated USING (true);


--
-- Name: vendors Authenticated users can view vendors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view vendors" ON public.vendors FOR SELECT TO authenticated USING (true);


--
-- Name: request_quotations Managers can add quotations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers can add quotations" ON public.request_quotations FOR INSERT TO authenticated WITH CHECK (public.is_manager(auth.uid()));


--
-- Name: material_requests Managers can update for approval; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers can update for approval" ON public.material_requests FOR UPDATE USING ((public.is_manager(auth.uid()) AND (status = ANY (ARRAY['submitted'::public.request_status, 'manager_approved'::public.request_status, 'quotation_pending'::public.request_status, 'quotation_added'::public.request_status]))));


--
-- Name: material_requests Managers can view submitted requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers can view submitted requests" ON public.material_requests FOR SELECT USING ((public.is_manager(auth.uid()) AND (status = ANY (ARRAY['submitted'::public.request_status, 'manager_approved'::public.request_status, 'quotation_pending'::public.request_status, 'quotation_added'::public.request_status, 'owner_approved'::public.request_status, 'payment_pending'::public.request_status, 'payment_completed'::public.request_status, 'inward_pending'::public.request_status, 'inward_completed'::public.request_status, 'inventory_updated'::public.request_status]))));


--
-- Name: request_quotations Owner can select quotations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owner can select quotations" ON public.request_quotations FOR UPDATE USING (public.has_role(auth.uid(), 'owner'::public.app_role));


--
-- Name: material_requests Owner can update for approval; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owner can update for approval" ON public.material_requests FOR UPDATE USING ((public.has_role(auth.uid(), 'owner'::public.app_role) AND (status = ANY (ARRAY['quotation_added'::public.request_status, 'owner_approved'::public.request_status, 're_quotation_requested'::public.request_status]))));


--
-- Name: material_requests Owner can view manager approved requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owner can view manager approved requests" ON public.material_requests FOR SELECT USING ((public.has_role(auth.uid(), 'owner'::public.app_role) AND (status = ANY (ARRAY['quotation_added'::public.request_status, 'owner_approved'::public.request_status, 'payment_pending'::public.request_status, 'payment_completed'::public.request_status, 'inward_pending'::public.request_status, 'inward_completed'::public.request_status, 'inventory_updated'::public.request_status]))));


--
-- Name: material_requests Store can update for inward; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Store can update for inward" ON public.material_requests FOR UPDATE USING ((public.has_role(auth.uid(), 'store'::public.app_role) AND (status = ANY (ARRAY['payment_completed'::public.request_status, 'inward_pending'::public.request_status]))));


--
-- Name: material_requests Store can view payment completed requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Store can view payment completed requests" ON public.material_requests FOR SELECT USING ((public.has_role(auth.uid(), 'store'::public.app_role) AND (status = ANY (ARRAY['payment_completed'::public.request_status, 'inward_pending'::public.request_status, 'inward_completed'::public.request_status, 'inventory_updated'::public.request_status]))));


--
-- Name: notifications System can create notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "System can create notifications" ON public.notifications FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: material_requests Users can create requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create requests" ON public.material_requests FOR INSERT WITH CHECK ((auth.uid() = created_by));


--
-- Name: profiles Users can insert own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK ((auth.uid() = id));


--
-- Name: material_requests Users can update own draft requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own draft requests" ON public.material_requests FOR UPDATE USING (((created_by = auth.uid()) AND (status = 'draft'::public.request_status)));


--
-- Name: notifications Users can update own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own notifications" ON public.notifications FOR UPDATE USING ((user_id = auth.uid()));


--
-- Name: profiles Users can update own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING ((auth.uid() = id));


--
-- Name: user_roles Users can view all roles for role checking; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view all roles for role checking" ON public.user_roles FOR SELECT TO authenticated USING (true);


--
-- Name: notifications Users can view own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own notifications" ON public.notifications FOR SELECT USING ((user_id = auth.uid()));


--
-- Name: material_requests Users can view own requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own requests" ON public.material_requests FOR SELECT USING ((created_by = auth.uid()));


--
-- Name: user_roles Users can view their own roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own roles" ON public.user_roles FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

--
-- Name: designations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.designations ENABLE ROW LEVEL SECURITY;

--
-- Name: employees; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

--
-- Name: inventory; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;

--
-- Name: material_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.material_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: material_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.material_history ENABLE ROW LEVEL SECURITY;

--
-- Name: material_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.material_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: material_transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.material_transactions ENABLE ROW LEVEL SECURITY;

--
-- Name: materials; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: purposes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.purposes ENABLE ROW LEVEL SECURITY;

--
-- Name: request_quotations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.request_quotations ENABLE ROW LEVEL SECURITY;

--
-- Name: request_status_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.request_status_history ENABLE ROW LEVEL SECURITY;

--
-- Name: sites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;

--
-- Name: store_locations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.store_locations ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: vendors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--




COMMIT;