// Author: Nahid Hasan Rayan (NHR)
// The facts Ask NHR may use. Each one is a verified statement from an official page (plan
// section 10). Both the offline engine and the AI read only these; anything else is
// "check with the office". Dates are never written here: the engine computes them.
import { SOURCES } from '../renewal'

export type Intent =
  | 'renewal' | 'documents' | 'fees' | 'submit' | 'collect' | 'travel'
  | 'insurance' | 'letters' | 'offices' | 'medical' | 'emergency' | 'academic' | 'software' | 'library'
  | 'passport' | 'hospital' | 'app' | 'reminders' | 'requests' | 'privacy' | 'account' | 'care'

export const INTENTS: Intent[] = ['renewal', 'documents', 'fees', 'submit', 'collect', 'travel', 'insurance', 'letters', 'offices',
  'medical', 'emergency', 'academic', 'software', 'library', 'passport', 'hospital', 'app', 'reminders', 'requests', 'privacy', 'account', 'care']

export interface Fact {
  id: string
  title: string
  text: string
  /** Official page, or null when the fact has no single page to link. */
  url: string | null
  intents: Intent[]
  keywords: string[]
  /** fact: an official statement. guide: how Payung itself works. answer: written by an admin. */
  kind?: 'fact' | 'guide' | 'answer'
  /** Example questions this item answers. Learned from the review queue for admin answers. */
  phrases?: string[]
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
    text: 'Your own faculty issues student status and attendance letters. MJIIT students use the MJIIT Google Form; letters are ready in 3 working days at the MJIIT Building Level 2, +60 3-2203 1517. FAI students email the FAI undergraduate academic office at fai-acad-ug@utm.my (Level 7, Menara Razak, +60 3-4819 9080); FAI does not publish a processing time, so ask early. In Payung, New request then Request a verification letter prepares either one. Never type your passport number anywhere except the official form.',
    keywords: ['letter', 'letters', 'verification', 'attendance', 'status', 'mjiit', 'fai', 'form', 'confirmation', 'academic office'],
  },
  {
    id: 'fai-office', title: 'FAI Academic Office', url: 'https://fai.utm.my/contact/', intents: ['offices', 'letters', 'academic'],
    text: 'Faculty of Artificial Intelligence (FAI) academic office: Level 7, Menara Razak (Razak Tower), UTM Kuala Lumpur. Phone +60 3-4819 9080. Undergraduate academic email fai-acad-ug@utm.my, general fai@utm.my. FAI does not publish counter hours, so call or email first.',
    keywords: ['fai', 'faculty of artificial intelligence', 'artificial intelligence', 'ai faculty', 'industrial design', 'razak tower', 'menara razak', 'level 7', 'academic office'],
  },
  {
    id: 'mjiit-care', title: 'MJIIT Care: complaints, concerns and suggestions', url: null, intents: ['care'],
    text: 'MJIIT Care is MJIIT\'s dedicated email channel for complaints, concerns and suggestions: mjiitcare@utm.my. In Payung, New request then Raise a concern helps you write a clear email (what happened, where, when, what would help) and opens it in your email app. Payung does not send or keep it. For danger or urgent help, call 999 instead.',
    keywords: ['mjiit care', 'mjiitcare', 'complaint', 'complain', 'concern', 'suggestion', 'feedback', 'report', 'problem', 'issue', 'broken', 'aduan', 'cadangan'],
  },
  {
    id: 'fai-care', title: 'FAI feedback and enquiries', url: 'https://fai.utm.my/contact/', intents: ['care'],
    text: 'FAI students raise complaints, concerns and suggestions through the FAI Feedback & Enquiries form at fai.utm.my/contact or by email to fai@utm.my. In Payung, New request then Raise a concern prepares the email for you and links the form.',
    keywords: ['fai', 'complaint', 'complain', 'concern', 'suggestion', 'feedback', 'enquiry', 'report', 'problem', 'issue', 'aduan', 'cadangan'],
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
    keywords: ['library', 'study', 'books', 'quiet', 'read', 'hours', 'open', 'perpustakaan'],
  },
  {
    id: 'academic-myutm', title: 'Registration slip and results', url: SOURCES.myutm, intents: ['academic', 'documents'],
    text: 'Download the registration slip and latest results from MyUTM (my.utm.my). Both go into the renewal checklist.',
    keywords: ['myutm', 'results', 'slip', 'registration', 'transcript', 'grades', 'exam'],
  },
]

