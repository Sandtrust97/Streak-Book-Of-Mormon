# Racha Libro de Mormón 📖🔥

Una Progressive Web App (PWA) para que dos amigos mantengan una racha diaria de lectura del Libro de Mormón, subiendo una foto diaria como evidencia.

## Características

- ✅ **Autenticación** con email/contraseña (Supabase Auth)
- ✅ **Racha compartida** - días consecutivos donde **ambos** leyeron
- ✅ **Rachas individuales** por usuario
- ✅ **Subida de fotos** con compresión automática (cámara/galería)
- ✅ **Referencia de capítulo** y reflexión opcional
- ✅ **Feed del amigo** - ve la lectura de hoy de tu compañero
- ✅ **Historial de 7 días** de ambos usuarios
- ✅ **Notificaciones del navegador** para recordatorios locales
- ✅ **Emails automáticos diarios** a las 8:00 PM (hora Colombia) vía GitHub Actions + Supabase Edge Functions + Resend
- ✅ **PWA instalable** - funciona offline, se instala como app nativa
- ✅ **Mobile-first** - optimizado para móvil y escritorio
- ✅ **Zona horaria Colombia** (America/Bogota) para cálculo correcto de rachas

## Stack Tecnológico

- **Frontend**: React 18 + TypeScript + Vite
- **Estilos**: Tailwind CSS
- **Backend**: Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- **Iconos**: Lucide React
- **Fechas**: date-fns + date-fns-tz (zona horaria America/Bogota)
- **PWA**: vite-plugin-pwa (Workbox)
- **CI/CD**: GitHub Actions + Vercel
- **Emails**: Resend API

---

## 🚀 Configuración Paso a Paso

### 1. Crear proyecto en Supabase

