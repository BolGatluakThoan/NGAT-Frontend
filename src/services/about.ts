import { requestJson } from './http'

export type AboutHighlight = {
  id: string
  title: string
  body: string
}

export type AboutCreator = {
  id: string
  name: string
  role: string
  bio: string
  imageUrl: string | null
  imageAlt: string
}

export type AboutLegalTerm = {
  id: string
  heading: string
  body: string
}

export type AboutContent = {
  heroAccent: string
  title: string
  subtitle: string
  mission: {
    eyebrow: string
    title: string
    intro: string
    highlights: AboutHighlight[]
  }
  creators: {
    eyebrow: string
    title: string
    intro: string
    people: AboutCreator[]
    visionLabel: string
    vision: string
  }
  legal: {
    eyebrow: string
    title: string
    copyrightYear: string
    copyrightOwner: string
    licenseLabel: string
    introduction: string
    terms: AboutLegalTerm[]
    acknowledgementLabel: string
    acknowledgement: string
    dedication: string
  }
}

export const defaultAboutContent: AboutContent = {
  heroAccent: 'About the Guide',
  title: 'NGAT Master Guide',
  subtitle: 'A complete preparation resource for the National Graduate Admission Test - crafted with care, precision, and a commitment to educational excellence.',
  mission: {
    eyebrow: 'Our Mission',
    title: 'What Makes This Guide Unique',
    intro: 'Every page of the NGAT Master Guide was built with one goal in mind: to give every candidate, regardless of background, the tools, confidence, and clarity needed to succeed on the National Graduate Admission Test.',
    highlights: [
      { id: 'comprehensive-coverage', title: 'Comprehensive Coverage', body: 'Nine complete parts covering everything from understanding the NGAT to full-length timed mock examinations.' },
      { id: 'expertly-curated-content', title: 'Expertly Curated Content', body: 'Every topic is broken into focused lessons with clear explanations, worked examples, and interactive practice questions.' },
      { id: 'practical-strategies', title: 'Practical Strategies', body: 'Proven test-taking techniques, time management frameworks, and shortcuts that maximize your score.' },
      { id: 'real-world-application', title: 'Real-World Application', body: 'Passages and problems designed to mirror the actual NGAT experience, question by question.' },
      { id: 'distraction-free-design', title: 'Distraction-Free Design', body: 'A clean, focused reading experience with dark mode support for comfortable study at any hour.' },
      { id: 'fully-responsive', title: 'Fully Responsive', body: 'Optimized for desktop, tablet, and mobile so you can study wherever you are.' },
    ],
  },
  creators: {
    eyebrow: 'About the Creators',
    title: 'The People Behind the Guide',
    intro: 'The NGAT Master Guide was designed, written, and developed by its creators to make high-quality test preparation accessible to every candidate.',
    people: [
      {
        id: 'bol-gatluak-thoan',
        name: 'Bol Gatluak Thoan',
        role: 'Co-creator',
        bio: 'Bol Gatluak Thoan is one of the co-creators of the NGAT Master Guide.',
        imageUrl: null,
        imageAlt: '',
      },
      {
        id: 'gatlat-wal-rik',
        name: 'Gatlat Wal Rik',
        role: 'Co-creator',
        bio: 'Gatlat Wal Rik is one of the co-creators of the NGAT Master Guide.\n\nHis work reflects a simple conviction: serious test preparation can be both rigorous and beautifully made, and every candidate deserves access to both.',
        imageUrl: null,
        imageAlt: '',
      },
    ],
    visionLabel: 'The Vision',
    vision: 'To build a preparation resource thorough enough for the most demanding candidate, and clear enough for the first-time test-taker, without compromise on either.',
  },
  legal: {
    eyebrow: 'Legal',
    title: 'Copyright & License',
    copyrightYear: '2026',
    copyrightOwner: 'Bol Gatluak Thoan and Gatlat Wal Rik',
    licenseLabel: 'Commercial License',
    introduction: 'The NGAT Master Guide is a commercial software product. It is licensed, not sold, for use under the terms described below. By installing, accessing, or using this application, you agree to be bound by these terms.',
    terms: [
      { id: 'grant-of-license', heading: 'Grant of License', body: 'The creators grant you a personal, non-exclusive, non-transferable, revocable license to install and use this application on a single device, solely for your own personal study and preparation. A valid license key is required for continued access after the trial period.' },
      { id: 'restrictions', heading: 'Restrictions', body: 'You may not copy, redistribute, sublicense, resell, rent, lease, or share this application or your license key. You may not modify, adapt, translate, reverse-engineer, decompile, or disassemble the application, in whole or in part. You may not remove or alter any copyright, trademark, or license notices.' },
      { id: 'ownership', heading: 'Ownership', body: 'This application, including all content, text, images, design elements, source code, and interactive features, is the intellectual property of Bol Gatluak Thoan and Gatlat Wal Rik. All rights not expressly granted in this license are reserved.' },
      { id: 'no-warranty', heading: 'No Warranty', body: 'This application is provided "as is," without warranty of any kind, express or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose, and non-infringement. The entire risk arising out of use remains with you.' },
      { id: 'limitation-of-liability', heading: 'Limitation of Liability', body: 'In no event shall the creators be liable for any direct, indirect, incidental, special, consequential, or punitive damages arising out of or relating to your use of, or inability to use, this application, even if advised of the possibility of such damages.' },
      { id: 'termination', heading: 'Termination', body: 'This license is effective until terminated. It terminates automatically if you breach any of its terms. Upon termination, you must cease all use of the application and delete all copies.' },
      { id: 'governing-terms', heading: 'Governing Terms', body: 'These terms constitute the entire agreement between you and the creators concerning this application and supersede any prior or contemporaneous understandings.' },
    ],
    acknowledgementLabel: 'Acknowledgements',
    acknowledgement: 'The creators extend their deepest gratitude to the educators, mentors, and students whose feedback and encouragement helped shape this guide.',
    dedication: 'Dedicated to every student pursuing their dreams through education.',
  },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, fallback: string) {
  return typeof value === 'string' ? value : fallback
}

