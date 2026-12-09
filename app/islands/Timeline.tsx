import { useEffect, useRef, useState } from 'hono/jsx'

export type TimelineItem = {
  slug: string
  title: string
  // タイトルと同じ説明は持たない
  description?: string
  // 表示用の日付(例: 2026年11月9日)と、区切りに使う年
  date: string
  year: string
}

type Props = {
  items: TimelineItem[]
}

type Entry =
  | { kind: 'year'; year: string }
  | { kind: 'post'; item: TimelineItem; no: number }
  | { kind: 'end' }

// 奥行き方向の間隔(px)と、正面とみなすカメラからの距離(px)
const Z = 420
const FOCUS = 260
// i 番目の要素が正面に来るスクロール位置
const scrollOf = (i: number) => Math.max(0, i * Z + 300 - FOCUS)
const SCROLL_KEY = 'timeline-scroll'

const toEntries = (items: TimelineItem[]): Entry[] => {
  const entries: Entry[] = []
  items.forEach((item, i) => {
    if (item.year !== items[i - 1]?.year) {
      entries.push({ kind: 'year', year: item.year })
    }
    entries.push({ kind: 'post', item, no: i + 1 })
  })
  entries.push({ kind: 'end' })
  return entries
}

// トップの奥行きタイムライン。サーバーでは何も描かず、ページ側の一覧がそのまま見える。
// ページ冒頭のスクリプトが html に timeline-3d を付けたとき(動きを減らす設定でない)だけ、
// 一覧を隠してこの 3D 表示に切り替える
export default function Timeline({ items }: Props) {
  const [on, setOn] = useState(false)
  const [spacer, setSpacer] = useState(0)
  const worldRef = useRef<HTMLDivElement>(null)
  const yearRef = useRef<HTMLElement>(null)
  const countRef = useRef<HTMLElement>(null)
  const barRef = useRef<HTMLElement>(null)
  const thumbRef = useRef<HTMLElement>(null)
  const scrubRef = useRef<HTMLDivElement>(null)
  const prevRef = useRef<HTMLButtonElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const entries = toEntries(items)

  useEffect(() => {
    const root = document.documentElement
    if (!root.classList.contains('timeline-3d')) return
    root.classList.add('timeline-ready')
    setSpacer(scrollOf(entries.length - 1) + window.innerHeight)
    setOn(true)
  }, [])

  useEffect(() => {
    const world = worldRef.current
    const scrub = scrubRef.current
    const prev = prevRef.current
    const next = nextRef.current
    if (!on || !world || !scrub || !prev || !next) return

    const els = Array.from(world.children) as HTMLElement[]
    const cards = els.map((el) => el.querySelector<HTMLElement>('.tl-card'))
    const intro = document.querySelector<HTMLElement>('.home-intro')
    const spread = Math.min(300, window.innerWidth * 0.22)
    const spreadY = Math.min(140, window.innerHeight * 0.14)
    const pos = els.map((_, i) => ({
      x: Math.sin(i * 1.7) * spread,
      y: Math.cos(i * 1.3) * spreadY,
      z: -i * Z - 300,
    }))
    els.forEach((el, i) => {
      el.style.transform = `translate3d(${pos[i].x}px,${pos[i].y}px,${pos[i].z}px)`
    })

    // 記事から「戻る」で来たときだけ、開いたカードの位置から再開する
    history.scrollRestoration = 'manual'
    const nav = performance.getEntriesByType('navigation')[0] as
      | PerformanceNavigationTiming
      | undefined
    const saved = Number(sessionStorage.getItem(SCROLL_KEY))
    sessionStorage.removeItem(SCROLL_KEY)
    if (nav?.type === 'back_forward' && saved > 0) window.scrollTo(0, saved)

    let cam = window.scrollY
    let camX = 0
    let camY = 0
    let mx = 0
    let my = 0
    let raf = 0
    let snapTimer: ReturnType<typeof setTimeout> | undefined
    let focused = -1
    let fly: { i: number } | null = null

    const nearest = () =>
      Math.min(
        els.length - 1,
        Math.max(0, Math.round((window.scrollY + FOCUS - 300) / Z))
      )
    const yearAt = (i: number) => {
      for (let k = i; k >= 0; k--) {
        const e = entries[k]
        if (e.kind === 'year') return e.year
        if (e.kind === 'post') return e.item.year
      }
      return items[0]?.year ?? ''
    }
    const countAt = (i: number) => {
      for (let k = i; k >= 0; k--) {
        const e = entries[k]
        if (e.kind === 'post') return e.no
      }
      return 1
    }

    const frame = () => {
      const target = fly ? -pos[fly.i].z - 120 : window.scrollY
      cam += (target - cam) * (fly ? 0.12 : 0.09)
      // カメラは正面の要素の方へ寄る。飛び込むときは真正面まで寄る
      const fp = pos[fly ? fly.i : Math.max(0, focused)]
      const pull = fly ? 1 : 0.7
      camX += (-fp.x * pull - camX) * 0.06
      camY += (-fp.y * pull - camY) * 0.06
      const tilt = fly ? '' : `rotateY(${mx * 6}deg) rotateX(${-my * 4}deg) `
      world.style.transform = `${tilt}translate3d(${camX}px,${camY}px,${cam}px)`

      // 開いた直後は自己紹介を読ませたいので、奥の要素は薄くしておく
      const fadeIn = 0.15 + 0.85 * Math.min(1, window.scrollY / 300)
      let best = Number.POSITIVE_INFINITY
      let f = 0
      els.forEach((el, i) => {
        // 0 に近いほど手前。カメラを通り過ぎる手前で消し、奥はゆっくり薄くする
        const d = pos[i].z + cam
        let o =
          d > -40
            ? 0
            : d > -200
              ? (-d - 40) / 160
              : Math.max(0, 1 + (d + 200) / (Z * 14))
        if (fly && i !== fly.i) o *= 0.15
        o *= fadeIn
        el.style.opacity = o.toFixed(3)
        el.style.pointerEvents = o > 0.5 ? 'auto' : 'none'
        if (Math.abs(d + FOCUS) < best) {
          best = Math.abs(d + FOCUS)
          f = i
        }
      })
      if (f !== focused && !fly) {
        cards[focused]?.classList.remove('is-focus')
        cards[f]?.classList.add('is-focus')
        focused = f
        if (yearRef.current) yearRef.current.textContent = yearAt(f)
        if (countRef.current) {
          countRef.current.textContent = `${countAt(f)} / ${items.length}`
        }
        prev.disabled = f === 0
        next.disabled = f === els.length - 1
      }
      const progress = Math.min(1, window.scrollY / scrollOf(els.length - 1))
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress})`
      }
      if (thumbRef.current) {
        thumbRef.current.style.left = `${progress * 100}%`
      }
      if (intro)
        intro.style.opacity = String(Math.max(0, 1 - window.scrollY / 300))
      raf = requestAnimationFrame(frame)
    }

    const open = (i: number, href: string) => {
      if (fly) return
      fly = { i }
      sessionStorage.setItem(SCROLL_KEY, String(scrollOf(i)))
      setTimeout(() => window.location.assign(href), 600)
    }
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a.tl-card')
      if (!a) return
      // 新しいタブで開く操作は演出を挟まずブラウザに任せる
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return
      }
      e.preventDefault()
      open(cards.indexOf(a), a.href)
    }
    const onScroll = () => {
      clearTimeout(snapTimer)
      if (fly) return
      snapTimer = setTimeout(() => {
        const t = scrollOf(nearest())
        if (Math.abs(window.scrollY - t) > 4) {
          window.scrollTo({ top: t, behavior: 'smooth' })
        }
      }, 180)
    }
    const step = (delta: number) =>
      window.scrollTo({
        top: scrollOf(Math.min(els.length - 1, Math.max(0, nearest() + delta))),
        behavior: 'smooth',
      })
    const onKey = (e: KeyboardEvent) => {
      if (fly || e.metaKey || e.ctrlKey || e.altKey) return
      // 検索モーダルなどが開いているときは奪わない
      if (document.querySelector('dialog[open]')) return
      const delta = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 }[e.key]
      if (delta) {
        e.preventDefault()
        step(delta)
      } else if (
        e.key === 'Enter' &&
        document.activeElement === document.body
      ) {
        const card = cards[focused]
        if (card instanceof HTMLAnchorElement) open(focused, card.href)
      }
    }
    // Tab でフォーカスが移ったら、その要素を正面まで運ぶ
    const onFocusIn = (e: FocusEvent) => {
      const i = els.findIndex((el) => el.contains(e.target as Node))
      if (i >= 0 && !fly) {
        window.scrollTo({ top: scrollOf(i), behavior: 'smooth' })
      }
    }
    // マウスや指で押したときはフォーカスを外す。残すと、そのあと ↑↓ キーを
    // 押したときにフォーカスの枠が出てしまう。キーボードで押したとき(detail 0)は残す
    const press = (e: MouseEvent, delta: number) => {
      if (e.detail > 0) (e.currentTarget as HTMLElement).blur()
      if (!fly) step(delta)
    }
    const onPrev = (e: MouseEvent) => press(e, -1)
    const onNext = (e: MouseEvent) => press(e, 1)
    // 進捗バーを押した位置・ドラッグした位置へそのまま移動する
    const scrubTo = (e: PointerEvent) => {
      const r = scrub.getBoundingClientRect()
      const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
      window.scrollTo(0, ratio * scrollOf(els.length - 1))
    }
    let dragging = false
    const onScrubDown = (e: PointerEvent) => {
      if (fly) return
      dragging = true
      scrub.setPointerCapture(e.pointerId)
      scrubTo(e)
    }
    const onScrubMove = (e: PointerEvent) => {
      if (dragging) scrubTo(e)
    }
    const onScrubUp = () => {
      dragging = false
    }
    const onMouse = (e: MouseEvent) => {
      mx = e.clientX / window.innerWidth - 0.5
      my = e.clientY / window.innerHeight - 0.5
    }
    // 戻る/進むのキャッシュから復帰したとき、飛び込み途中の状態を解く
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) fly = null
    }
    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) raf = requestAnimationFrame(frame)
    }

    world.addEventListener('click', onClick)
    world.addEventListener('focusin', onFocusIn)
    prev.addEventListener('click', onPrev)
    next.addEventListener('click', onNext)
    scrub.addEventListener('pointerdown', onScrubDown)
    scrub.addEventListener('pointermove', onScrubMove)
    scrub.addEventListener('pointerup', onScrubUp)
    scrub.addEventListener('pointercancel', onScrubUp)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousemove', onMouse)
    window.addEventListener('pageshow', onPageShow)
    document.addEventListener('visibilitychange', onVisibility)
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(snapTimer)
      world.removeEventListener('click', onClick)
      world.removeEventListener('focusin', onFocusIn)
      prev.removeEventListener('click', onPrev)
      next.removeEventListener('click', onNext)
      scrub.removeEventListener('pointerdown', onScrubDown)
      scrub.removeEventListener('pointermove', onScrubMove)
      scrub.removeEventListener('pointerup', onScrubUp)
      scrub.removeEventListener('pointercancel', onScrubUp)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousemove', onMouse)
      window.removeEventListener('pageshow', onPageShow)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [on])

  if (!on) return null

  return (
    <>
      <div class='tl-stage'>
        <div class='tl-world' ref={worldRef}>
          {entries.map((entry) => (
            <div class='tl-item'>
              {entry.kind === 'year' && (
                <div class='tl-year' aria-hidden='true'>
                  {entry.year}
                </div>
              )}
              {entry.kind === 'post' && (
                <a class='tl-card' href={`/blog/${entry.item.slug}`}>
                  <h2>{entry.item.title}</h2>
                  {entry.item.description && <p>{entry.item.description}</p>}
                  <span class='tl-meta'>
                    <time>{entry.item.date}</time>
                    <span class='tl-read' aria-hidden='true'>
                      記事を読む
                    </span>
                  </span>
                </a>
              )}
              {entry.kind === 'end' && (
                <div class='tl-end'>
                  <a href='/blog'>すべての記事を一覧で見る</a>
                  <span>
                    <a href='https://x.com/futabooo'>X</a>
                    <a href='https://github.com/futabooo'>GitHub</a>
                    <a href='/rss.xml'>RSS</a>
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div class='tl-hud'>
        <b ref={yearRef} aria-hidden='true'>
          {items[0]?.year}
        </b>
        {/* キーボードでは ↑↓ で同じ移動ができるので、バーはポインター専用 */}
        <div class='tl-scrub' ref={scrubRef} aria-hidden='true'>
          <span class='tl-bar'>
            <i ref={barRef} />
          </span>
          <span class='tl-thumb' ref={thumbRef} />
        </div>
        <div class='tl-hud-row'>
          <small ref={countRef} aria-hidden='true'>
            1 / {items.length}
          </small>
          <a href='/blog'>一覧で見る</a>
        </div>
      </div>
      <div class='tl-nav'>
        <button type='button' ref={prevRef} aria-label='前の記事へ' disabled>
          <svg viewBox='0 0 24 24' aria-hidden='true'>
            <path d='M6 15l6-6 6 6' />
          </svg>
        </button>
        <button type='button' ref={nextRef} aria-label='次の記事へ'>
          <svg viewBox='0 0 24 24' aria-hidden='true'>
            <path d='M6 9l6 6 6-6' />
          </svg>
        </button>
      </div>
      <div style={`height:${spacer}px`} aria-hidden='true' />
    </>
  )
}
