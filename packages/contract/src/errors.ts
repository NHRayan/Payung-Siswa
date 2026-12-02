// Author: Nahid Hasan Rayan (NHR)
import { z } from 'zod'

export const ERROR_CODES = [
  'VALIDATION',
  'RATE_LIMITED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'MFA_REQUIRED',
  'MAINTENANCE',
  'ACCOUNTS_REQUIRED',
  'PAYLOAD_TOO_LARGE',
  'BAD_ORIGIN',
  'CONFLICT',
  'INTERNAL',
] as const
export type ErrorCode = (typeof ERROR_CODES)[number]

export const HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION: 400,
  RATE_LIMITED: 429,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  MFA_REQUIRED: 403,
  MAINTENANCE: 503,
  ACCOUNTS_REQUIRED: 401,
  PAYLOAD_TOO_LARGE: 413,
  BAD_ORIGIN: 403,
  CONFLICT: 409,
  INTERNAL: 500,
}

export const ErrorBodySchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    requestId: z.string(),
    details: z.unknown().optional(),
  }),
})
export type ErrorBody = z.infer<typeof ErrorBodySchema>
