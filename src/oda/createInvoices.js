import { buildInvoice, buildIntentCfg } from './invoiceGroups.js'

/**
 * Crea le fatture una alla volta. Il numero avanza solo dopo un esito positivo;
 * se l'esito è incerto (rete, risposta inattesa) si ferma, perché la fattura potrebbe esistere:
 * in quel caso `lastNumber` è null e va riletto da Odoo.
 */
export async function createInvoices(jobs, deps) {
  const { year, odaCfg, intentCfg, getLastNumber, createPlain, createIntent, onResult } = deps
  const response = await getLastNumber()
  let lastNumber = response?.last_number
  if (!Number.isInteger(lastNumber) || lastNumber < 0) {
    throw new Error('Ultimo numero fattura non disponibile: nessuna fattura creata')
  }

  for (const { group, withDeclaration } of jobs) {
    const invoice = buildInvoice(group, { number: lastNumber + 1, year, odaCfg })
    const name = invoice.nome_fattura
    let result
    try {
      const results = withDeclaration
        ? await createIntent([invoice], buildIntentCfg(intentCfg))
        : await createPlain([invoice])
      result = results?.[0]
      if (!result?.stato) throw new Error('Risposta di Odoo non riconosciuta')
    } catch (e) {
      onResult(group.key, { status: 'unknown', name, message: e.message })
      return { lastNumber: null, stopped: true }
    }

    if (result.stato === 'OK') {
      lastNumber++
      onResult(group.key, { status: 'ok', name, moveId: result.move_id, stamp: Boolean(result.bollo_aggiunto) })
    } else {
      onResult(group.key, { status: 'error', name, message: String(result.stato) })
    }
  }
  return { lastNumber, stopped: false }
}
