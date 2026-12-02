// Author: Nahid Hasan Rayan (NHR)
import { RuleSetSchema, KitSnapshotSchema, CONTRACT_VERSION, LOCALES, RTL_LOCALES, type Config, type RuleSet, type KitSnapshot, type Office, type HelpTask, type FaqItem, type KnowledgePack } from '@payung/contract'
import { sql } from './sql'
import { env } from './env'
import { getSettings } from './settings'

type Row = Record<string, any>

export async function getRuleSet(): Promise<RuleSet | null> {
  const [r] = await sql()<Row[]>`select version, published_at, note, data from public.rule_sets order by version desc limit 1`
  if (!r) return null
  return RuleSetSchema.parse({ version: r.version, publishedAt: new Date(r.published_at).toISOString(), note: r.note, ...r.data })
}
export async function getKit(): Promise<KitSnapshot | null> {
  const [r] = await sql()<Row[]>`select version, published_at, snapshot from public.kit_snapshots order by version desc limit 1`
  if (!r) return null
  return KitSnapshotSchema.parse({ version: r.version, publishedAt: new Date(r.published_at).toISOString(), items: r.snapshot.items })
}
export async function getOffices(): Promise<Office[]> {
  const rows = await sql()<Row[]>`select * from public.offices order by sort, id`
  return rows.map((o) => ({ id: o.id, name: o.name, campus: o.campus, building: o.building, floor: o.floor, room: o.room, lat: o.lat, lng: o.lng,
    mapsUrl: o.maps_url, hours: o.hours, services: o.services, taskKeywords: o.task_keywords, status: o.status }))
}
export async function getTasks(): Promise<HelpTask[]> {
  const rows = await sql()<Row[]>`select * from public.help_tasks order by sort, id`
  return rows.map((t) => ({ id: t.id, title: t.title, summary: t.summary, obligationType: t.obligation_type, kitIds: t.kit_ids, officeIds: t.office_ids, keywords: t.keywords }))
}
export async function getFaq(): Promise<FaqItem[]> {
  const rows = await sql()<Row[]>`select * from public.faq_items order by id`
  return rows.map((f) => ({ id: f.id, topic: f.topic, question: f.question, answer: f.answer, status: f.status, sourceTitle: f.source_title }))
}
export async function getSources(): Promise<KnowledgePack> {
  const [rs, kit, offices, tasks, faq] = await Promise.all([getRuleSet(), getKit(), getOffices(), getTasks(), getFaq()])
  return { ruleSetVersion: rs?.version ?? null, kitVersion: kit?.version ?? null, rules: rs?.rules ?? [], kit: kit?.items ?? [], offices, tasks, faq }
}
export async function getConfig(): Promise<Config> {
  const [s, rs, kit] = await Promise.all([getSettings(), getRuleSet(), getKit()])
  return { contractVersion: CONTRACT_VERSION, releaseSha: env().RELEASE_SHA, accountsRequired: s.accounts_required, maintenance: s.maintenance,
    telemetryEnabled: s.telemetry_enabled, assistantMode: s.assistant_mode, locales: [...LOCALES], rtlLocales: [...RTL_LOCALES],
    ruleSetVersion: rs?.version ?? null, kitVersion: kit?.version ?? null, privacyVersion: s.privacy_version, flags: s.flags }
}
