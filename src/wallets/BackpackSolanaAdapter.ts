import {
  BaseMessageSignerWalletAdapter,
  scopePollingDetectionStrategy,
  WalletConnectionError,
  WalletDisconnectionError,
  WalletNotConnectedError,
  WalletNotReadyError,
  WalletPublicKeyError,
  WalletReadyState,
  WalletSignMessageError,
  WalletSignTransactionError,
  type WalletName,
} from '@solana/wallet-adapter-base'
import type { Transaction, TransactionVersion, VersionedTransaction } from '@solana/web3.js'
import { PublicKey } from '@solana/web3.js'

interface BackpackWallet {
  isBackpack?: boolean
  publicKey?: PublicKey | { toBytes(): Uint8Array }
  isConnected: boolean
  connect(options?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: PublicKey } | void>
  disconnect(): Promise<void>
  signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T>
  signAllTransactions<T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]>
  signMessage(message: Uint8Array, display?: string): Promise<{ signature: Uint8Array }>
  on(event: string, fn: (...args: unknown[]) => void): void
  off(event: string, fn: (...args: unknown[]) => void): void
}

function getWallet(): BackpackWallet | null {
  if (typeof window === 'undefined') return null
  const w = window as Window & { backpack?: { solana?: BackpackWallet } }
  return w.backpack?.solana ?? null
}

export const BackpackWalletName = 'Backpack' as WalletName<'Backpack'>

export class BackpackSolanaWalletAdapter extends BaseMessageSignerWalletAdapter {
  name = BackpackWalletName
  url = 'https://backpack.app'
  icon =
    'data:image/svg+xml;base64,' +
    btoa(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#e53935"/><path fill="#fff" d="M8 12h16v10H8z"/><path fill="#fff" d="M11 9h10v5H11z"/></svg>`
    )
  supportedTransactionVersions: ReadonlySet<TransactionVersion> = new Set(['legacy', 0])

  private _connecting = false
  private _publicKey: PublicKey | null = null
  private _readyState: WalletReadyState =
    typeof window === 'undefined' || typeof document === 'undefined'
      ? WalletReadyState.Unsupported
      : WalletReadyState.NotDetected

  constructor() {
    super()
    if (this._readyState !== WalletReadyState.Unsupported) {
      scopePollingDetectionStrategy(() => {
        const wallet = getWallet()
        if (wallet) {
          this._readyState = WalletReadyState.Installed
          this.emit('readyStateChange', this._readyState)
          return true
        }
        return false
      })
    }
  }

  get publicKey() {
    return this._publicKey
  }

  get connecting() {
    return this._connecting
  }

  get readyState() {
    return this._readyState
  }

  private _onAccountChanged = () => {
    const wallet = getWallet()
    const raw = wallet?.publicKey
    if (!raw) {
      this._publicKey = null
      this.emit('disconnect')
      return
    }
    try {
      const pk = raw instanceof PublicKey ? raw : new PublicKey(raw.toBytes())
      this._publicKey = pk
      this.emit('connect', pk)
    } catch {
      this._publicKey = null
      this.emit('disconnect')
    }
  }

  async autoConnect(): Promise<void> {
    const wallet = getWallet()
    if (this.readyState !== WalletReadyState.Installed || !wallet) return
    try {
      await wallet.connect({ onlyIfTrusted: true })
      const raw = wallet.publicKey
      if (raw) {
        const pk = raw instanceof PublicKey ? raw : new PublicKey(raw.toBytes())
        this._publicKey = pk
        this.emit('connect', pk)
      }
    } catch {
      /* silent */
    }
  }

  async connect(): Promise<void> {
    try {
      if (this.connected || this.connecting) return
      if (this.readyState !== WalletReadyState.Installed) throw new WalletNotReadyError()

      const wallet = getWallet()
      if (!wallet) throw new WalletNotReadyError()

      this._connecting = true
      wallet.off?.('accountChanged', this._onAccountChanged)
      await wallet.connect()
      wallet.on('accountChanged', this._onAccountChanged)

      const raw = wallet.publicKey
      if (!raw) throw new WalletPublicKeyError('Backpack 未返回公钥')
      const publicKey = raw instanceof PublicKey ? raw : new PublicKey(raw.toBytes())
      this._publicKey = publicKey
      this.emit('connect', publicKey)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e)
      throw new WalletConnectionError(msg, e)
    } finally {
      this._connecting = false
    }
  }

  async disconnect(): Promise<void> {
    const wallet = getWallet()
    if (wallet) {
      wallet.off?.('accountChanged', this._onAccountChanged)
      try {
        await wallet.disconnect()
      } catch (e: unknown) {
        throw new WalletDisconnectionError(e instanceof Error ? e.message : String(e), e)
      }
    }
    this._publicKey = null
    this.emit('disconnect')
  }

  async signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T> {
    try {
      const wallet = getWallet()
      if (!this.publicKey || !wallet) throw new WalletNotConnectedError()
      return await wallet.signTransaction(tx)
    } catch (e: unknown) {
      if (e instanceof WalletNotConnectedError) throw e
      throw new WalletSignTransactionError(e instanceof Error ? e.message : String(e), e)
    }
  }

  async signMessage(message: Uint8Array): Promise<Uint8Array> {
    try {
      const wallet = getWallet()
      if (!this.publicKey || !wallet) throw new WalletNotConnectedError()
      const { signature } = await wallet.signMessage(message)
      return signature
    } catch (e: unknown) {
      if (e instanceof WalletNotConnectedError) throw e
      throw new WalletSignMessageError(e instanceof Error ? e.message : String(e), e)
    }
  }
}
