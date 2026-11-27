import { ApiRequestError, apiUrl, requestJson } from './http'
import type { AdminNotification } from './contact'

export type PaymentMethodType = 'telebirr' | 'mobile_banking' | 'bank_transfer'

export type PaymentMethod = {
  id?: string
  type: PaymentMethodType
  label: string
  institutionName: string | null
  accountHolder: string
  recipientValue: string
  instructions: string
  isEnabled: boolean
  displayOrder: number
}

export type PaymentSettings = {
  enabled: boolean
  amount: string | number
  currency: string
  accessDurationDays: number
  detailsVisibilityMinutes: number
  methods: PaymentMethod[]
}

export type PaymentSubmission = {
  id: string
  methodLabel: string
  methodType: PaymentMethodType
  amount: string
  currency: string
  transactionReference: string
  status: 'awaiting_receipt' | 'pending' | 'approved' | 'rejected'
  rejectionReason: string | null
  automatedReviewStatus: 'not_checked' | 'matched' | 'partial' | 'mismatch' | 'uncertain'
  ocrDetectedAmount: string | null
  createdAt: string
  reviewedAt: string | null
  hasReceipt: boolean
}

export type PaymentReviewItem = {
  id: string
  studentId: string
  studentName: string
  email: string | null
  phone: string | null
  methodType: PaymentMethodType
  methodLabel: string
  institutionName: string | null
  amount: string
  ocrDetectedAmount: string | null
  automatedReviewStatus: 'not_checked' | 'matched' | 'partial' | 'mismatch' | 'uncertain'
  currency: string
  transactionReference: string
  payerIdentifier: string | null
  hasReceipt: boolean
  createdAt: string
}

export async function getMyPayments() {
  const response = await requestJson<{
    accessStatus: 'free' | 'pending_payment' | 'paid' | 'expired'
    accessExpiresAt: string | null
    submissions: PaymentSubmission[]
  }>('/payments/me')
  if (!response) throw new ApiRequestError('The API returned no payment history.', 502)
  return response
}

export async function getPaymentOptions() {
  const response = await requestJson<{
    amount: string
    currency: string
    accessDurationDays: number
    detailsVisibilityMinutes: number
    methods: Array<{ id: string; type: PaymentMethodType; label: string; institutionName: string | null }>
  }>('/payments/options')
  if (!response) throw new ApiRequestError('The API returned no payment options.', 502)
  return response
}

export async function revealPaymentDetails(methodId: string) {
  const response = await requestJson<{
    id: string
    method: PaymentMethod
    amount: string
    currency: string
    accessDurationDays: number
    expiresAt: string
  }>('/payments/sessions', {
    method: 'POST',
    body: JSON.stringify({ methodId }),
  })
  if (!response) throw new ApiRequestError('The API returned no payment details.', 502)
  return response
}

export async function createPaymentSubmission(input: {
  sessionId: string
  transactionReference: string
  payerIdentifier?: string
}) {
  const response = await requestJson<{ id: string; status: string; createdAt: string }>('/payments/submissions', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!response) throw new ApiRequestError('The API returned no payment submission.', 502)
  return response
}

export async function uploadPaymentReceipt(
  submissionId: string,
  file: File,
  ocr?: { referenceFound: boolean; amountFound: boolean; confidence: number; detectedAmount: string | null },
) {
  return requestImage(`/payments/submissions/${submissionId}/receipt`, file, ocr)
}

export async function getPaymentReceipt(submissionId: string) {
  const response = await fetch(apiUrl(`/payments/submissions/${submissionId}/receipt`), {
    credentials: 'include',
  })
  if (!response.ok) throw new ApiRequestError('Could not load this payment receipt.', response.status)
  return response.blob()
}

async function requestImage(
  path: string,
  file: File,
  ocr?: { referenceFound: boolean; amountFound: boolean; confidence: number; detectedAmount: string | null },
): Promise<{
  id: string
  status: string
  accessGranted?: boolean
  automatedReview?: string
  underpayment?: { detectedAmount: string; remainingAmount: string } | null
}> {
  const response = await fetch(apiUrl(path), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': file.type,
      ...(ocr ? {
        'x-ocr-reference-found': String(ocr.referenceFound),
        'x-ocr-amount-found': String(ocr.amountFound),
        'x-ocr-confidence': String(ocr.confidence),
        ...(ocr.detectedAmount ? { 'x-ocr-detected-amount': ocr.detectedAmount } : {}),
      } : {}),
    },
    body: file,
  })
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const message = typeof body === 'object' && body !== null
      && 'error' in body && typeof body.error === 'object' && body.error !== null
      && 'message' in body.error && typeof body.error.message === 'string'
      ? body.error.message
      : `Receipt upload failed (${response.status}).`
    throw new ApiRequestError(message, response.status)
  }
  return response.json() as Promise<{
    id: string
    status: string
    accessGranted?: boolean
    automatedReview?: string
    underpayment?: { detectedAmount: string; remainingAmount: string } | null
  }>
}

export async function getAdminPaymentSettings() {
  const response = await requestJson<PaymentSettings>('/payments/admin/settings')
  if (!response) throw new ApiRequestError('The API returned no payment settings.', 502)
  return response
}

export async function saveAdminPaymentSettings(settings: PaymentSettings) {
  await requestJson<{ saved: boolean }>('/payments/admin/settings', {
    method: 'PUT',
    body: JSON.stringify({
      ...settings,
      amount: Number(settings.amount),
    }),
  })
  return getAdminPaymentSettings()
}

export async function getPaymentReviewQueue() {
  const response = await requestJson<{ submissions: PaymentReviewItem[] }>('/payments/review')
  if (!response) throw new ApiRequestError('The API returned no payments awaiting review.', 502)
  return response.submissions
}

export async function getPaymentReviewNotifications() {
  const response = await requestJson<{ unreadCount: number; notifications: AdminNotification[] }>('/payments/notifications')
  if (!response) throw new ApiRequestError('The API returned no payment notifications.', 502)
  return response
}

export async function reviewPayment(input: {
  id: string
  decision: 'approved'
  verificationNote?: string
} | {
  id: string
  decision: 'rejected'
  reason: string
}) {
  await requestJson<{ id: string; status: string }>(`/payments/review/${input.id}`, {
    method: 'PATCH',
    body: JSON.stringify(input.decision === 'approved'
      ? { decision: input.decision, verified: true, verificationNote: input.verificationNote }
      : { decision: input.decision, reason: input.reason }),
  })
}
