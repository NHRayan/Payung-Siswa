// Author: Nahid Hasan Rayan (NHR)
import { IBM_Plex_Sans, IBM_Plex_Mono, Noto_Sans_SC } from 'next/font/google'

export const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--plex-sans',
})

export const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
  variable: '--plex-mono',
})

export const notoSc = Noto_Sans_SC({
  subsets: ['latin'],
  display: 'swap',
  variable: '--noto-sc',
})
