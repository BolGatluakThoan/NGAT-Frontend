import { useState } from 'react'
import { ArrowLeft, Target } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { mockPracticeSets } from '../data/mock'

export function PracticeDetail() {
  const { practiceId } = useParams()
  const practice = mockPracticeSets.find((item) => item.id === practiceId)
  const [started, setStarted] = useState(false)

  if (!practice) return <Navigate to="/practice" replace />

  return (
    <article className="detail-page">
      <Link to="/practice" className="back-link"><ArrowLeft size={16} /> Back to Practice</Link>
      <p className="eyebrow">PRACTICE SET</p>
      <h1>{practice.title}</h1>
      <p className="detail-summary">Build your confidence at your own pace.</p>
      <div className="detail-meta"><span><Target size={15} /> {practice.detail}</span><span>{practice.progress}% complete</span></div>
      <section className="reader-card">
        <h2>{started ? 'Practice session' : 'Ready when you are'}</h2>
        <p>{started ? 'Practice questions will load from the NGAT content service when connected.' : 'You can pause at any time. Your answers and progress are handled according to the configured access policy.'}</p>
        <div className="demo-note">This preview uses demonstration data; answers are not saved or submitted.</div>
        {!started && <button className="primary-button detail-action" onClick={() => setStarted(true)}>Start preview</button>}
      </section>
    </article>
  )
}
