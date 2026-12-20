import { api, qs } from './api.js'
import { mapComment, mapPost } from '../utils/mappers.js'

const TABS = { forYou: 'for_you', following: 'following', events: 'events' }

/** GET /feed — tab: 'forYou' | 'following' | 'events' */
export async function getFeed(tab = 'forYou') {
  const res = await api(`/feed${qs({ tab: TABS[tab] || 'for_you' })}`)
  return res.data.map(mapPost)
}

export async function getPost(id) {
  try {
    const res = await api(`/posts/${id}`)
    return mapPost(res.data)
  } catch (e) {
    if (e.status === 404) return null
    throw e
  }
}

export async function getUserPosts(username) {
  const res = await api(`/users/${encodeURIComponent(username)}/posts`)
  return res.data.map(mapPost)
}

export async function getEventPosts(eventId) {
  const res = await api(`/events/${eventId}/posts`)
  return res.data.map(mapPost)
}

/** Search posts. A query starting with # searches by hashtag. */
export async function searchPosts(q) {
  if (!q.trim()) return []
  const res = await api(`/search${qs({ q: q.trim(), type: 'posts' })}`)
  return res.data.posts.map(mapPost)
}

/** Like or unlike. Returns { liked, likes }. */
export async function toggleLike(postId, currentlyLiked) {
  const res = await api(`/posts/${postId}/like`, { method: currentlyLiked ? 'DELETE' : 'POST' })
  return { liked: res.data.is_liked_by_me, likes: res.data.likes_count }
}

export async function getComments(postId) {
  const res = await api(`/posts/${postId}/comments`)
  return res.data.map(mapComment)
}

export async function addComment(postId, text) {
  const res = await api(`/posts/${postId}/comments`, { method: 'POST', body: { body: text } })
  return mapComment(res.data)
}

export async function deleteComment(commentId) {
  await api(`/comments/${commentId}`, { method: 'DELETE' })
}

/** POST /posts — image is a File (or null). */
export async function createPost({ text, image, eventId }) {
  const form = new FormData()
  form.append('body', text)
  if (image) form.append('image', image)
  if (eventId) form.append('event_id', eventId)
  const res = await api('/posts', { method: 'POST', body: form })
  return mapPost(res.data)
}

/** PUT /posts/{id} via POST + _method=PUT (supports swapping or removing photo). */
export async function updatePost(postId, { text, image, removeImage = false }) {
  const form = new FormData()
  form.append('_method', 'PUT')
  form.append('body', text)
  if (image) form.append('image', image)
  if (removeImage) form.append('remove_image', '1')
  const res = await api(`/posts/${postId}`, { method: 'POST', body: form })
  return mapPost(res.data)
}

export async function deletePost(postId) {
  await api(`/posts/${postId}`, { method: 'DELETE' })
}

/** POST /bug-reports with optional screenshot photo. */
export async function submitBugReport({ message, pageUrl, screenshot }) {
  const form = new FormData()
  form.append('message', message)
  if (pageUrl) form.append('page_url', pageUrl)
  if (screenshot) form.append('screenshot', screenshot)
  const res = await api('/bug-reports', { method: 'POST', body: form })
  return res.data
}

/** ['#rivercleanup', ...] */
export async function getTrending() {
  const res = await api('/hashtags/trending')
  return res.data.map((h) => `#${h.name}`)
}
