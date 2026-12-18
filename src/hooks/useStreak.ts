import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import type { Profile, ReadingLog } from '../types'
import { calculateSharedStreak, getTodayDateString, formatInTimeZone, subDays } from '../lib/dateUtils'

export interface StreakInfo {
  sharedStreak: number
  userStreak: number
  friendStreak: number
  userLastRead: string | null
  friendLastRead: string | null
}

interface LogDateRow {
  log_date: string
}

export function useStreak(user: Profile | null, friend: Profile | null, userLogs: ReadingLog[], friendLogs: ReadingLog[]) {
  const [streak, setStreak] = useState<StreakInfo>({
    sharedStreak: 0,
    userStreak: 0,
    friendStreak: 0,
    userLastRead: null,
    friendLastRead: null
  })
  const [loading, setLoading] = useState(true)

  const calculate = useCallback(async () => {
    if (!user) {
      setStreak({
        sharedStreak: 0,
        userStreak: 0,
        friendStreak: 0,
        userLastRead: null,
        friendLastRead: null
      })
      setLoading(false)
      return
    }

    try {
      const today = getTodayDateString()
      const sevenDaysAgo = formatInTimeZone(subDays(new Date(today), 6), 'America/Bogota', 'yyyy-MM-dd')

      const [userLogsRes, friendLogsRes] = await Promise.all([
        supabase
          .from('reading_logs')
          .select('log_date')
          .eq('user_id', user.id)
          .gte('log_date', sevenDaysAgo)
          .lte('log_date', today),
        friend
          ? supabase
              .from('reading_logs')
              .select('log_date')
              .eq('user_id', friend.id)
              .gte('log_date', sevenDaysAgo)
              .lte('log_date', today)
          : Promise.resolve({ data: [], error: null })
      ])

      const allUserLogs = userLogsRes.data as LogDateRow[] || []
      const allFriendLogs = friendLogsRes.data as LogDateRow[] || []

      const sharedStreak = calculateSharedStreak(allUserLogs, allFriendLogs)

      const userLastRead = allUserLogs.length > 0
        ? allUserLogs.reduce((latest, log) => log.log_date > latest.log_date ? log : latest).log_date
        : null

      const friendLastRead = allFriendLogs.length > 0
        ? allFriendLogs.reduce((latest, log) => log.log_date > latest.log_date ? log : latest).log_date
        : null

      setStreak({
        sharedStreak,
        userStreak: user.current_streak,
        friendStreak: friend?.current_streak || 0,
        userLastRead,
        friendLastRead
      })
    } catch (error) {
      console.error('Error calculating streak:', error)
    } finally {
      setLoading(false)
    }
  }, [user, friend, userLogs, friendLogs])

  useEffect(() => {
    calculate()
  }, [calculate])

  return { streak, loading, recalculate: calculate }
}