1. Ve a [supabase.com](https://supabase.com) y crea un proyecto gratis
2. Anota tu **Project URL** y **anon public key** (Settings → API)
3. Ve a **SQL Editor** y ejecuta el contenido de `supabase/schema.sql`
4. Ve a **Storage** → crea bucket `evidencias-lectura`:
   - Público: ✅ Sí
   - Políticas (SQL Editor):
   ```sql
   -- Lectura pública
   create policy "Public read access" on storage.objects for select using (bucket_id = 'evidencias-lectura');
   -- Subida autenticada (solo en su carpeta)
   create policy "Authenticated upload" on storage.objects for insert to authenticated with check (bucket_id = 'evidencias-lectura' and auth.uid()::text = (storage.foldername(name))[1]);
   -- Actualización/borrado propio
   create policy "Owner update/delete" on storage.objects for update, delete to authenticated using (bucket_id = 'evidencias-lectura' and auth.uid()::text = (storage.foldername(name))[1]);
   ```

### 2. Configurar Edge Function (Recordatorios por Email)

1. En Supabase Dashboard → **Edge Functions** → **Create Function**
2. Nombre: `daily-reminder`
3. Copia el contenido de `supabase/functions/daily-reminder/index.ts`
4. En **Settings** → **Environment Variables** agrega:
   - `RESEND_API_KEY` (ver paso 3)
   - `APP_URL` = tu URL de Vercel (ej: `https://mi-app.vercel.app`)
5. Despliega la función

### 3. Configurar Resend (Emails gratis)

1. Crea cuenta en [resend.com](https://resend.com) (3,000 emails/mes gratis)
2. Verifica tu dominio o usa `onboarding@resend.dev` para pruebas
3. Crea **API Key** → agrégala como `RESEND_API_KEY` en Supabase Edge Function

### 4. Variables de Entorno Local

```bash
cp .env.example .env
```

Edita `.env`:
```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key
```

### 5. Desarrollo Local

```bash
npm install
npm run dev
```
Abre `http://localhost:3000`

### 6. Desplegar a Vercel (Gratis)

1. Sube el código a GitHub
2. En [vercel.com](https://vercel.com) → **Add New Project** → Importa tu repo
3. Framework: Vite (auto-detectado)
4. **Environment Variables** (Settings → Environment Variables):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Deploy → obtendrás URL tipo `https://tu-app.vercel.app`

### 7. Configurar GitHub Actions (Recordatorios Automáticos)

En tu repo GitHub → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:

| Secret | Valor |
|--------|-------|
| `SUPABASE_FUNCTION_URL` | `https://tu-proyecto.supabase.co/functions/v1/daily-reminder` |
| `SUPABASE_SERVICE_ROLE_KEY` | Tu **service_role key** (Settings → API → service_role secret) |

El workflow se ejecuta automáticamente a las **8:00 PM hora Colombia** (01:00 UTC) todos los días.

### 8. Actualizar APP_URL en Supabase

Una vez tengas tu URL de Vercel, actualízala en:
- Supabase Dashboard → Edge Functions → daily-reminder → Settings → Environment Variables → `APP_URL`

---

## 📱 Instalar como PWA

1. Abre la app en Chrome/Edge (móvil o escritorio)
2. Menú (⋮) → **Instalar Racha Libro de Mormón**
3. Se instalará como app nativa con icono en pantalla de inicio

---

## 🗂 Estructura del Proyecto

```
├── public/                 # Assets estáticos (iconos, manifest)
├── src/
│   ├── components/         # Componentes React
│   │   ├── AuthScreen.tsx  # Login/Registro
│   │   └── Dashboard.tsx   # Pantalla principal
│   ├── hooks/              # Custom hooks
│   │   ├── useAuth.tsx     # Autenticación + subida
│   │   ├── useNotifications.ts # Notificaciones navegador
│   │   ├── useReadingLogs.ts   # Lecturas (últimos 7 días)
│   │   └── useStreak.ts        # Cálculo de rachas
│   ├── lib/
│   │   ├── supabase.ts     # Cliente Supabase + upload
│   │   └── dateUtils.ts    # Fechas en zona horaria Colombia
│   ├── types/              # TypeScript types
│   ├── App.tsx             # App root + provider
│   ├── main.tsx            # Entry point
│   └── index.css           # Tailwind + estilos globales
├── supabase/
│   ├── schema.sql          # Esquema BD + RLS + triggers
│   └── functions/
│       └── daily-reminder/ # Edge Function (Deno/TS)
├── .github/workflows/      # GitHub Actions
├── index.html
├── vite.config.ts          # Vite + PWA config
├── tailwind.config.js
└── package.json
```

---

## 🔒 Seguridad (RLS)

- **profiles**: Lectura autenticada, escritura solo owner
- **reading_logs**: Lectura autenticada, INSERT/UPDATE solo owner (`auth.uid() = user_id`)
- **Storage**: Subida solo en carpeta propia (`user_id/`), lectura pública

---

## 🌎 Zona Horaria

Todas las fechas se manejan en **America/Bogota** (UTC-5, sin horario de verano):
- `getTodayDateString()` → `YYYY-MM-DD` en Colombia
- Rachas no se reinician por diferencia UTC
- Cron job: `0 1 * * *` UTC = 20:00 COT

---

## 📝 Scripts Disponibles

```bash
npm run dev       # Servidor desarrollo (puerto 3000)
npm run build     # Build producción (dist/)
npm run preview   # Preview build local
npm run lint      # ESLint (si configurado)
```

---

## 🐛 Troubleshooting

**Build falla en Vercel:**
- Verifica que `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` estén en Environment Variables de Vercel
- Ejecuta `npm run build` localmente primero

**Emails no llegan:**
- Revisa logs en Supabase → Edge Functions → daily-reminder → Logs
- Verifica `RESEND_API_KEY` y dominio verificado en Resend
- Prueba con `onboarding@resend.dev` primero

**Rachas incorrectas:**
- Verifica que `schema.sql` se ejecutó completo (trigger `on_auth_user_created`)
- Zona horaria: todos los `date` en PostgreSQL se guardan como UTC, la app convierte a Colombia

**PWA no instala:**
- Sirve sobre HTTPS (Vercel lo hace)
- Verifica `manifest.webmanifest` accesible en `/manifest.webmanifest`
- Iconos SVG funcionan, pero para mejor soporte convierte a PNG 192x192 y 512x512

---

## 📄 Licencia

MIT - Libre para uso personal y educativo.

---

## 🙏 Créditos

- Iconos: [Lucide](https://lucide.dev)
- Tipografía: [Inter](https://rsms.me/inter/)
- Backend: [Supabase](https://supabase.com)
- Emails: [Resend](https://resend.com)
- Hosting: [Vercel](https://vercel.com)

**¡Que el Espíritu los acompañe en su lectura diaria!** 📖✨