<template>
  <div>
    <div class="flex items-center justify-between gap-4 mb-5">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Fatture da OdA (PDF)</h2>
        <p class="text-sm text-slate-500">Legge gli ordini di acquisto ITT e crea le fatture, con o senza dichiarazione d'intento</p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <span class="text-xs text-slate-500">Impostazioni:</span>
        <button class="btn-secondary text-xs" @click="$emit('settings', 'oda')">Senza dichiarazione</button>
        <button class="btn-secondary text-xs" @click="$emit('settings', 'intent')">Con dichiarazione</button>
      </div>
    </div>

    <div class="space-y-4">
      <!-- 1. File -->
      <div class="card">
        <h3 class="font-semibold text-gray-800 mb-3">1. Carica gli OdA</h3>
        <button type="button" :disabled="busy" @click="input.click()"
          class="w-full border-2 border-dashed rounded-xl p-5 text-center transition-all border-gray-300
                 hover:border-brand-300 hover:bg-brand-50/40 disabled:opacity-50 disabled:cursor-not-allowed">
          <span class="text-sm font-medium text-gray-700">
            {{ reading ? 'Lettura in corso...' : 'Clicca per selezionare uno o più PDF' }}
          </span>
        </button>
        <input ref="input" type="file" accept=".pdf,application/pdf" multiple class="hidden" @change="onFiles"/>

        <ul v-if="checkedOdas.length" class="mt-4 space-y-1">
          <li v-for="oda in checkedOdas" :key="oda.id" class="bg-gray-50 rounded-lg px-3 py-2 text-xs">
            <div class="flex items-center gap-3">
              <span class="font-mono font-semibold text-gray-800 shrink-0">{{ oda.number || '—' }}</span>
              <span class="text-gray-500 truncate flex-1" :title="oda.fileName">{{ oda.fileName }}</span>
              <span v-if="oda.lines.length" class="text-gray-500 shrink-0">
                {{ oda.lines.length }} {{ oda.lines.length === 1 ? 'riga' : 'righe' }}
              </span>
              <span v-if="oda.total !== null" class="font-medium text-gray-800 shrink-0">{{ euro(oda.total) }}</span>
              <span :class="['font-medium shrink-0', STATUS[oda.status].color]">{{ STATUS[oda.status].label }}</span>
              <button class="text-gray-400 hover:text-red-500 disabled:opacity-40" :disabled="busy"
                :aria-label="`Rimuovi ${oda.fileName}`" @click="removeOda(oda.id)">✕</button>
            </div>
            <template v-if="oda.status === 'blocked'">
              <p v-for="e in oda.errors" :key="e" class="text-red-600 mt-1">{{ e }}</p>
            </template>
            <p v-for="w in oda.warnings" :key="w" class="text-orange-600 mt-1">{{ w }}</p>
          </li>
        </ul>
      </div>

      <!-- Esiti incerti -->
      <div v-for="u in uncertain" :key="u.name" class="rounded-lg border border-orange-300 bg-orange-50 p-4 text-sm">
        <p class="font-semibold text-orange-800">{{ u.name }} (OdA {{ u.odaNumbers.join(', ') }})</p>
        <p class="text-orange-800 mt-1">Esito incerto: controlla l'elenco fatture prima di riprovare.</p>
        <p class="text-xs text-orange-700 mt-1">{{ u.message }}</p>
        <div class="flex gap-2 mt-3">
          <button class="btn-secondary text-xs" :disabled="busy" @click="confirmUncertain(u)">La fattura esiste</button>
          <button class="btn-secondary text-xs" :disabled="busy" @click="releaseUncertain(u)">Non esiste, riprova</button>
        </div>
      </div>

      <!-- 2. Raggruppamento e anteprima -->
      <div v-if="groups.length" class="card">
        <h3 class="font-semibold text-gray-800 mb-3">2. Scegli come fatturare</h3>
        <fieldset :disabled="busy">
          <div class="flex flex-wrap items-center gap-5 text-sm text-gray-700">
            <label v-for="m in MODES" :key="m.key" class="flex items-center gap-2 cursor-pointer">
              <input v-model="mode" type="radio" name="oda-pdf-mode" :value="m.key"/>
              {{ m.label }}
            </label>
            <button v-if="mode === 'manual'" class="btn-secondary text-xs ml-auto"
              :disabled="selectedFree.length < 2" @click="mergeSelected">
              Accorpa selezionati ({{ selectedFree.length }})
            </button>
          </div>

          <div v-for="(group, index) in groups" :key="group.key" class="mt-4 border border-gray-200 rounded-lg">
            <div class="flex flex-wrap items-center gap-3 px-4 py-3 bg-gray-50 rounded-t-lg text-sm">
              <input v-if="mode === 'manual' && group.odaNumbers.length === 1" v-model="selected" type="checkbox"
                :value="group.key" :aria-label="`Seleziona OdA ${group.key}`"/>
              <span class="font-semibold text-gray-800">Fattura {{ index + 1 }}</span>
              <span class="font-mono text-xs text-gray-600">OdA {{ group.odaNumbers.join(' + ') }}</span>
              <button v-if="mode === 'manual' && group.odaNumbers.length > 1"
                class="text-xs text-brand-600 hover:underline" @click="split(group)">Separa</button>
              <span class="ml-auto font-semibold text-gray-900">{{ euro(group.total) }}</span>
              <label class="flex items-center gap-2 cursor-pointer text-gray-700">
                <input type="checkbox" :checked="group.declaration === true" :indeterminate="group.declaration === null"
                  @change="setDeclaration(group, $event.target.checked)"/> Dichiarazione d'intento
              </label>
            </div>
            <table class="w-full text-xs">
              <thead class="text-gray-500">
                <tr>
                  <th class="text-left font-medium px-4 py-2">OdA</th>
                  <th class="text-left font-medium px-2 py-2 w-1/2">Descrizione</th>
                  <th class="text-right font-medium px-2 py-2">Quantità</th>
                  <th class="text-right font-medium px-2 py-2">Prezzo</th>
                  <th class="text-right font-medium px-4 py-2">Netto</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(line, i) in group.lines" :key="`${line.odaNumber}-${i}`" class="border-t border-gray-100">
                  <td class="px-4 py-2 font-mono text-gray-600">{{ line.odaNumber }}</td>
                  <td class="px-2 py-2">
                    <input type="text" :value="line.description" aria-label="Descrizione"
                      :class="['input-field !text-xs !py-1.5', line.description.trim() ? '' : '!border-red-400']"
                      @input="setDescription(line, $event.target.value)"/>
                  </td>
                  <td class="px-2 py-2 text-right">{{ decimal(line.quantity) }}</td>
                  <td class="px-2 py-2 text-right">{{ euro(line.unitPrice) }}</td>
                  <td class="px-4 py-2 text-right font-medium">{{ euro(line.net) }}</td>
                </tr>
              </tbody>
            </table>
            <p v-if="group.declaration === null" class="px-4 py-2 text-xs text-orange-700 border-t border-gray-100">
              Questi OdA avevano scelte diverse sulla dichiarazione d'intento. Come fatturo?
              <button class="ml-2 font-medium underline" @click="setDeclaration(group, true)">Con dichiarazione</button>
              <button class="ml-2 font-medium underline" @click="setDeclaration(group, false)">Senza dichiarazione</button>
            </p>
            <p v-if="failures[group.key]" class="px-4 py-2 text-xs text-red-600 border-t border-gray-100">
              Non creata: {{ failures[group.key] }}
            </p>
          </div>
        </fieldset>

        <p class="mt-4 text-xs text-gray-500">Importi IVA esclusa. Con la dichiarazione il bollo viene aggiunto da Odoo quando dovuto.</p>
        <p v-if="hasEmptyDescription" class="mt-2 text-xs text-red-600">Completa le descrizioni vuote prima di creare le fatture.</p>
        <p v-if="uncertain.length" class="mt-2 text-xs text-orange-700">Chiarisci prima le fatture con esito incerto: il loro numero potrebbe essere già usato.</p>
        <button class="btn-primary w-full mt-3" :disabled="!canCreate" @click="create">
          {{ creating ? 'Creazione...' : `Crea ${groups.length} ${groups.length === 1 ? 'fattura' : 'fatture'} su Odoo` }}
        </button>
      </div>

      <!-- Fatture create -->
      <div v-if="created.length" class="card">
        <h3 class="font-semibold text-gray-800 mb-3">Fatture create</h3>
        <div v-for="c in created" :key="c.name"
          class="flex items-center justify-between gap-3 rounded-lg px-3 py-2 mb-2 text-xs bg-green-50 border border-green-200">
          <span class="font-mono font-semibold text-green-800">{{ c.name }}</span>
          <span class="text-gray-600 flex-1">OdA {{ c.odaNumbers.join(', ') }}</span>
          <span v-if="c.stamp" class="text-gray-600">con bollo</span>
          <span class="text-green-700">{{ c.moveId ? `id=${c.moveId}` : 'confermata a mano' }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { useAuthStore } from '@/stores/auth.js'
import { getInvoiceLastNumber, createInvoicesOda, createInvoicesIntent } from '@/api/odoo-service.js'
import { readPdfPages } from '@/oda/readPdf.js'
import { parseOda } from '@/oda/parseOda.js'
import { markDuplicates, groupOdas, mergeManual, dropFromManual, declarationOf } from '@/oda/invoiceGroups.js'
import { createInvoices } from '@/oda/createInvoices.js'

const props = defineProps({
  odaCfg:    { type: Object, required: true },
  intentCfg: { type: Object, required: true },
})
const emit = defineEmits(['toast', 'numbered', 'settings'])
const auth = useAuthStore()

const MODES = [
  { key: 'single', label: 'Una per PDF' },
  { key: 'all',    label: 'Tutti in una' },
  { key: 'manual', label: 'Scelgo io' },
]
const STATUS = {
  ready:     { label: '✓ Pronto',       color: 'text-emerald-600' },
  blocked:   { label: 'Da controllare', color: 'text-red-600' },
  invoiced:  { label: '✓ Fatturato',    color: 'text-emerald-600' },
  uncertain: { label: 'Esito incerto',  color: 'text-orange-600' },
}

const input        = ref(null)
const odas         = ref([])        // OdA letti, ognuno con un id proprio
const mode         = ref('single')
const manualGroups = ref([])        // numeri OdA accorpati a mano
const selected     = ref([])
const declarations = reactive({})   // numero OdA → con dichiarazione
const failures     = reactive({})   // chiave fattura → errore di Odoo
const created      = ref([])
const uncertain    = ref([])
const reading      = ref(false)
const creating     = ref(false)
const busy         = computed(() => reading.value || creating.value)
let nextId = 1

const invoicedNumbers  = computed(() => created.value.flatMap(c => c.odaNumbers))
const uncertainNumbers = computed(() => uncertain.value.flatMap(u => u.odaNumbers))

const checkedOdas = computed(() =>
  markDuplicates(odas.value, invoicedNumbers.value).map(oda => ({ ...oda, status: statusOf(oda) })))

function statusOf(oda) {
  if (oda.number && invoicedNumbers.value.includes(oda.number)) return 'invoiced'
  if (oda.number && uncertainNumbers.value.includes(oda.number)) return 'uncertain'
  return oda.errors.length ? 'blocked' : 'ready'
}

const groups = computed(() =>
  groupOdas(checkedOdas.value.filter(o => o.status === 'ready'), mode.value, manualGroups.value)
    .map(group => ({ ...group, declaration: declarationOf(group, declarations) })))
const selectedFree = computed(() =>
  groups.value.filter(g => g.odaNumbers.length === 1 && selected.value.includes(g.key)).map(g => g.key))
const hasEmptyDescription = computed(() =>
  groups.value.some(g => g.lines.some(l => !l.description.trim())))
const canCreate = computed(() =>
  groups.value.length > 0 && !busy.value && !hasEmptyDescription.value && !uncertain.value.length &&
  groups.value.every(g => g.declaration !== null))

const euro = n => Number.isFinite(n)
  ? n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 6, useGrouping: 'always' }) : '—'
