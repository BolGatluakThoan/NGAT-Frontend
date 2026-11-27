import { apiUrl, requestJson } from './http'
import type { SupportContact } from './support'

export type AdminSubject = {
  id: string
  name: string
  description: string
  imageUrl: string | null
  imageAlt: string | null
  displayOrder: number
  isPublished: boolean
  lessonCount: number
  updatedAt: string
}

export type AdminLesson = {
  id: string
  subjectId: string
  subjectName: string
  parentId: string | null
  parentTitle: string | null
  title: string
  summary: string
  content?: Record<string, unknown>
  durationMinutes: number | null
  displayOrder: number
  isPublished: boolean
  updatedAt: string
}

export type SubjectInput = Pick<AdminSubject, 'name' | 'description' | 'imageUrl' | 'imageAlt' | 'displayOrder' | 'isPublished'>
export type LessonInput = {
  subjectId: string
  parentId: string | null
  title: string
  summary: string
  content: Record<string, unknown>
  durationMinutes: number | null
  displayOrder: number
  isPublished: boolean
}
type SavedSubject = Omit<AdminSubject, 'lessonCount'>
type SavedLesson = Omit<AdminLesson, 'subjectName' | 'parentTitle'>

export type AdminUser = {
  id: string
  displayName: string
  email: string | null
  phone: string | null
  role: 'student' | 'admin' | 'payment_reviewer'
  isActive: boolean
  createdAt: string
}

export type NewAdminUser = {
  displayName: string
  email?: string
  phone?: string
  password: string
  role?: 'student' | 'admin' | 'payment_reviewer'
}

export type AdminUserUpdate = {
  displayName: string
  email: string | null
  phone: string | null
  role: 'student' | 'admin' | 'payment_reviewer'
  temporaryPassword?: string
}

export async function uploadAdminImage(file: File) {
  const response = await requestJson<{ path: string }>('/admin/assets/images', {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!response?.path) throw new Error('The API returned no image location.')
  return apiUrl(response.path)
}

export async function uploadBrandingImage(file: File) {
  const response = await requestJson<{ path: string }>('/admin/branding/logo', {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!response?.path) throw new Error('The API returned no logo location.')
  return /^https?:\/\//i.test(response.path) ? response.path : apiUrl(response.path)
}

export async function getAdminSubjects() {
  const response = await requestJson<{ subjects: AdminSubject[] }>('/admin/subjects')
  if (!response) throw new Error('The API returned no subject list.')
  return response.subjects
}

export async function getAdminLessons() {
  const response = await requestJson<{ lessons: AdminLesson[] }>('/admin/lessons')
  if (!response) throw new Error('The API returned no lesson list.')
  return response.lessons
}

export async function getAdminLesson(id: string) {
  const response = await requestJson<{ lesson: SavedLesson }>(`/admin/lessons/${id}`)
  if (!response) throw new Error('The API returned no lesson.')
  return response.lesson
}

export async function saveSubject(input: SubjectInput, id?: string) {
  const response = await requestJson<{ subject: SavedSubject }>(
    id ? `/admin/subjects/${id}` : '/admin/subjects',
    { method: id ? 'PUT' : 'POST', body: JSON.stringify(input) },
  )
  if (!response) throw new Error('The API returned no saved subject.')
  return response.subject
}

export async function saveLesson(input: LessonInput, id?: string) {
  const response = await requestJson<{ lesson: SavedLesson }>(
    id ? `/admin/lessons/${id}` : '/admin/lessons',
    { method: id ? 'PUT' : 'POST', body: JSON.stringify(input) },
  )
  if (!response) throw new Error('The API returned no saved lesson.')
  return response.lesson
}

export async function deleteAdminSubject(id: string) {
  await requestJson<never>(`/admin/subjects/${id}`, { method: 'DELETE' })
}

export async function deleteAdminLesson(id: string) {
  await requestJson<never>(`/admin/lessons/${id}`, { method: 'DELETE' })
}

export async function getAdminUsers() {
  const response = await requestJson<{ users: AdminUser[] }>('/admin/users')
  if (!response) throw new Error('The API returned no user list.')
  return response.users
}

export async function createAdminUser(input: NewAdminUser) {
  const response = await requestJson<{ user: AdminUser }>('/admin/users', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!response) throw new Error('The API returned no saved user.')
  return response.user
}

export async function updateAdminUser(id: string, input: AdminUserUpdate) {
  const response = await requestJson<{ user: AdminUser }>(`/admin/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  if (!response) throw new Error('The API returned no updated user.')
  return response.user
}

export async function setAdminUserActive(id: string, isActive: boolean) {
  const response = await requestJson<{ user: AdminUser }>(`/admin/users/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  })
  if (!response) throw new Error('The API returned no updated user status.')
  return response.user
}

export async function deleteAdminUser(id: string) {
  await requestJson<never>(`/admin/users/${id}`, { method: 'DELETE' })
}

export type { SupportContact }
