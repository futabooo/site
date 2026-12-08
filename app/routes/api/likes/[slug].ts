import { createRoute } from 'honox/factory'
import { z } from 'zod'
import { getPostById } from '../../../lib/blog'

// 1リクエストで加算できる最大数(クライアントのデバウンス送信に合わせる)
const MAX_AMOUNT_PER_REQUEST = 50

const postBodySchema = z.object({
  amount: z.number().int().min(1).max(MAX_AMOUNT_PER_REQUEST),
})

// GET /api/likes/:slug -> { count }
export default createRoute(async (c) => {
  const slug = c.req.param('slug')
  if (!slug || !getPostById(slug)) {
    return c.json({ error: 'Not Found' }, 404)
  }
  try {
    const count = await c.env.DB.prepare(
      'SELECT count FROM likes WHERE slug = ?'
    )
      .bind(slug)
      .first<number>('count')
    return c.json({ count: count ?? 0 })
  } catch (error) {
    console.error('Failed to read likes', error)
    return c.json({ error: 'Service Unavailable' }, 503)
  }
})

// POST /api/likes/:slug body: { amount } -> { count }
export const POST = createRoute(async (c) => {
  const slug = c.req.param('slug')
  // 実在する記事のslugのみ受け付ける(任意の行の量産を防ぐ)
  if (!slug || !getPostById(slug)) {
    return c.json({ error: 'Not Found' }, 404)
  }

  // application/json 以外は CORS の単純リクエストとして他サイトから
  // プリフライトなしで送れてしまうので受け付けない
  const contentType = c.req.header('Content-Type') ?? ''
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return c.json({ error: 'Unsupported Media Type' }, 415)
  }

  const parsed = postBodySchema.safeParse(await c.req.json().catch(() => null))
  if (!parsed.success) {
    return c.json({ error: 'Invalid body' }, 400)
  }
  const { amount } = parsed.data

  // 同じIPから同じ記事への加算量を制限する(Cloudflareの拠点ごとの近似)
  const ip = c.req.header('CF-Connecting-IP') ?? 'unknown'
  const { success } = await c.env.LIKES_RATE_LIMITER.limit({
    key: `${ip}:${slug}`,
    delta: amount,
  })
  if (!success) {
    return c.json({ error: 'Too Many Requests' }, 429)
  }

  try {
    // 加算と結果の取得を1文で行う(D1はクエリを1つずつ処理するので加算が失われない)
    const count = await c.env.DB.prepare(
      `INSERT INTO likes (slug, count) VALUES (?, ?)
       ON CONFLICT(slug) DO UPDATE SET count = count + excluded.count
       RETURNING count`
    )
      .bind(slug, amount)
      .first<number>('count')
    return c.json({ count })
  } catch (error) {
    // 混雑(overloaded)や日次上限超過など。クライアントは5xxなら再送する
    console.error('Failed to add likes', error)
    return c.json({ error: 'Service Unavailable' }, 503)
  }
})
