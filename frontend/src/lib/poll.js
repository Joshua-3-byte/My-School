// Polls an async fetch function until `isDone(data)` returns true or timeout.
// Usage:
//   await pollUntil(async () => (await api.get('/exams/' + id)).data,
//                   (data) => data.questions?.length > 0,
//                   { intervalMs: 2000, timeoutMs: 60000 })
export async function pollUntil(fetcher, isDone, { intervalMs = 2000, timeoutMs = 60000 } = {}) {
  const start = Date.now()
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      const data = await fetcher()
      if (isDone(data)) return data
    } catch {
      // swallow transient errors, keep polling
    }
    if (Date.now() - start > timeoutMs) {
      throw new Error('Timed out waiting for Inngest job to finish')
    }
    await new Promise((r) => setTimeout(r, intervalMs))
  }
}