import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import type { Profile, ReadingLog } from '../types'
import type { Database } from '../types/database'
import { getTodayDateString, calculateStreak } from '../lib/dateUtils'

interface AuthState {
  user: Profile | null
  friend: Profile | null
  loading: boolean
  error: string | null
}

interface AuthContextType extends AuthState {
  signUp: (email: string, password: string, username: string) => Promise<{ error: Error | null; needsEmailConfirmation?: boolean }>
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  uploadReading: (data: { file: File; chapterReference: string; reflection: string }) => Promise<{ error: Error | null }>
  fetchFriendData: () => Promise<void>
  hasReadToday: boolean
  friendHasReadToday: boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

type ProfileRow = Database['public']['Tables']['profiles']['Row']
type ReadingLogInsert = Database['public']['Tables']['reading_logs']['Insert']
type ProfileUpdate = Database['public']['Tables']['profiles']['Update']

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    friend: null,
    loading: true,
    error: null
  })
  const [hasReadToday, setHasReadToday] = useState(false)
  const [friendHasReadToday, setFriendHasReadToday] = useState(false)

  const fetchProfile = async (userId: string): Promise<Profile> => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (error) throw error
    return data as Profile
  }

  const fetchFriend = async (currentUserId: string): Promise<Profile | null> => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .neq('id', currentUserId)
      .limit(1)
      .maybeSingle()

    if (error) throw error
    return data as Profile | null
  }

  const checkTodayReading = async (userId: string): Promise<boolean> => {
    const today = getTodayDateString()
    const { data, error } = await supabase
      .from('reading_logs')
      .select('id')
      .eq('user_id', userId)
      .eq('log_date', today)
      .maybeSingle()

    if (error) throw error
    return !!data
  }

  const refreshProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    try {
      const [profile, friend] = await Promise.all([
        fetchProfile(user.id),
        fetchFriend(user.id)
      ])

      const [userRead, friendRead] = await Promise.all([
        checkTodayReading(user.id),
        friend ? checkTodayReading(friend.id) : Promise.resolve(false)
      ])

      setState(prev => ({
        ...prev,
        user: profile,
        friend,
        loading: false
      }))
      setHasReadToday(userRead)
      setFriendHasReadToday(friendRead)
    } catch (error) {
      setState(prev => ({ ...prev, loading: false, error: (error as Error).message }))
    }
  }

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        await refreshProfile()
      } else if (event === 'SIGNED_OUT') {
        setState({ user: null, friend: null, loading: false, error: null })
        setHasReadToday(false)
        setFriendHasReadToday(false)
      }
    })

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        await refreshProfile()
      } else {
        setState(prev => ({ ...prev, loading: false }))
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const signUp = async (email: string, password: string, username: string) => {
    setState(prev => ({ ...prev, loading: true, error: null }))
    const { error, data } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
        emailRedirectTo: `${window.location.origin}/auth/callback`
      }
    })
    setState(prev => ({ ...prev, loading: false }))
    
    // If signUp succeeds but user needs to confirm email (data.user exists but no session)
    const needsEmailConfirmation = !error && data?.user && !data?.session
    
    return { error: error ? new Error(error.message) : null, needsEmailConfirmation: needsEmailConfirmation || undefined }
  }

  const signIn = async (email: string, password: string) => {
    setState(prev => ({ ...prev, loading: true, error: null }))
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setState(prev => ({ ...prev, loading: false }))
    return { error: error ? new Error(error.message) : null }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  const uploadReading = async ({ file, chapterReference, reflection }: { file: File; chapterReference: string; reflection: string }) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: new Error('Usuario no autenticado') }

    setState(prev => ({ ...prev, loading: true }))

    try {
      const { uploadReadingPhoto, compressImage } = await import('../lib/supabase')
      const compressedFile = await compressImage(file)
      const photoUrl = await uploadReadingPhoto(compressedFile, user.id)

      const today = getTodayDateString()

      const logInsert: ReadingLogInsert = {
        user_id: user.id,
        photo_url: photoUrl,
        chapter_reference: chapterReference,
        reflection: reflection || null,
        log_date: today
      }

      const { error: logError } = await supabase
        .from('reading_logs')
        .insert(logInsert as any)

      if (logError) throw logError

      const { data: profile, error: profileFetchError } = await supabase
        .from('profiles')
        .select('current_streak, last_read_date')
        .eq('id', user.id)
        .single()

      if (profileFetchError) throw profileFetchError

      const { streak: newStreak, lastReadDate } = calculateStreak(
        (profile as any)?.last_read_date || null,
        true
      )

      const { error: profileError } = await (supabase
        .from('profiles') as any)
        .update({
          current_streak: newStreak,
          last_read_date: lastReadDate
        })
        .eq('id', user.id)

      if (profileError) throw profileError

      await refreshProfile()
      return { error: null }
    } catch (error) {
      setState(prev => ({ ...prev, loading: false }))
      return { error: error as Error }
    }
  }

  const fetchFriendData = async () => {
    await refreshProfile()
  }

  return (
    <AuthContext.Provider value={{
      ...state,
      signUp,
      signIn,
      signOut,
      refreshProfile,
      uploadReading,
      fetchFriendData,
      hasReadToday,
      friendHasReadToday
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider')
  }
  return context
}