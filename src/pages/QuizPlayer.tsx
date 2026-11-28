import { useEffect, useRef, useState } from 'react'
import DOMPurify from 'dompurify'
import { ArrowLeft, ArrowRight, Check, Clock3, Flag, RotateCcw } from 'lucide-react'
import type { QuizKind, QuizQuestion } from '../services/quiz'
import { isSafeImageUrl } from '../services/images'
import { ContentImage } from '../components/ContentImage'
import { saveStudentQuizAttempt } from '../services/studentData'
import { deleteOfflineQuizDraft, getOfflineStudentData, saveOfflineQuizDraft } from '../services/offline'

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainingSeconds = seconds % 60
  return [hours, minutes, remainingSeconds].map((part) => String(part).padStart(2, '0')).join(':')
}

function safeMarkup(value: string) {
  return { __html: DOMPurify.sanitize(value) }
}

export function QuizPlayer({
  lessonId,
  userId,
  questions,
  durationMinutes,
  kind,
  instructions,
  difficulty,
  role,
}: {
  lessonId: string
  userId: string
  role: 'student' | 'admin' | 'payment_reviewer'
  questions: QuizQuestion[]
  durationMinutes: number
  kind: QuizKind
  instructions: string
  difficulty: string
}) {
  const [started, setStarted] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [flagged, setFlagged] = useState<number[]>([])
  const [showReview, setShowReview] = useState(false)
  const [secondsRemaining, setSecondsRemaining] = useState(durationMinutes * 60)
  const [saveError, setSaveError] = useState('')
  const [draftLoaded, setDraftLoaded] = useState(false)
  const deadline = useRef<number | null>(null)
  const startedAt = useRef<number | null>(null)
  const answersRef = useRef(answers)
  answersRef.current = answers
  const currentQuestion = questions[currentIndex]
  const answeredCount = Object.keys(answers).length
  const score = questions.reduce((total, question, index) => total + Number(answers[index] === question.correct), 0)
  const isMock = kind === 'mock'
  const assessmentName = isMock ? 'exam' : 'practice quiz'
  const assessmentNameTitle = isMock ? 'Mock exam' : 'Practice quiz'

  useEffect(() => {
    let active = true
    void getOfflineStudentData(userId).then((data) => {
      if (!active) return
      const draft = data.drafts.find((item) => item.lessonId === lessonId && item.kind === kind && item.totalQuestions === questions.length)
      if (draft) {
        setAnswers(draft.answers)
        setCurrentIndex(Math.min(draft.currentIndex, questions.length - 1))
        setFlagged(draft.flagged)
        startedAt.current = draft.startedAt
        deadline.current = draft.deadlineAt
        setSecondsRemaining(Math.max(0, Math.ceil((draft.deadlineAt - Date.now()) / 1000)))
        setStarted(true)
      }
      setDraftLoaded(true)
    }).catch(() => {
      if (active) {
        setSaveError('Could not load your saved quiz. Your previous answers may be unavailable.')
        setDraftLoaded(true)
      }
    })
    return () => { active = false }
  }, [userId, lessonId, kind, questions.length])

  useEffect(() => {
    if (!draftLoaded) return
    if (!started || submitted || deadline.current === null || startedAt.current === null) {
      void deleteOfflineQuizDraft(userId, lessonId).catch(() => setSaveError('Could not clear the saved quiz draft.'))
      return
    }
    void saveOfflineQuizDraft(userId, {
      lessonId,
      kind,
      answers,
      currentIndex,
      flagged,
      startedAt: startedAt.current,
      deadlineAt: deadline.current,
      totalQuestions: questions.length,
    }).catch(() => setSaveError('Your quiz answers could not be saved on this device.'))
  }, [draftLoaded, started, submitted, answers, currentIndex, flagged, userId, lessonId, kind, questions.length])

  function finishAssessment() {
    setShowReview(true)
    setSubmitted(true)
    const submittedAt = new Date().toISOString()
    void saveStudentQuizAttempt(userId, {
      id: crypto.randomUUID(),
      lessonId,
      kind,
      answers: answersRef.current,
      score: questions.reduce((total, question, index) => total + Number(answersRef.current[index] === question.correct), 0),
      totalQuestions: questions.length,
      answeredQuestions: Object.keys(answersRef.current).length,
      elapsedSeconds: startedAt.current === null ? 0 : Math.max(0, Math.floor((Date.now() - startedAt.current) / 1000)),
      submittedAt,
    }, role).catch(() => setSaveError('Your result could not be saved on this device. Keep this page open and try again.'))
  }

  useEffect(() => {
    if (!started || submitted || deadline.current === null) return
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline.current! - Date.now()) / 1000))
      setSecondsRemaining(remaining)
      if (remaining === 0) {
        finishAssessment()
      }
    }, 1000)
    return () => window.clearInterval(interval)
  }, [started, submitted])

  function startExam() {
    const durationSeconds = Math.max(1, durationMinutes) * 60
    deadline.current = Date.now() + durationSeconds * 1000
    startedAt.current = Date.now()
    setSecondsRemaining(durationSeconds)
    setStarted(true)
  }

  function resetExam() {
    deadline.current = null
    setStarted(false)
    setSubmitted(false)
    setCurrentIndex(0)
    setAnswers({})
    setFlagged([])
    setShowReview(false)
    setSaveError('')
    setSecondsRemaining(durationMinutes * 60)
  }

  if (questions.length === 0) {
    return <section className="reader-card empty-state">This exam does not contain any valid questions.</section>
  }

  if (!started) {
    return (
      <section className="reader-card quiz-intro">
        <p className="eyebrow">{assessmentNameTitle.toUpperCase()}</p>
        <h2>Ready to begin?</h2>
        <p>{instructions || `This ${assessmentName} contains ${questions.length} questions and is timed for ${durationMinutes} minutes.`}</p>
        <p className="quiz-intro-meta">{questions.length} questions · {durationMinutes} minutes{difficulty ? ` · ${difficulty}` : ''}</p>
        <button className="primary-button" onClick={startExam}>Begin {isMock ? 'exam' : 'practice'} <ArrowRight size={16} /></button>
      </section>
    )
  }

  if (submitted) {
    return (
      <section className="reader-card quiz-results">
        <p className="eyebrow">{isMock ? 'EXAM COMPLETE' : 'PRACTICE COMPLETE'}</p>
        <h2>{score} / {questions.length} correct</h2>
        <p>{Math.round((score / questions.length) * 100)}% score · {answeredCount} answered · {questions.length - answeredCount} unanswered</p>
        {saveError && <p className="admin-message error" role="alert">{saveError}</p>}
        <div className="quiz-result-actions">
          <button className="primary-button" onClick={() => setShowReview((visible) => !visible)}>{showReview ? 'Hide review' : 'Review answers'}</button>
          <button className="secondary-button" onClick={resetExam}><RotateCcw size={15} /> Retake {isMock ? 'exam' : 'practice'}</button>
        </div>
        {showReview && (
          <div className="quiz-review-list">
            {questions.map((question, index) => {
              const isCorrect = answers[index] === question.correct
              const isAnswered = answers[index] !== undefined
              const status = isCorrect ? 'correct' : isAnswered ? 'incorrect' : 'unanswered'
              const selectedOption = answers[index]
              return (
                <details className={`quiz-review-item ${status}`} key={index} open={!isMock}>
                  <summary>Question {index + 1}: {isCorrect ? 'Correct' : isAnswered ? 'Incorrect' : 'Unanswered'}</summary>
                  <div className="quiz-review-content">
                    <div dangerouslySetInnerHTML={safeMarkup(question.q)} />
                    {question.imageUrl && isSafeImageUrl(question.imageUrl) && <ContentImage className="quiz-question-image" src={question.imageUrl} alt={question.imageAlt || ''} width={640} height={360} loading="lazy" />}
                    {question.diagram && <div className="quiz-diagram" dangerouslySetInnerHTML={safeMarkup(question.diagram)} />}
                    <p className={`quiz-answer-row ${status}`}>
                      <strong>Your answer:</strong>{' '}
                      {selectedOption === undefined
                        ? 'Not answered'
                        : <><span>{String.fromCharCode(65 + selectedOption)}. </span><span dangerouslySetInnerHTML={safeMarkup(question.opts[selectedOption] ?? '')} /></>}
                    </p>
                    <p className="quiz-answer-row correct">
                      <strong>Correct answer:</strong>{' '}
                      <span>{String.fromCharCode(65 + question.correct)}. </span>
                      <span dangerouslySetInnerHTML={safeMarkup(question.opts[question.correct] ?? '')} />
                    </p>
                    {question.explanation && <p>{question.explanation}</p>}
                  </div>
                </details>
              )
            })}
          </div>
        )}
      </section>
    )
  }

  if (!currentQuestion) return null
  const isFlagged = flagged.includes(currentIndex)

  return (
    <div className="quiz-player">
      <section className="reader-card quiz-question-card">
        <div className="quiz-toolbar">
          <span>Question {currentIndex + 1} of {questions.length}</span>
          <span className={secondsRemaining < 600 ? 'quiz-timer urgent' : 'quiz-timer'}><Clock3 size={15} /> {formatTime(secondsRemaining)}</span>
        </div>
        <div className="quiz-progress-track"><div style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }} /></div>
        {currentQuestion.group && <p className="quiz-group">{currentQuestion.group}</p>}
        {currentQuestion.passage && <div className="quiz-passage" dangerouslySetInnerHTML={safeMarkup(currentQuestion.passage)} />}
        <div className="quiz-question-text" dangerouslySetInnerHTML={safeMarkup(currentQuestion.q)} />
        {currentQuestion.imageUrl && isSafeImageUrl(currentQuestion.imageUrl) && <ContentImage className="quiz-question-image" src={currentQuestion.imageUrl} alt={currentQuestion.imageAlt || ''} />}
        {currentQuestion.diagram && <div className="quiz-diagram" dangerouslySetInnerHTML={safeMarkup(currentQuestion.diagram)} />}
        <fieldset className="quiz-options">
          <legend>Choose one answer</legend>
          {currentQuestion.opts.map((option, optionIndex) => (
            <label className={answers[currentIndex] === optionIndex ? 'selected' : ''} key={optionIndex}>
              <input
                type="radio"
                name={`question-${currentIndex}`}
                value={optionIndex}
                checked={answers[currentIndex] === optionIndex}
                onChange={() => setAnswers((current) => ({ ...current, [currentIndex]: optionIndex }))}
              />
              <span className="quiz-option-letter">{String.fromCharCode(65 + optionIndex)}</span>
              <span dangerouslySetInnerHTML={safeMarkup(option)} />
            </label>
          ))}
        </fieldset>
        <div className="quiz-navigation">
          <button className="secondary-button" onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))} disabled={currentIndex === 0}><ArrowLeft size={15} /> Previous</button>
          <button className={`quiz-flag ${isFlagged ? 'selected' : ''}`} onClick={() => setFlagged((current) => isFlagged ? current.filter((index) => index !== currentIndex) : [...current, currentIndex])}>
            <Flag size={14} /> {isFlagged ? 'Flagged' : 'Flag'}
          </button>
          {currentIndex < questions.length - 1
            ? <button className="primary-button" onClick={() => setCurrentIndex((index) => Math.min(questions.length - 1, index + 1))}>Next <ArrowRight size={15} /></button>
            : <button className="primary-button" onClick={finishAssessment}><Check size={15} /> Submit {isMock ? 'exam' : 'practice'}</button>}
        </div>
      </section>
      <aside className="reader-card quiz-navigator">
        <div className="quiz-navigator-header"><strong>Questions</strong><span>{answeredCount}/{questions.length}</span></div>
        <div className="quiz-question-grid">
          {questions.map((_question, index) => (
            <button
              className={`${index === currentIndex ? 'current' : ''} ${answers[index] !== undefined ? 'answered' : ''} ${flagged.includes(index) ? 'flagged' : ''}`}
              key={index}
              onClick={() => setCurrentIndex(index)}
              aria-label={`Go to question ${index + 1}${answers[index] !== undefined ? ', answered' : ''}${flagged.includes(index) ? ', flagged' : ''}`}
            >
              {index + 1}
            </button>
          ))}
        </div>
        <button className="quiz-submit-button" onClick={finishAssessment}>Finish {isMock ? 'exam' : 'practice'}</button>
      </aside>
    </div>
  )
}
