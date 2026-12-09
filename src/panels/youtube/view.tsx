import { useEffect, useRef, useState } from 'react'
import type { PanelView } from '../view.ts'
import { type Player, youtubeApi } from './api.ts'
import type { youtube } from './panel.ts'

/** A new video or start makes a new player; `paused` applies to this one. */
export const YoutubeView: PanelView<typeof youtube> = ({ params }) => (
  <Video
    key={`${params.video}@${params.start ?? 0}`}
    video={params.video}
    start={params.start ?? 0}
    paused={params.paused ?? false}
  />
)

/** What the player's error codes mean, for the people watching. */
const problem = (code: number | 'load') =>
  code === 'load'
    ? "YouTube's player didn't load"
    : code === 100
      ? 'This video is private or has been removed'
      : code === 101 || code === 150
        ? "This video can't be played here"
        : "This video can't be played"

/**
 * One player for one video and start. The server says whether it should
 * be paused; the player keeps where it's up to. If the browser blocks
 * sound without a tap, it plays muted until someone taps or presses a key.
 */
function Video({
  video,
  start,
  paused,
}: {
  video: string
  start: number
  paused: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const [player, setPlayer] = useState<Player | null>(null)
  const [error, setError] = useState<number | 'load' | null>(null)
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    const element = document.createElement('div')
    host.current!.append(element)
    let created: Player | undefined
    let gone = false
    youtubeApi().then(
      (YT) => {
        if (gone) {
          return
        }
        created = new YT.Player(element, {
          host: 'https://www.youtube-nocookie.com',
          videoId: video,
          width: '100%',
          height: '100%',
          playerVars: { start, controls: 0, rel: 0, playsinline: 1 },
          events: {
            onReady: () => setPlayer(created!),
            onError: (event) => setError(event.data),
            // Blocked for its sound: play muted until someone asks for it.
            onAutoplayBlocked: () => {
              created!.mute()
              created!.playVideo()
              setMuted(true)
            },
          },
        })
      },
      () => !gone && setError('load'),
    )
    return () => {
      gone = true
      created?.destroy()
      element.remove()
    }
  }, [video, start])

  // Make the player match `paused`.
  useEffect(() => {
    if (paused) {
      player?.pauseVideo()
    } else {
      player?.playVideo()
    }
  }, [player, paused])

  // Unmuting inside the tap or key press, which the player's frame inherits.
  useEffect(() => {
    if (!muted) {
      return
    }
    const unmute = () => {
      player!.unMute()
      setMuted(false)
    }
    window.addEventListener('pointerdown', unmute)
    window.addEventListener('keydown', unmute)
    return () => {
      window.removeEventListener('pointerdown', unmute)
      window.removeEventListener('keydown', unmute)
    }
  }, [muted, player])

  return (
    <div className="relative size-full bg-black">
      <div ref={host} className="absolute inset-0 [&>iframe]:size-full" />
      {/* Over the player, so a tap can't pause it behind the server's back. */}
      <div className="absolute inset-0" />
      {muted && !error && (
        <div className="absolute bottom-[4cqmin] left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-[3cqmin] py-[1.5cqmin] text-[3.5cqmin] whitespace-nowrap text-white">
          Tap or press a key for sound
        </div>
      )}
      {error !== null && (
        <div className="absolute inset-0 flex items-center justify-center bg-black p-[6cqmin] text-center text-[5cqmin] text-muted-foreground">
          {problem(error)}
        </div>
      )}
    </div>
  )
}
