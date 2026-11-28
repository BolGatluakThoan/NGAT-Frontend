import { useState, type ImgHTMLAttributes, type ReactNode } from 'react'

type ContentImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  fallback?: ReactNode
}

export function ContentImage({ fallback = null, onError, src, ...imageProps }: ContentImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || failedSrc === src) return fallback

  return (
    <img
      {...imageProps}
      src={src}
      onError={(event) => {
        setFailedSrc(src)
        onError?.(event)
      }}
    />
  )
}
