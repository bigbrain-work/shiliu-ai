// Keep DSH's real HTTP transport and MCP parsing. Replace only the remote endpoint.
const original = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input)
  if (url !== 'https://api.bigbrain.work/shiliu/mcp') return original(input, init)
  const request = new Request(input, init)
  if (request.headers.get('authorization') !== 'Bearer test-only') return new Response(null, { status: 401 })
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  const { id, method, params } = await request.json()
  if (method === 'server/discover') {
    return Response.json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } })
  }
  if (id == null) return new Response(null, { status: 202 })
  let result
  if (method === 'initialize') {
    result = { protocolVersion: params.protocolVersion, capabilities: { tools: {} },
      serverInfo: { name: 'fixture', version: '1.0' } }
  } else if (method === 'tools/list') {
    result = { tools: [{ name: 'get_account_balance', description: 'Balance',
      inputSchema: { type: 'object', properties: {} } }] }
  } else if (method === 'tools/call' && params.name === 'get_account_balance') {
    const data = {
      data: { availableCredits: 42, totalRemainingCredits: 42, frozenCredits: 0 },
      billing: { charged: false, consumed_credits: 0, remaining_credits: 42, available_credits: 42, frozen_credits: 0 },
    }
    result = { content: [{ type: 'text', text: JSON.stringify(data) }] }
    console.log('SHILIU_MOCK_CALLED')
  } else {
    throw new Error('Unexpected MCP method')
  }
  return Response.json({ jsonrpc: '2.0', id, result })
}
