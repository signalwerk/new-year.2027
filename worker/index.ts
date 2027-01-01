import { batchLimit, builds, rankRuns, validRun } from '../src/leaderboard-data.ts'
import type { Build, Run } from '../src/leaderboard-data.ts'

type Env = {
  LEADERBOARD: {
    list(options: { prefix: string; cursor?: string }): Promise<{
      keys: { name: string; metadata?: unknown }[]
      list_complete: boolean
      cursor?: string
    }>
    put(key: string, value: string, options: { metadata: Run }): Promise<void>
  }
}

const pagesOrigin = 'https://signalwerk.github.io'

export default {
  async fetch(request: Request, { LEADERBOARD }: Env) {
    const origin = request.headers.get('Origin')
    const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' })
    if (origin && (origin === pagesOrigin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
      headers.set('Access-Control-Allow-Origin', origin)
    } else if (origin) {
      return new Response(null, { status: 403, headers })
    }

    const json = (data: unknown, status = 200) => Response.json(data, { status, headers })
    const build = new URL(request.url).pathname.match(/^\/leaderboards\/([^/]+)$/)?.[1] as Build | undefined
    if (!build || !builds.includes(build)) return json({ error: 'Unknown leaderboard' }, 404)
    if (request.method === 'OPTIONS') {
      headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      headers.set('Access-Control-Allow-Headers', 'Content-Type')
      return new Response(null, { status: 204, headers })
    }
    if (request.method !== 'GET' && request.method !== 'POST') {
      headers.set('Allow', 'GET, POST, OPTIONS')
      return json({ error: 'Method not allowed' }, 405)
    }

    let submitted: Run[] = []
    if (request.method === 'POST') {
      const maxBytes = 16_384
      if (Number(request.headers.get('Content-Length')) > maxBytes) return json({ error: 'Body too large' }, 413)
      try {
        const body = await request.text()
        if (body.length > maxBytes) return json({ error: 'Body too large' }, 413)
        const input: unknown = JSON.parse(body)
        if (!Array.isArray(input) || input.length === 0 || input.length > batchLimit || !input.every(validRun)) {
          return json({ error: 'Invalid runs' }, 400)
        }
        submitted = input
      } catch {
        return json({ error: 'Invalid JSON' }, 400)
      }
    }

    const prefix = `run:${build}:`
    const runs = new Map<string, Run>()
    try {
      let cursor: string | undefined
      do {
        const page = await LEADERBOARD.list({ prefix, cursor })
        for (const { metadata } of page.keys) {
          if (validRun(metadata)) runs.set(metadata.id, metadata)
        }
        cursor = page.list_complete ? undefined : page.cursor
      } while (cursor)

      const writes = []
      for (const run of submitted) {
        if (runs.has(run.id)) continue
        runs.set(run.id, run)
        writes.push(LEADERBOARD.put(prefix + run.id, '', { metadata: run }))
      }
      await Promise.all(writes)
      return json(rankRuns(runs.values()))
    } catch {
      return json({ error: 'Leaderboard unavailable' }, 503)
    }
  },
}
