// Author: Nahid Hasan Rayan (NHR)
// The facts Ask NHR may use. Each one is a verified statement from an official page (plan
// section 10). Both the offline engine and the AI read only these; anything else is
// "check with the office". Dates are never written here: the engine computes them.
import { SOURCES } from '../renewal'

export type Intent =
  | 'renewal' | 'documents' | 'fees' | 'submit' | 'collect' | 'travel'
  | 'insurance' | 'letters' | 'offices' | 'medical' | 'emergency' | 'academic' | 'software' | 'library'

export interface Fact {
  id: string
  title: string
  text: string
  /** Official page, or null when the fact has no single page to link. */
  url: string | null
  intents: Intent[]
  keywords: string[]
}

const PKU_URL = 'https://studentaffairs.utm.my/pusatkesihatan-kl/'

export const FACTS: Fact[] = [
  {
    id: 'renewal-window', title: 'When to renew the student pass', url: SOURCES.renewal, intents: ['renewal', 'submit'],
    text: 'Start preparing 3 months before the student pass expires and submit by 2 months before. Apply more than 1.5 months (45 days) before expiry, or the RM154 Special Pass applies. Processing takes at least 2 months.',
    keywords: ['renew', 'renewal', 'apply', 'deadline', 'when', 'expire', 'expiry', 'special', 'pass', 'late', 'visa', 'extend'],
  },
  {
    id: 'renewal-checklist', title: 'Renewal checklist (UTM submission)', url: SOURCES.renewal, intents: ['documents', 'renewal'],
    text: 'Bring: copies of all passport pages (passport valid more than 18 months with more than 7 blank pages); 2 photos with a white background and dark clothes; the student verification letter and the attendance letter (attendance above 80% for taught programmes); the registration slip and latest results from MyUTM; and the RM30 admin fee receipt.',
    keywords: ['bring', 'documents', 'checklist', 'need', 'prepare', 'photo', 'photos', 'copies', 'copy', 'pages', 'blank', 'results', 'slip', 'requirements'],
  },
  {
    id: 'renewal-fees', title: 'Renewal fees', url: SOURCES.renewal, intents: ['fees', 'renewal'],
    text: 'Pay the RM30 admin fee at payhub.utm.my and keep the email receipt. The EMGS visa fee is paid after EMGS sends its invoice; the amount is on the invoice.',
    keywords: ['fee', 'fees', 'pay', 'payment', 'cost', 'price', 'how much', 'payhub', 'invoice', 'emgs', 'money'],
  },
  {
    id: 'renewal-counter', title: 'Where to submit', url: SOURCES.counterHours, intents: ['submit', 'offices', 'renewal'],
    text: 'Submit at the UTMKL Services counter (UTM International), Menara Razak Level 2. Open Monday to Thursday 9:00 to 12:45 and 2:00 to 4:30, Friday 9:00 to 12:15 and 2:45 to 4:30. Email isckl@utm.my.',
    keywords: ['submit', 'where', 'counter', 'menara', 'razak', 'utm international', 'utmi', 'hand in', 'office', 'hours', 'open'],
  },
  {
    id: 'passport-return', title: 'Getting the passport back', url: SOURCES.collection, intents: ['collect', 'travel'],
    text: 'The passport is returned 4 to 6 weeks after submission. The i-Kad follows 3 to 4 weeks after the endorsement. Collect at the UTM International counter.',
    keywords: ['passport', 'back', 'collect', 'collection', 'return', 'how long', 'weeks', 'ikad', 'i-kad', 'endorsement', 'sticker'],
  },
  {
    id: 'travel-during-renewal', title: 'Travel while renewing', url: SOURCES.collection, intents: ['travel'],
    text: 'While the renewal is processing, the passport stays with the office for 4 to 6 weeks, so plan trips after you collect it. Payung has no verified rule on travel during processing: ask UTM International (isckl@utm.my) before booking.',
    keywords: ['travel', 'trip', 'home', 'fly', 'flight', 'leave', 'abroad', 'holiday', 'go back', 'country', 'outside malaysia'],
  },
  {
    id: 'insurance-ikad', title: 'Insurance and i-Kad', url: SOURCES.insurance, intents: ['insurance'],
    text: 'Medical insurance and the i-Kad renew every year through EMGS. The EMGS insurers are Etiqa Family Takaful, Great Eastern Takaful and The Pacific Insurance. Keep insurance valid past your submission date.',
    keywords: ['insurance', 'insurer', 'etiqa', 'great eastern', 'pacific', 'ikad', 'i-kad', 'card', 'cover', 'policy', 'panel'],
  },
  {
    id: 'letters', title: 'Verification and attendance letters', url: SOURCES.letterForm, intents: ['letters', 'documents'],
    text: 'The MJIIT Academic Office issues student status and attendance letters. Request them with the MJIIT Google Form; they are ready in 3 working days. Type your passport number into the form only. MJIIT Building Level 2, +60 3-2203 1517.',
    keywords: ['letter', 'letters', 'verification', 'attendance', 'status', 'mjiit', 'form', 'confirmation', 'academic office'],
  },
  {
    id: 'mjiit-office', title: 'MJIIT Academic Office hours', url: 'https://mjiit.utm.my/', intents: ['offices', 'letters', 'academic'],
    text: 'MJIIT Academic Office, MJIIT Building Level 2. Counter Monday to Thursday 8:30 to 1:00 and 2:00 to 4:00, Friday 8:30 to 12:30 and 2:30 to 4:00. Phone +60 3-2203 1517.',
    keywords: ['mjiit', 'academic', 'office', 'hours', 'open', 'phone', 'course', 'courses'],
  },
  {
    id: 'pku', title: 'PKU health centre', url: PKU_URL, intents: ['medical', 'offices'],
    text: 'The PKU health centre is at 41 Jalan Maktab. Open Monday to Friday 8:00 to 5:00, closed weekends and public holidays; emergency care 24 hours for selected cases. Phone 03-2615 4457.',
    keywords: ['sick', 'doctor', 'clinic', 'pku', 'health', 'medical', 'fever', 'ill', 'medicine', 'pharmacy', 'hospital', 'unwell'],
  },
  {
    id: 'emergency', title: 'Emergency', url: PKU_URL, intents: ['emergency', 'medical'],
    text: 'In an emergency call 999. For urgent care on campus call PKU on 03-2615 4457. Hospital Kuala Lumpur on Jalan Pahang is the nearest general hospital.',
    keywords: ['emergency', 'urgent', 'ambulance', '999', 'accident', 'bleeding', 'chest', 'danger', 'police', 'help now'],
  },
  {
    id: 'digital', title: 'UTMDigital KL and free software', url: 'https://digital.utm.my/software/', intents: ['software', 'offices'],
    text: 'UTMDigital KL is at Blok PA6, Monday to Friday 8:00 to 5:00, +60 3-2615 4440. With a UTM email you get Microsoft 365, Adobe Express, MATLAB, SPSS, NVivo, EndNote and Simulia Abaqus free at digital.utm.my/software.',
    keywords: ['wifi', 'software', 'microsoft', 'office 365', 'matlab', 'spss', 'adobe', 'account', 'password', 'digital', 'internet', 'laptop'],
  },
  {
    id: 'libraries', title: 'Libraries', url: null, intents: ['library'],
    text: 'UTM KL Library: Monday to Friday 8:00 to 10:15 pm, Saturday and Sunday 8:00 to 5:00, 03-2615 4301. Menara Razak Library, Level 1: Monday to Saturday 8:00 to 5:00, 03-2180 5074.',
    keywords: ['library', 'study', 'books', 'quiet', 'read'],
  },
  {
    id: 'academic-myutm', title: 'Registration slip and results', url: SOURCES.myutm, intents: ['academic', 'documents'],
    text: 'Download the registration slip and latest results from MyUTM (my.utm.my). Both go into the renewal checklist.',
    keywords: ['myutm', 'results', 'slip', 'registration', 'transcript', 'grades', 'exam'],
  },
]

export const FACT_BY_ID = new Map(FACTS.map((f) => [f.id, f]))

/** In-app pages the assistant may point to. Anything else in a reply is dropped. */
export const APP_ROUTES: Record<string, string> = {
  '/plan': 'Open my journey',
  '/plan/ready': 'Counter checklist',
  '/documents': 'My documents',
  '/offices': 'Offices and hours',
  '/medical': 'Medical help',
  '/medical/now': 'Care now',
  '/requests/new': 'Ask a person',
  '/requests/new/letter': 'Request a letter',
  '/academic': 'Academic links',
}
