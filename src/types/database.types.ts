export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      brands: {
        Row: {
          cigarettes_per_pack: number;
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          reference_price: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cigarettes_per_pack?: number;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          reference_price?: number | null;
          updated_at?: string;
        };
        Update: {
          cigarettes_per_pack?: number;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          reference_price?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      coffee_timers: {
        Row: {
          baseline_smoke_count: number;
          counted_before_pause: number;
          created_at: string;
          ends_at: string | null;
          id: string;
          name: string | null;
          paused_at: string | null;
          remaining_seconds: number | null;
          rule_type: string;
          rule_value: number;
          started_at: string;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          baseline_smoke_count?: number;
          counted_before_pause?: number;
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          name?: string | null;
          paused_at?: string | null;
          remaining_seconds?: number | null;
          rule_type: string;
          rule_value: number;
          started_at?: string;
          status?: string;
          user_id: string;
        };
        Update: {
          baseline_smoke_count?: number;
          counted_before_pause?: number;
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          name?: string | null;
          paused_at?: string | null;
          remaining_seconds?: number | null;
          rule_type?: string;
          rule_value?: number;
          started_at?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      packs: {
        Row: {
          brand_id: string | null;
          cigarettes_initial: number;
          cigarettes_remaining: number;
          created_at: string;
          custom_brand_name: string | null;
          finished_at: string | null;
          id: string;
          price_paid: number | null;
          purchase_date: string | null;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          brand_id?: string | null;
          cigarettes_initial?: number;
          cigarettes_remaining: number;
          created_at?: string;
          custom_brand_name?: string | null;
          finished_at?: string | null;
          id?: string;
          price_paid?: number | null;
          purchase_date?: string | null;
          status?: string;
          user_id: string;
        };
        Update: {
          brand_id?: string | null;
          cigarettes_initial?: number;
          cigarettes_remaining?: number;
          created_at?: string;
          custom_brand_name?: string | null;
          finished_at?: string | null;
          id?: string;
          price_paid?: number | null;
          purchase_date?: string | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'packs_brand_id_fkey';
            columns: ['brand_id'];
            isOneToOne: false;
            referencedRelation: 'brands';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          active_pack_id: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          is_admin: boolean;
          timezone: string;
          turbo_cooldown_minutes: number;
          turbo_limit: number;
          turbo_window_minutes: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active_pack_id?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          is_admin?: boolean;
          timezone?: string;
          turbo_cooldown_minutes?: number;
          turbo_limit?: number;
          turbo_window_minutes?: number;
          updated_at?: string;
        };
        Update: {
          active_pack_id?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          is_admin?: boolean;
          timezone?: string;
          turbo_cooldown_minutes?: number;
          turbo_limit?: number;
          turbo_window_minutes?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_active_pack_fk';
            columns: ['id', 'active_pack_id'];
            isOneToOne: false;
            referencedRelation: 'packs';
            referencedColumns: ['user_id', 'id'];
          },
        ];
      };
      purchases: {
        Row: {
          amount: number;
          brand_id: string | null;
          created_at: string;
          id: string;
          pack_id: string | null;
          purchased_at: string;
          request_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          brand_id?: string | null;
          created_at?: string;
          id?: string;
          pack_id?: string | null;
          purchased_at?: string;
          request_id: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          brand_id?: string | null;
          created_at?: string;
          id?: string;
          pack_id?: string | null;
          purchased_at?: string;
          request_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'purchases_brand_id_fkey';
            columns: ['brand_id'];
            isOneToOne: false;
            referencedRelation: 'brands';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchases_user_pack_fk';
            columns: ['user_id', 'pack_id'];
            isOneToOne: false;
            referencedRelation: 'packs';
            referencedColumns: ['user_id', 'id'];
          },
        ];
      };
      smoke_logs: {
        Row: {
          brand_id: string | null;
          created_at: string;
          id: string;
          is_turbo: boolean;
          pack_id: string | null;
          request_id: string;
          smoked_at: string;
          source_type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          brand_id?: string | null;
          created_at?: string;
          id?: string;
          is_turbo?: boolean;
          pack_id?: string | null;
          request_id: string;
          smoked_at?: string;
          source_type: string;
          user_id: string;
        };
        Update: {
          brand_id?: string | null;
          created_at?: string;
          id?: string;
          is_turbo?: boolean;
          pack_id?: string | null;
          request_id?: string;
          smoked_at?: string;
          source_type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'smoke_logs_brand_id_fkey';
            columns: ['brand_id'];
            isOneToOne: false;
            referencedRelation: 'brands';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'smoke_logs_user_pack_fk';
            columns: ['user_id', 'pack_id'];
            isOneToOne: false;
            referencedRelation: 'packs';
            referencedColumns: ['user_id', 'id'];
          },
        ];
      };
      turbo_events: {
        Row: {
          cigarette_count: number;
          cooldown_ends_at: string;
          created_at: string;
          id: string;
          started_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cigarette_count: number;
          cooldown_ends_at: string;
          created_at?: string;
          id?: string;
          started_at?: string;
          user_id: string;
        };
        Update: {
          cigarette_count?: number;
          cooldown_ends_at?: string;
          created_at?: string;
          id?: string;
          started_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      wallet_entries: {
        Row: {
          amount: number;
          created_at: string;
          entry_type: string;
          id: string;
          purchase_id: string | null;
          request_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          entry_type: string;
          id?: string;
          purchase_id?: string | null;
          request_id?: string | null;
          user_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          entry_type?: string;
          id?: string;
          purchase_id?: string | null;
          request_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wallet_entries_user_purchase_fk';
            columns: ['user_id', 'purchase_id'];
            isOneToOne: false;
            referencedRelation: 'purchases';
            referencedColumns: ['user_id', 'id'];
          },
        ];
      };
    };
    Views: {
      daily_smoke_stats: {
        Row: {
          cigarette_count: number | null;
          day: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
      wallet_balances: {
        Row: {
          balance: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      add_wallet_topup: {
        Args: { p_amount: number; p_request_id: string };
        Returns: Json;
      };
      buy_pack: {
        Args: { p_amount: number; p_brand_id: string; p_request_id: string };
        Returns: Json;
      };
      coffee_timer_action: {
        Args: {
          p_action: string;
          p_name?: string;
          p_rule_type?: string;
          p_rule_value?: number;
          p_timer_id?: string;
        };
        Returns: Json;
      };
      get_statistics: { Args: Record<PropertyKey, never>; Returns: Json };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      log_cigarette: {
        Args: { p_brand_id?: string; p_pack_id?: string; p_request_id: string };
        Returns: Json;
      };
      log_friend_cigarette: {
        Args: { p_brand_id?: string; p_request_id: string };
        Returns: Json;
      };
      update_turbo_settings: {
        Args: {
          p_turbo_cooldown_minutes: number;
          p_turbo_limit: number;
          p_turbo_window_minutes: number;
        };
        Returns: Json;
      };
      set_active_pack: { Args: { p_pack_id: string }; Returns: Json };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
