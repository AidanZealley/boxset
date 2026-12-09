/**
 * The part of YouTube's IFrame Player API the view uses, and its loader.
 * https://developers.google.com/youtube/iframe_api_reference
 */
export type Player = {
  playVideo(): void
  pauseVideo(): void
  mute(): void
  unMute(): void
  destroy(): void
}

type Api = {
  Player: new (
    element: HTMLElement,
    options: {
      host?: string
      videoId: string
      width?: string
      height?: string
      playerVars?: Record<string, number | string>
      events?: {
        onReady?: () => void
        onError?: (event: { data: number }) => void
        onAutoplayBlocked?: () => void
      }
    },
  ) => Player
}

declare global {
  interface Window {
    YT?: Api
    onYouTubeIframeAPIReady?: () => void
  }
}

let api: Promise<Api> | undefined

/** Loads the API once; a failed load is tried again by the next caller. */
export const youtubeApi = () =>
  (api ??= new Promise<Api>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      api = undefined
      script.remove()
      reject(new Error("YouTube's player didn't load."))
    }
    document.head.append(script)
  }))