// More official statements from the plan's verified sources (section 10).
const EXTRA: Fact[] = [
  {
    id: 'passport-validity', title: 'Passport validity for renewal', url: SOURCES.renewal, intents: ['passport', 'renewal', 'documents'],
    text: 'For the UTM submission your passport must be valid for more than 18 months and have more than 7 blank pages. If it does not, sort out the passport first and ask UTM International (isckl@utm.my) how to go ahead.',
    keywords: ['passport', 'valid', 'validity', 'months', 'blank', 'pages', 'expire', 'expiring', 'new passport', 'embassy'],
    phrases: ['my passport expires soon', 'how long must my passport be valid', 'not enough blank pages'],
  },
  {
    id: 'utm-vs-emgs', title: 'UTM and EMGS lists differ', url: SOURCES.emgsDocs, intents: ['documents', 'passport'],
    text: 'UTM asks for copies of every passport page, while the EMGS general guidance lists fewer pages. Follow the UTM checklist, because UTM checks what you hand in at the counter.',
    keywords: ['emgs', 'every page', 'all pages', 'which pages', 'different', 'conflict', 'biodata'],
    phrases: ['do I copy all passport pages', 'emgs says only biodata page'],
  },
  {
    id: 'utmi-services', title: 'What UTM International handles', url: SOURCES.counterHours, intents: ['offices', 'renewal', 'insurance'],
    text: 'UTM International (the UTMKL Services counter, Menara Razak Level 2) handles visa and student pass matters, passport collection, medical insurance, bank account letters and the i-Kad. Student services are at Level 2, not the Level 8 reception.',
    keywords: ['utm international', 'utmi', 'bank', 'bank letter', 'who handles', 'level 8', 'level 2', 'isckl'],
    phrases: ['where do I get a bank account letter', 'which office handles visa'],
  },
  {
    id: 'panel-hospital-visit', title: 'Going to a panel hospital', url: 'https://visa.educationmalaysia.gov.my/media/cms_upload/3-List_of_Panel_Hospitals_2025.pdf', intents: ['hospital', 'insurance', 'medical'],
    text: 'Bring your passport, i-Kad or student pass and your insurance card. Tell the counter you have international student insurance. The hospital may ask for a deposit for items the insurance does not cover. Keep every receipt, and ask UTM International if a claim is refused. Your insurer is on your EMGS insurance letter.',
    keywords: ['hospital', 'panel', 'deposit', 'claim', 'receipt', 'admitted', 'cashless', 'insurance card', 'guarantee letter'],
    phrases: ['what do I bring to the hospital', 'will insurance pay the hospital'],
  },
  {
    id: 'panel-near-campus', title: 'Etiqa panel hospitals near campus', url: 'https://visa.educationmalaysia.gov.my/media/cms_upload/3-List_of_Panel_Hospitals_2025.pdf', intents: ['hospital', 'medical'],
    text: 'Etiqa panel hospitals near campus include Hospital Pusrawi on Jalan Tun Razak (03-2687 5000), KPJ Tawakkal on Jalan Pahang Barat (03-4026 7777) and KPJ Sentosa KL on Jalan Chemur (03-4043 7166). The Medical page lists every panel hospital with its deposit.',
    keywords: ['nearest hospital', 'near campus', 'pusrawi', 'tawakkal', 'sentosa', 'kpj', 'etiqa', 'which hospital'],
    phrases: ['which hospital is near campus', 'nearest panel hospital'],
  },
  {
    id: 'course-registration', title: 'Registering for courses', url: 'https://mjiit.utm.my/wp-content/uploads/2026/10/1.-Guideline-for-Course-Registration-v2.pdf', intents: ['academic'],
    text: 'Register for courses in MyUTM (my.utm.my). MJIIT publishes a course registration guide and the list of courses offered; both are on the Academic page. Late registration uses the AMD late course registration form.',
    keywords: ['register', 'registration', 'course', 'courses', 'subject', 'add course', 'late registration', 'enrol', 'enroll'],
    phrases: ['how do I register for courses', 'I missed course registration'],
  },
  {
    id: 'academic-forms', title: 'Academic forms', url: 'https://amd.utm.my/undergraduate-form/', intents: ['academic'],
    text: 'Forms to withdraw from a course, transfer credits, change programme or change your student details are on the UTM AMD undergraduate forms page. The Academic page in Payung links each one directly.',
    keywords: ['withdraw', 'drop', 'credit transfer', 'transfer credits', 'change programme', 'change program', 'change details', 'form', 'forms'],
    phrases: ['how do I drop a course', 'how do I transfer credits'],
  },
  {
    id: 'calendar-timetable', title: 'Calendar, timetable and handbook', url: 'https://amd.utm.my/academic-calendar/', intents: ['academic'],
    text: 'The academic calendar is on the UTM AMD site and your timetable is on the MJIIT timetable checker. The 2026/2027 MJIIT undergraduate handbook explains programme rules. All three are linked on the Academic page.',
    keywords: ['calendar', 'timetable', 'schedule', 'semester', 'handbook', 'holiday', 'break', 'exam week', 'class'],
    phrases: ['when does the semester start', 'where is my timetable'],
  },
  {
    id: 'pku-form', title: 'PKU medical protection form', url: 'https://forms.gle/UkSmfR8zK9o6db9a6', intents: ['medical'],
    text: 'PKU, the UTM KL health centre, has a medical protection form for students, linked from the PKU page and the Medical page in Payung.',
    keywords: ['medical protection', 'pku form', 'health form', 'medical form'],
  },
]
FACTS.push(...EXTRA)
for (const f of FACTS) f.kind ??= 'fact'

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
  '/requests': 'My requests',
  '/me/settings': 'Settings',
  '/feedback': 'Send feedback',
}
