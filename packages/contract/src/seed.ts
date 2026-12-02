// Author: Nahid Hasan Rayan (NHR)
// Single source for seed data. tools/gen-seed.ts turns this into SQL and tools/gen-examples.ts into JSON examples.
// Every rule, window, office and kit item below starts as needs_verification. The owner verifies and publishes.
import type { Rule, FineWindow, Conflict, RuleConstants, RuleSet } from './rules'
import type { Office, HelpTask, FaqItem } from './offices'
import { mapsSearchUrl } from './offices'
import type { KitItem } from './kit'
import { CONTRACT_VERSION } from './version'

export const SEED_PUBLISHED_AT = '2026-12-01T00:00:00.000Z'

export const SEED_CONSTANTS: RuleConstants = {
  applyByDays: 50,
  passportWarnMonths: 18,
  insuranceWindow: { fromDays: 90, toDays: 21 },
  cannotRenewBelowDays: -90,
  staleAfterDays: 30,
  handInCandidates: [50, 90],
}

const unverified = { status: 'needs_verification' as const, source: null, verifiedAt: null }

export const SEED_RULES: Rule[] = [
  { id: 'R01', ...unverified,
    title: { en: 'Apply at least 50 days before the pass expires', ms: 'Mohon sekurang-kurangnya 50 hari sebelum pas tamat tempoh', 'zh-Hans': '须在准证到期前至少50天申请', ar: 'قدّم الطلب قبل 50 يومًا على الأقل من انتهاء صلاحية تصريح الطالب' },
    summary: { en: 'The apply-by date is the expiry date minus 50 days.' } },
  { id: 'R02', ...unverified,
    title: { en: 'Late renewal fine bands', ms: 'Kadar denda pembaharuan lewat', 'zh-Hans': '逾期续签罚款档位', ar: 'شرائح غرامة التجديد المتأخر' },
    summary: { en: 'The fine depends on how many days before expiry you apply.' } },
  { id: 'R03', ...unverified,
    title: { en: 'Compound for the latest renewal band', ms: 'Kompaun untuk kategori pembaharuan paling lewat', 'zh-Hans': '最晚续签档位的罚金（Compound）', ar: 'غرامة التسوية (Compound) لأحدث شريحة تجديد' },
    summary: { en: 'The latest band adds a compound amount on top of the fine.' } },
  { id: 'R04', ...unverified,
    title: { en: 'Passport hand-in point during EMGS processing', ms: 'Waktu serahan pasport semasa proses EMGS', 'zh-Hans': 'EMGS处理期间的护照递交时点', ar: 'موعد تسليم جواز السفر أثناء معالجة EMGS' },
    summary: { en: 'Two thresholds are in circulation (50% and 90% progress). Ask the office.' } },
  { id: 'R05', ...unverified,
    title: { en: 'Medical check-up timing', ms: 'Masa pemeriksaan kesihatan', 'zh-Hans': '体检时间', ar: 'موعد الفحص الطبي' },
    summary: { en: 'No confirmed timing rule yet.' } },
  { id: 'R06', ...unverified,
    title: { en: 'Passport should have at least 18 months of validity', ms: 'Pasport perlu sah sekurang-kurangnya 18 bulan', 'zh-Hans': '护照有效期应至少剩18个月', ar: 'يجب أن يكون جواز السفر صالحًا 18 شهرًا على الأقل' },
    summary: { en: 'You are warned when less than 18 months remain.' } },
  { id: 'R07', ...unverified,
    title: { en: 'Insurance and i-Kad renewal window: 90 to 21 days before expiry', ms: 'Tempoh pembaharuan insurans dan i-Kad: 90 hingga 21 hari sebelum tamat', 'zh-Hans': '保险与i-Kad续期窗口：到期前90至21天', ar: 'فترة تجديد التأمين وبطاقة i-Kad: من 90 إلى 21 يومًا قبل الانتهاء' },
    summary: { en: 'Renew inside this window.' } },
  { id: 'R08', ...unverified,
    title: { en: 'A pass expired for more than 90 days cannot be renewed', ms: 'Pas yang tamat lebih 90 hari tidak boleh diperbaharui', 'zh-Hans': '过期超过90天的准证无法续签', ar: 'لا يمكن تجديد التصريح بعد مرور أكثر من 90 يومًا على انتهائه' },
    summary: { en: 'Contact the office. Needs verification.' } },
]

