# EXTERNAL_SETUP_GUIDE.md

Guía paso a paso para configurar toda la infraestructura externa y poner en producción la PWA **"Racha Libro de Mormón"** (Streak Book of Mormon) de forma **100% gratuita**.

> **Estado actual del repo**: El frontend (React + Vite + TypeScript), la lógica de rachas, autenticación, subida de fotos, notificaciones y PWA **ya están completos y compilando sin errores** (`npm run build` ✅). Lo que falta es **solo configuración externa** (Git, Supabase, Vercel, Resend, GitHub Actions).

---

## 1. Contexto y archivos del repo involucrados

| Archivo / Carpeta | Qué contiene | Acción requerida |
|-------------------|--------------|------------------|
| `supabase/schema.sql` | Esquema completo: tabla `profiles` (con trigger `on_auth_user_created`), tabla `reading_logs` con `UNIQUE(user_id, log_date)`, índices, RLS policies, y sentencia comentada para crear bucket `evidencias-lectura` | Ejecutar en **Supabase SQL Editor** |
| `supabase/functions/daily-reminder/index.ts` | Edge Function (Deno/TS) que corre cada día, filtra usuarios en zona `America/Bogota`, y envía email vía **Resend** | Desplegar como **Supabase Edge Function** |
| `.github/workflows/daily-reminder.yml` | **NO EXISTE EN EL REPO** — debe crearse. El `README.md` (línea 107) dice que el cron es `0 1 * * *` UTC (= 20:00 COT) | Crear este archivo en el repo |
| `.env.example` | **NO EXISTE** — plantilla para variables de entorno locales y de Vercel | Crear en la raíz del repo |
| `.gitignore` | **NO EXISTE** — debe excluir `.env`, `.env.local`, `node_modules`, `dist`, `.vercel` | Crear en la raíz del repo |
| `README.md` | Instrucciones de despliegue (líneas 33–113) | Usar como referencia cruzada |
| `vite.config.ts` | PWA config: `manifest.webmanifest` apunta a `icon-192.png` / `icon-512.png` pero en `public/` solo hay `.svg` | Convertir SVG → PNG o actualizar manifest |
| `public/manifest.webmanifest` | Referencia iconos `.png` inexistentes | Ver punto anterior |
| `src/lib/supabase.ts` | Lee `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` de `import.meta.env` | Definir en Vercel y `.env` local |

---

## 2. Git & GitHub — Inicializar, commitear y pushear con higiene de secretos

### 2.1 Crear `.gitignore` (raíz del repo)

```bash
cat > .gitignore << 'EOF'
# Dependencias
node_modules/

# Build output
dist/
build/

# Variables de entorno (NUNCA commitear)
.env
.env.local
.env.*.local

# Vercel
.vercel

# Logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# IDE
.vscode/
.idea/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db
EOF
```

### 2.2 Crear `.env.example` (raíz del repo)

```bash
cat > .env.example << 'EOF'
# Copia este archivo a .env y rellena los valores
VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-public-key-aqui
EOF
```

### 2.3 Inicializar Git, primer commit y push a GitHub

```bash
# 1. Inicializar repo (si no existe)
git init

# 2. Agregar todo (respetando .gitignore)
git add .

# 3. Primer commit
git commit -m "chore: initial commit - Racha Libro de Mormón PWA"

# 4. Crear repo en GitHub (web) y conectar
#    Reemplaza TU_USUARIO y TU_REPO
git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
git branch -M main
git push -u origin main
```

> ⚠️ **Verificación**: Confirma que `.env` **no** está en el historial (`git ls-files | grep -E "^\.env"` no debe devolver nada).

---

## 3. Supabase — Proyecto, Base de Datos, Storage, Edge Function

### 3.1 Crear proyecto Supabase (gratis)

1. Ve a https://supabase.com → **New Project**
2. Organización: tu cuenta personal
3. Nombre: `racha-libro-de-mormon` (o el que prefieras)
4. Contraseña de BD: **guárdala** (no se muestra de nuevo)
5. Región: la más cercana a Colombia (ej. `us-east-1` o `sa-east-1`)
6. Plan: **Free** (500 MB DB, 1 GB Storage, 2 GB ancho de banda)
7. Espera a que termine el aprovisionamiento (~2 min)

