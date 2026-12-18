import { useLayoutEffect, useRef } from 'react'

// Only the active panel owns a temporary entry. A nested step replaces it on return.
export function useBack(step: string | boolean, close: () => void) {
  const handler = useRef(close)
  useLayoutEffect(() => { handler.current = close })
  useLayoutEffect(() => {
    if (!step) return
    const url = location.href
    if (!history.state?.detail) {
      history.pushState({ ...history.state, detail: true }, '')
      window.dispatchEvent(new Event('detailchange'))
    }
    function pop() {
      if (location.href === url && !history.state?.detail) handler.current()
    }
    window.addEventListener('popstate', pop, true)
    return () => window.removeEventListener('popstate', pop, true)
  }, [step])

  const active = Boolean(step)
  useLayoutEffect(() => {
    if (!active) return
    const url = location.href
    return () => {
      if (location.href === url && history.state?.detail) history.back()
    }
  }, [active])
}
