import { type RefObject, useLayoutEffect, useRef } from 'react'

/**
 * Sizes the text in `box` as large as it can be without overflowing, and
 * again whenever the box resizes or `content` changes. Returns the ref for
 * the element whose font size is set, inside `box`.
 */
export function useFit<Box extends HTMLElement, Text extends HTMLElement>(
  box: RefObject<Box | null>,
  content: unknown,
  { min = 12, max = 320 } = {},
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
      while (high - low > 1) {
        const size = (low + high) / 2
        inner.style.fontSize = `${size}px`
        if (overflows()) {
          high = size
        } else {
          low = size
        }
      }
      inner.style.fontSize = `${low}px`
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(outer)
    return () => observer.disconnect()
  }, [box, content, min, max])
  return text
}
