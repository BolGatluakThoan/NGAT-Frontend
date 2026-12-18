import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, BookOpen, CircleHelp, FileText, GraduationCap, LayoutDashboard,
  CreditCard, Info, LoaderCircle, LogOut, Menu, Moon, RefreshCw, Search, ShieldCheck, Sun, Target, Trophy, Wifi, WifiOff, X,
} from 'lucide-react'
import { Overview } from './pages/Overview'
import { Learning } from './pages/Learning'
import { Practice } from './pages/Practice'
import { Exams } from './pages/Exams'
import { Progress } from './pages/Progress'
import { LessonDetail } from './pages/LessonDetail'
import { SubjectDetail } from './pages/SubjectDetail'
import { AdminPage } from './pages/AdminPage'
import { AuthPage } from './pages/AuthPage'
import { ContactPage } from './pages/ContactPage'
import { ProfilePage } from './pages/ProfilePage'
import { PaymentPage } from './pages/PaymentPage'
import { PaymentReviewPage } from './pages/PaymentReviewPage'
import { AboutPage } from './pages/AboutPage'
import { AppFooter } from './components/AppFooter'
import { ContentImage } from './components/ContentImage'
import { GuestLearningApp } from './components/GuestLearningApp'
import { getCurrentUser, logout, type AuthUser } from './services/auth'
import { ApiRequestError } from './services/http'
import { searchContent, syncPublishedContent, type ContentSearchResult } from './services/content'
import { getAdminNotifications, markAdminNotificationRead, type AdminNotification } from './services/contact'
import { getPaymentReviewNotifications } from './services/payments'
import { subscribeToPendingStudentData, syncStudentData } from './services/studentData'
import { clearOfflineProfile } from './services/offline'
import { getCachedGuestCourseAccess, getContactSettings } from './services/support'

const navItems = [
  { label: 'Overview', to: '/', icon: LayoutDashboard },
  { label: 'My Learning', to: '/learning', icon: BookOpen },
  { label: 'Practice', to: '/practice', icon: Target },
  { label: 'Exams', to: '/exams', icon: FileText },
  { label: 'Progress', to: '/progress', icon: Trophy },
  { label: 'About', to: '/about', icon: Info },
]

