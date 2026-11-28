import { useEffect, useState } from 'react'
import { ArrowLeft, BookOpen, ChevronRight } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ContentImage } from '../components/ContentImage'
import { ApiRequestError } from '../services/http'
import { getContentSubject, type ContentLessonCard, type ContentSubject } from '../services/content'
import { isSafeImageUrl } from '../services/images'

export function SubjectDetail() {
  const { subjectId } = useParams()
  const [loadState, setLoadState] = useState<{
    subjectId: string
    subject: ContentSubject | null
    lessons: ContentLessonCard[]
    loading: boolean
    error: string
  }>({ subjectId: '', subject: null, lessons: [], loading: true, error: '' })

  useEffect(() => {
    if (!subjectId) return
    let active = true
    void getContentSubject(subjectId).then((result) => {
      if (!active) return
      setLoadState({ subjectId, subject: result.subject, lessons: result.lessons, loading: false, error: '' })
    }).catch((loadError: unknown) => {
      if (active) {
        setLoadState({
          subjectId,
          subject: null,
          lessons: [],
          loading: false,
          error: loadError instanceof ApiRequestError ? loadError.message : 'Could not load this course part.',
        })
      }
    })
    return () => { active = false }
  }, [subjectId])

  const loading = !subjectId || loadState.subjectId !== subjectId || loadState.loading
  const subject = loadState.subjectId === subjectId ? loadState.subject : null
  const lessons = loadState.subjectId === subjectId ? loadState.lessons : []
  const error = loadState.subjectId === subjectId ? loadState.error : ''

  return (
    <div className="feature-page">
      <Link to="/learning" className="back-link"><ArrowLeft size={16} /> Back to My Learning</Link>
      {loading ? <div className="empty-state">Loading course part…</div> : error || !subject ? (
        <div className="empty-state" role="alert">{error || 'This course part is not available.'}</div>
      ) : (
        <>
          <div className="subject-detail-heading">
            {subject.imageUrl && isSafeImageUrl(subject.imageUrl)
              ? <ContentImage className="subject-detail-image" src={subject.imageUrl} alt={subject.imageAlt || subject.name} />
              : <div className="subject-symbol course-symbol"><BookOpen size={23} /></div>}
            <div><p className="eyebrow">COURSE PART</p><h1>{subject.name}</h1><p>{subject.topicCount} topics · {subject.lessonCount} lessons</p></div>
          </div>
          {subject.description && <p className="course-description">{subject.description}</p>}
          <section className="section-block list-section">
            <div className="section-heading"><div><h2>Lessons</h2><p>Choose a lesson to start learning</p></div></div>
            {lessons.length > 0 ? (
              <div className="course-topic-grid">
                {lessons.map((lesson, index) => (
                  <Link className={`course-topic-card${lesson.imageUrl && isSafeImageUrl(lesson.imageUrl) ? ' has-image' : ''}`} key={lesson.id} to={`/learning/lessons/${lesson.id}`}>
                    {lesson.imageUrl && isSafeImageUrl(lesson.imageUrl) && <ContentImage className="course-topic-image" src={lesson.imageUrl} alt={lesson.imageAlt || ''} width={640} height={360} loading="lazy" />}
                    <span className="course-topic-number">{String(index + 1).padStart(2, '0')}</span>
                    <div className="course-topic-content">
                      <h3>{lesson.title}</h3>
                      {lesson.summary && <p>{lesson.summary}</p>}
                      <div className="course-topic-footer">
                        <span>{lesson.childCount > 0 ? `${lesson.childCount} sub-lessons` : lesson.durationMinutes ? `${lesson.durationMinutes} min` : 'Lesson'}</span>
                        <span>Open lesson <ChevronRight size={15} /></span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="empty-state">No published lessons are available in this course part.</div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
