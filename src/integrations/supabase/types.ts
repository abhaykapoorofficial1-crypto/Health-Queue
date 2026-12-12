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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          doctor_name: string
          hospital_name: string
          id: number
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          doctor_name?: string
          hospital_name?: string
          id?: number
          timezone?: string
          updated_at?: string
        }
        Update: {
          doctor_name?: string
          hospital_name?: string
          id?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          appointment_date: string
          booking_code: string
          booking_timestamp: string
          check_in_status: string
          check_in_timestamp: string | null
          current_status: string
          id: string
          original_token: number
          patient_id: string
          registration_type: string
          tracking_secret: string
        }
        ComputedFields: never
        Insert: {
          appointment_date: string
          booking_code: string
          booking_timestamp?: string
          check_in_status: string
          check_in_timestamp?: string | null
          current_status?: string
          id?: string
          original_token: number
          patient_id: string
          registration_type: string
          tracking_secret: string
        }
        Update: {
          appointment_date?: string
          booking_code?: string
          booking_timestamp?: string
          check_in_status?: string
          check_in_timestamp?: string | null
          current_status?: string
          id?: string
          original_token?: number
          patient_id?: string
          registration_type?: string
          tracking_secret?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      consultations: {
        Row: {
          actual_duration_minutes: number | null
          booking_id: string
          consultation_status: string
          end_timestamp: string | null
          id: string
          queue_entry_id: string
          shift_id: string
          start_timestamp: string
        }
        ComputedFields: never
        Insert: {
          actual_duration_minutes?: number | null
          booking_id: string
          consultation_status?: string
          end_timestamp?: string | null
          id?: string
          queue_entry_id: string
          shift_id: string
          start_timestamp: string
        }
        Update: {
          actual_duration_minutes?: number | null
          booking_id?: string
          consultation_status?: string
          end_timestamp?: string | null
          id?: string
          queue_entry_id?: string
          shift_id?: string
          start_timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultations_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_queue_entry_id_fkey"
            columns: ["queue_entry_id"]
            isOneToOne: true
            referencedRelation: "queue_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          created_at: string
          id: string
          mobile: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mobile: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          mobile?: string
          name?: string
        }
        Relationships: []
      }
      queue_entries: {
        Row: {
          booking_id: string
          id: string
          is_rejoin: boolean
          queue_date: string
          queue_entry_timestamp: string
          queue_status: string
          queue_token: number
          rejoined_at: string | null
          skipped_at: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          id?: string
          is_rejoin?: boolean
          queue_date: string
          queue_entry_timestamp?: string
          queue_status?: string
          queue_token: number
          rejoined_at?: string | null
          skipped_at?: string | null
        }
        Update: {
          booking_id?: string
          id?: string
          is_rejoin?: boolean
          queue_date?: string
          queue_entry_timestamp?: string
          queue_status?: string
          queue_token?: number
          rejoined_at?: string | null
          skipped_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "queue_entries_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          end_time: string
          fallback_average_minutes: number
          id: string
          name: string
          sort_order: number
          start_time: string
        }
        ComputedFields: never
        Insert: {
          end_time: string
          fallback_average_minutes: number
          id?: string
          name: string
          sort_order?: number
          start_time: string
        }
        Update: {
          end_time?: string
          fallback_average_minutes?: number
          id?: string
          name?: string
          sort_order?: number
          start_time?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_online_booking: {
        Args: { _date: string; _mobile: string; _name: string }
        Returns: Json
      }
      get_tracking: { Args: { _code: string; _key: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hq_create_booking: {
        Args: { _date: string; _mobile: string; _name: string; _type: string }
        Returns: {
          appointment_date: string
          booking_code: string
          booking_timestamp: string
          check_in_status: string
          check_in_timestamp: string | null
          current_status: string
          id: string
          original_token: number
          patient_id: string
          registration_type: string
          tracking_secret: string
        }
        SetofOptions: {
          from: "*"
          to: "bookings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hq_queue_estimates: {
        Args: { _date: string }
        Returns: {
          average_minutes: number
          entry_id: string
          eta_minutes: number
          patients_ahead: number
        }[]
      }
      hq_require_staff: { Args: Record<PropertyKey, never>; Returns: undefined }
      hq_shift_at: { Args: { _ts: string }; Returns: string }
      hq_shift_average: { Args: { _shift: string }; Returns: number }
      hq_today: { Args: Record<PropertyKey, never>; Returns: string }
      hq_tz: { Args: Record<PropertyKey, never>; Returns: string }
      hq_validate_patient: {
        Args: { _mobile: string; _name: string }
        Returns: undefined
      }
      staff_add_walkin: {
        Args: { _mobile: string; _name: string }
        Returns: Json
      }
      staff_check_in: { Args: { _code: string }; Returns: Json }
      staff_complete_consultation: { Args: { _entry: string }; Returns: Json }
      staff_dashboard: { Args: { _date?: string }; Returns: Json }
      staff_rejoin: { Args: { _code: string }; Returns: Json }
      staff_skip: { Args: { _entry: string }; Returns: Json }
      staff_start_consultation: { Args: { _entry: string }; Returns: Json }
      staff_update_settings: {
        Args: { _doctor: string; _hospital: string }
        Returns: undefined
      }
      staff_update_shift: {
        Args: { _end: string; _fallback: number; _id: string; _start: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "staff"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["staff"],
    },
  },
} as const
