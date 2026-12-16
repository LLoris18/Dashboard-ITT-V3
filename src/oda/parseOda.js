/**
 * Interpreta il testo di un OdA ITT (elementi con coordinate, vedi readPdf.js).
 * Le soglie di x sono le colonne del modello ITT, in punti PDF.
 */
const ROW_TOLERANCE = 2
const FOOTER_Y = 30
const AMOUNT = /(-?[\d.]+(?:,\d+)?)\s*([A-Z]{3})\b/

/** "1.000.000,00" → 1000000; NaN se il testo non è un numero italiano. */
export function parseItalianNumber(s) {
  const text = String(s).trim()
  if (!/^-?(\d+|\d{1,3}(\.\d{3})+)(,\d+)?$/.test(text)) return NaN
  return Number(text.replace(/\./g, '').replace(',', '.'))
}

// mezzo centesimo: ITT può arrotondare per eccesso o per difetto
const HALF_CENT = 0.005 + 1e-6
const cents = n => Math.round((n + Number.EPSILON) * 100)
const euro = n => n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' })

function toRows(items) {
  const rows = []
  for (const item of [...items].sort((a, b) => b.y - a.y)) {
    const row = rows[rows.length - 1]
    if (row && row.y - item.y <= ROW_TOLERANCE) row.items.push(item)
    else rows.push({ y: item.y, items: [item] })
  }
  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x)
    row.text = textOf(row.items)
  }
  return rows
}

const textOf = items => items.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim()
const between = (row, min, max) => textOf(row.items.filter(i => i.x >= min && i.x < max))

/** Importo in euro, oppure NaN (anche per altre valute). */
function parseEuro(text) {
  const match = text.match(AMOUNT)
  return match && match[2] === 'EUR' ? parseItalianNumber(match[1]) : NaN
}

/** Righe della tabella: sotto l'intestazione "Position", sopra le note finali e il piè di pagina. */
function tableRows(rows) {
  const start = rows.findIndex(r => /^Position\b/.test(r.text))
  if (start === -1) return []
  const body = rows.slice(start + 1).filter(r => r.y > FOOTER_Y)
  const end = body.findIndex(r => r.text.startsWith("IL N. DELL'ORDINE"))
  return end === -1 ? body : body.slice(0, end)
}

function readPositions(rows) {
  const positions = []
  let current = null
  let inDescription = false
  for (const row of rows) {
    const first = row.items[0]
    const quantityText = between(row, 180, 265)
    if (first.x >= 25 && first.x <= 45 && /^\d+$/.test(first.str.trim()) && quantityText) {
      current = { position: Number(first.str), quantity: parseItalianNumber(quantityText), text: [], price: null }
      positions.push(current)
      inDescription = true
    } else if (!current) {
      continue // condizioni generali prima della prima posizione
    } else if (row.text.startsWith('Prezzo lordo')) {
      current.price = {
        gross: parseEuro(between(row, 190, 265)),
        base: parseItalianNumber(between(row, 265, 380).split(' ')[0]),
        net: parseEuro(between(row, 380, Infinity)),
      }
    } else if (row.text.startsWith("Richiesta d'acquisto")) {
      inDescription = false
    } else if (inDescription && first.x >= 55 && first.x <= 70) {
      current.text.push(row.text)
    }
  }
  return positions
}

function toLine({ position, quantity, text, price }, errors, warnings) {
  const description = text.join(' ')
  const { gross = NaN, base = NaN, net = NaN } = price || {}
  const unitPrice = Number((gross / base).toFixed(6))
  const label = `Posizione ${position}`

  if (!description) errors.push(`${label}: descrizione non trovata`)
  if (!(quantity > 0)) errors.push(`${label}: quantità non leggibile`)
  if (!Number.isFinite(unitPrice) || !Number.isFinite(net)) {
    errors.push(`${label}: prezzo non leggibile (o valuta diversa da EUR)`)
  } else if (quantity > 0 && Math.abs(quantity * unitPrice - net) > HALF_CENT) {
    errors.push(`${label}: quantità × prezzo fa ${euro(quantity * unitPrice)} €, il documento riporta ${euro(net)} €`)
  } else if (Math.abs(unitPrice * 100 - Math.round(unitPrice * 100)) > 1e-6) {
    warnings.push(`${label}: il prezzo ${String(unitPrice).replace('.', ',')} ha più di due decimali, Odoo potrebbe arrotondarlo`)
  }
  return { position, description, quantity, unitPrice, net }
}

export function parseOda(pages, fileName) {
  const oda = { fileName, number: null, lines: [], total: null, errors: [], warnings: [] }
  const pageRows = pages.map(toRows)
  const allRows = pageRows.flat()

  const numberRow = allRows.find(r => r.text.startsWith('Numero Documento'))
  oda.number = numberRow?.text.match(/\d{6,}/)?.[0] ?? null
  const positions = readPositions(pageRows.flatMap(tableRows))

  if (!oda.number && !positions.length) {
    oda.errors.push('Il file non sembra un OdA ITT')
    return oda
  }
  if (!oda.number) oda.errors.push('Numero documento non trovato')
  const fileNumber = fileName.match(/OdA\s*n?\s*[°º.]?\s*(\d{6,})/i)?.[1]
  if (oda.number && fileNumber && fileNumber !== oda.number) {
    oda.errors.push(`Il nome del file riporta l'OdA ${fileNumber}, il documento l'OdA ${oda.number}`)
  }

  if (!positions.length) oda.errors.push('Nessuna posizione trovata')
  oda.lines = positions.map(p => toLine(p, oda.errors, oda.warnings))

  const totalRow = allRows.find(r => r.text.includes('Valore netto'))
  const total = totalRow ? parseEuro(between(totalRow, 380, Infinity)) : NaN
  if (!Number.isFinite(total)) {
    oda.errors.push('Totale del documento non leggibile')
  } else {
    oda.total = total
    const sum = oda.lines.reduce((acc, l) => acc + l.net, 0)
    if (Number.isFinite(sum) && positions.length && cents(sum) !== cents(total)) {
      oda.errors.push(`Il totale delle posizioni è ${euro(sum)} €, il documento riporta ${euro(total)} €`)
    }
  }
  return oda
}