### 3.2 Obtener claves de API

En **Settings → API** copia:
- **Project URL** → `VITE_SUPABASE_URL` (ej. `https://abcdefghijklmnop.supabase.co`)
- **anon public** → `VITE_SUPABASE_ANON_KEY` (clave larga que empieza con `eyJ...`)
- **service_role secret** → **GUARDA ESTA** → la necesitarás como `SUPABASE_SERVICE_ROLE_KEY` en GitHub Actions (¡nunca en frontend!)

### 3.3 Ejecutar `supabase/schema.sql`

1. En Supabase Dashboard → **SQL Editor** → **New Query**
2. Copia **todo** el contenido de `supabase/schema.sql` (líneas 1–106)
3. Click **Run** (Ctrl+Enter)
4. Verifica que no hay errores. Deberían crearse:
   - Tablas: `profiles`, `reading_logs`
   - Trigger: `on_auth_user_created` en `auth.users`
   - Índices y políticas RLS (8 policies)

### 3.4 Crear bucket Storage `evidencias-lectura`

1. **Storage** → **New Bucket**
2. Nombre: `evidencias-lectura` (exacto, coincide con `STORAGE_BUCKET` en `src/lib/supabase.ts:19`)
3. **Public bucket**: ✅ **Sí** (marcar la casilla)
4. Click **Create bucket**

### 3.5 Configurar políticas de Storage (RLS)

En **Storage → Policies** → selecciona bucket `evidencias-lectura` → **New Policy** → **Custom policy** (ejecuta estas 3 sentencias en SQL Editor si prefieres):

```sql
-- 1. Lectura pública de cualquier archivo del bucket
create policy "Public read access"
on storage.objects for select
using (bucket_id = 'evidencias-lectura');

-- 2. Subida autenticada: solo en su propia carpeta (user_id/)
create policy "Authenticated upload"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'evidencias-lectura'
  and auth.uid()::text = (storage.foldername(name))[1]
);

-- 3. Actualización/borrado propio: solo en su carpeta
create policy "Owner update/delete"
on storage.objects for update, delete
to authenticated
using (
  bucket_id = 'evidencias-lectura'
  and auth.uid()::text = (storage.foldername(name))[1]
);
```

> Estas políticas coinciden exactamente con los comentarios en `supabase/schema.sql:100-106`.

### 3.6 Desplegar Edge Function `daily-reminder`

1. **Edge Functions** → **Create Function**
2. Nombre: `daily-reminder` (debe coincidir con la URL que se usará en GitHub Actions)
3. Copia **todo** el contenido de `supabase/functions/daily-reminder/index.ts` (líneas 1–141)
4. Click **Deploy**

### 3.7 Configurar variables de entorno de la Edge Function

En **Edge Functions → daily-reminder → Settings → Environment Variables** agrega:

| Nombre | Valor | Origen |
|--------|-------|--------|
| `RESEND_API_KEY` | `re_XXXXXXXXXXXX` | Paso 5 (Resend) |
| `APP_URL` | `https://TU_APP.vercel.app` | Paso 4 (URL final de Vercel) |
| `SUPABASE_URL` | `https://TU_PROYECTO.supabase.co` | Auto-disponible (Deno.env) |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...` (service_role) | Auto-disponible (Deno.env) |

> **Nota**: `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` se inyectan automáticamente en Edge Functions; solo necesitas agregar `RESEND_API_KEY` y `APP_URL` manualmente.

### 3.8 Verificar la Edge Function

1. En **Edge Functions → daily-reminder → Logs** → **Invoke Function** (POST vacío)
2. Debe responder JSON con `sent: 0` (si no hay usuarios) o `sent: N`
3. Revisa logs por errores de `RESEND_API_KEY` o `APP_URL`

---

## 4. Vercel — Despliegue del Frontend (Gratis)

### 4.1 Importar repo de GitHub

1. Ve a https://vercel.com → **Add New Project** → **Import Git Repository**
2. Selecciona tu repo `TU_USUARIO/TU_REPO`
3. Framework Preset: **Vite** (se autodetecta)
4. Root Directory: `./` (raíz)
5. Build Command: `npm run build` (default)
6. Output Directory: `dist` (default)

### 4.2 Variables de entorno en Vercel

En **Settings → Environment Variables** (antes de hacer deploy) agrega:

| Name | Value | Environment |
|------|-------|-------------|
| `VITE_SUPABASE_URL` | `https://TU_PROYECTO.supabase.co` | Production, Preview, Development |
| `VITE_SUPABASE_ANON_KEY` | `eyJ...` (anon public key) | Production, Preview, Development |

