import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Save, Trash2 } from 'lucide-react'
import { ImageField } from './ImageField'
import {
  getAboutContent,
  saveAboutContent,
  type AboutContent,
  type AboutCreator,
  type AboutHighlight,
  type AboutLegalTerm,
} from '../services/about'
import { uploadBrandingImage } from '../services/admin'
import { ApiRequestError } from '../services/http'

export function AboutSettingsPanel() {
  const [about, setAbout] = useState<AboutContent | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void getAboutContent().then((content) => {
      if (active) setAbout(content)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load About page settings.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  function updateHighlight(id: string, changes: Partial<AboutHighlight>) {
    setAbout((current) => current && ({
      ...current,
      mission: {
        ...current.mission,
        highlights: current.mission.highlights.map((item) => item.id === id ? { ...item, ...changes } : item),
      },
    }))
  }

  function updateCreator(id: string, changes: Partial<AboutCreator>) {
    setAbout((current) => current && ({
      ...current,
      creators: {
        ...current.creators,
        people: current.creators.people.map((person) => person.id === id ? { ...person, ...changes } : person),
      },
    }))
  }

  function updateTerm(id: string, changes: Partial<AboutLegalTerm>) {
    setAbout((current) => current && ({
      ...current,
      legal: {
        ...current.legal,
        terms: current.legal.terms.map((term) => term.id === id ? { ...term, ...changes } : term),
      },
    }))
  }

  function addHighlight() {
    setAbout((current) => current && ({
      ...current,
      mission: {
        ...current.mission,
        highlights: [...current.mission.highlights, { id: crypto.randomUUID(), title: '', body: '' }],
      },
    }))
  }

  function addCreator() {
    setAbout((current) => current && ({
      ...current,
      creators: {
        ...current.creators,
        people: [...current.creators.people, {
          id: crypto.randomUUID(),
          name: '',
          role: '',
          bio: '',
          imageUrl: null,
          imageAlt: '',
        }],
      },
    }))
  }

  function addTerm() {
    setAbout((current) => current && ({
      ...current,
      legal: {
        ...current.legal,
        terms: [...current.legal.terms, { id: crypto.randomUUID(), heading: '', body: '' }],
      },
    }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!about) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      setAbout(await saveAboutContent(about))
      setNotice('About page saved.')
    } catch (saveError) {
      setError(saveError instanceof ApiRequestError ? saveError.message : 'Could not save About page settings.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="empty-state">Loading About page settings…</div>
  if (!about) return <div className="admin-message error" role="alert">{error || 'About page settings are unavailable.'}</div>

  return (
    <form className="about-admin-form" onSubmit={(event) => { void submit(event) }}>
      <div className="about-admin-heading">
        <div><h2>About page</h2><p>Edit the public About page. Changes appear for visitors after saving.</p></div>
        <button className="primary-button" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving…' : 'Save About page'}</button>
      </div>
      {error && <div className="admin-message error" role="alert">{error}</div>}
      {notice && <div className="admin-message success" role="status">{notice}</div>}

      <fieldset className="about-admin-group">
        <legend>Guide introduction</legend>
        <label className="auth-label" htmlFor="about-hero-accent">Eyebrow</label>
        <input id="about-hero-accent" className="auth-input" required maxLength={100} value={about.heroAccent} onChange={(event) => setAbout({ ...about, heroAccent: event.target.value })} />
        <label className="auth-label" htmlFor="about-title">Title</label>
        <input id="about-title" className="auth-input" required maxLength={200} value={about.title} onChange={(event) => setAbout({ ...about, title: event.target.value })} />
        <label className="auth-label" htmlFor="about-subtitle">Introduction</label>
        <textarea id="about-subtitle" className="admin-textarea short" required maxLength={1000} value={about.subtitle} onChange={(event) => setAbout({ ...about, subtitle: event.target.value })} />
      </fieldset>

      <fieldset className="about-admin-group">
        <legend>Mission and guide highlights</legend>
        <label className="auth-label" htmlFor="about-mission-eyebrow">Section label</label>
        <input id="about-mission-eyebrow" className="auth-input" required maxLength={100} value={about.mission.eyebrow} onChange={(event) => setAbout({ ...about, mission: { ...about.mission, eyebrow: event.target.value } })} />
        <label className="auth-label" htmlFor="about-mission-title">Section title</label>
        <input id="about-mission-title" className="auth-input" required maxLength={200} value={about.mission.title} onChange={(event) => setAbout({ ...about, mission: { ...about.mission, title: event.target.value } })} />
        <label className="auth-label" htmlFor="about-mission-intro">Mission</label>
        <textarea id="about-mission-intro" className="admin-textarea short" required maxLength={3000} value={about.mission.intro} onChange={(event) => setAbout({ ...about, mission: { ...about.mission, intro: event.target.value } })} />
        <div className="about-admin-list-heading"><h3>Highlights</h3><button className="secondary-button" type="button" onClick={addHighlight} disabled={about.mission.highlights.length >= 12}><Plus size={15} />Add highlight</button></div>
        {about.mission.highlights.map((item, index) => (
          <div className="about-admin-item" key={item.id}>
            <div className="about-admin-item-heading"><strong>Highlight {index + 1}</strong><button className="admin-delete-button" type="button" aria-label={`Delete highlight ${index + 1}`} onClick={() => setAbout({ ...about, mission: { ...about.mission, highlights: about.mission.highlights.filter((highlight) => highlight.id !== item.id) } })}><Trash2 size={16} /></button></div>
            <label className="auth-label" htmlFor={`about-highlight-title-${item.id}`}>Title</label>
            <input id={`about-highlight-title-${item.id}`} className="auth-input" required maxLength={160} value={item.title} onChange={(event) => updateHighlight(item.id, { title: event.target.value })} />
            <label className="auth-label" htmlFor={`about-highlight-body-${item.id}`}>Description</label>
            <textarea id={`about-highlight-body-${item.id}`} className="admin-textarea short" required maxLength={2000} value={item.body} onChange={(event) => updateHighlight(item.id, { body: event.target.value })} />
          </div>
        ))}
      </fieldset>

      <fieldset className="about-admin-group">
        <legend>Creators and vision</legend>
        <label className="auth-label" htmlFor="about-creators-eyebrow">Section label</label>
        <input id="about-creators-eyebrow" className="auth-input" required maxLength={100} value={about.creators.eyebrow} onChange={(event) => setAbout({ ...about, creators: { ...about.creators, eyebrow: event.target.value } })} />
        <label className="auth-label" htmlFor="about-creators-title">Section title</label>
        <input id="about-creators-title" className="auth-input" required maxLength={200} value={about.creators.title} onChange={(event) => setAbout({ ...about, creators: { ...about.creators, title: event.target.value } })} />
        <label className="auth-label" htmlFor="about-creators-intro">Introduction</label>
        <textarea id="about-creators-intro" className="admin-textarea short" required maxLength={3000} value={about.creators.intro} onChange={(event) => setAbout({ ...about, creators: { ...about.creators, intro: event.target.value } })} />
        <div className="about-admin-list-heading"><h3>Creator profiles</h3><button className="secondary-button" type="button" onClick={addCreator} disabled={about.creators.people.length >= 12}><Plus size={15} />Add creator</button></div>
        {about.creators.people.map((person, index) => (
          <div className="about-admin-item" key={person.id}>
            <div className="about-admin-item-heading"><strong>Creator {index + 1}</strong><button className="admin-delete-button" type="button" aria-label={`Delete creator ${index + 1}`} onClick={() => setAbout({ ...about, creators: { ...about.creators, people: about.creators.people.filter((entry) => entry.id !== person.id) } })}><Trash2 size={16} /></button></div>
            <label className="auth-label" htmlFor={`about-creator-name-${person.id}`}>Name</label>
            <input id={`about-creator-name-${person.id}`} className="auth-input" required maxLength={120} value={person.name} onChange={(event) => updateCreator(person.id, { name: event.target.value })} />
            <label className="auth-label" htmlFor={`about-creator-role-${person.id}`}>Role</label>
            <input id={`about-creator-role-${person.id}`} className="auth-input" required maxLength={120} value={person.role} onChange={(event) => updateCreator(person.id, { role: event.target.value })} />
            <label className="auth-label" htmlFor={`about-creator-bio-${person.id}`}>Biography</label>
            <textarea id={`about-creator-bio-${person.id}`} className="admin-textarea short" maxLength={5000} value={person.bio} onChange={(event) => updateCreator(person.id, { bio: event.target.value })} />
            <ImageField
              id={`about-creator-image-${person.id}`}
              label="Creator image (optional)"
              imageUrl={person.imageUrl ?? ''}
              imageAlt={person.imageAlt}
              onImageUrlChange={(imageUrl) => updateCreator(person.id, { imageUrl: imageUrl || null })}
              onImageAltChange={(imageAlt) => updateCreator(person.id, { imageAlt })}
              uploadImage={uploadBrandingImage}
            />
          </div>
        ))}
        <label className="auth-label" htmlFor="about-vision-label">Vision label</label>
        <input id="about-vision-label" className="auth-input" maxLength={100} value={about.creators.visionLabel} onChange={(event) => setAbout({ ...about, creators: { ...about.creators, visionLabel: event.target.value } })} />
        <label className="auth-label" htmlFor="about-vision">Vision</label>
        <textarea id="about-vision" className="admin-textarea short" maxLength={2000} value={about.creators.vision} onChange={(event) => setAbout({ ...about, creators: { ...about.creators, vision: event.target.value } })} />
      </fieldset>

      <fieldset className="about-admin-group">
        <legend>Copyright and license</legend>
        <label className="auth-label" htmlFor="about-legal-eyebrow">Section label</label>
        <input id="about-legal-eyebrow" className="auth-input" required maxLength={100} value={about.legal.eyebrow} onChange={(event) => setAbout({ ...about, legal: { ...about.legal, eyebrow: event.target.value } })} />
        <label className="auth-label" htmlFor="about-legal-title">Section title</label>
        <input id="about-legal-title" className="auth-input" required maxLength={200} value={about.legal.title} onChange={(event) => setAbout({ ...about, legal: { ...about.legal, title: event.target.value } })} />
        <label className="auth-label" htmlFor="about-copyright-year">Copyright year</label>
        <input id="about-copyright-year" className="auth-input" required maxLength={10} value={about.legal.copyrightYear} onChange={(event) => setAbout({ ...about, legal: { ...about.legal, copyrightYear: event.target.value } })} />
        <label className="auth-label" htmlFor="about-copyright-owner">Copyright owner</label>
        <input id="about-copyright-owner" className="auth-input" required maxLength={300} value={about.legal.copyrightOwner} onChange={(event) => setAbout({ ...about, legal: { ...about.legal, copyrightOwner: event.target.value } })} />
        <label className="auth-label" htmlFor="about-license-label">License label</label>
        <input id="about-license-label" className="auth-input" required maxLength={160} value={about.legal.licenseLabel} onChange={(event) => setAbout({ ...about, legal: { ...about.legal, licenseLabel: event.target.value } })} />
        <label className="auth-label" htmlFor="about-legal-intro">License introduction</label>
        <textarea id="about-legal-intro" className="admin-textarea short" required maxLength={5000} value={about.legal.introduction} onChange={(event) => setAbout({ ...about, legal: { ...about.legal, introduction: event.target.value } })} />
        <div className="about-admin-list-heading"><h3>License terms</h3><button className="secondary-button" type="button" onClick={addTerm} disabled={about.legal.terms.length >= 20}><Plus size={15} />Add term</button></div>
        {about.legal.terms.map((term, index) => (
          <div className="about-admin-item" key={term.id}>
            <div className="about-admin-item-heading"><strong>Term {index + 1}</strong><button className="admin-delete-button" type="button" aria-label={`Delete term ${index + 1}`} onClick={() => setAbout({ ...about, legal: { ...about.legal, terms: about.legal.terms.filter((entry) => entry.id !== term.id) } })}><Trash2 size={16} /></button></div>
            <label className="auth-label" htmlFor={`about-term-heading-${term.id}`}>Heading</label>
            <input id={`about-term-heading-${term.id}`} className="auth-input" required maxLength={160} value={term.heading} onChange={(event) => updateTerm(term.id, { heading: event.target.value })} />
            <label className="auth-label" htmlFor={`about-term-body-${term.id}`}>Details</label>
            <textarea id={`about-term-body-${term.id}`} className="admin-textarea short" required maxLength={5000} value={term.body} onChange={(event) => updateTerm(term.id, { body: event.target.value })} />
          </div>
        ))}
        <label className="auth-label" htmlFor="about-acknowledgement-label">Acknowledgements label</label>
        <input id="about-acknowledgement-label" className="auth-input" maxLength={100} value={about.legal.acknowledgementLabel} onChange={(event) => setAbout({ ...about, legal: { ...about.legal, acknowledgementLabel: event.target.value } })} />
        <label className="auth-label" htmlFor="about-acknowledgement">Acknowledgements</label>
        <textarea id="about-acknowledgement" className="admin-textarea short" maxLength={3000} value={about.legal.acknowledgement} onChange={(event) => setAbout({ ...about, legal: { ...about.legal, acknowledgement: event.target.value } })} />
        <label className="auth-label" htmlFor="about-dedication">Dedication</label>
        <textarea id="about-dedication" className="admin-textarea short" maxLength={1000} value={about.legal.dedication} onChange={(event) => setAbout({ ...about, legal: { ...about.legal, dedication: event.target.value } })} />
      </fieldset>
      <div className="about-admin-actions"><button className="primary-button" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving…' : 'Save About page'}</button></div>
    </form>
  )
}
