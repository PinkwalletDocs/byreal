import { Connection } from '@solana/web3.js'

const sig = process.argv[2]
if (!sig) {
  console.error('Usage: node scripts/inspect-tx.mjs <signature>')
  process.exit(1)
}

const urls = [
  'https://solana-rpc.publicnode.com',
  'https://rpc.ankr.com/solana',
  'https://1rpc.io/solana',
]

let tx = null
for (const u of urls) {
  try {
    const c = new Connection(u, 'confirmed')
    tx = await c.getTransaction(sig, { maxSupportedTransactionVersion: 0 })
    if (tx) {
      console.log('rpc=', u)
      break
    }
  } catch (e) {
    console.log('rpc_fail=', u, String(e))
  }
}

if (!tx) {
  console.log('NO_TX_FOUND')
  process.exit(0)
}

console.log('err=', JSON.stringify(tx.meta?.err))
console.log('fee=', tx.meta?.fee)
const keys = tx.transaction.message.getAccountKeys().staticAccountKeys.map((k) => k.toBase58())
console.log('accountKeys=', JSON.stringify(keys))
console.log('preTokenBalances=', JSON.stringify(tx.meta?.preTokenBalances ?? []))
console.log('postTokenBalances=', JSON.stringify(tx.meta?.postTokenBalances ?? []))
console.log('logTail=', JSON.stringify((tx.meta?.logMessages ?? []).slice(-12)))
