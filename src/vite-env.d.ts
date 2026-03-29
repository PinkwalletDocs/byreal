/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 主网 RPC，建议填 Helius / QuickNode 等带 API Key 的地址，避免公共节点 403 */
  readonly VITE_SOLANA_RPC_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
