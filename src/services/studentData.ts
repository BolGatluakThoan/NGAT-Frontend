import { ApiRequestError, isApiTemporarilyUnavailable, requestJson } from './http'
import {
  getOfflineStudentData,
  mutateOfflineStudentData,
  saveOfflineStudentData,
  updateOfflineLessonActivity,
  saveOfflineQuizAttempt,
  type OfflineStudentData,
  type StudentLessonActivity,
  type StudentQuizAttempt,
} from './offline'

export type StudentData = {
  displayName?: string
  activities: StudentLessonActivity[]
  attempts: StudentQuizAttempt[]
  pendingDisplayName?: { expectedName: string; displayName: string }
}

const studentDataEventName = 'ngat:student-data-pending'
const activeStudentDataSyncs = new Map<string, Promise<void>>()

function notifyPendingStudentData(userId: string) {
  window.dispatchEvent(new CustomEvent(studentDataEventName, { detail: { userId } }))
}

export function subscribeToStudentData(listener: () => void) {
  window.addEventListener(studentDataEventName, listener)
  return () => window.removeEventListener(studentDataEventName, listener)
}

export function subscribeToPendingStudentData(userId: string, listener: () => void) {
  const handler = (event: Event) => {
    if ((event as CustomEvent<{ userId: string }>).detail?.userId === userId) listener()
  }
  window.addEventListener(studentDataEventName, handler)
  return () => window.removeEventListener(studentDataEventName, handler)
}

function mergeActivities(
  local: StudentLessonActivity[],
  remote: StudentLessonActivity[],
) {
  const merged = new Map<string, StudentLessonActivity>()
  for (const item of [...remote, ...local]) {
    const existing = merged.get(item.lessonId)
    if (!existing || new Date(item.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
      merged.set(item.lessonId, item)
    }
  }
  return [...merged.values()]
}

function mergeAttempts(local: StudentQuizAttempt[], remote: StudentQuizAttempt[]) {
  const merged = new Map<string, StudentQuizAttempt>()
  for (const item of [...remote, ...local]) merged.set(item.id, item)
  return [...merged.values()].sort((left, right) =>
    new Date(left.submittedAt).getTime() - new Date(right.submittedAt).getTime())
}

async function mergeWithRemote(userId: string, remote: {
  displayName: string
  activities: StudentLessonActivity[]
  attempts: StudentQuizAttempt[]
}) {
  const local = await getOfflineStudentData(userId)
  const merged: OfflineStudentData = {
    ...local,
    activities: mergeActivities(local.activities, remote.activities),
    attempts: mergeAttempts(local.attempts, remote.attempts),
  }
  await saveOfflineStudentData(userId, merged)
  return {
    displayName: remote.displayName,
    activities: merged.activities,
    attempts: merged.attempts,
    pendingDisplayName: merged.pendingDisplayName,
  }
}

export async function getStudentData(
  userId: string,
  role: 'student' | 'admin' | 'payment_reviewer' = 'student',
): Promise<StudentData> {
  const local = await getOfflineStudentData(userId)
  if (role !== 'student') {
    return {
      activities: local.activities,
      attempts: local.attempts,
      pendingDisplayName: local.pendingDisplayName,
    }
  }
  if (!navigator.onLine) {
    return {
      activities: local.activities,
      attempts: local.attempts,
      pendingDisplayName: local.pendingDisplayName,
    }
  }

  try {
    const remote = await requestJson<{
      displayName: string
      activities: StudentLessonActivity[]
      attempts: StudentQuizAttempt[]
    }>('/student-data')
    if (!remote) throw new ApiRequestError('The API returned no student data.', 502)
    return await mergeWithRemote(userId, remote)
  } catch (error) {
    if (isApiTemporarilyUnavailable(error)) {
      return {
        activities: local.activities,
        attempts: local.attempts,
        pendingDisplayName: local.pendingDisplayName,
      }
    }
    throw error
  }
}

export async function updateStudentLesson(
  userId: string,
  lessonId: string,
  update: Partial<Pick<StudentLessonActivity, 'completedAt' | 'isBookmarked' | 'note'>>,
  role: 'student' | 'admin' | 'payment_reviewer' = 'student',
) {
  const saved = await updateOfflineLessonActivity(userId, lessonId, update)
  if (role !== 'student') return saved
  notifyPendingStudentData(userId)
  if (navigator.onLine) {
    try {
      await syncStudentData(userId, role)
    } catch {
      // The change remains queued locally and will retry through the app's online listener.
    }
  }
  return saved
}

export async function saveStudentQuizAttempt(
  userId: string,
  attempt: StudentQuizAttempt,
  role: 'student' | 'admin' | 'payment_reviewer' = 'student',
) {
  await saveOfflineQuizAttempt(userId, attempt)
  if (role !== 'student') return attempt
  notifyPendingStudentData(userId)
  if (navigator.onLine) {
    try {
      await syncStudentData(userId, role)
    } catch {
      // The attempt remains stored locally and will retry through the app's online listener.
    }
  }
  return attempt
}

export async function queueOfflineDisplayName(userId: string, expectedName: string, displayName: string) {
  await mutateOfflineStudentData(userId, (data) => {
    data.pendingDisplayName = { expectedName, displayName }
  })
  notifyPendingStudentData(userId)
}

export function syncStudentData(
  userId: string,
  role: 'student' | 'admin' | 'payment_reviewer' = 'student',
): Promise<void> {
  if (!navigator.onLine || role !== 'student') return Promise.resolve()
  const activeSync = activeStudentDataSyncs.get(userId)
  if (activeSync) return activeSync

  const sync = performStudentDataSync(userId)
  let trackedSync: Promise<void>
  trackedSync = sync.finally(() => {
    if (activeStudentDataSyncs.get(userId) === trackedSync) activeStudentDataSyncs.delete(userId)
  })
  activeStudentDataSyncs.set(userId, trackedSync)
  return trackedSync
}

async function performStudentDataSync(userId: string) {
  const local = await getOfflineStudentData(userId)
  await requestJson<{ synced: boolean }>('/student-data/sync', {
    method: 'PUT',
    body: JSON.stringify({
      activities: local.activities,
      attempts: local.attempts,
    }),
  })

  if (local.pendingDisplayName) {
    const pending = local.pendingDisplayName
    try {
      await requestJson<{ displayName: string }>('/student-data/profile', {
        method: 'PATCH',
        body: JSON.stringify(pending),
      })
      await mutateOfflineStudentData(userId, (data) => {
        delete data.pendingDisplayName
      })
    } catch (error) {
      if (!(error instanceof ApiRequestError && error.status === 409)) throw error
    }
  }

  const remote = await requestJson<{
    displayName: string
    activities: StudentLessonActivity[]
    attempts: StudentQuizAttempt[]
  }>('/student-data')
  if (!remote) throw new ApiRequestError('The API returned no student data.', 502)
  await mergeWithRemote(userId, remote)
  notifyPendingStudentData(userId)
}
