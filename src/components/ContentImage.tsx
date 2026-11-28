import { useEffect, useState, type ImgHTMLAttributes, type ReactNode } from 'react'
import { imageNeedsApiCredentials, resolveImageUrl } from '../services/images'
import { loadOfflineImageResponse } from '../services/offline'

type ContentImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  fallback?: ReactNode
}

export function ContentImage({ fallback = null, onError, src, ...imageProps }: ContentImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [fetchFailedSrc, setFetchFailedSrc] = useState<string | null>(null)
  const [loadedImage, setLoadedImage] = useState<{ src: string; objectUrl: string } | null>(null)
  const resolvedSrc = typeof src === 'string' ? resolveImageUrl(src) : src
  const needsApiCredentials = typeof src === 'string' && imageNeedsApiCredentials(src)

  useEffect(() => {
    if (!resolvedSrc || !needsApiCredentials) return

    const controller = new AbortController()
    let objectUrl: string | undefined
    void loadOfflineImageResponse(resolvedSrc, controller.signal).then(async (response) => {
      const imageBlob = await response.blob()
      if (controller.signal.aborted) return
      objectUrl = URL.createObjectURL(imageBlob)
      setLoadedImage({ src: resolvedSrc, objectUrl })
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return
      console.error(`Could not load image ${resolvedSrc}:`, error)
      setFetchFailedSrc(resolvedSrc)
    })

    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [resolvedSrc, needsApiCredentials])

  if (!resolvedSrc || failedSrc === resolvedSrc) return fallback

  const displaySrc = needsApiCredentials
    ? loadedImage?.src === resolvedSrc
      ? loadedImage.objectUrl
      : fetchFailedSrc === resolvedSrc ? resolvedSrc : undefined
    : resolvedSrc

  if (needsApiCredentials && loadedImage?.src !== resolvedSrc && fetchFailedSrc !== resolvedSrc) return fallback

  return (
    <img
      {...imageProps}
      crossOrigin={needsApiCredentials ? 'use-credentials' : undefined}
      src={displaySrc}
      onError={(event) => {
        setFailedSrc(resolvedSrc)
        onError?.(event)
      }}
    />
  )
}
