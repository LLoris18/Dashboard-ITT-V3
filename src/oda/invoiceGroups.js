/** Raggruppa gli OdA letti in fatture e compone i dati per Odoo. */

/** Copie degli OdA con un errore in più su doppioni e numeri già fatturati nella sessione. */
export function markDuplicates(odas, invoicedNumbers) {
  const seen = new Set()
  return odas.map(oda => {
    const errors = [...oda.errors]
    if (oda.number) {
      if (invoicedNumbers.includes(oda.number)) errors.push(`OdA ${oda.number} già fatturato in questa sessione`)
      else if (seen.has(oda.number)) errors.push(`OdA ${oda.number} già caricato`)
      seen.add(oda.number)
    }
    return { ...oda, errors }
  })
}

function toGroup(odas) {
  const odaNumbers = odas.map(o => o.number)
  return {
    key: odaNumbers.join('+'),
    odaNumbers,
    lines: odas.flatMap(o => o.lines.map(line => ({ ...line, odaNumber: o.number }))),
    total: Math.round(odas.reduce((sum, o) => sum + o.total, 0) * 100) / 100,
  }
}

/** mode: 'single' | 'all' | 'manual'; gli OdA con errori sono esclusi. */
export function groupOdas(odas, mode, manualGroups) {
  const valid = odas
    .filter(o => !o.errors.length)
    .sort((a, b) => a.number.localeCompare(b.number))
  if (!valid.length) return []
  if (mode === 'all') return [toGroup(valid)]

  const merged = mode === 'manual' ? manualGroups : []
  const used = new Set()
  const groups = []
  for (const oda of valid) {
    if (used.has(oda.number)) continue
    const numbers = merged.find(g => g.includes(oda.number)) ?? [oda.number]
    const members = valid.filter(o => numbers.includes(o.number) && !used.has(o.number))
    members.forEach(o => used.add(o.number))
    groups.push(toGroup(members))
  }
  return groups
}

/** Toglie gli OdA dai gruppi manuali; un gruppo rimasto con uno solo si scioglie. */
export function dropFromManual(manualGroups, numbers) {
  return manualGroups
    .map(g => g.filter(n => !numbers.includes(n)))
    .filter(g => g.length > 1)
}

/** Accorpa gli OdA in un nuovo gruppo, togliendoli da quelli precedenti. */
export function mergeManual(manualGroups, numbers) {
  return [...dropFromManual(manualGroups, numbers), [...numbers]]
}

/** Dichiarazione del gruppo: true, false, oppure null se gli OdA non concordano. */
export function declarationOf(group, byOda) {
  const withDeclaration = group.odaNumbers.filter(n => byOda[n]).length
  if (withDeclaration === 0) return false
  return withDeclaration === group.odaNumbers.length ? true : null
}

export function buildInvoice(group, { number, year, odaCfg }) {
  const label = `OdA ${group.odaNumbers.join(', ')}`
  return {
    nome_fattura: `FATT/${year}/${String(number).padStart(4, '0')}/IT`,
    mese_label: label,
    oda_prefix: [...new Set(group.odaNumbers.map(n => n.slice(0, 2)))].join('-'),
    partner_id: odaCfg.partner_id,
    partner_bank_id: odaCfg.partner_bank_id,
    payment_term_id: odaCfg.payment_term_id,
    account_id: odaCfg.account_id || null,
    tax_id: odaCfg.tax_id,
    narration: `${label} — generata automaticamente`,
    lines: group.lines.map(l => ({
      name: l.description.trim(),
      admin_ref: l.odaNumber,
      quantity: l.quantity,
      price_unit: l.unitPrice,
    })),
  }
}

export function buildIntentCfg(cfg) {
  return {
    partner_id: cfg.partner_id,
    partner_bank_id: cfg.partner_bank_id,
    payment_term_id: cfg.payment_term_id,
    fiscal_position_id: cfg.fiscal_position_id,
    declaration_id: cfg.declaration_id,
    nota_dichiarazione: cfg.nota_dichiarazione,
    tax_intent_id: cfg.tax_intent_id,
    account_id: cfg.account_id || null,
    bollo_template_id: cfg.bollo_template_id,
    bollo_tax_id: cfg.bollo_tax_id,
    bollo_soglia: cfg.bollo_soglia,
    bollo_price: cfg.bollo_price,
  }
}
