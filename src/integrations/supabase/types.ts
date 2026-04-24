export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      allowed_emails: {
        Row: {
          created_at: string | null
          created_by: string | null
          email: string
          id: string
          notes: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          email: string
          id?: string
          notes?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          email?: string
          id?: string
          notes?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          key: string
          updated_at: string | null
          updated_by: string | null
          value: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          key: string
          updated_at?: string | null
          updated_by?: string | null
          value: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          key?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string | null
          default_hsn_code: string | null
          id: string
          is_active: boolean | null
          name: string
        }
        Insert: {
          created_at?: string | null
          default_hsn_code?: string | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          created_at?: string | null
          default_hsn_code?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      designations: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      employees: {
        Row: {
          created_at: string | null
          designation_id: string | null
          email: string | null
          id: string
          is_active: boolean | null
          mobile: string | null
          name: string
          pin_hash: string | null
          pin_set_at: string | null
          status: Database["public"]["Enums"]["employee_status"] | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          designation_id?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          mobile?: string | null
          name: string
          pin_hash?: string | null
          pin_set_at?: string | null
          status?: Database["public"]["Enums"]["employee_status"] | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          designation_id?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          mobile?: string | null
          name?: string
          pin_hash?: string | null
          pin_set_at?: string | null
          status?: Database["public"]["Enums"]["employee_status"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_designation_id_fkey"
            columns: ["designation_id"]
            isOneToOne: false
            referencedRelation: "designations"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory: {
        Row: {
          created_at: string | null
          id: string
          material_id: string | null
          quantity: number | null
          serial_numbers: string[] | null
          store_location_id: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          material_id?: string | null
          quantity?: number | null
          serial_numbers?: string[] | null
          store_location_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          material_id?: string | null
          quantity?: number | null
          serial_numbers?: string[] | null
          store_location_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_store_location_id_fkey"
            columns: ["store_location_id"]
            isOneToOne: false
            referencedRelation: "store_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      material_assignments: {
        Row: {
          actual_return_date: string | null
          assigned_date: string | null
          assigned_to_employee_id: string | null
          assigned_to_site_id: string | null
          created_at: string | null
          expected_return_date: string | null
          id: string
          is_active: boolean | null
          material_id: string | null
          quantity: number
          return_condition:
            | Database["public"]["Enums"]["material_condition"]
            | null
          status: string | null
          transaction_id: string | null
          updated_at: string | null
        }
        Insert: {
          actual_return_date?: string | null
          assigned_date?: string | null
          assigned_to_employee_id?: string | null
          assigned_to_site_id?: string | null
          created_at?: string | null
          expected_return_date?: string | null
          id?: string
          is_active?: boolean | null
          material_id?: string | null
          quantity: number
          return_condition?:
            | Database["public"]["Enums"]["material_condition"]
            | null
          status?: string | null
          transaction_id?: string | null
          updated_at?: string | null
        }
        Update: {
          actual_return_date?: string | null
          assigned_date?: string | null
          assigned_to_employee_id?: string | null
          assigned_to_site_id?: string | null
          created_at?: string | null
          expected_return_date?: string | null
          id?: string
          is_active?: boolean | null
          material_id?: string | null
          quantity?: number
          return_condition?:
            | Database["public"]["Enums"]["material_condition"]
            | null
          status?: string | null
          transaction_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_assignments_assigned_to_employee_id_fkey"
            columns: ["assigned_to_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_assignments_assigned_to_site_id_fkey"
            columns: ["assigned_to_site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_assignments_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_assignments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "material_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      material_history: {
        Row: {
          action_type: Database["public"]["Enums"]["transaction_type"]
          condition: Database["public"]["Enums"]["material_condition"] | null
          created_at: string | null
          created_by: string | null
          edit_reason: string | null
          employee_id: string | null
          employee_name: string | null
          field_changed: string | null
          from_location: string | null
          id: string
          invoice_number: string | null
          material_id: string | null
          material_name: string | null
          new_value: string | null
          old_value: string | null
          performed_by: string | null
          po_number: string | null
          quantity: number | null
          remarks: string | null
          serial_numbers: string[] | null
          site_id: string | null
          site_name: string | null
          to_location: string | null
          transaction_id: string | null
          vendor_id: string | null
          vendor_name: string | null
        }
        Insert: {
          action_type: Database["public"]["Enums"]["transaction_type"]
          condition?: Database["public"]["Enums"]["material_condition"] | null
          created_at?: string | null
          created_by?: string | null
          edit_reason?: string | null
          employee_id?: string | null
          employee_name?: string | null
          field_changed?: string | null
          from_location?: string | null
          id?: string
          invoice_number?: string | null
          material_id?: string | null
          material_name?: string | null
          new_value?: string | null
          old_value?: string | null
          performed_by?: string | null
          po_number?: string | null
          quantity?: number | null
          remarks?: string | null
          serial_numbers?: string[] | null
          site_id?: string | null
          site_name?: string | null
          to_location?: string | null
          transaction_id?: string | null
          vendor_id?: string | null
          vendor_name?: string | null
        }
        Update: {
          action_type?: Database["public"]["Enums"]["transaction_type"]
          condition?: Database["public"]["Enums"]["material_condition"] | null
          created_at?: string | null
          created_by?: string | null
          edit_reason?: string | null
          employee_id?: string | null
          employee_name?: string | null
          field_changed?: string | null
          from_location?: string | null
          id?: string
          invoice_number?: string | null
          material_id?: string | null
          material_name?: string | null
          new_value?: string | null
          old_value?: string | null
          performed_by?: string | null
          po_number?: string | null
          quantity?: number | null
          remarks?: string | null
          serial_numbers?: string[] | null
          site_id?: string | null
          site_name?: string | null
          to_location?: string | null
          transaction_id?: string | null
          vendor_id?: string | null
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_history_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_history_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_history_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_history_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "material_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_history_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      material_requests: {
        Row: {
          assigned_manager_ids: string[] | null
          created_at: string | null
          created_by: string
          current_stage: string | null
          id: string
          inward_completed_at: string | null
          inward_quantity: number | null
          inward_remarks: string | null
          inward_transaction_id: string | null
          last_auto_saved_at: string | null
          manager_approved_at: string | null
          manager_approved_by: string | null
          manager_remarks: string | null
          material_name: string
          model_no: string | null
          owner_approved_at: string | null
          owner_approved_by: string | null
          owner_remarks: string | null
          payment_completed_at: string | null
          payment_completed_by: string | null
          payment_mode: string | null
          payment_reference: string | null
          payment_remarks: string | null
          preferred_vendor_id: string | null
          priority: string
          project_name: string | null
          quantity: number
          reason: string | null
          remarks: string | null
          request_number: string
          request_type: string
          requested_by_employee_id: string | null
          required_date: string | null
          selected_quotation_id: string | null
          site_id: string | null
          status: Database["public"]["Enums"]["request_status"]
          unit: string | null
          updated_at: string | null
          vendor_address: string | null
          vendor_contact: string | null
          vendor_name: string | null
        }
        Insert: {
          assigned_manager_ids?: string[] | null
          created_at?: string | null
          created_by: string
          current_stage?: string | null
          id?: string
          inward_completed_at?: string | null
          inward_quantity?: number | null
          inward_remarks?: string | null
          inward_transaction_id?: string | null
          last_auto_saved_at?: string | null
          manager_approved_at?: string | null
          manager_approved_by?: string | null
          manager_remarks?: string | null
          material_name: string
          model_no?: string | null
          owner_approved_at?: string | null
          owner_approved_by?: string | null
          owner_remarks?: string | null
          payment_completed_at?: string | null
          payment_completed_by?: string | null
          payment_mode?: string | null
          payment_reference?: string | null
          payment_remarks?: string | null
          preferred_vendor_id?: string | null
          priority?: string
          project_name?: string | null
          quantity?: number
          reason?: string | null
          remarks?: string | null
          request_number: string
          request_type?: string
          requested_by_employee_id?: string | null
          required_date?: string | null
          selected_quotation_id?: string | null
          site_id?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          unit?: string | null
          updated_at?: string | null
          vendor_address?: string | null
          vendor_contact?: string | null
          vendor_name?: string | null
        }
        Update: {
          assigned_manager_ids?: string[] | null
          created_at?: string | null
          created_by?: string
          current_stage?: string | null
          id?: string
          inward_completed_at?: string | null
          inward_quantity?: number | null
          inward_remarks?: string | null
          inward_transaction_id?: string | null
          last_auto_saved_at?: string | null
          manager_approved_at?: string | null
          manager_approved_by?: string | null
          manager_remarks?: string | null
          material_name?: string
          model_no?: string | null
          owner_approved_at?: string | null
          owner_approved_by?: string | null
          owner_remarks?: string | null
          payment_completed_at?: string | null
          payment_completed_by?: string | null
          payment_mode?: string | null
          payment_reference?: string | null
          payment_remarks?: string | null
          preferred_vendor_id?: string | null
          priority?: string
          project_name?: string | null
          quantity?: number
          reason?: string | null
          remarks?: string | null
          request_number?: string
          request_type?: string
          requested_by_employee_id?: string | null
          required_date?: string | null
          selected_quotation_id?: string | null
          site_id?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          unit?: string | null
          updated_at?: string | null
          vendor_address?: string | null
          vendor_contact?: string | null
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_requests_inward_transaction_id_fkey"
            columns: ["inward_transaction_id"]
            isOneToOne: false
            referencedRelation: "material_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_requests_preferred_vendor_id_fkey"
            columns: ["preferred_vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_requests_requested_by_employee_id_fkey"
            columns: ["requested_by_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_requests_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      material_transactions: {
        Row: {
          cancel_reason: string | null
          challan_number: string | null
          condition: Database["public"]["Enums"]["material_condition"] | null
          created_at: string | null
          created_by: string | null
          expected_return_date: string | null
          from_location_id: string | null
          id: string
          invoice_number: string | null
          is_cancelled: boolean | null
          issue_to_employee_id: string | null
          issue_to_site_id: string | null
          issued_by: string | null
          material_id: string | null
          po_number: string | null
          purpose_id: string | null
          quantity: number
          rate: number | null
          received_by: string | null
          remarks: string | null
          return_condition:
            | Database["public"]["Enums"]["material_condition"]
            | null
          returned_by: string | null
          serial_numbers: string[] | null
          to_location_id: string | null
          transaction_date: string | null
          transaction_type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string | null
          vendor_id: string | null
        }
        Insert: {
          cancel_reason?: string | null
          challan_number?: string | null
          condition?: Database["public"]["Enums"]["material_condition"] | null
          created_at?: string | null
          created_by?: string | null
          expected_return_date?: string | null
          from_location_id?: string | null
          id?: string
          invoice_number?: string | null
          is_cancelled?: boolean | null
          issue_to_employee_id?: string | null
          issue_to_site_id?: string | null
          issued_by?: string | null
          material_id?: string | null
          po_number?: string | null
          purpose_id?: string | null
          quantity: number
          rate?: number | null
          received_by?: string | null
          remarks?: string | null
          return_condition?:
            | Database["public"]["Enums"]["material_condition"]
            | null
          returned_by?: string | null
          serial_numbers?: string[] | null
          to_location_id?: string | null
          transaction_date?: string | null
          transaction_type: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string | null
          vendor_id?: string | null
        }
        Update: {
          cancel_reason?: string | null
          challan_number?: string | null
          condition?: Database["public"]["Enums"]["material_condition"] | null
          created_at?: string | null
          created_by?: string | null
          expected_return_date?: string | null
          from_location_id?: string | null
          id?: string
          invoice_number?: string | null
          is_cancelled?: boolean | null
          issue_to_employee_id?: string | null
          issue_to_site_id?: string | null
          issued_by?: string | null
          material_id?: string | null
          po_number?: string | null
          purpose_id?: string | null
          quantity?: number
          rate?: number | null
          received_by?: string | null
          remarks?: string | null
          return_condition?:
            | Database["public"]["Enums"]["material_condition"]
            | null
          returned_by?: string | null
          serial_numbers?: string[] | null
          to_location_id?: string | null
          transaction_date?: string | null
          transaction_type?: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string | null
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_transactions_from_location_id_fkey"
            columns: ["from_location_id"]
            isOneToOne: false
            referencedRelation: "store_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_transactions_issue_to_employee_id_fkey"
            columns: ["issue_to_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_transactions_issue_to_site_id_fkey"
            columns: ["issue_to_site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_transactions_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_transactions_purpose_id_fkey"
            columns: ["purpose_id"]
            isOneToOne: false
            referencedRelation: "purposes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_transactions_to_location_id_fkey"
            columns: ["to_location_id"]
            isOneToOne: false
            referencedRelation: "store_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_transactions_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          category_id: string | null
          created_at: string | null
          description: string | null
          hsn_code: string | null
          id: string
          image_url: string | null
          is_active: boolean | null
          material_type: Database["public"]["Enums"]["material_type"]
          max_stock: number | null
          min_stock: number | null
          name: string
          packing_size: number | null
          reorder_level: number | null
          serial_number: string | null
          store_location_id: string | null
          unit: string | null
          updated_at: string | null
        }
        Insert: {
          category_id?: string | null
          created_at?: string | null
          description?: string | null
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          material_type?: Database["public"]["Enums"]["material_type"]
          max_stock?: number | null
          min_stock?: number | null
          name: string
          packing_size?: number | null
          reorder_level?: number | null
          serial_number?: string | null
          store_location_id?: string | null
          unit?: string | null
          updated_at?: string | null
        }
        Update: {
          category_id?: string | null
          created_at?: string | null
          description?: string | null
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          material_type?: Database["public"]["Enums"]["material_type"]
          max_stock?: number | null
          min_stock?: number | null
          name?: string
          packing_size?: number | null
          reorder_level?: number | null
          serial_number?: string | null
          store_location_id?: string | null
          unit?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "materials_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_store_location_id_fkey"
            columns: ["store_location_id"]
            isOneToOne: false
            referencedRelation: "store_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          is_read: boolean | null
          link: string | null
          message: string
          read_at: string | null
          request_id: string | null
          title: string
          type: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          link?: string | null
          message: string
          read_at?: string | null
          request_id?: string | null
          title: string
          type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          link?: string | null
          message?: string
          read_at?: string | null
          request_id?: string | null
          title?: string
          type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "material_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      panel_bom: {
        Row: {
          consumed_at: string | null
          created_at: string | null
          id: string
          is_consumed: boolean | null
          material_id: string
          panel_project_id: string
          quantity_consumed: number
          quantity_required: number
          remarks: string | null
        }
        Insert: {
          consumed_at?: string | null
          created_at?: string | null
          id?: string
          is_consumed?: boolean | null
          material_id: string
          panel_project_id: string
          quantity_consumed?: number
          quantity_required?: number
          remarks?: string | null
        }
        Update: {
          consumed_at?: string | null
          created_at?: string | null
          id?: string
          is_consumed?: boolean | null
          material_id?: string
          panel_project_id?: string
          quantity_consumed?: number
          quantity_required?: number
          remarks?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "panel_bom_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "panel_bom_panel_project_id_fkey"
            columns: ["panel_project_id"]
            isOneToOne: false
            referencedRelation: "panel_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      panel_projects: {
        Row: {
          assigned_to: string | null
          client_name: string | null
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          dispatch_challan: string | null
          dispatch_remarks: string | null
          dispatched_at: string | null
          dispatched_by_employee_id: string | null
          dispatched_vehicle_no: string | null
          estimated_completion_date: string | null
          id: string
          name: string
          notes: string | null
          panel_type: string | null
          priority: string | null
          project_reference: string | null
          purpose: string | null
          site_id: string | null
          started_at: string | null
          status: string
          total_cost: number | null
          updated_at: string | null
        }
        Insert: {
          assigned_to?: string | null
          client_name?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dispatch_challan?: string | null
          dispatch_remarks?: string | null
          dispatched_at?: string | null
          dispatched_by_employee_id?: string | null
          dispatched_vehicle_no?: string | null
          estimated_completion_date?: string | null
          id?: string
          name: string
          notes?: string | null
          panel_type?: string | null
          priority?: string | null
          project_reference?: string | null
          purpose?: string | null
          site_id?: string | null
          started_at?: string | null
          status?: string
          total_cost?: number | null
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          client_name?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dispatch_challan?: string | null
          dispatch_remarks?: string | null
          dispatched_at?: string | null
          dispatched_by_employee_id?: string | null
          dispatched_vehicle_no?: string | null
          estimated_completion_date?: string | null
          id?: string
          name?: string
          notes?: string | null
          panel_type?: string | null
          priority?: string | null
          project_reference?: string | null
          purpose?: string | null
          site_id?: string | null
          started_at?: string | null
          status?: string
          total_cost?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "panel_projects_dispatched_by_employee_id_fkey"
            columns: ["dispatched_by_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "panel_projects_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      panel_team_members: {
        Row: {
          assigned_at: string | null
          employee_id: string
          id: string
          panel_project_id: string
          role: string
        }
        Insert: {
          assigned_at?: string | null
          employee_id: string
          id?: string
          panel_project_id: string
          role?: string
        }
        Update: {
          assigned_at?: string | null
          employee_id?: string
          id?: string
          panel_project_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "panel_team_members_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "panel_team_members_panel_project_id_fkey"
            columns: ["panel_project_id"]
            isOneToOne: false
            referencedRelation: "panel_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string | null
          full_name: string | null
          id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      purposes: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      request_quotations: {
        Row: {
          amount: number
          attachment_name: string | null
          attachment_url: string | null
          created_at: string | null
          created_by: string | null
          id: string
          is_selected: boolean | null
          lead_time: string | null
          remarks: string | null
          request_id: string
          selected_at: string | null
          selected_by: string | null
          vendor_id: string | null
          vendor_name: string
        }
        Insert: {
          amount: number
          attachment_name?: string | null
          attachment_url?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_selected?: boolean | null
          lead_time?: string | null
          remarks?: string | null
          request_id: string
          selected_at?: string | null
          selected_by?: string | null
          vendor_id?: string | null
          vendor_name: string
        }
        Update: {
          amount?: number
          attachment_name?: string | null
          attachment_url?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_selected?: boolean | null
          lead_time?: string | null
          remarks?: string | null
          request_id?: string
          selected_at?: string | null
          selected_by?: string | null
          vendor_id?: string | null
          vendor_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_quotations_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "material_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_quotations_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      request_status_history: {
        Row: {
          changed_by: string | null
          changed_by_name: string | null
          created_at: string | null
          from_status: Database["public"]["Enums"]["request_status"] | null
          id: string
          remarks: string | null
          request_id: string
          to_status: Database["public"]["Enums"]["request_status"]
        }
        Insert: {
          changed_by?: string | null
          changed_by_name?: string | null
          created_at?: string | null
          from_status?: Database["public"]["Enums"]["request_status"] | null
          id?: string
          remarks?: string | null
          request_id: string
          to_status: Database["public"]["Enums"]["request_status"]
        }
        Update: {
          changed_by?: string | null
          changed_by_name?: string | null
          created_at?: string | null
          from_status?: Database["public"]["Enums"]["request_status"] | null
          id?: string
          remarks?: string | null
          request_id?: string
          to_status?: Database["public"]["Enums"]["request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "request_status_history_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "material_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      signatures: {
        Row: {
          created_at: string | null
          created_by: string | null
          designation: string | null
          id: string
          image_url: string
          is_active: boolean | null
          name: string
          role: string
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          designation?: string | null
          id?: string
          image_url: string
          is_active?: boolean | null
          name: string
          role?: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          designation?: string | null
          id?: string
          image_url?: string
          is_active?: boolean | null
          name?: string
          role?: string
        }
        Relationships: []
      }
      sites: {
        Row: {
          client_name: string | null
          contact_person: string | null
          contact_phone: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          location: string | null
          name: string
          start_date: string | null
          status: Database["public"]["Enums"]["site_status"] | null
          updated_at: string | null
        }
        Insert: {
          client_name?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          location?: string | null
          name: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["site_status"] | null
          updated_at?: string | null
        }
        Update: {
          client_name?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          location?: string | null
          name?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["site_status"] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      store_locations: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vendors: {
        Row: {
          address: string | null
          contact_person: string | null
          created_at: string | null
          email: string | null
          id: string
          is_active: boolean | null
          name: string
          phone: string | null
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          contact_person?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          phone?: string | null
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          contact_person?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          phone?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bootstrap_first_owner: { Args: never; Returns: boolean }
      employee_has_pin: { Args: { _employee_id: string }; Returns: boolean }
      get_employee_contact: {
        Args: { _employee_id: string }
        Returns: {
          email: string
          id: string
          mobile: string
          name: string
        }[]
      }
      get_user_roles: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"][]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_email_allowed: { Args: { _email: string }; Returns: boolean }
      is_first_user: { Args: never; Returns: boolean }
      is_manager: { Args: { _user_id: string }; Returns: boolean }
      notify_employees: {
        Args: {
          _employee_ids: string[]
          _message: string
          _request_id: string
          _title: string
          _type?: string
        }
        Returns: undefined
      }
      notify_managers: {
        Args: {
          _message: string
          _request_id: string
          _title: string
          _type?: string
        }
        Returns: undefined
      }
      notify_role: {
        Args: {
          _message: string
          _request_id: string
          _role: Database["public"]["Enums"]["app_role"]
          _title: string
          _type?: string
        }
        Returns: undefined
      }
      notify_user: {
        Args: {
          _message: string
          _request_id: string
          _title: string
          _type?: string
          _user_id: string
        }
        Returns: undefined
      }
      reset_employee_pin: { Args: { _employee_id: string }; Returns: boolean }
      set_employee_pin: {
        Args: { _employee_id: string; _new_pin: string; _old_pin: string }
        Returns: boolean
      }
      transfer_ownership: { Args: { new_owner_id: string }; Returns: undefined }
      verify_employee_pin: {
        Args: { _employee_id: string; _pin: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "employee"
        | "project_manager"
        | "operations_manager"
        | "sales_manager"
        | "owner"
        | "accounts"
        | "store"
        | "admin"
      employee_status: "office" | "site" | "left" | "office_site"
      material_condition: "new" | "good" | "used" | "damaged" | "scrap"
      material_type:
        | "material"
        | "accessory"
        | "tool"
        | "it_asset"
        | "electrical"
        | "safety"
        | "instrument"
        | "furniture"
      request_status:
        | "draft"
        | "submitted"
        | "manager_approved"
        | "manager_rejected"
        | "quotation_pending"
        | "quotation_added"
        | "owner_approved"
        | "owner_rejected"
        | "re_quotation_requested"
        | "payment_pending"
        | "payment_completed"
        | "inward_pending"
        | "inward_completed"
        | "inventory_updated"
        | "cancelled"
      site_status: "active" | "completed" | "on_hold" | "cancelled"
      transaction_type:
        | "inward"
        | "outward"
        | "issue_employee"
        | "issue_site"
        | "transfer"
        | "receive"
        | "return"
        | "adjustment"
        | "edit"
        | "status_change"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "employee",
        "project_manager",
        "operations_manager",
        "sales_manager",
        "owner",
        "accounts",
        "store",
        "admin",
      ],
      employee_status: ["office", "site", "left", "office_site"],
      material_condition: ["new", "good", "used", "damaged", "scrap"],
      material_type: [
        "material",
        "accessory",
        "tool",
        "it_asset",
        "electrical",
        "safety",
        "instrument",
        "furniture",
      ],
      request_status: [
        "draft",
        "submitted",
        "manager_approved",
        "manager_rejected",
        "quotation_pending",
        "quotation_added",
        "owner_approved",
        "owner_rejected",
        "re_quotation_requested",
        "payment_pending",
        "payment_completed",
        "inward_pending",
        "inward_completed",
        "inventory_updated",
        "cancelled",
      ],
      site_status: ["active", "completed", "on_hold", "cancelled"],
      transaction_type: [
        "inward",
        "outward",
        "issue_employee",
        "issue_site",
        "transfer",
        "receive",
        "return",
        "adjustment",
        "edit",
        "status_change",
      ],
    },
  },
} as const
