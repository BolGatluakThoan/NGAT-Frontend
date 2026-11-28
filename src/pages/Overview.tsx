import { useEffect, useState } from 'react'
import { BookOpen, ChevronRight, GraduationCap } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ContentImage } from '../components/ContentImage'
import { ApiRequestError } from '../services/http'
import { getContentSubjects, type ContentSubject } from '../services/content'
import { isSafeImageUrl } from '../services/images'
import { defaultBrandingSettings, getBrandingSettings, type BrandingSettings } from '../services/branding'

export function Overview({ displayName }: { displayName: string }) {
  const navigate = useNavigate()
  const [subjects, setSubjects] = useState<ContentSubject[]>([])
  const [branding, setBranding] = useState<BrandingSettings>(defaultBrandingSettings)
  const [welcomeSettingsError, setWelcomeSettingsError] = useState('')
  const [failedDashboardBackgroundImageUrl, setFailedDashboardBackgroundImageUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const firstName = displayName.trim().split(/\s+/)[0] || displayName
  const backgroundImageUrl = branding.dashboardWelcomeBackgroundImageUrl
  const showWelcomeBackground = Boolean(backgroundImageUrl)
    && isSafeImageUrl(backgroundImageUrl ?? '')
    && failedDashboardBackgroundImageUrl !== backgroundImageUrl

  useEffect(() => {
    let active = true
    void getContentSubjects().then((items) => {
      if (active) setSubjects(items)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load the course library.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    void getBrandingSettings().then((settings) => {
      if (active) {
        setBranding(settings)
        setWelcomeSettingsError('')
      }
    }).catch((loadError: unknown) => {
      if (active) {
        setWelcomeSettingsError(loadError instanceof ApiRequestError
          ? loadError.message
          : 'Could not load the home welcome settings.')
      }
    })
    return () => { active = false }
  }, [])

  const totalLessons = subjects.reduce((total, subject) => total + subject.lessonCount, 0)
  const welcomeTitle = branding.dashboardWelcomeTitle.replace(/\{name\}/gi, firstName)

  return (
    <div className={`dashboard-overview${showWelcomeBackground ? ' has-background' : ''}`}>
      {showWelcomeBackground && backgroundImageUrl && (
        <ContentImage
          className="dashboard-overview-background"
          src={backgroundImageUrl}
          alt=""
          onError={() => setFailedDashboardBackgroundImageUrl(backgroundImageUrl)}
        />
      )}
      <section className={`welcome-row dashboard-welcome${showWelcomeBackground ? ' has-background' : ''}`}>
        <div>
          <p className="eyebrow">{branding.dashboardWelcomeKicker}</p>
          <h1>{welcomeTitle}</h1>
          <p className="subtitle">{branding.dashboardWelcomeBody}</p>
        </div>
        <button className="primary-button" onClick={() => navigate('/learning')}>Browse courses <ChevronRight size={17} /></button>
      </section>
      {welcomeSettingsError && <p className="admin-message error" role="alert">{welcomeSettingsError}</p>}

      <section className="stats-grid" aria-label="Learning summary">
        <article className="stat-card"><div className="stat-icon lavender"><GraduationCap /></div><div><span>Course parts</span><strong>{loading ? '…' : subjects.length}</strong><small>Available to study</small></div></article>
        <article className="stat-card"><div className="stat-icon amber"><BookOpen /></div><div><span>Lessons</span><strong>{loading ? '…' : totalLessons}</strong><small>Published in the library</small></div></article>
      </section>

      <section className="section-block">
        <div className="section-heading"><div><h2>Course parts</h2><p>Choose a part to browse its lessons and study material</p></div><button className="text-button" onClick={() => navigate('/learning')}>View all <ChevronRight size={16} /></button></div>
        {error && <div className="empty-state" role="alert">{error}</div>}
        {loading ? <div className="empty-state">Loading courses…</div> : subjects.length === 0 && !error ? <div className="empty-state">No published course parts are available yet.</div> : (
          <div className="subject-grid">
            {subjects.map((subject, index) => (
              <Link className="subject-card subject-card-link" key={subject.id} to={`/learning/subjects/${subject.id}`} aria-label={`Learn ${subject.name}`}>
                {subject.imageUrl && isSafeImageUrl(subject.imageUrl) && <ContentImage className="subject-card-image" src={subject.imageUrl} alt={subject.imageAlt || subject.name} width={640} height={360} loading="lazy" />}
                <div className="subject-top"><div className="subject-symbol course-symbol">{String(index + 1).padStart(2, '0')}</div><span className="subject-chevron"><ChevronRight size={18} /></span></div>
                <h3>{subject.name}</h3><p>{subject.lessonCount} lessons</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
