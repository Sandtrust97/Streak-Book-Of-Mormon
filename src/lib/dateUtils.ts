import { formatInTimeZone } from 'date-fns-tz'
import { startOfDay, subDays, isSameDay, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

// Re-export for convenience
export { formatInTimeZone, subDays }

const COLOMBIA_TZ = 'America/Bogota'

export function getTodayInColombia(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: COLOMBIA_TZ }))
}

export function getTodayDateString(): string {
  const today = getTodayInColombia()
  return formatInTimeZone(today, COLOMBIA_TZ, 'yyyy-MM-dd')
}

export function getYesterdayDateString(): string {
  const today = getTodayInColombia()
  const yesterday = subDays(today, 1)
  return formatInTimeZone(yesterday, COLOMBIA_TZ, 'yyyy-MM-dd')
}

export function formatDateForDisplay(dateString: string): string {
  const date = parseISO(dateString)
  return formatInTimeZone(date, COLOMBIA_TZ, 'dd MMM yyyy', { locale: es })
}

export function formatDateShort(dateString: string): string {
  const date = parseISO(dateString)
  return formatInTimeZone(date, COLOMBIA_TZ, 'dd/MM', { locale: es })
}

export function isToday(dateString: string): boolean {
  const today = getTodayDateString()
  return dateString === today
}

export function isYesterday(dateString: string): boolean {
  const yesterday = getYesterdayDateString()
  return dateString === yesterday
}

export function calculateStreak(
  lastReadDate: string | null,
  hasReadToday: boolean
): { streak: number; lastReadDate: string } {
  const today = getTodayDateString()
  const yesterday = getYesterdayDateString()

  if (hasReadToday) {
    if (lastReadDate === yesterday) {
      return { streak: 1, lastReadDate: today }
    }
    return { streak: 1, lastReadDate: today }
  }

  if (!lastReadDate) {
    return { streak: 0, lastReadDate: '' }
  }

  if (lastReadDate === today || lastReadDate === yesterday) {
    return { streak: 1, lastReadDate }
  }

  return { streak: 0, lastReadDate: '' }
}

export function calculateSharedStreak(
  userLogs: Array<{ log_date: string }>,
  friendLogs: Array<{ log_date: string }>
): number {
  const userDates = new Set(userLogs.map(l => l.log_date))
  const friendDates = new Set(friendLogs.map(l => l.log_date))

  let streak = 0
  let currentDate = getTodayInColombia()

  for (let i = 0; i < 365; i++) {
    const dateStr = formatInTimeZone(currentDate, COLOMBIA_TZ, 'yyyy-MM-dd')
    const bothRead = userDates.has(dateStr) && friendDates.has(dateStr)

    if (bothRead) {
      streak++
      currentDate = subDays(currentDate, 1)
    } else {
      break
    }
  }

  return streak
}