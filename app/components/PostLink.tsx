import type { BlogPost } from '../lib/blog'

interface Props {
  post: BlogPost
}

// 記事一覧のタイトルリンク。after で親の行(relative)全体に押せる範囲を広げる。
// 行の中にタグなど別のリンクを置くときは、relative を付けてこの上に重ねる。
// iOS では :active が効かないことがあるので、タップ時の色も合わせて指定する
export const PostLink = ({ post }: Props) => (
  <a
    href={`/blog/${post.id}`}
    data-post-link
    class="underline underline-offset-4 decoration-faint transition-colors group-hover:decoration-current active:decoration-current after:absolute after:inset-0 after:rounded-lg after:content-[''] [-webkit-tap-highlight-color:color-mix(in_srgb,var(--base-content)_8%,transparent)]"
  >
    {post.data.title}
  </a>
)
