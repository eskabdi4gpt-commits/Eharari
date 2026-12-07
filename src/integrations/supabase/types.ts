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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_audit: {
        Row: {
          action: string
          actor: string
          created_at: string
          id: number
          new_value: boolean | null
          target: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          created_at?: string
          id?: never
          new_value?: boolean | null
          target: string
        }
        Update: {
          action?: string
          actor?: string
          created_at?: string
          id?: never
          new_value?: boolean | null
          target?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_resident_id: string | null
          created_at: string
          entity: string | null
          entity_id: string | null
          id: number
          woreda_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_resident_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: number
          woreda_id?: string | null
        }
        Update: {
          action?: string
          actor_resident_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: number
          woreda_id?: string | null
        }
        Relationships: []
      }
      portal_app_counter: {
        Row: {
          last_value: number
          woreda_id: string
          yy: number
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          woreda_id: string
          yy: number
        }
        Update: {
          last_value?: number
          woreda_id?: string
          yy?: number
        }
        Relationships: []
      }
      portal_application: {
        Row: {
          application_id: string
          application_number: string | null
          civil_event_type: string | null
          created_at: string
          id_card_request: string | null
          kind: string
          payload: NonNullable<Json>
          resident_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          service_type_id: string | null
          staff_note: string | null
          status: string
          submitted_at: string | null
          updated_at: string
          woreda_id: string
          portal_application_json: Json | null
        }
        ComputedFields: "portal_application_json"
        Insert: {
          application_id?: string
          application_number?: string | null
          civil_event_type?: string | null
          created_at?: string
          id_card_request?: string | null
          kind: string
          payload?: NonNullable<Json>
          resident_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_type_id?: string | null
          staff_note?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          woreda_id: string
        }
        Update: {
          application_id?: string
          application_number?: string | null
          civil_event_type?: string | null
          created_at?: string
          id_card_request?: string | null
          kind?: string
          payload?: NonNullable<Json>
          resident_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_type_id?: string | null
          staff_note?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          woreda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_application_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "resident"
            referencedColumns: ["resident_id"]
          },
          {
            foreignKeyName: "portal_application_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "service_type"
            referencedColumns: ["service_type_id"]
          },
          {
            foreignKeyName: "portal_application_woreda_id_fkey"
            columns: ["woreda_id"]
            isOneToOne: false
            referencedRelation: "woreda"
            referencedColumns: ["woreda_id"]
          },
        ]
      }
      portal_eharari_event: {
        Row: {
          event_id: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          received_at?: string
        }
        Update: {
          event_id?: string
          received_at?: string
        }
        Relationships: []
      }
      portal_otp_challenge: {
        Row: {
          attempts: number
          challenge_id: string
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          provider: string | null
          provider_message_id: string | null
          resident_id: string | null
          send_result: string | null
          woreda_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          challenge_id?: string
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          provider?: string | null
          provider_message_id?: string | null
          resident_id?: string | null
          send_result?: string | null
          woreda_id?: string | null
        }
        Update: {
          attempts?: number
          challenge_id?: string
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          provider?: string | null
          provider_message_id?: string | null
          resident_id?: string | null
          send_result?: string | null
          woreda_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_otp_challenge_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "resident"
            referencedColumns: ["resident_id"]
          },
        ]
      }
      portal_outbox: {
        Row: {
          application_id: string
          attempts: number
          created_at: string
          last_result: string | null
          next_try_at: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          attempts?: number
          created_at?: string
          last_result?: string | null
          next_try_at?: string
          sent_at?: string | null
        }
        Update: {
          application_id?: string
          attempts?: number
          created_at?: string
          last_result?: string | null
          next_try_at?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_outbox_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "portal_application"
            referencedColumns: ["application_id"]
          },
        ]
      }
      portal_session: {
        Row: {
          created_at: string
          last_seen_at: string
          resident_id: string
          revoked_at: string | null
          session_id: string
          token_hash: string
          woreda_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_seen_at?: string
          resident_id: string
          revoked_at?: string | null
          session_id?: string
          token_hash: string
          woreda_id: string
        }
        Update: {
          created_at?: string
          last_seen_at?: string
          resident_id?: string
          revoked_at?: string | null
          session_id?: string
          token_hash?: string
          woreda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_session_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "resident"
            referencedColumns: ["resident_id"]
          },
          {
            foreignKeyName: "portal_session_woreda_id_fkey"
            columns: ["woreda_id"]
            isOneToOne: false
            referencedRelation: "woreda"
            referencedColumns: ["woreda_id"]
          },
        ]
      }
      portal_setting: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: boolean
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: boolean
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: boolean
        }
        Relationships: []
      }
      rate_limit_event: {
        Row: {
          bucket: string
          hit_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          bucket: string
          hit_at?: string
          id?: number
        }
        Update: {
          bucket?: string
          hit_at?: string
          id?: number
        }
        Relationships: []
      }
      resident: {
        Row: {
          created_at: string
          date_of_birth: string
          full_name_am: string | null
          full_name_en: string
          id_card_expiry: string | null
          id_card_status: string | null
          kebele: string | null
          phone_hash: string | null
          phone_last2: string | null
          residency_status: string
          resident_id: string
          resident_number: string
          woreda_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_of_birth: string
          full_name_am?: string | null
          full_name_en: string
          id_card_expiry?: string | null
          id_card_status?: string | null
          kebele?: string | null
          phone_hash?: string | null
          phone_last2?: string | null
          residency_status?: string
          resident_id?: string
          resident_number: string
          woreda_id: string
        }
        Update: {
          created_at?: string
          date_of_birth?: string
          full_name_am?: string | null
          full_name_en?: string
          id_card_expiry?: string | null
          id_card_status?: string | null
          kebele?: string | null
          phone_hash?: string | null
          phone_last2?: string | null
          residency_status?: string
          resident_id?: string
          resident_number?: string
          woreda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resident_woreda_id_fkey"
            columns: ["woreda_id"]
            isOneToOne: false
            referencedRelation: "woreda"
            referencedColumns: ["woreda_id"]
          },
        ]
      }
      service_type: {
        Row: {
          category: string
          fee_etb: number
          is_active: boolean
          name_am: string | null
          name_en: string
          required_documents: string[]
          service_type_id: string
          woreda_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          fee_etb?: number
          is_active?: boolean
          name_am?: string | null
          name_en: string
          required_documents?: string[]
          service_type_id?: string
          woreda_id: string
        }
        Update: {
          category?: string
          fee_etb?: number
          is_active?: boolean
          name_am?: string | null
          name_en?: string
          required_documents?: string[]
          service_type_id?: string
          woreda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_type_woreda_id_fkey"
            columns: ["woreda_id"]
            isOneToOne: false
            referencedRelation: "woreda"
            referencedColumns: ["woreda_id"]
          },
        ]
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
      woreda: {
        Row: {
          code: string
          created_at: string
          name_am: string | null
          name_en: string
          portal_enabled: boolean
          woreda_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          name_am?: string | null
          name_en: string
          portal_enabled?: boolean
          woreda_id?: string
        }
        Update: {
          code?: string
          created_at?: string
          name_am?: string | null
          name_en?: string
          portal_enabled?: boolean
          woreda_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_overview: { Args: { _actor: string }; Returns: Json }
      admin_toggle: {
        Args: {
          _actor: string
          _kind: string
          _target: string
          _value: boolean
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      portal_application_get: {
        Args: { _id: string; _token: string }
        Returns: Json
      }
      portal_application_json: {
        Args: {
          _a: Omit<
            Database["public"]["Tables"]["portal_application"]["Row"],
            Database["public"]["Tables"]["portal_application"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      portal_application_save: {
        Args: {
          _choice: string
          _id: string
          _kind: string
          _payload: Json
          _token: string
        }
        Returns: Json
      }
      portal_application_submit: {
        Args: { _id: string; _token: string }
        Returns: Json
      }
      portal_application_withdraw: {
        Args: { _id: string; _token: string }
        Returns: Json
      }
      portal_applications: { Args: { _token: string }; Returns: Json }
      portal_catalog: { Args: { _token: string }; Returns: Json }
      portal_eharari_status: {
        Args: {
          _event_id: string
          _note: string
          _number: string
          _status: string
        }
        Returns: string
      }
      portal_logout: { Args: { _token: string }; Returns: undefined }
      portal_me: { Args: { _token: string }; Returns: Json }
      portal_otp_issue: {
        Args: { _ip: string; _phone_digits: string; _resident_number: string }
        Returns: Json
      }
      portal_otp_mark: {
        Args: {
          _challenge_id: string
          _message_id: string
          _provider: string
          _result: string
        }
        Returns: undefined
      }
      portal_otp_verify: {
        Args: { _challenge_id: string; _code: string; _ip: string }
        Returns: Json
      }
      portal_outbox_enqueue: { Args: { _id: string }; Returns: undefined }
      portal_phone_hash: {
        Args: { _digits: string; _woreda: string }
        Returns: string
      }
      portal_public_status: { Args: { _s: string }; Returns: string }
      portal_purge: { Args: Record<PropertyKey, never>; Returns: undefined }
      portal_resident: {
        Args: { _token: string }
        Returns: Record<string, unknown>
      }
      portal_rl_hit: {
        Args: { _bucket: string; _window: string }
        Returns: number
      }
      portal_sha256: { Args: { _t: string }; Returns: string }
      portal_sms_settings: { Args: Record<PropertyKey, never>; Returns: Json }
      portal_validate_payload: {
        Args: { _category: string; _kind: string; _p: Json }
        Returns: Json
      }
    }
    Enums: {
      app_role: "super_admin"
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
      app_role: ["super_admin"],
    },
  },
} as const
