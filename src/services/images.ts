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