const fw = (id: string, band: FineWindow['band'], minDays: number, maxDays: number | null, fineMyr: number,
  c: [number, number] | null = null): FineWindow => ({
  id, band, minDays, maxDays, fineMyr,
  compoundMinMyr: c ? c[0] : null, compoundMaxMyr: c ? c[1] : null, ruleId: 'R02', status: 'needs_verification',
})
export const SEED_WINDOWS: FineWindow[] = [
  fw('FW0', 'none', 50, null, 0),
  fw('FW1', 'w5_7', 35, 49, 50),
  fw('FW2', 'w2_4', 14, 28, 100),
  fw('FW3', 'w0_2', 0, 14, 150, [1020, 1100]),
]

const open = (id: string, en: string, affects: string[]): Conflict => ({ id, title: { en }, status: 'open', affects })
export const SEED_CONFLICTS: Conflict[] = [
  open('C1', 'The compound amount for the latest band is a range, RM1,020 to RM1,100', ['FW3', 'R03']),
  open('C2', 'Passport hand-in is quoted at both 50% and 90% EMGS progress', ['R04']),
  open('C3', 'No fine window covers 29 to 34 days before expiry', ['GAP']),
  open('C4', 'Two fine windows both match 14 days before expiry', ['OVERLAP']),
  open('C5', 'No confirmed rule for medical check-up timing', ['R05']),
  open('C6', 'The 90 day cannot-renew limit is not yet confirmed', ['R08']),
]

export const SEED_RULESET: RuleSet = {
  version: 1, publishedAt: SEED_PUBLISHED_AT, note: 'seed', constants: SEED_CONSTANTS,
  rules: SEED_RULES, fineWindows: SEED_WINDOWS, conflicts: SEED_CONFLICTS,
}

export const SEED_OFFICES: Office[] = [
  { id: 'mjiit-office', name: { en: 'MJIIT General Office', ms: 'Pejabat Am MJIIT', 'zh-Hans': 'MJIIT综合办公室', ar: 'المكتب العام لـ MJIIT' },
    campus: 'UTM Kuala Lumpur', building: 'MJIIT Building', floor: '2', room: null, lat: null, lng: null,
    mapsUrl: mapsSearchUrl('MJIIT UTM Kuala Lumpur'), hours: null,
    services: [{ en: 'Student pass renewal questions' }, { en: 'Passport hand-in guidance' }, { en: 'General student enquiries' }],
    taskKeywords: ['renew_student_pass', 'general_enquiry'], status: 'needs_verification' },
  { id: 'intl-student-support', name: { en: 'International Student Support (to confirm)', ms: 'Sokongan Pelajar Antarabangsa (untuk disahkan)', 'zh-Hans': '国际学生支持（待确认）', ar: 'دعم الطلاب الدوليين (بانتظار التأكيد)' },
    campus: 'UTM Kuala Lumpur', building: null, floor: null, room: null, lat: null, lng: null,
    mapsUrl: mapsSearchUrl('UTM Kuala Lumpur international student'), hours: null,
    services: [{ en: 'Visa and pass support' }], taskKeywords: ['renew_student_pass', 'renew_ikad'], status: 'needs_verification' },
  { id: 'student-affairs', name: { en: 'Student Affairs (to confirm)', ms: 'Hal Ehwal Pelajar (untuk disahkan)', 'zh-Hans': '学生事务处（待确认）', ar: 'شؤون الطلاب (بانتظار التأكيد)' },
    campus: 'UTM Kuala Lumpur', building: null, floor: null, room: null, lat: null, lng: null,
    mapsUrl: mapsSearchUrl('UTM Kuala Lumpur student affairs'), hours: null,
    services: [{ en: 'Welfare and general support' }], taskKeywords: ['general_enquiry'], status: 'needs_verification' },
  { id: 'health-insurance-desk', name: { en: 'Health and Insurance Desk (to confirm)', ms: 'Kaunter Kesihatan dan Insurans (untuk disahkan)', 'zh-Hans': '健康与保险柜台（待确认）', ar: 'مكتب الصحة والتأمين (بانتظار التأكيد)' },
    campus: 'UTM Kuala Lumpur', building: null, floor: null, room: null, lat: null, lng: null,
    mapsUrl: mapsSearchUrl('UTM Kuala Lumpur health centre'), hours: null,
    services: [{ en: 'Insurance questions' }, { en: 'Medical check-up guidance' }], taskKeywords: ['renew_insurance', 'medical_checkup'], status: 'needs_verification' },
]

