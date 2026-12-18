import { ApiRequestError, isApiTemporarilyUnavailable, requestJson } from './http'
import type { QuizKind } from './quiz'
import { cacheOfflineImages, getOfflineContent, getOfflineProfile, saveOfflineContent } from './offline'
import { Capacitor } from '@capacitor/core'

export type ContentSubject = {
  id: string
  name: string
  description: string
  imageUrl: string | null
  imageAlt: string | null
  displayOrder: number
  lessonCount: number
  topicCount: number
}

export type ContentLessonCard = {
  id: string
  title: string
  summary: string
  imageUrl: string | null
  imageAlt: string | null
  durationMinutes: number | null
  displayOrder: number
  childCount: number
  questionCount: number
}

export type ContentQuizCard = {
  id: string
  title: string
  summary: string
  imageUrl: string | null
  imageAlt: string | null
  subjectName: string
  durationMinutes: number | null
  displayOrder: number
  questionCount: number
}

export type ContentChildLesson = Omit<ContentLessonCard, 'childCount' | 'questionCount'>

export type ContentLesson = {
  id: string
  subjectId: string
  subjectName: string
  title: string
  summary: string
  content: Record<string, unknown>
  durationMinutes: number | null
  displayOrder: number
  parentId: string | null
  parentTitle: string | null
  children: ContentChildLesson[]
}

export type ContentOfflineBundle = {
  syncedAt: string
  subjects: ContentSubject[]
  lessons: ContentLesson[]
}

export type ContentSearchResult = {
  id: string
  title: string
  summary: string
  imageUrl: string | null
  imageAlt: string | null
  kind: 'subject' | 'lesson'
  quizKind: QuizKind | null
  subjectId: string
  subjectName: string
  parentId: string | null
}

let activeContentSync: Promise<{
  syncedAt: string
  failedImages: number
  imageAuthorizationFailed: boolean
}> | undefined
let activeContentSyncController: AbortController | undefined

function lessonCard(lesson: ContentLesson): ContentLessonCard {
  return {
    id: lesson.id,
    title: lesson.title,
    summary: lesson.summary,
    imageUrl: typeof lesson.content.imageUrl === 'string'
      ? lesson.content.imageUrl
      : typeof lesson.content.thumbnail === 'string' ? lesson.content.thumbnail : null,
    imageAlt: typeof lesson.content.imageAlt === 'string' ? lesson.content.imageAlt : null,
    durationMinutes: lesson.durationMinutes,
    displayOrder: lesson.displayOrder,
    childCount: lesson.children.length,
    questionCount: Array.isArray(lesson.content.quiz) ? lesson.content.quiz.length : 0,
  }
}

async function offlineBundle() {
  const bundle = await getOfflineContent()
  if (!bundle) throw new Error('This content has not been downloaded yet. Connect to the internet to update your offline library.')
  return bundle
}

export async function initializePackagedOfflineContent() {
  if (!Capacitor.isNativePlatform() || await getOfflineContent()) return

  const response = await fetch('/offline-content.json', { cache: 'no-store' })
  if (response.status === 404) return
  if (!response.ok) {
    throw new ApiRequestError(`Could not load bundled offline course content (${response.status}).`, response.status)
  }

  const bundle = await response.json() as ContentOfflineBundle
  if (!Array.isArray(bundle.subjects) || !Array.isArray(bundle.lessons)) {
    throw new Error('The bundled offline course content has an invalid format.')
  }
  await saveOfflineContent(bundle)
}

export function cancelPublishedContentSync() {
  activeContentSyncController?.abort()
}

export async function syncPublishedContent(signal?: AbortSignal) {
  if (activeContentSync && !activeContentSyncController?.signal.aborted) return activeContentSync

  const controller = new AbortController()
  const abort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  else signal?.addEventListener('abort', abort, { once: true })
  const sync = (async () => {
    const bundle = await requestJson<ContentOfflineBundle>('/content/offline-bundle', { signal: controller.signal })
    if (!bundle) throw new Error('The API returned no offline content.')
    await saveOfflineContent(bundle)
    const offlineProfile = await getOfflineProfile()
    const additionalImageReferences = offlineProfile?.avatarUrl ? [offlineProfile.avatarUrl] : []
    const { failedCount, authorizationFailed } = await cacheOfflineImages(bundle, controller.signal, additionalImageReferences)
    return {
      syncedAt: bundle.syncedAt,
      failedImages: failedCount,
      imageAuthorizationFailed: authorizationFailed,
    }
  })()
  let activeSync: typeof sync
  activeSync = sync.finally(() => {
    signal?.removeEventListener('abort', abort)
    if (activeContentSync === activeSync) {
      activeContentSync = undefined
      activeContentSyncController = undefined
    }
  })
  activeContentSync = activeSync
  activeContentSyncController = controller
  return activeSync
}

export async function getContentSubjects() {
  if (!navigator.onLine) return (await offlineBundle()).subjects
  try {
    const response = await requestJson<{ subjects: ContentSubject[] }>('/content/subjects')
    if (!response) throw new Error('The API returned no course parts.')
    return response.subjects
  } catch (error) {
    if (isApiTemporarilyUnavailable(error)) return (await offlineBundle()).subjects
    throw error
  }
}

export async function getContentSubject(id: string) {
  if (!navigator.onLine) return getOfflineSubject(id)
  try {
    const response = await requestJson<{
      subject: ContentSubject
      lessons: ContentLessonCard[]
    }>(`/content/subjects/${id}`)
    if (!response) throw new Error('The API returned no course part.')
    return response
  } catch (error) {
    if (isApiTemporarilyUnavailable(error)) return getOfflineSubject(id)
    throw error
  }
}

