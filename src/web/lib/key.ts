/**
 * The screen key, from the page's URL (`/?key=…`, which the TV bookmarks).
 * Everything the page reads from the server sends it.
 */
export const screenKey = new URLSearchParams(location.search).get('key')

/** A server path with the key on it; `ws` for a WebSocket URL. */
export function keyed(path: string, protocol: 'http' | 'ws' = 'http') {
  const url = new URL(path, location.href)
  url.searchParams.set('key', screenKey ?? '')
  if (protocol === 'ws') {
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  }
  return url.href
}
