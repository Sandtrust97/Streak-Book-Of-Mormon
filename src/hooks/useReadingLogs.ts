import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import type { ReadingLog } from '../types'
import { getTodayDateString, formatInTimeZone, subDays } from '../lib/dateUtils'

interface LogRow {
  id: string
  user_id: string
  photo_url: string
  chapter_reference: string
  reflection: string | null
  log_date: string
  created_at: string
}

export function useReadingLogs(userId: string | null, friendId: string | null) {
  const [logs, setLogs] = useState<ReadingLog[]>([])
  const [friendLogs, setFriendLogs] = useState<ReadingLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchLogs = useCallback(async () => {
    if (!userId) return

    setLoading(true)
    setError(null)

    try {
      const today = getTodayDateString()
      const sevenDaysAgo = formatInTimeZone(subDays(new Date(today), 6), 'America/Bogota', 'yyyy-MM-dd')

      const [userLogsRes, friendLogsRes] = await Promise.all([
        supabase
          .from('reading_logs')
          .select('*')
          .eq('user_id', userId)
          .gte('log_date', sevenDaysAgo)
          .lte('log_date', today)
          .order('log_date', { ascending: false }),
        friendId
          ? supabase
              .from('reading_logs')
              .select('*')
              .eq('user_id', friendId)
              .gte('log_date', sevenDaysAgo)
              .lte('log_date', today)
              .order('log_date', { ascending: false })
          : Promise.resolve({ data: [], error: null })
      ])

      if (userLogsRes.error) throw userLogsRes.error
      if (friendLogsRes.error) throw friendLogsRes.error

      setLogs(userLogsRes.data as ReadingLog[] || [])
      setFriendLogs(friendLogsRes.data as ReadingLog[] || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar los registros')
    } finally {
      setLoading(false)
    }
  }, [userId, friendId])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  const getTodayLog = useCallback((userLogs: ReadingLog[]) => {
    const today = getTodayDateString()
    return userLogs.find(log => log.log_date === today) || null
  }, [])

  return {
    logs,
    friendLogs,
    loading,
    error,
    refetch: fetchLogs,
    getTodayLog
  }
}