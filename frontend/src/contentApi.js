import { API_URL, apiFetch } from './api';

async function request(path, options = {}) {
  const response = await apiFetch(`${API_URL}${path}`, options);
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The server returned an invalid response.');
  }
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result.data;
}

function json(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

// Backend upload paths are relative to the API origin; bundled asset paths
// and data URLs are already usable by the browser.
export function imageSrc(value) {
  if (!value) return '';
  if (value.startsWith('data:') || value.startsWith('http') || value.startsWith('blob:')) return value;
  if (value.startsWith('/uploads/')) return `${API_URL}${value}`;
  return value;
}

export async function fetchPosts({ includeDrafts = false } = {}) {
  const data = await request(`/api/posts${includeDrafts ? '?include_drafts=true' : ''}`);
  return data.map((post) => ({
    ...post,
    image: post.image_url || '',
    author: post.author_email || 'WMSU Alumni Affairs',
    source: 'WMSU Alumni Affairs',
  }));
}

export function createPost(payload) {
  return request('/api/posts', json('POST', payload));
}

export function updatePost(id, payload) {
  return request(`/api/posts/${id}`, json('PUT', payload));
}

export function deletePost(id) {
  return request(`/api/posts/${id}`, { method: 'DELETE' });
}

export async function fetchEvents({ includeDrafts = false } = {}) {
  const data = await request(`/api/events${includeDrafts ? '?include_drafts=true' : ''}`);
  return data.map((event) => ({
    ...event,
    image: event.image_url || '',
    event_date: event.event_date ? String(event.event_date).slice(0, 10) : '',
  }));
}

export function createEvent(payload) {
  return request('/api/events', json('POST', payload));
}

export function updateEvent(id, payload) {
  return request(`/api/events/${id}`, json('PUT', payload));
}

export function deleteEvent(id) {
  return request(`/api/events/${id}`, { method: 'DELETE' });
}

export function submitRsvp(eventId, response) {
  return request(`/api/events/${eventId}/rsvp`, json('POST', { response }));
}

export function fetchEventRsvps(eventId) {
  return request(`/api/events/${eventId}/rsvps`);
}

export function markAttendance(eventId, profileId, attended) {
  return request(`/api/events/${eventId}/attendance`, json('PATCH', { profile_id: profileId, attended }));
}

export async function uploadImage(file) {
  const response = await apiFetch(`${API_URL}/api/uploads/image`, { method: 'POST', body: file });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The server returned an invalid response.');
  }
  if (!response.ok) throw new Error(result.error || 'Image upload failed.');
  return result.data.url;
}
