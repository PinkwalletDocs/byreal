/**
 * 多个公共主网 RPC 会在浏览器里返回 HTTP 403 或 JSON-RPC error 403。
 * 在收到 403 时用同一请求体依次尝试列表中的下一节点。
 */
const DEFAULT_MAINNET_RPCS = [
  'https://solana-rpc.publicnode.com',
  'https://rpc.ankr.com/solana',
  'https://1rpc.io/solana',
] as const

export function buildMainnetRpcList(customUrl?: string): string[] {
  const trimmed = customUrl?.trim()
  const raw = trimmed ? [trimmed, ...DEFAULT_MAINNET_RPCS] : [...DEFAULT_MAINNET_RPCS]
  return [...new Set(raw)]
}

function isRpcForbiddenPayload(text: string): boolean {
  try {
    const j = JSON.parse(text) as { error?: { code?: number; message?: string } }
    const c = j.error?.code
    const m = (j.error?.message ?? '').toLowerCase()
    return c === 403 || m.includes('forbidden') || m.includes('access forbidden')
  } catch {
    return false
  }
}

export function createSolanaFetch(endpoints: readonly string[]): typeof fetch {
  const list = endpoints.length > 0 ? endpoints : [...DEFAULT_MAINNET_RPCS]

  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const primary = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url

    let start = list.findIndex((e) => primary === e || primary.startsWith(e.replace(/\/$/, '')))
    if (start < 0) start = 0

    const order = [...list.slice(start), ...list.slice(0, start)]
    let lastRes: Response | undefined

    for (const url of order) {
      let res: Response
      try {
        res = await globalThis.fetch(url, init)
      } catch (e) {
        // 网络错误（例如 Failed to fetch / CORS / DNS / TLS）直接尝试下一个 RPC
        continue
      }
      if (res.status === 403) {
        lastRes = res
        continue
      }
      if (!res.ok) {
        return res
      }
      const text = await res.text()
      if (isRpcForbiddenPayload(text)) {
        lastRes = new Response(text, { status: 403, headers: res.headers })
        continue
      }
      return new Response(text, { status: res.status, headers: res.headers })
    }

    return (
      lastRes ??
      new Response(JSON.stringify({ jsonrpc: '2.0', error: { code: 503, message: 'All RPC endpoints failed' }, id: null }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })
    )
  }
}
