import { requestJson } from './http'

export type ContactMessage = {
  id: string
  name: string
  email: string | null
  phone: string | null
  message: string
  createdAt: string
}

export type AdminNotification = {
  id: string
  type: 'contact' | 'registration' | 'payment'
  title: string
  message: string
  createdAt: string
}

export async function getAdminNotifications() {
  const response = await requestJson<{ unreadCount: number; notifications: AdminNotification[] }>('/admin/notifications')
  if (!response) throw new Error('The API returned no notifications.')
  return response
}

export async function markAdminNotificationRead(notification: Pick<AdminNotification, 'id' | 'type'>) {
  const path = notification.type === 'contact'
    ? `/admin/contact-messages/${notification.id}/read`
    : notification.type === 'registration'
      ? `/admin/users/${notification.id}/registration-notification-read`
      : null
  if (!path) throw new Error('Payment review notifications are cleared when the payment is decided.')
  await requestJson<{ readAt: string }>(path, { method: 'PATCH' })
}

export async function submitContactMessage(input: {
  name: string
  email?: string
  phone?: string
  message: string
}) {
  const response = await requestJson<{ received: boolean; submittedAt: string }>('/contact', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!response?.received) throw new Error('The API did not confirm receipt of your message.')
  return response
}

export async function getContactMessages() {
  const response = await requestJson<{ messages: ContactMessage[] }>('/admin/contact-messages')
  if (!response) throw new Error('The API returned no contact messages.')
  return response.messages
}

export async function deleteContactMessage(id: string) {
  await requestJson<never>(`/admin/contact-messages/${id}`, { method: 'DELETE' })
}