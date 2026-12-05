// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'

const email = z.string().trim().email().max(254)
export const PasswordSchema = z.string().min(8).max(72).regex(/[A-Za-z]/).regex(/\d/)

export const SignUpSchema = z.object({
  name: z.string().trim().min(1).max(60),
  email,
  matric: z.string().trim().regex(/^[A-Za-z0-9]{6,12}$/),
  password: PasswordSchema,
  acceptTerms: z.literal(true),
}).strict()
export type SignUpBody = z.infer<typeof SignUpSchema>

export const PasswordSignInSchema = z.object({ email, password: z.string().min(1).max(72) }).strict()
export type PasswordSignInBody = z.infer<typeof PasswordSignInSchema>

export const ResetSchema = z.object({ email }).strict()
export type ResetBody = z.infer<typeof ResetSchema>

export const NewPasswordSchema = z.object({ password: PasswordSchema }).strict()
export type NewPasswordBody = z.infer<typeof NewPasswordSchema>
