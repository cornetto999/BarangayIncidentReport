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
      bans: {
        Row: {
          banned_by: string | null
          created_at: string
          expires_at: string | null
          id: string
          reason: string | null
          type: Database["public"]["Enums"]["ban_type"]
          value: string
        }
        Insert: {
          banned_by?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          reason?: string | null
          type: Database["public"]["Enums"]["ban_type"]
          value: string
        }
        Update: {
          banned_by?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          reason?: string | null
          type?: Database["public"]["Enums"]["ban_type"]
          value?: string
        }
        Relationships: []
      }
      barangays: {
        Row: {
          captain_name: string | null
          contact_phone: string | null
          created_at: string
          id: string
          municipality_id: string | null
          name: string
        }
        Insert: {
          captain_name?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          municipality_id?: string | null
          name: string
        }
        Update: {
          captain_name?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          municipality_id?: string | null
          name?: string
        }
        Relationships: []
      }
      incident_assignments: {
        Row: {
          assigned_by: string | null
          assigned_to: string
          created_at: string
          id: string
          incident_id: string
        }
        Insert: {
          assigned_by?: string | null
          assigned_to: string
          created_at?: string
          id?: string
          incident_id: string
        }
        Update: {
          assigned_by?: string | null
          assigned_to?: string
          created_at?: string
          id?: string
          incident_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "incident_assignments_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          id: string
          incident_id: string
          is_internal: boolean
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          incident_id: string
          is_internal?: boolean
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          incident_id?: string
          is_internal?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "incident_comments_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_images: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          id: string
          incident_id: string
          storage_path: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          id?: string
          incident_id: string
          storage_path: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          id?: string
          incident_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "incident_images_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          incident_id: string
          new_status: Database["public"]["Enums"]["incident_status"]
          note: string | null
          old_status: Database["public"]["Enums"]["incident_status"] | null
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          incident_id: string
          new_status: Database["public"]["Enums"]["incident_status"]
          note?: string | null
          old_status?: Database["public"]["Enums"]["incident_status"] | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          incident_id?: string
          new_status?: Database["public"]["Enums"]["incident_status"]
          note?: string | null
          old_status?: Database["public"]["Enums"]["incident_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "incident_status_history_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      incidents: {
        Row: {
          address_text: string
          barangay_id: string | null
          category: Database["public"]["Enums"]["incident_category"]
          created_at: string
          description: string
          gps_lat: number | null
          gps_lng: number | null
          id: string
          reporter_phone: string | null
          reporter_user_id: string | null
          severity: Database["public"]["Enums"]["incident_severity"]
          source: Database["public"]["Enums"]["incident_source"]
          status: Database["public"]["Enums"]["incident_status"]
          ticket_number: string
          updated_at: string
          zone_id: string | null
        }
        Insert: {
          address_text: string
          barangay_id?: string | null
          category: Database["public"]["Enums"]["incident_category"]
          created_at?: string
          description: string
          gps_lat?: number | null
          gps_lng?: number | null
          id?: string
          reporter_phone?: string | null
          reporter_user_id?: string | null
          severity?: Database["public"]["Enums"]["incident_severity"]
          source: Database["public"]["Enums"]["incident_source"]
          status?: Database["public"]["Enums"]["incident_status"]
          ticket_number: string
          updated_at?: string
          zone_id?: string | null
        }
        Update: {
          address_text?: string
          barangay_id?: string | null
          category?: Database["public"]["Enums"]["incident_category"]
          created_at?: string
          description?: string
          gps_lat?: number | null
          gps_lng?: number | null
          id?: string
          reporter_phone?: string | null
          reporter_user_id?: string | null
          severity?: Database["public"]["Enums"]["incident_severity"]
          source?: Database["public"]["Enums"]["incident_source"]
          status?: Database["public"]["Enums"]["incident_status"]
          ticket_number?: string
          updated_at?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incidents_barangay_id_fkey"
            columns: ["barangay_id"]
            isOneToOne: false
            referencedRelation: "barangays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "zones"
            referencedColumns: ["id"]
          },
        ]
      }
      keyword_filters: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          pattern: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          pattern: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          pattern?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          incident_id: string | null
          message: string
          read_at: string | null
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          incident_id?: string | null
          message: string
          read_at?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          incident_id?: string | null
          message?: string
          read_at?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          action: Database["public"]["Enums"]["rate_limit_action"]
          count: number
          created_at: string
          id: string
          key: string
          window_date: string
        }
        Insert: {
          action: Database["public"]["Enums"]["rate_limit_action"]
          count?: number
          created_at?: string
          id?: string
          key: string
          window_date?: string
        }
        Update: {
          action?: Database["public"]["Enums"]["rate_limit_action"]
          count?: number
          created_at?: string
          id?: string
          key?: string
          window_date?: string
        }
        Relationships: []
      }
      sms_messages: {
        Row: {
          body: string
          created_at: string
          direction: Database["public"]["Enums"]["sms_direction"]
          id: string
          itexmo_message_id: string | null
          parsed_ticket: string | null
          phone: string
          raw_payload: Json | null
        }
        Insert: {
          body: string
          created_at?: string
          direction: Database["public"]["Enums"]["sms_direction"]
          id?: string
          itexmo_message_id?: string | null
          parsed_ticket?: string | null
          phone: string
          raw_payload?: Json | null
        }
        Update: {
          body?: string
          created_at?: string
          direction?: Database["public"]["Enums"]["sms_direction"]
          id?: string
          itexmo_message_id?: string | null
          parsed_ticket?: string | null
          phone?: string
          raw_payload?: Json | null
        }
        Relationships: []
      }
      staff_profiles: {
        Row: {
          barangay_id: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          barangay_id?: string | null
          created_at?: string
          full_name: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          barangay_id?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_profiles_barangay_id_fkey"
            columns: ["barangay_id"]
            isOneToOne: false
            referencedRelation: "barangays"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["staff_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["staff_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["staff_role"]
          user_id?: string
        }
        Relationships: []
      }
      zones: {
        Row: {
          barangay_id: string
          created_at: string
          id: string
          name: string
        }
        Insert: {
          barangay_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          barangay_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "zones_barangay_id_fkey"
            columns: ["barangay_id"]
            isOneToOne: false
            referencedRelation: "barangays"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      generate_ticket_number: { Args: never; Returns: string }
      get_my_barangay_id: { Args: never; Returns: string }
      get_my_role: {
        Args: never
        Returns: Database["public"]["Enums"]["staff_role"]
      }
      is_super_admin: { Args: never; Returns: boolean }
    }
    Enums: {
      ban_type: "phone" | "device" | "user"
      incident_category:
        | "flood"
        | "fire"
        | "medical"
        | "crime"
        | "infrastructure"
        | "environmental"
        | "utility"
        | "other"
      incident_severity: "low" | "medium" | "high" | "critical"
      incident_source: "web_free" | "sms" | "app" | "web"
      incident_status:
        | "submitted"
        | "under_review"
        | "verified"
        | "assigned"
        | "in_progress"
        | "resolved"
        | "closed"
        | "rejected"
      rate_limit_action: "report" | "status"
      sms_direction: "inbound" | "outbound"
      staff_role: "super_admin" | "admin" | "staff" | "responder"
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
      ban_type: ["phone", "device", "user"],
      incident_category: [
        "flood",
        "fire",
        "medical",
        "crime",
        "infrastructure",
        "environmental",
        "utility",
        "other",
      ],
      incident_severity: ["low", "medium", "high", "critical"],
      incident_source: ["web_free", "sms", "app", "web"],
      incident_status: [
        "submitted",
        "under_review",
        "verified",
        "assigned",
        "in_progress",
        "resolved",
        "closed",
        "rejected",
      ],
      rate_limit_action: ["report", "status"],
      sms_direction: ["inbound", "outbound"],
      staff_role: ["super_admin", "admin", "staff", "responder"],
    },
  },
} as const
