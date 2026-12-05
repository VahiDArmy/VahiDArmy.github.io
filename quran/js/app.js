// =============================================================
// RaiseMind SPA bootstrap — lazy-loaded heavy modules
// =============================================================
(function () {
  const np = document.getElementById('nprogress');
  const bar = np?.querySelector('.bar');
  let progressTimer = null;

  function showProgress() {
    if (!np || !bar) return;
    np.classList.add('visible');
    bar.style.width = '28%';
    clearTimeout(progressTimer);
    progressTimer = setTimeout(() => { bar.style.width = '68%'; }, 160);
  }
  function hideProgress() {
    if (!np || !bar) return;
    bar.style.width = '100%';
    setTimeout(() => {
      np.classList.remove('visible');
      bar.style.width = '0%';
    }, 260);
  }

  const viewWork = document.getElementById('view-work');
  const viewApp  = document.getElementById('app');

  function showWorkView() {
    if (viewWork) viewWork.hidden = false;
    if (viewApp)  viewApp.hidden = true;
  }
  function showAppView() {
    if (viewWork) viewWork.hidden = true;
    if (viewApp)  viewApp.hidden = false;
  }

  Router.setHooks({
    before: async () => { WordTranslate.close(); showProgress(); },
    after:  async () => { hideProgress(); },
  });

  let workBootstrapped = false;

  async function WorkRoute({ query }) {
    // The work page edits data, so it needs an account. Browsing does not.
    const session = await Auth.requireAuth();
    if (!session) return;

    showWorkView();

    // Load heavy Work modules only the first time this route is used
    if (!workBootstrapped) {
      try {
        await Lazy.ensureWork();
        workBootstrapped = true;
      } catch (e) {
        console.error('Work modules failed to load', e);
        UI?.toast?.('خطا در بارگذاری صفحهٔ کار');
        return;
      }
    }

    // Deep link: #/?surah=2&ayah=255
    const s = query.get('surah');
    const a = query.get('ayah');
    if (s && a && window.Work) {
      await window.Work.ready;
      await window.Work.goTo(s, a);
    }
  }

  function wrap(viewFn) {
    return async (ctx) => {
      showAppView();
      return viewFn(ctx);
    };
  }

  async function RelationsRoute(ctx) {
    showAppView();
    try {
      await Lazy.ensureRelations();
    } catch (e) {
      console.error('D3 failed to load', e);
    }
    return window.Views.Relations(ctx); // returns its cleanup function
  }

  Router.register('/', WorkRoute);
  Router.register('/work', WorkRoute);
  Router.register('/browse', wrap(window.Views.Browse));
  Router.register('/browse/:surah/:ayah', wrap(window.Views.Browse));
  Router.register('/tags', wrap(window.Views.Tags));
  Router.register('/tags/:tag', wrap(window.Views.Tags));
  Router.register('/relations', RelationsRoute);
  Router.register('/search', wrap(window.Views.Search));
  Router.register('/login', wrap(window.Views.Login));

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await Auth.signOut();
      Router.navigate('/login');
    });
  }

  Auth.getSession().then((s) => {
    if (logoutBtn) logoutBtn.hidden = !s;
  });
  if (typeof sb !== 'undefined') {
    sb.auth.onAuthStateChange((_event, session) => {
      if (logoutBtn) logoutBtn.hidden = !session;
    });
  }

  Router.interceptLinks();
  Router.init('#app');
})();
