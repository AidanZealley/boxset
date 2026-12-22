import { useEffect, useRef, useState } from 'react'
import { keyed } from '@/lib/key.ts'
import type { Option } from '../../core/panel.ts'
import type { PanelView } from '../view.ts'
import { PanelCard, PanelChip } from '../card.tsx'
import { playMse } from './mse.ts'
import type { video } from './panel.ts'

/** A new camera starts afresh, with MSE. Its picture fills the card. */
export const VideoView: PanelView<typeof video> = ({ params: { camera } }) => (
  <PanelCard className="p-0">
    <Camera key={camera} camera={camera} />
  </PanelCard>
)

/** What people call `camera`, from the server; its id if that can't be had. */
function useCameraName(camera: string) {
  const [name, setName] = useState<string | null>(null)
  useEffect(() => {
    const abort = new AbortController()
    fetch(keyed('/video'), { signal: abort.signal })
      .then((response) => (response.ok ? response.json() : []))
      .then(
        (cameras: Option[]) =>
          setName(cameras.find(({ id }) => id === camera)?.label ?? camera),
        () => !abort.signal.aborted && setName(camera),
      )
    return () => abort.abort()
  }, [camera])
  return name
}

/**
 * MSE (full frame rate) when the camera has a go2rtc stream; otherwise
 * MJPEG (Frigate's detect stream, a few frames a second), for the life of
 * the panel. A stream that played and dropped is tried again.
 */
function Camera({ camera }: { camera: string }) {
  const [mode, setMode] = useState<'mse' | 'mjpeg'>('mse')
  // Bumped to try again.
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const name = useCameraName(camera)
  const path = `/video/${encodeURIComponent(camera)}`

  useEffect(() => {
    if (mode !== 'mse') {
      return
    }
    let retry: ReturnType<typeof setTimeout> | undefined
    const stop = playMse(
      videoRef.current!,
      keyed(`${path}/mse`, 'ws'),
      (played) => {
        if (played) {
          retry = setTimeout(() => setAttempt((n) => n + 1), 2000)
        } else {
          setMode('mjpeg')
        }
      },
    )
    return () => {
      stop()
      clearTimeout(retry)
    }
  }, [mode, attempt, path])

  useEffect(() => {
    if (!failed) {
      return
    }
    const retry = setTimeout(() => {
      setFailed(false)
      setAttempt((n) => n + 1)
    }, 5000)
    return () => clearTimeout(retry)
  }, [failed])

  return (
    <div className="relative size-full bg-black">
      {mode === 'mse' ? (
        <video
          ref={videoRef}
          className="size-full object-cover"
          autoPlay
          muted
          playsInline
        />
      ) : (
        !failed && (
          <img
            key={attempt}
            alt=""
            className="size-full object-cover"
            src={`${keyed(`${path}/mjpeg`)}&try=${attempt}`}
            onError={() => setFailed(true)}
          />
        )
      )}
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center text-xl text-muted-foreground">
          {name ?? camera} is unavailable
        </div>
      )}
      {name && !failed && <PanelChip>{name}</PanelChip>}
    </div>
  )
}
