import type { Child } from 'hono/jsx'
import {
  formatPeriod,
  formatTalkDate,
  groupTalksByYear,
  type Period,
  type Resume,
  SKILL_LEVEL_MAX,
  type SkillLevelValue,
} from '../../lib/resume'

interface Props {
  resume: Resume
}

const link =
  'underline underline-offset-4 decoration-faint hover:text-base-content transition-colors'

const Section = ({ title, children }: { title: string; children: Child }) => (
  <section>
    <h2 class='text-sub font-medium mt-18 mb-4'>{title}</h2>
    {children}
  </section>
)

const Tags = ({ tags }: { tags: string[] }) => (
  <p class='flex flex-wrap gap-x-3 text-xs text-faint'>
    {tags.map((tag) => (
      <span>{tag}</span>
    ))}
  </p>
)

// 年月を月の通し番号にする。帯の横位置の計算に使う
const toMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return y * 12 + (m - 1)
}

const nowMonth = () => {
  const d = new Date()
  return d.getFullYear() * 12 + d.getMonth()
}

// 2012年から今までを横軸にした経歴の帯。会社ごとの在籍期間を棒、登壇を点で描く
const CareerStrip = ({ resume }: Props) => {
  const periods = resume.experiences.flatMap((e) =>
    e.divisions.map((d) => d.period)
  )
  const start = Math.min(...periods.map((p) => toMonth(p.from)))
  const firstYear = Math.floor(start / 12)
  const from = firstYear * 12
  const to = nowMonth() + 1
  const pct = (month: number) => `${((month - from) / (to - from)) * 100}%`
  const span = (p: Period) => ({
    left: pct(toMonth(p.from)),
    width: `${(((p.to ? toMonth(p.to) + 1 : to) - toMonth(p.from)) / (to - from)) * 100}%`,
  })
  const lastYear = Math.floor((to - 1) / 12)
  const years = Array.from(
    { length: lastYear - firstYear + 1 },
    (_, i) => firstYear + i
  ).filter((y) => (y - firstYear) % 2 === 0)
  const rows = [...resume.experiences].reverse()

  return (
    <figure class='mt-12' aria-label='経歴の年表'>
      <div class='grid grid-cols-[72px_1fr] gap-y-2.5 text-xs'>
        {rows.map((exp) => {
          const current = exp.divisions.some((d) => !d.period.to)
          // 副業は線だけの棒にして、正社員の在籍と見分けられるようにする
          const barClass =
            exp.employment === '副業・業務委託'
              ? 'border border-sub'
              : `border-x border-base-100 ${current ? 'bg-base-content' : 'bg-faint'}`
          return (
            <>
              <span class='text-sub leading-[14px]'>
                {exp.company.replace('株式会社', '')}
              </span>
              <span class='relative h-[14px]'>
                {exp.divisions.map((d) => {
                  const s = span(d.period)
                  return (
                    <span
                      class={`absolute top-[4px] h-[6px] rounded-full ${barClass}`}
                      style={`left:${s.left};width:${s.width}`}
                      title={`${d.name ?? exp.company} ${formatPeriod(d.period)}`}
                    />
                  )
                })}
              </span>
            </>
          )
        })}
        <span class='text-sub leading-[14px]'>登壇</span>
        <span class='relative h-[14px]'>
          {resume.talks.map((t) => (
            <span
              class='absolute top-[4px] -ml-[3px] w-[6px] h-[6px] rounded-full border border-sub'
              style={`left:${pct(toMonth(t.date.slice(0, 7)))}`}
              title={`${t.date} ${t.title}`}
            />
          ))}
        </span>
        <span />
        <span class='relative h-5 mt-1 border-t border-line text-faint tabular-nums'>
          {years.map((y) => (
            <span
              class={`absolute top-1.5 -translate-x-1/2 first:translate-x-0 ${
                (y - firstYear) % 4 === 0 ? '' : 'max-sm:hidden'
              }`}
              style={`left:${pct(y * 12)}`}
            >
              {y}
            </span>
          ))}
        </span>
      </div>
    </figure>
  )
}

const Header = ({ resume }: Props) => (
  <header>
    <h1 class='text-[22px] font-semibold leading-[1.55] tracking-[.01em]'>
      {resume.profile.name}
    </h1>
    <p class='text-sub'>{resume.profile.nameEn}</p>
    <ul class='flex flex-wrap gap-x-5 gap-y-1 mt-5 text-sm text-sub'>
      {resume.profile.links
        .filter((l) => l.service !== 'Site')
        .map((l) => (
          <li>
            <a class={link} href={l.url}>
              {l.service}
            </a>
          </li>
        ))}
      <li class='sm:ml-auto'>
        <a class={link} href='/about/resume'>
          PDF版を開く
        </a>
      </li>
    </ul>
    <CareerStrip resume={resume} />
  </header>
)

