import { Capacitor } from '@capacitor/core'
import type { SQLiteDBConnection } from '@capacitor-community/sqlite'
import type { ContentOfflineBundle } from './content'
import { apiUrl } from './http'
import { resolveImageUrl } from './images'

const databaseName = 'ngat-offline'
const databaseVersion = 1
const sqliteDatabaseName = 'ngat_offline'
const recordStoreName = 'records'
const contentBundleKey = 'published-content-v1'
const offlineProfileKey = 'offline-profile-v1'
const assetCacheName = 'ngat-content-assets-v1'

type StoredRecord<T> = {
  key: string
  value: T
}

export type OfflineProfile = {
  id: string
  displayName: string
  avatarUrl?: string | null
  accessStatus?: 'free' | 'pending_payment' | 'paid' | 'expired'
  accessExpiresAt?: string | null
}

export type StudentLessonActivity = {
  lessonId: string
  completedAt: string | null
  isBookmarked: boolean
  note: string
  updatedAt: string
}

export type StudentQuizAttempt = {
  id: string
  lessonId: string
  kind: 'practice' | 'mock'
  answers: Record<number, number>
  score: number
  totalQuestions: number
  answeredQuestions: number
  elapsedSeconds: number
  submittedAt: string
}

export type StudentQuizDraft = {
  lessonId: string
  kind: 'practice' | 'mock'
  answers: Record<number, number>
  currentIndex: number
  flagged: number[]
  startedAt: number
  deadlineAt: number
  totalQuestions: number
}

export type OfflineStudentData = {
  activities: StudentLessonActivity[]
  attempts: StudentQuizAttempt[]
  drafts: StudentQuizDraft[]
  pendingDisplayName?: { expectedName: string; displayName: string }
}

let databasePromise: Promise<IDBDatabase> | undefined
let sqliteDatabasePromise: Promise<SQLiteDBConnection> | undefined
const studentDataWriteQueues = new Map<string, Promise<void>>()

async function openNativeDatabase() {
  if (sqliteDatabasePromise) return sqliteDatabasePromise

  sqliteDatabasePromise = (async () => {
    const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite')
    const sqlite = new SQLiteConnection(CapacitorSQLite)
    const consistency = await sqlite.checkConnectionsConsistency()
    const existing = await sqlite.isConnection(sqliteDatabaseName, false)
    const database = consistency.result && existing.result
      ? await sqlite.retrieveConnection(sqliteDatabaseName, false)
      : await sqlite.createConnection(sqliteDatabaseName, false, 'no-encryption', databaseVersion, false)

    await database.open()
    await database.execute(`
      CREATE TABLE IF NOT EXISTS ${recordStoreName} (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `)
    return database
  })().catch((error: unknown) => {
    sqliteDatabasePromise = undefined
    throw error
  })

  return sqliteDatabasePromise
}

function openDatabase() {
  if (!('indexedDB' in window)) {
    return Promise.reject(new Error('Offline storage is not available in this browser.'))
  }
  if (databasePromise) return databasePromise

  databasePromise = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(databaseName, databaseVersion)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(recordStoreName, { keyPath: 'key' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open offline storage.'))
    request.onblocked = () => reject(new Error('Offline storage is blocked by another open tab.'))
  })

  return databasePromise
}

async function writeRecord<T>(key: string, value: T) {
  if (Capacitor.isNativePlatform()) {
    const database = await openNativeDatabase()
    await database.run(
      `INSERT OR REPLACE INTO ${recordStoreName} (key, value) VALUES (?, ?)`,
      [key, JSON.stringify(value)],
    )
    return
  }

  const database = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(recordStoreName, 'readwrite')
    transaction.objectStore(recordStoreName).put({ key, value } satisfies StoredRecord<T>)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save offline data.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Saving offline data was interrupted.'))
  })
}

async function readRecord<T>(key: string): Promise<T | undefined> {
  if (Capacitor.isNativePlatform()) {
    const database = await openNativeDatabase()
    const result = await database.query(
      `SELECT value FROM ${recordStoreName} WHERE key = ?`,
      [key],
    )
    const value = result.values?.[0]?.value
    return typeof value === 'string' ? JSON.parse(value) as T : undefined
  }

  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = database.transaction(recordStoreName, 'readonly').objectStore(recordStoreName).get(key)
    request.onsuccess = () => resolve((request.result as StoredRecord<T> | undefined)?.value)
    request.onerror = () => reject(request.error ?? new Error('Could not read offline data.'))
  })
}

