import type { WalletName } from '@solana/wallet-adapter-base'
import { WalletReadyState } from '@solana/wallet-adapter-base'
import { useWallet } from '@solana/wallet-adapter-react'
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

type Entry = {
  name: WalletName
  label: string
  icon: ReactNode
  /** 浏览器扩展 / 官方下载页（未检测到钱包时打开） */
  installUrl: string
}

function PhantomIcon() {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#AB9FF2]">
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          fill="#FFFDF8"
          fillRule="evenodd"
          clipRule="evenodd"
          d="M10.5 15.5c-.8 1.1-2.4 2.8-4.6 2.8-1 0-2-.6-2-2.4 0-4.8 6.5-11.4 10.5-11.4 3.1 0 4.6 2.4 4.6 5.2 0 3.5-2.3 6.6-4.5 6.6-.6 0-1-.4-1-1.1 0-.2 0-.4.1-.6zm3.7-6.7c0 1-.9 1.8-2 1.8s-2-.8-2-1.8.9-1.8 2-1.8 2 .8 2 1.8zm-2.5 0c0 1-.9 1.8-2 1.8s-2-.8-2-1.8.9-1.8 2-1.8 2 .8 2 1.8z"
        />
      </svg>
    </div>
  )
}

function SolflareIcon() {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FC7220]">
      <span className="text-lg font-black text-neutral-900">S</span>
    </div>
  )
}

function BackpackIcon() {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e53935]">
      <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M7 8h10v3H7V8zm-2 5h14v8a2 2 0 01-2 2H7a2 2 0 01-2-2v-8zm4-7h6v2h-6V6z" />
      </svg>
    </div>
  )
}

function CoinbaseIcon() {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0052FF]">
      <span className="text-[10px] font-bold text-white">◎</span>
    </div>
  )
}

function SafePalIcon() {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#4C6FFF]">
      <span className="text-xs font-black text-white">S</span>
    </div>
  )
}

function TokenPocketIcon() {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2980fe]">
      <span className="text-[10px] font-black tracking-tight text-white">TP</span>
    </div>
  )
}

/** 左列 Phantom / Backpack / SafePal，右列 Solflare / Coinbase / TokenPocket */
const ORDER: Entry[] = [
  {
    name: 'Phantom' as WalletName,
    label: 'Phantom',
    icon: <PhantomIcon />,
    installUrl: 'https://phantom.app/download',
  },
  {
    name: 'Solflare' as WalletName,
    label: 'Solflare',
    icon: <SolflareIcon />,
    installUrl: 'https://solflare.com/download',
  },
  {
    name: 'Backpack' as WalletName,
    label: 'Backpack',
    icon: <BackpackIcon />,
    installUrl: 'https://backpack.app/download',
  },
  {
    name: 'Coinbase Wallet' as WalletName,
    label: 'Coinbase Wallet',
    icon: <CoinbaseIcon />,
    installUrl:
      'https://chromewebstore.google.com/detail/coinbase-wallet-extension/hnfanknocfeofbddgcijnmhnfnkdnaad',
  },
  {
    name: 'SafePal' as WalletName,
    label: 'SafePal',
    icon: <SafePalIcon />,
    installUrl: 'https://www.safepal.com/download',
  },
  {
    name: 'TokenPocket' as WalletName,
    label: 'TokenPocket',
    icon: <TokenPocketIcon />,
    installUrl: 'https://chromewebstore.google.com/detail/tokenpocket/mfgccjchihfkkindfppnaooecgfneiii',
  },
]

export function WalletPickerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { wallets, select, connect } = useWallet()
  const connectRef = useRef(connect)
  connectRef.current = connect

  const [busy, setBusy] = useState<WalletName | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const byName = useMemo(() => {
    const m = new Map<string, (typeof wallets)[number]>()
    for (const w of wallets) m.set(w.adapter.name, w)
    return m
  }, [wallets])

  const openInstall = useCallback((url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer')
  }, [])

  const handlePick = useCallback(
    async (item: Entry) => {
      setErr(null)
      const w = byName.get(item.name)

      if (!w) {
        setErr('列表中未注册该钱包，已打开官方安装页')
        openInstall(item.installUrl)
        return
      }

      if (w.readyState === WalletReadyState.NotDetected) {
        openInstall(item.installUrl)
        return
      }

      setBusy(item.name)
      try {
        flushSync(() => {
          select(item.name)
        })
        await connectRef.current()
        onClose()
      } catch (e: unknown) {
        setErr(e instanceof Error ? e.message : String(e))
      } finally {
        setBusy(null)
      }
    },
    [byName, onClose, openInstall, select]
  )

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="wallet-modal-title" className="text-lg font-semibold text-neutral-900">
            选择钱包
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-neutral-500 hover:bg-neutral-100"
          >
            关闭
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {ORDER.map((item) => {
            const w = byName.get(item.name)
            const installed =
              w &&
              (w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable)
            const loading = busy === item.name
            return (
              <button
                key={item.name}
                type="button"
                disabled={loading}
                onClick={() => void handlePick(item)}
                className={`flex items-center gap-3 rounded-xl border px-3 py-3 text-left transition ${
                  installed
                    ? 'border-neutral-200 bg-white hover:border-blue-300 hover:bg-blue-50/40'
                    : 'border-amber-100 bg-amber-50/40 hover:border-amber-200 hover:bg-amber-50/80'
                }`}
              >
                {item.icon}
                <span className="min-w-0 flex-1 text-sm font-medium text-neutral-800">{item.label}</span>
                {loading && (
                  <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                )}
              </button>
            )
          })}
        </div>

        <p className="mt-3 text-xs text-neutral-500">
          未检测到扩展时点击对应钱包将打开官方安装页；已安装的可直接连接。
        </p>

        {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
        <p className="mt-3 text-xs text-neutral-400">网络：Solana 主网</p>
      </div>
    </div>
  )
}
