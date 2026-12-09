export const ThemeChange = () => (
  <>
    <button
      id='themeChange'
      class='swap swap-rotate text-sub hover:text-base-content transition-colors'
      type='button'
      aria-label='テーマを切り替え'
    >
      <svg
        class='swap-off w-[18px] h-[18px]'
        xmlns='http://www.w3.org/2000/svg'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        stroke-width='2'
        stroke-linecap='round'
        aria-hidden='true'
      >
        <circle cx='12' cy='12' r='4' />
        <path d='M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' />
      </svg>
      <svg
        class='swap-on w-[18px] h-[18px]'
        xmlns='http://www.w3.org/2000/svg'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        stroke-width='2'
        stroke-linecap='round'
        stroke-linejoin='round'
        aria-hidden='true'
      >
        <path d='M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' />
      </svg>
    </button>
    <script dangerouslySetInnerHTML={{ __html: themeScript }} />
  </>
)

// テーマの適用は描画前に済ませたいので <head> で実行する。
// 保存がなければ OS の設定に従う(初回に保存しないので、OS 側の変更にも追従する)。
// 旧テーマ名(winter / night)で保存されている値も読み替える
const themeInitScript = `
(function() {
  var theme = null;
  try { theme = localStorage.getItem('theme'); } catch (e) {}
  if (theme === 'winter') theme = 'light';
  if (theme === 'night') theme = 'dark';
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();
`

export const ThemeInitScript = () => (
  <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
)

// ボタンの直後に置くので、DOMContentLoaded を待たずにボタンを取得できる
const themeScript = `
(function() {
  var btn = document.getElementById('themeChange');
  if (!btn) return;
  var root = document.documentElement;
  btn.classList.toggle('swap-active', root.getAttribute('data-theme') === 'dark');

  btn.addEventListener('click', function() {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    btn.classList.toggle('swap-active', next === 'dark');
  });
})();
`
