export const name = 'shiliu-balance-check'
export const inject = ['tools']

export function apply(ctx) {
  console.log('SHILIU_PROBE_READY')
  const tool = 'mcp__shiliu_ai__get_account_balance'
  const timer = setInterval(async () => {
    if (!ctx.tools.get(tool)) return
    clearInterval(timer)
    console.log('SHILIU_REGISTERED')
    try {
      const batch = await ctx.tools.execute({
        calls: [{ type: 'tool-call', id: 'check', name: tool, arguments: '{}' }],
        signal: AbortSignal.timeout(30000),
      })
      const result = batch.results[0]?.result
      let data = result?.value
      for (const part of result?.content ?? []) {
        if (data?.billing || part.type !== 'text') continue
        try { data = JSON.parse(part.text) } catch { /* non-JSON message */ }
      }
      const ok = result?.isError === false && Number.isInteger(data?.data?.availableCredits) &&
        data.billing?.charged === false && data.billing?.consumed_credits === 0
      console.log(ok ? 'SHILIU_BALANCE_OK' : 'SHILIU_BALANCE_INVALID')
    } catch {
      console.log('SHILIU_BALANCE_FAILED')
    }
  }, 300)
  ctx.on('dispose', () => clearInterval(timer))
}
