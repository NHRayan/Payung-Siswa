// Author: Nahid Hasan Rayan (NHR)
import styles from '@/styles/landing-v4.module.css'

export default function LandingWave({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      className={compact ? styles.waveCompact : styles.wave}
      viewBox="0 0 680 260"
      fill="none"
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 132 C58 132 72 64 132 64 S206 198 266 198 S340 74 400 74 S474 178 534 178 S622 128 680 128" />
      <path d="M0 150 C58 150 72 94 132 94 S206 178 266 178 S340 96 400 96 S474 158 534 158 S622 146 680 146" />
      <path d="M0 112 C58 112 72 42 132 42 S206 214 266 214 S340 52 400 52 S474 194 534 194 S622 108 680 108" />
      <path d="M0 168 C58 168 72 120 132 120 S206 156 266 156 S340 118 400 118 S474 142 534 142 S622 164 680 164" />
      <circle cx="132" cy="64" r="5" />
      <circle cx="400" cy="74" r="5" />
      <circle cx="534" cy="178" r="5" />
    </svg>
  )
}
