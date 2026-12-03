// The shop and the standalone pages share one set of destinations.
(() => {
  const mobile = matchMedia('(max-width: 1020px)');
  const shopPages = ['shop', 'cart', 'orders', 'store'];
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
      listen(document,'keydown', e => {
        if (e.key === 'Escape' && this.dataset.open) {
          const button = this.querySelector('[aria-expanded="true"]');
          this.close();
          button?.focus();
        }
      });
      const outside = e => { if (!this.contains(e.target)) this.close(); };
      listen(document, 'pointerdown', outside);
      listen(document, 'focusin', outside);
      listen(mobile, 'change', () => this.close());
      listen(window, 'pageshow', () => {this.close(); this.count(); this.languageLink();});
      listen(window, 'hashchange', () => {this.close(); this.languageLink();});
    }

    disconnectedCallback() { this.events?.abort(); }
    attributeChangedCallback(key, prev, next) {
      if (!this.isConnected || prev === next) return;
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
        shop:t('商品一覧','Shop'), guide:t('選び方','Guide'), research:t('市場調査','Market research'),
        pricing:t('品ぞろえと価格','Pricing'), project:t('制作事例','Case study'),
        orders:t('注文履歴','Orders'), store:t('店舗管理','Store desk'), insights:t('アクセス・注文分析','Store insights')
      };
      const current = key => page === key ? ' aria-current="page"' : '';
      const item = key => '<a href="' + (paths[key] || home + '#' + key) + '" data-testid="' +
        (key === 'guide' ? key : 'nav-' + key) + '"' + current(key) + '>' + labels[key] + '</a>';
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
            ${['shop','guide','research','pricing','project'].map(item).join('')}
            <div class="ps-tools">
              <button type="button" data-toggle="tools" aria-controls="ps-operations" aria-expanded="false" class="${tools.includes(page)?'ps-active':''}">${t('注文・管理','Orders & tools')}<i aria-hidden="true"></i></button>
              <div id="ps-operations">${tools.map(item).join('')}</div>
            </div>
          </nav>
          <div class="ps-actions">
            ${locale}
            <a class="ps-cart" data-testid="nav-cart" href="${home}#cart"${current('cart')}>
              <svg viewBox="0 0 20 22" aria-hidden="true"><path d="M3 7h14l1 13H2zM6 9V5a4 4 0 0 1 8 0v4"/></svg>
              <span>${t('カート','Cart')}</span><b></b>
            </a>
          </div>
        </div>`;
      if (page === 'guide') {
        const params = new URLSearchParams(location.search);
        for (const a of this.querySelectorAll('a')) {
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
