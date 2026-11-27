export type QuizQuestion = {
  q: string
  opts: string[]
  correct: number
  explanation?: string
  group?: string
  type?: string
  passage?: string
  diagram?: string
  imageUrl?: string
  imageAlt?: string
}

export type QuizKind = 'practice' | 'mock'

export function parseQuizQuestions(value: unknown): QuizQuestion[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is QuizQuestion => {
    if (typeof item !== 'object' || item === null) return false
    const candidate = item as Record<string, unknown>
    return typeof candidate.q === 'string'
      && Array.isArray(candidate.opts)
      && candidate.opts.length > 1
      && candidate.opts.every((option) => typeof option === 'string')
      && typeof candidate.correct === 'number'
      && Number.isInteger(candidate.correct)
      && candidate.correct >= 0
      && candidate.correct < candidate.opts.length
      && (candidate.explanation === undefined || typeof candidate.explanation === 'string')
      && (candidate.group === undefined || typeof candidate.group === 'string')
      && (candidate.type === undefined || typeof candidate.type === 'string')
      && (candidate.passage === undefined || typeof candidate.passage === 'string')
      && (candidate.diagram === undefined || typeof candidate.diagram === 'string')
      && (candidate.imageUrl === undefined || typeof candidate.imageUrl === 'string')
      && (candidate.imageAlt === undefined || typeof candidate.imageAlt === 'string')
  })
}
