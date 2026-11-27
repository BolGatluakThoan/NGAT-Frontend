import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, Clipboard, CreditCard, LogOut, RefreshCw, Upload } from 'lucide-react'
import { ApiRequestError } from '../services/http'
import { getCurrentUser, logout, type AuthUser } from '../services/auth'
import {
  createPaymentSubmission,
  getMyPayments,
  getPaymentOptions,
  revealPaymentDetails,
  uploadPaymentReceipt,
  type PaymentSubmission,
} from '../services/payments'
import { readPaymentReceipt } from '../services/receiptOcr'

function receiptUploadNotice(
  uploaded: Awaited<ReturnType<typeof uploadPaymentReceipt>>,
  currency: string,
) {
  if (uploaded.accessGranted) {
    return 'The OCR check found the reference and full amount. Access is enabled for now, but an administrator will still verify the transaction.'
  }
  if (uploaded.automatedReview === 'partial' && uploaded.underpayment) {
    return `OCR estimates ${uploaded.underpayment.detectedAmount} ${currency} received, with ${uploaded.underpayment.remainingAmount} ${currency} left. Access remains locked. An administrator will verify the payment; this OCR estimate alone does not prove the receipt is fake.`
  }
  if (uploaded.automatedReview === 'mismatch') {
    return 'The text detected in the receipt does not match the transaction reference and/or full amount entered. Access remains locked; please wait for an administrator to review it. OCR can misread text, so this is not proof that the receipt is fake.'
  }
  return 'The receipt could not be automatically confirmed. Access remains locked while an administrator reviews it. An OCR mismatch does not by itself mean the receipt is fake.'
}

type PaymentPageProps = {
  user: AuthUser
  onAccessUpdated: (user: AuthUser) => void
  onLoggedOut: () => void
}

