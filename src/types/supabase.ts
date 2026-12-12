import type { LotCategory } from "@/lib/lot-categories";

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
      artworks: {
        Row: {
          artist_dates: string | null
          artist_name: string
          auction_id: string | null
          auction_round: number
          category: LotCategory | "objects" | "memorabilia"
          bids_count: number
          closed_at: string | null
          condition_report: string
          created_at: string
          curated_by: string | null
          curator_name: string
          curator_note: string
          current_bid_eur: number | null
          dimensions: string
          ends_at: string | null
          opened_at: string | null
          estimate_high_eur: number
          estimate_low_eur: number
          id: string
          image_urls: string[]
          last_sale_price_eur: number | null
          lot_number: number
          medium: string
          open_to_offers: boolean
          origin_country: string
          owner_id: string | null
          provenance: string
          rejection_reason: string | null
          reserve_price_eur: number | null
          school_movement: string | null
          seller_id: string | null
          seller_label: string
          seller_location: string
          slug: string
          starting_price_eur: number
          status: string
          title: string
          visual_palette: string
          winner_id: string | null
          winning_bid_eur: number | null
          year_created: string
        }
        ComputedFields: never
        Insert: {
          artist_dates?: string | null
          artist_name: string
          auction_id?: string | null
          auction_round?: number
          category?: LotCategory
          bids_count?: number
          closed_at?: string | null
          condition_report: string
          created_at?: string
          curated_by?: string | null
          curator_name?: string
          curator_note: string
          current_bid_eur?: number | null
          dimensions: string
          ends_at?: string | null
          estimate_high_eur: number
          estimate_low_eur: number
          id?: string
          image_urls?: string[]
          last_sale_price_eur?: number | null
          lot_number?: number
          medium: string
          open_to_offers?: boolean
          origin_country: string
          owner_id?: string | null
          provenance: string
          rejection_reason?: string | null
          reserve_price_eur?: number | null
          school_movement?: string | null
          seller_id?: string | null
          seller_label?: string
          seller_location?: string
          slug: string
          starting_price_eur: number
          status?: string
          title: string
          visual_palette?: string
          winner_id?: string | null
          winning_bid_eur?: number | null
          year_created: string
        }
        Update: {
          artist_dates?: string | null
          artist_name?: string
          auction_id?: string | null
          auction_round?: number
          category?: LotCategory
          bids_count?: number
          closed_at?: string | null
          condition_report?: string
          created_at?: string
          curated_by?: string | null
          curator_name?: string
          curator_note?: string
          current_bid_eur?: number | null
          dimensions?: string
          ends_at?: string | null
          estimate_high_eur?: number
          estimate_low_eur?: number
          id?: string
          image_urls?: string[]
          last_sale_price_eur?: number | null
          lot_number?: number
          medium?: string
          open_to_offers?: boolean
          origin_country?: string
          owner_id?: string | null
          provenance?: string
          rejection_reason?: string | null
          reserve_price_eur?: number | null
          school_movement?: string | null
          seller_id?: string | null
          seller_label?: string
          seller_location?: string
          slug?: string
          starting_price_eur?: number
          status?: string
          title?: string
          visual_palette?: string
          winner_id?: string | null
          winning_bid_eur?: number | null
          year_created?: string
        }
        Relationships: [
          {
            foreignKeyName: "artworks_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: false
            referencedRelation: "auctions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artworks_curated_by_fkey"
            columns: ["curated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artworks_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artworks_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artworks_winner_id_fkey"
            columns: ["winner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      auctions: {
        Row: {
          cover_palette: string
          created_at: string
          curator_id: string | null
          curator_location: string
          curator_name: string
          curator_role: string
          editorial_note: string
          ends_at: string
          id: string
          sale_number: number
          slug: string
          starts_at: string
          status: string
          subtitle: string
          theme_tag: string
          title: string
        }
        ComputedFields: never
        Insert: {
          cover_palette?: string
          created_at?: string
          curator_id?: string | null
          curator_location?: string
          curator_name: string
          curator_role?: string
          editorial_note: string
          ends_at: string
          id?: string
          sale_number: number
          slug: string
          starts_at: string
          status?: string
          subtitle: string
          theme_tag: string
          title: string
        }
        Update: {
          cover_palette?: string
          created_at?: string
          curator_id?: string | null
          curator_location?: string
          curator_name?: string
          curator_role?: string
          editorial_note?: string
          ends_at?: string
          id?: string
          sale_number?: number
          slug?: string
          starts_at?: string
          status?: string
          subtitle?: string
          theme_tag?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "auctions_curator_id_fkey"
            columns: ["curator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bids: {
        Row: {
          amount_eur: number
          artwork_id: string
          auction_round: number
          bidder_id: string | null
          bidder_label: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          amount_eur: number
          artwork_id: string
          auction_round?: number
          bidder_id?: string | null
          bidder_label?: string
          created_at?: string
          id?: string
        }
        Update: {
          amount_eur?: number
          artwork_id?: string
          auction_round?: number
          bidder_id?: string | null
          bidder_label?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bids_artwork_id_fkey"
            columns: ["artwork_id"]
            isOneToOne: false
            referencedRelation: "artworks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bids_bidder_id_fkey"
            columns: ["bidder_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buyout_offers: {
        Row: {
          amount_eur: number
          artwork_id: string
          buyer_id: string
          counter_amount_eur: number | null
          created_at: string
          id: string
          message: string | null
          owner_note: string | null
          responded_at: string | null
          seller_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_eur: number
          artwork_id: string
          buyer_id: string
          counter_amount_eur?: number | null
          created_at?: string
          id?: string
          message?: string | null
          owner_note?: string | null
          responded_at?: string | null
          seller_id: string
          status?: string
        }
        Update: {
          amount_eur?: number
          artwork_id?: string
          buyer_id?: string
          counter_amount_eur?: number | null
          created_at?: string
          id?: string
          message?: string | null
          owner_note?: string | null
          responded_at?: string | null
          seller_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "buyout_offers_artwork_id_fkey"
            columns: ["artwork_id"]
            isOneToOne: false
            referencedRelation: "artworks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buyout_offers_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buyout_offers_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogue_imports: {
        Row: { batch: string }
        ComputedFields: never
        Insert: { batch: string }
        Update: { batch?: string }
        Relationships: []
      }
      ownership_events: {
        Row: {
          artwork_id: string
          created_at: string
          event_type: string
          from_user_id: string | null
          id: string
          note: string | null
          price_eur: number | null
          to_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          artwork_id: string
          created_at?: string
          event_type: string
          from_user_id?: string | null
          id?: string
          note?: string | null
          price_eur?: number | null
          to_user_id?: string | null
        }
        Update: {
          artwork_id?: string
          created_at?: string
          event_type?: string
          from_user_id?: string | null
          id?: string
          note?: string | null
          price_eur?: number | null
          to_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ownership_events_artwork_id_fkey"
            columns: ["artwork_id"]
            isOneToOne: false
            referencedRelation: "artworks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_events_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_events_to_user_id_fkey"
            columns: ["to_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          id: string
          location: string | null
          reputation_score: number
          role: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id: string
          location?: string | null
          reputation_score?: number
          role?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: string
          location?: string | null
          reputation_score?: number
          role?: string
          username?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      catalogue_consignment_requests: {
        Row: {
          id: string | null
          slug: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      close_auction_sale: { Args: { p_auction_id: string }; Returns: Json }
      create_buyout_offer: {
        Args: { p_amount_eur: number; p_artwork_id: string; p_message?: string }
        Returns: Json
      }
      generate_unique_username: {
        Args: { p_exclude_id?: string; p_seed: string }
        Returns: string
      }
      place_bid: {
        Args: { p_amount_eur: number; p_artwork_id: string; p_expected_round?: number }
        Returns: Json
      }
      relist_owned_artwork: {
        Args: {
          p_artwork_id: string
          p_duration_days?: number
          p_reserve_price_eur?: number
          p_starting_price_eur: number
        }
        Returns: Json
      }
      respond_buyout_offer: {
        Args: {
          p_action: string
          p_counter_amount_eur?: number
          p_note?: string
          p_offer_id: string
        }
        Returns: Json
      }
      set_artwork_open_to_offers: {
        Args: { p_artwork_id: string; p_open: boolean }
        Returns: Json
      }
      set_member_role: {
        Args: { p_new_role: string; p_target_user_id: string }
        Returns: Json
      }
      settle_artwork_lot: {
        Args: { p_artwork_id: string; p_force_by_curator?: boolean }
        Returns: Json
      }
      slugify_handle: { Args: { p_input: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
