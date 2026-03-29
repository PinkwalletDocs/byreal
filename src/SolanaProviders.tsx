import { WalletAdapterNetwork } from '@solana/wallet-adapter-base'
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react'
import { CoinbaseWalletAdapter } from '@solana/wallet-adapter-coinbase'
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom'
import { SafePalWalletAdapter } from '@solana/wallet-adapter-safepal'
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare'
import { TokenPocketWalletAdapter } from '@solana/wallet-adapter-tokenpocket'
import { useMemo, type ReactNode } from 'react'
import { buildMainnetRpcList, createSolanaFetch } from './lib/solanaRpcFetch'
import { BackpackSolanaWalletAdapter } from './wallets/BackpackSolanaAdapter'

const network = WalletAdapterNetwork.Mainnet

const mainnetRpcList = buildMainnetRpcList(import.meta.env.VITE_SOLANA_RPC_URL)
const mainnetEndpoint = mainnetRpcList[0]!
const connectionConfig = {
  commitment: 'confirmed' as const,
  fetch: createSolanaFetch(mainnetRpcList),
}

export function SolanaProviders({ children }: { children: ReactNode }) {
  const wallets = useMemo(
    () => [
      new PhantomWalletAdapter(),
      new SolflareWalletAdapter(),
      new BackpackSolanaWalletAdapter(),
      new CoinbaseWalletAdapter({ appName: 'Byreal 积分', network }),
      new SafePalWalletAdapter(),
      new TokenPocketWalletAdapter(),
    ],
    []
  )

  return (
    <ConnectionProvider endpoint={mainnetEndpoint} config={connectionConfig}>
      <WalletProvider wallets={wallets} autoConnect>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  )
}
