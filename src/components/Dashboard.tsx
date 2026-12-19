import { useState, useRef, useEffect } from 'react'
import { Flame, Camera, Image, Loader2, CheckCircle, Bell, BellOff, LogOut, Heart, MessageSquare, Calendar, ArrowLeft, ArrowRight } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useReadingLogs } from '../hooks/useReadingLogs'
import { useStreak } from '../hooks/useStreak'
import { useNotifications } from '../hooks/useNotifications'
import { formatDateForDisplay, formatDateShort, getTodayDateString } from '../lib/dateUtils'
import type { ReadingLog } from '../types'

export function Dashboard() {
  const { user, friend, signOut, uploadReading, hasReadToday, friendHasReadToday, loading: authLoading } = useAuth()
  const { logs, friendLogs, loading: logsLoading, getTodayLog } = useReadingLogs(user?.id || null, friend?.id || null)
  const { streak, loading: streakLoading } = useStreak(user || null, friend || null, logs, friendLogs)
  const { supported, permission, requestPermission, checkAndNotify } = useNotifications(hasReadToday)

  const [showUpload, setShowUpload] = useState(false)
  const [chapterRef, setChapterRef] = useState('')
  const [reflection, setReflection] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [uploadLoading, setUploadLoading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const todayLog = getTodayLog(logs)
  const friendTodayLog = getTodayLog(friendLogs)
  const today = getTodayDateString()

  useEffect(() => {
    checkAndNotify()
  }, [checkAndNotify])

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setUploadError('Por favor selecciona una imagen válida')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('La imagen debe ser menor a 10MB')
      return
    }
    setSelectedFile(file)
    setUploadError('')
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
  }

  const handleUpload = async () => {
    if (!selectedFile || !chapterRef.trim()) {
      setUploadError('Por favor selecciona una foto e ingresa la referencia del capítulo')
      return
    }

    setUploadLoading(true)
    setUploadError('')

    const result = await uploadReading({
      file: selectedFile,
      chapterReference: chapterRef.trim(),
      reflection: reflection.trim()
    })

    if (result.error) {
      setUploadError(result.error.message)
    } else {
      setShowUpload(false)
      setChapterRef('')
      setReflection('')
      setSelectedFile(null)
      setPreviewUrl(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
    setUploadLoading(false)
  }

  const formatTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' })
  }

  if (authLoading || streakLoading || logsLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary-500 mx-auto mb-4" />
          <p className="text-slate-600">Cargando tu racha...</p>
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-4 py-3 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Flame className="w-5 h-5 text-primary-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Racha Libro de Mormón</h1>
              <p className="text-xs text-slate-500">Racha Compartida (Dúo)</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {supported && (
              <button
                onClick={requestPermission}
                className={`p-2 rounded-xl transition-colors ${
                  permission === 'granted'
                    ? 'bg-primary-100 text-primary-600'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                title={permission === 'granted' ? 'Notificaciones activadas' : 'Activar recordatorios'}
              >
                {permission === 'granted' ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
              </button>
            )}
            <button
              onClick={signOut}
              className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
              title="Cerrar sesión"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 pb-24">
        <div className="space-y-4">
          <section className="card p-4">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-3 rounded-xl bg-primary-50">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Flame className="w-5 h-5 text-amber-500" />
                  <span className="text-sm font-medium text-primary-700">Compartida</span>
                </div>
                <div className="text-3xl font-bold text-primary-600">{streak.sharedStreak}</div>
                <div className="text-xs text-primary-500">días consecutivos</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-100">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Heart className="w-5 h-5 text-slate-600" />
                  <span className="text-sm font-medium text-slate-700">{user.username}</span>
                </div>
                <div className="text-3xl font-bold text-slate-700">{streak.userStreak}</div>
                <div className="text-xs text-slate-500">racha personal</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-100">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <MessageSquare className="w-5 h-5 text-slate-600" />
                  <span className="text-sm font-medium text-slate-700">{friend?.username || 'Amigo'}</span>
                </div>
                <div className="text-3xl font-bold text-slate-700">{streak.friendStreak}</div>
                <div className="text-xs text-slate-500">racha personal</div>
              </div>
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Camera className="w-5 h-5 text-primary-500" />
                Prueba de lectura de hoy
              </h2>
            </div>

            {todayLog ? (
              <div className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-900">¡Ya subiste tu lectura de hoy!</p>
                    <p className="text-sm text-slate-500">{formatTime(todayLog.created_at)} • {todayLog.chapter_reference}</p>
                  </div>
                </div>
                <img
                  src={todayLog.photo_url}
                  alt="Lectura de hoy"
                  className="w-full h-64 object-cover rounded-xl"
                />
                {todayLog.reflection && (
                  <p className="mt-3 text-sm text-slate-600 italic">"{todayLog.reflection}"</p>
                )}
              </div>
            ) : (
              <div className="p-4">
                {showUpload ? (
                  <div className="space-y-4">
                    <div className="relative">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                        className="hidden"
                        id="photo-upload"
                        disabled={uploadLoading}
                      />
                      <label
                        htmlFor="photo-upload"
                        className="block w-full h-48 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-primary-300 hover:bg-primary-50 transition-colors"
                      >
                        <Image className="w-10 h-10 text-slate-400 mb-2" />
                        <span className="text-slate-600 font-medium">Toca para tomar foto o elegir de galería</span>
                        <span className="text-xs text-slate-400 mt-1">Máx. 10MB • JPG, PNG</span>
                      </label>
                      {previewUrl && (
                        <div className="absolute top-2 right-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFile(null)
                              setPreviewUrl(null)
                              if (fileInputRef.current) fileInputRef.current.value = ''
                            }}
                            className="w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition-colors"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </div>

                    {previewUrl && (
                      <img
                        src={previewUrl}
                        alt="Vista previa"
                        className="w-full h-48 object-cover rounded-xl"
                      />
                    )}

                    <div>
                      <label htmlFor="chapter" className="block text-sm font-medium text-slate-700 mb-1">
                        Capítulo leído <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="chapter"
                        type="text"
                        value={chapterRef}
                        onChange={(e) => setChapterRef(e.target.value)}
                        placeholder="Ej: 1 Nefi 3:7"
                        className="input-field"
                        disabled={uploadLoading}
                        maxLength={100}
                      />
                    </div>

                    <div>
                      <label htmlFor="reflection" className="block text-sm font-medium text-slate-700 mb-1">
                        Reflexión (opcional)
                      </label>
                      <textarea
                        id="reflection"
                        value={reflection}
                        onChange={(e) => setReflection(e.target.value)}
                        placeholder="¿Qué te enseñó este pasaje hoy?"
                        className="input-field min-h-[80px] resize-y"
                        disabled={uploadLoading}
                        maxLength={500}
                        rows={3}
                      />
                    </div>

                    {uploadError && (
                      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
                        {uploadError}
                      </div>
                    )}

                    <div className="flex gap-3">
                      <button
                        onClick={() => {
                          setShowUpload(false)
                          setChapterRef('')
                          setReflection('')
                          setSelectedFile(null)
                          setPreviewUrl(null)
                          setUploadError('')
                          if (fileInputRef.current) fileInputRef.current.value = ''
                        }}
                        className="btn-secondary flex-1"
                        disabled={uploadLoading}
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={handleUpload}
                        className="btn-primary flex-1 flex items-center justify-center gap-2"
                        disabled={uploadLoading || !selectedFile || !chapterRef.trim()}
                      >
                        {uploadLoading ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Subiendo...
                          </>
                        ) : (
                          'Subir prueba de lectura'
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowUpload(true)}
                    className="btn-primary w-full flex items-center justify-center gap-2 py-4"
                  >
                    <Camera className="w-5 h-5" />
                    <span>Subir foto de mi lectura de hoy</span>
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="card overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Heart className="w-5 h-5 text-slate-500" />
                Lectura de hoy de {friend?.username || 'tu amigo'}
              </h2>
            </div>

            {friendTodayLog ? (
              <div className="p-4">
                <img
                  src={friendTodayLog.photo_url}
                  alt={`Lectura de ${friend?.username}`}
                  className="w-full h-64 object-cover rounded-xl mb-3"
                />
                <div className="flex items-center justify-between text-sm text-slate-500 mb-2">
                  <span>{friendTodayLog.chapter_reference}</span>
                  <span>{formatTime(friendTodayLog.created_at)}</span>
                </div>
                {friendTodayLog.reflection && (
                  <p className="text-sm text-slate-600 italic bg-slate-50 p-3 rounded-xl">"{friendTodayLog.reflection}"</p>
                )}
              </div>
            ) : (
              <div className="p-8 text-center">
                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
                  <Calendar className="w-8 h-8 text-slate-400" />
                </div>
                <p className="text-slate-600 font-medium">Esperando la lectura de hoy de {friend?.username || 'tu amigo'}...</p>
                <p className="text-sm text-slate-400 mt-1">Cuando suba su foto, aparecerá aquí</p>
              </div>
            )}
          </section>

          <section className="card">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-primary-500" />
                Historial reciente (7 días)
              </h2>
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1"
              >
                {showHistory ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                {showHistory ? 'Ocultar' : 'Ver todo'}
              </button>
            </div>

            {showHistory && (
              <div className="p-4">
                <div className="space-y-3">
                  {[
                    ...logs.map(log => ({ ...log, isUser: true })),
                    ...friendLogs.map(log => ({ ...log, isUser: false }))
                  ]
                    .sort((a, b) => b.log_date.localeCompare(a.log_date))
                    .slice(0, 14)
                    .map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors"
                      >
                        <img
                          src={log.photo_url}
                          alt={`Lectura de ${log.isUser ? user.username : friend?.username}`}
                          className="w-12 h-12 object-cover rounded-lg"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-medium text-slate-900 truncate">
                              {log.isUser ? user.username : friend?.username || 'Amigo'}
                            </span>
                            <span className="text-slate-400">•</span>
                            <span className="text-slate-500 whitespace-nowrap">
                              {formatDateShort(log.log_date)}
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 truncate">{log.chapter_reference}</p>
                        </div>
                        <div className="text-right">
                          <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                            log.isUser ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {log.isUser ? 'Tú' : friend?.username || 'Amigo'}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
                {(logs.length === 0 && friendLogs.length === 0) && (
                  <div className="text-center py-8 text-slate-400">
                    <Calendar className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No hay lecturas recientes</p>
                    <p className="text-sm mt-1">¡Comienza tu racha hoy!</p>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}