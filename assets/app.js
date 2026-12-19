/* Client-side search, theme toggle, lightbox, and in-episode highlighting.
   100% local & anonymous — zero external requests, zero analytics. */
(function () {
  // Theme persistence (local browser only)
  const saved = localStorage.getItem("archive_theme");
  if (saved) document.documentElement.setAttribute("data-theme", saved);

  document.addEventListener("DOMContentLoaded", () => {
    const themeBtn = document.getElementById("themeToggle");
    if (themeBtn) {
      const updateLabel = () => {
        const dark = document.documentElement.getAttribute("data-theme") === "dark";
        themeBtn.textContent = dark ? "Light" : "Dark";
      };
      updateLabel();
      themeBtn.addEventListener("click", () => {
        const dark = document.documentElement.getAttribute("data-theme") === "dark";
        const next = dark ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("archive_theme", next);
        updateLabel();
      });
    }

    // Lightbox for Notebook visuals
    const lb = document.getElementById("lightbox");
    const lbImg = document.getElementById("lightboxImg");
    const lbCap = document.getElementById("lightboxCap");
    const lbClose = document.getElementById("lightboxClose");
    if (lb && lbImg) {
      document.querySelectorAll("[data-lightbox-src]").forEach((el) => {
        el.addEventListener("click", () => {
          lbImg.src = el.getAttribute("data-lightbox-src");
          lbCap.textContent = el.getAttribute("data-lightbox-cap") || "";
          lb.classList.add("open");
        });
      });
      const closeLb = () => {
        lb.classList.remove("open");
        lbImg.src = "";
      };
      if (lbClose) lbClose.addEventListener("click", closeLb);
      lb.addEventListener("click", (e) => {
        if (e.target === lb) closeLb();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeLb();
      });
    }

    // Copy paragraph citation link
    document.querySelectorAll(".copy-cite").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const anchor = btn.getAttribute("data-anchor");
        const url = window.location.origin + window.location.pathname + "#" + anchor;
        try {
          await navigator.clipboard.writeText(url);
          const orig = btn.textContent;
          btn.textContent = "Copied!";
          setTimeout(() => (btn.textContent = orig), 1400);
        } catch {
          window.location.hash = anchor;
        }
      });
    });

    // Episode directory local filter (index.html)
    const dirSearch = document.getElementById("dirSearch");
    const dirSeason = document.getElementById("dirSeason");
    const dirTopic = document.getElementById("dirTopic");
    const epCards = Array.from(document.querySelectorAll(".ep-card"));
    const dirCount = document.getElementById("dirCount");
    if (epCards.length && (dirSearch || dirSeason || dirTopic)) {
      const filterDir = () => {
        const q = (dirSearch?.value || "").trim().toLowerCase();
        const s = dirSeason?.value || "";
        const t = dirTopic?.value || "";
        let shown = 0;
        for (const card of epCards) {
          const hay = card.getAttribute("data-search") || "";
          const cs = card.getAttribute("data-season") || "";
          const ct = card.getAttribute("data-topics") || "";
          const ok = (!q || hay.includes(q)) && (!s || cs === s) && (!t || ct.includes("|" + t + "|"));
          card.style.display = ok ? "" : "none";
          if (ok) shown++;
        }
        if (dirCount) dirCount.textContent = shown + " of " + epCards.length + " episodes";
      };
      dirSearch?.addEventListener("input", filterDir);
      dirSeason?.addEventListener("change", filterDir);
      dirTopic?.addEventListener("change", filterDir);
    }

    // In-episode highlighting (supports ?q=... deep links & in-page search box)
    const epBody = document.getElementById("transcriptBody");
    const inPageInput = document.getElementById("inPageSearch");
    const inPageCount = document.getElementById("inPageCount");
    const inPagePrev = document.getElementById("inPagePrev");
    const inPageNext = document.getElementById("inPageNext");

    if (epBody) {
      const paras = Array.from(epBody.querySelectorAll(".para-text"));
      const origTexts = paras.map((p) => p.textContent);
      let marks = [];
      let curIdx = -1;

      const escapeReg = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const runHighlight = (rawQuery, scrollFirst) => {
        const q = (rawQuery || "").trim();
        marks = [];
        curIdx = -1;
        if (!q) {
          paras.forEach((p, i) => (p.textContent = origTexts[i]));
          if (inPageCount) inPageCount.textContent = "";
          return;
        }
        const terms = q.replace(/"/g, "").split(/\s+/).filter((t) => t.length >= 2);
        const exactPhrase = q.replace(/"/g, "").trim();
        const patternStr = exactPhrase.includes(" ")
          ? "(" + escapeReg(exactPhrase) + "|" + terms.map(escapeReg).join("|") + ")"
          : "(" + escapeReg(exactPhrase) + ")";
        const rx = new RegExp(patternStr, "gi");

        paras.forEach((p, i) => {
          const text = origTexts[i];
          if (!rx.test(text)) {
            p.textContent = text;
            rx.lastIndex = 0;
            return;
          }
          rx.lastIndex = 0;
          const frag = document.createDocumentFragment();
          let last = 0;
          let m;
          while ((m = rx.exec(text)) !== null) {
            if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
            const mk = document.createElement("mark");
            mk.className = "hl";
            mk.textContent = m[0];
            frag.appendChild(mk);
            marks.push(mk);
            last = m.index + m[0].length;
          }
          if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
          p.textContent = "";
          p.appendChild(frag);
        });

        if (inPageCount) {
          inPageCount.textContent = marks.length ? marks.length + " match" + (marks.length === 1 ? "" : "es") : "0 matches";
        }
        if (scrollFirst && marks.length) {
          curIdx = 0;
          marks[0].scrollIntoView({ behavior: "smooth", block: "center" });
        }
      };

      const jump = (delta) => {
        if (!marks.length) return;
        curIdx = (curIdx + delta + marks.length) % marks.length;
        marks[curIdx].scrollIntoView({ behavior: "smooth", block: "center" });
        if (inPageCount) inPageCount.textContent = (curIdx + 1) + " / " + marks.length;
      };

      inPageInput?.addEventListener("input", () => runHighlight(inPageInput.value, false));
      inPageInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); jump(1); }
      });
      inPagePrev?.addEventListener("click", () => jump(-1));
      inPageNext?.addEventListener("click", () => jump(1));

      const params = new URLSearchParams(window.location.search);
      const qParam = params.get("q");
      if (qParam) {
        if (inPageInput) inPageInput.value = qParam;
        runHighlight(qParam, true);
      }
    }

    // Pagefind Global Search (index.html)
    const searchInput = document.getElementById("globalSearch");
    const resultsBox = document.getElementById("searchResults");
    const statusBox = document.getElementById("searchStatus");
    const seasonFilter = document.getElementById("facetSeason");
    const topicFilter = document.getElementById("facetTopic");
    const clearBtn = document.getElementById("clearSearch");

    if (searchInput && resultsBox) {
      let pagefind = null;
      let loadedResults = [];
      let shownCount = 0;
      const PAGE_SIZE = 20;

      const initPagefind = async () => {
        if (pagefind) return pagefind;
        try {
          pagefind = await import("../pagefind/pagefind.js");
          await pagefind.options({ excerptLength: 28 });
          await pagefind.init();
          return pagefind;
        } catch (err) {
          statusBox.innerHTML =
            "<strong>Search index requires HTTP hosting</strong> (GitHub Pages or local <code>python3 -m http.server -d site 8080</code>).";
          return null;
        }
      };

      const renderMore = async (query) => {
        const slice = loadedResults.slice(shownCount, shownCount + PAGE_SIZE);
        const items = await Promise.all(slice.map((r) => r.data()));
        for (const item of items) {
          const card = document.createElement("article");
          card.className = "result-card";
          const cleanUrl = item.url.replace(/^\//, "");
          const href = cleanUrl + (query ? "?q=" + encodeURIComponent(query) : "");
          const metaParts = [];
          if (item.meta?.season_ep) metaParts.push(item.meta.season_ep);
          if (item.meta?.pub_date) metaParts.push(item.meta.pub_date);
          if (item.meta?.duration) metaParts.push(item.meta.duration);

          let subHtml = "";
          if (item.sub_results && item.sub_results.length > 1) {
            subHtml = item.sub_results.slice(0, 3).map((sr) => {
              const sUrl = sr.url.replace(/^\//, "");
              const sHref = sUrl.split("#")[0] + (query ? "?q=" + encodeURIComponent(query) : "") + (sUrl.includes("#") ? "#" + sUrl.split("#")[1] : "");
              return `<p class="result-excerpt"><a href="${sHref}">${sr.excerpt}</a></p>`;
            }).join("");
          } else {
            subHtml = `<p class="result-excerpt">${item.excerpt}</p>`;
          }

          card.innerHTML = `
            <div class="result-title"><a href="${href}">${item.meta?.title || "Episode"}</a></div>
            <div class="result-meta">${metaParts.join(" · ")}</div>
            ${subHtml}
          `;
          resultsBox.appendChild(card);
        }
        shownCount += slice.length;

        const oldMore = document.getElementById("loadMoreBtn");
        if (oldMore) oldMore.remove();
        if (shownCount < loadedResults.length) {
          const more = document.createElement("button");
          more.id = "loadMoreBtn";
          more.className = "btn";
          more.textContent = `Load more (${loadedResults.length - shownCount} remaining)`;
          more.addEventListener("click", () => renderMore(query));
          resultsBox.appendChild(more);
        }
      };

      let timer = null;
      const runSearch = async () => {
        const q = searchInput.value.trim();
        const sVal = seasonFilter?.value || "";
        const tVal = topicFilter?.value || "";

        if (!q && !sVal && !tVal) {
          resultsBox.innerHTML = "";
          statusBox.textContent = "";
          return;
        }
        const pf = await initPagefind();
        if (!pf) return;

        const filters = {};
        if (sVal) filters.Season = sVal;
        if (tVal) filters.Topic = tVal;

        const t0 = performance.now();
        const res = await pf.search(q || null, { filters });
        const ms = Math.round(performance.now() - t0);
        loadedResults = res.results || [];
        shownCount = 0;
        resultsBox.innerHTML = "";
        statusBox.textContent = `${loadedResults.length} matching page${loadedResults.length === 1 ? "" : "s"} (${ms} ms)`;
        if (loadedResults.length) {
          await renderMore(q);
        }
      };

      const schedule = () => {
        clearTimeout(timer);
        timer = setTimeout(runSearch, 140);
      };

      searchInput.addEventListener("input", schedule);
      seasonFilter?.addEventListener("change", runSearch);
      topicFilter?.addEventListener("change", runSearch);
      clearBtn?.addEventListener("click", () => {
        searchInput.value = "";
        if (seasonFilter) seasonFilter.value = "";
        if (topicFilter) topicFilter.value = "";
        resultsBox.innerHTML = "";
        statusBox.textContent = "";
        searchInput.focus();
      });

      document.querySelectorAll("[data-quick-search]").forEach((btn) => {
        btn.addEventListener("click", () => {
          searchInput.value = btn.getAttribute("data-quick-search") || "";
          runSearch();
          searchInput.focus();
        });
      });

      // Press "/" anywhere to jump to search
      document.addEventListener("keydown", (e) => {
        if (e.key === "/" && document.activeElement !== searchInput && document.activeElement.tagName !== "INPUT") {
          e.preventDefault();
          searchInput.focus();
        }
      });

      // Support ?q=... directly on index.html
      const initQ = new URLSearchParams(window.location.search).get("q");
      if (initQ) {
        searchInput.value = initQ;
        runSearch();
      }
    }
  });
})();
