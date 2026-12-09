import { SITE_AUTHOR } from '../consts'

const today = new Date()

const links = [
  { label: 'X', href: `https://x.com/${SITE_AUTHOR}` },
  { label: 'GitHub', href: `https://github.com/${SITE_AUTHOR}` },
  { label: 'RSS', href: '/rss.xml' },
]

export const Footer = () => (
  <footer class='site-footer flex justify-between gap-4 pt-24 pb-30 text-[13px] text-faint'>
    <span>
      &copy; {today.getFullYear()} {SITE_AUTHOR}　Powered by{' '}
      <a
        href='https://hono.dev/'
        class='hover:text-base-content transition-colors'
      >
        Hono
      </a>
    </span>
    <span class='flex gap-4'>
      {links.map((link) => (
        <a
          href={link.href}
          class='text-sub hover:text-base-content transition-colors'
        >
          {link.label}
        </a>
      ))}
    </span>
  </footer>
)
