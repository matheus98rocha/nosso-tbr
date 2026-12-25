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
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      authors: {
        Row: {
          created_at: string | null
          id: string
          name: string
          name_unaccent: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          name_unaccent?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          name_unaccent?: string | null
        }
        Relationships: []
      }
      book_authors: {
        Row: {
          author_id: string
          book_id: string
        }
        Insert: {
          author_id: string
          book_id: string
        }
        Update: {
          author_id?: string
          book_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_authors_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_authors_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "authors_with_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_authors_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      book_review_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          parent_id: string | null
          review_id: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          parent_id?: string | null
          review_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          review_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_review_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "book_review_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_review_comments_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "book_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_review_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      book_review_reactions: {
        Row: {
          created_at: string
          reaction: string
          review_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          reaction: string
          review_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          reaction?: string
          review_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_review_reactions_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "book_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_review_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      book_reviews: {
        Row: {
          book_id: string
          content: string
          created_at: string
          id: string
          reading_status: string
          stars: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          book_id: string
          content: string
          created_at?: string
          id?: string
          reading_status?: string
          stars?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          book_id?: string
          content?: string
          created_at?: string
          id?: string
          reading_status?: string
          stars?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_reviews_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      books: {
        Row: {
          author_id: string | null
          chosen_by: string
          end_date: string | null
          gender: string | null
          id: string
          image_url: string | null
          inserted_at: string | null
          is_reread: boolean
          pages: number
          planned_start_date: string | null
          readers: string[]
          search_vector: unknown
          start_date: string | null
          status: Database["public"]["Enums"]["book_status"]
          title: string
          title_unaccent: string | null
          user_id: string | null
        }
        Insert: {
          author_id?: string | null
          chosen_by: string
          end_date?: string | null
          gender?: string | null
          id?: string
          image_url?: string | null
          inserted_at?: string | null
          is_reread?: boolean
          pages: number
          planned_start_date?: string | null
          readers: string[]
          search_vector?: unknown
          start_date?: string | null
          status?: Database["public"]["Enums"]["book_status"]
          title: string
          title_unaccent?: string | null
          user_id?: string | null
        }
        Update: {
          author_id?: string | null
          chosen_by?: string
          end_date?: string | null
          gender?: string | null
          id?: string
          image_url?: string | null
          inserted_at?: string | null
          is_reread?: boolean
          pages?: number
          planned_start_date?: string | null
          readers?: string[]
          search_vector?: unknown
          start_date?: string | null
          status?: Database["public"]["Enums"]["book_status"]
          title?: string
          title_unaccent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "books_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "books_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "authors_with_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "books_chosen_by_fkey"
            columns: ["chosen_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      collective_reading_comments: {
        Row: {
          book_id: string
          content: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          book_id: string
          content: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          book_id?: string
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collective_reading_comments_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collective_reading_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      collective_reading_comment_reactions: {
        Row: {
          book_id: string
          comment_id: string
          created_at: string
          id: string
          reaction: string
          user_id: string
        }
        Insert: {
          book_id: string
          comment_id: string
          created_at?: string
          id?: string
          reaction: string
          user_id: string
        }
        Update: {
          book_id?: string
          comment_id?: string
          created_at?: string
          id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collective_reading_comment_reactions_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collective_reading_comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "collective_reading_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collective_reading_comment_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_shelf_books: {
        Row: {
          book_id: string | null
          created_at: string | null
          id: string
          shelf_id: string | null
          sort_order: number
        }
        Insert: {
          book_id?: string | null
          created_at?: string | null
          id?: string
          shelf_id?: string | null
          sort_order: number
        }
        Update: {
          book_id?: string | null
          created_at?: string | null
          id?: string
          shelf_id?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "custom_shelf_books_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_shelf_books_shelf_id_fkey"
            columns: ["shelf_id"]
            isOneToOne: false
            referencedRelation: "custom_shelves"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_shelves: {
        Row: {
          created_at: string | null
          id: string
          name: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          actor_id: string
          book_count: number
          created_at: string
          id: string
          notification_type: string
          read_at: string | null
          recipient_id: string
          updated_at: string
        }
        Insert: {
          actor_id: string
          book_count: number
          created_at?: string
          id?: string
          notification_type?: string
          read_at?: string | null
          recipient_id: string
          updated_at?: string
        }
        Update: {
          actor_id?: string
          book_count?: number
          created_at?: string
          id?: string
          notification_type?: string
          read_at?: string | null
          recipient_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_fk"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_fk"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          book_id: string
          content: string
          created_at: string
          id: string
          page: number | null
          updated_at: string | null
        }
        Insert: {
          book_id: string
          content: string
          created_at?: string
          id?: string
          page?: number | null
          updated_at?: string | null
        }
        Update: {
          book_id?: string
          content?: string
          created_at?: string
          id?: string
          page?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_settings: {
        Row: {
          id: string
          mode: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: string
          mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "registration_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule: {
        Row: {
          book_id: string
          chapters: string
          completed: boolean | null
          created_at: string | null
          date: string
          id: string
          owner: string | null
        }
        Insert: {
          book_id: string
          chapters: string
          completed?: boolean | null
          created_at?: string | null
          date: string
          id?: string
          owner?: string | null
        }
        Update: {
          book_id?: string
          chapters?: string
          completed?: boolean | null
          created_at?: string | null
          date?: string
          id?: string
          owner?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      user_followers: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_followers_follower_fk"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_followers_following_fk"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_book_favorites: {
        Row: {
          book_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          book_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          book_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_book_favorites_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_book_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_review_feed_reads: {
        Row: {
          seen_at: string
          seen_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          seen_at?: string
          seen_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          seen_at?: string
          seen_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_review_feed_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notification_preferences: {
        Row: {
          book_notifications_enabled: boolean
          created_at: string
          follower_id: string
          following_id: string
          updated_at: string
        }
        Insert: {
          book_notifications_enabled?: boolean
          created_at?: string
          follower_id: string
          following_id: string
          updated_at?: string
        }
        Update: {
          book_notifications_enabled?: boolean
          created_at?: string
          follower_id?: string
          following_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notification_preferences_follower_fk"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notification_preferences_following_fk"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_seed: string | null
          display_name: string
          email: string | null
          id: string
          welcome_tutorial_seen_at: string | null
        }
        Insert: {
          avatar_seed?: string | null
          display_name: string
          email?: string | null
          id: string
          welcome_tutorial_seen_at?: string | null
        }
        Update: {
          avatar_seed?: string | null
          display_name?: string
          email?: string | null
          id?: string
          welcome_tutorial_seen_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      authors_with_counts: {
        Row: {
          created_at: string | null
          id: string | null
          name: string | null
          total_books: number | null
        }
        Relationships: []
      }
      distinct_reading_years: {
        Row: {
          year: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      author_has_book_references: {
        Args: { p_author_id: string }
        Returns: boolean
      },
      delete_unused_author: {
        Args: { p_author_id: string }
        Returns: boolean
      },
      count_followers_of: {
        Args: { p_user_id: string }
        Returns: number
      },
      count_following_of: {
        Args: { p_user_id: string }
        Returns: number
      },
      delete_reader_cascade: {
        Args: { p_user_id: string }
        Returns: undefined
      },
      reader_book_survivor_ids: {
        Args: {
          p_chosen_by: string
          p_departing_id: string
          p_readers: string[]
          p_registrar_id: string
        }
        Returns: string[]
      },
      append_book_reader: {
        Args: { p_book_id: string; p_reader_id: string }
        Returns: boolean
      },
      get_community_reader_activity: {
        Args: Record<PropertyKey, never>
        Returns: {
          currently_reading_title: string | null
          finished_count: number
          reader_id: string
          registered_count: number
        }[]
      }
      get_community_reader_genres: {
        Args: Record<PropertyKey, never>
        Returns: {
          finished_count: number
          gender: string
          reader_id: string
          registered_count: number
        }[]
      }
      get_unread_review_cursors: {
        Args: {
          p_before_created_at?: string | null
          p_before_id?: string | null
          p_limit?: number
        }
        Returns: {
          created_at: string
          id: string
        }[]
      }
      has_unread_reviews: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      mark_review_feed_seen: {
        Args: { p_seen_at: string; p_seen_id: string }
        Returns: undefined
      }
      get_review_feed: {
        Args: {
          p_before_created_at?: string
          p_before_id?: string
          p_limit?: number
          p_scope: string
        }
        Returns: {
          author_avatar_seed: string | null
          author_display_name: string | null
          book_authors: string | null
          book_id: string
          book_is_solo: boolean
          book_image_url: string | null
          book_title: string
          comment_count: number
          content: string
          created_at: string
          dislike_count: number
          id: string
          like_count: number
          reading_status: string
          stars: number | null
          updated_at: string
          user_id: string
          user_reaction: string | null
        }[]
      }
      get_popular_readers_for_home: {
        Args: { p_limit?: number }
        Returns: {
          avatar_seed: string | null
          display_name: string | null
          follower_count: number
          reader_id: string
          score: number
          shared_author_count: number
          shared_gender_count: number
        }[]
      }
      get_reader_collaboration_stats: {
        Args: { reader_input: string }
        Returns: {
          books_read: number
          reader_name: string
        }[]
      }
      get_reading_leaderboard: {
        Args: { year_input?: number }
        Returns: {
          books_read: number
          display_name: string
          reader_id: string
          total_pages: number
        }[]
      }
      get_reading_stats_by_reader: {
        Args: { reader_input: string }
        Returns: {
          avg_pages_per_book: number
          longest_book_pages: number
          longest_book_title: string
          most_productive_month: string
          most_read_author: string
          most_read_genre: string
          total_books: number
          total_pages: number
          year: number
        }[]
      }
      get_my_author_reading_ranking: {
        Args: { year_input?: number }
        Returns: {
          author_name: string
          books_read: number
          total_pages: number
        }[]
      }
      get_my_genre_reading_ranking: {
        Args: { year_input?: number }
        Returns: {
          books_read: number
          gender: string
          total_pages: number
        }[]
      }
      import_reader_books: {
        Args: { p_rows: Json }
        Returns: Json
      }
      is_book_visible_to_user: {
        Args: {
          p_chosen_by: string
          p_readers: string[]
          p_viewer_id: string
        }
        Returns: boolean
      }
      is_book_visible_to_current_user: {
        Args: { p_chosen_by: string; p_readers: string[] }
        Returns: boolean
      }
      link_current_reader_to_book: {
        Args: { p_book_id: string }
        Returns: boolean
      }
      mark_notification_read: {
        Args: { p_notification_id: string }
        Returns: undefined
      }
      immutable_unaccent: { Args: { "": string }; Returns: string }
      reorder_custom_shelf_books: {
        Args: { p_book_ids: string[]; p_shelf_id: string }
        Returns: undefined
      }
      search_books: {
        Args: { query: string }
        Returns: {
          author_id: string | null
          chosen_by: string
          end_date: string | null
          gender: string | null
          id: string
          image_url: string | null
          inserted_at: string | null
          is_reread: boolean
          pages: number
          planned_start_date: string | null
          readers: string[]
          search_vector: unknown
          start_date: string | null
          status: Database["public"]["Enums"]["book_status"]
          title: string
          title_unaccent: string | null
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "books"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      unaccent: { Args: { "": string }; Returns: string }
      unaccent_immutable: { Args: { "": string }; Returns: string }
    }
    Enums: {
      book_status:
        | "not_started"
        | "planned"
        | "reading"
        | "paused"
        | "abandoned"
        | "finished"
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
      book_status: [
        "not_started",
        "planned",
        "reading",
        "paused",
        "abandoned",
        "finished",
      ],
    },
  },
} as const
