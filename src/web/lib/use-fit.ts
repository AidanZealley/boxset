import { type RefObject, useLayoutEffect, useRef } from 'react'

/**
 * Sizes the text in `box` as large as it can be without overflowing, and
 * again whenever the box resizes, a font arrives or `content` changes.
 * `min` and `max` are in rem. Returns the ref for the element whose font
 * size is set, inside `box`.
 */
export function useFit<Box extends HTMLElement, Text extends HTMLElement>(
  box: RefObject<Box | null>,
  content: unknown,
  { min = 0.75, max = 8 } = {},
) {
  const text = useRef<Text>(null)
  useLayoutEffect(() => {
    const outer = box.current
    const inner = text.current
    if (!outer || !inner) {
      return
    }
    const fit = () => {
      const overflows = () =>
        inner.scrollHeight > outer.clientHeight ||
        inner.scrollWidth > outer.clientWidth
      let low = min
      let high = max
      while (high - low > 0.05) {
        const size = (low + high) / 2
        inner.style.fontSize = `${size}rem`
        if (overflows()) {
          high = size
        } else {
          low = size
        }
      }
      inner.style.fontSize = `${low}rem`
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(outer)
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [box, content, min, max])
  return text
}
