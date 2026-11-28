import { useEffect, useState } from 'react'
import { Clock3, FileText, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ContentImage } from '../components/ContentImage'
import { ApiRequestError } from '../services/http'
import { getContentQuizzes, type ContentQuizCard } from '../services/content'
import { isSafeImageUrl } from '../services/images'

export function Exams() {
  const [exams, setExams] = useState<ContentQuizCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void getContentQuizzes('mock').then((items) => {
      if (active) setExams(items)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load mock exams.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  return (
    <div className="feature-page">
      <div className="feature-heading"><div><p className="eyebrow">ASSESSMENTS</p><h1>Mock Examinations</h1></div></div>
      {error && <div className="empty-state" role="alert">{error}</div>}
      {loading ? <div className="empty-state">Loading mock exams…</div> : exams.length === 0 && !error ? (
        <div className="empty-state">No published mock exams are available yet.</div>
      ) : (
        <div className="exam-page-grid">
          {exams.map((exam) => (
            <article className="exam-page-card" key={exam.id}>
              {exam.imageUrl && isSafeImageUrl(exam.imageUrl) && <ContentImage className="assessment-card-image" src={exam.imageUrl} alt={exam.imageAlt || ''} width={640} height={360} loading="lazy" />}
              <div className="exam-page-icon"><FileText /></div>
              <p className="exam-date">FULL-LENGTH PRACTICE</p>
              <h2>{exam.title}</h2>
              <div className="exam-facts">
                <span><FileText size={14} /> {exam.questionCount} questions</span>
                {exam.durationMinutes && <span><Clock3 size={14} /> {exam.durationMinutes} min</span>}
              </div>
              <Link className="exam-open-link" to={`/learning/lessons/${exam.id}`}>Begin examination <ChevronRight size={16} /></Link>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
