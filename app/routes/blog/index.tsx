import { PostList } from '@components/PostList'
import { createRoute } from 'honox/factory'
import { allPosts } from '../../lib/blog'

export default createRoute(async (c) => {
  return c.render(
    <>
      <h1 class='text-sub font-medium mb-4'>
        すべての記事（{allPosts.length}）
      </h1>
      <PostList posts={allPosts} />
    </>,
    {
      title: 'Blog - futabooo.com',
      description: 'Blog - futabooo.com',
    }
  )
})
