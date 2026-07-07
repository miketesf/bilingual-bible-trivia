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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      game_rooms: {
        Row: {
          category_id: string
          created_at: string
          current_question_index: number
          host_id: string
          id: string
          question_ids: string[]
          question_started_at: string | null
          room_code: string
          status: Database["public"]["Enums"]["room_status"]
        }
        Insert: {
          category_id: string
          created_at?: string
          current_question_index?: number
          host_id: string
          id?: string
          question_ids?: string[]
          question_started_at?: string | null
          room_code: string
          status?: Database["public"]["Enums"]["room_status"]
        }
        Update: {
          category_id?: string
          created_at?: string
          current_question_index?: number
          host_id?: string
          id?: string
          question_ids?: string[]
          question_started_at?: string | null
          room_code?: string
          status?: Database["public"]["Enums"]["room_status"]
        }
        Relationships: [
          {
            foreignKeyName: "game_rooms_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "quiz_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_rooms_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          avatar: string
          avatar_url: string | null
          badges: string[]
          created_at: string
          current_streak: number
          email: string | null
          id: string
          last_played_date: string | null
          longest_streak: number
          nickname: string
          nickname_customized: boolean
          total_score: number
        }
        Insert: {
          avatar?: string
          avatar_url?: string | null
          badges?: string[]
          created_at?: string
          current_streak?: number
          email?: string | null
          id: string
          last_played_date?: string | null
          longest_streak?: number
          nickname: string
          nickname_customized?: boolean
          total_score?: number
        }
        Update: {
          avatar?: string
          avatar_url?: string | null
          badges?: string[]
          created_at?: string
          current_streak?: number
          email?: string | null
          id?: string
          last_played_date?: string | null
          longest_streak?: number
          nickname?: string
          nickname_customized?: boolean
          total_score?: number
        }
        Relationships: []
      }
      questions: {
        Row: {
          bible_reference: string | null
          category_id: string
          correct_option: number
          created_at: string
          created_by: string | null
          difficulty: number
          explanation_am: string | null
          explanation_en: string | null
          id: string
          options_am: string[]
          options_en: string[] | null
          question_text_am: string
          question_text_en: string | null
          source: Database["public"]["Enums"]["question_source"]
          status: Database["public"]["Enums"]["question_status"]
          updated_at: string
        }
        Insert: {
          bible_reference?: string | null
          category_id: string
          correct_option: number
          created_at?: string
          created_by?: string | null
          difficulty?: number
          explanation_am?: string | null
          explanation_en?: string | null
          id?: string
          options_am: string[]
          options_en?: string[] | null
          question_text_am: string
          question_text_en?: string | null
          source?: Database["public"]["Enums"]["question_source"]
          status?: Database["public"]["Enums"]["question_status"]
          updated_at?: string
        }
        Update: {
          bible_reference?: string | null
          category_id?: string
          correct_option?: number
          created_at?: string
          created_by?: string | null
          difficulty?: number
          explanation_am?: string | null
          explanation_en?: string | null
          id?: string
          options_am?: string[]
          options_en?: string[] | null
          question_text_am?: string
          question_text_en?: string | null
          source?: Database["public"]["Enums"]["question_source"]
          status?: Database["public"]["Enums"]["question_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "questions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "quiz_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_categories: {
        Row: {
          age_group: string
          created_at: string
          icon: string
          id: string
          name_am: string
          name_en: string | null
          sort_order: number
        }
        Insert: {
          age_group: string
          created_at?: string
          icon?: string
          id?: string
          name_am: string
          name_en?: string | null
          sort_order?: number
        }
        Update: {
          age_group?: string
          created_at?: string
          icon?: string
          id?: string
          name_am?: string
          name_en?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      room_answers: {
        Row: {
          answer_time_ms: number
          created_at: string
          id: string
          is_correct: boolean
          player_id: string
          points_earned: number
          question_id: string
          room_id: string
          selected_option: number
        }
        Insert: {
          answer_time_ms: number
          created_at?: string
          id?: string
          is_correct: boolean
          player_id: string
          points_earned?: number
          question_id: string
          room_id: string
          selected_option: number
        }
        Update: {
          answer_time_ms?: number
          created_at?: string
          id?: string
          is_correct?: boolean
          player_id?: string
          points_earned?: number
          question_id?: string
          room_id?: string
          selected_option?: number
        }
        Relationships: [
          {
            foreignKeyName: "room_answers_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_answers_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_players: {
        Row: {
          id: string
          joined_at: string
          player_id: string
          room_id: string
          score: number
        }
        Insert: {
          id?: string
          joined_at?: string
          player_id: string
          room_id: string
          score?: number
        }
        Update: {
          id?: string
          joined_at?: string
          player_id?: string
          room_id?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "room_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_players_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "game_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      admin_clear_all_scores: { Args: never; Returns: undefined }
      admin_remove_player: { Args: { _player_id: string }; Returns: undefined }
      admin_reset_player_score: {
        Args: { _player_id: string }
        Returns: undefined
      }
      admin_set_player_score: {
        Args: { _player_id: string; _score: number }
        Returns: undefined
      }
      claim_admin_if_first: { Args: never; Returns: boolean }
      generate_room_code: { Args: never; Returns: string }
      get_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          avatar: string
          badges: string[]
          current_streak: number
          id: string
          longest_streak: number
          nickname: string
          total_score: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      record_daily_play: {
        Args: { _score: number }
        Returns: {
          current_streak: number
          longest_streak: number
        }[]
      }
    }
    Enums: {
      age_group: "5-7" | "8-10" | "11-13"
      app_role: "admin"
      question_source: "ai_generated" | "manual"
      question_status: "pending_review" | "approved" | "rejected"
      room_status: "waiting" | "active" | "finished"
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
      age_group: ["5-7", "8-10", "11-13"],
      app_role: ["admin"],
      question_source: ["ai_generated", "manual"],
      question_status: ["pending_review", "approved", "rejected"],
      room_status: ["waiting", "active", "finished"],
    },
  },
} as const
