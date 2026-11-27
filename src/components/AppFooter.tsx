import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SupportContacts } from './SupportContacts'
import { getContactSettings, type ContactSettings } from '../services/support'
import { defaultBrandingSettings, getBrandingSettings, type BrandingSettings } from '../services/branding'

export function AppFooter() {
  const [settings, setSettings] = useState<ContactSettings>({
    contacts: [],
    showContactsOnLogin: false,
    showContactsOnContactPage: false,
    showContactPageLinkOnLogin: false,
    showContactFormOnLogin: false,
    showContactFormOnContactPage: false,
  })
  const [branding, setBranding] = useState<BrandingSettings>(defaultBrandingSettings)

  useEffect(() => {
    let active = true
    void getContactSettings().then((value) => {
      if (active) setSettings(value)
    }).catch(() => undefined)
    void getBrandingSettings().then((value) => {
      if (active) setBranding(value)
    }).catch(() => undefined)
    return () => { active = false }
  }, [])

  return (
    <footer className="app-footer">
      <div className="app-footer-copy">
        {branding.footerCredit.trim() && <span>{branding.footerCredit}</span>}
        <span>&copy; {new Date().getFullYear()} NGAT Master Guide. All rights reserved.</span>
      </div>
      <SupportContacts contacts={settings.contacts} />
      <Link to="/about">About</Link>
      <Link to="/contact">Contact</Link>
    </footer>
  )
}