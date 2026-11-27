import { CreditCard } from 'lucide-react'
import { PaymentReviewPanel } from '../components/PaymentReviewPanel'

export function PaymentReviewPage() {
  return (
    <div className="admin-page payment-review-page">
      <div className="admin-heading">
        <div><p className="eyebrow">PAYMENT REVIEW</p><h1>Review receipts</h1><p>Confirm transactions against the receiving account before granting access.</p></div>
        <div className="admin-badge"><CreditCard size={17} /> Reviewer</div>
      </div>
      <PaymentReviewPanel />
    </div>
  )
}
