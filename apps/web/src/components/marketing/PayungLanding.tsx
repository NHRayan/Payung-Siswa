// Author: Nahid Hasan Rayan (NHR)
'use client'

import { useEffect, useState } from 'react'
import { Link } from '@/i18n/navigation'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Compass,
  FileText,
  Globe2,
  LockKeyhole,
  Map,
  Menu,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Umbrella,
  X,
  type LucideIcon,
} from 'lucide-react'
import { ShaderAnimation } from '@/components/ui/shader-lines'
import styles from '@/styles/payung-landing.module.css'

type LandingLocale = 'en' | 'ms' | 'zh-Hans' | 'ar'
type PreviewView = 'overview' | 'documents' | 'appointments'

type PreviewPanel = {
  eyebrow: string
  title: string
  body: string
  statLabel: string
  statValue: string
  metaLabel: string
  metaValue: string
}

type LandingCopy = {
  nav: {
    platform: string
    journey: string
    support: string
    open: string
    openMenu: string
    closeMenu: string
    language: string
  }
  hero: {
    eyebrow: string
    lineOne: string
    lineTwo: string
    tagline: string
    body: string
    primary: string
    secondary: string
    note: string
    scroll: string
    proof: string[]
  }
  demo: {
    sample: string
    greeting: string
    intro: string
    onTrack: string
    tabs: Record<PreviewView, string>
    views: Record<PreviewView, PreviewPanel>
    progressTitle: string
    progressBody: string
    reminderTitle: string
    reminderBody: string
    nextLabel: string
  }
  ticker: string[]
  story: {
    eyebrow: string
    title: string
    body: string
    noteTitle: string
    noteBody: string
    points: string[]
  }
  features: {
    eyebrow: string
    title: string
    body: string
    items: { tag: string; title: string; body: string }[]
  }
  steps: {
    eyebrow: string
    title: string
    body: string
    items: { number: string; title: string; body: string }[]
  }
  support: {
    eyebrow: string
    title: string
    body: string
    privacyTitle: string
    privacyBody: string
    clarityTitle: string
    clarityBody: string
  }
  closing: {
    eyebrow: string
    title: string
    body: string
    primary: string
    secondary: string
  }
  footer: {
    tagline: string
    platform: string
    privacy: string
    terms: string
    copyright: string
    developer: string
    backTop: string
  }
}

