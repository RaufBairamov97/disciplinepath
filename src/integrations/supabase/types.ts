export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      account_deletions: {
        Row: {
          created_at: string;
          delete_after: string;
          ended_plan: boolean;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          delete_after: string;
          ended_plan: boolean;
          user_id: string;
        };
        Update: {
          created_at?: string;
          delete_after?: string;
          ended_plan?: boolean;
          user_id?: string;
        };
        Relationships: [];
      };
      assessments: {
        Row: {
          activity_level: string;
          age: number;
          asthma: string;
          body_type: string;
          consent_version: string;
          created_at: string;
          fractures: string;
          goal: string;
          height: number;
          injuries: string;
          joint_issues: string[];
          medication: string;
          other_conditions: string;
          sleep_hours: number;
          sport: string;
          updated_at: string;
          user_id: string;
          weight: number;
        };
        Insert: {
          activity_level: string;
          age: number;
          asthma?: string;
          body_type: string;
          consent_version: string;
          created_at?: string;
          fractures?: string;
          goal: string;
          height: number;
          injuries?: string;
          joint_issues?: string[];
          medication?: string;
          other_conditions?: string;
          sleep_hours: number;
          sport?: string;
          updated_at?: string;
          user_id: string;
          weight: number;
        };
        Update: {
          activity_level?: string;
          age?: number;
          asthma?: string;
          body_type?: string;
          consent_version?: string;
          created_at?: string;
          fractures?: string;
          goal?: string;
          height?: number;
          injuries?: string;
          joint_issues?: string[];
          medication?: string;
          other_conditions?: string;
          sleep_hours?: number;
          sport?: string;
          updated_at?: string;
          user_id?: string;
          weight?: number;
        };
        Relationships: [];
      };
      check_ins: {
        Row: {
          coach_reply: string;
          created_at: string;
          day: string;
          energy: number;
          hunger: number;
          id: string;
          notes: string;
          photo_paths: string[];
          recovery: number;
          reviewed_at: string | null;
          reviewed_by: string | null;
          user_id: string;
          weight: number;
        };
        Insert: {
          coach_reply?: string;
          created_at?: string;
          day: string;
          energy: number;
          hunger: number;
          id?: string;
          notes?: string;
          photo_paths?: string[];
          recovery: number;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          user_id: string;
          weight: number;
        };
        Update: {
          coach_reply?: string;
          created_at?: string;
          day?: string;
          energy?: number;
          hunger?: number;
          id?: string;
          notes?: string;
          photo_paths?: string[];
          recovery?: number;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          user_id?: string;
          weight?: number;
        };
        Relationships: [];
      };
      client_coaches: {
        Row: {
          client_id: string;
          coach_id: string;
          created_at: string;
          open_since: string | null;
        };
        Insert: {
          client_id: string;
          coach_id: string;
          created_at?: string;
          open_since?: string | null;
        };
        Update: {
          client_id?: string;
          coach_id?: string;
          created_at?: string;
          open_since?: string | null;
        };
        Relationships: [];
      };
      coach_hours: {
        Row: {
          coach_id: string;
          created_at: string;
          days: number[];
          times: string[];
          updated_at: string;
        };
        Insert: {
          coach_id: string;
          created_at?: string;
          days: number[];
          times: string[];
          updated_at?: string;
        };
        Update: {
          coach_id?: string;
          created_at?: string;
          days?: number[];
          times?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      client_daily_progress: {
        Row: {
          checkin_rating: number | null;
          created_at: string;
          day: string;
          kcal: number;
          kcal_target: number | null;
          updated_at: string;
          user_id: string;
          weight: number | null;
          workouts_completed: number;
          workouts_planned: number;
        };
        Insert: {
          checkin_rating?: number | null;
          created_at?: string;
          day: string;
          kcal?: number;
          kcal_target?: number | null;
          updated_at?: string;
          user_id: string;
          weight?: number | null;
          workouts_completed?: number;
          workouts_planned?: number;
        };
        Update: {
          checkin_rating?: number | null;
          created_at?: string;
          day?: string;
          kcal?: number;
          kcal_target?: number | null;
          updated_at?: string;
          user_id?: string;
          weight?: number | null;
          workouts_completed?: number;
          workouts_planned?: number;
        };
        Relationships: [];
      };
      client_log_notes: {
        Row: {
          coach_id: string | null;
          content: string;
          created_at: string;
          id: string;
          log_type: Database["public"]["Enums"]["log_note_type"];
          reference_id: string | null;
          tags: Database["public"]["Enums"]["log_note_tag"][];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          coach_id?: string | null;
          content: string;
          created_at?: string;
          id?: string;
          log_type: Database["public"]["Enums"]["log_note_type"];
          reference_id?: string | null;
          tags?: Database["public"]["Enums"]["log_note_tag"][];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          coach_id?: string | null;
          content?: string;
          created_at?: string;
          id?: string;
          log_type?: Database["public"]["Enums"]["log_note_type"];
          reference_id?: string | null;
          tags?: Database["public"]["Enums"]["log_note_tag"][];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      client_plans: {
        Row: {
          client_id: string;
          coach_notes: string;
          created_at: string;
          nutrition_plan: Json;
          updated_at: string;
          updated_by: string | null;
          workout_plan: Json;
        };
        Insert: {
          client_id: string;
          coach_notes?: string;
          created_at?: string;
          nutrition_plan?: Json;
          updated_at?: string;
          updated_by?: string | null;
          workout_plan?: Json;
        };
        Update: {
          client_id?: string;
          coach_notes?: string;
          created_at?: string;
          nutrition_plan?: Json;
          updated_at?: string;
          updated_by?: string | null;
          workout_plan?: Json;
        };
        Relationships: [];
      };
      client_schedule: {
        Row: {
          client_id: string;
          coach_id: string;
          created_at: string;
          id: string;
          kind: string;
          notes: string;
          starts_at: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          client_id: string;
          coach_id: string;
          created_at?: string;
          id?: string;
          kind?: string;
          notes?: string;
          starts_at: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          client_id?: string;
          coach_id?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          notes?: string;
          starts_at?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      coach_notes: {
        Row: {
          client_log_note_id: string;
          coach_id: string;
          content: string;
          created_at: string;
          id: string;
          response_type: Database["public"]["Enums"]["coach_response_type"];
        };
        Insert: {
          client_log_note_id: string;
          coach_id: string;
          content: string;
          created_at?: string;
          id?: string;
          response_type?: Database["public"]["Enums"]["coach_response_type"];
        };
        Update: {
          client_log_note_id?: string;
          coach_id?: string;
          content?: string;
          created_at?: string;
          id?: string;
          response_type?: Database["public"]["Enums"]["coach_response_type"];
        };
        Relationships: [
          {
            foreignKeyName: "coach_notes_client_log_note_id_fkey";
            columns: ["client_log_note_id"];
            isOneToOne: false;
            referencedRelation: "client_log_notes";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          client_id: string;
          coach_id: string;
          created_at: string;
          id: string;
          updated_at: string;
        };
        Insert: {
          client_id: string;
          coach_id: string;
          created_at?: string;
          id?: string;
          updated_at?: string;
        };
        Update: {
          client_id?: string;
          coach_id?: string;
          created_at?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      member_plans: {
        Row: {
          created_at: string;
          monthly_amount: number;
          source: string;
          updated_at: string;
          user_id: string;
          valid_until: string | null;
        };
        Insert: {
          created_at?: string;
          monthly_amount: number;
          source: string;
          updated_at?: string;
          user_id: string;
          valid_until?: string | null;
        };
        Update: {
          created_at?: string;
          monthly_amount?: number;
          source?: string;
          updated_at?: string;
          user_id?: string;
          valid_until?: string | null;
        };
        Relationships: [];
      };
      messages: {
        Row: {
          conversation_id: string;
          created_at: string;
          id: string;
          read_status: boolean;
          sender_id: string;
          text: string;
        };
        Insert: {
          conversation_id: string;
          created_at?: string;
          id?: string;
          read_status?: boolean;
          sender_id: string;
          text: string;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          id?: string;
          read_status?: boolean;
          sender_id?: string;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      motivational_quotes: {
        Row: {
          author: string;
          category: string;
          created_at: string;
          display_date: string | null;
          id: string;
          is_active: boolean;
          quote_text: string;
          updated_at: string;
        };
        Insert: {
          author?: string;
          category: string;
          created_at?: string;
          display_date?: string | null;
          id?: string;
          is_active?: boolean;
          quote_text: string;
          updated_at?: string;
        };
        Update: {
          author?: string;
          category?: string;
          created_at?: string;
          display_date?: string | null;
          id?: string;
          is_active?: boolean;
          quote_text?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string | null;
          email: string | null;
          id: string;
          phone: string | null;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          email?: string | null;
          id: string;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          email?: string | null;
          id?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_tokens: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          last_seen_at: string;
          platform: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          last_seen_at?: string;
          platform?: string;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          last_seen_at?: string;
          platform?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      signed_waivers: {
        Row: {
          email: string;
          full_name: string;
          id: string;
          signature: string;
          signed_at: string;
          user_id: string | null;
          version: string;
        };
        Insert: {
          email?: string;
          full_name: string;
          id?: string;
          signature: string;
          signed_at?: string;
          user_id?: string | null;
          version: string;
        };
        Update: {
          email?: string;
          full_name?: string;
          id?: string;
          signature?: string;
          signed_at?: string;
          user_id?: string | null;
          version?: string;
        };
        Relationships: [];
      };
      session_bookings: {
        Row: {
          client_id: string;
          coach_id: string | null;
          coach_reply: string;
          created_at: string;
          ends_at: string;
          id: string;
          location: string;
          notes: string;
          starts_at: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          client_id: string;
          coach_id?: string | null;
          coach_reply?: string;
          created_at?: string;
          ends_at: string;
          id?: string;
          location: string;
          notes?: string;
          starts_at: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          client_id?: string;
          coach_id?: string | null;
          coach_reply?: string;
          created_at?: string;
          ends_at?: string;
          id?: string;
          location?: string;
          notes?: string;
          starts_at?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null;
          created_at: string | null;
          current_period_end: string | null;
          current_period_start: string | null;
          environment: string;
          id: string;
          paddle_customer_id: string;
          paddle_subscription_id: string;
          price_id: string;
          product_id: string;
          status: string;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          cancel_at_period_end?: boolean | null;
          created_at?: string | null;
          current_period_end?: string | null;
          current_period_start?: string | null;
          environment?: string;
          id?: string;
          paddle_customer_id: string;
          paddle_subscription_id: string;
          price_id: string;
          product_id: string;
          status?: string;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          cancel_at_period_end?: boolean | null;
          created_at?: string | null;
          current_period_end?: string | null;
          current_period_start?: string | null;
          environment?: string;
          id?: string;
          paddle_customer_id?: string;
          paddle_subscription_id?: string;
          price_id?: string;
          product_id?: string;
          status?: string;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      user_profiles: {
        Row: {
          activity_level: string;
          age: number;
          bmr: number;
          carbs_g: number;
          created_at: string;
          current_streak: number;
          current_weight_kg: number;
          equipment: string[];
          experience_level: string;
          fat_g: number;
          goal: string;
          height_cm: number;
          is_onboarded: boolean;
          last_active_date: string | null;
          longest_streak: number;
          protein_g: number;
          target_kcal: number;
          target_weight_kg: number;
          tdee: number;
          total_workouts: number;
          unlocked_badges: string[];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          activity_level: string;
          age: number;
          bmr: number;
          carbs_g: number;
          created_at?: string;
          current_streak?: number;
          current_weight_kg: number;
          equipment?: string[];
          experience_level: string;
          fat_g: number;
          goal: string;
          height_cm: number;
          is_onboarded?: boolean;
          last_active_date?: string | null;
          longest_streak?: number;
          protein_g: number;
          target_kcal: number;
          target_weight_kg: number;
          tdee: number;
          total_workouts?: number;
          unlocked_badges?: string[];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          activity_level?: string;
          age?: number;
          bmr?: number;
          carbs_g?: number;
          created_at?: string;
          current_streak?: number;
          current_weight_kg?: number;
          equipment?: string[];
          experience_level?: string;
          fat_g?: number;
          goal?: string;
          height_cm?: number;
          is_onboarded?: boolean;
          last_active_date?: string | null;
          longest_streak?: number;
          protein_g?: number;
          target_kcal?: number;
          target_weight_kg?: number;
          tdee?: number;
          total_workouts?: number;
          unlocked_badges?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string };
        Returns: boolean;
      };
      pick_up_client: { Args: { _client_id: string }; Returns: string | null };
      is_my_client: { Args: { _client_id: string }; Returns: boolean };
      full_sessions: { Args: Record<PropertyKey, never>; Returns: string[] };
      has_booking: { Args: Record<PropertyKey, never>; Returns: boolean };
      has_coaching: { Args: Record<PropertyKey, never>; Returns: boolean };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "client" | "coach" | "admin";
      coach_response_type: "feedback" | "adjustment_approved" | "call_flagged";
      log_note_tag:
        | "injury"
        | "joint_pain"
        | "substitution_request"
        | "fatigue"
        | "nutrition_question"
        | "general";
      log_note_type: "workout" | "nutrition" | "general";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["client", "coach", "admin"],
      coach_response_type: ["feedback", "adjustment_approved", "call_flagged"],
      log_note_tag: [
        "injury",
        "joint_pain",
        "substitution_request",
        "fatigue",
        "nutrition_question",
        "general",
      ],
      log_note_type: ["workout", "nutrition", "general"],
    },
  },
} as const;
