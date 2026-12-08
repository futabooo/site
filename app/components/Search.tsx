export const Search = () => (
  <>
    <button id='search' class='btn btn-square btn-ghost swap' type='button'>
      <svg
        class='fill-current w-5 h-5'
        xmlns='http://www.w3.org/2000/svg'
        viewBox='0 0 24 20'
        title='Search'
        role='img'
        aria-label='Search'
      >
        <path d='M 10 2 C 5.5965257 2 2 5.5965291 2 10 C 2 14.403471 5.5965257 18 10 18 C 11.752132 18 13.370523 17.422074 14.691406 16.458984 L 19.845703 21.613281 A 1.250125 1.250125 0 1 0 21.613281 19.845703 L 16.458984 14.691406 C 17.422074 13.370523 18 11.75213 18 10 C 18 5.5965291 14.403474 2 10 2 z M 10 4.5 C 13.052375 4.5 15.5 6.947627 15.5 10 C 15.5 13.052373 13.052375 15.5 10 15.5 C 6.9476251 15.5 4.5 13.052373 4.5 10 C 4.5 6.947627 6.9476251 4.5 10 4.5 z'></path>
      </svg>
    </button>

    <dialog id='searchModal' class='modal'>
      <div class='modal-box'>
        <form method='dialog'>
          <button
            type='submit'
            class='btn btn-circle btn-ghost btn-xs absolute right-2 top-2'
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
      <form method='dialog' class='modal-backdrop'>
        <button type='submit'>close</button>
      </form>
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
