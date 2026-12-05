// Author: Nahid Hasan Rayan (NHR)
import { Geist, Geist_Mono, Instrument_Serif, Noto_Sans_SC } from 'next/font/google'

export const geistSans = Geist({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--geist-sans',
})

export const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
  variable: '--geist-mono',
})

export const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--instrument-serif',
})

export const notoSc = Noto_Sans_SC({
  subsets: ['latin'],
  display: 'swap',
  variable: '--noto-sc',
})
