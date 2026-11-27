import { useState, type FormEvent } from 'react'
import { Check, Eye, EyeOff, Save } from 'lucide-react'
import { ApiRequestError } from '../services/http'
import { updateProfile, type AuthUser } from '../services/auth'
import { ProfileAvatarField } from '../components/ProfileAvatarField'
import { queueOfflineDisplayName } from '../services/studentData'

type ProfilePageProps = {
  user: AuthUser
  online: boolean
  onUpdated: (user: AuthUser) => void
}

export function ProfilePage({ user, online, onUpdated }: ProfilePageProps) {
  const [displayName, setDisplayName] = useState(user.displayName)
  const [email, setEmail] = useState(user.email ?? '')
  const [phone, setPhone] = useState(user.phone ?? '')
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const changingPassword = Boolean(currentPassword || newPassword || confirmNewPassword)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (changingPassword && newPassword !== confirmNewPassword) {
      setError('New password and confirmation do not match.')
      return
    }
    setSaving(true)
    try {
      if (!online) {
        if (changingPassword) throw new Error('Password changes require an internet connection.')
        if (email.trim() !== (user.email ?? '') || phone.trim() !== (user.phone ?? '') || avatarUrl !== (user.avatarUrl ?? '')) {
          throw new Error('Email, phone, and profile picture changes require an internet connection.')
        }
        const name = displayName.trim()
        await queueOfflineDisplayName(user.id, user.displayName, name)
        onUpdated({ ...user, displayName: name })
        setNotice('Name saved on this device. It will sync when you reconnect.')
        return
      }
      const updated = await updateProfile({
        displayName: displayName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        avatarUrl: avatarUrl.trim() || null,
        ...(changingPassword ? { currentPassword, newPassword, confirmNewPassword } : {}),
      })
      onUpdated(updated)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setNotice('Profile updated.')
    } catch (saveError) {
      if (saveError instanceof ApiRequestError
        && saveError.status === 0
        && !changingPassword
        && email.trim() === (user.email ?? '')
        && phone.trim() === (user.phone ?? '')
        && avatarUrl === (user.avatarUrl ?? '')) {
        try {
          const name = displayName.trim()
          await queueOfflineDisplayName(user.id, user.displayName, name)
          onUpdated({ ...user, displayName: name })
          setNotice('Name saved on this device. It will sync when you reconnect.')
          return
        } catch {
          setError('Could not save your name on this device.')
        }
      } else {
      setError(saveError instanceof ApiRequestError || saveError instanceof Error ? saveError.message : 'Could not update your profile.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="profile-page">
      <div className="feature-heading"><div><p className="eyebrow">YOUR ACCOUNT</p><h1>Profile</h1></div></div>
      <form className="profile-form" onSubmit={submit}>
        {online ? <ProfileAvatarField
          imageUrl={avatarUrl}
          onImageUrlChange={setAvatarUrl}
          onUploaded={(value) => onUpdated({ ...user, avatarUrl: value })}
        /> : <p className="auth-field-hint">Profile picture changes require an internet connection.</p>}
        <label className="auth-label" htmlFor="profile-name">Full name</label>
        <input id="profile-name" className="auth-input" required maxLength={100} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        <label className="auth-label" htmlFor="profile-email">Email address</label>
        <input id="profile-email" className="auth-input" type="email" value={email} disabled={!online} onChange={(event) => setEmail(event.target.value)} />
        <label className="auth-label" htmlFor="profile-phone">Phone number <span>(include country code)</span></label>
        <input id="profile-phone" className="auth-input" type="tel" placeholder="+251..." value={phone} disabled={!online} onChange={(event) => setPhone(event.target.value)} />
        <p className="auth-field-hint">Keep at least one sign-in contact method.</p>
        <div className="profile-password-heading"><h2>Change password</h2><p>Leave all password fields empty to keep your current password.</p></div>
        <label className="auth-label" htmlFor="profile-current-password">Current password</label>
        <div className="password-input-wrap">
          <input id="profile-current-password" className="auth-input" type={showCurrentPassword ? 'text' : 'password'} autoComplete="current-password" disabled={!online} required={changingPassword} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          <button className="password-toggle" type="button" onClick={() => setShowCurrentPassword((visible) => !visible)} aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'} aria-pressed={showCurrentPassword}>{showCurrentPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        <label className="auth-label" htmlFor="profile-new-password">New password</label>
        <div className="password-input-wrap">
          <input id="profile-new-password" className="auth-input" type={showNewPassword ? 'text' : 'password'} autoComplete="new-password" disabled={!online} required={changingPassword} minLength={6} maxLength={72} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          <button className="password-toggle" type="button" onClick={() => setShowNewPassword((visible) => !visible)} aria-label={showNewPassword ? 'Hide new password' : 'Show new password'} aria-pressed={showNewPassword}>{showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        <label className="auth-label" htmlFor="profile-confirm-new-password">Confirm new password</label>
        <div className="password-input-wrap">
          <input id="profile-confirm-new-password" className="auth-input" type={showConfirmNewPassword ? 'text' : 'password'} autoComplete="new-password" disabled={!online} required={changingPassword} minLength={6} maxLength={72} value={confirmNewPassword} onChange={(event) => setConfirmNewPassword(event.target.value)} />
          <button className="password-toggle" type="button" onClick={() => setShowConfirmNewPassword((visible) => !visible)} aria-label={showConfirmNewPassword ? 'Hide password confirmation' : 'Show password confirmation'} aria-pressed={showConfirmNewPassword}>{showConfirmNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        {error && <div className="admin-message error" role="alert">{error}</div>}
        {notice && <div className="admin-message success" role="status"><Check size={15} />{notice}</div>}
        <button className="primary-button" type="submit" disabled={saving || (!online && (email.trim() !== (user.email ?? '') || phone.trim() !== (user.phone ?? '') || avatarUrl !== (user.avatarUrl ?? '')))}><Save size={16} />{saving ? 'Saving…' : 'Save profile'}</button>
      </form>
    </section>
  )
}