export function PaymentPage({ user, onAccessUpdated, onLoggedOut }: PaymentPageProps) {
  const [submissions, setSubmissions] = useState<PaymentSubmission[]>([])
  const [options, setOptions] = useState<Awaited<ReturnType<typeof getPaymentOptions>> | null>(null)
  const [session, setSession] = useState<Awaited<ReturnType<typeof revealPaymentDetails>> | null>(null)
  const [selectedMethodId, setSelectedMethodId] = useState('')
  const [transactionReference, setTransactionReference] = useState('')
  const [payerIdentifier, setPayerIdentifier] = useState('')
  const [receipt, setReceipt] = useState<File | null>(null)
  const [receiptFiles, setReceiptFiles] = useState<Record<string, File>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [currentTime, setCurrentTime] = useState(() => Date.now())

  const awaitingReceipt = useMemo(() => submissions.find((item) => item.status === 'awaiting_receipt'), [submissions])
  const paymentPending = useMemo(() => submissions.find((item) => item.status === 'pending'), [submissions])

  const reload = useCallback(async () => {
    setError('')
    const history = await getMyPayments()
    setSubmissions(history.submissions)
    if (history.accessStatus === 'free' || history.accessStatus === 'paid') {
      const currentUser = await getCurrentUser()
      if (currentUser) onAccessUpdated(currentUser)
      return
    }
    if (history.accessStatus === 'pending_payment' || history.accessStatus === 'expired') {
      try {
        setOptions(await getPaymentOptions())
      } catch (optionsError) {
        setOptions(null)
        if (optionsError instanceof ApiRequestError && optionsError.status === 409) {
          setNotice('Payments are currently disabled. Refresh your account status to continue.')
        } else {
          throw optionsError
        }
      }
    }
  }, [onAccessUpdated])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        await reload()
      } catch (loadError) {
        if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load payment information.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [reload])

  useEffect(() => {
    if (!session) return
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [session])

  useEffect(() => {
    if (!paymentPending) return
    const timer = window.setInterval(() => {
      void reload().catch((loadError: unknown) => setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not refresh payment status.'))
    }, 15000)
    return () => window.clearInterval(timer)
  }, [paymentPending, reload])

  const remainingSeconds = session
    ? Math.max(0, Math.ceil((new Date(session.expiresAt).getTime() - currentTime) / 1000))
    : 0
  const visibleSession = session && remainingSeconds > 0 ? session : null

  async function refreshAccess() {
    setSaving(true)
    setError('')
    try {
      const updated = await getCurrentUser()
      if (!updated) throw new ApiRequestError('Your sign-in session has expired. Sign in again.', 401)
      onAccessUpdated(updated)
      setNotice(updated.accessStatus === 'free' || updated.accessStatus === 'paid'
        ? 'Your account is ready to learn.'
        : 'Payments are still required for this account.')
    } catch (refreshError) {
      setError(refreshError instanceof ApiRequestError ? refreshError.message : 'Could not refresh account access.')
    } finally {
      setSaving(false)
    }
  }

  async function handleLogout() {
    setSaving(true)
    setError('')
    try {
      await logout()
      onLoggedOut()
    } catch (logoutError) {
      setError(logoutError instanceof ApiRequestError ? logoutError.message : 'Could not sign out. Please try again.')
      setSaving(false)
    }
  }

  async function openPaymentDetails(methodId: string) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const revealed = await revealPaymentDetails(methodId)
      setSelectedMethodId(methodId)
      setSession(revealed)
    } catch (revealError) {
      setError(revealError instanceof ApiRequestError ? revealError.message : 'Could not show payment details.')
    } finally {
      setSaving(false)
    }
  }

  async function copyRecipient() {
    if (!session || remainingSeconds <= 0) return
    try {
      await navigator.clipboard.writeText(session.method.recipientValue)
      setNotice('Payment details copied.')
    } catch {
      setError('Could not copy payment details. Select and copy the number manually.')
    }
  }

  async function uploadReceiptFor(submissionId: string, file: File) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const submission = submissions.find((item) => item.id === submissionId)
      let ocr: { referenceFound: boolean; amountFound: boolean; confidence: number; detectedAmount: string | null } | undefined
      if (submission) {
        try {
          const result = await readPaymentReceipt(file, submission.transactionReference, submission.amount, () => {})
          ocr = {
            referenceFound: result.referenceFound,
            amountFound: result.amountFound,
            confidence: result.confidence,
            detectedAmount: result.detectedAmount,
          }
        } catch (ocrError) {
          console.error('Could not read receipt for automatic review:', ocrError)
        }
      }
      const uploaded = await uploadPaymentReceipt(submissionId, file, ocr)
      setReceiptFiles((current) => {
        const next = { ...current }
        delete next[submissionId]
        return next
      })
      setReceipt(null)
      setNotice(receiptUploadNotice(uploaded, submission?.currency ?? 'ETB'))
    } catch (uploadError) {
      setError(uploadError instanceof ApiRequestError ? uploadError.message : 'Could not upload the receipt.')
      try {
        const history = await getMyPayments()
        setSubmissions(history.submissions)
      } catch (historyError) {
        setError(`${uploadError instanceof ApiRequestError ? uploadError.message : 'Could not upload the receipt.'} ${historyError instanceof ApiRequestError ? historyError.message : ''}`.trim())
      }
      setSaving(false)
      return
    }
    try {
      await reload()
    } catch (historyError) {
      setError(`Receipt uploaded, but payment status could not be refreshed: ${historyError instanceof ApiRequestError ? historyError.message : 'Please reload the page.'}`)
    } finally {
      setSaving(false)
    }
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!session || !options || remainingSeconds <= 0) {
      setError('Show the payment details again before submitting.')
      return
    }
    if (!receipt) {
      setError('Choose a screenshot or image of your payment receipt.')
      return
    }
    setSaving(true)
    try {
      const submission = await createPaymentSubmission({
        sessionId: session.id,
        transactionReference: transactionReference.trim(),
        ...(payerIdentifier.trim() ? { payerIdentifier: payerIdentifier.trim() } : {}),
      })
      let ocr: { referenceFound: boolean; amountFound: boolean; confidence: number; detectedAmount: string | null } | undefined
      try {
        const result = await readPaymentReceipt(
          receipt,
          transactionReference.trim(),
          String(options.amount),
          () => {},
        )
        ocr = {
          referenceFound: result.referenceFound,
          amountFound: result.amountFound,
          confidence: result.confidence,
          detectedAmount: result.detectedAmount,
        }
      } catch (ocrError) {
        console.error('Could not read receipt for automatic review:', ocrError)
      }
      const uploaded = await uploadPaymentReceipt(submission.id, receipt, ocr)
      setSession(null)
      setTransactionReference('')
      setPayerIdentifier('')
      setReceipt(null)
      setNotice(receiptUploadNotice(uploaded, options.currency))
    } catch (submitError) {
      setError(submitError instanceof ApiRequestError ? submitError.message : 'Could not submit this payment.')
      try {
        const history = await getMyPayments()
        setSubmissions(history.submissions)
      } catch (historyError) {
        setError(`${submitError instanceof ApiRequestError ? submitError.message : 'Could not submit this payment.'} ${historyError instanceof ApiRequestError ? historyError.message : ''}`.trim())
      }
      setSaving(false)
      return
    }
    try {
      await reload()
    } catch (historyError) {
      setError(`Receipt uploaded, but payment status could not be refreshed: ${historyError instanceof ApiRequestError ? historyError.message : 'Please reload the page.'}`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <main className="payment-page"><div className="empty-state">Loading payment information…</div></main>

  return (
    <main className="payment-page">
      <header className="payment-heading">
        <div className="payment-icon"><CreditCard size={22} /></div>
        <div><p className="eyebrow">ACCOUNT ACCESS</p><h1>{user.accessStatus === 'expired' ? 'Renew learning access' : 'Complete your registration'}</h1>
          <p>Access to lessons is enabled after a reviewer verifies your payment receipt.</p></div>
        <button className="secondary-button payment-logout" type="button" onClick={() => { void handleLogout() }} disabled={saving}>
          <LogOut size={15} />Sign out
        </button>
      </header>

      {error && <div className="admin-message error" role="alert">{error}</div>}
      {notice && <div className="admin-message success" role="status">{notice}</div>}
      {!options && (
        <section className="payment-card">
          <h2>Payment options unavailable</h2>
          <p>Payments may be turned off by the administrator. Refresh your account status to check for access changes.</p>
          <button className="primary-button" type="button" onClick={() => { void refreshAccess() }} disabled={saving}><RefreshCw size={15} />Refresh account status</button>
        </section>
      )}

      {options && (
        <>
          <section className="payment-card payment-summary">
            <div><span>Payment amount</span><strong>{options.amount} {options.currency}</strong></div>
            <div><span>Access period after approval</span><strong>{options.accessDurationDays} days</strong></div>
          </section>

          {paymentPending ? (
            <section className="payment-card payment-pending" role="status">
            <Check size={21} /><div><h2>{paymentPending.automatedReviewStatus === 'partial'
              ? 'Payment amount may be short'
              : paymentPending.automatedReviewStatus === 'mismatch'
                ? 'Receipt details do not match'
                : 'Receipt under review'}</h2>
              {paymentPending.automatedReviewStatus === 'partial' && paymentPending.ocrDetectedAmount
                ? <p>The receipt OCR estimates {paymentPending.ocrDetectedAmount} {paymentPending.currency} paid. The estimated amount left is {Math.max(0, Number(paymentPending.amount) - Number(paymentPending.ocrDetectedAmount)).toFixed(2)} {paymentPending.currency}. This is unverified; access stays locked until the payment is confirmed.</p>
                : paymentPending.automatedReviewStatus === 'mismatch'
                  ? <p>The text detected in your receipt does not match the reference and/or full amount entered. Access remains locked; please wait for administrator review. OCR can misread text, so this does not prove the receipt is fake.</p>
                  : paymentPending.automatedReviewStatus === 'uncertain'
                  ? <p>The receipt could not be automatically confirmed. Access remains locked while an administrator reviews it. An OCR mismatch alone does not mean the receipt is fake.</p>
                : <p>Your transaction reference is {paymentPending.transactionReference}. Learning access will be enabled after approval.</p>}
              </div>
              <button className="secondary-button" type="button" onClick={() => { void reload().catch((loadError: unknown) => setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not refresh payment status.')) }} disabled={saving}><RefreshCw size={15} />Refresh status</button>
            </section>
          ) : !awaitingReceipt && (
            <form className="payment-card payment-form" onSubmit={(event) => { void submitPayment(event) }}>
              <h2>Pay using one of these methods</h2>
              <div className="payment-methods">
                {options.methods.map((method) => (
                  <button
                    className={`payment-method ${selectedMethodId === method.id ? 'selected' : ''}`}
                    type="button"
                    key={method.id}
                    onClick={() => { void openPaymentDetails(method.id) }}
                    disabled={saving}
                  >
                    <strong>{method.label}</strong><span>{method.institutionName || method.type.replaceAll('_', ' ')}</span>
                  </button>
                ))}
              </div>

              {visibleSession && (
                <div className="payment-reveal">
                  <div className="payment-reveal-heading"><div><h3>{visibleSession.method.label}</h3><p>Details are visible for {Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, '0')} minutes.</p></div><button className="secondary-button" type="button" onClick={() => { void copyRecipient() }}><Clipboard size={15} />Copy</button></div>
                  <dl>
                    {visibleSession.method.institutionName && <div><dt>Bank / service</dt><dd>{visibleSession.method.institutionName}</dd></div>}
                    <div><dt>Account holder</dt><dd>{visibleSession.method.accountHolder}</dd></div>
                    <div><dt>Account / phone number</dt><dd className="payment-recipient">{visibleSession.method.recipientValue}</dd></div>
                    {visibleSession.method.instructions && <div><dt>Instructions</dt><dd>{visibleSession.method.instructions}</dd></div>}
                  </dl>
                </div>
              )}

              {visibleSession && (
                <div className="payment-submit-fields">
                  <label className="auth-label" htmlFor="transaction-reference">Transaction reference</label>
                  <input id="transaction-reference" className="auth-input" required minLength={2} maxLength={120} value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} />
                  <label className="auth-label" htmlFor="payer-identifier">Payer phone / account (optional)</label>
                  <input id="payer-identifier" className="auth-input" maxLength={120} value={payerIdentifier} onChange={(event) => setPayerIdentifier(event.target.value)} />
                  <label className="auth-label" htmlFor="payment-receipt">Receipt image (JPEG, PNG, WebP; up to 5 MB)</label>
                  <input id="payment-receipt" className="auth-input payment-file" type="file" accept="image/jpeg,image/png,image/webp" required onChange={(event) => setReceipt(event.target.files?.[0] ?? null)} />
                  <button className="primary-button" type="submit" disabled={saving || remainingSeconds <= 0}><Upload size={15} />{saving ? 'Submitting…' : 'Submit payment and receipt'}</button>
                </div>
              )}
            </form>
          )}

          {awaitingReceipt && (
            <section className="payment-card payment-pending">
              <Upload size={21} /><div><h2>Receipt needed</h2><p>Enter transaction reference {awaitingReceipt.transactionReference} has been saved. Upload your receipt to send it for review.</p>
                <label className="auth-label" htmlFor={`receipt-${awaitingReceipt.id}`}>Receipt image (JPEG, PNG, WebP; up to 5 MB)</label>
                <input id={`receipt-${awaitingReceipt.id}`} className="auth-input payment-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) setReceiptFiles((current) => ({ ...current, [awaitingReceipt.id]: file }))
                }} />
                <button className="primary-button" type="button" disabled={saving || !receiptFiles[awaitingReceipt.id]} onClick={() => { const file = receiptFiles[awaitingReceipt.id]; if (file) void uploadReceiptFor(awaitingReceipt.id, file) }}><Upload size={15} />Upload receipt</button>
              </div>
            </section>
          )}

          {submissions.some((item) => item.status === 'rejected') && (
            <section className="payment-card payment-history">
              <h2>Previous payment attempts</h2>
              {submissions.filter((item) => item.status === 'rejected').map((item) => (
                <div className="payment-history-row" key={item.id}>
                  <div><strong>{item.methodLabel}</strong><span>{item.amount} {item.currency} · {new Date(item.createdAt).toLocaleString()}</span></div>
                  <p>Not approved: {item.rejectionReason || 'Please contact a reviewer for details.'}</p>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  )
}