> Estas son **exactamente** las que lee `src/lib/supabase.ts:4-5`.

### 4.3 Deploy

1. Click **Deploy**
2. Espera ~1-2 min. Obtendrás URL: `https://TU_APP.vercel.app`
3. **Copia esta URL** → la necesitas para:
   - `APP_URL` en Supabase Edge Function (paso 3.7)
   - Verificar PWA instala correctamente (HTTPS obligatorio)

### 4.4 Verificar build local antes de pushear (opcional pero recomendado)

```bash
npm run build
npm run preview  # prueba en http://localhost:4173
```

---

## 5. Resend — Emails Transaccionales (Gratis: 3,000/mes)

### 5.1 Crear cuenta

1. Ve a https://resend.com → **Sign Up** (gratis)
2. Verifica tu email

### 5.2 Crear API Key

1. **API Keys** → **Create API Key**
2. Nombre: `racha-ldm-daily-reminder`
3. Permisos: **Sending access**
4. **Copia la key** (empieza con `re_`) → **esta es tu `RESEND_API_KEY`**
5. Guárdala **ya no se muestra de nuevo**

### 5.3 Configurar dominio / remitente

El código en `supabase/functions/daily-reminder/index.ts:105` usa:

```typescript
from: 'Racha Libro de Mormón <noreply@tu-dominio.com>',
```

**Opción A — Dominio verificado (producción)**:
1. **Domains** → **Add Domain** → sigue instrucciones DNS (SPF, DKIM, DMARC)
2. Una vez verificado, usa `noreply@TU_DOMINIO_VERIFICADO.COM`

**Opción B — Testing rápido (sandbox)**:
- Usa `onboarding@resend.dev` como remitente (solo llega a tu email de cuenta Resend)
- Cambia la línea 105 en la Edge Function a:
  ```typescript
  from: 'Racha Libro de Mormón <onboarding@resend.dev>',
  ```

> ⚠️ **Decisión requerida**: ¿Usarás dominio propio verificado o `onboarding@resend.dev` para pruebas? Esto afecta el valor `from` en la Edge Function.

### 5.4 Poner `RESEND_API_KEY` en Supabase Edge Function

Ya documentado en **Paso 3.7**.

---

## 6. GitHub Actions — Cron Job Diario (Gratis)

### 6.1 Crear el workflow file (NO EXISTE EN EL REPO)

Crea `.github/workflows/daily-reminder.yml` en el repo:

```bash
mkdir -p .github/workflows
cat > .github/workflows/daily-reminder.yml << 'EOF'
name: Daily Reading Reminder

on:
  schedule:
    # 0 1 * * * UTC = 20:00 hora Colombia (America/Bogota, UTC-5)
    - cron: '0 1 * * *'
  workflow_dispatch:  # permite ejecución manual desde Actions tab

jobs:
  trigger-reminder:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Call Supabase Edge Function
        run: |
          curl -X POST "${{ secrets.SUPABASE_FUNCTION_URL }}" \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}" \
            -H "Content-Type: application/json" \
            -d '{}'
        env:
          # Secrets se inyectan automáticamente, no necesitas declararlos aquí
          pass
EOF
git add .github/workflows/daily-reminder.yml
git commit -m "ci: add daily-reminder GitHub Actions workflow"
git push
```

> **Cron confirmado**: `0 1 * * *` UTC = 20:00 COT (ver `README.md:107` y `README.md:170`).

