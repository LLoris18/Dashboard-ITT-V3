import test from 'node:test'
import assert from 'node:assert/strict'
import { parseItalianNumber, parseOda } from '../src/oda/parseOda.js'
import { loadPages, fileName } from './helpers.mjs'

const EXPECTED = {
  4700000001: { total: 3000, lines: [
    ['Manutenzione area verde zona 1', 1, 1000, 1000],
    ['Manutenzione area verde zona 2', 1, 1000, 1000],
    ['Manutenzione area verde zona 3', 1, 1000, 1000]] },
  4700000002: { total: 45, lines: [['Panini x visita cliente Alfa DEL 14/09/2026', 1, 45, 45]] },
  4700000003: { total: 80, lines: [['pranzo x visita cliente Beta DEL 02/10/2026.', 1, 80, 80]] },
  4700000004: { total: 70, lines: [
    ['PRANZO PER VISITA GAMMA DEL 29.10.2026', 1, 36, 36],
    ['PRANZO PER VISITA GAMMA DEL 30.10.2026', 1, 34, 34]] },
}
const tuples = oda => oda.lines.map(l => [l.description, l.quantity, l.unitPrice, l.net])

/** Sostituisce il testo del primo elemento per cui test(elemento) è vero; fallisce se non c'è. */
function replace(pages, test, str) {
  const item = pages.flat().find(test)
  assert.ok(item, `elemento da sostituire non trovato (${str})`)
  item.str = str
}
const PANINI = '4700000002'
const parsePanini = pages => parseOda(pages, fileName(PANINI))
/** Riscrive gli importi dell'unica posizione dell'OdA dei panini. */
function priced({ qty = '1,00', gross, base = '1000 NR', net }) {
  const pages = loadPages(PANINI)
  replace(pages, i => i.str === '1,00', qty)
  replace(pages, i => i.str === '45.000,00 EUR', gross)
  replace(pages, i => i.str === '1000 NR', base)
  replace(pages, i => i.str === '45,00', net)
  for (let n = 0; n < 3; n++) replace(pages, i => i.str === '45,00 EUR', `${net} EUR`)
  return parsePanini(pages)
}

test('parseItalianNumber legge i formati italiani', () => {
  assert.equal(parseItalianNumber('1.000.000,00'), 1000000)
  assert.equal(parseItalianNumber('1000'), 1000)
  assert.equal(parseItalianNumber('1.250,50'), 1250.5)
  assert.ok(Number.isNaN(parseItalianNumber('abc')))
  assert.ok(Number.isNaN(parseItalianNumber('')))
})

for (const [n, expected] of Object.entries(EXPECTED)) {
  test(`legge l'OdA ${n}`, () => {
    const oda = parseOda(loadPages(n), fileName(n))
    assert.equal(oda.number, n)
    assert.deepEqual(tuples(oda), expected.lines)
    assert.deepEqual(oda.lines.map(l => l.position), expected.lines.map((_, i) => (i + 1) * 10))
    assert.equal(oda.total, expected.total)
    assert.deepEqual(oda.errors, [])
    assert.deepEqual(oda.warnings, [])
  })
}

test('numero nel nome del file diverso da quello nel documento: bloccato', () => {
  const { errors } = parseOda(loadPages(PANINI), fileName('4700999999'))
  assert.equal(errors.length, 1)
  assert.match(errors[0], /4700999999/)
  assert.match(errors[0], /4700000002/)
})

test('nome del file senza numero: nessun errore', () => {
  assert.deepEqual(parseOda(loadPages(PANINI), 'scansione.pdf').errors, [])
})

test('totale del documento che non torna: bloccato', () => {
  const pages = loadPages('4700000001')
  replace(pages, i => i.str === '3.000,00 EUR', '3.100,00 EUR')
  const { errors } = parseOda(pages, fileName('4700000001'))
  assert.equal(errors.length, 1)
  assert.match(errors[0], /totale.*3\.000,00.*3\.100,00/i)
})

test('netto di una posizione che non torna: errore con il numero di posizione', () => {
  const pages = loadPages('4700000004')
  replace(pages, i => i.str === '34.000,00 EUR', '35.000,00 EUR')
  const { errors } = parseOda(pages, fileName('4700000004'))
  assert.equal(errors.length, 1)
  assert.match(errors[0], /posizione 20/i)
})

test('la base del prezzo si legge dal documento', () => {
  const oda = priced({ qty: '2,50', gross: '10.000,00 EUR', base: '100 NR', net: '250,00' })
  assert.deepEqual(oda.errors, [])
  assert.equal(oda.lines[0].quantity, 2.5)
  assert.equal(oda.lines[0].unitPrice, 100)
})

test('mezzo centesimo arrotondato per eccesso o per difetto: accettato', () => {
  for (const net of ['5,02', '5,01']) {
    assert.deepEqual(priced({ qty: '0,50', gross: '10.030,00 EUR', net }).errors, [])
  }
  assert.equal(priced({ qty: '0,50', gross: '10.030,00 EUR', net: '5,03' }).errors.length, 1)
})

test('prezzo con più di due decimali: avviso, non errore', () => {
  const oda = priced({ gross: '1.234,00 EUR', net: '1,23' })
  assert.deepEqual(oda.errors, [])
  assert.equal(oda.lines[0].unitPrice, 1.234)
  assert.equal(oda.warnings.length, 1)
  assert.match(oda.warnings[0], /decimali/)
})

test('descrizione che continua nella pagina seguente', () => {
  const pages = loadPages(PANINI)
  const isTail = i => i.y < 225 && i.y > 30
  const tail = pages[0].filter(isTail)
  pages[0] = pages[0].filter(i => !isTail(i))
  pages.push([{ x: 17, y: 477.8, str: 'Position' }, { x: 60, y: 477.8, str: 'Material' }, ...tail])
  const oda = parsePanini(pages)
  assert.deepEqual(tuples(oda), EXPECTED[PANINI].lines)
  assert.deepEqual(oda.errors, [])
})

test('posizione senza descrizione: bloccata', () => {
  const pages = loadPages('4700000004')
  pages[1] = pages[1].filter(i => i.str !== 'PRANZO PER VISITA GAMMA DEL 30.10.2026')
  const { errors } = parseOda(pages, fileName('4700000004'))
  assert.equal(errors.length, 1)
  assert.match(errors[0], /posizione 20.*descrizione/i)
})

test('valuta diversa da EUR: bloccato', () => {
  const oda = priced({ gross: '45.000,00 USD', net: '45,00' })
  assert.ok(oda.errors.length > 0)
})

test('posizione senza riga del prezzo: bloccata', () => {
  const pages = loadPages(PANINI)
  pages[0] = pages[0].filter(i => Math.abs(i.y - 232.1) > 1)
  assert.match(parsePanini(pages).errors[0], /posizione 10.*prezzo/i)
})

test('un altro documento, o un PDF senza testo, non è un OdA', () => {
  for (const pages of [[[{ x: 10, y: 700, str: 'Altro documento' }]], [[]], []]) {
    const oda = parseOda(pages, 'x.pdf')
    assert.deepEqual(oda.lines, [])
    assert.equal(oda.number, null)
    assert.deepEqual(oda.errors, ['Il file non sembra un OdA ITT'])
  }
})
