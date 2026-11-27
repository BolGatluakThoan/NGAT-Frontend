import { useEffect, useState } from 'react'
import { Mail, MessageSquareText, Phone, Trash2 } from 'lucide-react'
import { ApiRequestError } from '../services/http'
import { deleteContactMessage, getContactMessages, type ContactMessage } from '../services/contact'

export function ContactMessagesPanel() {
  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void getContactMessages().then((items) => {
      if (active) setMessages(items)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load messages.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  async function removeMessage(message: ContactMessage) {
    if (!window.confirm(`Permanently delete the message from ${message.name}? This cannot be undone.`)) return
    setDeletingId(message.id)
    setError('')
    try {
      await deleteContactMessage(message.id)
      setMessages((current) => current.filter((item) => item.id !== message.id))
    } catch (deleteError) {
      setError(deleteError instanceof ApiRequestError ? deleteError.message : 'Could not delete this message.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="contact-inbox">
      <div className="section-heading"><div><h2>Contact messages</h2><p>{messages.length} recent submissions</p></div></div>
      {error && <div className="admin-message error" role="alert">{error}</div>}
      {loading ? <div className="empty-state">Loading messages…</div> : messages.length === 0 ? <div className="empty-state">No messages have been received.</div> : messages.map((message) => (
        <article className="contact-inbox-item" key={message.id}>
          <div className="contact-inbox-header">
            <div className="contact-inbox-title"><MessageSquareText size={17} /><div><h3>{message.name}</h3><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time></div></div>
            <button className="admin-delete-button" type="button" aria-label={`Delete message from ${message.name}`} title="Delete message" disabled={deletingId !== null} onClick={() => { void removeMessage(message) }}><Trash2 size={15} /></button>
          </div>
          <div className="contact-inbox-reply">
            {message.email && <a href={`mailto:${message.email}`}><Mail size={14} />{message.email}</a>}
            {message.phone && <a href={`tel:${message.phone}`}><Phone size={14} />{message.phone}</a>}
          </div>
          <p>{message.message}</p>
        </article>
      ))}
    </section>
  )
}