export const Search = () => (
  <>
    <button
      id='search'
      class='text-sub hover:text-base-content transition-colors'
      type='button'
      aria-label='記事を検索'
    >
      <svg
        class='w-[18px] h-[18px]'
        xmlns='http://www.w3.org/2000/svg'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        stroke-width='2'
        stroke-linecap='round'
        aria-hidden='true'
      >
        <circle cx='11' cy='11' r='7' />
        <path d='m20 20-3.5-3.5' />
      </svg>
    </button>

    <dialog
      id='searchModal'
      class='m-auto w-11/12 max-w-lg max-h-[calc(100vh-5em)] rounded-xl bg-base-100 text-base-content shadow-2xl backdrop:bg-black/40'
    >
      {/* 余白も含めて箱の中身で埋め、dialog 自身へのクリックを背景のクリックとみなせるようにする */}
      <div class='relative p-6'>
        <form method='dialog'>
          <button
            type='submit'
            class='absolute right-2 top-2 grid place-items-center w-6 h-6 rounded-full text-sub hover:text-base-content hover:bg-base-200 transition-colors'
          >
            <svg
              xmlns='http://www.w3.org/2000/svg'
              class='fill-current h-4 w-4'
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
              title='Close'
              role='img'
              aria-label='Close'
            >
              <path
                stroke-linecap='round'
                stroke-linejoin='round'
                stroke-width='2'
                d='M6 18L18 6M6 6l12 12'
              ></path>
            </svg>
          </button>
        </form>
        <div id='search-box' class='mt-4 mb-2'></div>
      </div>
    </dialog>

    <script dangerouslySetInnerHTML={{ __html: searchScript }} />
  </>
)

// pagefind UI (gzip で約 32KB) は全ページで読まず、初めて検索を開いたときに読み込む
const searchScript = `
  (function() {
    var searchBtn = document.getElementById("search");
    var searchModal = document.getElementById("searchModal");
    if (!searchBtn || !searchModal) return;

    var loading = null;
    var initialized = false;

    function loadPagefindUI() {
      if (loading) return loading;
      loading = new Promise(function(resolve, reject) {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "/pagefind/pagefind-ui.css";
        document.head.appendChild(link);
        var script = document.createElement("script");
        script.src = "/pagefind/pagefind-ui.js";
        script.onload = resolve;
        script.onerror = function() {
          // 次に開いたときに読み込みをやり直す
          loading = null;
          link.remove();
          script.remove();
          reject();
        };
        document.head.appendChild(script);
      });
      return loading;
    }

    function focusInput() {
      var input = searchModal.querySelector("#search-box input");
      if (input) input.focus();
    }

    // 箱の外(::backdrop)をクリックしたときだけ、イベントの対象が dialog 自身になる
    searchModal.addEventListener("click", function(e) {
      if (e.target === searchModal) searchModal.close();
    });

    searchBtn.addEventListener("click", function() {
      searchModal.showModal();
      loadPagefindUI().then(function() {
        if (!initialized) {
          new PagefindUI({
            element: "#search-box",
            processResult: function(result) {
              // .html拡張子を除去
              result.url = result.url.replace(/\\.html$/, "");
              return result;
            }
          });
          initialized = true;
        }
        focusInput();
      }).catch(function() {});
    });
  })();
`
