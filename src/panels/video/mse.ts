/** Video codecs go2rtc can send over MSE; audio is left out (the TV is muted). */
const CODECS = ['avc1.640029', 'avc1.64002A', 'avc1.640033', 'hvc1.1.6.L153.B0']

/** How far behind live playback may drift before it jumps ahead. */
const MAX_LAG = 2
/** Seconds of video kept behind the playhead. */
const KEEP = 10

/**
 * Plays go2rtc's MSE WebSocket protocol into `video`: send the codecs this
 * browser can play, get a mime type back, then append fMP4 segments as they
 * come, staying near live. `onEnd(played)` is called once, when it can't
 * start (`played` false: no MSE, no codec, an error, or the socket closed
 * first) or when a stream that played stops. Returns a stop function;
 * stopping removes every listener, so nothing fires after it.
 */
export function playMse(
  video: HTMLVideoElement,
  url: string,
  onEnd: (played: boolean) => void,
): () => void {
  const listening = new AbortController()
  const { signal } = listening
  let socket: WebSocket | undefined
  let played = false

  const stop = () => {
    listening.abort()
    socket?.close()
    if (video.src) {
      URL.revokeObjectURL(video.src)
      video.removeAttribute('src')
      video.load()
    }
  }
  const end = () => {
    stop()
    onEnd(played)
  }

  const codecs =
    typeof MediaSource === 'undefined'
      ? []
      : CODECS.filter((codec) =>
          MediaSource.isTypeSupported(`video/mp4; codecs="${codec}"`),
        )
  if (codecs.length === 0) {
    queueMicrotask(() => !signal.aborted && end())
    return stop
  }

  const source = new MediaSource()
  const queue: ArrayBuffer[] = []
  let buffer: SourceBuffer | undefined

  // Appends the next segment; when there's none, trims and keeps up.
  const pump = () => {
    if (!buffer || buffer.updating) {
      return
    }
    try {
      const segment = queue.shift()
      if (segment) {
        buffer.appendBuffer(segment)
        if (!played) {
          played = true
          void video.play().catch(() => {})
        }
        return
      }
      const { buffered } = buffer
      if (buffered.length > 0) {
        const live = buffered.end(buffered.length - 1)
        if (live - video.currentTime > MAX_LAG) {
          video.currentTime = live - 0.5
        }
        const start = buffered.start(0)
        if (video.currentTime - start > KEEP * 2) {
          buffer.remove(start, video.currentTime - KEEP)
        }
      }
    } catch {
      end()
    }
  }

  source.addEventListener(
    'sourceopen',
    () => {
      socket = new WebSocket(url)
      socket.binaryType = 'arraybuffer'
      socket.addEventListener(
        'open',
        () =>
          socket!.send(JSON.stringify({ type: 'mse', value: codecs.join() })),
        { signal },
      )
      socket.addEventListener(
        'message',
        ({ data }) => {
          if (data instanceof ArrayBuffer) {
            queue.push(data)
            pump()
            return
          }
          const message = JSON.parse(data) as { type: string; value: string }
          if (message.type === 'mse' && !buffer) {
            buffer = source.addSourceBuffer(message.value)
            buffer.mode = 'segments'
            buffer.addEventListener('updateend', pump, { signal })
          } else if (message.type === 'error') {
            end()
          }
        },
        { signal },
      )
      socket.addEventListener('close', end, { signal })
    },
    { signal, once: true },
  )
  video.src = URL.createObjectURL(source)
  return stop
}