const COPY: Record<LandingLocale, LandingCopy> = {
  en: {
    nav: {
      platform: 'The platform', journey: 'How it works', support: 'Student support',
      open: 'Open workspace', openMenu: 'Open navigation', closeMenu: 'Close navigation', language: 'Language',
    },
    hero: {
      eyebrow: 'A clearer way to navigate student life',
      lineOne: 'Payung Siswa.', lineTwo: 'Under one roof.',
      tagline: 'Your student journey, made clearer.',
      body: 'Bring your next steps, documents and student support into one focused, easy-to-follow space.',
      primary: 'Find your next step', secondary: 'Explore the platform',
      note: 'Made for students. Designed to make the details feel lighter.',
      scroll: 'Scroll to explore',
      proof: ['Know what comes next', 'Keep important details together', 'Find support when it matters'],
    },
    demo: {
      sample: 'A sample student workspace', greeting: 'Good morning, Amira.',
      intro: 'Here is what matters for your journey right now.', onTrack: 'Your space, in order',
      tabs: { overview: 'Overview', documents: 'Documents', appointments: 'Appointments' },
      views: {
        overview: { eyebrow: 'Your next step', title: 'Review your student checklist', body: 'A clear view of what is ready and what deserves your attention next.', statLabel: 'Journey status', statValue: 'In progress', metaLabel: 'Next action', metaValue: 'Review checklist' },
        documents: { eyebrow: 'Your documents', title: 'Keep every important file close', body: 'See the documents you have prepared and the items that still need attention.', statLabel: 'Document space', statValue: 'Organised', metaLabel: 'Next action', metaValue: 'Check requirements' },
        appointments: { eyebrow: 'Your appointments', title: 'Know what is coming up', body: 'Keep planned conversations and support sessions visible in one place.', statLabel: 'Your schedule', statValue: 'Up to date', metaLabel: 'Next action', metaValue: 'View appointments' },
      },
      progressTitle: 'Your journey, at a glance', progressBody: 'A simpler picture of what is happening next.',
      reminderTitle: 'A useful reminder', reminderBody: 'Small steps are easier when they are all in one place.', nextLabel: 'Your next move',
    },
    ticker: ['A clearer next step', 'Documents in one place', 'Support within reach', 'A calmer student journey'],
    story: {
      eyebrow: 'Less searching. More moving forward.',
      title: 'Student life is already full. Your tools should make it feel simpler.',
      body: 'Payung Siswa brings the practical parts of your student journey into a focused workspace, so you can spend less energy figuring out where things are and more time getting where you want to go.',
      noteTitle: 'One place to regain your bearings.',
      noteBody: 'A practical starting point for the dates, documents and conversations that matter.',
      points: ['A single view of what needs your attention', 'Useful details without the noise', 'A clear route back to the right support'],
    },
    features: {
      eyebrow: 'A workspace built around real student needs',
      title: 'Everything has a place. Every next step has a direction.',
      body: 'A connected set of tools for the details that shape your student experience.',
      items: [
        { tag: '01 / PLAN', title: 'See what comes next', body: 'Keep important dates, milestones and practical next steps visible, without piecing them together yourself.' },
        { tag: '02 / DOCUMENTS', title: 'Keep the essentials together', body: 'A more organised place to review your document checklist and understand what still needs attention.' },
        { tag: '03 / APPOINTMENTS', title: 'Stay ready for the conversation', body: 'Keep appointments and planned support sessions easier to find and easier to follow up.' },
        { tag: '04 / SUPPORT', title: 'Find the right help', body: 'Reach helpful guidance and student support without getting lost in the process.' },
      ],
    },
    steps: {
      eyebrow: 'A simpler way through', title: 'From “what now?” to “I’ve got this.”',
      body: 'Start with what is happening today. Payung helps make the next action easier to see.',
      items: [
        { number: '01', title: 'Get your bearings', body: 'See the important details of your student journey in one focused space.' },
        { number: '02', title: 'Understand the next step', body: 'Review what is ready, what is pending and what deserves your attention.' },
        { number: '03', title: 'Move forward with confidence', body: 'Use clear information and accessible support to keep things moving.' },
      ],
    },
    support: {
      eyebrow: 'Thoughtful by design', title: 'Clarity is a kind of support.',
      body: 'A student platform should help you feel more in control, not give you another system to manage.',
      privacyTitle: 'Your information deserves care', privacyBody: 'The workspace is designed around purposeful student information and clear, understandable experiences.',
      clarityTitle: 'No unnecessary complexity', clarityBody: 'A focused interface keeps the essentials visible and the next action easy to understand.',
    },
    closing: {
      eyebrow: 'Make room for what matters', title: 'A little more clarity can change the whole journey.',
      body: 'Bring your student essentials together and take the next step with a clearer view.',
      primary: 'Open your workspace', secondary: 'See the platform',
    },
    footer: {
      tagline: 'A clearer way through student life.', platform: 'Platform', privacy: 'Privacy', terms: 'Terms',
      copyright: '© {year} Payung Siswa. All rights reserved.', developer: 'Designed and developed by Nahid Hasan Rayan.', backTop: 'Back to top',
    },
  },
  ms: {
    nav: {
      platform: 'Platform', journey: 'Cara ia berfungsi', support: 'Sokongan pelajar',
      open: 'Buka ruang kerja', openMenu: 'Buka navigasi', closeMenu: 'Tutup navigasi', language: 'Bahasa',
    },
    hero: {
      eyebrow: 'Cara yang lebih jelas untuk mengurus kehidupan pelajar',
      lineOne: 'Payung Siswa.', lineTwo: 'Di satu tempat.',
      tagline: 'Perjalanan pelajar anda, lebih jelas.',
      body: 'Satukan langkah seterusnya, dokumen dan sokongan pelajar dalam satu ruang yang fokus dan mudah diikuti.',
      primary: 'Lihat langkah seterusnya', secondary: 'Terokai platform',
      note: 'Dibina untuk pelajar. Direka supaya urusan terasa lebih mudah.',
      scroll: 'Tatal untuk meneroka',
      proof: ['Ketahui perkara seterusnya', 'Satukan maklumat penting', 'Dapatkan sokongan apabila perlu'],
    },
    demo: {
      sample: 'Contoh ruang kerja pelajar', greeting: 'Selamat pagi, Amira.',
      intro: 'Ini perkara yang penting untuk perjalanan anda sekarang.', onTrack: 'Ruang anda, lebih teratur',
      tabs: { overview: 'Ringkasan', documents: 'Dokumen', appointments: 'Temu janji' },
      views: {
        overview: { eyebrow: 'Langkah seterusnya', title: 'Semak senarai semak pelajar', body: 'Lihat perkara yang sudah tersedia dan perkara yang perlu diberi perhatian seterusnya.', statLabel: 'Status perjalanan', statValue: 'Sedang berjalan', metaLabel: 'Tindakan seterusnya', metaValue: 'Semak senarai' },
        documents: { eyebrow: 'Dokumen anda', title: 'Simpan semua fail penting bersama', body: 'Lihat dokumen yang telah disediakan dan perkara yang masih memerlukan tindakan.', statLabel: 'Ruang dokumen', statValue: 'Tersusun', metaLabel: 'Tindakan seterusnya', metaValue: 'Semak keperluan' },
        appointments: { eyebrow: 'Temu janji anda', title: 'Ketahui perkara yang akan datang', body: 'Pastikan perbualan dan sesi sokongan yang dirancang mudah dilihat.', statLabel: 'Jadual anda', statValue: 'Terkini', metaLabel: 'Tindakan seterusnya', metaValue: 'Lihat temu janji' },
      },
      progressTitle: 'Perjalanan anda sepintas lalu', progressBody: 'Gambaran lebih mudah tentang perkara seterusnya.',
      reminderTitle: 'Peringatan berguna', reminderBody: 'Langkah kecil lebih mudah diurus apabila semuanya berada di satu tempat.',
      nextLabel: 'Langkah anda seterusnya',
    },
    ticker: ['Langkah seterusnya lebih jelas', 'Dokumen di satu tempat', 'Sokongan lebih mudah dicapai', 'Perjalanan pelajar lebih teratur'],
    story: {
      eyebrow: 'Kurang mencari. Lebih banyak bergerak ke hadapan.',
      title: 'Kehidupan pelajar sudah cukup sibuk. Alat anda sepatutnya memudahkannya.',
      body: 'Payung Siswa menghimpunkan urusan praktikal perjalanan pelajar dalam satu ruang kerja yang teratur, supaya anda kurang membuang masa mencari maklumat dan lebih fokus mencapai matlamat.',
      noteTitle: 'Satu tempat untuk kembali teratur.',
      noteBody: 'Titik permulaan praktikal untuk tarikh, dokumen dan urusan penting anda.',
      points: ['Satu paparan untuk perkara yang memerlukan perhatian', 'Maklumat berguna tanpa gangguan', 'Laluan jelas untuk mendapatkan sokongan'],
    },
    features: {
      eyebrow: 'Ruang kerja berdasarkan keperluan sebenar pelajar',
      title: 'Setiap perkara ada tempat. Setiap langkah ada arah.',
      body: 'Gabungan alat untuk mengurus perkara penting dalam pengalaman sebagai pelajar.',
      items: [
        { tag: '01 / PERANCANGAN', title: 'Lihat perkara seterusnya', body: 'Pastikan tarikh penting, pencapaian dan tindakan praktikal sentiasa mudah dilihat.' },
        { tag: '02 / DOKUMEN', title: 'Satukan perkara penting', body: 'Semak senarai dokumen dengan lebih tersusun dan kenal pasti perkara yang masih perlu diurus.' },
        { tag: '03 / TEMU JANJI', title: 'Bersedia untuk pertemuan', body: 'Cari temu janji dan sesi sokongan yang dirancang dengan lebih mudah.' },
        { tag: '04 / SOKONGAN', title: 'Dapatkan bantuan yang sesuai', body: 'Akses panduan dan sokongan pelajar tanpa tersesat dalam proses.' },
      ],
    },
    steps: {
      eyebrow: 'Cara yang lebih mudah', title: 'Daripada “apa seterusnya?” kepada “saya boleh uruskan.”',
      body: 'Mulakan dengan perkara yang berlaku hari ini. Payung membantu menjelaskan tindakan seterusnya.',
      items: [
        { number: '01', title: 'Fahami kedudukan anda', body: 'Lihat maklumat penting perjalanan pelajar dalam satu ruang yang fokus.' },
        { number: '02', title: 'Fahami langkah seterusnya', body: 'Semak perkara yang sudah tersedia, masih tertangguh dan perlu diberi perhatian.' },
        { number: '03', title: 'Teruskan dengan yakin', body: 'Gunakan maklumat yang jelas dan sokongan yang mudah dicapai.' },
      ],
    },
    support: {
      eyebrow: 'Direka dengan teliti', title: 'Kejelasan juga satu bentuk sokongan.',
      body: 'Platform pelajar sepatutnya membantu anda berasa lebih terkawal, bukan menambah satu lagi sistem untuk diurus.',
      privacyTitle: 'Maklumat anda wajar dijaga', privacyBody: 'Ruang kerja ini direka berdasarkan maklumat pelajar yang relevan dan pengalaman yang mudah difahami.',
      clarityTitle: 'Tanpa kerumitan yang tidak perlu', clarityBody: 'Antara muka yang fokus memastikan perkara penting jelas dan tindakan seterusnya mudah difahami.',
    },
    closing: {
      eyebrow: 'Berikan ruang kepada perkara yang penting', title: 'Sedikit kejelasan boleh mengubah seluruh perjalanan.',
      body: 'Satukan keperluan pelajar anda dan teruskan langkah seterusnya dengan lebih yakin.',
      primary: 'Buka ruang kerja', secondary: 'Lihat platform',
    },
    footer: {
      tagline: 'Cara yang lebih jelas untuk menjalani kehidupan pelajar.', platform: 'Platform', privacy: 'Privasi', terms: 'Terma',
      copyright: '© {year} Payung Siswa. Hak cipta terpelihara.', developer: 'Direka dan dibangunkan oleh Nahid Hasan Rayan.', backTop: 'Kembali ke atas',
    },
  },
  'zh-Hans': {
    nav: {
      platform: '平台功能', journey: '使用方式', support: '学生支持',
      open: '进入工作台', openMenu: '打开导航', closeMenu: '关闭导航', language: '语言',
    },
    hero: {
      eyebrow: '让学生生活更清晰、更有条理',
      lineOne: 'Payung Siswa.', lineTwo: '尽在一处。',
      tagline: '让你的学生旅程更清晰。',
      body: '把下一步、文件和学生支持整合到一个专注、易于使用的空间。',
      primary: '查看下一步', secondary: '了解平台',
      note: '为学生而打造，让繁杂事务变得轻松。',
      scroll: '向下探索',
      proof: ['清楚知道接下来要做什么', '集中管理重要信息', '需要时及时获得支持'],
    },
    demo: {
      sample: '学生工作台示例', greeting: '早上好，Amira。',
      intro: '以下是你当前学生旅程中的重要事项。', onTrack: '让一切井然有序',
      tabs: { overview: '总览', documents: '文件', appointments: '预约' },
      views: {
        overview: { eyebrow: '下一步', title: '查看学生事项清单', body: '清楚了解哪些事项已准备好，以及接下来需要关注什么。', statLabel: '旅程状态', statValue: '进行中', metaLabel: '下一项操作', metaValue: '查看清单' },
        documents: { eyebrow: '你的文件', title: '重要文件集中管理', body: '查看已准备的文件，以及仍需处理的项目。', statLabel: '文件空间', statValue: '井然有序', metaLabel: '下一项操作', metaValue: '查看要求' },
        appointments: { eyebrow: '你的预约', title: '提前了解即将发生的事', body: '让已安排的沟通和支持服务清晰可见。', statLabel: '你的日程', statValue: '已更新', metaLabel: '下一项操作', metaValue: '查看预约' },
      },
      progressTitle: '一览你的学生旅程', progressBody: '更轻松地了解接下来会发生什么。',
      reminderTitle: '贴心提醒', reminderBody: '当所有事项集中在一处，小步骤也更容易完成。',
      nextLabel: '你的下一步',
    },
    ticker: ['下一步更清晰', '文件集中管理', '支持触手可及', '更从容的学生旅程'],
    story: {
      eyebrow: '少一点寻找，多一点前进。',
      title: '学生生活已经够忙，工具应该让事情更简单。',
      body: 'Payung Siswa 将学生旅程中的实际事务整合到一个专注的工作空间，让你减少寻找信息的时间，把精力放在真正重要的目标上。',
      noteTitle: '一个重新理清头绪的地方。',
      noteBody: '为重要日期、文件和沟通提供清晰实用的起点。',
      points: ['一眼了解需要关注的事项', '重要信息清晰呈现，不受干扰', '轻松找到合适的支持服务'],
    },
    features: {
      eyebrow: '围绕真实学生需求打造的工作空间',
      title: '每件事都有归处，每一步都有方向。',
      body: '一组互相衔接的工具，帮助管理学生体验中的重要细节。',
      items: [
        { tag: '01 / 规划', title: '了解接下来要做什么', body: '让重要日期、阶段目标和实际行动始终清晰可见。' },
        { tag: '02 / 文件', title: '把重要资料集中起来', body: '更有条理地查看文件清单，并了解哪些事项仍需处理。' },
        { tag: '03 / 预约', title: '为每次沟通做好准备', body: '更轻松地查找已安排的预约和支持会谈。' },
        { tag: '04 / 支持', title: '找到合适的帮助', body: '获取实用指引和学生支持，不必在流程中反复寻找。' },
      ],
    },
    steps: {
      eyebrow: '更简单的行动路径', title: '从“不知道接下来做什么”到“我准备好了”。',
      body: '从今天正在发生的事情开始。Payung 帮助你看清下一步。',
      items: [
        { number: '01', title: '了解当前情况', body: '在一个专注的空间中查看学生旅程的重要信息。' },
        { number: '02', title: '明确下一步', body: '了解哪些事项已准备好、哪些仍待处理，以及需要关注什么。' },
        { number: '03', title: '安心继续前进', body: '借助清晰的信息和便捷的支持，稳步推进。' },
      ],
    },
    support: {
      eyebrow: '从细节开始用心设计', title: '清晰，本身就是一种支持。',
      body: '学生平台应该让你更有掌控感，而不是再增加一个需要管理的系统。',
      privacyTitle: '认真对待你的信息', privacyBody: '工作空间围绕必要的学生信息和易于理解的使用体验进行设计。',
      clarityTitle: '减少不必要的复杂度', clarityBody: '专注的界面让重要事项清晰可见，让下一步更容易理解。',
    },
    closing: {
      eyebrow: '把时间留给重要的事', title: '多一点清晰，整个旅程都会不同。',
      body: '集中管理学生生活中的重要事项，以更清楚的视角迈出下一步。',
      primary: '进入工作台', secondary: '了解平台',
    },
    footer: {
      tagline: '让学生生活更清晰。', platform: '平台', privacy: '隐私', terms: '条款',
      copyright: '© {year} Payung Siswa。保留所有权利。', developer: '由 Nahid Hasan Rayan 设计与开发。', backTop: '返回顶部',
    },
  },
  ar: {
    nav: {
      platform: 'المنصة', journey: 'كيف تعمل', support: 'دعم الطلاب',
      open: 'افتح مساحة العمل', openMenu: 'افتح قائمة التنقل', closeMenu: 'أغلق قائمة التنقل', language: 'اللغة',
    },
    hero: {
      eyebrow: 'طريقة أوضح لإدارة الحياة الطلابية',
      lineOne: 'Payung Siswa.', lineTwo: 'كلّها في مكان واحد.',
      tagline: 'رحلتك الطلابية، بوضوح أكبر.',
      body: 'اجمع خطواتك التالية ووثائقك ودعم الطلاب في مساحة واحدة واضحة وسهلة المتابعة.',
      primary: 'اكتشف خطوتك التالية', secondary: 'استكشف المنصة',
      note: 'صُممت للطلاب كي تصبح التفاصيل اليومية أخف وأسهل.',
      scroll: 'مرّر لاكتشاف المزيد',
      proof: ['اعرف ما عليك فعله تالياً', 'اجمع معلوماتك المهمة', 'اعثر على الدعم عند الحاجة'],
    },
    demo: {
      sample: 'مثال لمساحة عمل طالب', greeting: 'صباح الخير، أميرة.',
      intro: 'إليك أهم ما يتعلق برحلتك في الوقت الحالي.', onTrack: 'كل شيء في مكانه',
      tabs: { overview: 'نظرة عامة', documents: 'المستندات', appointments: 'المواعيد' },
      views: {
        overview: { eyebrow: 'خطوتك التالية', title: 'راجع قائمة الطالب', body: 'اطّلع بوضوح على ما أصبح جاهزاً وما يحتاج إلى اهتمامك بعد ذلك.', statLabel: 'حالة الرحلة', statValue: 'قيد التقدم', metaLabel: 'الإجراء التالي', metaValue: 'راجع القائمة' },
        documents: { eyebrow: 'مستنداتك', title: 'احتفظ بكل ملفاتك المهمة معاً', body: 'راجع المستندات التي جهزتها والعناصر التي لا تزال بحاجة إلى متابعة.', statLabel: 'مساحة المستندات', statValue: 'منظمة', metaLabel: 'الإجراء التالي', metaValue: 'راجع المتطلبات' },
        appointments: { eyebrow: 'مواعيدك', title: 'اعرف ما هو قادم', body: 'اجعل اللقاءات وجلسات الدعم المخطط لها واضحة وفي متناولك.', statLabel: 'جدولك', statValue: 'محدّث', metaLabel: 'الإجراء التالي', metaValue: 'اعرض المواعيد' },
      },
      progressTitle: 'رحلتك في لمحة', progressBody: 'صورة أبسط لما ينتظرك في الخطوة التالية.',
      reminderTitle: 'تذكير مفيد', reminderBody: 'تصبح الخطوات الصغيرة أسهل عندما تجد كل شيء في مكان واحد.',
      nextLabel: 'خطوتك القادمة',
    },
    ticker: ['خطوة تالية أوضح', 'المستندات في مكان واحد', 'الدعم أقرب إليك', 'رحلة طلابية أكثر هدوءاً'],
    story: {
      eyebrow: 'بحث أقل. تقدّم أكثر.',
      title: 'الحياة الطلابية مليئة بالتفاصيل. أدواتك يجب أن تجعلها أبسط.',
      body: 'يجمع Payung Siswa الجوانب العملية من رحلتك الطلابية في مساحة عمل واضحة، لتقضي وقتاً أقل في البحث عن المعلومات ووقتاً أكثر في التقدم نحو أهدافك.',
      noteTitle: 'مكان واحد لترتيب الأمور من جديد.',
      noteBody: 'نقطة بداية عملية للتواريخ والمستندات والتواصل الذي يهمك.',
      points: ['نظرة واحدة على ما يحتاج إلى اهتمامك', 'معلومات مفيدة من دون تشويش', 'طريق واضح للوصول إلى الدعم المناسب'],
    },
    features: {
      eyebrow: 'مساحة عمل تنطلق من احتياجات الطلاب الفعلية',
      title: 'لكل شيء مكان. ولكل خطوة اتجاه.',
      body: 'مجموعة أدوات مترابطة لإدارة التفاصيل المهمة في تجربتك الطلابية.',
      items: [
        { tag: '01 / التخطيط', title: 'اعرف ما الذي يأتي بعد ذلك', body: 'اجعل التواريخ المهمة والمراحل والخطوات العملية واضحة أمامك.' },
        { tag: '02 / المستندات', title: 'اجمع الأمور الأساسية', body: 'راجع قائمة المستندات بوضوح واعرف ما الذي لا يزال بحاجة إلى متابعة.' },
        { tag: '03 / المواعيد', title: 'كن مستعداً لكل لقاء', body: 'اعثر بسهولة أكبر على المواعيد وجلسات الدعم التي تم التخطيط لها.' },
        { tag: '04 / الدعم', title: 'اعثر على المساعدة المناسبة', body: 'الوصول إلى الإرشاد ودعم الطلاب من دون الضياع في الإجراءات.' },
      ],
    },
    steps: {
      eyebrow: 'مسار أكثر بساطة', title: 'من «ماذا أفعل الآن؟» إلى «أنا مستعد».',
      body: 'ابدأ بما يحدث اليوم. يساعدك Payung على رؤية الإجراء التالي بوضوح.',
      items: [
        { number: '01', title: 'افهم وضعك الحالي', body: 'اطّلع على أهم تفاصيل رحلتك الطلابية في مساحة واحدة واضحة.' },
        { number: '02', title: 'حدّد الخطوة التالية', body: 'راجع ما أصبح جاهزاً وما لا يزال معلقاً وما يحتاج إلى اهتمامك.' },
        { number: '03', title: 'واصل بثقة', body: 'استفد من المعلومات الواضحة والدعم المتاح لمواصلة التقدم.' },
      ],
    },
    support: {
      eyebrow: 'اهتمام بالتفاصيل', title: 'الوضوح شكل من أشكال الدعم.',
      body: 'يجب أن تساعدك المنصة الطلابية على الشعور بالتحكم، لا أن تضيف نظاماً آخر عليك إدارته.',
      privacyTitle: 'معلوماتك تستحق العناية', privacyBody: 'صُممت مساحة العمل حول معلومات طلابية هادفة وتجربة واضحة يسهل فهمها.',
      clarityTitle: 'من دون تعقيد غير ضروري', clarityBody: 'تُبقي الواجهة المركزة الأمور الأساسية واضحة وتجعل الخطوة التالية مفهومة.',
    },
    closing: {
      eyebrow: 'اترك مساحة لما يهمك', title: 'قليل من الوضوح قد يغيّر رحلتك كلها.',
      body: 'اجمع احتياجاتك الطلابية وابدأ خطوتك التالية برؤية أوضح.',
      primary: 'افتح مساحة العمل', secondary: 'استكشف المنصة',
    },
    footer: {
      tagline: 'طريقة أوضح لإدارة الحياة الطلابية.', platform: 'المنصة', privacy: 'الخصوصية', terms: 'الشروط',
      copyright: '© {year} Payung Siswa. جميع الحقوق محفوظة.', developer: 'تصميم وتطوير Nahid Hasan Rayan.', backTop: 'العودة إلى الأعلى',
    },
  },
}

