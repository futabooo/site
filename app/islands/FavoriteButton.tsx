import { useEffect, useRef, useState } from 'hono/jsx'

// 1人(=1ブラウザ)あたりの拍手上限
const LIMIT = 50
// 連打をまとめてサーバーへ送るまでの待ち時間(ms)
const DEBOUNCE = 800
// 送信失敗(ネットワークエラー・5xx・429)時の再送待ち。失敗が続くたびに倍にする
const RETRY_DELAY = 2000
const MAX_RETRY_DELAY = 60000

type Props = {
  slug: string
}

const storageKey = (slug: string) => `claps:${slug}`

// localStorageはサイトデータを拒否している環境などで例外を投げる。
// 使えないときはnullを返し、上限はこのページ表示中のメモリ上の値だけで判定する
const readStoredClaps = (slug: string): number | null => {
  try {
    const stored = Number.parseInt(
      localStorage.getItem(storageKey(slug)) ?? '0',
      10
    )
    return Number.isFinite(stored) ? Math.min(Math.max(stored, 0), LIMIT) : 0
  } catch {
    return null
  }
}

const writeStoredClaps = (slug: string, claps: number) => {
  try {
    localStorage.setItem(storageKey(slug), String(claps))
  } catch {
    // 保存できなくても拍手自体は数えて送る
  }
}

