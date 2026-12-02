// Author: Nahid Hasan Rayan (NHR)
// Turns the seed data into an idempotent SQL migration. Run: pnpm gen:seed
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  SEED_CONSTANTS, SEED_RULES, SEED_WINDOWS, SEED_CONFLICTS, SEED_OFFICES, SEED_TASKS, SEED_KIT, SEED_FAQ, SEED_SETTINGS,
} from '@payung/contract/seed'

const j = (v: unknown) => `$j$${JSON.stringify(v)}$j$::jsonb`
const t = (v: string | null) => (v === null ? 'null' : `$t$${v}$t$`)
const n = (v: number | null) => (v === null ? 'null' : String(v))
const lines: string[] = ['-- Author: Nahid Hasan Rayan (NHR)', '-- Produced by tools/gen-seed.ts from packages/contract/src/seed.ts. Do not edit by hand.', '']

const ruleData = { constants: SEED_CONSTANTS, rules: SEED_RULES, fineWindows: SEED_WINDOWS, conflicts: SEED_CONFLICTS }
lines.push(`insert into public.rule_sets (version, note, data) values (1, 'seed', ${j(ruleData)}) on conflict (version) do nothing;`)
lines.push(`insert into public.rule_draft (id, data) values (1, ${j(ruleData)}) on conflict (id) do nothing;`)

for (const [k, v] of Object.entries(SEED_SETTINGS)) {
  lines.push(`insert into public.app_settings (key, value) values (${t(k)}, ${j(v)}) on conflict (key) do nothing;`)
}
SEED_OFFICES.forEach((o, i) => lines.push(
  `insert into public.offices (id, name, campus, building, floor, room, lat, lng, maps_url, hours, services, task_keywords, status, sort) values (${t(o.id)}, ${j(o.name)}, ${t(o.campus)}, ${t(o.building)}, ${t(o.floor)}, ${t(o.room)}, ${n(o.lat)}, ${n(o.lng)}, ${t(o.mapsUrl)}, ${o.hours ? j(o.hours) : 'null'}, ${j(o.services)}, ${j(o.taskKeywords)}, ${t(o.status)}, ${i}) on conflict (id) do nothing;`))
SEED_TASKS.forEach((k, i) => lines.push(
  `insert into public.help_tasks (id, title, summary, obligation_type, kit_ids, office_ids, keywords, sort) values (${t(k.id)}, ${j(k.title)}, ${j(k.summary)}, ${t(k.obligationType)}, ${j(k.kitIds)}, ${j(k.officeIds)}, ${j(k.keywords)}, ${i}) on conflict (id) do nothing;`))
for (const k of SEED_KIT) lines.push(
  `insert into public.kit_items (id, category, kind, title, summary, url, source_title, audience, status, track_changes, link_state, synonyms, guide, sort) values (${t(k.id)}, ${t(k.category)}, ${t(k.kind)}, ${j(k.title)}, ${j(k.summary)}, ${t(k.url)}, ${t(k.sourceTitle)}, ${j(k.audience)}, ${t(k.status)}, ${k.trackChanges}, ${t(k.linkState)}, ${j(k.synonyms)}, ${k.guide ? j(k.guide) : 'null'}, ${k.sort}) on conflict (id) do nothing;`)
for (const f of SEED_FAQ) lines.push(
  `insert into public.faq_items (id, topic, question, answer, status, source_title) values (${t(f.id)}, ${j(f.topic)}, ${j(f.question)}, ${f.answer ? j(f.answer) : 'null'}, ${t(f.status)}, ${t(f.sourceTitle)}) on conflict (id) do nothing;`)
lines.push('', `select private.publish_kit('seed') where not exists (select 1 from public.kit_snapshots);`, '')

writeFileSync(join(process.cwd(), 'supabase/migrations/0006_seed_reference.sql'), lines.join('\n'))
console.log('seed migration written')
