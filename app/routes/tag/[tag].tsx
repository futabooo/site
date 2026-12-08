import { BlogListItem } from '@components/BlogListItem'
import { ssgParams } from 'hono/ssg'
import { createRoute } from 'honox/factory'
import { allTags, getPostsByTag } from '../../lib/blog'

export default createRoute(
  ssgParams(async () => {
    const tags = allTags
    return tags.map((tag) => ({
      tag: tag,
    }))
  }),
  async (c) => {
    const tag = c.req.param('tag')
    if (!tag) return c.notFound()
    const posts = getPostsByTag(tag)
    // 存在しないタグを空の一覧で 200 にしない(soft 404 を防ぐ)
    if (posts.length === 0) return c.notFound()
    return c.render(
      <div>
        <h1 class='text-3xl font-bold mb-4'>#{tag}</h1>
        {posts.map((post) => (
          <BlogListItem post={post} />
        ))}
      </div>,
      {
        title: `Tag: ${tag} - futabooo.com`,
        description: `Tag: ${tag} - futabooo.com`,
      }
    )
  }
)
