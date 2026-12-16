import test from 'node:test'
import assert from 'node:assert/strict'
import { parseOda } from '../src/oda/parseOda.js'
import {
  markDuplicates, groupOdas, mergeManual, dropFromManual, declarationOf, buildInvoice, buildIntentCfg,
} from '../src/oda/invoiceGroups.js'
import { NUMBERS, loadPages, fileName } from './helpers.mjs'

const load = (...numbers) => numbers.map(n => parseOda(loadPages(n), fileName(n)))
const keys = groups => groups.map(g => g.key)
const odaCfg = {
  partner_id: 8, partner_bank_id: 1, payment_term_id: 9, account_id: '', tax_id: 1,
  oda_prefixes_str: '40,57,44', lastNumber: null, lastName: null,
}

test('una per PDF: un gruppo per OdA valido, in ordine di numero', () => {
  const odas = load(...[...NUMBERS].reverse())
  odas[0].errors.push('bloccato')
  assert.deepEqual(keys(groupOdas(odas, 'single', [])), NUMBERS.slice(0, 3))
})

test('tutti in una: righe per numero OdA e posizione, totale complessivo', () => {
  const [group, ...rest] = groupOdas(load(...[...NUMBERS].reverse()), 'all', [])
  assert.equal(rest.length, 0)
  assert.equal(group.total, 3195)
  assert.deepEqual(group.odaNumbers, NUMBERS)
  assert.deepEqual(group.lines.map(l => [l.odaNumber, l.position]), [
    ['4700000001', 10], ['4700000001', 20], ['4700000001', 30],
    ['4700000002', 10], ['4700000003', 10], ['4700000004', 10], ['4700000004', 20]])
})

test('scelta manuale: gli accorpati insieme, gli altri da soli', () => {
  const groups = groupOdas(load(...NUMBERS), 'manual', [['4700000003', '4700000002']])
  assert.deepEqual(keys(groups), ['4700000001', '4700000002+4700000003', '4700000004'])
  assert.equal(groups[1].total, 125)
})

test('scelta manuale: ignora gli OdA non più caricati', () => {
  const groups = groupOdas(load('4700000002'), 'manual', [['4700000002', '4700000003'], ['4700000004']])
  assert.deepEqual(keys(groups), ['4700000002'])
})

test('scelta manuale: un OdA non finisce mai in due fatture', () => {
  const overlapping = [['4700000001', '4700000002'], ['4700000002', '4700000003']]
  const groups = groupOdas(load('4700000002', '4700000003'), 'manual', overlapping)
  const numbers = groups.flatMap(g => g.odaNumbers)
  assert.deepEqual(numbers, ['4700000002', '4700000003'])
})

test('accorpare di nuovo un OdA lo toglie dal gruppo precedente', () => {
  assert.deepEqual(mergeManual([['1', '2', '3'], ['4', '5']], ['2', '4']), [['1', '3'], ['2', '4']])
})

test('rimuovere un OdA scioglie il gruppo rimasto con uno solo', () => {
  assert.deepEqual(dropFromManual([['1', '2'], ['3', '4', '5']], ['1', '3']), [['4', '5']])
})

test('dichiarazione del gruppo: sì, no, oppure da confermare se gli OdA non concordano', () => {
  const [group] = groupOdas(load('4700000002', '4700000003'), 'all', [])
  assert.equal(declarationOf(group, {}), false)
  assert.equal(declarationOf(group, { 4700000002: true, 4700000003: true }), true)
  assert.equal(declarationOf(group, { 4700000002: true }), null)
})

test('nessun OdA valido: nessun gruppo', () => {
  for (const mode of ['single', 'all', 'manual']) assert.deepEqual(groupOdas([], mode, []), [])
})

test('doppioni: bloccato solo il secondo, originali intatti', () => {
  const odas = load('4700000002', '4700000002', '4700000003')
  assert.deepEqual(markDuplicates(odas, []).map(o => o.errors.length), [0, 1, 0])
  assert.deepEqual(odas.map(o => o.errors.length), [0, 0, 0])
})

test('OdA già fatturato nella sessione: bloccato', () => {
  const [oda] = markDuplicates(load('4700000002'), ['4700000002'])
  assert.match(oda.errors[0], /già fatturato/)
})

test('file senza numero non sono doppioni tra loro', () => {
  const odas = [parseOda([], 'a.pdf'), parseOda([], 'b.pdf')]
  assert.deepEqual(markDuplicates(odas, []).map(o => o.errors.length), [1, 1])
})

test('buildInvoice compone i dati per Odoo', () => {
  const [group] = groupOdas(load('4700000002', '4700000003'), 'all', [])
  assert.deepEqual(buildInvoice(group, { number: 42, year: 2026, odaCfg }), {
    nome_fattura: 'FATT/2026/0042/IT',
    mese_label: 'OdA 4700000002, 4700000003',
    oda_prefix: '47',
    partner_id: 8, partner_bank_id: 1, payment_term_id: 9, account_id: null, tax_id: 1,
    narration: 'OdA 4700000002, 4700000003 — generata automaticamente',
    lines: [
      { name: 'Panini x visita cliente Alfa DEL 14/09/2026', admin_ref: '4700000002', quantity: 1, price_unit: 45 },
      { name: 'pranzo x visita cliente Beta DEL 02/10/2026.', admin_ref: '4700000003', quantity: 1, price_unit: 80 },
    ],
  })
})

test('buildInvoice usa la descrizione corretta a mano, senza spazi ai bordi', () => {
  const odas = load('4700000002')
  odas[0].lines[0].description = '  Panini per visita cliente '
  const [group] = groupOdas(markDuplicates(odas, []), 'single', [])
  assert.equal(buildInvoice(group, { number: 1, year: 2026, odaCfg }).lines[0].name, 'Panini per visita cliente')
})

test('buildIntentCfg riporta solo i campi attesi da Odoo', () => {
  const cfg = {
    partner_id: 8, partner_bank_id: 1, payment_term_id: 9, fiscal_position_id: 5, declaration_id: 3,
    nota_dichiarazione: '', tax_intent_id: 34, account_id: null,
    bollo_template_id: 27751, bollo_tax_id: 36, bollo_soglia: 77.46, bollo_price: 2,
  }
  assert.deepEqual(buildIntentCfg({ ...cfg, account_id: '', oda_prefixes_str: '40' }), cfg)
})
