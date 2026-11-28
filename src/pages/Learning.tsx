import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ContentImage } from '../components/ContentImage'
import { ApiRequestError } from '../services/http'
import { getContentSubjects, type ContentSubject } from '../services/content'
import { isSafeImageUrl } from '../services/images'

export function Learning() {
  const [subjects, setSubjects] = useState<ContentSubject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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

  return (
    <div className="feature-page">
      <div className="feature-heading"><div><p className="eyebrow">YOUR COURSES</p><h1>My Learning</h1></div></div>
      {error && <div className="empty-state" role="alert">{error}</div>}
      {loading ? <div className="empty-state">Loading courses…</div> : subjects.length === 0 && !error ? (
        <div className="empty-state">No published course parts are available yet.</div>
      ) : (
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
    </div>
  )
}