const decimal = n => n.toLocaleString('it-IT', { maximumFractionDigits: 6 })

async function onFiles(e) {
  const files = [...(e.target.files || [])]
  e.target.value = ''
  reading.value = true
  try {
    for (const file of files) odas.value.push({ id: nextId++, ...(await readOda(file)) })
  } finally { reading.value = false }
}

async function readOda(file) {
  try {
    return parseOda(await readPdfPages(file), file.name)
  } catch (e) {
    console.error('Lettura OdA non riuscita', e)
    return { fileName: file.name, number: null, lines: [], total: null, errors: ['PDF non leggibile'], warnings: [] }
  }
}

function removeOda(id) {
  const { number } = odas.value.find(o => o.id === id)
  odas.value = odas.value.filter(o => o.id !== id)
  if (number && !odas.value.some(o => o.number === number)) {
    manualGroups.value = dropFromManual(manualGroups.value, [number])
  }
}

function setDeclaration(group, value) {
  for (const n of group.odaNumbers) declarations[n] = value
}

function setDescription(line, value) {
  const oda = odas.value.find(o => o.number === line.odaNumber)
  oda.lines.find(l => l.position === line.position).description = value
}

function mergeSelected() {
  manualGroups.value = mergeManual(manualGroups.value, selectedFree.value)
  selected.value = []
}

