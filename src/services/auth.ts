import { ApiRequestError, apiUrl, isApiTemporarilyUnavailable, requestJson } from './http'
import { clearOfflineProfile, getOfflineProfile, saveOfflineProfile } from './offline'
import { cancelPublishedContentSync, initializePackagedOfflineContent } from './content'

export type AuthUser = {
  id: string
  displayName: string
  email: string | null
  phone: string | null
  avatarUrl: string | null
  role: 'student' | 'admin' | 'payment_reviewer'
  accessStatus: 'free' | 'pending_payment' | 'paid' | 'expired'
  accessExpiresAt: string | null
}

type AuthResponse = { user: AuthUser }
type CurrentUserResponse = { user: AuthUser | null }

function normalizedUser(user: AuthUser): AuthUser {
  return {
    ...user,
    avatarUrl: user.avatarUrl?.startsWith('/content/user-assets/') ? apiUrl(user.avatarUrl) : user.avatarUrl,
  }
}

async function rememberOfflineUser(user: AuthUser) {
  try {
    await saveOfflineProfile({
      id: user.id,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      accessStatus: user.accessStatus,
      accessExpiresAt: user.accessExpiresAt,
    })
  } catch (error) {
    console.error('Could not save the offline student profile:', error)
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    await initializePackagedOfflineContent()
  } catch (error) {
    console.error('Could not initialize bundled offline course content:', error)
  }

  try {
    const response = await requestJson<CurrentUserResponse>('/auth/me')
    if (!response) throw new ApiRequestError('The API returned an empty user response.', 502)
    if (!response.user) {
      await clearOfflineProfile()
      return null
    }
    const user = normalizedUser(response.user)
    await rememberOfflineUser(user)
    return user
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      try {
        await clearOfflineProfile()
      } catch (storageError) {
        console.error('Could not clear the expired offline student profile:', storageError)
      }
      return null
    }
    if (isApiTemporarilyUnavailable(error)) {
      try {
        const profile = await getOfflineProfile()
        if (profile) {
          return {
            ...profile,
            email: null,
            phone: null,
            avatarUrl: profile.avatarUrl ?? null,
            role: 'student',
            accessStatus: profile.accessStatus === 'paid'
              && profile.accessExpiresAt
              && new Date(profile.accessExpiresAt).getTime() <= Date.now()
              ? 'expired'
              : profile.accessStatus ?? 'free',
            accessExpiresAt: profile.accessExpiresAt ?? null,
          }
        }
      } catch (storageError) {
        console.error('Could not load the offline student profile:', storageError)
      }
    }
    throw error
  }
}

export async function login(identifier: string, password: string): Promise<AuthUser> {
  const response = await requestJson<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  })
  if (!response) throw new ApiRequestError('The API returned an empty sign-in response.', 502)
  const user = normalizedUser(response.user)
  await rememberOfflineUser(user)
  return user
}

export async function register(input: {
  displayName: string
  email: string
  phone: string
  password: string
}): Promise<AuthUser> {
  const response = await requestJson<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!response) throw new ApiRequestError('The API returned an empty registration response.', 502)
  const user = normalizedUser(response.user)
  await rememberOfflineUser(user)
  return user
}

export async function updateProfile(input: {
  displayName: string
  email: string | null
  phone: string | null
  avatarUrl: string | null
  currentPassword?: string
  newPassword?: string
  confirmNewPassword?: string
}): Promise<AuthUser> {
  const response = await requestJson<AuthResponse>('/auth/me', {
    method: 'PUT',
    body: JSON.stringify(input),
  })
  if (!response) throw new ApiRequestError('The API returned no updated profile.', 502)
  const user = normalizedUser(response.user)
  await rememberOfflineUser(user)
  return user
}

export async function uploadProfileAvatar(file: File): Promise<string> {
  const response = await requestJson<{ avatarUrl: string }>('/auth/me/avatar', {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!response?.avatarUrl) throw new ApiRequestError('The API returned no avatar image location.', 502)
  return apiUrl(response.avatarUrl)
}

export async function logout(): Promise<void> {
  cancelPublishedContentSync()
  await requestJson<void>('/auth/logout', { method: 'POST' })
  try {
    await clearOfflineProfile()
  } catch (error) {
    console.error('Could not clear the offline student profile after sign-out:', error)
  }
}
