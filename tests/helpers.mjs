import fs from 'node:fs'

export const NUMBERS = ['4700000001', '4700000002', '4700000003', '4700000004']
export const loadPages = n =>
  JSON.parse(fs.readFileSync(new URL(`./fixtures/oda/${n}.json`, import.meta.url), 'utf8'))
export const fileName = n => `OdA n° ${n} da ITT ITALIA srl.pdf`
