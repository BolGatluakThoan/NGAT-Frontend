import { useEffect, useState, type FormEvent } from 'react'
import { Check, Plus, Save, Trash2 } from 'lucide-react'
import { SupportContacts } from './SupportContacts'
import { ApiRequestError } from '../services/http'
import { getContactSettings, saveContactSettings, type ContactPlatform, type ContactSettings } from '../services/support'

const platforms: ContactPlatform[] = ['telegram', 'whatsapp', 'facebook', 'instagram', 'youtube', 'tiktok', 'linkedin', 'website', 'email', 'phone', 'other']

const platformLabels: Record<ContactPlatform, string> = {
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  instagram: 'Instagram',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  linkedin: 'LinkedIn',
  website: 'Website',
  email: 'Email',
  phone: 'Phone number',
  other: 'Other link',
}

export function ContactSettingsPanel() {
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
  const [newPlatform, setNewPlatform] = useState<ContactPlatform>('telegram')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void getContactSettings().then((loaded) => {
      if (active) setSettings(loaded)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load contact settings.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  function addContact() {
    setSettings((current) => ({
      ...current,
      contacts: [...current.contacts, {
        id: crypto.randomUUID(),
        platform: newPlatform,
        label: platformLabels[newPlatform],
        value: '',
        showOnLogin: false,
        showOnContactPage: false,
      }],
    }))
  }

  function updateContact(id: string, update: (contact: ContactSettings['contacts'][number]) => ContactSettings['contacts'][number]) {
    setSettings((current) => ({
      ...current,
      contacts: current.contacts.map((contact) => contact.id === id
        ? update(contact)
        : contact),
    }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const saved = await saveContactSettings(settings)
      setSettings(saved)
      setNotice('Contact settings saved.')
    } catch (saveError) {
      setError(saveError instanceof ApiRequestError ? saveError.message : 'Could not save contact settings.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="empty-state">Loading contact settings…</div>

  return (
    <form className="contact-settings-panel" onSubmit={submit}>
      <div className="section-heading"><div><h2>Contact details and page links</h2><p>Choose where contacts, forms, and About or Contact links appear. Save your changes to apply them.</p></div></div>
      <div className="section-heading"><div><h2>Public course access</h2><p>When enabled, the home page shows a Browse courses button. Visitors can read published lessons without signing in; sign-in remains available from the guest page.</p></div></div>
      <label className="admin-checkbox">
        <input id="allow-guest-course-access" name="allowGuestCourseAccess" type="checkbox" checked={settings.allowGuestCourseAccess} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, allowGuestCourseAccess: event.target.checked }))} />
        <span>Let visitors enter as guests and access published courses</span>
      </label>
      <div className="section-heading"><div><h2>Telegram AI support</h2><p>Connect an AI assistant to your Telegram bot. Server credentials are configured separately and must never be entered here.</p></div></div>
      <label className="admin-checkbox">
        <input id="telegram-agent-enabled" name="telegramAgentEnabled" type="checkbox" checked={settings.telegramAgentEnabled} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, telegramAgentEnabled: event.target.checked }))} />
        <span>Enable the Telegram support assistant</span>
      </label>
      <label className="auth-label" htmlFor="telegram-agent-username">Telegram bot username</label>
      <input id="telegram-agent-username" name="telegramAgentUsername" className="auth-input" maxLength={32} placeholder="YourSupportBot" value={settings.telegramAgentUsername} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, telegramAgentUsername: event.target.value.replace(/^@/, '') }))} />
      <p className="contact-intro">Create a bot with Telegram’s BotFather, then set its token, webhook secret, and Neon AI Gateway credentials in the server environment. The assistant guidance below is included in public app settings; do not enter secrets or private information. See the server README for setup steps.</p>
      <label className="admin-checkbox">
        <input id="telegram-agent-general-knowledge" name="telegramAgentUseGeneralKnowledge" type="checkbox" checked={settings.telegramAgentUseGeneralKnowledge} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, telegramAgentUseGeneralKnowledge: event.target.checked }))} />
        <span>Allow general-knowledge answers as well as NGAT course information</span>
      </label>
      <label className="admin-checkbox">
        <input id="telegram-agent-handoff" name="telegramAgentHandoffEnabled" type="checkbox" checked={settings.telegramAgentHandoffEnabled} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, telegramAgentHandoffEnabled: event.target.checked }))} />
        <span>Offer the configured human Telegram contact when the assistant is unsure</span>
      </label>
      <label className="auth-label" htmlFor="telegram-agent-instructions">Public guidance for the assistant</label>
      <textarea id="telegram-agent-instructions" name="telegramAgentInstructions" className="admin-textarea short" maxLength={3000} value={settings.telegramAgentInstructions} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, telegramAgentInstructions: event.target.value }))} placeholder="Optional: describe NGAT, preferred language, or support guidance." />
      <label className="admin-checkbox">
        <input id="show-contacts-on-login" name="showContactsOnLogin" type="checkbox" checked={settings.showContactsOnLogin} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showContactsOnLogin: event.target.checked }))} />
        <span>Show selected contacts on the sign-in page</span>
      </label>
      <label className="admin-checkbox">
        <input id="show-contacts-on-contact-page" name="showContactsOnContactPage" type="checkbox" checked={settings.showContactsOnContactPage} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showContactsOnContactPage: event.target.checked }))} />
        <span>Show selected contacts on the Contact page</span>
      </label>
      <label className="admin-checkbox">
        <input id="show-contact-page-link-on-login" name="showContactPageLinkOnLogin" type="checkbox" checked={settings.showContactPageLinkOnLogin} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showContactPageLinkOnLogin: event.target.checked }))} />
        <span>Show the Contact page link on the sign-in page</span>
      </label>
      <label className="admin-checkbox">
        <input id="show-contact-page-link-on-registration" name="showContactPageLinkOnRegistration" type="checkbox" checked={settings.showContactPageLinkOnRegistration} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showContactPageLinkOnRegistration: event.target.checked }))} />
        <span>Show the Contact page link on the registration page</span>
      </label>
      <label className="admin-checkbox">
        <input id="show-about-page-link-on-login" name="showAboutPageLinkOnLogin" type="checkbox" checked={settings.showAboutPageLinkOnLogin} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showAboutPageLinkOnLogin: event.target.checked }))} />
        <span>Show the About page link on the sign-in page</span>
      </label>
      <label className="admin-checkbox">
        <input id="show-about-page-link-on-registration" name="showAboutPageLinkOnRegistration" type="checkbox" checked={settings.showAboutPageLinkOnRegistration} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showAboutPageLinkOnRegistration: event.target.checked }))} />
        <span>Show the About page link on the registration page</span>
      </label>
      <label className="admin-checkbox">
        <input id="show-about-page-link-in-footer" name="showAboutPageLinkInFooter" type="checkbox" checked={settings.showAboutPageLinkInFooter} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showAboutPageLinkInFooter: event.target.checked }))} />
        <span>Show the About page link in the signed-in app footer</span>
      </label>
      <label className="admin-checkbox">
        <input id="show-contact-page-link-in-footer" name="showContactPageLinkInFooter" type="checkbox" checked={settings.showContactPageLinkInFooter} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showContactPageLinkInFooter: event.target.checked }))} />
        <span>Show the Contact page link in the signed-in app footer</span>
      </label>
      <label className="admin-checkbox">
        <input id="show-contact-form-on-login" name="showContactFormOnLogin" type="checkbox" checked={settings.showContactFormOnLogin} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showContactFormOnLogin: event.target.checked }))} />
        <span>Show the message form on the sign-in page</span>
      </label>
      <label className="admin-checkbox">
        <input id="show-contact-form-on-contact-page" name="showContactFormOnContactPage" type="checkbox" checked={settings.showContactFormOnContactPage} disabled={saving} onChange={(event) => setSettings((current) => ({ ...current, showContactFormOnContactPage: event.target.checked }))} />
        <span>Show the message form on the Contact page</span>
      </label>
      <div className="contact-add-row">
        <select id="new-contact-platform" name="newContactPlatform" className="auth-input" aria-label="New contact platform" value={newPlatform} onChange={(event) => setNewPlatform(event.target.value as ContactPlatform)}>
          {platforms.map((platform) => <option key={platform} value={platform}>{platformLabels[platform]}</option>)}
        </select>
        <button className="secondary-button" type="button" onClick={addContact} disabled={settings.contacts.length >= 20}><Plus size={15} /> Add contact</button>
      </div>
      {settings.contacts.length === 0 ? <div className="empty-state">No contact methods added.</div> : (
        <div className="contact-settings-list">
          {settings.contacts.map((contact) => (
            <fieldset className="contact-setting" key={contact.id}>
              <div className="contact-setting-preview"><SupportContacts contacts={[contact]} /></div>
              <div className="admin-two-fields">
                <div>
                  <label className="auth-label" htmlFor={`contact-platform-${contact.id}`}>Platform</label>
                  <select id={`contact-platform-${contact.id}`} className="auth-input" value={contact.platform} onChange={(event) => {
                    const platform = event.target.value as ContactPlatform
                    updateContact(contact.id, (current) => ({
                      ...current,
                      label: current.label === platformLabels[contact.platform] ? platformLabels[platform] : current.label,
                      platform,
                    }))
                  }}>
                    {platforms.map((platform) => <option key={platform} value={platform}>{platformLabels[platform]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="auth-label" htmlFor={`contact-label-${contact.id}`}>Display label</label>
                  <input id={`contact-label-${contact.id}`} className="auth-input" required maxLength={80} value={contact.label} onChange={(event) => updateContact(contact.id, (current) => ({ ...current, label: event.target.value }))} />
                </div>
              </div>
              <label className="auth-label" htmlFor={`contact-value-${contact.id}`}>{contact.platform === 'phone' ? 'Phone number' : contact.platform === 'email' ? 'Email address' : 'Username, number, or link'}</label>
              <input id={`contact-value-${contact.id}`} className="auth-input" required maxLength={300} value={contact.value} onChange={(event) => updateContact(contact.id, (current) => ({ ...current, value: event.target.value }))} />
              <div className="contact-setting-actions">
                <label className="admin-checkbox"><input id={`contact-login-${contact.id}`} name={`contactLogin-${contact.id}`} type="checkbox" checked={contact.showOnLogin} disabled={saving} onChange={(event) => updateContact(contact.id, (current) => ({ ...current, showOnLogin: event.target.checked }))} /><span>Show on sign-in page</span></label>
                <label className="admin-checkbox"><input id={`contact-page-${contact.id}`} name={`contactPage-${contact.id}`} type="checkbox" checked={contact.showOnContactPage} disabled={saving} onChange={(event) => updateContact(contact.id, (current) => ({ ...current, showOnContactPage: event.target.checked }))} /><span>Show on Contact page</span></label>
                <button className="admin-delete-button" type="button" aria-label={`Remove ${contact.label}`} onClick={() => setSettings((current) => ({ ...current, contacts: current.contacts.filter((entry) => entry.id !== contact.id) }))}><Trash2 size={15} /></button>
              </div>
            </fieldset>
          ))}
        </div>
      )}
      {error && <div className="admin-message error" role="alert">{error}</div>}
      {notice && <div className="admin-message success" role="status"><Check size={15} />{notice}</div>}
      <button className="primary-button" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving…' : 'Save contact settings'}</button>
    </form>
  )
}