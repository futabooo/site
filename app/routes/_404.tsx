import type { NotFoundHandler } from 'hono'

const handler: NotFoundHandler = (c) => {
  c.status(404)
  return c.render(
    <section>
      <h1 class='font-medium mb-2'>ページが見つかりません</h1>
      <p class='text-sub'>
        URL が変わったか、削除された可能性があります。
        <a
          href='/blog'
          class='underline underline-offset-4 decoration-faint hover:text-base-content transition-colors'
        >
          記事の一覧
        </a>
        から探してください。
      </p>
    </section>,
    {
      title: '404 Not Found - futabooo.com',
      noindex: true,
    }
  )
}

export default handler
