import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, GraduationCap, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SupportContacts } from '../components/SupportContacts'
import { ContactMessageForm } from '../components/ContactMessageForm'
import { ContentImage } from '../components/ContentImage'
import { ApiRequestError } from '../services/http'
import { login, register, type AuthUser } from '../services/auth'
import { getContactSettings, type ContactSettings } from '../services/support'
import { defaultBrandingSettings, getBrandingSettings, type BrandingSettings } from '../services/branding'
import { isSafeImageUrl } from '../services/images'

type AuthPageProps = {
  onAuthenticated: (user: AuthUser) => void
  sessionNotice?: string
}

export function AuthPage({ onAuthenticated, sessionNotice }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [contactSettings, setContactSettings] = useState<ContactSettings>({
    contacts: [],
    allowGuestCourseAccess: false,
    telegramAgentEnabled: false,
    telegramAgentUsername: '',
    telegramAgentInstructions: '',
    telegramAgentUseGeneralKnowledge: true,
    telegramAgentHandoffEnabled: true,
    showContactsOnLogin: false,
    showContactsOnContactPage: false,
    showContactPageLinkOnLogin: false,
    showContactPageLinkOnRegistration: false,
    showAboutPageLinkOnLogin: true,
    showAboutPageLinkOnRegistration: true,
    showAboutPageLinkInFooter: true,
    showContactPageLinkInFooter: true,
    showContactFormOnLogin: false,
    showContactFormOnContactPage: false,
  })
  const [contactSettingsError, setContactSettingsError] = useState('')
  const [branding, setBranding] = useState<BrandingSettings>(defaultBrandingSettings)

  useEffect(() => {
    let active = true
    void getContactSettings().then((settings) => {
      if (active) {
        setContactSettings(settings)
        setContactSettingsError('')
      }
    }).catch((loadError: unknown) => {
      if (active) {
        setContactSettingsError(loadError instanceof ApiRequestError
          ? loadError.message
          : 'Could not load contact settings.')
      }
    })
    void getBrandingSettings().then((settings) => {
      if (active) setBranding(settings)
    }).catch(() => undefined)
    return () => { active = false }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (mode === 'register' && (!email.trim() || !phone.trim())) {
      setError('Enter both an email address and a phone number.')
      return
    }

    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)

    try {
      const user = mode === 'login'
        ? await login(identifier.trim(), password)
        : await register({
          displayName: displayName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        })
      onAuthenticated(user)
    } catch (requestError) {
      setError(requestError instanceof ApiRequestError
        ? requestError.message
        : 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function changeMode(nextMode: 'login' | 'register') {
    setMode(nextMode)
    setError('')
    setPassword('')
    setConfirmPassword('')
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  const showContactPageLink = mode === 'login'
    ? contactSettings.showContactPageLinkOnLogin
    : contactSettings.showContactPageLinkOnRegistration
  const showAboutPageLink = mode === 'login'
    ? contactSettings.showAboutPageLinkOnLogin
    : contactSettings.showAboutPageLinkOnRegistration

  return (
    <main className="auth-page">
      <div className="auth-brand auth-brand-fixed">
        {branding.logoType === 'text' ? (
          <div className="auth-brand-wordmark">{branding.logoText}</div>
        ) : branding.logoImageUrl ? (
          <ContentImage className="auth-brand-image" src={branding.logoImageUrl} alt={branding.logoText} />
        ) : <div className="brand-mark auth-brand-mark"><GraduationCap size={24} /></div>}
        <div><strong>Master Guide</strong></div>
      </div>
      <section className="auth-intro">
        {branding.welcomeBackgroundImageUrl && isSafeImageUrl(branding.welcomeBackgroundImageUrl) && (
          <ContentImage className="auth-intro-background" src={branding.welcomeBackgroundImageUrl} alt="" />
        )}
        <div className="auth-brand-spacer" aria-hidden="true" />
        <div className="auth-intro-copy">
          <p className="auth-kicker">{branding.welcomeKicker}</p>
          <h1 className="auth-welcome-title">{branding.welcomeTitle}</h1>
          <p>{branding.welcomeBody}</p>
        </div>
        <div className="auth-orbit orbit-one" />
        <div className="auth-orbit orbit-two" />
      </section>

      <section className="auth-form-side">
        <form className="auth-card" onSubmit={handleSubmit}>
          <p className="eyebrow">{mode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}</p>
          <h2>{mode === 'login' ? 'Sign in to NGAT' : 'Create your account'}</h2>
          <p className="auth-helper">
            {mode === 'login' ? 'Continue learning where you left off.' : 'Register with your email address and phone number.'}
          </p>

          {sessionNotice && <div className="admin-message" role="status">{sessionNotice}</div>}

          {mode === 'register' ? (
            <>
              <label className="auth-label" htmlFor="display-name">Full name</label>
              <input id="display-name" className="auth-input" autoComplete="name" required maxLength={100} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
              <label className="auth-label" htmlFor="email">Email address</label>
              <input id="email" className="auth-input" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
              <label className="auth-label" htmlFor="phone">Phone number</label>
              <input id="phone" className="auth-input" type="tel" autoComplete="tel" required placeholder="+251..." value={phone} onChange={(event) => setPhone(event.target.value)} />
              <p className="auth-field-hint">Include your country code in the phone number.</p>
            </>
          ) : (
            <>
              <label className="auth-label" htmlFor="identifier">Email or phone number</label>
              <input id="identifier" className="auth-input" autoComplete="username" required value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
              <p className="auth-field-hint">For account security, signing in here signs that account out on other devices.</p>
            </>
          )}

          <label className="auth-label" htmlFor="password">Password</label>
          <div className="password-input-wrap">
            <input id="password" className="auth-input" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 6 : 1} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} />
            <button className="password-toggle" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {mode === 'register' && <p className="auth-field-hint">Use at least 6 characters.</p>}
          {mode === 'register' && (
            <>
              <label className="auth-label" htmlFor="confirm-password">Confirm password</label>
              <div className="password-input-wrap">
                <input id="confirm-password" className="auth-input" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" required minLength={6} maxLength={72} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
                <button className="password-toggle" type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirmPassword}>
                  {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </>
          )}

          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting && <LoaderCircle size={17} className="auth-spinner" />}
            {submitting ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
          <p className="auth-switch">
            {mode === 'login' ? 'New to NGAT?' : 'Already have an account?'}
            <button type="button" onClick={() => changeMode(mode === 'login' ? 'register' : 'login')}>
              {mode === 'login' ? 'Create account' : 'Sign in'}
            </button>
          </p>
        </form>
        {mode === 'login' && contactSettings.showContactsOnLogin && contactSettings.contacts.some((contact) => contact.showOnLogin) && (
          <div className="auth-support">
            <p>Need help signing in?</p>
            <SupportContacts contacts={contactSettings.contacts} loginOnly />
          </div>
        )}
        {mode === 'login' && contactSettingsError && (
          <div className="auth-error" role="alert">{contactSettingsError}</div>
        )}
        {mode === 'login' && contactSettings.showContactFormOnLogin && (
          <section className="auth-contact-form" aria-label="Contact the NGAT team">
            <ContactMessageForm />
          </section>
        )}
        {showContactPageLink && (
          <Link className="auth-contact-link" to="/contact">Contact NGAT</Link>
        )}
      </section>
      <footer className="auth-page-footer">
        {showAboutPageLink && <Link to="/about">About NGAT</Link>}
        {branding.footerCredit.trim() && <span>{branding.footerCredit}</span>}
        <span>&copy; {new Date().getFullYear()} NGAT Master Guide. All rights reserved.</span>
      </footer>
    </main>
  )
}
