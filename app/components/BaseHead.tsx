import { SITE_URL } from '../consts'

interface Props {
  title?: string
  description?: string
  image?: string | URL
  canonicalURL?: URL
  noindex?: boolean
}

const DEFAULT_IMAGE = new URL('/ogp.png', SITE_URL)

export const BaseHead = ({
  title = "futabooo's Blog",
  description = '',
  image = DEFAULT_IMAGE,
  canonicalURL,
  noindex = false,
}: Props) => {
  const imageURL = new URL(image, SITE_URL).toString()
  return (
    <>
      {/* Global Metadata */}
      <meta charset='utf-8' />
      <meta name='viewport' content='width=device-width,initial-scale=1' />
      <link rel='icon' type='image/x-icon' href='/favicon.ico' />
      <link
        rel='alternate'
        type='application/rss+xml'
        title='RSS Feed'
        href='/rss.xml'
      />
      <link rel='sitemap' type='application/xml' href='/sitemap.xml' />
      <meta name='generator' content='Hono' />

      {/* Canonical URL */}
      {canonicalURL && <link rel='canonical' href={canonicalURL.toString()} />}
      {noindex && <meta name='robots' content='noindex' />}

      {/* Primary Meta Tags */}
      <title>{title}</title>
      <meta name='title' content={title} />
      <meta name='description' content={description} />

      {/* Open Graph / Facebook */}
      <meta property='og:type' content='website' />
      {canonicalURL && (
        <meta property='og:url' content={canonicalURL.toString()} />
      )}
      <meta property='og:title' content={title} />
      <meta property='og:description' content={description} />
      <meta property='og:image' content={imageURL} />

      {/* Twitter */}
      <meta property='twitter:card' content='summary_large_image' />
      {canonicalURL && (
        <meta property='twitter:url' content={canonicalURL.toString()} />
      )}
      <meta property='twitter:title' content={title} />
      <meta property='twitter:description' content={description} />
      <meta property='twitter:image' content={imageURL} />

      {/* hatena */}
      <link rel='author' href='http://www.hatena.ne.jp/futabooo/' />

      {/* Global site tag (gtag.js) - Google Analytics */}
      {import.meta.env.PROD && (
        <>
          <script
            async
            src='https://www.googletagmanager.com/gtag/js?id=G-NCE9S2S68M'
          />
          <script
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', 'G-NCE9S2S68M');
              `,
            }}
          />
        </>
      )}
    </>
  )
}
