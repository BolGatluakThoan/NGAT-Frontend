import { useEffect, useState, type FormEvent } from 'react'
import { Check, ImagePlus, RotateCcw, Save, Upload } from 'lucide-react'
import { ApiRequestError } from '../services/http'
import { isSafeImageUrl } from '../services/images'
import { uploadBrandingImage } from '../services/admin'
import { defaultBrandingSettings, getBrandingSettings, saveBrandingSettings, type BrandingSettings } from '../services/branding'

export function BrandingSettingsPanel() {
  const [branding, setBranding] = useState<BrandingSettings>(defaultBrandingSettings)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [previewError, setPreviewError] = useState(false)
  const [backgroundPreviewError, setBackgroundPreviewError] = useState(false)
  const [dashboardBackgroundPreviewError, setDashboardBackgroundPreviewError] = useState(false)

  useEffect(() => {
    let active = true
    void getBrandingSettings().then((settings) => {
      if (active) setBranding(settings)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load sign-in branding.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  async function handleUpload(file: File | undefined) {
    if (!file) return
    setError('')
    setPreviewError(false)
    setUploading(true)
    try {
      const logoImageUrl = await uploadBrandingImage(file)
      setBranding((current) => ({ ...current, logoType: 'upload', logoImageUrl }))
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload this logo.')
    } finally {
      setUploading(false)
    }
  }

  async function handleBackgroundUpload(file: File | undefined) {
    if (!file) return
    setError('')
    setBackgroundPreviewError(false)
    setUploading(true)
    try {
      const welcomeBackgroundImageUrl = await uploadBrandingImage(file)
      setBranding((current) => ({ ...current, welcomeBackgroundImageUrl }))
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload this background image.')
    } finally {
      setUploading(false)
    }
  }

  async function handleDashboardBackgroundUpload(file: File | undefined) {
    if (!file) return
    setError('')
    setDashboardBackgroundPreviewError(false)
    setUploading(true)
    try {
      const dashboardWelcomeBackgroundImageUrl = await uploadBrandingImage(file)
      setBranding((current) => ({ ...current, dashboardWelcomeBackgroundImageUrl }))
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload this home background image.')
    } finally {
      setUploading(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    if (branding.logoType !== 'text' && (!branding.logoImageUrl || !isSafeImageUrl(branding.logoImageUrl))) {
      setError('Add a valid HTTP(S) image link or upload a logo before saving.')
      setSaving(false)
      return
    }
    if (branding.welcomeBackgroundImageUrl && !isSafeImageUrl(branding.welcomeBackgroundImageUrl)) {
      setError('Use a valid HTTP(S) background image link or upload an image.')
      setSaving(false)
      return
    }
    if (branding.dashboardWelcomeBackgroundImageUrl && !isSafeImageUrl(branding.dashboardWelcomeBackgroundImageUrl)) {
      setError('Use a valid HTTP(S) home background image link or upload an image.')
      setSaving(false)
      return
    }
    try {
      const saved = await saveBrandingSettings(branding)
      setBranding(saved)
      setNotice('Branding settings saved.')
    } catch (saveError) {
      setError(saveError instanceof ApiRequestError ? saveError.message : 'Could not save sign-in branding.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="empty-state">Loading sign-in branding…</div>

  return (
    <form className="admin-editor branding-editor" onSubmit={submit}>
      <div className="admin-form-heading"><div className="admin-form-icon"><ImagePlus size={18} /></div><div><h2>Branding and welcome pages</h2><p>Manage the sign-in and logged-in home page welcome content.</p></div></div>
      <label className="auth-label" htmlFor="branding-logo-type">Logo source</label>
      <select id="branding-logo-type" name="brandingLogoType" className="auth-input" value={branding.logoType} onChange={(event) => setBranding((current) => ({ ...current, logoType: event.target.value as BrandingSettings['logoType'] }))}>
        <option value="text">Text logo</option>
        <option value="link">Image link</option>
        <option value="upload">Upload image</option>
      </select>
      {branding.logoType === 'text' ? (
        <>
          <label className="auth-label" htmlFor="branding-logo-text">Logo text</label>
          <input id="branding-logo-text" name="brandingLogoText" className="auth-input" required maxLength={80} value={branding.logoText} onChange={(event) => setBranding((current) => ({ ...current, logoText: event.target.value }))} />
        </>
      ) : branding.logoType === 'link' ? (
        <>
          <label className="auth-label" htmlFor="branding-logo-url">Image link</label>
          <input id="branding-logo-url" name="brandingLogoUrl" className="auth-input" type="text" inputMode="url" maxLength={2048} placeholder="https://example.com/logo.png" value={branding.logoImageUrl ?? ''} onChange={(event) => { setPreviewError(false); setBranding((current) => ({ ...current, logoImageUrl: event.target.value || null })) }} />
        </>
      ) : (
        <label className={`admin-image-upload branding-logo-upload ${uploading ? 'disabled' : ''}`}>
          <Upload size={16} /> {uploading ? 'Uploading…' : 'Choose logo image'}
          <input id="branding-logo-upload" name="brandingLogoUpload" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={(event) => { void handleUpload(event.target.files?.[0]); event.target.value = '' }} />
        </label>
      )}
      {branding.logoType !== 'text' && branding.logoImageUrl && isSafeImageUrl(branding.logoImageUrl) && (
        previewError ? <p className="admin-image-message" role="alert">Logo preview could not be loaded.</p>
          : <img className="branding-logo-preview" src={branding.logoImageUrl} alt="Sign-in logo preview" onError={() => setPreviewError(true)} />
      )}
      <label className="auth-label" htmlFor="branding-kicker">Welcome label</label>
      <input id="branding-kicker" name="brandingWelcomeKicker" className="auth-input" required maxLength={100} value={branding.welcomeKicker} onChange={(event) => setBranding((current) => ({ ...current, welcomeKicker: event.target.value }))} />
      <label className="auth-label" htmlFor="branding-title">Welcome headline</label>
      <textarea id="branding-title" name="brandingWelcomeTitle" className="admin-textarea short" required maxLength={200} value={branding.welcomeTitle} onChange={(event) => setBranding((current) => ({ ...current, welcomeTitle: event.target.value }))} />
      <label className="auth-label" htmlFor="branding-body">Welcome message</label>
      <textarea id="branding-body" name="brandingWelcomeBody" className="admin-textarea short" required maxLength={500} value={branding.welcomeBody} onChange={(event) => setBranding((current) => ({ ...current, welcomeBody: event.target.value }))} />
      <label className="auth-label" htmlFor="branding-footer-credit">Footer attribution <span>(optional)</span></label>
      <input id="branding-footer-credit" name="brandingFooterCredit" className="auth-input" maxLength={200} value={branding.footerCredit} onChange={(event) => setBranding((current) => ({ ...current, footerCredit: event.target.value }))} />
      <p className="auth-field-hint">Clear this field to hide the attribution.</p>
      <div className="branding-background-settings">
        <div className="branding-background-heading"><div><label className="auth-label" htmlFor="branding-background-url">Welcome background image <span>(optional)</span></label><p>Leave empty to use the original background.</p></div>{branding.welcomeBackgroundImageUrl && <button className="secondary-button" type="button" onClick={() => { setBackgroundPreviewError(false); setBranding((current) => ({ ...current, welcomeBackgroundImageUrl: null })) }}><RotateCcw size={14} /> Use original background</button>}</div>
        <input id="branding-background-url" name="brandingBackgroundUrl" className="auth-input" type="text" inputMode="url" maxLength={2048} placeholder="https://example.com/background.jpg" value={branding.welcomeBackgroundImageUrl ?? ''} disabled={uploading} onChange={(event) => { setBackgroundPreviewError(false); setBranding((current) => ({ ...current, welcomeBackgroundImageUrl: event.target.value || null })) }} />
        <label className={`admin-image-upload branding-background-upload ${uploading ? 'disabled' : ''}`}>
          <Upload size={16} /> {uploading ? 'Uploading…' : 'Upload background image'}
          <input id="branding-background-upload" name="brandingBackgroundUpload" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={(event) => { void handleBackgroundUpload(event.target.files?.[0]); event.target.value = '' }} />
        </label>
        {branding.welcomeBackgroundImageUrl && isSafeImageUrl(branding.welcomeBackgroundImageUrl) && (
          backgroundPreviewError ? <p className="admin-image-message" role="alert">Background preview could not be loaded.</p>
            : <img className="branding-background-preview" src={branding.welcomeBackgroundImageUrl} alt="Sign-in background preview" onError={() => setBackgroundPreviewError(true)} />
        )}
      </div>
      <div className="branding-background-settings">
        <div className="admin-form-heading"><div className="admin-form-icon"><ImagePlus size={18} /></div><div><h2>Home page after sign-in</h2><p>Customize the greeting students see after they log in.</p></div></div>
        <label className="auth-label" htmlFor="branding-dashboard-kicker">Home welcome label</label>
        <input id="branding-dashboard-kicker" name="brandingDashboardWelcomeKicker" className="auth-input" required maxLength={100} value={branding.dashboardWelcomeKicker} onChange={(event) => setBranding((current) => ({ ...current, dashboardWelcomeKicker: event.target.value }))} />
        <label className="auth-label" htmlFor="branding-dashboard-title">Home welcome headline</label>
        <input id="branding-dashboard-title" name="brandingDashboardWelcomeTitle" className="auth-input" required maxLength={200} value={branding.dashboardWelcomeTitle} onChange={(event) => setBranding((current) => ({ ...current, dashboardWelcomeTitle: event.target.value }))} />
        <p className="auth-field-hint">Use {'{name}'} to show each student’s first name in the headline.</p>
        <label className="auth-label" htmlFor="branding-dashboard-body">Home welcome message</label>
        <textarea id="branding-dashboard-body" name="brandingDashboardWelcomeBody" className="admin-textarea short" required maxLength={500} value={branding.dashboardWelcomeBody} onChange={(event) => setBranding((current) => ({ ...current, dashboardWelcomeBody: event.target.value }))} />
        <div className="branding-background-heading">
          <div><label className="auth-label" htmlFor="branding-dashboard-background-url">Home page background image <span>(optional)</span></label><p>Shown behind the greeting after sign-in.</p></div>
          {branding.dashboardWelcomeBackgroundImageUrl && <button className="secondary-button" type="button" onClick={() => { setDashboardBackgroundPreviewError(false); setBranding((current) => ({ ...current, dashboardWelcomeBackgroundImageUrl: null })) }}><RotateCcw size={14} /> Remove background</button>}
        </div>
        <input id="branding-dashboard-background-url" name="brandingDashboardBackgroundUrl" className="auth-input" type="text" inputMode="url" maxLength={2048} placeholder="https://example.com/background.jpg" value={branding.dashboardWelcomeBackgroundImageUrl ?? ''} disabled={uploading} onChange={(event) => { setDashboardBackgroundPreviewError(false); setBranding((current) => ({ ...current, dashboardWelcomeBackgroundImageUrl: event.target.value || null })) }} />
        <label className={`admin-image-upload branding-background-upload ${uploading ? 'disabled' : ''}`}>
          <Upload size={16} /> {uploading ? 'Uploading…' : 'Upload home background image'}
          <input id="branding-dashboard-background-upload" name="brandingDashboardBackgroundUpload" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={(event) => { void handleDashboardBackgroundUpload(event.target.files?.[0]); event.target.value = '' }} />
        </label>
        {branding.dashboardWelcomeBackgroundImageUrl && isSafeImageUrl(branding.dashboardWelcomeBackgroundImageUrl) && (
          dashboardBackgroundPreviewError ? <p className="admin-image-message" role="alert">Home background preview could not be loaded.</p>
            : <img className="branding-background-preview" src={branding.dashboardWelcomeBackgroundImageUrl} alt="Home page background preview" onError={() => setDashboardBackgroundPreviewError(true)} />
        )}
      </div>
      {error && <div className="admin-message error" role="alert">{error}</div>}
      {notice && <div className="admin-message success" role="status"><Check size={15} />{notice}</div>}
      <button className="primary-button" type="submit" disabled={saving || uploading}><Save size={16} />{saving ? 'Saving…' : 'Save branding'}</button>
    </form>
  )
}