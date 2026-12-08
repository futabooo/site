import type {} from 'hono'

type Head = {
  title?: string
  description?: string
  image?: string | URL
  canonicalURL?: URL
  // 検索結果に出さないページ(404 など)。canonical も出さない
  noindex?: boolean
}

declare module 'hono' {
  interface Env {
    Variables: {}
    Bindings: {
      // サイト全体の D1 データベース(likes テーブルにいいね数)
      DB: D1Database
      // いいね POST の加算量の制限
      LIKES_RATE_LIMITER: RateLimit
    }
  }
  interface ContextRenderer {
    // biome-ignore lint/style/useShorthandFunctionType: <explanation>
    (
      content: string | Promise<string>,
      head?: Head
    ): Response | Promise<Response>
  }
}
