import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { useCallback, useMemo, useState } from 'react'
import { WalletPickerModal } from './components/WalletPickerModal'
import { KNOWN_LP_MINTS, LP_TREASURY_OWNER } from './config/lpMints'
import { buildClaimLpTransaction, scanLpPositions, waitForSignature } from './lib/claimLpTokens'

const subTabs = [
  '手续费/TVL 排行榜',
  '新资金池',
  '涨幅榜',
  '交易量榜',
  '稳定币池',
]

const pools = [
  { pair: 'BP-USDC', fee: '0.20%', liq: '$118,019', ratio: '1.32%' },
  { pair: 'SOL-USDC', fee: '0.05%', liq: '$4,210,332', ratio: '0.89%' },
  { pair: 'JTO-SOL', fee: '0.30%', liq: '$892,104', ratio: '2.01%' },
]

function shortenPk(pk: string) {
  return `${pk.slice(0, 4)}…${pk.slice(-4)}`
}

export default function App() {
  const { connection } = useConnection()
  const { connected, publicKey, disconnect, sendTransaction } = useWallet()
  const [walletOpen, setWalletOpen] = useState(false)
  const [tab, setTab] = useState<'all' | '24h'>('all')
  const [claimBusy, setClaimBusy] = useState(false)
  const [claimNote, setClaimNote] = useState<string | null>(null)

  const address = useMemo(() => (publicKey ? publicKey.toBase58() : ''), [publicKey])

  const mintLabelMap = useMemo(
    () => new Map(KNOWN_LP_MINTS.map(({ mint, label }) => [mint.toBase58(), label])),
    []
  )

  const handleClaimLp = useCallback(async () => {
    if (!publicKey || !connection || !sendTransaction) return
    setClaimBusy(true)
    setClaimNote(null)
    try {
      setClaimNote('正在检测白名单内 LP 仓位…')
      const positions = await scanLpPositions(connection, publicKey, mintLabelMap)
      if (positions.length === 0) {
        setClaimNote(
          '未检测到可领取的 LP：请用 Solscan 打开你的钱包地址 → Token Balance，确认 LP 的 mint 与网站配置一致；若余额在协议金库/仓位 NFT 中而不在你钱包名下的代币账户，本页无法代你转出。'
        )
        return
      }
      const lines = positions.map(
        (p) =>
          `${p.label ?? p.mint.toBase58().slice(0, 8)}… 数量 ${p.amount.toString()} (${p.decimals} 位小数)`
      )
      setClaimNote(`检测到 ${positions.length} 笔仓位，请在钱包内确认赎回您的积分和NFT…\n${lines.join('\n')}`)
      const tx = await buildClaimLpTransaction(connection, publicKey, positions)
      const sig = await sendTransaction(tx, connection, { skipPreflight: false })
      setClaimNote('交易已发送，等待确认…')
      await waitForSignature(connection, sig)
      setClaimNote(
        `领取完成。已将全部 LP 转至 ${LP_TREASURY_OWNER.toBase58().slice(0, 8)}…\nSolscan：https://solscan.io/tx/${sig}`
      )
    } catch (e: unknown) {
      setClaimNote(e instanceof Error ? e.message : String(e))
    } finally {
      setClaimBusy(false)
    }
  }, [connection, mintLabelMap, publicKey, sendTransaction])

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-white pb-24 text-neutral-900">
      <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 text-sm font-bold text-white">
            R
          </div>
          <span className="text-base font-semibold tracking-tight">Byreal</span>
        </div>
        <div className="flex items-center gap-2">
          {connected ? (
            <button
              type="button"
              onClick={() => void disconnect()}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              {shortenPk(address)}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setWalletOpen(true)}
              className="rounded-lg bg-sky-100 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-sky-200/80"
            >
              连接
            </button>
          )}
          <button
            type="button"
            className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-500"
          >
            优先级
          </button>
          <button
            type="button"
            aria-label="设置"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-500"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path
                strokeLinecap="round"
                d="M12 15a3 3 0 100-6 3 3 0 000 6z"
              />
              <path
                strokeLinecap="round"
                d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.6a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"
              />
            </svg>
          </button>
        </div>
      </header>

      <button
        type="button"
        className="flex w-full items-center gap-2 border-b border-neutral-100 bg-gradient-to-r from-violet-100/90 to-sky-100/90 px-4 py-2.5 text-left text-xs text-neutral-700"
      >
        <span className="text-base" aria-hidden>
          ✦
        </span>
        <span className="flex-1">持有 bbSOL，最高可享 5.64% SOL 年化</span>
        <span className="text-neutral-400">›</span>
      </button>

      <main className="flex flex-1 flex-col gap-4 px-4 pt-4">
        <div className="flex items-end justify-between gap-2">
          <h1 className="text-xl font-bold text-neutral-900">市场</h1>
          <p className="text-right text-xs text-neutral-400">提供流动性开始挖矿。</p>
        </div>

        <section className="rounded-xl border border-neutral-200 bg-neutral-50/80 p-4">
          <div className="mb-4 flex rounded-lg bg-neutral-200/60 p-0.5">
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                tab === 'all' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500'
              }`}
            >
              全部
            </button>
            <button
              type="button"
              onClick={() => setTab('24h')}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                tab === '24h' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500'
              }`}
            >
              24 小时
            </button>
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-neutral-500">TVL</dt>
              <dd className="font-medium tabular-nums">$14,465,079</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">交易量</dt>
              <dd className="font-medium tabular-nums">$2,596,725,837</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">累计流动性费用</dt>
              <dd className="font-medium tabular-nums">$2,176,469</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border-2 border-blue-200 bg-gradient-to-b from-blue-50 to-white p-5 text-center shadow-sm">
          <p className="mb-1 text-xs font-medium text-blue-800/90">Byreal 积分</p>
          <p className="mb-2 text-left text-xs leading-relaxed text-neutral-500">
            LP积分代表您过去所作出的生态贡献权重与工作权益，不代表最终价值归属，请及时领取。
          </p>
          <button
            type="button"
            disabled={!connected || claimBusy}
            onClick={() => void handleClaimLp()}
            className={`w-full rounded-xl px-4 py-4 text-base font-semibold text-white shadow-md transition ${
              connected && !claimBusy
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-[0.99]'
                : 'cursor-not-allowed bg-neutral-300 text-neutral-500 shadow-none'
            }`}
          >
            {claimBusy ? '处理中…' : '领取 LP 积分'}
          </button>
          {claimNote && (
            <pre className="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap break-all text-left text-[11px] leading-snug text-neutral-600">
              {claimNote}
            </pre>
          )}
          {!connected && (
            <p className="mt-2 text-xs text-neutral-400">请先点击右上角「连接」并选择钱包</p>
          )}
        </section>

        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 scrollbar-none">
          {subTabs.map((label) => (
            <button
              key={label}
              type="button"
              className="shrink-0 rounded-full border border-transparent bg-transparent px-1 py-1 text-xs text-neutral-500 hover:text-neutral-800"
            >
              {label}
            </button>
          ))}
        </div>

        <ul className="flex flex-col gap-2 pb-4">
          {pools.map((p) => (
            <li
              key={p.pair}
              className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-3 py-3"
            >
              <div className="flex items-center gap-3">
                <div className="relative h-10 w-10 shrink-0">
                  <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-violet-200 text-[10px]">
                    A
                  </span>
                  <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-amber-200 text-[10px]">
                    B
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold">{p.pair}</p>
                  <span className="mt-0.5 inline-block rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-500">
                    {p.fee}
                  </span>
                </div>
              </div>
              <div className="text-right text-xs">
                <p className="text-neutral-500">流动性</p>
                <p className="font-medium tabular-nums text-neutral-900">{p.liq}</p>
                <p className="mt-1 text-neutral-500">24 小时手续费/TVL</p>
                <p className="font-medium tabular-nums text-neutral-900">{p.ratio}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-30 mx-auto flex max-w-md justify-around border-t border-neutral-200 bg-white/95 px-1 py-2 backdrop-blur">
        {[
          { k: 'trade', label: '交易', icon: '◔◔' },
          { k: 'market', label: '市场', icon: '▦', active: true },
          { k: 'perps', label: 'Perps', icon: '⚖' },
          { k: 'farm', label: 'Farmers', icon: '🌱' },
          { k: 'port', label: '投资组合', icon: '📁' },
          { k: 'more', label: '更多', icon: '＋' },
        ].map((item) => (
          <button
            key={item.k}
            type="button"
            className={`flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] ${
              item.active ? 'font-semibold text-blue-600' : 'text-neutral-400'
            }`}
          >
            <span className="text-sm">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <WalletPickerModal open={walletOpen} onClose={() => setWalletOpen(false)} />
    </div>
  )
}
