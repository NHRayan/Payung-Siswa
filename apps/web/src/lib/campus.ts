// Author: Nahid Hasan Rayan (NHR)
// Verified campus facts for UTM Kuala Lumpur (plan section 10). Shown as written; anything not
// verified says "check with the office" instead. Office hours live in officeHours.ts.
import type { OfficeHours } from './officeHours'

const maps = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`

export interface Office {
  id: OfficeHours['id'] | 'iss'
  location: string
  phone: string | null
  phoneLabel: string | null
  email: string | null
  map: string | null
  web: string | null
  /** Message keys under campus.services */
  services: string[]
  hours: [string, string][]
  action: 'book' | 'letter' | 'care' | 'software' | 'society' | null
}

export const OFFICES: Office[] = [
  {
    id: 'utm-international', location: 'Menara Razak, Level 2 (UTMKL Services counter)',
    phone: null, phoneLabel: null, email: 'isckl@utm.my', map: maps('Menara Razak UTM Kuala Lumpur'), web: 'https://international.utm.my/',
    services: ['visa', 'pass', 'passport', 'insurance', 'bank', 'ikad'],
    hours: [['monThu', '9:00–12:45 · 2:00–4:30'], ['fri', '9:00–12:15 · 2:45–4:30'], ['weekend', 'closed']],
    action: 'book',
  },
  {
    id: 'mjiit-office', location: 'MJIIT Building, Level 2',
    phone: '+60322031517', phoneLabel: '+60 3-2203 1517', email: 'mjiit@utm.my', map: maps('MJIIT UTM Kuala Lumpur'), web: 'https://mjiit.utm.my/',
    services: ['letters', 'courses', 'forms'],
    hours: [['monThu', '8:30–1:00 · 2:00–4:00'], ['fri', '8:30–12:30 · 2:30–4:00'], ['weekend', 'closed']],
    action: 'letter',
  },
  {
    id: 'pku', location: '41 Jalan Maktab, Kampung Datuk Keramat, 54000 KL',
    phone: '+60326154457', phoneLabel: '03-2615 4457', email: null, map: 'https://maps.app.goo.gl/P1N26wC1gmkhV7QB6', web: 'https://studentaffairs.utm.my/pusatkesihatan-kl/',
    services: ['doctor', 'pharmacy', 'lab', 'ambulance'],
    hours: [['monFri', '8:00–5:00'], ['weekend', 'closed'], ['emergency', 'emergency24']],
    action: 'care',
  },
  {
    id: 'utmdigital-kl', location: 'Blok PA6 (wheelchair accessible)',
    phone: '+60326154440', phoneLabel: '+60 3-2615 4440', email: null, map: maps('UTMDigital Kuala Lumpur Blok PA6'), web: 'https://digital.utm.my/utmd-kl/',
    services: ['wifi', 'accounts', 'software'],
    hours: [['monFri', '8:00–5:00'], ['weekend', 'closed']],
    action: 'software',
  },
  {
    id: 'iss', location: 'Representatives meet online or on campus',
    phone: null, phoneLabel: null, email: null, map: null, web: null,
    services: ['settling', 'accommodation', 'campusLife'],
    hours: [['any', 'byRep']],
    action: 'society',
  },
  {
    id: 'utmkl-library', location: 'Jalan Sultan Yahya Petra',
    phone: '+60326154301', phoneLabel: '03-2615 4301', email: null, map: maps('UTM Kuala Lumpur Library'), web: null,
    services: ['study'],
    hours: [['monFri', '8:00–10:15 pm'], ['satSun', '8:00–5:00'], ['holidays', 'closed']],
    action: null,
  },
  {
    id: 'menara-razak-library', location: 'Menara Razak, Level 1',
    phone: '+60321805074', phoneLabel: '03-2180 5074', email: null, map: maps('Menara Razak UTM Kuala Lumpur'), web: null,
    services: ['quiet'],
    hours: [['monSat', '8:00–5:00'], ['sunHol', 'closed']],
    action: null,
  },
]

export const EMERGENCY = { number: '999', pkuPhone: '+60326154457', pkuLabel: '03-2615 4457', address: 'UTM Kuala Lumpur, Jalan Sultan Yahya Petra, 54100 Kuala Lumpur' }
export const PKU_FORM = 'https://forms.gle/UkSmfR8zK9o6db9a6'
export const PANEL_SOURCE = 'https://visa.educationmalaysia.gov.my/media/cms_upload/3-List_of_Panel_Hospitals_2025.pdf'

export interface Hospital { name: string; address: string; phone: string; deposit: string | null; group: 'near' | 'general' | 'specialist'; note?: string }

/** Etiqa Family Takaful panel, Kuala Lumpur (EMGS 2025 list). */
export const ETIQA_HOSPITALS: Hospital[] = [
  { name: 'Hospital Pusrawi', address: 'Lot 149, Jalan Tun Razak', phone: '03-2687 5000', deposit: 'RM300', group: 'near' },
  { name: 'KPJ Tawakkal Specialist Hospital', address: '1, Jalan Pahang Barat', phone: '03-4026 7777', deposit: null, group: 'near' },
  { name: 'Hospital Pakar Al-Islam', address: '85, Jalan Raja Abdullah, Kampung Baru', phone: '03-2691 3008', deposit: 'RM1000', group: 'near' },
  { name: 'KPJ Sentosa KL Specialist Hospital', address: '36, Jalan Chemur, Kompleks Damai', phone: '03-4043 7166', deposit: null, group: 'near' },
  { name: 'Damai Service Hospital', address: '109 to 119, Jalan Ipoh', phone: '03-4043 4900', deposit: null, group: 'near' },
  { name: 'Institut Jantung Negara', address: '145, Jalan Tun Razak', phone: '03-2617 8200', deposit: 'RM1000', group: 'near', note: 'heart' },
  { name: 'Tung Shin Hospital', address: '102, Jalan Pudu', phone: '03-2037 2288', deposit: 'RM300', group: 'general' },
  { name: 'Columbia Asia Hospital Setapak', address: '1, Jalan Danau Saujana, off Jalan Genting Klang', phone: '03-4145 9999', deposit: null, group: 'general' },
  { name: 'Pantai Hospital Kuala Lumpur', address: '8, Jalan Bukit Pantai', phone: '03-2296 0888', deposit: 'RM600', group: 'general' },
  { name: 'Sunway Medical Centre Velocity', address: 'Lingkaran SV, Sunway Velocity', phone: '03-9772 9191', deposit: 'RM500', group: 'general' },
  { name: 'Pantai Hospital Ampang', address: 'Jalan Perubatan 1, Pandan Indah', phone: '03-4289 2828', deposit: 'RM300', group: 'general' },
  { name: 'Pantai Hospital Cheras', address: '1, Jalan 1/96A, Taman Cheras Makmur', phone: '03-9145 2888', deposit: 'RM300', group: 'general' },
  { name: 'Alty Orthopaedic Hospital', address: '3A-1 Menara HSC, 187 Jalan Ampang', phone: '03-2712 0866', deposit: 'RM500', group: 'specialist', note: 'bones' },
  { name: 'International Specialist Eye Centre', address: 'Centrepoint South, Mid Valley City', phone: '03-2284 8989', deposit: null, group: 'specialist', note: 'eyes' },
  { name: 'Kuala Lumpur Sports Medicine Centre', address: '7th Floor Wisma Perintis, Damansara Heights', phone: '03-2096 1033', deposit: 'RM300', group: 'specialist', note: 'sports' },
]
export const HKL = { name: 'Hospital Kuala Lumpur', address: 'Jalan Pahang', map: maps('Hospital Kuala Lumpur') }
export const hospitalMap = (name: string) => maps(`${name} Kuala Lumpur`)
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '').replace(/^0/, '+60')}`

