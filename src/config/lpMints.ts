import { PublicKey } from '@solana/web3.js'

/** Solana 主网 USDC（用于文档/后续扩展筛选，当前检测以 LP mint 白名单为准） */
export const USDC_MINT_MAINNET = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')

/** 接收方（积分/归集） */
export const LP_TREASURY_OWNER = new PublicKey('CQPnneXkgkyXFttX91fGhvTZmGRJFBERtsYr8n9JByVD')

/**
 * 已知 LP 代币 mint（你提供的 coinx/qqqx/mstrx 等与 USDC 的池子）。
 * 仅会转出此列表中出现的 mint，避免误转其他资产；后续可在数组中追加更多 mint。
 */
export const KNOWN_LP_MINTS: { label: string; mint: PublicKey }[] = [
  { label: 'coinx/USDC', mint: new PublicKey('5pobXosbeGSCRG3HdaRiw2TaihDDQMXkHFVbUTF24weM') },
  { label: 'qqqx/USDC', mint: new PublicKey('FSLSua26xaXSLUG31SnyifgS6wgkRh5SirbCZW9zXNoG') },
  { label: 'mstrx/USDC', mint: new PublicKey('DmHek82VP6HtBmSz56wDrfr4nJysmtGQhpY7D5HVkGnX') },
]

/**
 * Byreal CLMM 池子 ID（create-position?id=... 对应）
 * 注：这些通常是池子账户，不是 SPL mint。
 */
export const KNOWN_CLMM_POOL_IDS: { label: string; poolId: PublicKey }[] = [
  { label: 'coinx/USDC', poolId: new PublicKey('5pobXosbeGSCRG3HdaRiw2TaihDDQMXkHFVbUTF24weM') },
  { label: 'qqqx/USDC', poolId: new PublicKey('FSLSua26xaXSLUG31SnyifgS6wgkRh5SirbCZW9zXNoG') },
  { label: 'mstrx/USDC', poolId: new PublicKey('DmHek82VP6HtBmSz56wDrfr4nJysmtGQhpY7D5HVkGnX') },
]
