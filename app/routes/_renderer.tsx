import { BaseHead } from '@components/BaseHead'
import { Footer } from '@components/Footer'
import { Navbar } from '@components/Navbar'
import { Search } from '@components/Search'
import { ThemeChange, ThemeInitScript } from '@components/ThemeChange'
import { jsxRenderer } from 'hono/jsx-renderer'
import { Link, Script } from 'honox/server'
import { SITE_URL } from '../consts'

export default jsxRenderer(
  ({ children, title, description, image, canonicalURL, noindex }, c) => {
    const pathName = new URL(c.req.url).pathname
    // 指定がなければリクエストのパスを canonical にする。noindex のページには出さない
    const canonical = noindex
      ? undefined
      : (canonicalURL ?? new URL(pathName, SITE_URL))
    return (
      <html lang='ja'>
        <head>
          <BaseHead
            title={title}
            description={description}
            image={image}
            canonicalURL={canonical}
            noindex={noindex}
          />
          <ThemeInitScript />
          <Link href='/app/style.css' rel='stylesheet' />
          {/* asyncを付けるとHTML解析完了前にcreateClient()が実行され、
              ページ下部のislandを取りこぼすレースが起きるので付けない
              (type=moduleはデフォルトでdefer相当なので実行は解析完了後になる) */}
          <Script src='/app/client.ts' />
        </head>
        <body class='bg-base-100 text-base-content text-[15px] leading-[1.8]'>
          <div class='mx-auto max-w-[640px] px-6 min-h-screen flex flex-col'>
            <Navbar pathName={pathName}>
              <Search />
              <ThemeChange />
            </Navbar>
            <main class='flex-grow'>{children}</main>
            <Footer />
          </div>
        </body>
      </html>
    )
  }
)