export const SEED_TASKS: HelpTask[] = [
  { id: 'renew_student_pass', title: { en: 'Renew my student pass', ms: 'Perbaharui pas pelajar', 'zh-Hans': '续签学生准证', ar: 'تجديد تصريح الطالب' },
    summary: { en: 'Dates, fine bands and the steps to follow.' }, obligationType: 'student_pass',
    kitIds: ['guide-student-pass-renewal'], officeIds: ['mjiit-office', 'intl-student-support'], keywords: ['student pass', 'emgs', 'visa', 'renew'] },
  { id: 'renew_passport', title: { en: 'Check my passport validity', ms: 'Semak kesahan pasport', 'zh-Hans': '检查护照有效期', ar: 'التحقق من صلاحية جواز السفر' },
    summary: { en: 'You are warned when less than 18 months remain.' }, obligationType: 'passport',
    kitIds: ['guide-passport-insurance'], officeIds: ['intl-student-support'], keywords: ['passport', 'validity'] },
  { id: 'renew_insurance', title: { en: 'Renew my insurance', ms: 'Perbaharui insurans', 'zh-Hans': '续保', ar: 'تجديد التأمين' },
    summary: { en: 'Renew between 90 and 21 days before expiry.' }, obligationType: 'insurance',
    kitIds: ['guide-passport-insurance'], officeIds: ['health-insurance-desk'], keywords: ['insurance'] },
  { id: 'renew_ikad', title: { en: 'Renew my i-Kad', ms: 'Perbaharui i-Kad', 'zh-Hans': '续期i-Kad', ar: 'تجديد بطاقة i-Kad' },
    summary: { en: 'Renew between 90 and 21 days before expiry.' }, obligationType: 'ikad',
    kitIds: [], officeIds: ['intl-student-support'], keywords: ['ikad', 'i-kad'] },
  { id: 'medical_checkup', title: { en: 'Plan my medical check-up', ms: 'Rancang pemeriksaan kesihatan', 'zh-Hans': '安排体检', ar: 'التخطيط للفحص الطبي' },
    summary: { en: 'Timing is not confirmed yet.' }, obligationType: 'medical_checkup',
    kitIds: [], officeIds: ['health-insurance-desk'], keywords: ['medical', 'check-up'] },
  { id: 'general_enquiry', title: { en: 'Ask the office', ms: 'Tanya pejabat', 'zh-Hans': '咨询办公室', ar: 'اسأل المكتب' },
    summary: { en: 'Find who to ask and where they are.' }, obligationType: null,
    kitIds: ['link-mjiit-undergraduate'], officeIds: ['mjiit-office', 'student-affairs'], keywords: ['help', 'office', 'contact'] },
]

const step = (key: string, en: string, ms: string, zh: string, ar: string, body: string) => ({
  key, title: { en, ms, 'zh-Hans': zh, ar }, body: { en: body },
})

