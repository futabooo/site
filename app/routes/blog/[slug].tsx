import { BlogPost } from '@layouts/BlogPost'
import { ssgParams } from 'hono/ssg'
import { createRoute } from 'honox/factory'
import { SITE_URL } from '../../consts'
import { allPosts, getPostById } from '../../lib/blog'

export default createRoute(
  ssgParams(async () => {
    const posts = allPosts
    return posts.map((post) => ({
      slug: post.id,
    }))
  }),
  async (c) => {
    const slug = c.req.param('slug')
    if (!slug) return c.notFound()
    const post = getPostById(slug)
    if (!post) {
      c.status(404)
      return c.text('Not Found')
    }
    // マークダウン内の相対パスを絶対パスに変換
    // ./assets/image.png -> /blog/{slug}/assets/image.png
    const html = post.html.replace(
      /src="\.\/assets\/([^"]+)"/g,
      `src="/blog/${post.id}/assets/$1"`
    )
    const eyeCatchImg = post.data.eyeCatchImg?.replace(
      /^\.\/assets\//,
      `/blog/${post.id}/assets/`
    )
    const blogData = { ...post.data, eyeCatchImg }
    const url = new URL(new URL(c.req.url).pathname, SITE_URL)
    const ogImage = `/blog/${post.id}/ogp.png`
    // allPosts は新しい順なので、一つ後ろが古い記事、一つ前が新しい記事
    const index = allPosts.indexOf(post)
    const neighbor = (p?: (typeof allPosts)[number]) =>
      p && { id: p.id, title: p.data.title }
    return c.render(
      <BlogPost
        blogData={blogData}
        ogImage={ogImage}
        url={url}
        slug={post.id}
        html={html}
        older={neighbor(allPosts[index + 1])}
        newer={neighbor(allPosts[index - 1])}
      />,
      {
        title: `${post.data.title} - futabooo.com`,
        description: `${post.data.description} - futabooo.com`,
        image: eyeCatchImg ?? ogImage,
        canonicalURL: url,
      }
    )
  }
)