async function deleteRecord(key: string) {
  if (Capacitor.isNativePlatform()) {
    const database = await openNativeDatabase()
    await database.run(`DELETE FROM ${recordStoreName} WHERE key = ?`, [key])
    return
  }

  const database = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(recordStoreName, 'readwrite')
    transaction.objectStore(recordStoreName).delete(key)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear offline data.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Clearing offline data was interrupted.'))
  })
}

export function saveOfflineContent(bundle: ContentOfflineBundle) {
  return writeRecord(contentBundleKey, bundle)
}

export function getOfflineContent() {
  return readRecord<ContentOfflineBundle>(contentBundleKey)
}

export function saveOfflineProfile(profile: OfflineProfile) {
  return writeRecord(offlineProfileKey, profile)
}

export function getOfflineProfile() {
  return readRecord<OfflineProfile>(offlineProfileKey)
}

export function clearOfflineProfile() {
  return deleteRecord(offlineProfileKey)
}

function studentDataKey(userId: string) {
  return `student-data-v1-${userId}`
}

export async function getOfflineStudentData(userId: string): Promise<OfflineStudentData> {
  const data = await readRecord<OfflineStudentData>(studentDataKey(userId))
  return data ? { ...data, drafts: data.drafts ?? [] } : { activities: [], attempts: [], drafts: [] }
}

export function saveOfflineStudentData(userId: string, data: OfflineStudentData) {
  return writeRecord(studentDataKey(userId), data)
}

export async function mutateOfflineStudentData<T>(
  userId: string,
  update: (data: OfflineStudentData) => T | Promise<T>,
): Promise<T> {
  const previous = studentDataWriteQueues.get(userId) ?? Promise.resolve()
  const operation = previous.then(async () => {
    const data = await getOfflineStudentData(userId)
    const result = await update(data)
    await saveOfflineStudentData(userId, data)
    return result
  })
  const queueEntry = operation.then(() => undefined, () => undefined)
  studentDataWriteQueues.set(userId, queueEntry)
  try {
    return await operation
  } finally {
    if (studentDataWriteQueues.get(userId) === queueEntry) studentDataWriteQueues.delete(userId)
  }
}

export async function updateOfflineLessonActivity(
  userId: string,
  lessonId: string,
  update: Partial<Pick<StudentLessonActivity, 'completedAt' | 'isBookmarked' | 'note'>>,
) {
  return mutateOfflineStudentData(userId, (data) => {
    const existing = data.activities.find((item) => item.lessonId === lessonId)
    const activity: StudentLessonActivity = {
      lessonId,
      completedAt: existing?.completedAt ?? null,
      isBookmarked: existing?.isBookmarked ?? false,
      note: existing?.note ?? '',
      ...update,
      updatedAt: new Date().toISOString(),
    }
    data.activities = [
      ...data.activities.filter((item) => item.lessonId !== lessonId),
      activity,
    ]
    return activity
  })
}

export async function saveOfflineQuizAttempt(userId: string, attempt: StudentQuizAttempt) {
  await mutateOfflineStudentData(userId, (data) => {
    if (!data.attempts.some((item) => item.id === attempt.id)) data.attempts.push(attempt)
    const activity = data.activities.find((item) => item.lessonId === attempt.lessonId)
    data.activities = [
      ...data.activities.filter((item) => item.lessonId !== attempt.lessonId),
      {
        lessonId: attempt.lessonId,
        completedAt: activity?.completedAt ?? attempt.submittedAt,
        isBookmarked: activity?.isBookmarked ?? false,
        note: activity?.note ?? '',
        updatedAt: new Date().toISOString(),
      },
    ]
  })
}

export async function saveOfflineQuizDraft(userId: string, draft: StudentQuizDraft) {
  await mutateOfflineStudentData(userId, (data) => {
    data.drafts = [...data.drafts.filter((item) => item.lessonId !== draft.lessonId), draft]
  })
}

