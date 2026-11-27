import { useEffect, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { BookOpen, Check, Edit3, Plus, Save, Trash2 } from 'lucide-react'
import { ImageField } from '../components/ImageField'
import { ContactSettingsPanel } from '../components/ContactSettingsPanel'
import { UserAdminPanel } from '../components/UserAdminPanel'
import { ContactMessagesPanel } from '../components/ContactMessagesPanel'
import { BrandingSettingsPanel } from '../components/BrandingSettingsPanel'
import { AboutSettingsPanel } from '../components/AboutSettingsPanel'
import { PaymentAdminPanel } from '../components/PaymentAdminPanel'
import { ApiRequestError } from '../services/http'
import { parseQuizQuestions, type QuizKind, type QuizQuestion } from '../services/quiz'
import {
  getAdminLessons,
  getAdminLesson,
  getAdminSubjects,
  deleteAdminLesson,
  deleteAdminSubject,
  saveLesson,
  saveSubject,
  type AdminLesson,
  type AdminSubject,
} from '../services/admin'

type AdminTab = 'subjects' | 'lessons' | 'contacts' | 'users' | 'messages' | 'branding' | 'about' | 'payments'
type LessonKind = 'lesson' | QuizKind

function emptyQuizQuestion(): QuizQuestion {
  return { q: '', opts: ['', '', '', ''], correct: 0, explanation: '', group: '', type: '', passage: '', diagram: '', imageUrl: '', imageAlt: '' }
}

export function AdminPage({ currentUserId }: { currentUserId: string }) {
  const [tab, setTab] = useState<AdminTab>('subjects')
  const location = useLocation()
  const [subjects, setSubjects] = useState<AdminSubject[]>([])
  const [lessons, setLessons] = useState<AdminLesson[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null)
  const [subjectName, setSubjectName] = useState('')
  const [subjectDescription, setSubjectDescription] = useState('')
  const [subjectImageUrl, setSubjectImageUrl] = useState('')
  const [subjectImageAlt, setSubjectImageAlt] = useState('')
  const [subjectOrder, setSubjectOrder] = useState('0')
  const [subjectPublished, setSubjectPublished] = useState(false)
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null)
  const [lessonSubjectId, setLessonSubjectId] = useState('')
  const [lessonParentId, setLessonParentId] = useState('')
  const [lessonTitle, setLessonTitle] = useState('')
  const [lessonSummary, setLessonSummary] = useState('')
  const [lessonImageUrl, setLessonImageUrl] = useState('')
  const [lessonImageAlt, setLessonImageAlt] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [lessonDuration, setLessonDuration] = useState('')
  const [lessonOrder, setLessonOrder] = useState('0')
  const [lessonPublished, setLessonPublished] = useState(false)
  const [lessonKind, setLessonKind] = useState<LessonKind>('lesson')
  const [quizInstructions, setQuizInstructions] = useState('')
  const [quizDifficulty, setQuizDifficulty] = useState('')
  const [quizDuration, setQuizDuration] = useState('30')
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([emptyQuizQuestion()])
  const [lessonFilter, setLessonFilter] = useState('')

  useEffect(() => {
    const section = new URLSearchParams(location.search).get('section')
    if (section === 'messages') setTab('messages')
    if (section === 'users') setTab('users')
    if (section === 'payments') setTab('payments')
    if (section === 'about') setTab('about')
  }, [location.search])

  useEffect(() => {
    let active = true

    async function loadContent() {
      try {
        const [loadedSubjects, loadedLessons] = await Promise.all([getAdminSubjects(), getAdminLessons()])
        if (!active) return
        setSubjects(loadedSubjects)
        setLessons(loadedLessons)
        setLessonSubjectId(loadedSubjects[0]?.id ?? '')
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load content management data.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadContent()
    return () => { active = false }
  }, [])

  const filteredLessons = lessons.filter((lesson) => (
    `${lesson.title} ${lesson.summary} ${lesson.subjectName} ${lesson.parentTitle ?? ''}`
      .toLowerCase()
      .includes(lessonFilter.trim().toLowerCase())
  ))

  function resetSubjectForm() {
    setEditingSubjectId(null)
    setSubjectName('')
    setSubjectDescription('')
    setSubjectImageUrl('')
    setSubjectImageAlt('')
    setSubjectOrder('0')
    setSubjectPublished(false)
  }

  function resetLessonForm() {
    setEditingLessonId(null)
    setLessonTitle('')
    setLessonSummary('')
    setLessonImageUrl('')
    setLessonImageAlt('')
    setLessonContent('')
    setLessonParentId('')
    setLessonDuration('')
    setLessonOrder('0')
    setLessonPublished(false)
    setLessonKind('lesson')
    setQuizInstructions('')
    setQuizDifficulty('')
    setQuizDuration('30')
    setQuizQuestions([emptyQuizQuestion()])
    setLessonSubjectId(subjects[0]?.id ?? '')
  }

  function editSubject(subject: AdminSubject) {
    setEditingSubjectId(subject.id)
    setSubjectName(subject.name)
    setSubjectDescription(subject.description)
    setSubjectImageUrl(subject.imageUrl ?? '')
    setSubjectImageAlt(subject.imageAlt ?? '')
    setSubjectOrder(String(subject.displayOrder))
    setSubjectPublished(subject.isPublished)
  }

  async function editLesson(lesson: AdminLesson) {
    setError('')
    try {
      const details = await getAdminLesson(lesson.id)
      const content = details.content ?? {}
      const parsedQuestions = parseQuizQuestions(content.quiz)
      if (content.quiz !== undefined && (!Array.isArray(content.quiz) || parsedQuestions.length !== content.quiz.length)) {
        throw new Error('This quiz has invalid question data and cannot be safely edited.')
      }
      const hasQuiz = parsedQuestions.length > 0
      const kind = content.quizKind === 'mock' || lesson.subjectName.toLowerCase().includes('mock') ? 'mock' : 'practice'
      const body = content.bodyHtml ?? content.body
      setEditingLessonId(details.id)
      setLessonSubjectId(details.subjectId)
      setLessonParentId(details.parentId ?? '')
      setLessonTitle(details.title)
      setLessonSummary(details.summary)
      setLessonImageUrl(typeof content.imageUrl === 'string' ? content.imageUrl : '')
      setLessonImageAlt(typeof content.imageAlt === 'string' ? content.imageAlt : '')
      setLessonContent(typeof body === 'string' && !hasQuiz ? body : '')
      setLessonKind(hasQuiz ? kind : 'lesson')
      setQuizQuestions(hasQuiz ? parsedQuestions : [emptyQuizQuestion()])
      setQuizInstructions(typeof content.quizInstructions === 'string' ? content.quizInstructions : '')
      setQuizDifficulty(typeof content.quizDifficulty === 'string' ? content.quizDifficulty : '')
      setQuizDuration(typeof content.quizDurationMinutes === 'number'
        ? String(content.quizDurationMinutes)
        : String(details.durationMinutes ?? 30))
      setLessonDuration(details.durationMinutes === null ? '' : String(details.durationMinutes))
      setLessonOrder(String(details.displayOrder))
      setLessonPublished(details.isPublished)
      setTab('lessons')
    } catch (loadError) {
      setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load this lesson.')
    }
  }

  async function submitSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const saved = await saveSubject({
        name: subjectName,
        description: subjectDescription,
        imageUrl: subjectImageUrl.trim() || null,
        imageAlt: subjectImageUrl.trim() ? subjectImageAlt.trim() || null : null,
        displayOrder: Number(subjectOrder),
        isPublished: subjectPublished,
      }, editingSubjectId ?? undefined)
      setSubjects((current) => editingSubjectId
        ? current.map((subject) => subject.id === editingSubjectId ? { ...subject, ...saved } : subject)
        : [{ ...saved, lessonCount: 0 }, ...current])
      if (!editingSubjectId) setLessonSubjectId(saved.id)
      setNotice(editingSubjectId ? 'Subject updated.' : 'Subject created.')
      resetSubjectForm()
    } catch (saveError) {
      setError(saveError instanceof ApiRequestError ? saveError.message : 'Could not save this subject.')
    } finally {
      setSaving(false)
    }
  }

  async function submitLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    const existingLesson = editingLessonId
      ? lessons.find((lesson) => lesson.id === editingLessonId)
      : undefined
    try {
      let content: Record<string, unknown>
      if (lessonKind === 'lesson') {
        content = lessonContent.trim().startsWith('{')
          ? JSON.parse(lessonContent) as Record<string, unknown>
          : { body: lessonContent }
        if (typeof content !== 'object' || content === null || Array.isArray(content)) {
          throw new Error('Lesson content must be a JSON object or plain text.')
        }
      } else {
        const invalidQuestionIndex = quizQuestions.findIndex((question) => (
          !question.q.trim()
          || question.opts.length < 2
          || question.opts.some((option) => !option.trim())
          || !Number.isInteger(question.correct)
          || question.correct < 0
          || question.correct >= question.opts.length
        ))
        if (quizQuestions.length === 0 || invalidQuestionIndex !== -1) {
          throw new Error(`Complete the question and all answer choices${invalidQuestionIndex !== -1 ? ` for question ${invalidQuestionIndex + 1}` : ''}.`)
        }
        const duration = Number(quizDuration)
        if (!Number.isInteger(duration) || duration < 1) {
          throw new Error('Enter a quiz time limit of at least one minute.')
        }
        content = {
          quizKind: lessonKind,
          quizInstructions: quizInstructions.trim(),
          quizDifficulty: quizDifficulty.trim(),
          quizDurationMinutes: duration,
          quiz: quizQuestions.map((question) => ({
            q: question.q.trim(),
            opts: question.opts.map((option) => option.trim()),
            correct: question.correct,
            ...(question.explanation?.trim() ? { explanation: question.explanation.trim() } : {}),
            ...(question.group?.trim() ? { group: question.group.trim() } : {}),
            ...(question.type?.trim() ? { type: question.type.trim() } : {}),
            ...(question.passage?.trim() ? { passage: question.passage.trim() } : {}),
            ...(question.diagram?.trim() ? { diagram: question.diagram.trim() } : {}),
            ...(question.imageUrl?.trim() ? { imageUrl: question.imageUrl.trim() } : {}),
            ...(question.imageAlt?.trim() ? { imageAlt: question.imageAlt.trim() } : {}),
          })),
        }
      }
      if (lessonImageUrl.trim()) {
        content.imageUrl = lessonImageUrl.trim()
        if (lessonImageAlt.trim()) content.imageAlt = lessonImageAlt.trim()
        else delete content.imageAlt
      } else {
        delete content.imageUrl
        delete content.imageAlt
      }

      const saved = await saveLesson({
        subjectId: lessonSubjectId,
        parentId: lessonParentId || null,
        title: lessonTitle,
        summary: lessonSummary,
        content,
        durationMinutes: lessonDuration.trim() ? Number(lessonDuration) : null,
        displayOrder: Number(lessonOrder),
        isPublished: lessonPublished,
      }, editingLessonId ?? undefined)
      const subjectName = subjects.find((subject) => subject.id === saved.subjectId)?.name ?? ''
      const parentTitle = lessons.find((lesson) => lesson.id === saved.parentId)?.title ?? null
      setSubjects((current) => current.map((subject) => {
        let lessonCount = subject.lessonCount
        if (!existingLesson && subject.id === saved.subjectId) lessonCount += 1
        if (existingLesson && existingLesson.subjectId !== saved.subjectId) {
          if (subject.id === existingLesson.subjectId) lessonCount = Math.max(0, lessonCount - 1)
          if (subject.id === saved.subjectId) lessonCount += 1
        }

        return { ...subject, lessonCount }
      }))
      setLessons((current) => editingLessonId
        ? current.map((lesson) => lesson.id === editingLessonId ? { ...lesson, ...saved, subjectName, parentTitle } : lesson)
        : [{ ...saved, subjectName, parentTitle }, ...current])
      setNotice(editingLessonId ? 'Lesson updated.' : 'Lesson created.')
      resetLessonForm()
    } catch (saveError) {
      setError(saveError instanceof ApiRequestError ? saveError.message : saveError instanceof Error ? saveError.message : 'Could not save this lesson.')
    } finally {
      setSaving(false)
    }
  }

  function updateQuizQuestion(index: number, update: (question: QuizQuestion) => QuizQuestion) {
    setQuizQuestions((current) => current.map((question, questionIndex) => (
      questionIndex === index ? update(question) : question
    )))
  }

  async function removeSubject(subject: AdminSubject) {
    const lessonCount = lessons.filter((lesson) => lesson.subjectId === subject.id).length
    const details = lessonCount === 1
      ? ' Its only lesson will also be deleted.'
      : lessonCount > 1 ? ` All ${lessonCount} lessons will also be deleted.` : ''
    if (!window.confirm(`Permanently delete "${subject.name}"?${details} This cannot be undone.`)) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await deleteAdminSubject(subject.id)
      setSubjects((current) => current.filter((item) => item.id !== subject.id))
      setLessons((current) => current.filter((lesson) => lesson.subjectId !== subject.id))
      if (editingSubjectId === subject.id) resetSubjectForm()
      if (lessons.some((lesson) => lesson.subjectId === subject.id && lesson.id === editingLessonId)) resetLessonForm()
      setNotice('Subject deleted.')
    } catch (deleteError) {
      setError(deleteError instanceof ApiRequestError ? deleteError.message : 'Could not delete this subject.')
    } finally {
      setSaving(false)
    }
  }

  async function removeLesson(lesson: AdminLesson) {
    const childCount = lessons.filter((item) => item.parentId === lesson.id).length
    const details = childCount === 1
      ? ' Its sub-lesson will also be deleted.'
      : childCount > 1 ? ` Its ${childCount} sub-lessons will also be deleted.` : ''
    if (!window.confirm(`Permanently delete "${lesson.title}"?${details} This cannot be undone.`)) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await deleteAdminLesson(lesson.id)
      setLessons((current) => current.filter((item) => item.id !== lesson.id && item.parentId !== lesson.id))
      const deletedCount = childCount + 1
      setSubjects((current) => current.map((subject) => subject.id === lesson.subjectId
        ? { ...subject, lessonCount: Math.max(0, subject.lessonCount - deletedCount) }
        : subject))
      if (editingLessonId === lesson.id || lessons.some((item) => item.id === editingLessonId && item.parentId === lesson.id)) resetLessonForm()
      setNotice('Lesson deleted.')
    } catch (deleteError) {
      setError(deleteError instanceof ApiRequestError ? deleteError.message : 'Could not delete this lesson.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-heading">
        <div><p className="eyebrow">ADMINISTRATION</p><h1>Content manager</h1><p>Manage courses, the About page, users, and app settings.</p></div>
        <div className="admin-badge"><BookOpen size={17} /> Admin</div>
      </div>

      <div className="admin-tabs" role="tablist" aria-label="Administration sections">
        <button role="tab" aria-selected={tab === 'subjects'} className={tab === 'subjects' ? 'selected' : ''} onClick={() => { setTab('subjects'); setError(''); setNotice('') }}>Subjects <span>{subjects.length}</span></button>
        <button role="tab" aria-selected={tab === 'lessons'} className={tab === 'lessons' ? 'selected' : ''} onClick={() => { setTab('lessons'); setError(''); setNotice('') }}>Lessons <span>{lessons.length}</span></button>
        <button role="tab" aria-selected={tab === 'contacts'} className={tab === 'contacts' ? 'selected' : ''} onClick={() => { setTab('contacts'); setError(''); setNotice('') }}>Contacts</button>
        <button role="tab" aria-selected={tab === 'users'} className={tab === 'users' ? 'selected' : ''} onClick={() => { setTab('users'); setError(''); setNotice('') }}>Users</button>
        <button role="tab" aria-selected={tab === 'messages'} className={tab === 'messages' ? 'selected' : ''} onClick={() => { setTab('messages'); setError(''); setNotice('') }}>Messages</button>
        <button role="tab" aria-selected={tab === 'branding'} className={tab === 'branding' ? 'selected' : ''} onClick={() => { setTab('branding'); setError(''); setNotice('') }}>Branding</button>
        <button role="tab" aria-selected={tab === 'about'} className={tab === 'about' ? 'selected' : ''} onClick={() => { setTab('about'); setError(''); setNotice('') }}>About</button>
        <button role="tab" aria-selected={tab === 'payments'} className={tab === 'payments' ? 'selected' : ''} onClick={() => { setTab('payments'); setError(''); setNotice('') }}>Payments</button>
      </div>

      {error && <div className="admin-message error" role="alert">{error}</div>}
      {notice && <div className="admin-message success" role="status"><Check size={15} />{notice}</div>}

      {tab === 'contacts' ? <ContactSettingsPanel /> : tab === 'users' ? <UserAdminPanel currentUserId={currentUserId} /> : tab === 'messages' ? <ContactMessagesPanel /> : tab === 'branding' ? <BrandingSettingsPanel /> : tab === 'about' ? <AboutSettingsPanel /> : tab === 'payments' ? <PaymentAdminPanel /> : loading ? <div className="empty-state">Loading content…</div> : tab === 'subjects' ? (
        <div className="admin-layout">
          <form className="admin-editor" onSubmit={submitSubject}>
            <div className="admin-form-heading"><div className="admin-form-icon"><Plus size={18} /></div><div><h2>{editingSubjectId ? 'Edit subject' : 'New subject'}</h2><p>Subject details and publication status</p></div></div>
            <label className="auth-label" htmlFor="subject-name">Subject name</label>
            <input id="subject-name" className="auth-input" required maxLength={160} value={subjectName} onChange={(event) => setSubjectName(event.target.value)} />
            <label className="auth-label" htmlFor="subject-description">Description</label>
            <textarea id="subject-description" className="admin-textarea short" maxLength={5000} value={subjectDescription} onChange={(event) => setSubjectDescription(event.target.value)} />
            <ImageField
              id="subject-image"
              label="Subject image"
              imageUrl={subjectImageUrl}
              imageAlt={subjectImageAlt}
              onImageUrlChange={setSubjectImageUrl}
              onImageAltChange={setSubjectImageAlt}
            />
            <label className="auth-label" htmlFor="subject-order">Display order</label>
            <input id="subject-order" className="auth-input" type="number" min="0" step="1" required value={subjectOrder} onChange={(event) => setSubjectOrder(event.target.value)} />
            <label className="admin-checkbox"><input id="subject-published" name="subjectPublished" type="checkbox" checked={subjectPublished} onChange={(event) => setSubjectPublished(event.target.checked)} /><span>Published and visible to students</span></label>
            <div className="admin-form-actions">
              {editingSubjectId && <button className="secondary-button" type="button" onClick={resetSubjectForm}>Cancel</button>}
              <button className="primary-button" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving…' : 'Save subject'}</button>
            </div>
          </form>

          <section className="admin-list">
            <div className="section-heading"><div><h2>Subjects</h2><p>Select one to edit it</p></div></div>
            {subjects.length === 0 ? <div className="empty-state">No subjects yet. Create the first one.</div> : subjects.map((subject) => (
              <article className="admin-item" key={subject.id}>
                <div className="admin-item-icon"><BookOpen size={17} /></div>
                <div className="admin-item-info"><h3>{subject.name}</h3><p>{subject.lessonCount} {subject.lessonCount === 1 ? 'lesson' : 'lessons'} · {subject.isPublished ? 'Published' : 'Draft'}</p></div>
                <div className="admin-item-actions">
                  <button className="admin-edit-button" onClick={() => editSubject(subject)} aria-label={`Edit ${subject.name}`}><Edit3 size={16} /></button>
                  <button className="admin-delete-button" onClick={() => { void removeSubject(subject) }} aria-label={`Delete ${subject.name}`} disabled={saving}><Trash2 size={16} /></button>
                </div>
              </article>
            ))}
          </section>
        </div>
      ) : (
        <div className="admin-layout">
          <form className="admin-editor" onSubmit={submitLesson}>
            <div className="admin-form-heading"><div className="admin-form-icon"><Plus size={18} /></div><div><h2>{editingLessonId ? 'Edit lesson' : 'New lesson'}</h2><p>Create lessons, practice quizzes, or mock exams</p></div></div>
            <label className="auth-label" htmlFor="lesson-subject">Subject</label>
            <select id="lesson-subject" className="auth-input" required value={lessonSubjectId} onChange={(event) => { setLessonSubjectId(event.target.value); setLessonParentId('') }} disabled={subjects.length === 0}>
              <option value="" disabled>Select a subject</option>
              {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
            </select>
            <button
              className="admin-add-subject"
              type="button"
              onClick={() => { setTab('subjects'); resetSubjectForm(); setError(''); setNotice('') }}
            >
              <Plus size={14} /> Add a new subject
            </button>
            <label className="auth-label" htmlFor="lesson-parent">Parent lesson (optional)</label>
            <select id="lesson-parent" className="auth-input" value={lessonParentId} onChange={(event) => setLessonParentId(event.target.value)}>
              <option value="">Top-level lesson</option>
              {lessons.filter((lesson) => lesson.subjectId === lessonSubjectId && lesson.parentId === null && lesson.id !== editingLessonId).map((lesson) => (
                <option key={lesson.id} value={lesson.id}>{lesson.title}</option>
              ))}
            </select>
            <label className="auth-label" htmlFor="lesson-title">Lesson title</label>
            <input id="lesson-title" className="auth-input" required maxLength={200} value={lessonTitle} onChange={(event) => setLessonTitle(event.target.value)} />
            <label className="auth-label" htmlFor="lesson-summary">Summary</label>
            <textarea id="lesson-summary" className="admin-textarea short" maxLength={5000} value={lessonSummary} onChange={(event) => setLessonSummary(event.target.value)} />
            <ImageField
              id="lesson-image"
              label="Lesson or assessment image"
              imageUrl={lessonImageUrl}
              imageAlt={lessonImageAlt}
              onImageUrlChange={setLessonImageUrl}
              onImageAltChange={setLessonImageAlt}
            />
            <label className="auth-label" htmlFor="lesson-kind">Content type</label>
            <select id="lesson-kind" className="auth-input" value={lessonKind} onChange={(event) => {
              const value = event.target.value
              if (value === 'lesson' || value === 'practice' || value === 'mock') setLessonKind(value)
            }}>
              <option value="lesson">Lesson</option>
              <option value="practice">Practice quiz</option>
              <option value="mock">Mock exam</option>
            </select>
            {lessonKind === 'lesson' ? (
              <>
                <label className="auth-label" htmlFor="lesson-content">Lesson content</label>
                <textarea id="lesson-content" className="admin-textarea" placeholder="Write the lesson content here…" value={lessonContent} onChange={(event) => setLessonContent(event.target.value)} />
              </>
            ) : (
              <section className="admin-quiz-builder" aria-label="Quiz details and questions">
                <div className="admin-quiz-heading">
                  <div><h3>{lessonKind === 'mock' ? 'Mock exam details' : 'Practice quiz details'}</h3><p>Set the timing and add the questions, choices, answers, and feedback.</p></div>
                </div>
                <label className="auth-label" htmlFor="quiz-instructions">Instructions</label>
                <textarea id="quiz-instructions" className="admin-textarea short" maxLength={5000} placeholder="Tell students what to expect…" value={quizInstructions} onChange={(event) => setQuizInstructions(event.target.value)} />
                <div className="admin-two-fields">
                  <div><label className="auth-label" htmlFor="quiz-duration">Time limit (minutes)</label><input id="quiz-duration" className="auth-input" type="number" min="1" step="1" required value={quizDuration} onChange={(event) => setQuizDuration(event.target.value)} /></div>
                  <div><label className="auth-label" htmlFor="quiz-difficulty">Difficulty</label><input id="quiz-difficulty" className="auth-input" maxLength={80} placeholder="e.g. Mixed level" value={quizDifficulty} onChange={(event) => setQuizDifficulty(event.target.value)} /></div>
                </div>

                <div className="admin-quiz-question-heading">
                  <div><h3>Questions <span>{quizQuestions.length}</span></h3><p>Correct answers and explanations are shown after submission.</p></div>
                  <button className="secondary-button" type="button" onClick={() => setQuizQuestions((current) => [...current, emptyQuizQuestion()])}><Plus size={14} /> Add question</button>
                </div>
                {quizQuestions.map((question, questionIndex) => (
                  <fieldset className="admin-quiz-question" key={questionIndex}>
                    <div className="admin-quiz-question-title">
                      <legend>Question {questionIndex + 1}</legend>
                      <button
                        className="admin-delete-button"
                        type="button"
                        aria-label={`Remove question ${questionIndex + 1}`}
                        onClick={() => setQuizQuestions((current) => current.filter((_item, index) => index !== questionIndex))}
                      ><Trash2 size={15} /></button>
                    </div>
                    <div className="admin-two-fields">
                      <div><label className="auth-label" htmlFor={`question-group-${questionIndex}`}>Section / group</label><input id={`question-group-${questionIndex}`} className="auth-input" value={question.group ?? ''} onChange={(event) => updateQuizQuestion(questionIndex, (current) => ({ ...current, group: event.target.value }))} /></div>
                      <div><label className="auth-label" htmlFor={`question-type-${questionIndex}`}>Question type</label><input id={`question-type-${questionIndex}`} className="auth-input" value={question.type ?? ''} onChange={(event) => updateQuizQuestion(questionIndex, (current) => ({ ...current, type: event.target.value }))} /></div>
                    </div>
                    <label className="auth-label" htmlFor={`question-passage-${questionIndex}`}>Passage or shared context (optional)</label>
                    <textarea id={`question-passage-${questionIndex}`} className="admin-textarea short" value={question.passage ?? ''} onChange={(event) => updateQuizQuestion(questionIndex, (current) => ({ ...current, passage: event.target.value }))} />
                    <label className="auth-label" htmlFor={`question-prompt-${questionIndex}`}>Question</label>
                    <textarea id={`question-prompt-${questionIndex}`} className="admin-textarea short" required value={question.q} onChange={(event) => updateQuizQuestion(questionIndex, (current) => ({ ...current, q: event.target.value }))} />

                    <ImageField
                      id={`question-image-${questionIndex}`}
                      label="Question image (optional)"
                      imageUrl={question.imageUrl ?? ''}
                      imageAlt={question.imageAlt ?? ''}
                      onImageUrlChange={(value) => updateQuizQuestion(questionIndex, (current) => ({ ...current, imageUrl: value }))}
                      onImageAltChange={(value) => updateQuizQuestion(questionIndex, (current) => ({ ...current, imageAlt: value }))}
                    />

                    <div className="admin-quiz-options-heading"><span>Answer choices</span><button type="button" onClick={() => updateQuizQuestion(questionIndex, (current) => ({ ...current, opts: [...current.opts, ''] }))}><Plus size={13} /> Add choice</button></div>
                        <div className="admin-quiz-option">
                      {question.opts.map((option, optionIndex) => (
                        <div className="admin-quiz-option" key={optionIndex}>
                          <span>{String.fromCharCode(65 + optionIndex)}</span>
                          <input
                            id={`question-${questionIndex}-choice-${optionIndex}`}
                            name={`question-${questionIndex}-choice-${optionIndex}`}
                            className="auth-input"
                            aria-label={`Question ${questionIndex + 1} choice ${String.fromCharCode(65 + optionIndex)}`}
                            required
                            value={option}
                            onChange={(event) => updateQuizQuestion(questionIndex, (current) => ({
                              ...current,
                              opts: current.opts.map((value, index) => index === optionIndex ? event.target.value : value),
                            }))}
                          />
                          <button
                            className="admin-delete-button"
                            type="button"
                            aria-label={`Remove question ${questionIndex + 1} choice ${String.fromCharCode(65 + optionIndex)}`}
                            onClick={() => updateQuizQuestion(questionIndex, (current) => {
                              if (current.opts.length <= 2) return current
                              const opts = current.opts.filter((_value, index) => index !== optionIndex)
                              return { ...current, opts, correct: current.correct === optionIndex ? 0 : current.correct > optionIndex ? current.correct - 1 : current.correct }
                            })}
                            disabled={question.opts.length <= 2}
                          ><Trash2 size={14} /></button>
                        </div>
                      ))}
                    </div>
                    <label className="auth-label" htmlFor={`question-correct-${questionIndex}`}>Correct answer</label>
                    <select id={`question-correct-${questionIndex}`} className="auth-input" value={question.correct} onChange={(event) => updateQuizQuestion(questionIndex, (current) => ({ ...current, correct: Number(event.target.value) }))}>
                      {question.opts.map((option, optionIndex) => (
                        <option key={optionIndex} value={optionIndex}>{String.fromCharCode(65 + optionIndex)}. {option.trim() || `Choice ${String.fromCharCode(65 + optionIndex)}`}</option>
                      ))}
                    </select>
                    <label className="auth-label" htmlFor={`question-explanation-${questionIndex}`}>Answer explanation (shown after submission)</label>
                    <textarea id={`question-explanation-${questionIndex}`} className="admin-textarea short" value={question.explanation ?? ''} onChange={(event) => updateQuizQuestion(questionIndex, (current) => ({ ...current, explanation: event.target.value }))} />
                    <label className="auth-label" htmlFor={`question-diagram-${questionIndex}`}>Diagram HTML or image markup (optional)</label>
                    <textarea id={`question-diagram-${questionIndex}`} className="admin-textarea short" placeholder="Optional HTML for a diagram; unsafe markup is sanitized when displayed." value={question.diagram ?? ''} onChange={(event) => updateQuizQuestion(questionIndex, (current) => ({ ...current, diagram: event.target.value }))} />
                  </fieldset>
                ))}
              </section>
            )}
            <div className="admin-two-fields">
              <div><label className="auth-label" htmlFor="lesson-duration">Estimated lesson time (minutes)</label><input id="lesson-duration" className="auth-input" type="number" min="1" step="1" value={lessonDuration} onChange={(event) => setLessonDuration(event.target.value)} /></div>
              <div><label className="auth-label" htmlFor="lesson-order">Display order</label><input id="lesson-order" className="auth-input" type="number" min="0" step="1" required value={lessonOrder} onChange={(event) => setLessonOrder(event.target.value)} /></div>
            </div>
            <label className="admin-checkbox"><input id="lesson-published" name="lessonPublished" type="checkbox" checked={lessonPublished} onChange={(event) => setLessonPublished(event.target.checked)} /><span>Published and visible to students</span></label>
            <div className="admin-form-actions">
              {editingLessonId && <button className="secondary-button" type="button" onClick={resetLessonForm}>Cancel</button>}
              <button className="primary-button" type="submit" disabled={saving || subjects.length === 0}><Save size={16} />{saving ? 'Saving…' : 'Save lesson'}</button>
            </div>
          </form>

          <section className="admin-list">
            <div className="section-heading"><div><h2>Lessons</h2><p>Select one to edit it</p></div></div>
            <input id="lesson-filter" name="lessonFilter" className="auth-input admin-list-filter" type="search" aria-label="Filter lessons" placeholder="Search lessons or course parts…" value={lessonFilter} onChange={(event) => setLessonFilter(event.target.value)} />
            {lessons.length === 0 ? <div className="empty-state">No lessons yet. Add a subject first, then create a lesson.</div> : filteredLessons.length === 0 ? <div className="empty-state">No lessons match that search.</div> : filteredLessons.map((lesson) => (
              <article className="admin-item" key={lesson.id}>
                <div className="admin-item-icon"><BookOpen size={17} /></div>
                <div className="admin-item-info"><h3>{lesson.parentTitle ? `${lesson.parentTitle} / ${lesson.title}` : lesson.title}</h3><p>{lesson.subjectName} · {lesson.isPublished ? 'Published' : 'Draft'}</p></div>
                <div className="admin-item-actions">
                  <button className="admin-edit-button" onClick={() => { void editLesson(lesson) }} aria-label={`Edit ${lesson.title}`}><Edit3 size={16} /></button>
                  <button className="admin-delete-button" onClick={() => { void removeLesson(lesson) }} aria-label={`Delete ${lesson.title}`} disabled={saving}><Trash2 size={16} /></button>
                </div>
              </article>
            ))}
          </section>
        </div>
      )}
    </div>
  )
}
