import { PostTimeline } from '@components/PostTimeline'
import { TagBadge } from '@components/TagBadge'
import { createRoute } from 'honox/factory'
import { allPosts, allTagCounts } from '../lib/blog'

const RECENT_COUNT = 10

export default createRoute(async (c) => {
  return c.render(
    <>
      <section class='text-sub'>
        <h1 class='text-base-content font-medium mb-4'>Hi, I'm futabooo!!</h1>
        <p>
          株式会社10Xで働くソフトウェアエンジニアです。仕事ではコードを書くことを中心としてチームビルディングやプロセスの効率化を行っています。休日は家族と遊んだり、コードを書いたり、フットサルをしたりしています。
        </p>
      </section>

      <h2 class='text-sub font-medium mt-18 max-sm:mt-12 mb-6'>
        最近書いたもの
      </h2>
      <PostTimeline posts={allPosts.slice(0, RECENT_COUNT)} />
      <a
        href='/blog'
        class='inline-block mt-4 py-2 text-sm text-sub underline underline-offset-4 decoration-faint hover:text-base-content transition-colors'
      >
        すべての記事（{allPosts.length}）
      </a>

      <h2 class='text-sub font-medium mt-18 max-sm:mt-12 mb-4'>タグ</h2>
      <div class='flex flex-wrap gap-x-4 gap-y-1 text-sm text-sub'>
        {allTagCounts.map((tag) => (
          <TagBadge name={tag.name} count={tag.count} />
        ))}
      </div>
    </>,
    {
      title: 'futabooo.com',
      description: 'Home - futabooo.com',
    }
  )
})
