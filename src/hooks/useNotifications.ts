import { useState, useEffect, useCallback } from 'react'
import { getTodayDateString } from '../lib/dateUtils'

export function useNotifications(hasReadToday: boolean) {
  const [permission, setPermission] = useState<NotificationPermission>('default')
  const [supported, setSupported] = useState(false)

  useEffect(() => {
    setSupported('Notification' in window)
    if ('Notification' in window) {
      setPermission(Notification.permission)
    }
  }, [])

  const requestPermission = useCallback(async () => {
    if (!supported) return false

    const perm = await Notification.requestPermission()
    setPermission(perm)
    return perm === 'granted'
  }, [supported])

  const showLocalNotification = useCallback((title: string, body: string) => {
    if (permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: 'daily-reading-reminder',
        requireInteraction: true
      })
    }
  }, [permission])

  const checkAndNotify = useCallback(() => {
    if (!hasReadToday && permission === 'granted') {
      showLocalNotification(
        '⏰ Hora de tu lectura diaria',
        'No olvides subir tu foto de lectura del Libro de Mormón hoy para mantener la racha.'
      )
    }
  }, [hasReadToday, permission, showLocalNotification])

  return {
    supported,
    permission,
    requestPermission,
    showLocalNotification,
    checkAndNotify
  }
}