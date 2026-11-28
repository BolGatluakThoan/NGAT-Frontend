import { apiUrl } from './http'

const apiAssetPrefixes = [
  '/api/v1/content/assets/',
  '/api/v1/content/user-assets/',
  '/api/v1/branding-assets/',
  '/content/user-assets/',
]

export function resolveImageUrl(value: string) {
  const imageUrl = value.trim()
  const apiPath = imageUrl.startsWith('/api/v1/')
    ? imageUrl.slice('/api/v1'.length)
    : imageUrl

  if (apiAssetPrefixes.some((prefix) => imageUrl.startsWith(prefix))) {
    return apiUrl(apiPath)
  }

  return imageUrl
}

export function imageNeedsApiCredentials(value: string) {
  try {
    const imageUrl = new URL(resolveImageUrl(value), window.location.href)
    const apiOrigin = new URL(apiUrl('/'), window.location.href).origin
    return imageUrl.origin === apiOrigin
      && ['/api/v1/content/assets/', '/api/v1/content/user-assets/']
        .some((prefix) => imageUrl.pathname.startsWith(prefix))
  } catch {
    return false
  }
}

export function isSafeImageUrl(value: string) {
  const urlValue = value.trim()
  const pathname = urlValue.split(/[?#]/, 1)[0] ?? ''
  if (pathname.startsWith('/api/v1/content/user-assets/') || pathname.startsWith('/api/v1/content/assets/') || pathname.startsWith('/api/v1/branding-assets/')) {
    try {
      const decodedPath = decodeURIComponent(pathname)
      if (!decodedPath.includes('\\')
        && ![...decodedPath].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
        && !decodedPath.split('/').some((segment) => segment === '.' || segment === '..')) return true
    } catch {
      return false
    }
  }

  try {
    const url = new URL(urlValue)
    return (url.protocol === 'https:' || url.protocol === 'http:')
      && Boolean(url.hostname)
      && !url.username
      && !url.password
  } catch {
    return false
  }
}
