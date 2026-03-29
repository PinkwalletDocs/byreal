/**
 * Solana / spl-token 在浏览器里会用到 Node 的 Buffer；Vite 未注入时会运行时崩溃导致白屏。
 */
import { Buffer } from 'buffer'

const g = globalThis as typeof globalThis & { Buffer?: typeof Buffer; global?: typeof globalThis }
if (g.Buffer === undefined) {
  g.Buffer = Buffer
}
if (g.global === undefined) {
  g.global = g
}
