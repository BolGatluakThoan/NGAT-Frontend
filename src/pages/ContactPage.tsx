import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SupportContacts } from '../components/SupportContacts'
import { ContactMessageForm } from '../components/ContactMessageForm'
import { getContactSettings, type ContactSettings } from '../services/support'

export function ContactPage() {
  const [settings, setSettings] = useState<ContactSettings>({
    contacts: [],
    allowGuestCourseAccess: false,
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
      {settingsLoaded && !settingsError && settings.showContactFormOnContactPage && <ContactMessageForm />}
    </main>
  )
}