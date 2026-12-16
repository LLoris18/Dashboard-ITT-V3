import test from 'node:test'
import assert from 'node:assert/strict'
import { createInvoices } from '../src/oda/createInvoices.js'

const group = n => ({
  key: n, odaNumbers: [n], total: 10,
  lines: [{ position: 10, description: 'Servizio', quantity: 1, unitPrice: 10, net: 10, odaNumber: n }],
})
const job = (n, withDeclaration = false) => ({ group: group(n), withDeclaration })
const JOBS = [job('4700000001'), job('4700000002', true), job('4700000003')]

/** Odoo finto: `answers` è la risposta per ogni chiamata, nell'ordine ('ok' = successo). */
function fakeOdoo(answers = [], lastNumber = 41) {
  const calls = []
  const outcomes = {}
  const create = kind => async (invoices, cfg) => {
    const answer = calls.length < answers.length ? answers[calls.length] : 'ok'
    calls.push({ kind, names: invoices.map(i => i.nome_fattura), cfg })
    if (answer instanceof Error) throw answer
    if (answer !== 'ok') return answer
    return [{ nome_fattura: invoices[0].nome_fattura, stato: 'OK', move_id: 100 + calls.length, righe: 1, bollo_aggiunto: kind === 'intent' }]
  }
  return {
    calls, outcomes,
    deps: {
      year: 2026, odaCfg: { partner_id: 8, tax_id: 1 }, intentCfg: { declaration_id: 3 },
      getLastNumber: async () => {
        if (lastNumber instanceof Error) throw lastNumber
        return { last_number: lastNumber }
      },
      createPlain: create('plain'), createIntent: create('intent'),
      onResult: (key, outcome) => { outcomes[key] = outcome },
    },
  }
}

test('una chiamata per fattura, in ordine, con la funzione giusta', async () => {
  const odoo = fakeOdoo()
  const result = await createInvoices(JOBS, odoo.deps)
  assert.deepEqual(odoo.calls.map(c => [c.kind, ...c.names]), [
    ['plain', 'FATT/2026/0042/IT'], ['intent', 'FATT/2026/0043/IT'], ['plain', 'FATT/2026/0044/IT']])
  assert.equal(odoo.calls[1].cfg.declaration_id, 3)
  assert.deepEqual(result, { lastNumber: 44, stopped: false })
  assert.deepEqual(odoo.outcomes['4700000002'], { status: 'ok', name: 'FATT/2026/0043/IT', moveId: 102, stamp: true })
})

test('una fattura rifiutata cede il numero alla successiva', async () => {
  const odoo = fakeOdoo(['ok', [{ stato: 'Errore X' }]])
  const result = await createInvoices(JOBS, odoo.deps)
  assert.deepEqual(odoo.outcomes['4700000002'], { status: 'error', name: 'FATT/2026/0043/IT', message: 'Errore X' })
  assert.equal(odoo.outcomes['4700000003'].name, 'FATT/2026/0043/IT')
  assert.deepEqual(result, { lastNumber: 43, stopped: false })
})

test('chiamata interrotta: esito incerto, stop e ultimo numero non più affidabile', async () => {
  const odoo = fakeOdoo(['ok', new Error('rete')])
  const result = await createInvoices(JOBS, odoo.deps)
  assert.deepEqual(odoo.outcomes['4700000002'], { status: 'unknown', name: 'FATT/2026/0043/IT', message: 'rete' })
  assert.equal(odoo.calls.length, 2)
  assert.deepEqual(result, { lastNumber: null, stopped: true })
})

test('risposta incomprensibile: esito incerto e stop', async () => {
  for (const answer of [[], null, [{}]]) {
    const odoo = fakeOdoo([answer])
    const result = await createInvoices(JOBS, odoo.deps)
    assert.equal(odoo.outcomes['4700000001'].status, 'unknown')
    assert.equal(odoo.calls.length, 1)
    assert.equal(result.stopped, true)
  }
})

test('ultimo numero non disponibile: non crea nulla', async () => {
  for (const last of [new Error('rete'), undefined, null, false, '41', -1, 1.5]) {
    const odoo = fakeOdoo([], last === undefined ? NaN : last)
    await assert.rejects(createInvoices(JOBS, odoo.deps))
    assert.equal(odoo.calls.length, 0)
  }
})

test('primo numero dell\'anno: riparte da 0001', async () => {
  const odoo = fakeOdoo([], 0)
  await createInvoices([JOBS[0]], odoo.deps)
  assert.deepEqual(odoo.calls[0].names, ['FATT/2026/0001/IT'])
})