### 6.2 Configurar GitHub Actions Secrets

En tu repo GitHub → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret Name | Valor exacto |
|-------------|--------------|
| `SUPABASE_FUNCTION_URL` | `https://TU_PROYECTO.supabase.co/functions/v1/daily-reminder` |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...` (la **service_role secret** de Supabase, **NO** la anon key) |

> Estos nombres **deben coincidir exactamente** con `${{ secrets.SUPABASE_FUNCTION_URL }}` y `${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}` en el workflow.

### 6.3 Probar el workflow manualmente

1. Ve a **Actions → Daily Reading Reminder → Run workflow → Run workflow**
2. Revisa logs: debe mostrar `Recordatorios enviados: 0/0` (si no hay usuarios) o `sent: N`
3. Revisa logs en **Supabase → Edge Functions → daily-reminder → Logs** para ver detalle

---

## 7. Verificación Final — Checklist de Operatividad 100%

Marca cada ítem cuando lo confirmes:

### Infraestructura base
- [ ] Repo Git inicializado, `.gitignore` y `.env.example` commiteados
- [ ] Repo pusheado a GitHub (main branch)
- [ ] Proyecto Supabase creado (Free tier)
- [ ] `supabase/schema.sql` ejecutado sin errores en SQL Editor
- [ ] Bucket `evidencias-lectura` creado (Público: ✅)
- [ ] 3 políticas RLS de Storage aplicadas
- [ ] Edge Function `daily-reminder` desplegada
- [ ] `RESEND_API_KEY` y `APP_URL` en Edge Function Settings
- [ ] Proyecto Vercel importado desde GitHub
- [ ] `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel Environment Variables
- [ ] Deploy Vercel exitoso → URL `https://TU_APP.vercel.app` accesible
- [ ] `APP_URL` en Edge Function actualizado a la URL real de Vercel
- [ ] Cuenta Resend creada → `RESEND_API_KEY` generada
- [ ] Remitente configurado (dominio verificado O `onboarding@resend.dev`)
- [ ] GitHub Actions secrets: `SUPABASE_FUNCTION_URL` + `SUPABASE_SERVICE_ROLE_KEY`
- [ ] Workflow `.github/workflows/daily-reminder.yml` pusheado
- [ ] Workflow ejecutado manualmente (Run workflow) → logs OK

### Funcionalidad de la app (abre `https://TU_APP.vercel.app` en móvil/escritorio)
- [ ] Registro de usuario nuevo → crea perfil en `profiles` (verifica en Supabase Table Editor)
- [ ] Login con usuario existente
- [ ] Dashboard muestra: racha compartida (0), racha personal (0), racha amigo (0)
- [ ] Subida de foto (cámara/galería) → comprime → sube a Storage → inserta en `reading_logs`
- [ ] Racha personal incrementa a 1
- [ ] Segundo usuario (amigo) se registra → aparece en dashboard
- [ ] Ambos suben lectura mismo día → racha compartida = 1
- [ ] Feed del amigo muestra su foto + capítulo + reflexión
- [ ] Historial 7 días muestra lecturas de ambos
- [ ] Botón notificaciones (campana) → pide permiso → muestra "Notificaciones activadas"
- [ ] PWA instalable: menú navegador → "Instalar Racha Libro de Mormón" → icono en home screen
- [ ] Offline: abre app sin red → carga (service worker precache)

### Prueba de recordatorio diario (end-to-end)
- [ ] Ejecuta workflow manualmente en GitHub Actions
- [ ] Revisa Supabase Edge Function Logs → `sent: 1` (o N)
- [ ] Revisa email en bandeja de entrada (o spam) → asunto contiene "Recordatorio: Tu lectura diaria"
- [ ] Click en enlace del email → abre `https://TU_APP.vercel.app` → login automático si sesión viva

---

## 8. Valores ambiguos / decisiones que requieren confirmación antes de ejecutar

