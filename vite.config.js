import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

const ODOO_TARGET = process.env.VITE_ODOO_URL || 'http://localhost:8069'

/**
 * Genera dist/_headers (Cloudflare Pages) con gli header di sicurezza.
 * La CSP consente le connessioni solo verso l'origine Odoo configurata in VITE_ODOO_URL.
 */
function securityHeaders(odooUrl) {
  let odooOrigin = ''
  try { odooOrigin = odooUrl ? new URL(odooUrl).origin : '' } catch { odooOrigin = '' }

  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    `connect-src 'self'${odooOrigin ? ' ' + odooOrigin : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')

  const headers = `/*
  Content-Security-Policy: ${csp}
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Cross-Origin-Opener-Policy: same-origin
`

  return {
    name: 'security-headers',
    apply: 'build',
    generateBundle() {
      if (!odooOrigin) this.warn('VITE_ODOO_URL non impostato: la CSP bloccherà le chiamate verso Odoo.')
      this.emitFile({ type: 'asset', fileName: '_headers', source: headers })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [vue(), securityHeaders(env.VITE_ODOO_URL)],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/web': { target: ODOO_TARGET, changeOrigin: true, secure: false },
        '/report': { target: ODOO_TARGET, changeOrigin: true, secure: false },
        '/xmlrpc': { target: ODOO_TARGET, changeOrigin: true, secure: false },
      },
    },
  }
})
