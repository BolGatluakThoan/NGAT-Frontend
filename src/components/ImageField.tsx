import { useState } from 'react'
import { ImagePlus, Upload } from 'lucide-react'
import { ContentImage } from './ContentImage'
import { isSafeImageUrl } from '../services/images'
import { uploadAdminImage } from '../services/admin'

export function ImageField({
  id,
  label,
  imageUrl,
  imageAlt,
  onImageUrlChange,
  onImageAltChange,
  uploadImage = uploadAdminImage,
}: {
  id: string
  label: string
  imageUrl: string
  imageAlt: string
  onImageUrlChange: (value: string) => void
  onImageAltChange: (value: string) => void
  uploadImage?: (file: File) => Promise<string>
}) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [previewError, setPreviewError] = useState(false)
  const hasValidImage = imageUrl.trim() !== '' && isSafeImageUrl(imageUrl)

  async function handleUpload(file: File | undefined) {
    if (!file) return
    setUploadError('')
    setPreviewError(false)
    setUploading(true)
    try {
      onImageUrlChange(await uploadImage(file))
      if (!imageAlt.trim()) onImageAltChange(file.name.replace(/\.[^.]+$/, ''))
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not upload this image.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <fieldset className="admin-image-field">
      <legend>{label}</legend>
      <div className="admin-image-controls">
        <div>
          <label className="auth-label" htmlFor={`${id}-url`}>Image link</label>
          <input
            id={`${id}-url`}
            className="auth-input"
            type="text"
            inputMode="url"
            autoComplete="url"
            maxLength={2048}
            placeholder="https://example.com/image.jpg"
            value={imageUrl}
            disabled={uploading}
            onChange={(event) => {
              setPreviewError(false)
              setUploadError('')
              onImageUrlChange(event.target.value)
            }}
          />
        </div>
        <label className={`admin-image-upload ${uploading ? 'disabled' : ''}`}>
          <Upload size={16} /> {uploading ? 'Uploading…' : 'Upload image'}
          <input
            id={`${id}-upload`}
            name={`${id}-upload`}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={uploading}
            onChange={(event) => {
              void handleUpload(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </label>
      </div>
      <label className="auth-label" htmlFor={`${id}-alt`}>Image description (optional)</label>
      <input
        id={`${id}-alt`}
        className="auth-input"
        maxLength={300}
        value={imageAlt}
        onChange={(event) => onImageAltChange(event.target.value)}
      />
      {imageUrl.trim() && !hasValidImage && (
        <p className="admin-image-message" role="alert">Use an HTTP(S) image link or an image uploaded to this app.</p>
      )}
      {uploadError && <p className="admin-image-message" role="alert">{uploadError}</p>}
      {hasValidImage && (
        previewError ? (
          <p className="admin-image-message" role="alert">The image preview could not be loaded. Check the link or upload another image.</p>
        ) : (
          <ContentImage
            className="admin-image-preview"
            src={imageUrl}
            alt={imageAlt.trim() || 'Image preview'}
            onError={() => setPreviewError(true)}
          />
        )
      )}
      {!imageUrl.trim() && <p className="admin-image-hint"><ImagePlus size={14} /> Add a link or upload JPEG, PNG, WebP, or GIF (up to 5 MB).</p>}
    </fieldset>
  )
}