function App() {
  const [session, setSession] = useState<
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'anonymous' }
    | { status: 'authenticated'; user: AuthUser }
  >({ status: 'loading' })
  const [allowGuestCourseAccess, setAllowGuestCourseAccess] = useState(getCachedGuestCourseAccess)
  const [guestAccessSettingsLoading, setGuestAccessSettingsLoading] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (
    localStorage.getItem('ngat-theme') === 'dark' ? 'dark' : 'light'
  ))
  const [online, setOnline] = useState(() => navigator.onLine)
  const wasOnline = useRef(online)
  const [panel, setPanel] = useState<'help' | 'notifications' | 'profile' | null>(null)
  const [status, setStatus] = useState('')
  const [syncingContent, setSyncingContent] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchState, setSearchState] = useState<{
    query: string
    results: ContentSearchResult[]
    loading: boolean
    error: string
  }>({ query: '', results: [], loading: false, error: '' })
  const [notifications, setNotifications] = useState<{
    unreadCount: number
    items: AdminNotification[]
    loading: boolean
    error: string
  }>({ unreadCount: 0, items: [], loading: false, error: '' })
  const navigate = useNavigate()
  const location = useLocation()
  const searchQuery = searchTerm.trim()
  const activeUser = session.status === 'authenticated' ? session.user : null
  const activeUserRole = activeUser?.role ?? null
  const activeUserAccessStatus = activeUser?.accessStatus ?? null
  const handleExpiredStudentSession = useCallback(async () => {
    try {
      await clearOfflineProfile()
    } catch (error) {
      console.error('Could not clear the expired offline student profile:', error)
    }
    setAuthNotice('Your session expired or is not valid for this address. Sign in again to sync. Your saved study activity remains on this device.')
    setSession({ status: 'anonymous' })
  }, [])
  const isAdmin = session.status === 'authenticated' && session.user.role === 'admin'
  const canReviewPayments = session.status === 'authenticated'
    && (session.user.role === 'admin' || session.user.role === 'payment_reviewer')
  const canViewNotifications = isAdmin || canReviewPayments
  const updatePaymentAccess = useCallback((updated: AuthUser) => {
    setSession({ status: 'authenticated', user: updated })
    if (updated.accessStatus === 'free' || updated.accessStatus === 'paid') navigate('/')
  }, [navigate])

  useEffect(() => {
    if (!canViewNotifications) {
      setNotifications({ unreadCount: 0, items: [], loading: false, error: '' })
      return
    }

    let active = true
    const loadNotifications = async () => {
      try {
        const [adminResult, paymentResult] = await Promise.all([
          isAdmin
            ? getAdminNotifications()
            : Promise.resolve({ unreadCount: 0, notifications: [] as AdminNotification[] }),
          canReviewPayments
            ? getPaymentReviewNotifications()
            : Promise.resolve({ unreadCount: 0, notifications: [] as AdminNotification[] }),
        ])
        const items = [...adminResult.notifications, ...paymentResult.notifications]
          .sort((first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime())
          .slice(0, 5)
        if (active) {
          setNotifications({
            unreadCount: adminResult.unreadCount + paymentResult.unreadCount,
            items,
            loading: false,
            error: '',
          })
        }
      } catch (loadError) {
        if (active) setNotifications((current) => ({
          ...current,
          loading: false,
          error: loadError instanceof ApiRequestError ? loadError.message : 'Could not load notifications.',
        }))
      }
    }

    setNotifications((current) => ({ ...current, loading: true, error: '' }))
    void loadNotifications()
    const interval = window.setInterval(() => { void loadNotifications() }, 30000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [isAdmin, canReviewPayments, canViewNotifications])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('ngat-theme', theme)
  }, [theme])

  const loadSession = useCallback(async () => {
    try {
      const user = await getCurrentUser()
      setSession(user ? { status: 'authenticated', user } : { status: 'anonymous' })
    } catch (error) {
      setSession({
        status: 'error',
        message: error instanceof ApiRequestError ? error.message : 'Could not check your sign-in session.',
      })
    }
  }, [])

  useEffect(() => {
    let active = true

    async function checkSession() {
      try {
        const user = await getCurrentUser()
        if (active) setSession(user ? { status: 'authenticated', user } : { status: 'anonymous' })
      } catch (error) {
        if (active) {
          setSession({
            status: 'error',
            message: error instanceof ApiRequestError ? error.message : 'Could not check your sign-in session.',
          })
        }
      }
    }

    void checkSession()
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    void getContactSettings().then((settings) => {
      if (active) setAllowGuestCourseAccess(settings.allowGuestCourseAccess)
    }).catch((error: unknown) => {
      if (!(error instanceof ApiRequestError && error.status === 0)) {
        console.error('Could not load public course access settings:', error)
      }
    }).finally(() => {
      if (active) setGuestAccessSettingsLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (searchQuery.length < 2) return
    let active = true
    const timeout = window.setTimeout(() => {
      setSearchState({ query: searchQuery, results: [], loading: true, error: '' })
      void searchContent(searchQuery).then((results) => {
        if (active) setSearchState({ query: searchQuery, results, loading: false, error: '' })
      }).catch((error: unknown) => {
        if (active) {
          setSearchState({
            query: searchQuery,
            results: [],
            loading: false,
            error: error instanceof ApiRequestError ? error.message : 'Search is unavailable right now.',
          })
        }
      })
    }, 250)
    return () => {
      active = false
      window.clearTimeout(timeout)
    }
  }, [searchQuery])

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    const returnedOnline = online && !wasOnline.current
    wasOnline.current = online
    if (session.status !== 'authenticated' || !online) return
    let active = true
    const controller = new AbortController()
    void (async () => {
      try {
        const studentId = activeUser?.id
        if (!studentId) return
        let currentUserRole = activeUserRole
        let currentUserAccessStatus = activeUserAccessStatus
        if (returnedOnline) {
          const user = await getCurrentUser()
          if (!active) return
          if (!user) {
            setSession({ status: 'anonymous' })
            return
          }
          currentUserRole = user.role
          currentUserAccessStatus = user.accessStatus
          setSession({ status: 'authenticated', user })
        }
        if (currentUserRole !== 'student') return

        await syncStudentData(studentId, currentUserRole)
        if (currentUserAccessStatus !== 'free' && currentUserAccessStatus !== 'paid') return

        const { failedImages, imageAuthorizationFailed } = await syncPublishedContent(controller.signal)
        if (active && imageAuthorizationFailed) {
          setStatus('Sign in again to update offline images.')
          window.setTimeout(() => setStatus(''), 4000)
        } else if (active && failedImages > 0) {
          setStatus(`${failedImages} image${failedImages === 1 ? '' : 's'} could not be saved for offline use.`)
          window.setTimeout(() => setStatus(''), 4000)
        }
      } catch (error) {
        if (!active || controller.signal.aborted) return
        if (error instanceof ApiRequestError && error.status === 401) {
          await handleExpiredStudentSession()
          return
        }
        const message = error instanceof ApiRequestError ? error.message : 'Could not update offline content.'
        setStatus(`Offline content update failed: ${message}`)
        window.setTimeout(() => setStatus(''), 5000)
      }
    })()
    return () => {
      active = false
      controller.abort()
    }
  }, [online, session.status, activeUserRole, activeUserAccessStatus, activeUser?.id, handleExpiredStudentSession])

  useEffect(() => {
    if (!online || session.status !== 'authenticated' || session.user.role !== 'student') return

    let active = true
    const refresh = async () => {
      try {
        await syncStudentData(session.user.id, session.user.role)
        if (session.user.accessStatus === 'free' || session.user.accessStatus === 'paid') {
          await syncPublishedContent()
        }
      } catch (error) {
        if (active) console.error('Could not refresh online study data:', error)
      }
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const interval = window.setInterval(() => { void refresh() }, 15 * 60 * 1000)
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)

    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [online, session])

  useEffect(() => {
    if (!online || activeUserRole !== 'student' || !activeUser?.id) return
    const userId = activeUser.id
    const unsubscribe = subscribeToPendingStudentData(userId, () => {
      void syncStudentData(userId, activeUserRole ?? 'student').catch(async (error: unknown) => {
        if (error instanceof ApiRequestError && error.status === 401) {
          await handleExpiredStudentSession()
          return
        }
        const message = error instanceof ApiRequestError ? error.message : 'Study data is saved locally and will retry syncing.'
        showStatus(message)
      })
    })
    return unsubscribe
  }, [online, activeUserRole, activeUser?.id, handleExpiredStudentSession])

  const showStatus = (message: string) => {
    setStatus(message)
    window.setTimeout(() => setStatus(''), 2400)
  }

  async function syncOfflineContentNow() {
    if (!online || user.role !== 'student' || (user.accessStatus !== 'free' && user.accessStatus !== 'paid')) {
      showStatus('Connect to the internet with active student access to sync offline content.')
      return
    }

    setSyncingContent(true)
    try {
      await syncStudentData(user.id, user.role)
      const result = await syncPublishedContent()
      if (result.imageAuthorizationFailed) {
        showStatus('Some images need a valid session or active learning access. Sign in again and retry.')
      } else if (result.failedImages > 0) {
        showStatus(`Content synced; ${result.failedImages} image${result.failedImages === 1 ? '' : 's'} could not be saved offline.`)
      } else {
        showStatus('Course content and images are ready for offline use.')
      }
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        await handleExpiredStudentSession()
        return
      }
      showStatus(error instanceof ApiRequestError
        ? `Offline sync failed: ${error.message}`
        : 'Offline sync failed. Check your connection and try again.')
    } finally {
      setSyncingContent(false)
    }
  }

  function openSearchResult(result: ContentSearchResult) {
    navigate(result.kind === 'subject' ? `/learning/subjects/${result.id}` : `/learning/lessons/${result.id}`)
    setSearchOpen(false)
    setSearchTerm('')
  }

  async function openNotification(notification: AdminNotification) {
    try {
      if (notification.type !== 'payment') {
        await markAdminNotificationRead(notification)
        setNotifications((current) => ({
          unreadCount: Math.max(0, current.unreadCount - 1),
          items: current.items.filter((item) => item.id !== notification.id || item.type !== notification.type),
          loading: false,
          error: '',
        }))
      }
      setPanel(null)
      navigate(notification.type === 'payment'
        ? '/payment-reviews'
        : notification.type === 'registration'
          ? '/admin?section=users'
          : '/admin?section=messages')
    } catch (openError) {
      showStatus(openError instanceof ApiRequestError ? openError.message : 'Could not open this notification.')
    }
  }

  if (session.status === 'loading') {
    return <main className="auth-state"><div className="auth-loading-spinner" /><p>Checking your session…</p></main>
  }

  if (session.status === 'error') {
    return (
      <main className="auth-state">
        <h1>Can’t connect to NGAT</h1>
        <p>{session.message}</p>
        <button className="auth-submit" onClick={() => { setSession({ status: 'loading' }); void loadSession() }}>Try again</button>
      </main>
    )
  }

  if (session.status === 'anonymous') {
    if (location.pathname === '/contact') return <ContactPage />
    if (location.pathname === '/about') return <AboutPage />
    if (guestAccessSettingsLoading) return <main className="auth-state"><div className="auth-loading-spinner" /><p>Loading access settings…</p></main>
    if (allowGuestCourseAccess && location.pathname !== '/login') return <GuestLearningApp online={online} />
    return <AuthPage
      sessionNotice={authNotice}
      onAuthenticated={(user) => {
        setAuthNotice('')
        setSession({ status: 'authenticated', user })
      }}
    />
  }

  const user = session.user
  if (user.role === 'student' && (user.accessStatus === 'pending_payment' || user.accessStatus === 'expired')) {
    return (
      <PaymentPage
        user={user}
        onAccessUpdated={updatePaymentAccess}
        onLoggedOut={() => { setSession({ status: 'anonymous' }); navigate('/') }}
      />
    )
  }
  const initials = user.displayName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  const visibleNavItems = user.role === 'admin'
    ? [...navItems, { label: 'Content Admin', to: '/admin', icon: ShieldCheck }, { label: 'Payment Reviews', to: '/payment-reviews', icon: CreditCard }]
    : user.role === 'payment_reviewer'
      ? [{ label: 'Payment Reviews', to: '/payment-reviews', icon: CreditCard }, { label: 'About', to: '/about', icon: Info }]
      : navItems

  async function handleLogout() {
    try {
      await logout()
      setAllowGuestCourseAccess(getCachedGuestCourseAccess())
      setSession({ status: 'anonymous' })
      navigate('/')
    } catch (error) {
      showStatus(error instanceof ApiRequestError ? error.message : 'Could not sign out. Please try again.')
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><GraduationCap size={24} /></div>
          <div><strong>NGAT</strong><span>Master Guide</span></div>
          <button className="close-menu" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X /></button>
        </div>
        <nav className="nav-list" aria-label="Main navigation">
          {visibleNavItems.map(({ label, to, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenuOpen(false)} className={({ isActive }) => isActive ? 'active' : ''}>
              <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
          </button>
          <button onClick={() => void handleLogout()}><LogOut size={19} /><span>Log out</span></button>
        </div>
      </aside>
      {menuOpen && <button className="menu-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu /></button>
          <div className="search">
            <Search size={18} />
            <input
              id="course-search-input"
              name="courseSearch"
              aria-label="Search courses and lessons"
              aria-expanded={searchOpen && searchQuery.length >= 2}
              aria-controls="course-search-results"
              placeholder="Search lessons, topics..."
              value={searchTerm}
              onChange={(event) => { setSearchTerm(event.target.value); setSearchOpen(true) }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setSearchOpen(false)
                if (event.key === 'Enter' && searchState.query === searchQuery && searchState.results[0]) openSearchResult(searchState.results[0])
              }}
            />
            <kbd>⌘ K</kbd>
            {searchOpen && searchQuery.length >= 2 && (
              <div id="course-search-results" className="search-results" role="listbox" aria-label="Course search results">
                {searchState.query !== searchQuery || searchState.loading ? <p>Searching…</p>
                  : searchState.error ? <p role="alert">{searchState.error}</p>
                    : searchState.results.length === 0 ? <p>No matching lessons found.</p>
                      : searchState.results.map((result) => (
                        <button key={`${result.kind}-${result.id}`} role="option" aria-selected="false" onClick={() => openSearchResult(result)}>
                          <strong>{result.title}</strong>
                          <small>{result.kind === 'subject' ? 'Course part' : result.subjectName}{result.parentId ? ' · Sub-lesson' : ''}</small>
                        </button>
                      ))}
              </div>
            )}
          </div>
          <div className="topbar-actions">
            <div className="connection" role="status" title={online ? 'Network is available' : 'Network is unavailable'}>
              {online ? <Wifi size={16} /> : <WifiOff size={16} />}<span>{online ? 'Online' : 'Offline'}</span>
            </div>
            {user.role === 'student' && (user.accessStatus === 'free' || user.accessStatus === 'paid') && (
              <button
                className="sync-now-button"
                type="button"
                title={online ? 'Download the latest course content for offline use' : 'Connect to the internet to sync content'}
                aria-label={syncingContent ? 'Syncing offline content' : 'Sync course content now'}
                onClick={() => { void syncOfflineContentNow() }}
                disabled={!online || syncingContent}
              >
                {syncingContent ? <LoaderCircle className="sync-now-spinner" size={16} /> : <RefreshCw size={16} />}
                <span>{syncingContent ? 'Syncing…' : 'Sync now'}</span>
              </button>
            )}
            <button className="icon-button" aria-label="Help" onClick={() => setPanel(panel === 'help' ? null : 'help')}><CircleHelp size={20} /></button>
            <button className="icon-button notification" aria-label={notifications.unreadCount > 0 ? `Notifications, ${notifications.unreadCount} unread` : 'Notifications'} aria-expanded={panel === 'notifications'} onClick={() => setPanel(panel === 'notifications' ? null : 'notifications')}>
              <Bell size={20} />
              {canViewNotifications && notifications.unreadCount > 0 && <span className="notification-count">{notifications.unreadCount > 99 ? '99+' : notifications.unreadCount}</span>}
            </button>
            <button className="avatar" aria-label={`Profile: ${user.displayName}`} onClick={() => setPanel(panel === 'profile' ? null : 'profile')}>
              {user.avatarUrl ? <ContentImage src={user.avatarUrl} alt="" fallback={initials} /> : initials}
            </button>
          </div>
          {panel && (
            <div className={`topbar-popover ${panel === 'notifications' ? 'notification-popover' : ''}`}>
              <button className="popover-close" onClick={() => setPanel(null)} aria-label="Close panel"><X size={15} /></button>
              {panel === 'help' && <><strong>Need help?</strong><p>Use support channels configured by your administrator.</p></>}
              {panel === 'notifications' && <>
                <strong>Notifications</strong>
                {notifications.error ? <p role="alert">{notifications.error}</p>
                  : notifications.loading ? <p>Loading notifications…</p>
                    : notifications.items.length === 0 ? <p>{isAdmin ? 'No unread messages, new registrations, or payments awaiting review.' : canReviewPayments ? 'There are no payments awaiting review.' : 'You have no unread notifications.'}</p>
                      : <div className="notification-list">{notifications.items.map((notification) => (
                        <button className="notification-item" type="button" key={`${notification.type}-${notification.id}`} onClick={() => { void openNotification(notification) }}>
                          <span><strong>{notification.title}</strong><small>{new Date(notification.createdAt).toLocaleString()}</small></span>
                          <span className="notification-preview">{notification.message}</span>
                        </button>
                      ))}</div>}
                {canReviewPayments && <button className="notification-open-all" type="button" onClick={() => { setPanel(null); navigate('/payment-reviews') }}>Open payment reviews</button>}
                {isAdmin && <button className="notification-open-all" type="button" onClick={() => { setPanel(null); navigate('/admin?section=messages') }}>Open messages</button>}
              </>}
              {panel === 'profile' && <><strong>{user.displayName}</strong><p>{user.role === 'admin' ? 'Administrator profile' : user.role === 'payment_reviewer' ? 'Payment reviewer profile' : 'Student profile'}</p><button onClick={() => { setPanel(null); navigate('/profile') }}>Manage profile</button></>}
            </div>
          )}
        </header>
        <div className="page">
          <Routes>
            <Route path="/" element={<Overview displayName={user.displayName} />} />
            <Route path="/learning" element={<Learning />} />
            <Route path="/learning/subjects/:subjectId" element={<SubjectDetail />} />
            <Route path="/practice" element={<Practice />} />
            <Route path="/practice/:practiceId" element={<Navigate to="/practice" replace />} />
            <Route path="/exams" element={<Exams />} />
            <Route path="/exams/:examId" element={<Navigate to="/exams" replace />} />
            <Route path="/learning/lessons/:lessonId" element={<LessonDetail userId={user.id} role={user.role} />} />
            <Route path="/progress" element={<Progress userId={user.id} role={user.role} />} />
            <Route path="/profile" element={<ProfilePage user={user} online={online} onUpdated={(updated) => setSession({ status: 'authenticated', user: updated })} />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/admin" element={user.role === 'admin' ? <AdminPage currentUserId={user.id} /> : <Navigate to="/" replace />} />
            <Route path="/payment-reviews" element={user.role === 'admin' || user.role === 'payment_reviewer' ? <PaymentReviewPage /> : <Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <AppFooter />
        </div>
      </main>
      {status && <div className="status-toast visible" role="status" aria-live="polite">{status}</div>}
    </div>
  )
}

export default App
