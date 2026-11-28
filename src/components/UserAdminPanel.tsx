import { useEffect, useState, type FormEvent } from 'react'
import { Check, Edit3, Eye, EyeOff, Plus, Power, Save, Trash2, UserRound, X } from 'lucide-react'
import { ApiRequestError } from '../services/http'
import { createAdminUser, deleteAdminUser, getAdminUsers, setAdminUserActive, updateAdminUser, type AdminUser } from '../services/admin'

export function UserAdminPanel({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [newUserRole, setNewUserRole] = useState<'student' | 'admin' | 'payment_reviewer'>('student')
  const [editingUserId, setEditingUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void getAdminUsers().then((loaded) => {
      if (active) setUsers(loaded)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load accounts.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!email.trim() && !phone.trim()) {
      setError('Provide an email address, a phone number, or both.')
      return
    }
    setSaving(true)
    try {
      if (editingUserId) {
        const user = await updateAdminUser(editingUserId, {
          displayName: displayName.trim(),
          email: email.trim() || null,
          phone: phone.trim() || null,
          role: newUserRole,
          ...(password.trim() ? { temporaryPassword: password } : {}),
        })
        setUsers((current) => current.map((item) => item.id === user.id ? user : item))
        setNotice(password.trim() ? 'Account updated and password reset. The user must sign in again.' : 'Account updated.')
      } else {
        const user = await createAdminUser({
          displayName: displayName.trim(),
          ...(email.trim() ? { email: email.trim() } : {}),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          password,
          role: newUserRole,
        })
        setUsers((current) => [user, ...current])
        setNotice(`${user.role === 'admin' ? 'Admin' : user.role === 'payment_reviewer' ? 'Payment reviewer' : 'Student'} account created.`)
      }
      setDisplayName('')
      setEmail('')
      setPhone('')
      setPassword('')
      setShowPassword(false)
      setNewUserRole('student')
      setEditingUserId(null)
    } catch (saveError) {
      setError(saveError instanceof ApiRequestError ? saveError.message : 'Could not create this account.')
    } finally {
      setSaving(false)
    }
  }

  function editUser(user: AdminUser) {
    setEditingUserId(user.id)
    setDisplayName(user.displayName)
    setEmail(user.email ?? '')
    setPhone(user.phone ?? '')
    setPassword('')
    setShowPassword(false)
    setNewUserRole(user.role)
    setError('')
    setNotice('')
  }

  function cancelEdit() {
    setEditingUserId(null)
    setDisplayName('')
    setEmail('')
    setPhone('')
    setPassword('')
    setShowPassword(false)
    setError('')
    setNotice('')
  }

  async function toggleActive(user: AdminUser) {
    if (user.isActive && !window.confirm(`Deactivate ${user.displayName}? They will be signed out on all devices and cannot sign in until reactivated.`)) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const updated = await setAdminUserActive(user.id, !user.isActive)
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item))
      setNotice(updated.isActive ? 'Account reactivated.' : 'Account deactivated and sessions revoked.')
    } catch (statusError) {
      setError(statusError instanceof ApiRequestError ? statusError.message : 'Could not change account status.')
    } finally {
      setSaving(false)
    }
  }

  async function removeUser(user: AdminUser) {
    if (!window.confirm(`Permanently delete ${user.displayName}? This cannot be undone. Their audit history will be retained without their account.`)) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await deleteAdminUser(user.id)
      setUsers((current) => current.filter((item) => item.id !== user.id))
      if (editingUserId === user.id) cancelEdit()
      setNotice('Account permanently deleted.')
    } catch (deleteError) {
      setError(deleteError instanceof ApiRequestError ? deleteError.message : 'Could not delete this account. Deactivate it instead.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-layout user-admin-layout">
      <form className="admin-editor" onSubmit={submit}>
        <div className="admin-form-heading"><div className="admin-form-icon">{editingUserId ? <Edit3 size={18} /> : <Plus size={18} />}</div><div><h2>{editingUserId ? 'Edit account' : 'Add account'}</h2>        <p>{editingUserId ? 'Update profile details, access role, or reset the password' : 'Create an administrator, payment reviewer, or student account'}</p></div></div>
        <label className="auth-label" htmlFor="new-user-name">Full name</label>
        <input id="new-user-name" className="auth-input" required maxLength={100} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        <label className="auth-label" htmlFor="new-user-email">Email address</label>
        <input id="new-user-email" className="auth-input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <label className="auth-label" htmlFor="new-user-phone">Phone number</label>
        <input id="new-user-phone" className="auth-input" type="tel" placeholder="+251..." value={phone} onChange={(event) => setPhone(event.target.value)} />
        <p className="auth-field-hint">At least one contact method is required. Include your country code in the phone number.</p>
        <label className="auth-label" htmlFor="new-user-role">Account role</label>
        <select id="new-user-role" name="newUserRole" className="auth-input" disabled={editingUserId === currentUserId} value={newUserRole} onChange={(event) => setNewUserRole(event.target.value as 'student' | 'admin' | 'payment_reviewer')}>
          <option value="student">Ordinary user (Student)</option>
          <option value="payment_reviewer">Payment reviewer</option>
          <option value="admin">Administrator</option>
        </select>
        {editingUserId === currentUserId && <p className="auth-field-hint">You cannot change your own account role.</p>}
        <label className="auth-label" htmlFor="new-user-password">{editingUserId ? 'New temporary password (optional)' : 'Temporary password'}</label>
        <div className="password-input-wrap">
          <input id="new-user-password" className="auth-input" type={showPassword ? 'text' : 'password'} required={!editingUserId} minLength={6} maxLength={72} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <button className="password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        {!editingUserId && <p className="auth-field-hint">Use at least 6 characters.</p>}
        {editingUserId && <p className="auth-field-hint">Leave blank to keep the current password. Resetting it signs the user out on all devices.</p>}
        {error && <div className="admin-message error" role="alert">{error}</div>}
        {notice && <div className="admin-message success" role="status"><Check size={15} />{notice}</div>}
        <div className="admin-form-actions">
          {editingUserId && <button className="secondary-button" type="button" onClick={cancelEdit} disabled={saving}><X size={15} />Cancel</button>}
          <button className="primary-button" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving…' : editingUserId ? 'Save account' : 'Create account'}</button>
        </div>
      </form>
      <section className="admin-list">
        <div className="section-heading"><div><h2>Accounts</h2><p>{users.length} registered users</p></div></div>
        {error && <div className="admin-message error" role="alert">{error}</div>}
        {notice && <div className="admin-message success" role="status"><Check size={15} />{notice}</div>}
        {loading ? <div className="empty-state">Loading accounts…</div> : users.length === 0 ? <div className="empty-state">No accounts found.</div> : users.map((user) => (
          <article className="admin-item" key={user.id}>
            <div className="admin-item-icon"><UserRound size={17} /></div>
            <div className="admin-item-info"><h3>{user.displayName}</h3><p>{user.email ?? user.phone} · {user.role === 'admin' ? 'Admin' : user.role === 'payment_reviewer' ? 'Payment reviewer' : 'Student'} · {user.isActive ? 'Active' : 'Inactive'}</p></div>
            <div className="admin-item-actions">
              <button className="admin-edit-button" type="button" aria-label={`Edit ${user.displayName}`} title="Edit account" onClick={() => editUser(user)} disabled={saving}><Edit3 size={16} /></button>
              <button className="admin-edit-button" type="button" aria-label={`${user.isActive ? 'Deactivate' : 'Reactivate'} ${user.displayName}`} title={user.isActive ? 'Deactivate account' : 'Reactivate account'} onClick={() => { void toggleActive(user) }} disabled={saving || user.id === currentUserId}><Power size={16} /></button>
              {user.id !== currentUserId && <button className="admin-delete-button" type="button" aria-label={`Delete ${user.displayName}`} title={`Permanently delete ${user.role === 'admin' ? 'administrator' : user.role === 'payment_reviewer' ? 'payment reviewer' : 'student'} account`} onClick={() => { void removeUser(user) }} disabled={saving}><Trash2 size={16} /></button>}
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}