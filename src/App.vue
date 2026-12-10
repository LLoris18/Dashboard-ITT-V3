<template>
  <div id="app">
    <template v-if="auth.isAuthenticated">
      <AppNavbar />
      <div class="pl-16 md:pl-60 min-h-screen flex flex-col">
        <header class="topbar sticky top-0 z-40 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <nav class="flex items-center gap-2 text-sm min-w-0" aria-label="Percorso">
            <span v-if="route.meta.section" class="text-gray-500 hidden sm:inline">{{ route.meta.section }}</span>
            <svg v-if="route.meta.section" class="w-3.5 h-3.5 text-gray-300 hidden sm:block shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
            </svg>
            <span class="font-medium text-gray-900 truncate">{{ route.meta.title }}</span>
          </nav>
          <div class="flex items-center gap-3 shrink-0">
            <span class="text-xs text-gray-500 tabular">{{ today }}</span>
          </div>
        </header>
        <main class="flex-1">
          <RouterView />
        </main>
      </div>
    </template>
    <RouterView v-else />
  </div>
</template>

<script setup>
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.js'
import AppNavbar from '@/components/AppNavbar.vue'

const auth  = useAuthStore()
const route = useRoute()

const today = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
</script>

<style scoped>
.topbar {
  height: var(--topbar-h);
  background-color: rgba(255,255,255,0.92);
  backdrop-filter: saturate(180%) blur(8px);
  border-bottom: 1px solid var(--border);
}
</style>