| Valor / Decisión | Dónde aparece en el repo | Opciones | Recomendación |
|------------------|--------------------------|----------|---------------|
| **Remitente email** (`from` en Edge Function) | `supabase/functions/daily-reminder/index.ts:105` | `noreply@tu-dominio.com` (hardcoded fallback) vs dominio verificado en Resend vs `onboarding@resend.dev` | **Decide ahora**: si no tienes dominio, usa `onboarding@resend.dev` y actualiza la Edge Function |
| **Iconos PWA** (`.png` vs `.svg`) | `vite.config.ts:23-33`, `public/manifest.webmanifest:13,20` | Convertir `public/icon-192.svg` y `icon-512.svg` a PNG 192×192 / 512×512, o cambiar manifest a `.svg` | **Convertir a PNG** (mejor soporte iOS/Android). Herramienta: https://svg2png.com o `sharp` CLI |
| **Zona horaria fija** | `src/lib/dateUtils.ts:8` (`America/Bogota`), `supabase/functions/daily-reminder/index.ts:34` | Hardcoded a Colombia. Si usuarios en otros países, requeriría setting por usuario | **Confirmar**: ¿solo usuarios Colombia? Si sí, dejar hardcoded |
| **Cron schedule** | `.github/workflows/daily-reminder.yml` (a crear), `README.md:107` | `0 1 * * *` UTC = 20:00 COT | **Confirmado en README** — no cambiar salvo que cambie requisito |
| **Service Role Key en GitHub Actions** | Requerido por workflow | Debe ser la **service_role** (no anon) | **Verificar**: copiar de Supabase Settings → API → service_role secret |
| **Límite gratuito Resend** | 3,000 emails/mes | Si > 3,000 usuarios activos, se requiere plan pagado | **Monitorear**: 3,000 emails ≈ 3,000 usuarios/día (1 email c/u) |

---

## 9. Referencia rápida de comandos y URLs

| Acción | Comando / URL |
|--------|---------------|
| Build local | `npm run build` |
| Preview local | `npm run preview` |
| Lint | `npm run lint` |
| Supabase Dashboard | `https://supabase.com/dashboard/project/TU_PROYECTO` |
| Vercel Dashboard | `https://vercel.com/dashboard` |
| Resend Dashboard | `https://resend.com/dashboard` |
| GitHub Actions | `https://github.com/TU_USUARIO/TU_REPO/actions` |
| Edge Function URL | `https://TU_PROYECTO.supabase.co/functions/v1/daily-reminder` |
| App URL (producción) | `https://TU_APP.vercel.app` |

---

## 10. Soporte y Troubleshooting Común

| Síntoma | Causa probable | Solución |
|---------|----------------|----------|
| Build falla en Vercel | Falta `VITE_SUPABASE_URL` o `VITE_SUPABASE_ANON_KEY` en Vercel Env Vars | Agregar en Settings → Environment Variables → Redeploy |
| Emails no llegan | `RESEND_API_KEY` inválida / dominio no verificado / spam | Revisar logs Edge Function; probar con `onboarding@resend.dev` |
| Rachas incorrectas | Trigger `on_auth_user_created` no corrió / zona horaria | Verificar `profiles` se crea al registrarse; confirmar `America/Bogota` |
| PWA no instala | No HTTPS / manifest no accesible / icons faltantes | Vercel da HTTPS; verificar `/manifest.webmanifest` responde 200; convertir icons a PNG |
| Subida foto falla | Bucket no existe / políticas RLS / tamaño > 10MB | Verificar bucket `evidencias-lectura` público + 3 políticas; comprimir < 10MB |
| Workflow no ejecuta | Secrets mal nombrados / cron incorrecto | Verificar `SUPABASE_FUNCTION_URL` y `SUPABASE_SERVICE_ROLE_KEY` exactos |

---

**¡Listo!** Con esta guía y el checklist marcando todo ✅, la app estará **100% operativa, gratuita y automatizada**.

> **Para el AI Assistant que ejecute esto**: Sigue el orden estricto 2 → 3 → 4 → 5 → 6 → 7. No saltes pasos. Cada paso depende del anterior. Cuando termines, reporta qué items del checklist quedan sin marcar y por qué.