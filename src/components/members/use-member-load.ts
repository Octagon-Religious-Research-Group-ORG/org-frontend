import { useEffect, useState } from 'react'
import { useOrgAuth } from '#/lib/auth'

/**
 * Loads something about the signed-in member, or nothing: signed out, still
 * loading, no token, or a server that does not answer all read as undefined.
 * For panels that simply stay away until there is something to show.
 */
export function useMemberLoad<T>(load: (token: string) => Promise<T>) {
  const auth = useOrgAuth()
  const [data, setData] = useState<T>()

  useEffect(() => {
    if (auth.isLoading || !auth.isAuthenticated) return
    const closed = new AbortController()
    void (async () => {
      try {
        const token = await auth.getToken()
        if (!token) return
        const result = await load(token)
        if (!closed.signal.aborted) setData(result)
      } catch {
        // Nothing to show until the server answers; the page still works.
      }
    })()
    return () => closed.abort()
  }, [auth, load])

  return data
}
