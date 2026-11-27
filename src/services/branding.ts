import { requestJson } from './http'

export type BrandingSettings = {
  logoType: 'text' | 'link' | 'upload'
  logoText: string
  logoImageUrl: string | null
  welcomeKicker: string
  welcomeTitle: string
  welcomeBody: string
  welcomeBackgroundImageUrl: string | null
  footerCredit: string
}

export const defaultBrandingSettings: BrandingSettings = {
  logoType: 'text',
  logoText: 'NGAT',
  logoImageUrl: null,
  welcomeKicker: 'YOUR LEARNING JOURNEY',
  welcomeTitle: 'Small steps.\nBig futures.',
  welcomeBody: 'Learn at your pace, practice with purpose, and keep moving toward your goals.',
  welcomeBackgroundImageUrl: null,
  footerCredit: 'Made with love by Bol Gatluak Thoan and Gatlat wal Rik',
}

function parseBranding(value: unknown): BrandingSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return defaultBrandingSettings
  const branding = value as Partial<BrandingSettings>
  return {
    logoType: branding.logoType === 'link' || branding.logoType === 'upload' ? branding.logoType : 'text',
    logoText: typeof branding.logoText === 'string' && branding.logoText.trim() ? branding.logoText : defaultBrandingSettings.logoText,
    logoImageUrl: typeof branding.logoImageUrl === 'string' ? branding.logoImageUrl : null,
    welcomeKicker: typeof branding.welcomeKicker === 'string' && branding.welcomeKicker.trim() ? branding.welcomeKicker : defaultBrandingSettings.welcomeKicker,
    welcomeTitle: typeof branding.welcomeTitle === 'string' && branding.welcomeTitle.trim() ? branding.welcomeTitle : defaultBrandingSettings.welcomeTitle,
    welcomeBody: typeof branding.welcomeBody === 'string' && branding.welcomeBody.trim() ? branding.welcomeBody : defaultBrandingSettings.welcomeBody,
    welcomeBackgroundImageUrl: typeof branding.welcomeBackgroundImageUrl === 'string' ? branding.welcomeBackgroundImageUrl : null,
    footerCredit: typeof branding.footerCredit === 'string' ? branding.footerCredit : defaultBrandingSettings.footerCredit,
  }
}

export async function getBrandingSettings() {
  const response = await requestJson<Record<string, unknown>>('/config')
  return parseBranding(response?.branding)
}

export async function saveBrandingSettings(branding: BrandingSettings) {
  const response = await requestJson<{ branding: unknown }>('/config', {
    method: 'PUT',
    body: JSON.stringify({ branding }),
  })
  return parseBranding(response?.branding)
}