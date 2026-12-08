// 記事の日付は日本時間の暦日として扱う。
// new Date('2026/12/08') はビルド環境のタイムゾーンで解釈されるため使わない。
const TIME_ZONE = 'Asia/Tokyo'
const DATE_PATTERN = /^(\d{4})\/(\d{2})\/(\d{2})$/

// en-CA は YYYY-MM-DD 形式で出力される
const jstDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const jstDisplayFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

// 'YYYY/MM/DD' を日本時間 0 時の Date にする。形式違いや存在しない日付は undefined
export const parseJstDate = (value: string): Date | undefined => {
  const matched = value.match(DATE_PATTERN)
  if (!matched) return undefined
  const [, year, month, day] = matched
  const isoDate = `${year}-${month}-${day}`
  const date = new Date(`${isoDate}T00:00:00+09:00`)
  if (Number.isNaN(date.getTime())) return undefined
  // 2026/02/31 のような日付は繰り上がるので、元の日付に戻るかで弾く
  return toJstDateString(date) === isoDate ? date : undefined
}

// 日本時間での 'YYYY-MM-DD'
export const toJstDateString = (date: Date): string =>
  jstDateFormat.format(date)

// 日本時間での表示用 '2026年12月8日'
export const toJstDisplayString = (date: Date): string =>
  jstDisplayFormat.format(date)
