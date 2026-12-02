// Author: Nahid Hasan Rayan (NHR)
import type { Config, RuleSet, KitSnapshot, Office, HelpTask, KnowledgePack, SearchIndex } from '@payung/contract'

export class ApiError extends Error {
  constructor(readonly code: string, message: string, readonly status: number, readonly requestId?: string) {
    super(message)
    this.name = 'ApiError'
  }
}

export class NetworkError extends Error {
  constructor() {
    super('Network unavailable')
    this.name = 'NetworkError'
  }
}

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { ...init, headers: { accept: 'application/json', ...init?.headers } })
  } catch {
    throw new NetworkError()
  }
  if (!res.ok) {
    let code = 'INTERNAL'
    let message = 'Something went wrong'
    let requestId: string | undefined
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string; requestId?: string } }
      code = body.error?.code ?? code
      message = body.error?.message ?? message
      requestId = body.error?.requestId
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(code, message, res.status, requestId)
  }
  return (await res.json()) as T
}

export const api = {
  config: () => getJson<Config>('/api/v1/config'),
  rules: (etag?: string) =>
    getJson<RuleSet>('/api/v1/rules/current', { headers: etag ? { 'if-none-match': etag } : {} }),
  kit: () => getJson<KitSnapshot>('/api/v1/kit'),
  offices: () => getJson<Office[]>('/api/v1/offices'),
  tasks: () => getJson<HelpTask[]>('/api/v1/help/tasks'),
  knowledge: () => getJson<KnowledgePack>('/api/v1/assistant/knowledge'),
  searchIndex: (locale: string) => getJson<SearchIndex>(`/api/v1/search-index?locale=${locale}`),
  postProblem: (body: unknown) =>
    getJson<{ ok: true; id: string }>('/api/v1/problems', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
}
