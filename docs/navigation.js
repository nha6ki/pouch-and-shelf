// The shop and the standalone pages share one set of destinations.
(() => {
  const mobile = matchMedia('(max-width: 1020px)');
  const shopPages = ['shop', 'cart', 'orders', 'store'];
  const project = ['project', 'development'];
  const tools = ['orders', 'store', 'insights'];
  function savedCount() {
    try {
      const scope = JSON.parse(sessionStorage.getItem('ps-browser-v1'))?.cartScope;
      if (!scope) return 0;
      const cart = JSON.parse(sessionStorage.getItem('ps-cart:' + scope))?.cart || {};
      return Object.values(cart).reduce((sum, n) => sum + (Number.isInteger(n) && n > 0 && n <= 100 ? n : 0), 0);
    } catch { return 0; }
  }

  class SiteNavigation extends HTMLElement {
    static observedAttributes = ['data-page', 'data-lang', 'data-count'];

    connectedCallback() {
      this.setAttribute('role', 'banner');
      // Keep shared navigation outside the React root and both pricing language panels.
      this.footer = document.createElement('footer');
      this.footer.className = 'ps-footer';
      document.body.append(this.footer);
      this.render();
      this.events = new AbortController();
      const listen = (target, name, fn) => target.addEventListener(name, fn, {signal:this.events.signal});
      listen(this, 'click', e => {
        const toggle = e.target.closest('[aria-controls]');
        if (toggle) {
          const open = toggle.getAttribute('aria-expanded') !== 'true';
          this.close();
          if (open) {
            toggle.setAttribute('aria-expanded', 'true');
            this.dataset.open = toggle.dataset.toggle;
          }
        } else {
          const link = e.target.closest('a');
          if (!link && !e.target.closest('button')) return;
          this.close();
          if (e.target.closest('button.ps-language')) this.dispatchEvent(new Event('pslanguage'));
          if (link && link.href === location.href && !e.metaKey && !e.ctrlKey) window.scrollTo(0,0);
        }
      });
      listen(this.footer, 'click', e => {
        if (e.target.closest('.ps-top')) {
          this.querySelector('.ps-brand').focus({preventScroll:true});
          window.scrollTo(0,0);
        }
        const link = e.target.closest('a');
        if (link && link.href === location.href && !e.metaKey && !e.ctrlKey) window.scrollTo(0,0);
      });
      listen(document,'keydown', e => {
        if (e.key === 'Escape' && this.dataset.open) {
          const button = this.querySelector('[aria-expanded="true"]');
          this.close();
          button?.focus();
        }
      });
      const outside = e => {
        if (!this.dataset.open) return;
        const active = this.dataset.open === 'menu' ? this :
          this.querySelector('[aria-expanded="true"]')?.closest('.ps-group');
        if (!active?.contains(e.target)) this.close();
      };
      listen(document, 'pointerdown', outside);
      listen(document, 'focusin', outside);
      listen(mobile, 'change', () => this.close());
      listen(window, 'pageshow', () => {this.close(); this.count(); this.languageLink();});
      listen(window, 'hashchange', () => {this.close(); this.languageLink();});
    }

    disconnectedCallback() {
      this.events?.abort();
      this.footer?.remove();
      document.body.classList.remove('ps-ready');
    }
    attributeChangedCallback(key, prev, next) {
      if (!this.isConnected || !this.footer || prev === next) return;
      if (key === 'data-count') this.count();
      else this.render();
    }
    close() {
      delete this.dataset.open;
      this.querySelectorAll('[aria-expanded="true"]').forEach(el => el.setAttribute('aria-expanded','false'));
    }
    count() {
      const badge = this.querySelector('.ps-cart b');
      if (badge) badge.textContent = this.dataset.count ?? savedCount();
    }
    languageLink() {
      const a = this.querySelector('a.ps-language');
      if (!a) return;
      const hash = location.hash.slice(1);
      if (this.dataset.page === 'pricing') {
        const target = this.dataset.lang === 'ja' ? 'en' : 'ja';
        a.hash = hash.startsWith('range-') ? 'range-' + target : target;
      } else {
        a.hash = /^(sales|revision|history|panel|catalog|R\d\d|research|storefront|inventory|testing|android|release|six|faq|PS-[A-F])$/.test(hash) ? hash : '';
      }
    }
    render() {
      const {page, lang} = this.dataset;
      if (!lang || !page) return;
      const ja = lang === 'ja', other = ja ? 'en' : 'ja';
      const t = (j,e) => ja ? j : e;
      const shop = shopPages.includes(page);
      const home = shop ? '' : './?lang=' + lang;
      const routes = locale => ({
        guide: './guide-' + locale + '.html',
        research: locale === 'ja' ? './market-research.html' : './market-research-en.html',
        development: locale === 'ja' ? './development-ja.html' : './development.html',
        pricing: './launch-brief.html#' + locale,
        project: locale === 'ja' ? './project-ja.html' : './project.html',
        insights: './insights.html?lang=' + locale
      });
      const paths = routes(lang);
      const labels = {
        shop:t('商品一覧','Shop'), guide:t('選び方','Guide'), research:t('市場調査','Research'),
        pricing:t('品ぞろえと価格','Pricing'), project:t('制作事例','Case study'),
        development:t('開発工程','Development log'), faq:t('よくある質問','FAQ'),
        orders:t('注文履歴','Orders'), store:t('店舗管理','Store desk'), insights:t('アクセス・注文分析','Store insights')
      };
      paths.faq = paths.guide + '#faq';
      const urlFor = key => paths[key] || home + '#' + key;
      const current = key => page === key ? ' aria-current="page"' : '';
      const item = key => '<a href="' + urlFor(key) + '" data-testid="' +
        (key === 'guide' ? key : 'nav-' + key) + '"' + current(key) + '>' + labels[key] + '</a>';
      const group = (id,title,keys) => `
        <div class="ps-group">
          <button type="button" data-toggle="${id}" aria-controls="ps-${id}" aria-expanded="false" class="${keys.includes(page)?'ps-active':''}">${title}<i aria-hidden="true"></i></button>
          <div class="ps-pop" id="ps-${id}">${keys.map(item).join('')}</div>
        </div>`;
      const locale = shop || page === 'insights'
        ? '<button type="button" class="ps-language" lang="'+other+'">'+t('English','日本語')+'</button>'
        : '<a class="ps-language" lang="'+other+'" hreflang="'+other+'" href="'+routes(other)[page]+'">'+t('English','日本語')+'</a>';
      const focus = this.querySelector('.ps-language') === document.activeElement;
      this.close();
      this.innerHTML = `
        <div class="ps-bar">
          <a class="ps-brand" href="${home}#shop"><img src="./logo.svg" alt="Pouch &amp; Shelf" width="483" height="76"></a>
          <button class="ps-menu" type="button" data-toggle="menu" aria-label="${t('メニュー','Menu')}" aria-expanded="false" aria-controls="ps-links">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/><path d="M5 5l14 14M19 5L5 19"/></svg>
          </button>
          <nav id="ps-links" aria-label="${t('サイト内メニュー','Main navigation')}">
            ${['shop','guide','research','pricing'].map(item).join('')}
            ${group('project',t('制作・開発','Project'),project)}
            ${group('operations',t('注文・管理','Orders & tools'),tools)}
          </nav>
          <div class="ps-actions">
            ${locale}
            <a class="ps-cart" data-testid="nav-cart" href="${home}#cart"${current('cart')}>
              <svg viewBox="0 0 20 22" aria-hidden="true"><path d="M3 7h14l1 13H2zM6 9V5a4 4 0 0 1 8 0v4"/></svg>
              <span>${t('カート','Cart')}</span><b></b>
            </a>
          </div>
        </div>`;
      const column = (title, keys) => `
        <div class="ps-col"><strong>${title}</strong>
        ${keys.map(key => `<a href="${urlFor(key)}"${current(key)}>${labels[key]}</a>`).join('')}</div>`;
      const source = 'https://github.com/nha6ki/pouch-and-shelf';
      const portfolio = 'https://nha6ki.github.io/projects/pouch-and-shelf/';
      const next = page === 'pricing' ?
        `<a class="ps-next" href="${paths.research}#panel">${t('定番4商品の店舗比較を見る','Compare retail prices')} →</a>` : '';
      this.footer.innerHTML = `
        <div class="ps-foot-inner">
          <div class="ps-foot-grid">
            <div class="ps-foot-title">
              <a class="ps-foot-brand" href="${home}#shop"><img src="./logo.svg" alt="Pouch &amp; Shelf" width="483" height="76"></a>
              <p>${t('架空のキャットフード専門店です。実際の決済や配送はありません。','A fictional cat food shop. No payments or deliveries.')}</p>
              ${next}
            </div>
            ${column(t('お買い物','Shopping'),['shop','guide','faq'])}
            ${column(t('注文・管理','Orders & tools'),tools)}
            ${column(t('プロジェクト','Project'),['research','pricing',...project])}
          </div>
          <div class="ps-foot-base">
            <a href="${portfolio}">Haruki Niwa</a>
            <a href="${source}">GitHub</a>
            <button type="button" class="ps-top">${t('先頭へ','Back to top')} <span aria-hidden="true">↑</span></button>
          </div>
        </div>`;
      const note = this.footer.querySelector('.ps-foot-title p');
      if (page === 'project') {
        note.textContent = t('商品とAI生成のパッケージは架空です。実際の決済・配送はありません。操作はこのタブに保存されます。','Fictional products and AI-generated packaging. No payments or deliveries. Activity stays in this tab.');
        const tech = document.createElement('p');
        tech.className = 'ps-tech';
        tech.textContent = t('ローカル版はNext.jsとPostgreSQLを使い、AndroidアプリはKotlin、Room、WorkManagerで実装しました。','The local build uses Next.js, PostgreSQL and a Kotlin Android app with Room and WorkManager.');
        this.footer.querySelector('.ps-foot-base').before(tech);
      } else if (shop || page === 'insights') {
        note.textContent += t(' 閲覧・注文の集計はこのタブ内で行います。',' Views and orders are tallied in this tab.');
      }
      this.footer.lang = lang;
      document.body.classList.add('ps-ready');
      if (page === 'guide') {
        const params = new URLSearchParams(location.search);
        for (const a of [...this.querySelectorAll('a'), ...this.footer.querySelectorAll('a[href^="./"]')]) {
          const url = new URL(a.href);
          for (const key of ['utm_source','utm_campaign','utm_medium']) {
            const value = params.get(key);
            if (['social','email','organic_social','guide','trio'].includes(value)) url.searchParams.set(key,value);
          }
          a.href = url.href;
        }
      }
      this.languageLink();
      this.count();
      if (focus) this.querySelector('.ps-language').focus({preventScroll:true});
    }
  }
  customElements.define('ps-navigation', SiteNavigation);
})();