export type LinkKind = 'app' | 'portal' | 'form' | 'pdf' | 'guide' | 'web' | 'image'
export interface AcademicLink { key: string; url: string; kind: LinkKind; inApp?: boolean; newStudents?: boolean }
export type AcademicSection = 'semester' | 'forms' | 'guides' | 'software' | 'people'

/** The Academic hub, by type of document. Each section has its own page at /academic/<section>. */
export const ACADEMIC: { section: AcademicSection; links: AcademicLink[] }[] = [
  { section: 'semester', links: [
    { key: 'calendar', kind: 'web', url: 'https://amd.utm.my/academic-calendar/' },
    { key: 'timetable', kind: 'portal', url: 'https://mjiittimetable.utm.my/timetableutm/index.php?option=com_checker&action=student' },
    { key: 'courses', kind: 'pdf', url: 'https://mjiit.utm.my/wp-content/uploads/2026/09/2.-List-of-Course-Offered-1.pdf' },
    { key: 'classLinks', kind: 'web', url: 'https://docs.google.com/spreadsheets/d/1tpvZkJVE2yyEpaZlZtKGpXumiDi69t0n/edit?usp=sharing&ouid=107554364367163267416&rtpof=true&sd=true' },
    { key: 'register', kind: 'portal', url: 'https://my.utm.my/login' },
  ] },
  { section: 'forms', links: [
    { key: 'letter', kind: 'app', url: '/requests/new/letter', inApp: true },
    { key: 'late', kind: 'form', url: 'https://amd.utm.my/amacs/wp-content/uploads/sites/472/2023/10/Borang-Pendaftraran-Kursus.pdf' },
    { key: 'withdraw', kind: 'form', url: 'https://amd.utm.my/amacs/wp-content/uploads/sites/472/2024/03/Course-Withdrawal-Form.pdf' },
    { key: 'credit', kind: 'form', url: 'https://amd.utm.my/wp-content/uploads/sites/460/2025/10/Credit-Transfer.pdf' },
    { key: 'changeProgramme', kind: 'form', url: 'https://amd.utm.my/wp-content/uploads/sites/460/2024/07/UTMAMD06-Change-of-Programme-Bachelor-Degree-Mainstream-FINAL02.pdf' },
    { key: 'changeDetails', kind: 'form', url: 'https://amd.utm.my/wp-content/uploads/sites/460/2025/06/APPLICATION-FOR-CHANGE-OF-STUDENT-DETAILS.pdf' },
    { key: 'gradVerify', kind: 'portal', url: 'https://my.utm.my/login' },
    { key: 'allForms', kind: 'web', url: 'https://amd.utm.my/undergraduate-form/' },
  ] },
  { section: 'guides', links: [
    { key: 'handbook', kind: 'pdf', url: 'https://mjiit.utm.my/wp-content/uploads/2026/10/UG_HANDBOOK_2026_2027_LATEST.pdf' },
    { key: 'howRegister', kind: 'guide', url: 'https://mjiit.utm.my/wp-content/uploads/2026/10/1.-Guideline-for-Course-Registration-v2.pdf' },
    { key: 'howCredit', kind: 'guide', url: 'https://mjiit.utm.my/wp-content/uploads/2024/08/CREDIT-TRANSFER-APPLICATION-PROCESS.pdf' },
    { key: 'howGrad', kind: 'image', url: 'https://mjiit.utm.my/wp-content/uploads/2024/08/Verification-UG-infografik.jpg' },
    { key: 'regulations', kind: 'pdf', url: 'https://mjiit.utm.my/wp-content/uploads/2025/03/TNCAA-2025-Pindaan-Peraturan-Akademik-Program-Sarjana-Muda.pdf' },
    { key: 'newStudent', kind: 'web', url: 'https://admission.utm.my/registrationkit/', newStudents: true },
  ] },
  { section: 'people', links: [
    { key: 'coordinators', kind: 'pdf', url: 'https://mjiit.utm.my/wp-content/uploads/2026/03/LIST-OF-PROGRAMME-COORDINATORS-SEM-2-20252026.Final_-1.pdf' },
    { key: 'workSchedule', kind: 'web', url: 'https://amd.utm.my/work-schedule/' },
  ] },
]
export const ACADEMIC_SECTIONS: AcademicSection[] = ['semester', 'forms', 'guides', 'software', 'people']
/** The four things students open most, shown first. */
export const ACADEMIC_QUICK = ['letter', 'register', 'timetable', 'calendar'] as const
export const SOFTWARE = ['m365', 'adobe', 'matlab', 'spss', 'nvivo', 'endnote', 'abaqus'] as const
export const SOFTWARE_URL = 'https://digital.utm.my/software/'
export const OLDER_HANDBOOKS: [string, string][] = [
  ['2025/2026', 'https://mjiit.utm.my/wp-content/uploads/2025/09/Final-Guideline-Book-UG-20252026.pdf'],
  ['2024/2025', 'https://mjiit.utm.my/wp-content/uploads/2024/11/UG-ACADEMIC-GUIDELINE-UPDATED_11282024_FINAL.pdf'],
  ['2023/2024', 'https://mjiit.utm.my/wp-content/uploads/2024/02/15.2.2024-V4.1-UG-ACADEMIC-GUIDELINE-UPDATED-23-24.pdf'],
  ['2022/2023', 'https://mjiit.utm.my/wp-content/uploads/2024/02/15.2.2024-V4.1-UG-ACADEMIC-GUIDELINE-UPDATED-22-23.pdf'],
]
export const ALL_ACADEMIC_LINKS: AcademicLink[] = ACADEMIC.flatMap((s) => s.links)

/** Add working days (Mon to Fri), ignoring public holidays, which the UI says. */
export function addWorkingDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  let left = n
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1)
    const w = d.getUTCDay()
    if (w !== 0 && w !== 6) left--
  }
  return d.toISOString().slice(0, 10)
}