const Experiences = ({ items }: { items: Resume['experiences'] }) => (
  <div>
    {items.map((exp) => (
      <section class='grid grid-cols-[64px_1fr] max-sm:grid-cols-1 py-4 border-t border-line first:border-t-0 first:pt-0'>
        <p class='text-sm text-faint pt-0.5 tabular-nums'>
          {exp.divisions.at(-1)?.period.from.slice(0, 4)}
        </p>
        <div>
          <h3 class='font-medium'>
            {exp.company}
            {exp.role && (
              <span class='ml-3 text-sm font-normal text-sub'>{exp.role}</span>
            )}
            <span class='ml-3 text-xs font-normal text-faint'>
              {exp.employment}
            </span>
          </h3>
          <div class='mt-2 space-y-4'>
            {exp.divisions.map((div) => (
              <div>
                <p class='flex flex-wrap items-baseline justify-between gap-x-4 text-sm'>
                  {div.name && <span>{div.name}</span>}
                  <span class='text-faint tabular-nums'>
                    {formatPeriod(div.period)}
                  </span>
                </p>
                {div.highlights.length > 0 && (
                  <ul class='mt-1 text-sm text-sub space-y-0.5'>
                    {div.highlights.map((h) => (
                      <li>{h}</li>
                    ))}
                  </ul>
                )}
                {div.tags.length > 0 && (
                  <div class='mt-1.5'>
                    <Tags tags={div.tags} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    ))}
  </div>
)

const Projects = ({ items }: { items: Resume['projects'] }) => (
  <div>
    {items.map((p) => (
      <article class='py-6 border-t border-line first:border-t-0 first:pt-0'>
        <div class='flex flex-wrap items-baseline justify-between gap-x-4'>
          <h3 class='font-medium'>
            {p.url ? (
              <a class={link} href={p.url}>
                {p.name}
              </a>
            ) : (
              p.name
            )}
          </h3>
          <span class='text-sm text-faint tabular-nums'>
            {formatPeriod(p.period)}
          </span>
        </div>
        <p class='text-sm text-sub'>
          {p.summary}（{p.category}）
        </p>
        <div class='mt-2 space-y-0.5'>
          <Tags tags={p.techs} />
          <p class='text-xs text-faint'>担当工程: {p.phases.join('、')}</p>
        </div>
        <div class='mt-4 space-y-3 text-sub'>
          {p.body.map((para) => (
            <p>{para}</p>
          ))}
        </div>
      </article>
    ))}
  </div>
)

const SideProjects = ({ items }: { items: Resume['sideProjects'] }) => (
  <ul class='space-y-1'>
    {items.map((p) => (
      <li>
        {p.url ? (
          <a class={link} href={p.url}>
            {p.name}
          </a>
        ) : (
          p.name
        )}
        <span class='ml-3 text-sm text-sub'>{p.summary}</span>
      </li>
    ))}
  </ul>
)

const Level = ({ level }: { level: SkillLevelValue }) => (
  <span
    class='flex gap-[3px]'
    role='img'
    aria-label={`${SKILL_LEVEL_MAX}段階中${level}`}
  >
    {[...Array(SKILL_LEVEL_MAX)].map((_, i) => (
      <span
        class={`block w-3 h-[3px] rounded-full ${
          i < level ? 'bg-base-content' : 'bg-line'
        }`}
      />
    ))}
  </span>
)

const Skills = ({ items }: { items: Resume['skills'] }) => (
  <ul class='grid sm:grid-cols-2 gap-x-12 gap-y-2 text-sm'>
    {items.map((s) => (
      <li class='flex items-center justify-between gap-4'>
        <span>{s.name}</span>
        <Level level={s.level} />
      </li>
    ))}
  </ul>
)

const Talks = ({ items }: { items: Resume['talks'] }) => (
  <div>
    {groupTalksByYear(items).map(({ year, items }) => (
      <section class='grid grid-cols-[64px_1fr] max-sm:grid-cols-1 py-3 border-t border-line first:border-t-0'>
        <h3 class='text-sm text-faint pt-1.5 tabular-nums font-normal'>
          {year}
        </h3>
        <ul>
          {items.map((t) => (
            <li class='-mx-3 px-3 py-1.5 rounded-lg transition-colors hover:bg-base-200'>
              <p class='leading-snug'>
                {t.slideUrl ? (
                  <a
                    class='hover:underline underline-offset-4'
                    href={t.slideUrl}
                  >
                    {t.title}
                  </a>
                ) : (
                  t.title
                )}
              </p>
              <p class='text-xs text-faint mt-1'>
                <span class='tabular-nums mr-2'>{formatTalkDate(t.date)}</span>
                {t.eventUrl ? (
                  <a
                    class='hover:text-base-content transition-colors'
                    href={t.eventUrl}
                  >
                    {t.event}
                  </a>
                ) : (
                  t.event
                )}
              </p>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </div>
)

export const ResumeWeb = ({ resume }: Props) => (
  <div class='pb-8'>
    <Header resume={resume} />
    <Section title='職務経歴'>
      <Experiences items={resume.experiences} />
    </Section>
    <Section title='プロジェクト'>
      <Projects items={resume.projects} />
    </Section>
    {resume.sideProjects.length > 0 && (
      <Section title='サイドプロジェクト'>
        <SideProjects items={resume.sideProjects} />
      </Section>
    )}
    <Section title='スキル'>
      <Skills items={resume.skills} />
    </Section>
    <Section title='登壇歴'>
      <Talks items={resume.talks} />
    </Section>
  </div>
)