// note風の拍手ボタン。何度でも押せてカウントが増えるが、
// 1ブラウザあたり最大LIMIT回まで(localStorageで管理するソフト制御)。
export default function FavoriteButton({ slug }: Props) {
  // サーバーから受け取った総数の最大値。未取得の間はnull。
  // サーバーの総数は増える一方なので、応答が順不同で届いても最大値を採れば巻き戻らない
  const [serverCount, setServerCount] = useState<number | null>(null)
  // サーバーにまだ反映が確認できていない拍手数(未送信 + 送信中)。表示用
  const [unconfirmed, setUnconfirmed] = useState(0)
  // このブラウザでの拍手済み回数(0..LIMIT)
  const [myClaps, setMyClaps] = useState(0)

  // 連打中のロジック用にrefで最新値を保持(stale closure回避)
  const myClapsRef = useRef(0)
  const unsentRef = useRef(0)
  const inFlightRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryDelayRef = useRef(RETRY_DELAY)
  const iconRef = useRef<SVGSVGElement>(null)
  const plusRef = useRef<HTMLSpanElement>(null)

  const url = `/api/likes/${slug}`

  const receiveServerCount = (count: number) =>
    setServerCount((prev) => (prev === null ? count : Math.max(prev, count)))

  const syncUnconfirmed = () =>
    setUnconfirmed(unsentRef.current + inFlightRef.current)

  const scheduleFlush = (delay: number) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(flush, delay)
  }

  // 送信中の分を未送信に戻して、間を空けて再送する
  const requeue = (amount: number) => {
    inFlightRef.current -= amount
    unsentRef.current += amount
    syncUnconfirmed()
    scheduleFlush(retryDelayRef.current)
    retryDelayRef.current = Math.min(retryDelayRef.current * 2, MAX_RETRY_DELAY)
  }

  // 未送信の加算分をまとめてPOST
  const flush = async () => {
    timerRef.current = null
    const amount = unsentRef.current
    if (amount <= 0) return
    unsentRef.current = 0
    inFlightRef.current += amount

    let res: Response
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount }),
      })
    } catch {
      requeue(amount)
      return
    }

    // 429(加算量の制限)は時間を置けば通るので5xxと同じく再送する
    if (res.status >= 500 || res.status === 429) {
      requeue(amount)
      return
    }
    // 2xxはサーバーに反映済み。4xx(存在しない記事・不正な値)は再送しても通らないので捨てる
    inFlightRef.current -= amount
    if (res.ok) {
      retryDelayRef.current = RETRY_DELAY
      const data = (await res.json().catch(() => null)) as {
        count?: unknown
      } | null
      if (typeof data?.count === 'number') receiveServerCount(data.count)
    }
    syncUnconfirmed()
  }

  // マウント時: 総数取得とローカルの拍手済み回数の復元
  useEffect(() => {
    let active = true
    fetch(url)
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ count?: unknown }>)
          : Promise.reject(res.status)
      )
      .then((data) => {
        if (active && typeof data.count === 'number') {
          receiveServerCount(data.count)
        }
      })
      .catch(() => {
        // 取得できなければ未取得表示(–)のままにする
      })

    const restored = readStoredClaps(slug) ?? 0
    myClapsRef.current = restored
    setMyClaps(restored)

    return () => {
      active = false
    }
  }, [slug])

  // 離脱時(タブを閉じる・遷移・バックグラウンド化)に未送信分を取りこぼさないよう送る
  useEffect(() => {
    const sendOnLeave = () => {
      const amount = unsentRef.current
      if (amount <= 0) return
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      const body = JSON.stringify({ amount })
      const queued =
        typeof navigator.sendBeacon === 'function' &&
        navigator.sendBeacon(
          url,
          new Blob([body], { type: 'application/json' })
        )
      if (!queued) {
        fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        }).catch(() => {})
      }
      unsentRef.current = 0
      // 応答は受け取れないので、送った分は反映済みとして扱う
      setServerCount((prev) => (prev === null ? null : prev + amount))
      syncUnconfirmed()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') sendOnLeave()
    }
    window.addEventListener('pagehide', sendOnLeave)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', sendOnLeave)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [slug])

  // 別タブでの拍手を反映する(古い値のタブが上書きして上限を超えないように)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== storageKey(slug)) return
      const stored = readStoredClaps(slug) ?? 0
      if (stored > myClapsRef.current) {
        myClapsRef.current = stored
        setMyClaps(stored)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [slug])

  const reachedLimit = myClaps >= LIMIT

  const handleClick = () => {
    // 別タブで増えている可能性があるので、押すたびに保存値を読み直す
    const current = Math.max(myClapsRef.current, readStoredClaps(slug) ?? 0)
    myClapsRef.current = current
    if (current >= LIMIT) {
      setMyClaps(current)
      return
    }
    myClapsRef.current = current + 1
    setMyClaps(myClapsRef.current)
    writeStoredClaps(slug, myClapsRef.current)

    unsentRef.current += 1
    syncUnconfirmed()
    scheduleFlush(DEBOUNCE)
    playClapEffect()
  }

  // 押した手応えとして、ハートを一瞬ふくらませて「+1」を浮かせる
  const playClapEffect = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    iconRef.current?.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.35)' },
        { transform: 'scale(1)' },
      ],
      { duration: 300, easing: 'ease-out' }
    )
    plusRef.current?.animate(
      [
        { opacity: 0, transform: 'translate(-50%, 0)' },
        { opacity: 1, transform: 'translate(-50%, -10px)', offset: 0.3 },
        { opacity: 0, transform: 'translate(-50%, -24px)' },
      ],
      { duration: 700, easing: 'ease-out' }
    )
  }

  const clapped = myClaps > 0

  return (
    <button
      type='button'
      onClick={handleClick}
      disabled={reachedLimit}
      aria-label='この記事にいいねする'
      title={reachedLimit ? 'ありがとうございます！' : 'この記事にいいねする'}
      class='relative flex h-11 items-center gap-2 rounded-full border border-base-300 bg-base-200 px-5 text-base-content transition enabled:hover:border-faint motion-safe:enabled:active:scale-95 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content'
    >
      <span
        ref={plusRef}
        class='pointer-events-none absolute left-1/2 -top-5 text-sm font-medium text-sub opacity-0'
        aria-hidden='true'
      >
        +1
      </span>
      <svg
        ref={iconRef}
        xmlns='http://www.w3.org/2000/svg'
        viewBox='0 0 24 24'
        class={`w-5 h-5 transition-colors ${clapped ? 'text-accent' : ''}`}
        fill={clapped ? 'currentColor' : 'none'}
        stroke='currentColor'
        stroke-width='2'
        stroke-linecap='round'
        stroke-linejoin='round'
        aria-hidden='true'
      >
        <title>いいね</title>
        <path d='M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z' />
      </svg>
      <span>いいね</span>
      <span class='tabular-nums text-sub'>
        {serverCount === null ? '–' : serverCount + unconfirmed}
      </span>
    </button>
  )
}
