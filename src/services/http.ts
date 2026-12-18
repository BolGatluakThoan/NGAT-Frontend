import { Capacitor } from '@capacitor/core'

export class ApiRequestError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
  }
}

export function isApiTemporarilyUnavailable(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError
    && (error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504)
}

const defaultApiBaseUrl = Capacitor.isNativePlatform()
  ? 'https://ngat-backend.onrender.com/api/v1'
  : '/api/v1'
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || defaultApiBaseUrl).replace(/\/$/, '')

export function apiUrl(path: string) {
  return `${apiBaseUrl}${path}`
}

function errorMessage(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('error' in body)) return undefined
  const error = body.error
  if (typeof error !== 'object' || error === null || !('message' in error)) return undefined
  const message = typeof error.message === 'string' ? error.message : undefined
  if (!('details' in error) || !Array.isArray(error.details)) return message

  const details = error.details.flatMap((detail: unknown) => {
    if (typeof detail !== 'object' || detail === null || !('message' in detail)) return []
    return typeof detail.message === 'string' ? [detail.message] : []
  })

  return [message, ...details].filter(Boolean).join(' ')
}

export async function requestJson<T>(path: string, init?: RequestInit): Promise<T | undefined> {
  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      credentials: 'include',
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    })
  } catch {
    throw new ApiRequestError(
      'Could not reach the NGAT API from this device. Check its internet connection, backend availability, and Android network configuration.',
      0,
    )
  }

  if (response.status === 204) return undefined

  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiRequestError(errorMessage(body) || `Request failed (${response.status}).`, response.status)
  }

  return body as T
}
