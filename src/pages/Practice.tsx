import { useEffect, useState } from 'react'
import { BookOpen, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ContentImage } from '../components/ContentImage'
import { ApiRequestError } from '../services/http'
import { getContentQuizzes, searchContent, type ContentQuizCard } from '../services/content'
import { isSafeImageUrl } from '../services/images'

export function Practice() {
  const [lessons, setLessons] = useState<ContentQuizCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void Promise.all([getContentQuizzes('practice'), searchContent('practice')]).then(([quizzes, results]) => {
      if (!active) return
      const quizIds = new Set(quizzes.map((quiz) => quiz.id))
      const otherPractice = results
        .filter((result) => result.kind === 'lesson' && !quizIds.has(result.id))
        .map((result, index) => ({
          id: result.id,
          title: result.title,
          summary: result.summary,
          imageUrl: result.imageUrl,
          imageAlt: result.imageAlt,
          subjectName: result.subjectName,
          durationMinutes: null,
          displayOrder: index,
          questionCount: 0,
        }))
      setLessons([...quizzes, ...otherPractice])
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load practice lessons.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  return (
    <div className="feature-page">
      <div className="feature-heading"><div><p className="eyebrow">BUILD YOUR CONFIDENCE</p><h1>Practice</h1></div></div>
      <p className="course-description">Open the practice lessons included in the NGAT course library.</p>
      {error && <div className="empty-state" role="alert">{error}</div>}
      {loading ? <div className="empty-state">Loading practice lessons…</div> : lessons.length === 0 && !error ? (
        <div className="empty-state">No published practice lessons were found.</div>
      ) : (
        <div className="practice-library-grid">
          {lessons.map((lesson, index) => (
            <Link className="practice-library-card" key={lesson.id} to={`/learning/lessons/${lesson.id}`}>
              <div className="practice-library-card-top">
                <span><BookOpen size={14} /> PRACTICE</span>
                <span>{String(index + 1).padStart(2, '0')}</span>
              </div>
              <div className="practice-library-card-body">
                {lesson.imageUrl && isSafeImageUrl(lesson.imageUrl) && <ContentImage className="assessment-card-image" src={lesson.imageUrl} alt={lesson.imageAlt || ''} width={640} height={360} loading="lazy" />}
                <h2>{lesson.title}</h2>
                <p className="practice-library-subject">{lesson.subjectName}</p>
                {lesson.questionCount > 0 && <p className="practice-library-summary">{lesson.questionCount} questions{lesson.durationMinutes ? ` · ${lesson.durationMinutes} min` : ''}</p>}
                {lesson.summary && <p className="practice-library-summary">{lesson.summary}</p>}
              </div>
              <div className="practice-library-card-footer">Start practice <ChevronRight size={16} /></div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
