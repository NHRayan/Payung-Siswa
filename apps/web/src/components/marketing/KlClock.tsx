// Author: Nahid Hasan Rayan (NHR)
'use client'
// Live Kuala Lumpur time: the clock every deadline in Payung runs on.
import { useEffect, useState } from 'react'

export function KlClock() {
  const [now, setNow] = useState<string | null>(null)
  useEffect(() => {
    const f = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kuala_Lumpur' })
    const tick = () => setNow(f.format(new Date()))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])
  return <>KUALA LUMPUR · {now ?? '--:--:--'} MYT</>
}
