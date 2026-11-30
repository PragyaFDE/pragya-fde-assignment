// Every call to the backend goes through here (the frontend's phone line to the Waiter).

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

let token = null
try {
  token = localStorage.getItem('fd_token')
} catch {
  /* storage blocked: you'll just need to log in each visit */
}

export function setToken(t) {
  token = t
  try {
    if (t) localStorage.setItem('fd_token', t)
    else localStorage.removeItem('fd_token')
  } catch {
    /* ignore */
  }
}

export const hasToken = () => Boolean(token)

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(API_URL + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const err = new Error(data?.detail || `Request failed (${res.status})`)
    err.status = res.status
    if (res.status === 401 && !path.startsWith('/auth')) setToken(null) // session expired
    throw err
  }
  return data
}
