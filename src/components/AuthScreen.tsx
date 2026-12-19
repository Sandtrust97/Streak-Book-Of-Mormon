import { useState } from 'react'
import { BookOpen, Flame, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export function AuthScreen() {
  const { signUp, signIn, loading: authLoading } = useAuth()
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      let result
      if (isSignUp) {
        if (!username.trim()) {
          setError('Por favor ingresa un nombre de usuario')
          setLoading(false)
          return
        }
        result = await signUp(email, password, username.trim())
        
        if (result.needsEmailConfirmation) {
          setError('Cuenta creada. Revisa tu correo para confirmar tu email.')
          // Reset form fields but keep email for easy sign-in
          setUsername('')
          setPassword('')
          setLoading(false)
          return
        }
      } else {
        result = await signIn(email, password)
      }

      if (result.error) {
        setError(result.error.message)
      } else if (isSignUp) {
        // Sign up successful and no email confirmation needed (instant sign-in)
        setUsername('')
        setPassword('')
        setEmail('')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error inesperado')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary-100 mb-4">
            <BookOpen className="w-10 h-10 text-primary-600" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Racha Libro de Mormón</h1>
          <p className="text-slate-600 mt-2">
            {isSignUp ? 'Crea tu cuenta para comenzar tu racha' : 'Inicia sesión para continuar tu racha'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          {isSignUp && (
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-1">
                Nombre de usuario
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Tu nombre de usuario"
                className="input-field"
                autoComplete="username"
                disabled={loading || authLoading}
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              className="input-field"
              autoComplete="email"
              disabled={loading || authLoading}
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
              Contraseña
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field pr-12"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                disabled={loading || authLoading}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                disabled={loading || authLoading}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || authLoading}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {loading || authLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>{isSignUp ? 'Creando cuenta...' : 'Iniciando sesión...'}</span>
              </>
            ) : (
              isSignUp ? 'Crear cuenta' : 'Iniciar sesión'
            )}
          </button>

          <p className="text-center text-slate-600 text-sm">
            {isSignUp ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?'} {' '}
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp)
                setError('')
              }}
              className="text-primary-600 hover:text-primary-700 font-medium"
              disabled={loading || authLoading}
            >
              {isSignUp ? 'Inicia sesión' : 'Regístrate'}
            </button>
          </p>
        </form>

        <div className="mt-6 text-center text-xs text-slate-500">
          <p>Comparte tu lectura diaria con un amigo</p>
          <p>Mantengan la racha juntos 📖🔥</p>
        </div>
      </div>
    </div>
  )
}