<template>
  <div class="min-h-screen grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" style="background-color:var(--bg);">

    <!-- Pannello istituzionale -->
    <section class="hidden lg:flex flex-col justify-between p-12 text-white" style="background-color:var(--sidebar);">
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-md bg-brand-600 flex items-center justify-center">
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" class="w-5 h-5">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 10V7"/>
          </svg>
        </div>
        <div class="leading-tight">
          <p class="font-semibold tracking-tight">ITT Warehouse</p>
          <p class="text-xs text-white/45">Magazzino CDP · Odoo 14</p>
        </div>
      </div>

      <div class="max-w-md">
        <h2 class="text-2xl font-semibold tracking-tight leading-snug">
          Giacenze, richieste di rientro, DDT e fatturazione elettronica del magazzino CDP.
        </h2>
        <p class="mt-3 text-sm text-white/55 leading-relaxed">
          Area condivisa tra il personale Ecocontrolgsm e il personale amministrativo ITT.
          Ogni utente vede le sezioni previste dal proprio ruolo.
        </p>
      </div>

      <p class="text-xs text-white/35">ITT × Ecocontrolgsm</p>
    </section>

    <!-- Accesso -->
    <section class="flex items-center justify-center p-6">
      <div class="w-full max-w-sm">
        <div class="lg:hidden flex items-center gap-3 mb-8">
          <div class="w-9 h-9 rounded-md bg-brand-600 flex items-center justify-center">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" class="w-5 h-5 text-white">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 10V7"/>
            </svg>
          </div>
          <p class="font-semibold text-gray-900">ITT Warehouse</p>
        </div>

        <h1 class="text-xl font-semibold tracking-tight text-gray-900">Accesso</h1>
        <p class="text-sm text-gray-500 mt-1 mb-7">Usa le credenziali del tuo utente Odoo.</p>

        <form @submit.prevent="handleLogin" class="space-y-4">
          <div>
            <label for="username" class="field-label">Username</label>
            <input id="username" v-model="form.username" type="text" placeholder="utente@azienda.com"
              autocomplete="username" class="input-field" :disabled="auth.loading" required />
          </div>

          <div>
            <label for="password" class="field-label">Password</label>
            <div class="relative">
              <input id="password" v-model="form.password" :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                class="input-field pr-10" :disabled="auth.loading" required />
              <button type="button" @click="showPassword = !showPassword"
                :title="showPassword ? 'Nascondi password' : 'Mostra password'"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                </svg>
              </button>
            </div>
          </div>

          <div v-if="auth.error"
            class="flex items-start gap-2 p-3 rounded-md text-sm bg-red-50 text-red-700 ring-1 ring-inset ring-red-200">
            <svg class="w-4 h-4 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
            {{ auth.error }}
          </div>

          <button type="submit" :disabled="auth.loading" class="btn-primary w-full !py-2.5 mt-2">
            <svg v-if="auth.loading" class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            {{ auth.loading ? 'Accesso in corso…' : 'Accedi' }}
          </button>
        </form>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.js'

const auth   = useAuthStore()
const router = useRouter()
const form   = ref({ username: '', password: '' })
const showPassword = ref(false)

async function handleLogin() {
  try {
    await auth.doLogin(form.value.username, form.value.password)
    router.push('/lots')
  } catch { /* errore già in auth.error */ }
}
</script>
