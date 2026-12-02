// Author: Nahid Hasan Rayan (NHR)
// Landing: get a stressed student to a correct answer in two taps.
// No hero image, no illustration, no colour washes.
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { Umbrella } from 'lucide-react'
import { routing } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!routing.locales.includes(locale as never)) redirect('/en')
  setRequestLocale(locale)
  const t = await getTranslations({ locale, namespace: 'landing' })
  void (await getTranslations({ locale, namespace: 'nav' }))

  return (
    <div className="content">
      <Umbrella size={32} strokeWidth={1.5} aria-hidden="true" style={{ color: 'var(--brand)' }} />
      <h1 className="t-h1" style={{ margin: '16px 0 8px' }}>
        {t('promise1')}
        <br />
        {t('promise2')}
      </h1>
      <p className="t-h2 txt-secondary" style={{ fontWeight: 400, marginBottom: 24 }}>{t('tagline')}</p>

      {/* tap 1 */}
      <Link href="/check" className="btn btn-primary btn-full">{t('cta')}</Link>

      <p className="t-small txt-secondary" style={{ marginTop: 16 }}>{t('noSignup')}</p>
      <p className="t-caption txt-muted" style={{ marginTop: 4 }}>
        {t('how1')} {t('how2')} {t('how3')}
      </p>

      <div style={{ marginTop: 32, paddingTop: 16, borderTop: '1px solid var(--otl-default)', display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {/* Locale names inline here per the spec; full-page switch is fine for a language change. */}
        <Link href="/" locale="en" className="t-small" style={{ color: 'var(--brand)' }}>English</Link>
        <Link href="/" locale="ms" className="t-small" style={{ color: 'var(--brand)' }}>Bahasa Melayu</Link>
        <Link href="/" locale="zh-Hans" className="t-small" style={{ color: 'var(--brand)' }}>中文</Link>
        <Link href="/" locale="ar" className="t-small" style={{ color: 'var(--brand)' }} dir="rtl">العربية</Link>
      </div>
      <p className="t-caption txt-muted" style={{ marginTop: 12 }}>{t('footer')}</p>
    </div>
  )
}
