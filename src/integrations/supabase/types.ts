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
      book_checks: {
        Row: {
          buyback_price: number
          created_at: string
          id: string
          isbn: string
          platform: string | null
          purchase_price: number
          title: string | null
          user_id: string
        }
        Insert: {
          buyback_price?: number
          created_at?: string
          id?: string
          isbn: string
          platform?: string | null
          purchase_price?: number
          title?: string | null
          user_id: string
        }
        Update: {
          buyback_price?: number
          created_at?: string
          id?: string
          isbn?: string
          platform?: string | null
          purchase_price?: number
          title?: string | null
          user_id?: string
        }
        Relationships: []
      }
      consent_events: {
        Row: {
          brevo_synced: boolean
          consent: boolean
          created_at: string
          id: string
          source: string
          user_id: string
        }
        Insert: {
          brevo_synced?: boolean
          consent: boolean
          created_at?: string
          id?: string
          source?: string
          user_id: string
        }
        Update: {
          brevo_synced?: boolean
          consent?: boolean
          created_at?: string
          id?: string
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      discord_states: {
        Row: {
          created_at: string
          state: string
          user_id: string
        }
        Insert: {
          created_at?: string
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          seller_id: number
          user_id: string
        }
        Insert: {
          created_at?: string
          seller_id: number
          user_id: string
        }
        Update: {
          created_at?: string
          seller_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "vinted_sellers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          brevo_synced_at: string | null
          created_at: string
          discord_id: string | null
          discord_username: string | null
          email: string | null
          id: string
          marketing_consent: boolean
          plan: string
        }
        Insert: {
          brevo_synced_at?: string | null
          created_at?: string
          discord_id?: string | null
          discord_username?: string | null
          email?: string | null
          id: string
          marketing_consent?: boolean
          plan?: string
        }
        Update: {
          brevo_synced_at?: string | null
          created_at?: string
          discord_id?: string | null
          discord_username?: string | null
          email?: string | null
          id?: string
          marketing_consent?: boolean
          plan?: string
        }
        Relationships: []
      }
      resales: {
        Row: {
          category: string
          created_at: string
          estimated_price: number | null
          id: string
          platform: string | null
          purchase_fees: number
          purchase_price: number
          sale_fees: number
          sale_price: number | null
          shipping_fees: number
          sold_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          category?: string
          created_at?: string
          estimated_price?: number | null
          id?: string
          platform?: string | null
          purchase_fees?: number
          purchase_price?: number
          sale_fees?: number
          sale_price?: number | null
          shipping_fees?: number
          sold_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          estimated_price?: number | null
          id?: string
          platform?: string | null
          purchase_fees?: number
          purchase_price?: number
          sale_fees?: number
          sale_price?: number | null
          shipping_fees?: number
          sold_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      tracker_items: {
        Row: {
          added_at: string
          item_id: number
          tracker_id: string
        }
        Insert: {
          added_at?: string
          item_id: number
          tracker_id: string
        }
        Update: {
          added_at?: string
          item_id?: number
          tracker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tracker_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "vinted_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tracker_items_tracker_id_fkey"
            columns: ["tracker_id"]
            isOneToOne: false
            referencedRelation: "trackers"
            referencedColumns: ["id"]
          },
        ]
      }
      trackers: {
        Row: {
          active: boolean
          created_at: string
          id: string
          kind: string
          last_run_at: string | null
          name: string
          query: string | null
          seller_ids: number[]
          tags: string | null
          user_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          last_run_at?: string | null
          name: string
          query?: string | null
          seller_ids?: number[]
          tags?: string | null
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          last_run_at?: string | null
          name?: string
          query?: string | null
          seller_ids?: number[]
          tags?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      vinted_items: {
        Row: {
          brand: string | null
          category: string | null
          condition: string | null
          currency: string
          favourite_count: number
          first_seen_at: string
          id: number
          last_seen_at: string
          photo_url: string | null
          price: number
          seller_id: number
          size: string | null
          sold_at: string | null
          status: string
          title: string
          url: string | null
        }
        Insert: {
          brand?: string | null
          category?: string | null
          condition?: string | null
          currency?: string
          favourite_count?: number
          first_seen_at?: string
          id: number
          last_seen_at?: string
          photo_url?: string | null
          price?: number
          seller_id: number
          size?: string | null
          sold_at?: string | null
          status?: string
          title: string
          url?: string | null
        }
        Update: {
          brand?: string | null
          category?: string | null
          condition?: string | null
          currency?: string
          favourite_count?: number
          first_seen_at?: string
          id?: number
          last_seen_at?: string
          photo_url?: string | null
          price?: number
          seller_id?: number
          size?: string | null
          sold_at?: string | null
          status?: string
          title?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vinted_items_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "vinted_sellers"
            referencedColumns: ["id"]
          },
        ]
      }
      vinted_sellers: {
        Row: {
          active_count: number
          avatar_url: string | null
          country: string | null
          created_at: string
          feedback_count: number
          id: number
          last_synced_at: string
          rating: number | null
          username: string
        }
        Insert: {
          active_count?: number
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          feedback_count?: number
          id: number
          last_synced_at?: string
          rating?: number | null
          username: string
        }
        Update: {
          active_count?: number
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          feedback_count?: number
          id?: number
          last_synced_at?: string
          rating?: number | null
          username?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
