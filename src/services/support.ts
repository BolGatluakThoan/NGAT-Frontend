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
  allowGuestCourseAccess: boolean
  telegramAgentEnabled: boolean
  telegramAgentUsername: string
  telegramAgentInstructions: string
  telegramAgentUseGeneralKnowledge: boolean
  telegramAgentHandoffEnabled: boolean
  showContactsOnLogin: boolean
  showContactsOnContactPage: boolean
  showContactPageLinkOnLogin: boolean
  showContactPageLinkOnRegistration: boolean
  showAboutPageLinkOnLogin: boolean
  showAboutPageLinkOnRegistration: boolean
  showAboutPageLinkInFooter: boolean
  showContactPageLinkInFooter: boolean
  showContactFormOnLogin: boolean
  showContactFormOnContactPage: boolean
}

const emptySettings: ContactSettings = {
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
}

const guestCourseAccessKey = 'ngat-guest-course-access'

export function getCachedGuestCourseAccess() {
  return localStorage.getItem(guestCourseAccessKey) === 'true'
}

function cacheGuestCourseAccess(enabled: boolean) {
  try {
    localStorage.setItem(guestCourseAccessKey, String(enabled))
  } catch (error) {
    console.error('Could not cache the public course access setting:', error)
  }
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
    allowGuestCourseAccess: config.allowGuestCourseAccess === true,
    telegramAgentEnabled: config.telegramAgentEnabled === true,
    telegramAgentUsername: typeof config.telegramAgentUsername === 'string' ? config.telegramAgentUsername : '',
    telegramAgentInstructions: typeof config.telegramAgentInstructions === 'string' ? config.telegramAgentInstructions : '',
    telegramAgentUseGeneralKnowledge: config.telegramAgentUseGeneralKnowledge !== false,
    telegramAgentHandoffEnabled: config.telegramAgentHandoffEnabled !== false,
    showContactsOnLogin: config.showContactsOnLogin === true,
    showContactsOnContactPage: config.showContactsOnContactPage === true,
    showContactPageLinkOnLogin: config.showContactPageLinkOnLogin === true,
    showContactPageLinkOnRegistration: config.showContactPageLinkOnRegistration === true,
    showAboutPageLinkOnLogin: config.showAboutPageLinkOnLogin !== false,
    showAboutPageLinkOnRegistration: config.showAboutPageLinkOnRegistration !== false,
    showAboutPageLinkInFooter: config.showAboutPageLinkInFooter !== false,
    showContactPageLinkInFooter: config.showContactPageLinkInFooter !== false,
    showContactFormOnLogin: config.showContactFormOnLogin === true,
    showContactFormOnContactPage: config.showContactFormOnContactPage === true,
  }
}

export async function getContactSettings(): Promise<ContactSettings> {
  const settings = parseSettings(await requestJson<unknown>('/config'))
  cacheGuestCourseAccess(settings.allowGuestCourseAccess)
  return settings
}

export async function saveContactSettings(settings: Partial<ContactSettings>): Promise<ContactSettings> {
  const saved = await requestJson<Record<string, unknown>>('/config', {
    method: 'PUT',
    body: JSON.stringify(settings),
  })
  const parsedSettings = parseSettings(saved)
  cacheGuestCourseAccess(parsedSettings.allowGuestCourseAccess)
  return parsedSettings
}