export async function getContentQuizzes(kind: QuizKind) {
  if (!navigator.onLine) return getOfflineQuizzes(kind)
  try {
    const response = await requestJson<{ quizzes: ContentQuizCard[] }>(`/content/quizzes?kind=${kind}`)
    if (!response) throw new Error('The API returned no quizzes.')
    return response.quizzes
  } catch (error) {
    if (isApiTemporarilyUnavailable(error)) return getOfflineQuizzes(kind)
    throw error
  }
}

export async function getContentLesson(id: string) {
  if (!navigator.onLine) return getOfflineLesson(id)
  try {
    const response = await requestJson<{ lesson: ContentLesson }>(`/content/lessons/${id}`)
    if (!response) throw new Error('The API returned no lesson.')
    return response.lesson
  } catch (error) {
    if (isApiTemporarilyUnavailable(error)) return getOfflineLesson(id)
    throw error
  }
}

export async function searchContent(query: string) {
  if (!navigator.onLine) return searchOfflineContent(query)
  try {
    const response = await requestJson<{ results: ContentSearchResult[] }>(`/content/search?q=${encodeURIComponent(query)}`)
    if (!response) throw new Error('The API returned no search results.')
    return response.results
  } catch (error) {
    if (isApiTemporarilyUnavailable(error)) return searchOfflineContent(query)
    throw error
  }
}

async function getOfflineSubject(id: string) {
  const bundle = await offlineBundle()
  const subject = bundle.subjects.find((item) => item.id === id)
  if (!subject) throw new Error('This course part is not available in your offline library.')
  return {
    subject,
    lessons: bundle.lessons
      .filter((lesson) => lesson.subjectId === id && lesson.parentId === null)
      .map(lessonCard),
  }
}

async function getOfflineQuizzes(kind: QuizKind) {
  const bundle = await offlineBundle()
  return bundle.lessons
    .filter((lesson) => {
      const quiz = lesson.content.quiz
      if (!Array.isArray(quiz)) return false
      return lesson.content.quizKind === kind
        || (kind === 'mock' && lesson.subjectName.toLowerCase().includes('mock examination'))
    })
    .sort((left, right) => {
      const subjectOrder = (bundle.subjects.find((item) => item.id === left.subjectId)?.displayOrder ?? 0)
        - (bundle.subjects.find((item) => item.id === right.subjectId)?.displayOrder ?? 0)
      return subjectOrder || left.displayOrder - right.displayOrder || left.title.localeCompare(right.title)
    })
    .map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      imageUrl: typeof lesson.content.imageUrl === 'string'
        ? lesson.content.imageUrl
        : typeof lesson.content.thumbnail === 'string' ? lesson.content.thumbnail : null,
      imageAlt: typeof lesson.content.imageAlt === 'string' ? lesson.content.imageAlt : null,
      subjectName: lesson.subjectName,
      durationMinutes: typeof lesson.content.quizDurationMinutes === 'number'
        ? lesson.content.quizDurationMinutes
        : lesson.durationMinutes,
      displayOrder: lesson.displayOrder,
      questionCount: Array.isArray(lesson.content.quiz) ? lesson.content.quiz.length : 0,
    }))
}

async function getOfflineLesson(id: string) {
  const bundle = await offlineBundle()
  const lesson = bundle.lessons.find((item) => item.id === id)
  if (!lesson) throw new Error('This lesson is not available in your offline library.')
  return lesson
}

async function searchOfflineContent(query: string) {
  const bundle = await offlineBundle()
  const normalizedQuery = query.trim().toLowerCase()
  const subjectResults: ContentSearchResult[] = bundle.subjects
    .filter((subject) => `${subject.name} ${subject.description}`.toLowerCase().includes(normalizedQuery))
    .map((subject) => ({
      id: subject.id,
      title: subject.name,
      summary: subject.description,
      imageUrl: subject.imageUrl,
      imageAlt: subject.imageAlt,
      kind: 'subject',
      quizKind: null,
      subjectId: subject.id,
      subjectName: subject.name,
      parentId: null,
    }))
  const lessonResults: ContentSearchResult[] = bundle.lessons
    .filter((lesson) => {
      const quizKindMatches = ['practice', 'mock'].includes(normalizedQuery)
        && lesson.content.quizKind === normalizedQuery
      return `${lesson.title} ${lesson.summary}`.toLowerCase().includes(normalizedQuery) || quizKindMatches
    })
    .map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      imageUrl: typeof lesson.content.imageUrl === 'string'
        ? lesson.content.imageUrl
        : typeof lesson.content.thumbnail === 'string' ? lesson.content.thumbnail : null,
      imageAlt: typeof lesson.content.imageAlt === 'string' ? lesson.content.imageAlt : null,
      kind: 'lesson',
      quizKind: lesson.content.quizKind === 'practice' || lesson.content.quizKind === 'mock'
        ? lesson.content.quizKind
        : null,
      subjectId: lesson.subjectId,
      subjectName: lesson.subjectName,
      parentId: lesson.parentId,
    }))
  return [...subjectResults, ...lessonResults]
    .sort((left, right) => {
      if (left.kind !== right.kind) return left.kind === 'subject' ? -1 : 1
      const leftOrder = left.kind === 'subject'
        ? bundle.subjects.find((subject) => subject.id === left.id)?.displayOrder ?? 0
        : bundle.lessons.find((lesson) => lesson.id === left.id)?.displayOrder ?? 0
      const rightOrder = right.kind === 'subject'
        ? bundle.subjects.find((subject) => subject.id === right.id)?.displayOrder ?? 0
        : bundle.lessons.find((lesson) => lesson.id === right.id)?.displayOrder ?? 0
      return leftOrder - rightOrder || left.title.localeCompare(right.title)
    })
    .slice(0, 30)
}
