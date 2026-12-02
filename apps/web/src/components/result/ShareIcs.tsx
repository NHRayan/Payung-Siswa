// Author: Nahid Hasan Rayan (NHR)
'use client'
// IcsButton + ShareSheet. .ics is client-generated; sharing carries no personal data.
import { useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { CalendarPlus, Share2, Link2, MessageCircle, QrCode } from 'lucide-react'
import type { CheckResult } from '@payung/contract'
import { buildIcs, downloadIcs } from '@/lib/ics'
import { drawQrToCanvas } from '@/lib/qr'
import { Sheet } from '@/components/Sheet'
import { useToast } from '@/components/Toast'
import { useOffline } from '@/components/Offline'

export function IcsButton({ result }: { result: CheckResult }) {
  const t = useTranslations('kit')
  const locale = useLocale()
  const toast = useToast()
  if (!result.applyBy) return null
  return (
    <button
      className="btn btn-ghost"
      style={{ gap: 6, padding: '10px 12px' }}
      onClick={() => {
        downloadIcs(
          buildIcs({ type: result.type, expiry: result.expiry, applyBy: result.applyBy as string, locale: locale as 'en' }),
          `payung-${result.type}.ics`,
        )
        toast.show({ message: t('added') })
      }}
    >
      <CalendarPlus size={18} strokeWidth={1.5} aria-hidden="true" />
      <span className="t-small">{t('addToCalendar')}</span>
    </button>
  )
}

export function ShareSheetButton({ result }: { result: CheckResult }) {
  const t = useTranslations('share')
  const tc = useTranslations('common')
  const locale = useLocale()
  const toast = useToast()
  const { offline } = useOffline()
  const [open, setOpen] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const qrRef = useRef<HTMLCanvasElement>(null)

  // Nothing personal in the URL: type + apply-by only, kept short for the QR capacity.
  const shortPath = result.applyBy
    ? `/${locale}/check?t=${result.type.slice(0, 2)}&by=${result.applyBy}`
    : `/${locale}/check`
  const url = typeof window !== 'undefined' ? `${window.location.origin}${shortPath}` : shortPath
  const message = t('message', { date: result.applyBy ?? result.expiry })

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Payung', text: message, url })
        setOpen(false)
        return
      } catch { /* user dismissed — fall through to manual options */ }
    }
    setOpen(true)
  }

  const renderQr = () => {
    setQrOpen(true)
    requestAnimationFrame(() => {
      const canvas = qrRef.current
      if (canvas) {
        try {
          drawQrToCanvas(canvas, url, { scale: 8 })
        } catch {
          toast.show({ message: t('qrTooLong'), error: true })
          setQrOpen(false)
        }
      }
    })
  }

  return (
    <>
      <button className="btn btn-ghost" style={{ padding: '10px 12px' }} onClick={share} aria-label={tc('share')}>
        <Share2 size={18} strokeWidth={1.5} aria-hidden="true" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('title')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            className="btn btn-ghost"
            style={{ gap: 8 }}
            onClick={async () => {
              await navigator.clipboard.writeText(url)
              toast.show({ message: tc('copied') })
              setOpen(false)
            }}
          >
            <Link2 size={18} strokeWidth={1.5} aria-hidden="true" />
            {t('copyLink')}
          </button>
          <a
            className="btn btn-ghost"
            style={{ gap: 8 }}
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            <MessageCircle size={18} strokeWidth={1.5} aria-hidden="true" />
            {t('whatsapp')}
          </a>
          <button className="btn btn-ghost" style={{ gap: 8 }} onClick={renderQr}>
            <QrCode size={18} strokeWidth={1.5} aria-hidden="true" />
            {t('qr')}
          </button>
          {offline && <p className="t-caption txt-muted">{tc('needsInternet')}</p>}
        </div>
      </Sheet>

      {/* QR on a surface, 44px "Save image" ghost button. */}
      <Sheet open={qrOpen} onClose={() => setQrOpen(false)} title={t('qr')}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <canvas ref={qrRef} role="img" aria-label={t('qr')} style={{ maxWidth: '100%', border: '1px solid var(--otl-subtle)', borderRadius: 6 }} />
          <button
            className="btn btn-ghost"
            onClick={() => {
              const a = document.createElement('a')
              a.href = qrRef.current?.toDataURL('image/png') ?? ''
              a.download = 'payung.png'
              a.click()
              toast.show({ message: tc('copied') })
            }}
          >
            {t('saveImage')}
          </button>
        </div>
      </Sheet>
    </>
  )
}
