const TIMEOUT_MS = 8000

// Sans limite, une base qui ne répond plus laisse la page charger sans fin.
// Les envois de fichiers, longs par nature, ne sont pas limités.
export const fetchWithTimeout: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input)
  if (url.includes('/storage/v1/object')) return fetch(input, init)

  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout })
}
