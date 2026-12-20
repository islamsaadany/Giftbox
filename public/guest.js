(function () {
  const { shrink, shopBtn, gift, logo, esc, money, $, api, problem, open, close, busy } = WB;
  const slug = location.pathname.split('/')[2] || '';
  const app = $('app'), hdr = $('hdr');
  let list = null, sort = 'az'; // 'az' | 'za' | 'low' | 'high'

  const priceLine = it => it.price === null ? '' : it.each ? `${money(it.price)} <span class="each">each</span>` : money(it.price);
  const pic = it => `<div class="pic">${it.photo ? `<img src="${esc(it.photo)}" alt="" loading="lazy">` : gift}${it.weBuy ? '<span class="webuy">We\'ll buy it</span>' : ''}${it.left > 1 ? `<span class="qty">${it.left} still needed</span>` : ''}</div>`;
  // "We'll buy it" gifts: the guest transfers the price with the list's InstaPay link
  /* After paying, the guest uploads a screenshot of the transfer. The button holds a file picker;
     the picture is resized (keeping the text readable) and attached to their reservation. */
  const proofBtn = id => `<div class="proof" data-proof="${id}"><label class="btn">Upload payment screenshot<input type="file" accept="image/*" hidden></label><span class="hint" role="status"></span></div>`;
  function bindProof(root, mobile) {
    root.querySelectorAll('[data-proof]').forEach(box => {
      const input = box.querySelector('input'), st = box.querySelector('.hint'), lbl = box.querySelector('label');
      input.onchange = async () => {
        const f = input.files[0]; input.value = '';
        if (!f || lbl.classList.contains('busy')) return;
        lbl.classList.add('busy'); st.textContent = 'Sending…';
        try {
          const photo = await shrink(f, 1400, .8);
          await api('POST', `/api/l/${encodeURIComponent(slug)}/items/${box.dataset.proof}/proof`, { mobile, photo });
          box.innerHTML = '<span class="proof-ok">✓ Screenshot sent. Thank you!</span>';
        } catch (x) {
          st.textContent = x.code === 'not_found' ? 'A screenshot was already sent for this gift.'
            : x.code === 'photo_too_big' || x.code === 'bad_photo' || !x.code ? 'That picture couldn’t be sent. Try another one.' : problem(x);
        } finally { lbl.classList.remove('busy'); }
      };
    });
  }
  const payBtn = (link, amount) => link ? `<a class="btn primary" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Pay ${money(amount)} via InstaPay</a>` : '';
  // With no InstaPay link on the list there is nothing to tap, so tell the guest why and what to do instead
  const warnIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>';
  const noPayLink = amount => `<div class="pay-warn" role="status">${warnIcon}<div><b>Payment details aren’t ready yet</b>The list owner hasn’t added their InstaPay link. Please contact them to pay ${money(amount)}, then come back and upload a screenshot.</div></div>`;
  const payOrWarn = (link, amount) => link ? payBtn(link, amount) : noPayLink(amount);

  /* The header is one pink box fixed at the top. It starts tall (icon, "Wishbox", list name, message) and is
     squeezed by exactly as much as the page has been scrolled, until it is the slim bar (icon, name, gifts left).
     A spacer in the page keeps the room the tall header takes, so nothing else moves while it changes. */
  const SLIM = 50; // height of the pink box when slim
  let tall = SLIM, padTop = 0, morph = false, queued = false;

  function header(big, slim) {
    morph = !!slim;
    hdr.innerHTML = `<div class="hbox" id="hbox"><span class="hicon">${logo}</span>
      <div class="hbig" id="hbig"><div class="mark">Wishbox</div>${big}</div>
      ${slim ? `<div class="hslim" aria-hidden="true">${slim}</div>` : ''}</div>`;
  }
  /* When the list name fits on one line, the big name itself shrinks and slides into the slim bar (class "m").
     A name long enough to wrap, or too wide for the slim bar next to the gift count, fades between the two instead. */
  const SHRINK = 19 / 30; // slim name size over big name size
  function fitName() {
    const box = $('hbox'), h1 = box.querySelector('.hbig h1'), pill = box.querySelector('.hslim .n');
    if (!h1) return box.classList.remove('m');
    box.classList.add('m');
    const w = h1.scrollWidth, room = box.clientWidth;
    const slimRoom = room - 56 - 12 - (pill ? pill.offsetWidth + 10 : 0);
    if (w > room - 36 || w * SHRINK > slimRoom) box.classList.remove('m');
  }
  function measure() {
    const big = $('hbig'); if (!big) return;
    fitName();
    tall = Math.max(big.offsetHeight, SLIM);
    padTop = parseFloat(getComputedStyle(hdr).paddingTop) || 0;
    const space = $('hspace'); if (space) space.style.height = (padTop + tall) + 'px';
    document.documentElement.style.setProperty('--slim-h', (padTop + SLIM) + 'px');
    squeeze();
  }
  function squeeze() {
    queued = false;
    const box = $('hbox');
    // While a form is open the page is held still (see lock() in ui.js): leave the header as it is
    if (!box || document.body.classList.contains('locked')) return;
    const range = tall - SLIM;
    const p = morph && range > 0 ? Math.min(1, Math.max(0, scrollY) / range) : 0;
    box.style.height = (tall - range * p) + 'px';
    box.style.setProperty('--p', p.toFixed(3));
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(squeeze); } }, { passive: true });
  addEventListener('resize', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  // Opened with "Preview as guest" from the signed-in app: offer the way back (guests never get this link)
  if (location.hash === '#preview') {
    const back = document.createElement('button');
    back.className = 'backbar';
    back.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>Back to my lists';
    // Go back to the app as it was; opened in a tab of its own, there is nothing to go back to
    back.onclick = () => { if (history.length > 1) history.back(); else location.href = '/admin'; };
    document.body.appendChild(back);
    document.body.classList.add('previewing');
  }

  function message(html) {
    header('', '');
    app.innerHTML = `<div id="hspace"></div>${html}`;
    measure();
  }

  async function load() {
    try { list = await api('GET', '/api/l/' + encodeURIComponent(slug)); }
    catch (e) {
      list = null;
      message(e.status === 404
        ? `<div class="empty"><h3>This list isn't available</h3>The link may be old. Ask for a new one.</div>`
        : `<div class="empty"><h3>Couldn't load the list</h3>${esc(problem(e))}<div style="margin-top:12px"><button class="btn" id="retry">Try again</button></div></div>`);
      const r = $('retry'); if (r) r.onclick = load;
      return;
    }
    document.title = list.name;
    WB.setTheme(list.theme);
    render();
  }

  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  const nameLabel = () => (sort === 'za' ? 'Name Z–A' : 'Name A–Z');
  function sorted() {
    const av = list.items.slice().sort(byName);
    if (sort === 'za') av.reverse();
    // By price: items without a price go last, and equal prices stay in A–Z order
    if (sort === 'low' || sort === 'high') av.sort((a, b) => {
      const x = a.price, y = b.price;
      if (x === null && y === null) return 0; if (x === null) return 1; if (y === null) return -1;
      return sort === 'low' ? x - y : y - x;
    });
    return av;
  }

  function cards() {
    const grid = $('grid');
    grid.innerHTML = sorted().map(it => `<article class="card">${pic(it)}<div class="card-body">
      <h3>${esc(it.name)}</h3>
      <div class="price">${priceLine(it)}</div>
      <div class="row"><button class="btn primary" data-pick="${it.id}">${it.weBuy ? 'Pay' : 'Reserve'}</button>${shopBtn(it)}</div>
    </div></article>`).join('');
    grid.querySelectorAll('[data-pick]').forEach(b => (b.onclick = () => pickForm(list.items.find(i => String(i.id) === b.dataset.pick))));
  }

  function render() {
    const n = list.items.length;
    header(`<div><h1>${esc(list.name)}</h1>${list.note ? `<p>${esc(list.note)}</p>` : ''}</div>`,
      `<div class="t"><small>Wishbox</small><b>${esc(list.name)}</b></div>${n ? `<span class="n">${n} ${n === 1 ? 'gift' : 'gifts'} left</span>` : ''}`);
    let h = `<div id="hspace"></div><button class="mine-btn" id="mine">${gift}<span>Already reserved a gift? <b>Find it with your number</b></span></button>`;
    if (!n) {
      h += list.total
        ? `<div class="empty"><h3>Every gift has been reserved</h3>Thank you all. Nothing left to pick right now.</div>`
        : `<div class="empty"><h3>Nothing here yet</h3>Gifts will show up here soon.</div>`;
    } else {
      h += `<div class="sortwrap"><div class="segsort" role="group" aria-label="Sort">${[['name', nameLabel()], ['low', 'Lowest price'], ['high', 'Highest price']]
        .map(([k, t]) => `<button data-sort="${k}" aria-pressed="${k === 'name' ? sort === 'az' || sort === 'za' : sort === k}">${t}</button>`).join('')}</div></div>
      <div class="grid" id="grid"></div>`;
    }
    app.innerHTML = h;
    $('mine').onclick = mineForm;
    if (n) {
      cards();
      // Sorting only redraws the cards, so the page doesn't jump while the sort buttons are pinned
      app.querySelectorAll('[data-sort]').forEach(b => (b.onclick = () => {
        // The name button starts at A–Z; tapping it again while it's selected flips to Z–A and back
        const k = b.dataset.sort;
        sort = k !== 'name' ? k : sort === 'az' ? 'za' : 'az';
        app.querySelectorAll('[data-sort]').forEach(x => x.setAttribute('aria-pressed', x === b));
        if (k === 'name') b.textContent = nameLabel();
        const grid = $('grid'), bar = app.querySelector('.sortwrap');
        // Hold the page height while the cards are redrawn, so the scroll position isn't lost
        grid.style.minHeight = grid.offsetHeight + 'px';
        cards();
        grid.style.minHeight = '';
        // If the buttons are pinned, bring the first gifts of the new order up under them
        const under = padTop + SLIM + bar.offsetHeight;
        const gridTop = grid.getBoundingClientRect().top;
        if (gridTop < under) scrollTo(0, scrollY + gridTop - under);
      }));
    }
    measure();
  }

  function pickForm(it) {
    const lf = it.left, u = it.price, buy = it.weBuy, payLink = list.payLink || ''; let c = 1;
    const sumHtml = () => u === null ? '' : `<span>${c} × ${money(u)}</span><b>${money(u * c)}</b>`;
    const lineHtml = () => `We'll buy this one for you. Just transfer <b>${money(u * c)}</b>.`;
    open(`<div class="eyebrow">${buy ? 'Pay for this gift' : 'Reserve this gift'}</div><h2>${esc(it.name)}</h2>
    ${buy ? `<p class="webuy-line" id="wbl">${lineHtml()}</p>` : ''}
    ${lf > 1 ? `<div class="step-row"><div><div class="lbl">How many ${buy ? 'will you pay for' : 'will you get'}?</div><div class="hint">${lf} still needed</div></div><div class="stepper"><button type="button" id="dec" aria-label="One less" disabled>−</button><output id="cnt" aria-live="polite">1</output><button type="button" id="inc" aria-label="One more">+</button></div></div>${buy ? '' : `<div class="sum" id="sum">${sumHtml()}</div>`}` : ''}
    <form id="pf" novalidate>
      <div class="field"><label for="pn">Your name</label><input id="pn" autocomplete="name" maxlength="60"></div>
      <div class="field"><label for="pm">Mobile number</label><input id="pm" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx" maxlength="18"></div>
      <div class="err" id="pe" role="alert"></div>
      <div class="actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" id="pgo">${buy ? 'Next' : 'Reserve it'}</button></div>
    </form>`, () => {
      const inc = $('inc'), dec = $('dec');
      const upd = () => { $('cnt').textContent = c; dec.disabled = c <= 1; inc.disabled = c >= lf; const s = $('sum'); if (s) s.innerHTML = sumHtml(); const w = $('wbl'); if (w) w.innerHTML = lineHtml(); };
      if (inc) { inc.onclick = () => { if (c < lf) { c++; upd(); } }; dec.onclick = () => { if (c > 1) { c--; upd(); } }; }
      $('pf').onsubmit = e => {
        e.preventDefault();
        const n = $('pn').value.trim(), m = $('pm').value.trim(), err = $('pe');
        if (!n) { err.textContent = 'Please add your name.'; return; }
        if (!/^\+?[0-9 ]{8,17}$/.test(m)) { err.textContent = 'Please enter a valid mobile number, e.g. 01012345678.'; return; }
        err.textContent = '';
        busy($('pgo'), async () => {
          try {
            await api('POST', `/api/l/${encodeURIComponent(slug)}/items/${it.id}/reserve`, { name: n, mobile: m, count: c });
          } catch (x) {
            if (x.code === 'not_enough') {
              err.textContent = x.data.left ? 'Only ' + x.data.left + ' left now. Please lower the number.' : 'Someone just reserved the last one. Please pick another gift.';
              if (!x.data.left) load();
            } else if (x.code === 'not_found') { err.textContent = 'This gift is no longer on the list.'; load(); }
            else err.textContent = problem(x);
            return;
          }
          try { localStorage.setItem(mobileKey, m); } catch (_) {}
          close();
          await load();
          if (buy) return open(`<div class="done">${gift}<h2>Thank you, ${esc(n.split(' ')[0])}!</h2>${payLink ? '<p>Transfer the amount, then upload a screenshot of the transfer.</p>' : `<p>“${esc(it.name)}” is yours to pay for.</p>`}${payOrWarn(payLink, u * c)}${proofBtn(it.id)}<p class="hint">Need it again later? Open this list and tap “Find it with your number”.</p><button class="btn ghost" data-close>Done</button></div>`, sh => bindProof(sh, m));
          open(`<div class="done">${gift}<h2>Thank you, ${esc(n.split(' ')[0])}!</h2><p>${c > 1 ? `${c} pieces of “${esc(it.name)}” are reserved for you.` : `“${esc(it.name)}” is reserved for you.`}</p>${it.link ? `<a class="btn" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">Open the shop link</a>` : ''}<p class="hint">Need the link again later? Open this list and tap “Find it with your number”.</p><button class="btn primary" data-close>Done</button></div>`);
        });
      };
    });
  }

  /* A guest who comes back types their mobile number and gets the gifts they reserved here, with the shop links */
  const mobileKey = 'wb.mobile';
  function mineForm() {
    let saved = '';
    try { saved = localStorage.getItem(mobileKey) || ''; } catch (_) {}
    open(`<div class="eyebrow">Your reservations</div><h2>Find the gift you reserved</h2>
    <p>Enter the mobile number you used when you reserved.</p>
    <form id="mf" novalidate>
      <div class="field"><label for="mm">Mobile number</label><input id="mm" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx" maxlength="18" value="${esc(saved)}"></div>
      <div class="err" id="me" role="alert"></div>
      <div class="actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" id="mgo">Find my gifts</button></div>
    </form>
    <div id="mres" class="mine-res"></div>`, () => {
      $('mf').onsubmit = e => {
        e.preventDefault();
        const m = $('mm').value.trim(), err = $('me'), out = $('mres');
        if (!/^\+?[0-9 ]{8,17}$/.test(m)) { err.textContent = 'Please enter a valid mobile number, e.g. 01012345678.'; return; }
        err.textContent = '';
        busy($('mgo'), async () => {
          let r;
          try { r = await api('POST', `/api/l/${encodeURIComponent(slug)}/mine`, { mobile: m }); }
          catch (x) { out.innerHTML = ''; err.textContent = x.status === 404 ? 'This list isn\'t available anymore.' : problem(x); return; }
          if (!r.items.length) { out.innerHTML = `<p class="mine-none">No reservations on this list for this number. Check the number you used.</p>`; return; }
          try { localStorage.setItem(mobileKey, m); } catch (_) {}
          out.innerHTML = r.items.map(it => `<div class="mine-item"><div class="thumb">${it.photo ? `<img src="${esc(it.photo)}" alt="">` : gift}</div>
            <div class="mi-t"><b>${esc(it.name)}</b><span>${it.count > 1 ? `${it.count} pieces` : it.weBuy ? 'We\'ll buy it' : 'Reserved'}${it.price !== null ? ` · ${money(it.price)}${it.count > 1 ? ' each' : ''}` : ''}</span></div>
            ${it.weBuy ? (it.proofSent ? '<span class="proof-ok">✓ Screenshot sent</span>' : `${payOrWarn(r.payLink, it.price * it.count)}${proofBtn(it.id)}`)
              : it.link ? `<a class="btn primary" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">Open shop link</a>` : '<span class="mi-nolink">No shop link</span>'}</div>`).join('');
          bindProof(out, m);
        });
      };
    });
  }

  load();
})();
