# Billing behavior

## 购买能量点

用户询问充值方式时，先给出[石榴 AI 官网](https://www.bigbrain.work/shiliuai/)。用连接石榴 AI MCP 时的同一账号登录，点数才会充到当前连接的账号。进入「能量商店」，选好套餐后点击「立即购买」，用微信扫码付款。

当前连接同时提供以下两个工具时，也告诉用户可以直接在对话里购买。两个工具均不消耗能量点，付款需要用户本人在微信确认。

1. 用户想看价格或选套餐时，无参数调用 `list_recharge_plans`。按返回顺序列出套餐名称、人民币售价和到账能量点，保留每档对应的 `plan_id`。用户只问价格时，到这里结束。
2. 用户明确选定套餐并要求购买后，调用 `create_recharge_order`，只传所选套餐的 `plan_id`。订单归属当前连接的石榴 AI 账号。选择有歧义时先问清具体套餐。
3. 展示订单号 `order_no`、应付金额 `amount`（元）、到账点数 `credits` 和有效期 `expires_at`。展示 MCP 返回的二维码图片，同时原样提供本单官网收银台链接 `checkout_url`，保留 `#` 及其后面的完整内容。两种入口对应同一笔订单，任选一种扫码付款即可。客户端无法显示图片时，请用户打开该链接扫码。
4. 建单后告知用户订单待支付，支付和到账结果以收银台显示为准。每次调用都会创建新订单，超时时向用户说明情况，避免自动重试。用户明确说“再发一下付款码”时，用同一 `plan_id` 重新下单并展示新订单。

## Usage charges

Pricing can change. Do not hardcode point rates from this file or from memory.

- Use the live tool description, product information returned by the service, or a dedicated balance/billing tool as the current source of truth.
- If the user asks for a potentially expensive batch, estimate only when the live service exposes enough information. Otherwise say that the exact charge is determined by the service.
- Do not call a paid data or media tool merely to test whether it works. Use CLI health checks and `tools/list` for non-billable diagnostics.
- For per-item tools, avoid requesting duplicate records and stop pagination at the requested count.
- Reuse complete paid results that remain accessible. If a result was lost, truncated, or cannot be read in the current client, explain that repeating the query may charge again and obtain the user's approval first.
- A page may contain more records than are displayed. State the retrieved and displayed counts, preserve undisplayed paid records when possible, and do not query the same page again merely to show them.
- For time-based media tools, do not submit multiple versions without the user's approval.
- After a disputed charge, preserve the task ID, tool name, timestamps, billable units, and returned error. Do not expose credentials in the diagnostic report.
