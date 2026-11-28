import { requestJson } from './http'

export type ContactPlatform = 'telegram' | 'whatsapp' | 'facebook' | 'instagram' | 'youtube' | 'tiktok' | 'linkedin' | 'website' | 'email' | 'phone' | 'other'

export type SupportContact = {
  id: string
  platform: ContactPlatform
  label: string
  value: string
  showOnLogin: boolean
  showOnContactPage: boolean
}

export type ContactSettings = {
  contacts: SupportContact[]
  showContactsOnLogin: boolean
  showContactsOnContactPage: boolean
  showContactPageLinkOnLogin: boolean
  showAboutPageLinkOnLogin: boolean
  showAboutPageLinkInFooter: boolean
  showContactPageLinkInFooter: boolean
  showContactFormOnLogin: boolean
  showContactFormOnContactPage: boolean
}

const emptySettings: ContactSettings = {
  contacts: [],
  showContactsOnLogin: false,
  showContactsOnContactPage: false,
  showContactPageLinkOnLogin: false,
  showAboutPageLinkOnLogin: true,
  showAboutPageLinkInFooter: true,
  showContactPageLinkInFooter: true,
  showContactFormOnLogin: false,
  showContactFormOnContactPage: false,
}

function parseSettings(value: unknown): ContactSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return emptySettings
  const config = value as Record<string, unknown>
  const contacts = Array.isArray(config.contacts) ? config.contacts.flatMap((entry): SupportContact[] => {
    if (typeof entry !== 'object' || entry === null) return []
    const contact = entry as Record<string, unknown>
    if (typeof contact.id !== 'string'
      || typeof contact.platform !== 'string'
      || typeof contact.label !== 'string'
      || typeof contact.value !== 'string'
      || typeof contact.showOnLogin !== 'boolean') return []
    return [{
      id: contact.id,
      platform: contact.platform as ContactPlatform,
      label: contact.label,
      value: contact.value,
      showOnLogin: contact.showOnLogin,
      showOnContactPage: contact.showOnContactPage === true,
    }]
  }) : []
  return {
    contacts,
    showContactsOnLogin: config.showContactsOnLogin === true,
    showContactsOnContactPage: config.showContactsOnContactPage === true,
    showContactPageLinkOnLogin: config.showContactPageLinkOnLogin === true,
    showAboutPageLinkOnLogin: config.showAboutPageLinkOnLogin !== false,
    showAboutPageLinkInFooter: config.showAboutPageLinkInFooter !== false,
    showContactPageLinkInFooter: config.showContactPageLinkInFooter !== false,
    showContactFormOnLogin: config.showContactFormOnLogin === true,
    showContactFormOnContactPage: config.showContactFormOnContactPage === true,
  }
}

export async function getContactSettings(): Promise<ContactSettings> {
  return parseSettings(await requestJson<unknown>('/config'))
}

export async function saveContactSettings(settings: Partial<ContactSettings>): Promise<ContactSettings> {
  const saved = await requestJson<Record<string, unknown>>('/config', {
    method: 'PUT',
    body: JSON.stringify(settings),
  })
  return parseSettings(saved)
}