function split(group) {
  manualGroups.value = dropFromManual(manualGroups.value, group.odaNumbers)
}

function releaseUncertain(item) {
  uncertain.value = uncertain.value.filter(u => u !== item)
}

function confirmUncertain(item) {
  created.value.push({ name: item.name, odaNumbers: item.odaNumbers })
  releaseUncertain(item)
}

async function create() {
  if (!canCreate.value) return
  creating.value = true
  const jobs = groups.value.map(group => ({ group, withDeclaration: group.declaration }))
  let ok = 0
  let failed = 0
  try {
    const { uid, password } = auth.getCredentials()
    const { lastNumber, stopped } = await createInvoices(jobs, {
      year: new Date().getFullYear(),
      odaCfg: props.odaCfg,
      intentCfg: props.intentCfg,
      getLastNumber: () => getInvoiceLastNumber(uid, password),
      createPlain:  invoices => createInvoicesOda(uid, password, invoices),
      createIntent: (invoices, cfg) => createInvoicesIntent(uid, password, invoices, cfg),
      onResult: (key, outcome) => {
        const { odaNumbers } = jobs.find(j => j.group.key === key).group
        delete failures[key]
        if (outcome.status === 'ok') { ok++; created.value.push({ ...outcome, odaNumbers }) }
        else if (outcome.status === 'unknown') uncertain.value.push({ ...outcome, odaNumbers })
        else { failed++; failures[key] = outcome.message }
      },
    })
    emit('numbered', lastNumber)
    if (stopped) emit('toast', `${ok} fatture create su ${jobs.length}, poi la creazione si è interrotta`, 'warning')
    else emit('toast', `${ok} fatture create su ${jobs.length}`, failed ? 'warning' : 'success')
  } catch (e) {
    emit('toast', e.message, 'error')
  } finally { creating.value = false }
}
</script>
