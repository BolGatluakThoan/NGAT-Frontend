import { useEffect, useState } from 'react'
import DOMPurify from 'dompurify'
import { ArrowLeft, BookOpen, Bookmark, Check, ChevronRight, Clock3 } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ContentImage } from '../components/ContentImage'
import { ApiRequestError } from '../services/http'
import { getContentLesson, type ContentLesson } from '../services/content'
import { parseQuizQuestions } from '../services/quiz'
import { isSafeImageUrl } from '../services/images'
import { QuizPlayer } from './QuizPlayer'
import { getStudentData, subscribeToStudentData, updateStudentLesson } from '../services/studentData'
import type { StudentLessonActivity } from '../services/offline'

export function LessonDetail({
  userId,
  role,
  readOnly = false,
}: {
  userId?: string
  role?: 'student' | 'admin' | 'payment_reviewer'
  readOnly?: boolean
}) {
  const { lessonId } = useParams()
  const [activity, setActivity] = useState<StudentLessonActivity | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [activityError, setActivityError] = useState('')
  const [loadState, setLoadState] = useState<{
    lessonId: string
    lesson: ContentLesson | null
    loading: boolean
    error: string
  }>({ lessonId: '', lesson: null, loading: true, error: '' })

  useEffect(() => {
    if (!lessonId) return
    let active = true
    void getContentLesson(lessonId).then((result) => {
      if (active) setLoadState({ lessonId, lesson: result, loading: false, error: '' })
    }).catch((loadError: unknown) => {
      if (active) {
        setLoadState({
          lessonId,
          lesson: null,
          loading: false,
          error: loadError instanceof ApiRequestError ? loadError.message : 'Could not load this lesson.',
        })
      }
    })
    return () => { active = false }
  }, [lessonId])

  useEffect(() => {
    if (!lessonId || readOnly || !userId || !role) return
    let active = true
    const loadActivity = () => {
      void getStudentData(userId, role).then((data) => {
        if (!active) return
        const saved = data.activities.find((item) => item.lessonId === lessonId) ?? null
        setActivity(saved)
        setNoteDraft(saved?.note ?? '')
      }).catch(() => {
        if (active) setActivityError('Could not load saved study activity.')
      })
    }
    loadActivity()
    const unsubscribe = subscribeToStudentData(loadActivity)
    return () => { active = false; unsubscribe() }
  }, [lessonId, userId, role, readOnly])

  async function saveActivity(update: Parameters<typeof updateStudentLesson>[2]) {
    if (!lessonId || readOnly || !userId || !role) return
    setActivityError('')
    try {
      const saved = await updateStudentLesson(userId, lessonId, update, role)
      setActivity(saved)
      setNoteDraft(saved.note)
    } catch {
      setActivityError('Could not save your study activity on this device.')
    }
  }

  const loading = !lessonId || loadState.lessonId !== lessonId || loadState.loading
  const lesson = loadState.lessonId === lessonId ? loadState.lesson : null
  const error = loadState.lessonId === lessonId ? loadState.error : ''
  const bodyHtml = lesson?.content.bodyHtml
  const bodyText = lesson?.content.body
  const lessonImageUrl = typeof lesson?.content.imageUrl === 'string'
    ? lesson.content.imageUrl
    : typeof lesson?.content.thumbnail === 'string' ? lesson.content.thumbnail : ''
  const lessonImageAlt = typeof lesson?.content.imageAlt === 'string' ? lesson.content.imageAlt : lesson?.title ?? ''
  const rawQuiz = lesson?.content.quiz
  const parsedQuestions = parseQuizQuestions(rawQuiz)
  const guestQuizAvailable = readOnly && (
    lesson?.content.guestQuizAvailable === true || parsedQuestions.length > 0
  )
  const questions = readOnly ? [] : parsedQuestions
  const quizKind = lesson?.content.quizKind === 'mock' || lesson?.subjectName.toLowerCase().includes('mock')
    ? 'mock'
    : 'practice'
  const quizDuration = typeof lesson?.content.quizDurationMinutes === 'number'
    ? lesson.content.quizDurationMinutes
    : lesson?.durationMinutes ?? 180
  const quizInstructions = typeof lesson?.content.quizInstructions === 'string' ? lesson.content.quizInstructions : ''
  const quizDifficulty = typeof lesson?.content.quizDifficulty === 'string' ? lesson.content.quizDifficulty : ''
  const displaySummary = lesson && questions.length > 0
    ? lesson.summary.replace(/\b\d+(?=\s+questions\b)/i, String(questions.length))
    : lesson?.summary
  const backToHref = lesson?.parentId
    ? `/learning/lessons/${lesson.parentId}`
    : lesson ? `/learning/subjects/${lesson.subjectId}` : '/learning'
  const backToLabel = lesson?.parentId
    ? `Back to ${lesson.parentTitle}`
    : `Back to ${lesson?.subjectName ?? 'My Learning'}`

  useEffect(() => {
    if (!lessonId || !bodyHtml || !window.location.hash) return
    let targetId: string
    try {
      targetId = decodeURIComponent(window.location.hash.slice(1))
    } catch {
      return
    }

    const frame = window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [bodyHtml, lessonId])

  return (
    <article className="detail-page course-reader">
      {loading ? <div className="empty-state">Loading lesson…</div> : error || !lesson ? (
        <div className="empty-state" role="alert">
          <p>{error || 'This lesson is not available.'}</p>
          <Link to="/learning" className="back-link"><ArrowLeft size={16} /> Back to My Learning</Link>
        </div>
      ) : (
        <>
          <Link to={backToHref} className="back-link">
            <ArrowLeft size={16} /> {backToLabel}
          </Link>
          <p className="eyebrow">{lesson.subjectName.toUpperCase()} · {lesson.parentTitle ?? 'LESSON'}</p>
          <h1>{lesson.title}</h1>
          {displaySummary && <p className="detail-summary">{displaySummary}</p>}
          {lessonImageUrl && isSafeImageUrl(lessonImageUrl) && <ContentImage className="lesson-feature-image" src={lessonImageUrl} alt={lessonImageAlt} />}
          <div className="detail-meta">
            <span><BookOpen size={15} /> {questions.length > 0 ? quizKind === 'mock' ? 'Mock exam' : 'Practice quiz' : 'Lesson'}</span>
            {questions.length > 0
              ? <span><Clock3 size={15} /> {quizDuration} min</span>
              : lesson.durationMinutes && <span><Clock3 size={15} /> {lesson.durationMinutes} min</span>}
            {questions.length > 0 && <span>{questions.length} questions</span>}
            {lesson.children.length > 0 && <span>{lesson.children.length} sub-lessons</span>}
            {lesson.children.length > 0 && <a className="course-sublesson-jump" href="#sub-lessons">View lessons</a>}
          </div>

          {!readOnly && <section className="reader-card study-tools">
            <div className="section-heading"><div><h2>My study activity</h2><p>Saved on this device and synced when you reconnect.</p></div></div>
            <div className="study-tool-actions">
              <button className="secondary-button" type="button" onClick={() => { void saveActivity({ isBookmarked: !activity?.isBookmarked }) }}>
                <Bookmark size={15} />{activity?.isBookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
              </button>
              <button className="secondary-button" type="button" disabled={Boolean(activity?.completedAt)} onClick={() => { void saveActivity({ completedAt: new Date().toISOString() }) }}>
                <Check size={15} />{activity?.completedAt ? 'Completed' : 'Mark complete'}
              </button>
            </div>
            <label className="auth-label" htmlFor="lesson-study-note">Private note</label>
            <textarea id="lesson-study-note" className="admin-textarea short" maxLength={5000} value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} />
            <button className="secondary-button" type="button" onClick={() => { void saveActivity({ note: noteDraft }) }}>Save note</button>
            {activityError && <p className="admin-message error" role="alert">{activityError}</p>}
          </section>}

          {typeof bodyHtml === 'string' && bodyHtml.length > 0 && (
            <section
              className="reader-card legacy-content"
              onErrorCapture={(event) => {
                if (event.target instanceof HTMLImageElement) event.target.remove()
              }}
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(bodyHtml) }}
            />
          )}
          {typeof bodyText === 'string' && bodyText.length > 0 && (
            <section className="reader-card legacy-text"><p>{bodyText}</p></section>
          )}

          {guestQuizAvailable && (
            <section className="reader-card">
              <h2>Assessment</h2>
              <p>Sign in to take this assessment and save your progress.</p>
            </section>
          )}
          {!readOnly && userId !== undefined && role !== undefined && Array.isArray(rawQuiz) && questions.length > 0 && (
            <QuizPlayer
              key={lesson.id}
              lessonId={lesson.id}
              userId={userId}
              role={role}
              questions={questions}
              durationMinutes={quizDuration}
              kind={quizKind}
              instructions={quizInstructions}
              difficulty={quizDifficulty}
            />
          )}
          {!readOnly && Array.isArray(rawQuiz) && questions.length === 0 && (
            <section className="reader-card empty-state" role="alert">The exam questions could not be loaded.</section>
          )}
          {lesson.children.length > 0 && (
            <section id="sub-lessons" className="reader-card course-sublessons">
              <div className="course-sublesson-heading">
                <div><h2>Sub-lessons</h2><p>Follow the numbered order or choose a topic to study.</p></div>
                <span>{lesson.children.length} lessons</span>
              </div>
              <div className="course-sublesson-grid">
                {lesson.children.map((child, index) => (
                  <Link className="course-sublesson-card" key={child.id} to={`/learning/lessons/${child.id}`}>
                    {child.imageUrl && isSafeImageUrl(child.imageUrl) && <ContentImage className="course-sublesson-image" src={child.imageUrl} alt={child.imageAlt || ''} width={640} height={360} loading="lazy" />}
                    <div className="course-sublesson-card-top">
                      <span>SUB-LESSON {String(index + 1).padStart(2, '0')}</span>
                      <span>{child.durationMinutes ? `${child.durationMinutes} min` : 'Lesson'}</span>
                    </div>
                    <div className="course-sublesson-card-body">
                      <h3>{child.title}</h3>
                      {child.summary && <p>{child.summary}</p>}
                    </div>
                    <div className="course-sublesson-card-footer">Start lesson <ChevronRight size={16} /></div>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {lesson.children.length === 0 && !Array.isArray(rawQuiz) && !bodyHtml && !bodyText && (
            <section className="reader-card"><p>Lesson content has not been added yet.</p></section>
          )}
          <Link to={backToHref} className="secondary-button lesson-bottom-back">
            <ArrowLeft size={16} /> {backToLabel}
          </Link>
        </>
      )}
    </article>
  )
}
