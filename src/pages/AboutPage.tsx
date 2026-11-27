import { useEffect, useState } from 'react'
import { ArrowLeft, Award, BookOpen, Heart, Lightbulb, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getAboutContent, type AboutContent } from '../services/about'
import { ApiRequestError } from '../services/http'
import { isSafeImageUrl } from '../services/images'

export function AboutPage() {
  const [about, setAbout] = useState<AboutContent | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void getAboutContent().then((content) => {
      if (active) setAbout(content)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load the About page.')
    })
    return () => { active = false }
  }, [])

  if (error) return <div className="about-state" role="alert">{error}</div>
  if (!about) return <div className="about-state">Loading About page…</div>

  return (
    <article className="about-page">
      <header className="about-hero">
        <div className="about-hero-accent"><BookOpen size={15} />{about.heroAccent}</div>
        <h1>{about.title}</h1>
        <p>{about.subtitle}</p>
      </header>

      <section className="about-card about-mission">
        <p className="about-eyebrow">{about.mission.eyebrow}</p>
        <h2>{about.mission.title}</h2>
        <p className="about-lead">{about.mission.intro}</p>
        <div className="about-highlight-grid">
          {about.mission.highlights.map((highlight) => (
            <article className="about-highlight" key={highlight.id}>
              <span className="about-highlight-icon"><Lightbulb size={17} /></span>
              <div><h3>{highlight.title}</h3><p>{highlight.body}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="about-card">
        <p className="about-eyebrow">{about.creators.eyebrow}</p>
        <h2>{about.creators.title}</h2>
        <p className="about-lead">{about.creators.intro}</p>
        <div className="about-creator-grid">
          {about.creators.people.map((person) => (
            <article className="about-creator" key={person.id}>
              {person.imageUrl && isSafeImageUrl(person.imageUrl)
                ? <img className="about-creator-image" src={person.imageUrl} alt={person.imageAlt || person.name} />
                : <div className="about-creator-placeholder" aria-hidden="true">{person.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div>}
              <div>
                <h3>{person.name}</h3>
                <span className="about-creator-role">{person.role}</span>
                {person.bio.split(/\n{2,}/).filter(Boolean).map((paragraph, index) => (
                  <p className="about-creator-bio" key={`${person.id}-bio-${index}`}>{paragraph}</p>
                ))}
              </div>
            </article>
          ))}
        </div>
        {(about.creators.visionLabel || about.creators.vision) && (
          <div className="about-vision">
            <Award size={18} />
            <p>{about.creators.visionLabel && <strong>{about.creators.visionLabel}: </strong>}{about.creators.vision}</p>
          </div>
        )}
      </section>

      <section className="about-card about-legal">
        <p className="about-eyebrow">{about.legal.eyebrow}</p>
        <h2>{about.legal.title}</h2>
        <div className="about-legal-badges">
          <span><ShieldCheck size={15} /> &copy; {about.legal.copyrightYear} {about.legal.copyrightOwner}</span>
          <span><ShieldCheck size={15} /> {about.legal.licenseLabel}</span>
        </div>
        <p>{about.legal.introduction}</p>
        {about.legal.terms.map((term) => (
          <section className="about-legal-term" key={term.id}>
            <h3>{term.heading}</h3>
            <p>{term.body}</p>
          </section>
        ))}
        {(about.legal.acknowledgementLabel || about.legal.acknowledgement) && (
          <p className="about-acknowledgement">
            {about.legal.acknowledgementLabel && <strong>{about.legal.acknowledgementLabel}: </strong>}
            {about.legal.acknowledgement}
          </p>
        )}
        {about.legal.dedication && <p className="about-dedication"><Heart size={15} />{about.legal.dedication}</p>}
      </section>

      <div className="about-back">
        <Link to="/"><ArrowLeft size={16} /> Back to {about.title || 'Home'}</Link>
      </div>
    </article>
  )
}
