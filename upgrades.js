// =========================================================================
// श्री सीताराम अष्टयाम एवं वाणी — सुरक्षित अतिरिक्त सुधार (upgrades.js)
// =========================================================================
(function () {
  if (typeof renderMain !== 'function' || typeof state === 'undefined') return;

  // 1. संपूर्ण ऐप में खोज (Global Search)
  function getAllTabsData() {
    return [
      { tab: 'ashtayam', label: 'अष्टयाम', books: getAllAshtayamBooks() },
      { tab: 'utsav', label: 'उत्सव', books: getAllUtsavBooks() },
      { tab: 'vani', label: 'आचार्य वाणी', books: getAllVaniBooks() },
      { tab: 'aarti', label: 'आरती-स्तुति', books: getAllAartiStutiBooks() }
    ];
  }

  window.jumpToGlobalResult = function (tab, bookId, secIdx, itemId) {
    state.searchQuery = '';
    const inp = document.getElementById('searchInput');
    if (inp) inp.value = '';
    const wrap = document.getElementById('searchBarWrap');
    if (wrap) wrap.classList.add('hidden');

    state.activeTab = tab;
    state.openBookId = bookId;
    state.sectionIdx = secIdx;
    state.readingMode = 'section';
    updateNavButtons();
    renderMain();
    saveReadingSession();

    requestAnimationFrame(() => {
      const el = document.getElementById(itemId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  function renderGlobalSearchResults(query) {
    const q = query.trim().toLowerCase();
    const results = [];
    const maxResults = 60;

    for (const group of getAllTabsData()) {
      for (const book of group.books) {
        if (!book.sections) continue;
        for (let sIdx = 0; sIdx < book.sections.length; sIdx++) {
          const sec = book.sections[sIdx];
          if (!sec.items) continue;
          for (const item of sec.items) {
            const hay = `${item.label || ''} ${item.raga || ''} ${item.text || ''} ${item.artha || ''}`.toLowerCase();
            if (hay.includes(q)) {
              results.push({
                tab: group.tab,
                tabLabel: group.label,
                bookId: book.id,
                bookTitle: book.title,
                secIdx: sIdx,
                secName: sec.shortName || sec.title,
                item
              });
              if (results.length >= maxResults) break;
            }
          }
          if (results.length >= maxResults) break;
        }
        if (results.length >= maxResults) break;
      }
      if (results.length >= maxResults) break;
    }

    let html = `
      <div class="pothi-banner p-3.5 mb-3 text-center">
        <div class="text-[11px] font-bold" style="color: var(--gold);">🔍 संपूर्ण ऐप में खोज परिणाम</div>
        <h2 class="font-serif-dev text-[16px] font-bold mt-0.5" style="color: var(--text-accent);">"${escapeHtml(query)}" — ${results.length}${results.length >= maxResults ? '+' : ''} प्रसंग मिले</h2>
        <button onclick="clearSearch()" class="mt-2 reader-tool-btn">✕ खोज बंद करें</button>
      </div>
    `;

    if (!results.length) {
      html += `<div class="dev-card p-6 text-center my-4 text-[13px]" style="color: var(--text-secondary);">संपूर्ण ऐप में कोई मिलता-जुलता पाठ नहीं मिला।</div>`;
      return html + renderFooter();
    }

    results.forEach(r => {
      const snippet = (r.item.text || '').split('\n').slice(0, 3).join('\n');
      html += `
        <article onclick="jumpToGlobalResult('${r.tab}', '${r.bookId}', ${r.secIdx}, '${r.item.id}')" class="dev-card p-3.5 mb-2.5 cursor-pointer">
          <div class="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b" style="border-color: var(--border-soft);">
            <div class="min-w-0">
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full" style="background: var(--chip-bg); color: var(--chip-text);">${escapeHtml(r.tabLabel)} • ${escapeHtml(r.bookTitle)}</span>
              <div class="text-[11.5px] font-bold mt-1 truncate" style="color: var(--text-accent);">${escapeHtml(r.item.label)}${r.item.raga ? ` ॥ ${escapeHtml(r.item.raga)} ॥` : ''}</div>
            </div>
            <span class="text-[11px] font-bold shrink-0" style="color: var(--gold);">खोलें ›</span>
          </div>
          <div class="doha-block doha-text text-[15px]">${highlight(snippet, query)}</div>
        </article>
      `;
    });

    return html + renderFooter();
  }

  // 2. सभी प्रसंग की त्वरित सूची (Quick Section Picker)
  window.openAllSectionsModal = function () {
    const book = getCurrentBook();
    if (!book || !book.sections) return;
    const modal = document.getElementById('quickJumpModal');
    const titleEl = modal.querySelector('h3');
    const body = document.getElementById('quickJumpBody');
    if (titleEl) titleEl.textContent = `📑 सभी प्रसंग (${book.sections.length})`;

    body.innerHTML = book.sections.map((sec, idx) => `
      <button onclick="selectSection(${idx}); closeQuickJumpModal();" class="w-full text-left px-3 py-2.5 rounded-xl border text-[13px] font-semibold flex items-center justify-between gap-2" style="background: ${idx === state.sectionIdx ? 'var(--chip-bg)' : 'var(--bg-surface)'}; border-color: ${idx === state.sectionIdx ? 'var(--border-gold)' : 'var(--border-soft)'}; color: var(--text-primary);">
        <span class="truncate">${escapeHtml(sec.shortName || sec.title)}</span>
        <span class="text-[11px] shrink-0" style="color: var(--text-accent);">${(sec.items || []).length} पद ›</span>
      </button>
    `).join('');
    modal.classList.remove('hidden');
  };

  const origOpenQuickJump = window.openQuickJumpModal;
  window.openQuickJumpModal = function () {
    const modal = document.getElementById('quickJumpModal');
    const titleEl = modal && modal.querySelector('h3');
    if (titleEl) titleEl.textContent = '☰ तुरंत पद-सूची';
    origOpenQuickJump();
  };

  // 3. बुकमार्क बैकअप एवं पुनर्स्थापना (Backup & Restore)
  window.exportAppBackup = function () {
    try {
      const payload = {
        app: 'श्री सीताराम अष्टयाम एवं वाणी',
        date: new Date().toISOString(),
        bookmarks: state.bookmarks || [],
        customVanis: state.customVanis || [],
        theme: state.theme,
        fontSize: state.fontSize,
        textAlign: state.textAlign
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sitaram_mandir_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('बैकअप फ़ाइल डाउनलोड हो गई');
    } catch (e) {
      showToast('बैकअप बनाने में त्रुटि आई');
    }
  };

  window.triggerBackupRestore = function () {
    let inp = document.getElementById('srBackupFileInput');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.id = 'srBackupFileInput';
      inp.accept = '.json,application/json';
      inp.className = 'hidden';
      inp.onchange = function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function (ev) {
          try {
            const data = JSON.parse(ev.target.result);
            if (Array.isArray(data.bookmarks)) {
              state.bookmarks = data.bookmarks;
              localStorage.setItem('sr_bookmarks', JSON.stringify(state.bookmarks));
            }
            if (Array.isArray(data.customVanis)) {
              state.customVanis = data.customVanis;
              localStorage.setItem('sr_customVanis', JSON.stringify(state.customVanis));
            }
            if (data.theme) state.theme = data.theme;
            if (data.fontSize) state.fontSize = data.fontSize;
            if (data.textAlign) state.textAlign = data.textAlign;
            applyThemeAndFont();
            updateBookmarkBadge();
            renderMain();
            document.getElementById('bookmarksModalBody').innerHTML = renderBookmarksContent();
            showToast('बैकअप सफलतापूर्वक पुनर्स्थापित हुआ');
          } catch (err) {
            showToast('अमान्य बैकअप फ़ाइल');
          }
          inp.value = '';
        };
        reader.readAsText(file);
      };
      document.body.appendChild(inp);
    }
    inp.click();
  };

  const origRenderBookmarks = window.renderBookmarksContent;
  window.renderBookmarksContent = function () {
    const backupBar = `
      <div class="flex items-center justify-between gap-2 mb-3 p-2 rounded-xl border" style="background: var(--bg-surface); border-color: var(--border-soft);">
        <button onclick="exportAppBackup()" class="flex-1 py-1.5 px-2.5 rounded-lg text-[11.5px] font-bold" style="background: var(--chip-bg); color: var(--chip-text);">⬇ बैकअप सहेजें</button>
        <button onclick="triggerBackupRestore()" class="flex-1 py-1.5 px-2.5 rounded-lg text-[11.5px] font-bold" style="background: var(--chip-bg); color: var(--chip-text);">⬆ बैकअप लोड करें</button>
      </div>
    `;
    return backupBar + origRenderBookmarks();
  };

  // 4. renderMain को अपग्रेड करें
  const origRenderMain = window.renderMain;
  window.renderMain = function () {
    const container = document.getElementById('mainScroll');
    const curBook = getCurrentBook();

    if (!curBook && state.searchQuery && state.searchQuery.trim().length > 0) {
      container.innerHTML = renderGlobalSearchResults(state.searchQuery);
      updateDockBar();
      requestAnimationFrame(syncScrollUI);
      return;
    }

    origRenderMain();

    if (!curBook) {
      const books = getBooksForTab(state.activeTab) || [];
      const cards = container.querySelectorAll('.granth-card');
      cards.forEach((card, idx) => {
        const b = books[idx];
        if (!b || !b.sections) return;
        const secCount = b.sections.length;
        const padCount = b.sections.reduce((acc, s) => acc + (s.items ? s.items.length : 0), 0);
        const subEl = card.querySelector('p');
        if (subEl) {
          const info = document.createElement('div');
          info.className = 'text-[10.5px] font-bold mt-1';
          info.style.color = 'var(--gold)';
          info.textContent = `${secCount} खण्ड • ${padCount} पद/श्लोक`;
          subEl.insertAdjacentElement('afterend', info);
        }
      });
    } else {
      if (curBook.sections && curBook.sections.length > 1) {
        const toolBtn = container.querySelector('.reader-tool-btn');
        if (toolBtn && toolBtn.parentElement) {
          const secBtn = document.createElement('button');
          secBtn.className = 'reader-tool-btn';
          secBtn.textContent = `📑 सभी प्रसंग (${curBook.sections.length})`;
          secBtn.onclick = openAllSectionsModal;
          toolBtn.parentElement.insertBefore(secBtn, toolBtn);
        }
      }
      const footer = container.querySelector('footer');
      if (footer) {
        const divider = document.createElement('div');
        divider.className = 'text-center my-4 text-[12px] tracking-widest';
        divider.style.color = 'var(--gold)';
        divider.textContent = '❖ ─────── ❁ ─────── ❖';
        footer.parentElement.insertBefore(divider, footer);
      }
    }
  };

  // 5. पिछले पाठ की पट्टी में ग्रंथ व प्रसंग का स्पष्ट नाम दिखाएँ
  if (typeof savedSession !== 'undefined' && savedSession && savedSession.openBookId) {
    const books = getBooksForTab(savedSession.activeTab) || [];
    const bk = books.find(b => b.id === savedSession.openBookId);
    if (bk) {
      const sec = (bk.sections && bk.sections[savedSession.sectionIdx]) ? bk.sections[savedSession.sectionIdx].shortName : '';
      const bannerText = document.querySelector('#resumeBanner span.truncate');
      if (bannerText) {
        bannerText.textContent = `पिछला पाठ: ${bk.title}${sec ? ' — ' + sec : ''}`;
      }
    }
  }

  renderMain();
})();