const FEATURE_ICONS: LucideIcon[] = [Compass, FileText, CalendarDays, CircleHelp]
const LOCALES: { code: LandingLocale; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'ms', label: 'Bahasa Melayu', short: 'MS' },
  { code: 'zh-Hans', label: '简体中文', short: '中文' },
  { code: 'ar', label: 'العربية', short: 'ع' },
]

export default function PayungLanding({ locale }: { locale: LandingLocale }) {
  const copy = COPY[locale] ?? COPY.en
  const [activeView, setActiveView] = useState<PreviewView>('overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const rtl = locale === 'ar'
  const currentView = copy.demo.views[activeView]
  const year = new Date().getFullYear()

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion || !('IntersectionObserver' in window)) return

    targets.forEach((target) => target.classList.add(styles.revealPending))
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove(styles.revealPending)
          entry.target.classList.add(styles.revealVisible)
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.14, rootMargin: '0px 0px -36px 0px' })

    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [])

  const closeMenu = () => setMenuOpen(false)

  return (
    <div className={styles.site} dir={rtl ? 'rtl' : 'ltr'} lang={locale}>
      <section className={styles.hero} id="top" aria-labelledby="landing-title">
        <ShaderAnimation className={styles.shaderLayer} opacity={0.88} />
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroContainer}>
          <header className={styles.header}>
            <Link href="/" className={styles.wordmark} aria-label="Payung Siswa home" onClick={closeMenu}>
              <span className={styles.brandMark}><Umbrella size={22} strokeWidth={1.7} aria-hidden="true" /></span>
              <span className={styles.brandText}>Payung Siswa<span>.</span></span>
            </Link>

            <nav className={`${styles.desktopNav} ${menuOpen ? styles.mobileNavOpen : ''}`} aria-label="Main navigation">
              <a href="#platform" onClick={closeMenu}>{copy.nav.platform}</a>
              <a href="#how-it-works" onClick={closeMenu}>{copy.nav.journey}</a>
              <a href="#support" onClick={closeMenu}>{copy.nav.support}</a>
            </nav>

            <div className={styles.headerActions}>
              <details className={styles.localeDropdown}>
                <summary aria-label={copy.nav.language}>
                  <Globe2 size={16} aria-hidden="true" />
                  <span>{LOCALES.find((option) => option.code === locale)?.short ?? 'EN'}</span>
                  <ChevronDown size={14} aria-hidden="true" />
                </summary>
                <div className={styles.localeMenu}>
                  {LOCALES.map((option) => (
                    <a
                      key={option.code}
                      href={`/${option.code}`}
                      lang={option.code}
                      dir={option.code === 'ar' ? 'rtl' : 'ltr'}
                      aria-current={option.code === locale ? 'page' : undefined}
                    >
                      <span>{option.label}</span>
                      {option.code === locale && <Check size={15} aria-hidden="true" />}
                    </a>
                  ))}
                </div>
              </details>
              <Link href="/home" className={styles.headerCta}>{copy.nav.open}<ArrowUpRight size={16} aria-hidden="true" /></Link>
              <button
                type="button"
                className={styles.menuButton}
                aria-label={menuOpen ? copy.nav.closeMenu : copy.nav.openMenu}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </header>

          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <div className={styles.eyebrow}><span className={styles.liveDot} />{copy.hero.eyebrow}</div>
              <h1 id="landing-title" className={styles.heroTitle}>
                <span>{copy.hero.lineOne}</span>
                <span className={styles.heroTitleAccent}>{copy.hero.lineTwo}</span>
              </h1>
              <p className={styles.heroTagline}>{copy.hero.tagline}</p>
              <p className={styles.heroBody}>{copy.hero.body}</p>
              <div className={styles.heroActions}>
                <Link href="/check" className={styles.primaryButton}>{copy.hero.primary}<ArrowUpRight size={18} aria-hidden="true" /></Link>
                <a href="#platform" className={styles.secondaryButton}>{copy.hero.secondary}<ArrowDownRight size={17} aria-hidden="true" /></a>
              </div>
              <div className={styles.heroFootnote}><ShieldCheck size={15} aria-hidden="true" />{copy.hero.note}</div>
              <div className={styles.heroProof}>
                {copy.hero.proof.map((item) => <span key={item}><CheckCircle2 size={15} aria-hidden="true" />{item}</span>)}
              </div>
            </div>

            <div className={styles.heroVisual}>
              <div className={styles.visualOrb} aria-hidden="true" />
              <div className={styles.previewFloatTop}><Sparkles size={15} aria-hidden="true" /><span>{copy.demo.onTrack}</span></div>
              <div className={styles.dashboard}>
                <div className={styles.dashboardChrome}>
                  <div className={styles.windowControls}><span /><span /><span /></div>
                  <span className={styles.dashboardAddress}>workspace.payungsiswa.app</span>
                  <span className={styles.demoPill}>{copy.demo.sample}</span>
                </div>
                <div className={styles.dashboardBody}>
                  <aside className={styles.dashboardRail} aria-hidden="true">
                    <div className={styles.railLogo}><Umbrella size={17} /></div>
                    <span className={styles.railActive}><Compass size={17} /></span>
                    <span><FileText size={17} /></span>
                    <span><CalendarDays size={17} /></span>
                    <span><CircleHelp size={17} /></span>
                    <div className={styles.railAvatar}>A</div>
                  </aside>
                  <div className={styles.dashboardContent}>
                    <div className={styles.dashboardGreeting}>
                      <div>
                        <span className={styles.dashboardKicker}>{copy.demo.sample}</span>
                        <h2>{copy.demo.greeting}</h2>
                        <p>{copy.demo.intro}</p>
                      </div>
                      <span className={styles.dashboardAvatar}>A</span>
                    </div>
                    <div className={styles.previewTabs} role="tablist" aria-label="Preview workspace sections">
                      {(['overview', 'documents', 'appointments'] as PreviewView[]).map((view) => (
                        <button
                          type="button"
                          role="tab"
                          key={view}
                          aria-selected={activeView === view}
                          className={activeView === view ? styles.previewTabActive : ''}
                          onClick={() => setActiveView(view)}
                        >
                          {copy.demo.tabs[view]}
                        </button>
                      ))}
                    </div>
                    <div className={styles.dashboardPanel}>
                      <div className={styles.nextStepCard}>
                        <div className={styles.nextStepTop}>
                          <span>{currentView.eyebrow}</span>
                          <span className={styles.statusMark}><Check size={13} aria-hidden="true" /></span>
                        </div>
                        <h3>{currentView.title}</h3>
                        <p>{currentView.body}</p>
                        <div className={styles.panelStats}>
                          <div><span>{currentView.statLabel}</span><strong>{currentView.statValue}</strong></div>
                          <div><span>{currentView.metaLabel}</span><strong>{currentView.metaValue}</strong></div>
                        </div>
                      </div>
                      <div className={styles.dashboardSideCards}>
                        <div className={styles.miniPanel}>
                          <span className={styles.miniIcon}><Map size={15} aria-hidden="true" /></span>
                          <span className={styles.miniLabel}>{copy.demo.progressTitle}</span>
                          <strong>{copy.demo.progressBody}</strong>
                          <div className={styles.progressTrack}><span /></div>
                        </div>
                        <div className={styles.miniPanel}>
                          <span className={styles.miniIcon}><MessageCircle size={15} aria-hidden="true" /></span>
                          <span className={styles.miniLabel}>{copy.demo.reminderTitle}</span>
                          <strong>{copy.demo.reminderBody}</strong>
                        </div>
                      </div>
                    </div>
                    <div className={styles.dashboardBottom}><span><span className={styles.bottomDot} />{copy.demo.nextLabel}</span><span>{copy.nav.open}<ArrowUpRight size={13} aria-hidden="true" /></span></div>
                  </div>
                </div>
              </div>
              <div className={styles.previewFloatBottom}><span className={styles.floatCheck}><Check size={14} /></span><span>{copy.demo.progressTitle}</span></div>
            </div>
          </div>

          <a className={styles.scrollCue} href="#platform"><span>{copy.hero.scroll}</span><ArrowDownRight size={16} aria-hidden="true" /></a>
        </div>
      </section>

      <div className={styles.ticker} aria-label={copy.ticker.join(' · ')}>
        <div className={styles.tickerTrack}>
          {[...copy.ticker, ...copy.ticker].map((item, index) => (
            <span className={styles.tickerItem} key={`${item}-${index}`} aria-hidden={index >= copy.ticker.length}>
              <span className={styles.tickerStar}>✳</span>{item}
            </span>
          ))}
        </div>
      </div>

      <section className={styles.storySection} id="platform" aria-labelledby="story-title">
        <div className={styles.contentWrap}>
          <div className={styles.storyGrid} data-reveal>
            <div>
              <p className={styles.sectionEyebrow}>{copy.story.eyebrow}</p>
              <h2 className={styles.storyTitle} id="story-title">{copy.story.title}</h2>
            </div>
            <div className={styles.storyAside}>
              <p>{copy.story.body}</p>
              <div className={styles.storyNote}>
                <span className={styles.storyNoteIcon}><Umbrella size={20} aria-hidden="true" /></span>
                <div><strong>{copy.story.noteTitle}</strong><span>{copy.story.noteBody}</span></div>
              </div>
            </div>
          </div>
          <div className={styles.storyPoints}>
            {copy.story.points.map((point, index) => (
              <div className={styles.storyPoint} key={point} data-reveal>
                <span>0{index + 1}</span><p>{point}</p><ArrowUpRight size={17} aria-hidden="true" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.featuresSection} aria-labelledby="features-title">
        <div className={styles.contentWrap}>
          <div className={styles.sectionHeading} data-reveal>
            <div><p className={styles.sectionEyebrow}>{copy.features.eyebrow}</p><h2 id="features-title">{copy.features.title}</h2></div>
            <p>{copy.features.body}</p>
          </div>
          <div className={styles.featureGrid}>
            {copy.features.items.map((feature, index) => {
              const Icon = FEATURE_ICONS[index] ?? Compass
              return (
                <article className={`${styles.featureCard} ${index === 0 ? styles.featureCardPrimary : ''}`} key={feature.title} data-reveal>
                  <div className={styles.featureTop}><span>{feature.tag}</span><span className={styles.featureIcon}><Icon size={21} strokeWidth={1.6} aria-hidden="true" /></span></div>
                  <div className={styles.featureBottom}><h3>{feature.title}</h3><p>{feature.body}</p><span className={styles.featureArrow}><ArrowUpRight size={17} aria-hidden="true" /></span></div>
                  {index === 0 && <div className={styles.featureOrbit} aria-hidden="true"><span /><span /><span /></div>}
                  {index === 1 && <div className={styles.documentMotif} aria-hidden="true"><span /><span /><span /></div>}
                  {index === 2 && <div className={styles.calendarMotif} aria-hidden="true"><span /><span /><span /><span /><span /><span /></div>}
                  {index === 3 && <div className={styles.supportMotif} aria-hidden="true"><span /><span /><span /></div>}
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <section className={styles.stepsSection} id="how-it-works" aria-labelledby="steps-title">
        <div className={styles.contentWrap}>
          <div className={styles.stepsHeading} data-reveal>
            <p className={styles.sectionEyebrow}>{copy.steps.eyebrow}</p>
            <h2 id="steps-title">{copy.steps.title}</h2>
            <p>{copy.steps.body}</p>
          </div>
          <div className={styles.stepsGrid}>
            {copy.steps.items.map((step, index) => (
              <article className={styles.stepCard} key={step.number} data-reveal>
                <div className={styles.stepCardTop}><span>{step.number}</span>{index < 2 && <ArrowUpRight size={17} aria-hidden="true" />}</div>
                <h3>{step.title}</h3><p>{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.supportSection} id="support" aria-labelledby="support-title">
        <div className={styles.contentWrap}>
          <div className={styles.supportGrid} data-reveal>
            <div className={styles.supportCopy}>
              <p className={styles.sectionEyebrow}>{copy.support.eyebrow}</p>
              <h2 id="support-title">{copy.support.title}</h2>
              <p>{copy.support.body}</p>
            </div>
            <div className={styles.supportCards}>
              <article className={styles.supportCard}>
                <span className={styles.supportIcon}><LockKeyhole size={20} aria-hidden="true" /></span>
                <div><h3>{copy.support.privacyTitle}</h3><p>{copy.support.privacyBody}</p></div>
                <ShieldCheck size={18} className={styles.supportCheck} aria-hidden="true" />
              </article>
              <article className={styles.supportCard}>
                <span className={styles.supportIcon}><Sparkles size={20} aria-hidden="true" /></span>
                <div><h3>{copy.support.clarityTitle}</h3><p>{copy.support.clarityBody}</p></div>
                <CheckCircle2 size={18} className={styles.supportCheck} aria-hidden="true" />
              </article>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.closingSection} aria-labelledby="closing-title">
        <div className={styles.closingPattern} aria-hidden="true"><span /><span /><span /><span /></div>
        <div className={styles.closingInner} data-reveal>
          <p className={styles.closingEyebrow}>{copy.closing.eyebrow}</p>
          <h2 id="closing-title">{copy.closing.title}</h2>
          <p className={styles.closingBody}>{copy.closing.body}</p>
          <div className={styles.closingActions}>
            <Link href="/home" className={styles.closingPrimary}>{copy.closing.primary}<ArrowUpRight size={18} aria-hidden="true" /></Link>
            <a href="#platform" className={styles.closingSecondary}>{copy.closing.secondary}<ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.contentWrap}>
          <div className={styles.footerTop}>
            <div className={styles.footerBrand}>
              <Link href="/" className={styles.wordmark}>
                <span className={styles.brandMark}><Umbrella size={21} strokeWidth={1.7} aria-hidden="true" /></span>
                <span className={styles.brandText}>Payung Siswa<span>.</span></span>
              </Link>
              <p>{copy.footer.tagline}</p>
            </div>
            <div className={styles.footerLinks}>
              <div><span>{copy.footer.platform}</span><a href="#platform">{copy.nav.platform}</a><a href="#how-it-works">{copy.nav.journey}</a><a href="#support">{copy.nav.support}</a></div>
              <div><span>{copy.footer.privacy}</span><Link href="/privacy">{copy.footer.privacy}</Link><Link href="/terms">{copy.footer.terms}</Link></div>
            </div>
            <a className={styles.backTop} href="#top">{copy.footer.backTop}<ArrowUpRight size={15} aria-hidden="true" /></a>
          </div>
          <div className={styles.footerBottom}>
            <span>{copy.footer.copyright.replace('{year}', String(year))}</span>
            <span>{copy.footer.developer}</span>
            <span className={styles.footerEdition}>PAYUNG SISWA · STUDENT SPACE</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
