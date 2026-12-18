export interface Profile {
  id: string
  username: string
  email: string
  current_streak: number
  last_read_date: string | null
  created_at: string
}

export interface ReadingLog {
  id: string
  user_id: string
  photo_url: string
  chapter_reference: string
  reflection: string | null
  log_date: string
  created_at: string
  profiles?: Profile
}

export interface StreakData {
  sharedStreak: number
  userStreak: number
  friendStreak: number
  userLastRead: string | null
  friendLastRead: string | null
}

export interface UploadData {
  file: File
  chapterReference: string
  reflection: string
}

export interface AuthState {
  user: Profile | null
  friend: Profile | null
  loading: boolean
  error: string | null
}