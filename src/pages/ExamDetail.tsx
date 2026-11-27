import { useState } from 'react'
import { ArrowLeft, Clock3, FileText } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { mockExams } from '../data/mock'

export function ExamDetail() {
  const { examId } = useParams()
  const exam = mockExams.find((item) => item.id === examId)
  const [started, setStarted] = useState(false)

  if (!exam) return <Navigate to="/exams" replace />

  return (
    <article className="detail-page">
      <Link to="/exams" className="back-link"><ArrowLeft size={16} /> Back to Examinations</Link>
      <p className="eyebrow">MOCK EXAMINATION</p>
      <h1>{exam.title}</h1>
      <p className="detail-summary">Review the exam details before you begin. Your official attempt rules and questions come from the NGAT service.</p>
      <div className="detail-meta"><span><FileText size={15} /> {exam.questions} questions</span><span><Clock3 size={15} /> {exam.duration} minutes</span><span>Scheduled · {exam.date}</span></div>
      <section className="reader-card">
        <h2>{started ? 'Exam preview' : 'Before you start'}</h2>
        {started ? (
          <div className="demo-note">The exam session will be available when connected to the NGAT examination service. This preview does not submit or record an attempt.</div>
        ) : (
          <>
            <ul className="instruction-list">
              <li>Make sure you have enough uninterrupted time.</li>
              <li>Your attempt is not started until you confirm through the examination service.</li>
              <li>Time limits, questions, and scoring are controlled by the server.</li>
            </ul>
            <div className="demo-note">This is demonstration data. No exam attempt will be created offline.</div>
            <button className="primary-button detail-action" onClick={() => setStarted(true)}>Preview exam</button>
          </>
        )}
      </section>
    </article>
  )
}
