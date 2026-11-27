import { useState, type FormEvent } from 'react'
import { Check, LoaderCircle, Send } from 'lucide-react'
import { submitContactMessage } from '../services/contact'
import { ApiRequestError } from '../services/http'

export function ContactMessageForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSent(false)
    if (!email.trim() && !phone.trim()) {
      setError('Provide an email address or phone number so the team can reply.')
      return
    }
    setSubmitting(true)
    try {
      await submitContactMessage({
        name: name.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        message: message.trim(),
      })
      setName('')
      setEmail('')
      setPhone('')
      setMessage('')
      setSent(true)
    } catch (submitError) {
      setError(submitError instanceof ApiRequestError ? submitError.message : 'Could not send your message. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <div className="contact-form-heading"><h2>Send us a message</h2><p>We’ll use your contact details to reply.</p></div>
      <label className="auth-label" htmlFor="contact-name">Your name</label>
      <input id="contact-name" className="auth-input" required maxLength={100} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
      <label className="auth-label" htmlFor="contact-email">Email address <span>(optional)</span></label>
      <input id="contact-email" className="auth-input" type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      <label className="auth-label" htmlFor="contact-phone">Phone number <span>(optional, include country code)</span></label>
      <input id="contact-phone" className="auth-input" type="tel" placeholder="+251..." autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
      <p className="auth-field-hint">Provide an email address or phone number so the team can reply.</p>
      <label className="auth-label" htmlFor="contact-message">Message</label>
      <textarea id="contact-message" className="admin-textarea contact-message-input" required maxLength={3000} rows={6} value={message} onChange={(event) => setMessage(event.target.value)} />
      {error && <div className="auth-error" role="alert">{error}</div>}
      {sent && <div className="contact-success" role="status"><Check size={16} /> Message sent. The NGAT team will get back to you.</div>}
      <button className="primary-button" type="submit" disabled={submitting}>{submitting ? <LoaderCircle size={16} className="auth-spinner" /> : <Send size={16} />}{submitting ? 'Sending…' : 'Send message'}</button>
    </form>
  )
}