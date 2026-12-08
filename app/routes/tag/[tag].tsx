import { PostList } from '@components/PostList'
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
      <>
        <h1 class='mb-4'>
          #{tag}
          <span class='ml-2 text-sm text-faint tabular-nums'>
            {posts.length} 本
          </span>
        </h1>
        <PostList posts={posts} />
      </>,
      {
        title: `Tag: ${tag} - futabooo.com`,
        description: `Tag: ${tag} - futabooo.com`,
      }
    )
  }
)
