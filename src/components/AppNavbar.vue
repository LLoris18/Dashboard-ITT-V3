<template>
  <aside class="sidebar fixed inset-y-0 left-0 z-50 flex flex-col w-16 md:w-60">

    <!-- Marchio -->
    <div class="flex items-center justify-center md:justify-start gap-3 px-3 md:px-5 shrink-0"
      style="height:var(--topbar-h); border-bottom:1px solid rgba(255,255,255,0.07);">
      <div class="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-brand-600">
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" class="w-4 h-4 text-white">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
            d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 10V7"/>
        </svg>
      </div>
      <div class="hidden md:block min-w-0 leading-tight">
        <p class="text-sm font-semibold text-white tracking-tight">ITT Warehouse</p>
        <p class="text-2xs text-white/40">Magazzino CDP · Odoo 14</p>
      </div>
    </div>

    <!-- Navigazione -->
    <nav class="flex-1 overflow-y-auto px-2 md:px-3 py-4 space-y-5">
      <div v-for="group in visibleGroups" :key="group.label">
        <p class="nav-group-label">{{ group.label }}</p>
        <div class="space-y-0.5">
          <RouterLink v-for="item in group.items" :key="item.to" :to="item.to"
            class="nav-link" :class="{ active: route.name === item.name }" :title="item.label">
            <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" :d="item.icon"/>
            </svg>
            <span class="nav-label">{{ item.label }}</span>
          </RouterLink>
        </div>
      </div>
    </nav>

    <!-- Utente -->
    <div class="px-2 md:px-3 py-3 shrink-0" style="border-top:1px solid rgba(255,255,255,0.07);">
      <div class="hidden md:flex items-center gap-2.5 px-2 py-2">
        <div class="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
          <span class="text-xs font-semibold text-white/90">{{ initials }}</span>
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-medium text-white truncate">{{ auth.userName }}</p>
          <p class="text-2xs text-white/45">{{ roleLabel }}</p>
        </div>
        <button @click="handleLogout" title="Esci"
          class="p-1.5 rounded-md text-white/45 hover:text-white hover:bg-white/10 transition-colors">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
          </svg>
        </button>
      </div>
      <button @click="handleLogout" title="Esci" class="nav-link md:!hidden">
        <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"
            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
        </svg>
      </button>
    </div>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.js'

const auth   = useAuthStore()
const router = useRouter()
const route  = useRoute()

const ICONS = {
  lots:     'M4 6h16M4 10h16M4 14h16M4 18h16',
  requests: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
  manage:   'M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7',
  box:      'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 10V7',
  check:    'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
  jobs:     'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01',
  edit:     'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z',
  truck:    'M9 17a2 2 0 11-4 0 2 2 0 014 0zm10 0a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0',
  bom:      'M4 6h16M4 10h16M4 14h10M4 18h6',
  invoice:  'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z',
}

const GROUPS = [
  { label: 'Magazzino', items: [
    { to: '/lots',            name: 'Lots',           feature: 'lots',            label: 'Lotti CDP',            icon: ICONS.lots },
    { to: '/my-requests',     name: 'MyRequests',     feature: 'my-requests',     label: 'Richieste di rientro', icon: ICONS.requests },
    { to: '/manage-requests', name: 'ManageRequests', feature: 'manage-requests', label: 'Gestione richieste',   icon: ICONS.manage },
  ]},
  { label: 'Produzione', items: [
    { to: '/clf-produzione',  name: 'ClfProduzione',  feature: 'clf-produzione',  label: 'CLF Produzione',       icon: ICONS.box },
  ]},
  { label: 'Operazioni', items: [
    { to: '/verifica',        name: 'Verifica',          feature: 'verifica',            label: 'Verifica giacenze', icon: ICONS.check },
    { to: '/jobs',            name: 'Jobs',              feature: 'jobs',                label: 'Jobs',              icon: ICONS.jobs },
    { to: '/bolle-editabili', name: 'BolleEditabili',    feature: 'delivery-notes',      label: 'Bolle editabili',   icon: ICONS.edit },
    { to: '/ddt-spedizione',  name: 'StockDeliveryNote', feature: 'stock-delivery-note', label: 'DDT spedizione',    icon: ICONS.truck },
  ]},
  { label: 'Amministrazione', items: [
    { to: '/bom',             name: 'Bom',            feature: 'bom',     label: 'Distinte base', icon: ICONS.bom },
    { to: '/fatturazione',    name: 'Fatturazione',   feature: 'billing', label: 'Fatturazione',  icon: ICONS.invoice },
  ]},
]

const visibleGroups = computed(() =>
  GROUPS
    .map(g => ({ ...g, items: g.items.filter(i => auth.can(i.feature)) }))
    .filter(g => g.items.length > 0)
)

const roleLabel = computed(() => ({
  internal: 'Staff ITT',
  manager:  'Magazzino',
  external: 'Esterno',
}[auth.role] || 'Ospite'))

const initials = computed(() => {
  const name = auth.userName || ''
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'
})

function handleLogout() {
  auth.doLogout()
  router.push('/login')
}
</script>

<style scoped>
.sidebar {
  background-color: var(--sidebar);
}
.nav-link {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 0.5rem 0;
  border-radius: 0.375rem;
  font-size: 0.8125rem;
  font-weight: 500;
  color: rgba(255,255,255,0.62);
  transition: background-color 0.12s, color 0.12s;
  width: 100%;
}
@media (min-width: 768px) {
  .nav-link { justify-content: flex-start; padding: 0.45rem 0.75rem; }
}
.nav-link:hover {
  background-color: var(--sidebar-h);
  color: #fff;
}
.nav-link.active {
  background-color: rgba(56,103,224,0.18);
  color: #fff;
}
.nav-link.active::before {
  content: '';
  position: absolute;
  left: -0.5rem;
  top: 0.4rem;
  bottom: 0.4rem;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background-color: #5B88F0;
}
@media (min-width: 768px) {
  .nav-link.active::before { left: -0.75rem; }
}
.nav-link.active .nav-icon { color: #8DB0F8; }
.nav-icon {
  width: 1.125rem;
  height: 1.125rem;
  flex-shrink: 0;
}
.nav-label {
  display: none;
  white-space: nowrap;
}
.nav-group-label {
  display: none;
  padding: 0 0.75rem 0.375rem;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.35);
}
@media (min-width: 768px) {
  .nav-label, .nav-group-label { display: block; }
}
</style>
