import { useState } from 'react'
import { ImagePlus, Upload } from 'lucide-react'
import { ContentImage } from './ContentImage'
import { isSafeImageUrl } from '../services/images'
import { uploadProfileAvatar } from '../services/auth'

type ProfileAvatarFieldProps = {
  imageUrl: string
  onImageUrlChange: (value: string) => void
  onUploaded: (value: string) => void
}

export function ProfileAvatarField({ imageUrl, onImageUrlChange, onUploaded }: ProfileAvatarFieldProps) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [previewError, setPreviewError] = useState(false)
  const hasValidImage = imageUrl.trim() !== '' && isSafeImageUrl(imageUrl)

  async function handleUpload(file: File | undefined) {
    if (!file) return
    setError('')
    setPreviewError(false)
    setUploading(true)
    try {
      const avatarUrl = await uploadProfileAvatar(file)
      onImageUrlChange(avatarUrl)
      onUploaded(avatarUrl)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload this image.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <fieldset className="admin-image-field profile-avatar-field">
      <legend>Profile picture</legend>
      <label className="auth-label" htmlFor="profile-avatar-url">Image link</label>
      <input
        id="profile-avatar-url"
        className="auth-input"
        type="text"
        inputMode="url"
        autoComplete="url"
        maxLength={2048}
        placeholder="https://example.com/photo.jpg"
        value={imageUrl}
        disabled={uploading}
        onChange={(event) => {
          setPreviewError(false)
          setError('')
          onImageUrlChange(event.target.value)
        }}
      />
      <label className={`admin-image-upload ${uploading ? 'disabled' : ''}`}>
        <Upload size={16} /> {uploading ? 'Uploading…' : 'Upload image'}
        <input
          id="profile-avatar-upload"
          name="profile-avatar-upload"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          disabled={uploading}
          onChange={(event) => {
            void handleUpload(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </label>
      {imageUrl.trim() && !hasValidImage && <p className="admin-image-message" role="alert">Use an HTTP(S) image link or an image uploaded to this app.</p>}
      {error && <p className="admin-image-message" role="alert">{error}</p>}
      {hasValidImage && (previewError
        ? <p className="admin-image-message" role="alert">The image preview could not be loaded. Check the link or upload another image.</p>
        : <ContentImage className="profile-avatar-preview" src={imageUrl} alt="Profile picture preview" onError={() => setPreviewError(true)} />)}
      {!imageUrl.trim() && <p className="admin-image-hint"><ImagePlus size={14} /> Add an image link or upload JPEG, PNG, WebP, or GIF (up to 5 MB).</p>}
    </fieldset>
  )
}