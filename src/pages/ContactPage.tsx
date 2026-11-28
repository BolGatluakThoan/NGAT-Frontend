import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SupportContacts } from '../components/SupportContacts'
import { ContactMessageForm } from '../components/ContactMessageForm'
import { getContactSettings, type ContactSettings } from '../services/support'

export function ContactPage() {
  const [settings, setSettings] = useState<ContactSettings>({
    contacts: [],
    allowGuestCourseAccess: false,
    telegramAgentEnabled: false,
    telegramAgentUsername: '',
    telegramAgentInstructions: '',
    telegramAgentUseGeneralKnowledge: true,
    telegramAgentHandoffEnabled: true,
    showContactsOnLogin: false,
    showContactsOnContactPage: false,
    showContactPageLinkOnLogin: false,
    showContactPageLinkOnRegistration: false,
    showAboutPageLinkOnLogin: true,
    showAboutPageLinkOnRegistration: true,
    showAboutPageLinkInFooter: true,
    showContactPageLinkInFooter: true,
    showContactFormOnLogin: false,
    showContactFormOnContactPage: false,
  })
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [settingsError, setSettingsError] = useState('')

  useEffect(() => {
    let active = true
    void getContactSettings().then((value) => {
      if (active) {
        setSettings(value)
        setSettingsError('')
      }
    }).catch((error: unknown) => {
      if (active) setSettingsError(error instanceof Error ? error.message : 'Could not load contact settings.')
    }).finally(() => {
      if (active) setSettingsLoaded(true)
    })
    return () => { active = false }
  }, [])

  return (
    <main className="contact-page">
      <Link className="back-link" to="/">Back to NGAT</Link>
      <p className="eyebrow">NGAT MASTER GUIDE</p>
      <h1>Contact</h1>
      <p className="contact-intro">Reach our team through the channels below.</p>
      {settingsError && <div className="empty-state" role="alert">{settingsError}</div>}
      {settingsLoaded && !settingsError && settings.showContactsOnContactPage && (
        <SupportContacts contacts={settings.contacts} contactPageOnly />
      )}
      {settingsLoaded && !settingsError && settings.telegramAgentEnabled && settings.telegramAgentUsername && (
        <section className="telegram-agent-contact">
          <h2>Ask our AI support assistant</h2>
          <p>Get help with NGAT courses and general questions on Telegram. The assistant may not know every answer; it can direct you to human support.</p>
          <p className="telegram-agent-privacy">Messages are processed by an AI service and briefly retained to continue your conversation. Please do not send passwords or sensitive personal information.</p>
          <a className="primary-button" href={`https://t.me/${encodeURIComponent(settings.telegramAgentUsername)}`} target="_blank" rel="noreferrer">Chat on Telegram</a>
        </section>
      )}
      {settingsLoaded && !settingsError && settings.showContactFormOnContactPage && <ContactMessageForm />}
    </main>
  )
}