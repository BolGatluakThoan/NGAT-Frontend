import {
  BriefcaseBusiness, Camera, CirclePlay, Globe, Link2, Mail, MessageCircle, Music2, Phone, Send, Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { SupportContact } from '../services/support'

const platformIcons: Record<SupportContact['platform'], LucideIcon> = {
  telegram: Send,
  whatsapp: MessageCircle,
  facebook: Users,
  instagram: Camera,
  youtube: CirclePlay,
  tiktok: Music2,
  linkedin: BriefcaseBusiness,
  website: Globe,
  email: Mail,
  phone: Phone,
  other: Link2,
}

function safeWebUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

function getContactHref(contact: SupportContact): string | undefined {
  if (contact.platform === 'phone') {
    const number = contact.value.replace(/[^+\d]/g, '')
    return number ? `tel:${number}` : undefined
  }
  if (contact.platform === 'email') return `mailto:${contact.value}`

  const directUrl = safeWebUrl(contact.value)
  if (directUrl) return directUrl
  const handle = contact.value.trim().replace(/^@/, '')
  const roots: Partial<Record<SupportContact['platform'], string>> = {
    telegram: 'https://t.me/',
    whatsapp: 'https://wa.me/',
    facebook: 'https://facebook.com/',
    instagram: 'https://instagram.com/',
    youtube: 'https://youtube.com/@',
    tiktok: 'https://tiktok.com/@',
    linkedin: 'https://linkedin.com/in/',
  }
  if (roots[contact.platform]) return `${roots[contact.platform]}${encodeURIComponent(handle)}`
  return undefined
}

type SupportContactsProps = {
  contacts: SupportContact[]
  loginOnly?: boolean
  contactPageOnly?: boolean
}

export function SupportContacts({ contacts, loginOnly = false, contactPageOnly = false }: SupportContactsProps) {
  const visibleContacts = contacts.filter((contact) => (
    (!loginOnly || contact.showOnLogin)
    && (!contactPageOnly || contact.showOnContactPage)
  ))
  if (visibleContacts.length === 0) return null

  return (
    <div className="support-contacts">
      {visibleContacts.map((contact) => {
        const Icon = platformIcons[contact.platform] ?? Link2
        const href = getContactHref(contact)
        const content = <>
          <Icon size={17} aria-hidden="true" />
          <span>{contact.platform === 'phone' ? `${contact.label}: ${contact.value}` : contact.label}</span>
        </>
        return href ? (
          <a key={contact.id} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer' : undefined}>
            {content}
          </a>
        ) : (
          <span key={contact.id} className="support-contact-text">{content}</span>
        )
      })}
    </div>
  )
}