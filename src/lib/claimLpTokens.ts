import {
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token'
import { BYREAL_CLMM_PROGRAM_ID, Chain } from '@byreal-io/byreal-clmm-sdk'
import { type Connection, PublicKey, Transaction } from '@solana/web3.js'
import { KNOWN_CLMM_POOL_IDS, KNOWN_LP_MINTS, LP_TREASURY_OWNER } from '../config/lpMints'

export type LpPosition = {
  label?: string
  mint: PublicKey
  sourceAta: PublicKey
  amount: bigint
  decimals: number
  programId: PublicKey
}

/**
 * 1) `getParsedTokenAccountsByOwner(owner, { mint })` 列出该钱包下持有该 mint 的**所有**代币账户
 *    （不限于标准 ATA；部分平台会用非 ATA 地址存 LP）。
 * 2) 再并入标准 ATA 地址，避免部分 RPC 对 `{ mint }` 过滤返回空。
 * 3) 对每个候选账户只用 `getTokenAccountBalance` 读余额，不依赖 jsonParsed 里的 tokenAmount。
 */
export async function scanLpPositions(
  connection: Connection,
  owner: PublicKey,
  mintLabels?: Map<string, string>
): Promise<LpPosition[]> {
  const out: LpPosition[] = []
  const seenSourceAta = new Set<string>()

  for (const { label, mint } of KNOWN_LP_MINTS) {
    const mintInfo = await connection.getAccountInfo(mint)
    if (!mintInfo) continue
    const programId = mintInfo.owner
    if (!programId.equals(TOKEN_PROGRAM_ID) && !programId.equals(TOKEN_2022_PROGRAM_ID)) {
      continue
    }

    const candidateKeys = new Set<string>()

    try {
      const byMint = await connection.getParsedTokenAccountsByOwner(owner, { mint })
      for (const { pubkey } of byMint.value) {
        candidateKeys.add(pubkey.toBase58())
      }
    } catch {
      /** RPC 不支持或失败时仅依赖 ATA */
    }

    const ata = getAssociatedTokenAddressSync(mint, owner, false, programId)
    candidateKeys.add(ata.toBase58())

    const mintKey = mint.toBase58()
    for (const pk58 of candidateKeys) {
      if (seenSourceAta.has(pk58)) continue
      const sourceAta = new PublicKey(pk58)
      let amount: bigint
      let decimals: number
      try {
        const bal = await connection.getTokenAccountBalance(sourceAta)
        amount = BigInt(bal.value.amount)
        decimals = bal.value.decimals
      } catch {
        continue
      }
      if (amount <= 0n) continue
      seenSourceAta.add(pk58)
      out.push({
        label: mintLabels?.get(mintKey) ?? label,
        mint,
        sourceAta,
        amount,
        decimals,
        programId,
      })
    }
  }

  // Byreal CLMM：按池子 ID 过滤用户 position NFT（这些不是普通 LP mint）。
  const poolLabelMap = new Map(KNOWN_CLMM_POOL_IDS.map(({ poolId, label }) => [poolId.toBase58(), label]))
  const allowedPools = new Set(poolLabelMap.keys())
  try {
    const chain = new Chain({ connection, programId: BYREAL_CLMM_PROGRAM_ID })
    const rawPositions = await chain.getRawPositionInfoListByUserAddress(owner)
    for (const pos of rawPositions) {
      const poolId = pos.poolId.toBase58()
      if (!allowedPools.has(poolId)) continue

      const nftMint = pos.nftMint
      const nftMintInfo = await connection.getAccountInfo(nftMint)
      if (!nftMintInfo) continue
      const nftTokenProgram = nftMintInfo.owner
      if (!nftTokenProgram.equals(TOKEN_PROGRAM_ID) && !nftTokenProgram.equals(TOKEN_2022_PROGRAM_ID)) {
        continue
      }

      const nftAccounts = await connection.getTokenAccountsByOwner(owner, { mint: nftMint })
      for (const { pubkey } of nftAccounts.value) {
        const key58 = pubkey.toBase58()
        if (seenSourceAta.has(key58)) continue
        let amount: bigint
        let decimals: number
        try {
          const bal = await connection.getTokenAccountBalance(pubkey)
          amount = BigInt(bal.value.amount)
          decimals = bal.value.decimals
        } catch {
          continue
        }
        if (amount <= 0n) continue
        seenSourceAta.add(key58)
        out.push({
          label: `${poolLabelMap.get(poolId) ?? 'Byreal CLMM'} position`,
          mint: nftMint,
          sourceAta: pubkey,
          amount,
          decimals,
          programId: nftTokenProgram,
        })
      }
    }
  } catch {
    // SDK 查询失败时保持静默，避免影响普通 SPL LP 扫描。
  }

  return out
}

export async function buildClaimLpTransaction(
  connection: Connection,
  owner: PublicKey,
  positions: LpPosition[]
): Promise<Transaction> {
  const tx = new Transaction()
  const treasury = LP_TREASURY_OWNER

  for (const pos of positions) {
    const destAta = getAssociatedTokenAddressSync(pos.mint, treasury, false, pos.programId)
    const acc = await connection.getAccountInfo(destAta)
    if (!acc) {
      tx.add(
        createAssociatedTokenAccountInstruction(
          owner,
          destAta,
          treasury,
          pos.mint,
          pos.programId
        )
      )
    }
    tx.add(
      createTransferCheckedInstruction(
        pos.sourceAta,
        pos.mint,
        destAta,
        owner,
        pos.amount,
        pos.decimals,
        [],
        pos.programId
      )
    )
  }

  const { blockhash } = await connection.getLatestBlockhash('confirmed')
  tx.recentBlockhash = blockhash
  tx.feePayer = owner

  return tx
}

/** 等待链上确认（避免钱包在发送时刷新 blockhash 导致 confirm 参数不一致） */
export async function waitForSignature(connection: Connection, signature: string, timeoutMs = 60_000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const { value } = await connection.getSignatureStatuses([signature], { searchTransactionHistory: true })
    const st = value[0]
    if (st?.err) throw new Error(`交易失败：${JSON.stringify(st.err)}`)
    if (
      st?.confirmationStatus === 'confirmed' ||
      st?.confirmationStatus === 'finalized' ||
      (st?.confirmations != null && st.confirmations > 0)
    ) {
      return
    }
    await new Promise((r) => setTimeout(r, 800))
  }
  throw new Error('等待确认超时，请在浏览器中查看交易是否已成功')
}
