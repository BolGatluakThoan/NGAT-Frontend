import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getOfflineContent } from '../services/offline'
import { getStudentData, subscribeToStudentData } from '../services/studentData'

export function Progress({
  userId,
  role,
}: {
  userId: string
  role: 'student' | 'admin' | 'payment_reviewer'
}) {
  const [data, setData] = useState<Awaited<ReturnType<typeof getStudentData>>>({ activities: [], attempts: [] })
  const [lessonTitles, setLessonTitles] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const [studentData, bundle] = await Promise.all([getStudentData(userId, role), getOfflineContent()])
      setData(studentData)
      setLessonTitles(Object.fromEntries((bundle?.lessons ?? []).map((lesson) => [lesson.id, lesson.title])))
      setError('')
    } catch {
      setError('Could not load saved study activity from this device.')
    }
  }, [userId, role])

  useEffect(() => {
    void refresh()
    return subscribeToStudentData(() => { void refresh() })
  }, [refresh])

  const completed = data.activities.filter((item) => item.completedAt)
  const saved = data.activities.filter((item) => item.isBookmarked || item.note.trim())

  return (
    <div className="feature-page">
      <div className="feature-heading"><div><p className="eyebrow">PERFORMANCE</p><h1>My Progress</h1></div></div>
      {error && <div className="admin-message error" role="alert">{error}</div>}
      {data.pendingDisplayName && <p className="admin-message">Your profile name is waiting to sync when you’re online.</p>}
      <section className="stats-grid" aria-label="Study progress">
        <article className="stat-card"><div><span>Lessons completed</span><strong>{completed.length}</strong></div></article>
        <article className="stat-card"><div><span>Quiz attempts</span><strong>{data.attempts.length}</strong></div></article>
      </section>
      <section className="section-block">
        <div className="section-heading"><div><h2>Study list</h2><p>Bookmarked lessons and your saved notes</p></div></div>
        {saved.length === 0 ? <div className="empty-state">No bookmarks or notes saved yet.</div> : (
          <div className="progress-list">
            {saved.map((item) => (
              <article className="reader-card" key={item.lessonId}>
                <h3><Link to={`/learning/lessons/${item.lessonId}`}>{lessonTitles[item.lessonId] ?? 'Saved lesson'}</Link></h3>
                {item.isBookmarked && <p>Bookmarked</p>}
                {item.note && <p>{item.note}</p>}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="section-block">
        <div className="section-heading"><div><h2>Recent quiz attempts</h2><p>Your completed practice quizzes and mock exams</p></div></div>
        {data.attempts.length === 0 ? <div className="empty-state">Completed quiz attempts will appear here.</div> : (
          <div className="progress-list">
            {[...data.attempts].reverse().slice(0, 50).map((attempt) => (
              <article className="reader-card" key={attempt.id}>
                <h3><Link to={`/learning/lessons/${attempt.lessonId}`}>{lessonTitles[attempt.lessonId] ?? 'Quiz'}</Link></h3>
                <p>{attempt.kind === 'mock' ? 'Mock exam' : 'Practice'} · {attempt.score}/{attempt.totalQuestions} correct · {attempt.answeredQuestions} answered</p>
                <small>{new Date(attempt.submittedAt).toLocaleString()}</small>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