export async function deleteOfflineQuizDraft(userId: string, lessonId: string) {
  await mutateOfflineStudentData(userId, (data) => {
    data.drafts = data.drafts.filter((item) => item.lessonId !== lessonId)
  })
}

function imageReferences(bundle: ContentOfflineBundle) {
  const references = new Set<string>()
  const add = (value: unknown) => {
    if (typeof value === 'string' && value.trim()) references.add(value.trim())
  }
  const addMarkupImages = (value: unknown) => {
    if (typeof value !== 'string') return
    for (const match of value.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) add(match[1])
  }

  for (const subject of bundle.subjects) add(subject.imageUrl)
  for (const lesson of bundle.lessons) {
    add(lesson.content.imageUrl)
    add(lesson.content.thumbnail)
    addMarkupImages(lesson.content.bodyHtml)
    const questions = lesson.content.quiz
    if (!Array.isArray(questions)) continue
    for (const question of questions) {
      if (typeof question !== 'object' || question === null) continue
      const item = question as Record<string, unknown>
      add(item.imageUrl)
      addMarkupImages(item.q)
      addMarkupImages(item.passage)
      addMarkupImages(item.diagram)
      if (Array.isArray(item.opts)) item.opts.forEach(addMarkupImages)
    }
  }
  return references
}

export async function loadOfflineImageResponse(url: string, signal?: AbortSignal) {
  const request = new Request(url, { credentials: 'include' })
  const cache = 'caches' in window ? await window.caches.open(assetCacheName) : undefined
  const cachedResponse = await cache?.match(request, { ignoreVary: true })

  if (!navigator.onLine) {
    if (cachedResponse) return cachedResponse
    throw new Error('This image is not available offline. Connect and sync to download it.')
  }

  try {
    const response = await fetch(request, { signal })
    if (!response.ok) throw new Error(`Image request failed (${response.status}).`)
    await cache?.put(request, response.clone())
    return response
  } catch (error) {
    if (signal?.aborted) throw error
    if (cachedResponse) return cachedResponse
    throw error
  }
}

export async function cacheOfflineImages(
  bundle: ContentOfflineBundle,
  signal?: AbortSignal,
  additionalReferences: string[] = [],
) {
  const references = new Set([...imageReferences(bundle), ...additionalReferences])
  if (!('caches' in window)) {
    return { failedCount: references.size, authorizationFailed: false }
  }

  const cache = await window.caches.open(assetCacheName)
  const urls = new Set<string>()
  let failedCount = 0
  let authorizationFailed = false
  const apiOrigin = new URL(apiUrl('/'), window.location.href).origin

  for (const reference of references) {
    try {
      const url = new URL(resolveImageUrl(reference), window.location.href)
      if ((url.origin === window.location.origin || url.origin === apiOrigin)
        && (url.protocol === 'http:' || url.protocol === 'https:')) {
        urls.add(url.href)
      } else {
        failedCount += 1
      }
    } catch {
      failedCount += 1
    }
  }

  const pending = [...urls]
  for (let index = 0; index < pending.length; index += 6) {
    if (signal?.aborted || authorizationFailed) break
    const batch = pending.slice(index, index + 6)
    const batchController = new AbortController()
    const abortBatch = () => batchController.abort()
    signal?.addEventListener('abort', abortBatch, { once: true })
    const results = await Promise.all(batch.map(async (url) => {
      try {
        if (batchController.signal.aborted) return undefined
        const request = new Request(url, { credentials: 'include' })
        const response = await fetch(request, { signal: batchController.signal })
        if (response.status === 401 || response.status === 403) {
          authorizationFailed = true
          batchController.abort()
          return false
        }
        if (!response.ok) throw new Error(`Image request failed (${response.status}).`)
        await cache.put(request, response)
        return true
      } catch {
        return batchController.signal.aborted ? undefined : false
      }
    }))
    signal?.removeEventListener('abort', abortBatch)
    failedCount += results.filter((success) => success === false).length
  }

  if (!signal?.aborted && !authorizationFailed) {
    const cachedRequests = await cache.keys()
    await Promise.all(cachedRequests
      .filter((request) => !urls.has(request.url))
      .map((request) => cache.delete(request)))
  }

  return { failedCount, authorizationFailed }
}
