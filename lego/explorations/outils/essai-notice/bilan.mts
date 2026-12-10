// Bilan d'un essai de lisibilité : node bilan.mts <dossier coulisses> [--md]
// Lit les journaux des postes et sort, par image d'étape : verdict, pièces justes, essais, clarté, avis.
import fs from 'node:fs'
import path from 'node:path'

const dir = process.argv[2]
const rows = fs.readdirSync(path.join(dir, 'postes')).filter((f) => f.endsWith('.journal.jsonl'))
  .flatMap((f) => fs.readFileSync(path.join(dir, 'postes', f), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)))
  .sort((a, b) => a.step - b.step || (a.part ?? '').localeCompare(b.part ?? ''))
const ok = rows.filter((r) => r.ok).length
const sum = (f: (r: any) => number) => rows.reduce((s, r) => s + f(r), 0)
console.log(`${rows.length} images validées : ${ok} justes, ${rows.length - ok} fausses. Pièces à leur place : ${sum((r) => r.right)} sur ${sum((r) => r.total)}.`)
console.log(`Clarté moyenne ${(sum((r) => r.clarity) / Math.max(1, rows.length)).toFixed(1)} sur 5, ${(sum((r) => r.tries) / Math.max(1, rows.length)).toFixed(1)} essai(s) par image en moyenne.\n`)
for (const r of rows) {
  console.log(`Étape ${r.step}${r.part ?? ''} — ${r.ok ? 'JUSTE' : `FAUX (${r.right}/${r.total})`} — clarté ${r.clarity} — ${r.tries} essai(s)`)
  console.log(`  Avis : ${r.note}`)
  if (r.after) console.log(`  Après coup : ${r.after}`)
  if (!r.ok) console.log(`  Posé : ${r.wrong.join(' ; ') || '—'}\n  Attendu : ${r.missed.join(' ; ') || '—'}`)
}
