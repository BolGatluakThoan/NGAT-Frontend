import { useCallback, useEffect, useState } from 'react'
import { BookOpen, GraduationCap, LoaderCircle, RefreshCw } from 'lucide-react'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { AppFooter } from './AppFooter'
import { Learning } from '../pages/Learning'
import { SubjectDetail } from '../pages/SubjectDetail'
import { LessonDetail } from '../pages/LessonDetail'
import { AboutPage } from '../pages/AboutPage'
import { ContactPage } from '../pages/ContactPage'
import { syncPublishedContent } from '../services/content'

export function GuestLearningApp({ online }: { online: boolean }) {
  const [syncing, setSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState('')

  const syncCourses = useCallback(async () => {
    if (!online) return
    setSyncing(true)
    setSyncMessage('')
    try {
      const result = await syncPublishedContent()
      setSyncMessage(result.failedImages > 0
        ? 'Courses are saved, but some images could not be cached.'
        : 'Courses and images are ready for offline use.')
    } catch (error) {
      console.error('Could not download public courses for offline use:', error)
      setSyncMessage('Course sync failed. Check your connection and try again.')
    } finally {
      setSyncing(false)
    }
  }, [online])

  useEffect(() => {
    if (!online) return
    let active = true
    void syncPublishedContent().then((result) => {
      if (active) {
        setSyncMessage(result.failedImages > 0
          ? 'Courses are saved, but some images could not be cached.'
          : 'Courses and images are ready for offline use.')
      }
    }).catch((error: unknown) => {
      if (active) {
        console.error('Could not download public courses for offline use:', error)
        setSyncMessage('Course sync failed. Check your connection and try again.')
      }
    })
    return () => { active = false }
  }, [online])

  return (
    <div className="guest-app">
      <header className="guest-app-header">
        <Link className="guest-app-brand" to="/" aria-label="NGAT Master Guide home">
          <span className="brand-mark"><GraduationCap size={23} /></span>
          <span><strong>NGAT</strong><small>Master Guide</small></span>
        </Link>
        <div className="guest-app-actions">
          <button className="secondary-button guest-sync-button" type="button" title={online ? 'Download the latest courses for offline use' : 'Connect to the internet to sync courses'} onClick={() => { void syncCourses() }} disabled={!online || syncing}>
            {syncing ? <LoaderCircle className="sync-now-spinner" size={16} /> : <RefreshCw size={16} />}{syncing ? 'Syncing…' : 'Sync now'}
          </button>
          <Link className="secondary-button guest-sign-in" to="/login">Sign in</Link>
        </div>
      </header>
      {syncMessage && <p className="guest-sync-status" role="status">{syncMessage}</p>}
      <main className="guest-app-main">
        <Routes>
          <Route path="/" element={
            <section className="guest-landing">
              <p className="eyebrow">LEARN AT YOUR PACE</p>
              <h1>Explore courses</h1>
              <p>Browse published lessons and start learning without creating an account.</p>
              <Link className="primary-button" to="/learning"><BookOpen size={17} />Browse courses</Link>
            </section>
          } />
          <Route path="/learning" element={<Learning />} />
          <Route path="/learning/subjects/:subjectId" element={<SubjectDetail />} />
          <Route path="/learning/lessons/:lessonId" element={<LessonDetail readOnly />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <AppFooter />
    </div>
  )
}
