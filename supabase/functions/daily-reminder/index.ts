import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface Profile {
  id: string
  email: string
  username: string
  last_read_date: string | null
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const resendApiKey = Deno.env.get('RESEND_API_KEY')!

    if (!resendApiKey) {
      throw new Error('RESEND_API_KEY no configurada')
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Obtener fecha de hoy en zona horaria de Colombia (America/Bogota)
    const now = new Date()
    const colombiaTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Bogota' }))
    const todayStr = colombiaTime.toISOString().split('T')[0]

    console.log(`Verificando recordatorios para ${todayStr} (Colombia time)`)

    // Obtener todos los perfiles que no han leído hoy
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, email, username, last_read_date')
      .or(`last_read_date.is.null,last_read_date.neq.${todayStr}`)

    if (profilesError) {
      throw profilesError
    }

    console.log(`Encontrados ${profiles?.length || 0} usuarios sin lectura hoy`)

    if (!profiles || profiles.length === 0) {
      return new Response(
        JSON.stringify({ message: 'Todos los usuarios han leído hoy', sent: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Enviar email a cada usuario
    let sent = 0
    const errors: string[] = []

    for (const profile of profiles as Profile[]) {
      try {
        const emailHtml = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background: linear-gradient(135deg, #fef7ee 0%, #fdedd6 100%); border-radius: 16px; padding: 32px; text-align: center;">
                <div style="width: 64px; height: 64px; background: linear-gradient(180deg, #ed8914 0%, #f1a03d 100%); border-radius: 16px; margin: 0 auto 16px; display: flex; align-items: center; justify-content: center;">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                  </svg>
                </div>
                <h1 style="color: #773313; margin: 0 0 8px; font-size: 24px;">¡Hora de tu lectura diaria!</h1>
                <p style="color: #943f13; margin: 0 0 24px; font-size: 16px;">Hola <strong>${profile.username}</strong>, no olvides tu racha del Libro de Mormón</p>
                
                <div style="background: white; border-radius: 12px; padding: 20px; margin: 0 0 24px; text-align: left;">
                  <p style="margin: 0 0 12px; color: #444;">Tu racha actual: <strong style="color: #ed8914;">${profile.last_read_date ? 'Activa' : 'Por comenzar'}</strong></p>
                  <p style="margin: 0; color: #666; font-size: 14px;">Sube una foto de tu lectura de hoy para mantener la racha con tu amigo.</p>
                </div>

                <a href="${Deno.env.get('APP_URL') || 'https://tu-app.vercel.app'}" 
                   style="display: inline-block; background: linear-gradient(135deg, #ed8914 0%, #e06d0e 100%); color: white; padding: 14px 32px; border-radius: 12px; text-decoration: none; font-weight: 600; font-size: 16px; box-shadow: 0 4px 12px rgba(237, 137, 20, 0.3);">
                  Subir mi lectura de hoy
                </a>

                <p style="margin: 24px 0 0; color: #943f13; font-size: 12px;">Racha Libro de Mormón - Mantén la fe, mantén la racha 📖🔥</p>
              </div>
            </body>
          </html>
        `

        const emailResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Racha Libro de Mormón <noreply@tu-dominio.com>',
            to: [profile.email],
            subject: `⏰ Recordatorio: Tu lectura diaria del Libro de Mormón (${todayStr})`,
            html: emailHtml,
          }),
        })

        if (!emailResponse.ok) {
          const errorData = await emailResponse.json()
          throw new Error(`Resend error: ${JSON.stringify(errorData)}`)
        }

        sent++
        console.log(`Email enviado a ${profile.email}`)
      } catch (error) {
        console.error(`Error enviando email a ${profile.email}:`, error)
        errors.push(`${profile.email}: ${error instanceof Error ? error.message : 'Error desconocido'}`)
      }
    }

    return new Response(
      JSON.stringify({
        message: `Recordatorios enviados: ${sent}/${profiles.length}`,
        sent,
        total: profiles.length,
        errors: errors.length > 0 ? errors : undefined
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error en daily-reminder:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Error interno' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})