const GUIDE1 = [
  step('check_expiry', 'Check your student pass expiry date', 'Semak tarikh tamat pas pelajar', '查看学生准证到期日', 'تحقق من تاريخ انتهاء تصريح الطالب', 'Add the pass to the app so it can count the days for you.'),
  step('apply_by', 'Mark your apply-by date (50 days before expiry)', 'Tandakan tarikh akhir memohon (50 hari sebelum tamat)', '标记最迟申请日（到期前50天）', 'حدّد آخر موعد للتقديم (قبل 50 يومًا من الانتهاء)', 'The app shows the date. Apply on or before it to avoid any fine.'),
  step('passport_validity', 'Confirm passport validity (18 months)', 'Pastikan pasport sah (18 bulan)', '确认护照有效期（18个月）', 'تأكد من صلاحية جواز السفر (18 شهرًا)', 'You are warned when less than 18 months remain.'),
  step('insurance', 'Confirm your insurance is valid', 'Pastikan insurans masih sah', '确认保险仍然有效', 'تأكد من سريان التأمين', 'Renew insurance in its own 90 to 21 day window.'),
  step('medical', 'Book the medical check-up', 'Tempah pemeriksaan kesihatan', '预约体检', 'احجز الفحص الطبي', 'Timing is not confirmed. Ask the office what applies to you.'),
  step('documents', 'Gather the documents the MJIIT office asks for', 'Sediakan dokumen yang diminta pejabat MJIIT', '准备MJIIT办公室要求的文件', 'جهّز المستندات التي يطلبها مكتب MJIIT', 'Ask the office for the current checklist.'),
  step('office_visit', 'Visit the MJIIT office, Level 2', 'Pergi ke pejabat MJIIT, Aras 2', '前往MJIIT办公室（二楼）', 'توجّه إلى مكتب MJIIT في الطابق الثاني', 'The office is on the second floor of the MJIIT building.'),
  step('submit', 'Submit the renewal application', 'Hantar permohonan pembaharuan', '提交续签申请', 'قدّم طلب التجديد', 'Keep a copy of every receipt.'),
  step('track', 'Track the EMGS progress', 'Jejak kemajuan EMGS', '跟踪EMGS进度', 'تابع تقدّم EMGS', 'Note the percentage in the app.'),
  step('hand_in', 'Hand in your passport when the office confirms', 'Serahkan pasport apabila pejabat mengesahkan', '办公室确认后递交护照', 'سلّم جواز السفر عندما يؤكد المكتب ذلك', 'The 50% and 90% points are both quoted, so wait for the office to confirm.'),
  step('collect', 'Collect your passport and new pass', 'Ambil pasport dan pas baharu', '领取护照和新准证', 'استلم جواز السفر والتصريح الجديد', 'Check the new expiry date on the pass.'),
  step('update', 'Update your records in the app', 'Kemas kini rekod anda dalam aplikasi', '在应用中更新记录', 'حدّث سجلاتك في التطبيق', 'Enter the new expiry date.'),
]
const g2 = (key: string, en: string, body: string) => ({ key, title: { en }, body: { en: body } })
const GUIDE2 = [
  g2('passport_check', 'Check passport expiry', 'Warn level is under 18 months.'),
  g2('passport_renew', 'Start passport renewal with your embassy', 'Follow your embassy instructions.'),
  g2('insurance_check', 'Check insurance expiry', 'Window is 90 to 21 days before expiry.'),
  g2('insurance_renew', 'Renew the insurance', 'Keep the policy document.'),
  g2('ikad_check', 'Check i-Kad expiry', 'Window is 90 to 21 days before expiry.'),
  g2('record', 'Update the dates in the app', 'Enter the new expiry dates.'),
]

const kit = (o: Partial<KitItem> & Pick<KitItem, 'id' | 'category' | 'kind' | 'title' | 'summary' | 'url' | 'sourceTitle' | 'sort'>): KitItem => ({
  audience: {}, status: 'needs_verification', trackChanges: false, linkState: 'unchecked', synonyms: {}, guide: null, ...o,
})

