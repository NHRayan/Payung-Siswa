// Author: Nahid Hasan Rayan (NHR)
// How Payung itself works. These describe the app's own features, so they need no official
// source; they are shown as "Payung guide". Keep them in step with the screens they describe.
import { FEATURES } from '@/lib/features'
import type { Fact } from './facts'

const g = (f: Omit<Fact, 'url' | 'kind'>): Fact => ({ ...f, url: null, kind: 'guide' })

export const GUIDE: Fact[] = [
  g({
    id: 'app-faculties', title: 'Payung for MJIIT and FAI students', intents: ['app', 'academic'],
    text: 'Payung serves international students at UTM Kuala Lumpur in MJIIT and in the Faculty of Artificial Intelligence (FAI). Your faculty follows from the programme in your profile (Settings, then Edit). It decides your Academic links, which academic office handles your letters, and where concerns go: MJIIT Care for MJIIT, FAI Feedback & Enquiries for FAI.',
    keywords: ['faculty', 'fai', 'mjiit', 'artificial intelligence', 'industrial design', 'change programme', 'my faculty'],
    phrases: ['can fai students use payung', 'how do I change my faculty', 'is payung only for mjiit'],
  }),
  g({
    id: 'app-concern', title: 'Raising a concern in Payung', intents: ['app', 'care'],
    text: 'Go to New request, then Raise a concern, complaint or suggestion (also on Offices). Choose what it is and what it is about, add a short subject, where and when, what happened and what would help. Payung shows the email, then opens it in your email app addressed to your faculty channel (MJIIT Care or FAI Feedback & Enquiries). Payung does not send or keep it, and can remind you to follow up after 7 working days.',
    keywords: ['raise a concern', 'complaint', 'complain', 'suggestion', 'report a problem', 'mjiit care', 'feedback to faculty'],
    phrases: ['how do I make a complaint', 'how do I contact mjiit care', 'where do I report a broken aircon'],
  }),
  g({
    id: 'app-ask-nhr', title: 'What NHR can do', intents: ['app'],
    text: 'NHR answers from checked facts about your student pass, documents, fees, offices, health care, academic links and how Payung works. It works out your own renewal dates from the expiry you saved. Longer "why" or "what if" questions get an AI explanation built only from those facts. When NHR is not sure, tap "Ask a person" and the right office replies.',
    keywords: ['nhr', 'assistant', 'who are you', 'what can you do', 'help', 'ai', 'chatbot', 'bot'],
    phrases: ['what can you do', 'who are you', 'how does ask nhr work'],
  }),
  g({
    id: 'app-documents', title: 'Adding your documents', intents: ['app', 'documents'],
    text: 'Open Documents and choose Scan or Type dates for your student pass, passport, medical insurance and i-Kad. A scan is read on your phone and the photo is deleted straight after; Payung keeps only the document type, the expiry date and, for the passport, the blank pages left. You can edit a date any time.',
    keywords: ['add document', 'scan', 'type dates', 'upload', 'expiry date', 'edit date', 'documents page', 'save my pass', 'camera'],
    phrases: ['how do I add my student pass', 'how do I scan my passport', 'where do I enter my expiry date'],
  }),
  g({
    id: 'app-roadmap', title: 'Your roadmap and journey', intents: ['app', 'renewal'],
    text: 'Once your student pass expiry is saved, Payung builds your roadmap: start preparing 3 months before expiry, submit by 2 months before, and the last day before the RM154 Special Pass is 45 days before. My journey lists the 10 renewal steps in order; tick each one as you finish it and Home shows the next step.',
    keywords: ['roadmap', 'journey', 'steps', 'next step', 'mark done', 'tick', 'progress', 'plan', 'home'],
    phrases: ['how does the roadmap work', 'how do I mark a step done', 'what is my next step'],
  }),
  g({
    id: 'app-ready', title: 'Ready to submit checklist', intents: ['app', 'documents', 'submit'],
    text: 'Ready to submit (from My journey) lists what goes in your folder in counter order: original passport, copies of every page, two photos, the verification and attendance letters, the registration slip, latest results and the RM30 receipt. Tick items as you pack them and print the list if you like.',
    keywords: ['ready to submit', 'folder', 'counter order', 'print checklist', 'pack'],
    phrases: ['am I ready to submit', 'print my checklist'],
  }),
  g({
    id: 'app-reminders', title: 'Reminders on your phone', intents: ['app', 'reminders'],
    text: 'Turn on reminders in Settings, under Reminders. Payung then notifies this phone even when the app is closed: when to start, two days before submit-by, three days before the last day, and 30 days before any document expires. Use "Send a test" to check it works. On an iPhone, first add Payung to the Home Screen (Share, then Add to Home Screen), open it from there, then turn reminders on.',
    keywords: ['reminder', 'reminders', 'notification', 'notifications', 'notify', 'alert', 'push', 'remind me', 'iphone', 'test notification'],
    phrases: ['how do I get reminders', 'notifications are not working', 'remind me before my pass expires'],
  }),
  g({
    id: 'app-requests', title: 'Making a request', intents: ['app', 'requests'],
    text: FEATURES.officeVisits
      ? 'Tap New request and choose: visit UTM International (15 minutes, in person), talk to an International Student Society representative (20 minutes, online or on campus), ask a question in writing (reply in 1 to 2 working days), request a verification letter, or raise a concern with your faculty. Before sending you see exactly what is shared. Follow every request in Requests.'
      : 'Tap New request and choose: talk to an International Student Society representative (20 minutes, online or on campus), ask a question in writing (reply in 1 to 2 working days), request a verification letter, or raise a concern with your faculty. Booking a visit to UTM International through Payung is not available yet: walk in during counter hours (see Offices) or email isckl@utm.my. Before sending you see exactly what is shared. Follow every request in Requests.',
    keywords: ['book', 'booking', 'appointment', 'visit', 'request', 'new request', 'society', 'representative', 'talk to someone', 'ask a person', 'ask a question'],
    phrases: ['how do I book an appointment', 'can I talk to someone', 'how do I contact utm international'],
  }),
  g({
    id: 'app-request-status', title: 'What request statuses mean', intents: ['app', 'requests'],
    text: '"Requested" means the office has your request but has not confirmed a time yet; it usually answers within 1 working day. "Confirmed" means the time is booked. "Your reply needed" means the office asked you something: open the request and answer. Every status comes from the office itself.',
    keywords: ['status', 'requested', 'confirmed', 'pending', 'waiting', 'no reply', 'not confirmed', 'my request', 'declined'],
    phrases: ['my appointment is still requested', 'why is my request not confirmed'],
  }),
  g({
    id: 'app-letter', title: 'Requesting a verification letter in Payung', intents: ['app', 'letters'],
    text: 'Go to New request, then Request a verification letter. Pick the letters (student status, attendance), the purpose and who it is for. Payung fills your details and opens your faculty route: the official MJIIT form for MJIIT students (copy each answer across, submit it, then tell Payung you sent it, and it tracks the 3 working days), or a ready email to the FAI academic office for FAI students.',
    keywords: ['request letter', 'letter in payung', 'track letter', 'mjiit form', 'bank letter', 'embassy letter'],
    phrases: ['how do I request a letter in payung', 'where is my letter'],
  }),
  g({
    id: 'app-offices', title: 'Offices page', intents: ['app', 'offices'],
    text: 'Offices shows each office with its hours and whether it is open right now in Kuala Lumpur time, plus buttons to call, email or get directions. It includes UTM International, the MJIIT and FAI academic offices (your own faculty first), PKU, UTMDigital and the libraries.',
    keywords: ['offices page', 'open now', 'directions', 'map', 'call', 'is it open'],
    phrases: ['is utm international open now', 'how do I get to menara razak'],
  }),
  g({
    id: 'app-medical', title: 'Medical help and Care now', intents: ['app', 'medical'],
    text: 'Medical lists PKU, what to bring to a panel hospital and the Etiqa panel hospitals with deposits. Care now walks you through it step by step: if anyone is in danger it shows 999 and the campus address to read out; otherwise it checks whether PKU is open and, if not, suggests panel hospitals near you.',
    keywords: ['care now', 'medical page', 'where to go', 'at night', 'tonight', 'weekend', 'after hours', 'clinic closed', 'pku closed'],
    phrases: ['I am sick at night', 'clinic is closed where do I go'],
  }),
  g({
    id: 'app-academic', title: 'Academic page', intents: ['app', 'academic'],
    text: 'Academic collects the semester links (calendar, timetable, courses offered, class links), forms (late registration, withdrawal, credit transfer, change of programme or details), the handbooks, free software with your UTM email and the programme coordinators.',
    keywords: ['academic page', 'links', 'coordinator', 'handbook', 'class links', 'free software'],
    phrases: ['who is my programme coordinator', 'where are the academic forms'],
  }),
  g({
    id: 'app-privacy', title: 'Your privacy in Payung', intents: ['app', 'privacy'],
    text: 'Document photos never leave your phone. Before a question reaches the AI, Payung removes names, matric numbers, emails, phone numbers and exact dates. Questions are kept without your name to improve answers, and you can turn that off in Settings. NHR remembers your past topics only if you turn on "Remember my conversations". Download your data from Settings any time.',
    keywords: ['privacy', 'private', 'data', 'safe', 'secure', 'who sees', 'stored', 'delete my data', 'download my data', 'personal data', 'remember'],
    phrases: ['is my data safe', 'does the ai see my passport', 'what do you store about me'],
  }),
  g({
    id: 'app-account', title: 'Account, password and language', intents: ['app', 'account'],
    text: 'Change your password, language and profile in Settings. If you forgot your password, use "Forgot password" on the sign-in page; it shows how to contact the Payung admin, who can give you a temporary password. Sign out from Settings too.',
    keywords: ['password', 'forgot', 'reset', 'sign in', 'login', 'log in', 'account', 'language', 'change name', 'matric', 'profile', 'sign out', 'logout'],
    phrases: ['I forgot my password', 'how do I change the language', 'how do I change my matric number'],
  }),
  g({
    id: 'app-offline', title: 'Using Payung offline', intents: ['app'],
    text: 'Payung keeps your dates and checklist on your phone, so they open without internet. NHR still answers from checked facts when offline. You can install Payung on your phone from the browser menu (Add to Home Screen) for quicker access.',
    keywords: ['offline', 'no internet', 'install', 'app store', 'download app', 'home screen'],
    phrases: ['is there an app', 'does it work without internet'],
  }),
  g({
    id: 'app-feedback', title: 'Sending feedback', intents: ['app'],
    text: 'Use Send feedback (in Settings or the menu) to report something wrong, share an idea or say what you liked. The team reads every message and can reply by email if you ask.',
    keywords: ['feedback', 'report', 'bug', 'wrong information', 'suggestion', 'idea', 'complain'],
    phrases: ['how do I report a bug', 'the information is wrong'],
  }),
]
