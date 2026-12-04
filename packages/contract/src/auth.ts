// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'
import { LocaleSchema } from './i18n'

// Student sign-in: email one-time code or email link, both through Supabase Auth.
// The browser never holds a Supabase key. Sessions live in HttpOnly cookies set by the server.

export const EmailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email())

/** POST /api/v1/me/sign-in. The answer is the same whether or not the address already has an account. */
export const SignInRequestSchema = z.object({ email: EmailSchema, locale: LocaleSchema.optional() }).strict()
export type SignInRequest = z.infer<typeof SignInRequestSchema>
export const SignInResponseSchema = z.object({ ok: z.literal(true) })

/** POST /api/v1/me/verify. Supabase email codes are 6 digits by default and up to 10 when configured. */
export const VerifyRequestSchema = z.object({ email: EmailSchema, code: z.string().trim().regex(/^\d{6,10}$/) }).strict()
export type VerifyRequest = z.infer<typeof VerifyRequestSchema>
export const VerifyResponseSchema = z.object({ ok: z.literal(true), user: z.object({ id: z.string(), email: z.string() }) })

/** POST /api/v1/me/sign-out */
export const SignOutResponseSchema = z.object({ ok: z.literal(true) })
