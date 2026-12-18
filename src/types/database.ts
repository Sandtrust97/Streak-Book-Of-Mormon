export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          username: string
          email: string
          current_streak: number
          last_read_date: string | null
          created_at: string
        }
        Insert: {
          id: string
          username: string
          email: string
          current_streak?: number
          last_read_date?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          username?: string
          email?: string
          current_streak?: number
          last_read_date?: string | null
          created_at?: string
        }
      }
      reading_logs: {
        Row: {
          id: string
          user_id: string
          photo_url: string
          chapter_reference: string
          reflection: string | null
          log_date: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          photo_url: string
          chapter_reference: string
          reflection?: string | null
          log_date?: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          photo_url?: string
          chapter_reference?: string
          reflection?: string | null
          log_date?: string
          created_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}