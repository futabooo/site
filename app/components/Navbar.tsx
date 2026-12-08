import type { Child } from 'hono/jsx'
import { IC_FUTABOOO, SITE_TITLE } from '../consts'

interface Props {
  pathName?: string
  children?: Child
}

const navItems = [
  { title: 'Blog', slug: '/blog' },
  { title: 'About', slug: '/about' },
]

// 記事・タグページでも Blog を現在地として扱う
const isCurrent = (pathName: string, slug: string) =>
  pathName === slug ||
  (slug === '/blog' &&
    (pathName.startsWith('/blog/') || pathName.startsWith('/tag/')))

export const Navbar = ({ pathName = '/', children }: Props) => (
  <header class='site-header relative z-10 flex items-center justify-between pt-14 pb-18 max-sm:pt-7 max-sm:pb-12'>
    <a href='/' class='flex items-center gap-2.5 font-medium'>
      <img
        src={`/${IC_FUTABOOO}`}
        width='28'
        height='28'
        alt=''
        class='w-7 h-7 rounded-full'
      />
      {SITE_TITLE}
    </a>
    <nav class='flex items-center gap-5 text-sm'>
      {navItems.map((item) => (
        <a
          href={item.slug}
          aria-current={isCurrent(pathName, item.slug) ? 'page' : undefined}
          class='text-sub hover:text-base-content aria-[current=page]:text-base-content transition-colors'
        >
          {item.title}
        </a>
      ))}
      {children}
    </nav>
  </header>
)
