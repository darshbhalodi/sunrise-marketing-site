import { useEffect, useState } from 'react'

export function useMedia(query: string, initial = false) {
  const [match, setMatch] = useState(() => (typeof window === 'undefined' ? initial : window.matchMedia(query).matches))
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

/** Wide screen with motion allowed: use the pinned, scroll-driven version. */
export const useCinematic = () => {
  const wide = useMedia('(min-width: 900px)', true)
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  return wide && !reduced
}

export function useTitle(title: string) {
  useEffect(() => { document.title = title }, [title])
}