export const SEED_KIT: KitItem[] = [
  kit({ id: 'guide-student-pass-renewal', category: 'student_pass', kind: 'guide', sort: 1,
    title: { en: 'Student pass renewal, step by step', ms: 'Pembaharuan pas pelajar, langkah demi langkah', 'zh-Hans': '学生准证续签分步指南', ar: 'تجديد تصريح الطالب خطوة بخطوة' },
    summary: { en: 'Twelve steps from checking the date to updating your records.' },
    url: 'https://mjiit.utm.my/undergraduate/', sourceTitle: 'MJIIT undergraduate page', guide: { steps: GUIDE1 },
    synonyms: { en: ['visa', 'emgs', 'renewal'], ar: ['تأشيرة', 'تجديد', 'اقامة'], 'zh-Hans': ['签证', '续签', '准证'] } }),
  kit({ id: 'guide-passport-insurance', category: 'documents', kind: 'guide', status: 'draft', sort: 2,
    title: { en: 'Passport, insurance and i-Kad', ms: 'Pasport, insurans dan i-Kad', 'zh-Hans': '护照、保险与i-Kad', ar: 'جواز السفر والتأمين وبطاقة i-Kad' },
    summary: { en: 'Draft guide for the other documents you need to keep valid.' },
    url: 'https://mjiit.utm.my/undergraduate/', sourceTitle: 'MJIIT undergraduate page', guide: { steps: GUIDE2 } }),
  kit({ id: 'link-mjiit-undergraduate', category: 'academic', kind: 'link', sort: 3, trackChanges: true,
    title: { en: 'MJIIT undergraduate information', ms: 'Maklumat prasiswazah MJIIT', 'zh-Hans': 'MJIIT本科信息', ar: 'معلومات المرحلة الجامعية في MJIIT' },
    summary: { en: 'The official page the student kit is based on.' },
    url: 'https://mjiit.utm.my/undergraduate/', sourceTitle: 'MJIIT undergraduate page',
    synonyms: { en: ['undergraduate', 'programme', 'student kit'], ar: ['طالب', 'جامعي'], 'zh-Hans': ['本科', '学生'] } }),
  kit({ id: 'link-mjiit-home', category: 'academic', kind: 'link', sort: 4,
    title: { en: 'MJIIT home page', ms: 'Laman utama MJIIT', 'zh-Hans': 'MJIIT主页', ar: 'الصفحة الرئيسية لـ MJIIT' },
    summary: { en: 'News and contacts from the institute.' }, url: 'https://mjiit.utm.my/', sourceTitle: 'MJIIT website' }),
  kit({ id: 'link-utm-home', category: 'university', kind: 'link', sort: 5,
    title: { en: 'UTM home page', ms: 'Laman utama UTM', 'zh-Hans': 'UTM主页', ar: 'الصفحة الرئيسية لـ UTM' },
    summary: { en: 'University-wide notices.' }, url: 'https://www.utm.my/', sourceTitle: 'UTM website' }),
  kit({ id: 'link-utm-international', category: 'university', kind: 'link', sort: 6,
    title: { en: 'UTM international students (to confirm)', ms: 'Pelajar antarabangsa UTM (untuk disahkan)', 'zh-Hans': 'UTM国际学生（待确认）', ar: 'الطلاب الدوليون في UTM (بانتظار التأكيد)' },
    summary: { en: 'The link is unconfirmed. The weekly link check will flag it if it is broken.' },
    url: 'https://international.utm.my/', sourceTitle: 'UTM international (to verify)' }),
]

export const SEED_FAQ: FaqItem[] = [
  ['faq-apply-by', 'When must I apply to renew?', 'Bilakah saya perlu memohon pembaharuan?', '我什么时候必须申请续签？', 'متى يجب أن أقدّم طلب التجديد؟'],
  ['faq-fine', 'How much is the late fine?', 'Berapakah denda lewat?', '逾期罚款是多少？', 'كم تبلغ غرامة التأخير؟'],
  ['faq-passport', 'When should I renew my passport?', 'Bila perlu saya perbaharui pasport?', '我应该何时更换护照？', 'متى يجب أن أجدّد جواز السفر؟'],
  ['faq-handin', 'When do I hand in my passport?', 'Bila saya perlu serahkan pasport?', '我什么时候递交护照？', 'متى أسلّم جواز السفر؟'],
  ['faq-office', 'Where is the MJIIT office?', 'Di manakah pejabat MJIIT?', 'MJIIT办公室在哪里？', 'أين يقع مكتب MJIIT؟'],
  ['faq-expired', 'What if my pass already expired?', 'Bagaimana jika pas saya sudah tamat?', '如果我的准证已过期怎么办？', 'ماذا لو انتهى تصريحي بالفعل؟'],
].map(([id, en, ms, zh, ar]) => ({
  id: id as string, topic: { en: en as string, ms: ms as string, 'zh-Hans': zh as string, ar: ar as string },
  question: { en: en as string, ms: ms as string, 'zh-Hans': zh as string, ar: ar as string },
  answer: null, status: 'draft' as const, sourceTitle: null,
}))

export const SEED_SETTINGS: Record<string, unknown> = {
  telemetry_enabled: true, accounts_required: false, maintenance: false, assistant_mode: 'lite',
  email_daily_budget: 250, privacy_version: '2026-12-01',
  flags: { assistant: true, reminders: false, kit: true, contact: true },
}
export { CONTRACT_VERSION }
