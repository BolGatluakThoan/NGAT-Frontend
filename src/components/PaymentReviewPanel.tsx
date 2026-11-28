import { useEffect, useRef, useState } from 'react'
import { Check, Eye, FileText, LoaderCircle, X } from 'lucide-react'
import { ApiRequestError } from '../services/http'
import { ContentImage } from './ContentImage'
import { getPaymentReceipt, getPaymentReviewQueue, reviewPayment, type PaymentReviewItem } from '../services/payments'
import { readPaymentReceipt, type ReceiptOcrProgress, type ReceiptOcrResult } from '../services/receiptOcr'

type ReceiptCheckState =
  | { status: 'processing'; progress: ReceiptOcrProgress }
  | { status: 'complete'; result: ReceiptOcrResult }
  | { status: 'error'; message: string }

export function PaymentReviewPanel() {
  const [items, setItems] = useState<PaymentReviewItem[]>([])
  const [receiptUrls, setReceiptUrls] = useState<Record<string, string>>({})
  const receiptUrlHistory = useRef<string[]>([])
  const [verified, setVerified] = useState<Record<string, boolean>>({})
  const [receiptChecks, setReceiptChecks] = useState<Record<string, ReceiptCheckState>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadQueue() {
    setError('')
    setItems(await getPaymentReviewQueue())
  }

  useEffect(() => {
    let active = true
    const receiptUrlsToRevoke = receiptUrlHistory.current
    void getPaymentReviewQueue().then((queue) => {
      if (active) setItems(queue)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load the review queue.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
      receiptUrlsToRevoke.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  async function toggleReceipt(item: PaymentReviewItem) {
    const existing = receiptUrls[item.id]
    if (existing) {
      URL.revokeObjectURL(existing)
      setReceiptUrls((current) => {
        const next = { ...current }
        delete next[item.id]
        return next
      })
      return
    }
    setError('')
    try {
      const blob = await getPaymentReceipt(item.id)
      const url = URL.createObjectURL(blob)
      receiptUrlHistory.current.push(url)
      setReceiptUrls((current) => ({ ...current, [item.id]: url }))
    } catch (loadError) {
      setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not open this receipt.')
    }
  }

  async function checkReceiptText(item: PaymentReviewItem) {
    setError('')
    setReceiptChecks((current) => ({
      ...current,
      [item.id]: { status: 'processing', progress: { status: 'Starting OCR…', progress: 0 } },
    }))
    try {
      const image = await getPaymentReceipt(item.id)
      const result = await readPaymentReceipt(image, item.transactionReference, item.amount, (progress) => {
        setReceiptChecks((current) => ({
          ...current,
          [item.id]: { status: 'processing', progress },
        }))
      })
      setReceiptChecks((current) => ({ ...current, [item.id]: { status: 'complete', result } }))
    } catch (checkError) {
      setReceiptChecks((current) => ({
        ...current,
        [item.id]: {
          status: 'error',
          message: checkError instanceof Error ? checkError.message : 'Could not read the receipt text.',
        },
      }))
    }
  }

  async function decide(item: PaymentReviewItem, decision: 'approved' | 'rejected') {
    setBusyId(item.id)
    setError('')
    setNotice('')
    try {
      if (decision === 'approved') {
        await reviewPayment({ id: item.id, decision, verificationNote: notes[item.id]?.trim() })
        setNotice(`Payment approved for ${item.studentName}.`)
      } else {
        await reviewPayment({ id: item.id, decision, reason: reasons[item.id]?.trim() ?? '' })
        setNotice(`Payment rejected for ${item.studentName}.`)
      }
      const imageUrl = receiptUrls[item.id]
      if (imageUrl) URL.revokeObjectURL(imageUrl)
      setReceiptUrls((current) => {
        const next = { ...current }
        delete next[item.id]
        return next
      })
      await loadQueue()
    } catch (reviewError) {
      setError(reviewError instanceof ApiRequestError ? reviewError.message : 'Could not update this payment.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="payment-review-section">
      <div className="section-heading">
        <div><h2>Payments awaiting review</h2><p>Verify the transaction against your actual Telebirr or bank records before approving.</p></div>
        <button className="secondary-button" type="button" onClick={() => { void loadQueue().catch((loadError: unknown) => setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not refresh the review queue.')) }} disabled={Boolean(busyId)}><LoaderCircle size={15} />Refresh</button>
      </div>
      {error && <div className="admin-message error" role="alert">{error}</div>}
      {notice && <div className="admin-message success" role="status"><Check size={15} />{notice}</div>}
      {loading ? <div className="empty-state">Loading payment reviews…</div>
        : items.length === 0 ? <div className="empty-state">There are no payments waiting for review.</div>
          : <div className="payment-review-list">{items.map((item) => {
            const receiptCheck = receiptChecks[item.id]
            return (
            <article className="payment-review-card" key={item.id}>
              <div className="payment-review-heading"><div><h3>{item.studentName}</h3><p>{item.email || item.phone || 'No contact details'} · {new Date(item.createdAt).toLocaleString()}</p></div><strong>{item.amount} {item.currency}</strong></div>
              <dl className="payment-review-details">
                <div><dt>Method</dt><dd>{item.methodLabel}{item.institutionName ? ` · ${item.institutionName}` : ''}</dd></div>
                <div><dt>Transaction reference</dt><dd>{item.transactionReference}</dd></div>
                {item.payerIdentifier && <div><dt>Payer account</dt><dd>{item.payerIdentifier}</dd></div>}
              </dl>
              {item.automatedReviewStatus === 'partial' && item.ocrDetectedAmount && (
                <div className="admin-message error" role="alert">
                  OCR estimates {item.ocrDetectedAmount} {item.currency} received;{' '}
                  {Math.max(0, Number(item.amount) - Number(item.ocrDetectedAmount)).toFixed(2)} {item.currency} may remain.
                  Verify the amount against the actual receiving account records before deciding.
                </div>
              )}
              {item.automatedReviewStatus === 'mismatch' && (
                <div className="admin-message error" role="alert">
                  OCR could not match the receipt text to the submitted reference and/or full amount. Access remains locked. Review the image and verify the transaction with the payment provider.
                </div>
              )}
              <button className="secondary-button" type="button" onClick={() => { void toggleReceipt(item) }}><Eye size={15} />{receiptUrls[item.id] ? 'Hide receipt' : 'View receipt'}</button>
              <button
                className="secondary-button"
                type="button"
                onClick={() => { void checkReceiptText(item) }}
                disabled={receiptCheck?.status === 'processing' || busyId === item.id}
              >
                {receiptCheck?.status === 'processing' ? <LoaderCircle size={15} /> : <FileText size={15} />}
                {receiptCheck?.status === 'processing' ? 'Reading receipt…' : 'Read receipt text'}
              </button>
              {receiptUrls[item.id] && <ContentImage className="payment-receipt-preview" src={receiptUrls[item.id]} alt={`Receipt uploaded by ${item.studentName}`} />}
              {receiptCheck?.status === 'processing' && (
                <p className="payment-ocr-progress" role="status">
                  {receiptCheck.progress.status}
                  {` ${Math.round(receiptCheck.progress.progress * 100)}%`}
                </p>
              )}
              {receiptCheck?.status === 'error' && (
                <div className="admin-message error" role="alert">Could not read this receipt: {receiptCheck.message}</div>
              )}
              {receiptCheck?.status === 'complete' && (
                <div className="payment-ocr-result" role="status">
                  <strong>{receiptCheck.result.referenceFound && receiptCheck.result.amountFound
                    ? 'Reference and amount found in receipt text'
                    : 'Check the receipt details manually'}</strong>
                  <p>
                    Reference: {receiptCheck.result.referenceFound ? 'found' : 'not found'}.
                    {' '}Amount: {receiptCheck.result.amountFound ? 'found' : 'not found'}.
                    {' '}OCR confidence: {Math.round(receiptCheck.result.confidence)}%.
                  </p>
                  <p>Text is read in this browser; the receipt image is not uploaded to an OCR service. This check cannot confirm payment or grant access. Verify the receiving account records before approving.</p>
                  <details>
                    <summary>Show extracted text</summary>
                    <pre>{receiptCheck.result.text || 'No readable text was found.'}</pre>
                  </details>
                </div>
              )}
              <label className="payment-review-verify">
                <input id={`payment-verified-${item.id}`} name={`payment-verified-${item.id}`} type="checkbox" checked={Boolean(verified[item.id])} onChange={(event) => setVerified((current) => ({ ...current, [item.id]: event.target.checked }))} />
                I verified this payment against the actual receiving account records.
              </label>
              <label className="auth-label" htmlFor={`review-note-${item.id}`}>Verification note (optional)</label>
              <textarea id={`review-note-${item.id}`} className="admin-textarea short" maxLength={500} value={notes[item.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))} />
              <div className="payment-review-actions">
                <button className="primary-button" type="button" disabled={busyId === item.id || !verified[item.id]} onClick={() => { void decide(item, 'approved') }}><Check size={15} />{busyId === item.id ? 'Saving…' : 'Approve access'}</button>
                <div className="payment-review-reject">
                  <input id={`review-reason-${item.id}`} name={`review-reason-${item.id}`} className="auth-input" aria-label="Reason for rejecting payment" placeholder="Reason for rejection" minLength={3} maxLength={500} value={reasons[item.id] ?? ''} onChange={(event) => setReasons((current) => ({ ...current, [item.id]: event.target.value }))} />
                  <button className="secondary-button" type="button" disabled={busyId === item.id || (reasons[item.id]?.trim().length ?? 0) < 3} onClick={() => { void decide(item, 'rejected') }}><X size={15} />Reject</button>
                </div>
              </div>
            </article>
            )
          })}</div>}
    </section>
  )
}