function parseList<T>(
  value: unknown,
  fallback: T[],
  parseItem: (entry: unknown, index: number) => T | null,
): T[] {
  if (!Array.isArray(value)) return fallback
  return value.flatMap((entry, index) => {
    const parsed = parseItem(entry, index)
    return parsed ? [parsed] : []
  })
}

export function parseAboutContent(value: unknown): AboutContent {
  if (!isRecord(value)) return defaultAboutContent
  const mission = isRecord(value.mission) ? value.mission : {}
  const creators = isRecord(value.creators) ? value.creators : {}
  const legal = isRecord(value.legal) ? value.legal : {}

  return {
    heroAccent: text(value.heroAccent, defaultAboutContent.heroAccent),
    title: text(value.title, defaultAboutContent.title),
    subtitle: text(value.subtitle, defaultAboutContent.subtitle),
    mission: {
      eyebrow: text(mission.eyebrow, defaultAboutContent.mission.eyebrow),
      title: text(mission.title, defaultAboutContent.mission.title),
      intro: text(mission.intro, defaultAboutContent.mission.intro),
      highlights: parseList(mission.highlights, defaultAboutContent.mission.highlights, (entry, index) => {
        if (!isRecord(entry)) return null
        return {
          id: text(entry.id, `highlight-${index}`),
          title: text(entry.title, ''),
          body: text(entry.body, ''),
        }
      }),
    },
    creators: {
      eyebrow: text(creators.eyebrow, defaultAboutContent.creators.eyebrow),
      title: text(creators.title, defaultAboutContent.creators.title),
      intro: text(creators.intro, defaultAboutContent.creators.intro),
      people: parseList(creators.people, defaultAboutContent.creators.people, (entry, index) => {
        if (!isRecord(entry)) return null
        return {
          id: text(entry.id, `creator-${index}`),
          name: text(entry.name, ''),
          role: text(entry.role, ''),
          bio: text(entry.bio, ''),
          imageUrl: typeof entry.imageUrl === 'string' ? entry.imageUrl : null,
          imageAlt: text(entry.imageAlt, ''),
        }
      }),
      visionLabel: text(creators.visionLabel, defaultAboutContent.creators.visionLabel),
      vision: text(creators.vision, defaultAboutContent.creators.vision),
    },
    legal: {
      eyebrow: text(legal.eyebrow, defaultAboutContent.legal.eyebrow),
      title: text(legal.title, defaultAboutContent.legal.title),
      copyrightYear: text(legal.copyrightYear, defaultAboutContent.legal.copyrightYear),
      copyrightOwner: text(legal.copyrightOwner, defaultAboutContent.legal.copyrightOwner),
      licenseLabel: text(legal.licenseLabel, defaultAboutContent.legal.licenseLabel),
      introduction: text(legal.introduction, defaultAboutContent.legal.introduction),
      terms: parseList(legal.terms, defaultAboutContent.legal.terms, (entry, index) => {
        if (!isRecord(entry)) return null
        return {
          id: text(entry.id, `term-${index}`),
          heading: text(entry.heading, ''),
          body: text(entry.body, ''),
        }
      }),
      acknowledgementLabel: text(legal.acknowledgementLabel, defaultAboutContent.legal.acknowledgementLabel),
      acknowledgement: text(legal.acknowledgement, defaultAboutContent.legal.acknowledgement),
      dedication: text(legal.dedication, defaultAboutContent.legal.dedication),
    },
  }
}

export async function getAboutContent() {
  const response = await requestJson<Record<string, unknown>>('/config')
  return parseAboutContent(response?.about)
}

export async function saveAboutContent(about: AboutContent) {
  const response = await requestJson<Record<string, unknown>>('/config', {
    method: 'PUT',
    body: JSON.stringify({ about }),
  })
  return parseAboutContent(response?.about)
}
