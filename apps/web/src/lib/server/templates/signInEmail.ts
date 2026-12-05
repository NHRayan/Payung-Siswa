// Author: Nahid Hasan Rayan (NHR)
// The sign-in email Payung sends itself: one code and one link, so it works the same for new
// and returning students, on the same device or another. Literal colours mirror the tokens
// because email clients ignore stylesheets.

export interface SignInEmailInput { code: string; link: string; minutes: number }

const C = { canopy: '#15171F', ink: '#14161C', muted: '#6B7080', paper: '#F7F6F3', line: '#E8E6E1', mist: '#FFF0E3' }

export function renderSignInEmail({ code, link, minutes }: SignInEmailInput): { subject: string; text: string; html: string } {
  const subject = `${code} is your Payung Siswa code`
  const text = [
    'Your Payung Siswa sign-in code:',
    '',
    code,
    '',
    `Enter it in Payung Siswa, or open this link to sign in: ${link}`,
    '',
    `The code and link work once and expire within ${minutes} minutes.`,
    'If you did not ask to sign in, you can ignore this email. Nobody can sign in without it.',
  ].join('\n')
  const html = `<!doctype html><html><body style="margin:0;background:${C.paper};font-family:Arial,Helvetica,sans-serif;color:${C.ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper};padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border:1px solid ${C.line};border-radius:16px;padding:28px">
<tr><td style="font-size:15px;font-weight:bold;color:${C.canopy}">Payung Siswa</td></tr>
<tr><td style="padding-top:20px;font-size:16px">Your sign-in code</td></tr>
<tr><td style="padding:12px 0 4px"><div style="display:inline-block;background:${C.mist};border-radius:12px;padding:14px 20px;font-size:32px;letter-spacing:8px;font-weight:bold;color:${C.canopy};font-family:'Courier New',monospace">${code}</div></td></tr>
<tr><td style="padding-top:16px;font-size:15px;line-height:1.5">Enter the code in Payung Siswa, or sign in with one tap:</td></tr>
<tr><td style="padding:16px 0"><a href="${link}" style="display:inline-block;background:${C.canopy};color:#FFFFFF;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px">Sign in to Payung Siswa</a></td></tr>
<tr><td style="font-size:13px;line-height:1.5;color:${C.muted}">The code and link work once and expire within ${minutes} minutes. If you did not ask to sign in, ignore this email. Nobody can sign in without it.</td></tr>
</table></td></tr></table></body></html>`
  return { subject, text, html }
}
