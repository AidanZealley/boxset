/** `+1h 02m 05s`-style length of `ms`. */
export function duration(ms: number) {
  const seconds = Math.round(Math.abs(ms) / 1000)
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  const text = h
    ? `${h}h ${pad(m)}m ${pad(s)}s`
    : m
      ? `${m}m ${pad(s)}s`
      : `${s}s`
  return ms < 0 ? `-${text}` : text
}

export const time = (at: number) =>
  new Date(at).toLocaleTimeString([], { hour12: false })
