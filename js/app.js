/* 鳄梨视觉参考素材库 — 前端交互与按需动画引擎 */
(function () {
  "use strict";

  const DATA = window.ATLAS_DATA;
  if (!DATA || !Array.isArray(DATA.items)) {
    document.getElementById("catalog-root").innerHTML =
      '<div class="empty-state">数据文件 <code>data/atlas-data.js</code> 加载失败，请确认文件完整。</div>';
    return;
  }

  const ALL_ITEMS = DATA.items;
  const ITEMS_BY_ID = new Map(ALL_ITEMS.map((it) => [it.id, it]));
  const BATCH_SIZE = 24;

  const state = {
    tab: "all", // 'all' | 'motion' | 'atlas'
    group: "all", // groupKey or 'all' | 'atlas:historical' | 'atlas:digital'
    query: "",
    onlyMedia: false,
    playing: true,
    filtered: ALL_ITEMS.slice(),
    renderedCount: 0,
    modalIndex: -1,
  };

  // DOM 缓存
  const els = {
    statTotal: document.getElementById("stat-total"),
    statMotion: document.getElementById("stat-motion"),
    statAtlas: document.getElementById("stat-atlas"),
    statVisible: document.getElementById("stat-visible"),
    statLoadedNote: document.getElementById("stat-loaded-note"),
    tcAll: document.getElementById("tc-all"),
    tcMotion: document.getElementById("tc-motion"),
    tcAtlas: document.getElementById("tc-atlas"),
    tabs: Array.from(document.querySelectorAll(".tab-btn")),
    search: document.getElementById("search-input"),
    groupFilter: document.getElementById("group-filter"),
    quickChips: document.getElementById("quick-chips"),
    playToggle: document.getElementById("play-toggle"),
    playIcon: document.getElementById("play-icon"),
    playLabel: document.getElementById("play-label"),
    resultSummary: document.getElementById("result-summary"),
    root: document.getElementById("catalog-root"),
    loadWrap: document.getElementById("load-more-wrap"),
    loadBtn: document.getElementById("load-more-btn"),
    loadHint: document.getElementById("load-more-hint"),
    loadSentinel: document.getElementById("load-sentinel"),
    empty: document.getElementById("empty-state"),
    resetBtn: document.getElementById("reset-filters-btn"),
    toast: document.getElementById("toast"),
    modal: document.getElementById("detail-modal"),
    modalId: document.getElementById("modal-id"),
    modalStage: document.getElementById("modal-stage"),
    modalTitle: document.getElementById("modal-title"),
    modalEn: document.getElementById("modal-en"),
    modalTags: document.getElementById("modal-tags"),
    modalDesc: document.getElementById("modal-desc"),
    modalExtraLeft: document.getElementById("modal-extra-left"),
    modalPrompt: document.getElementById("modal-prompt"),
    modalCopyPrompt: document.getElementById("modal-copy-prompt"),
    modalCopyName: document.getElementById("modal-copy-name"),
    modalSource: document.getElementById("modal-source-link"),
    modalLicense: document.getElementById("modal-license-note"),
    modalPrev: document.getElementById("modal-prev"),
    modalNext: document.getElementById("modal-next"),
    modalClose: document.getElementById("modal-close"),
  };

  // 初始化统计数字
  els.statTotal.textContent = DATA.meta.total;
  els.statMotion.textContent = DATA.meta.motionCount;
  els.statAtlas.textContent = DATA.meta.atlasCount;
  els.tcAll.textContent = DATA.meta.total;
  els.tcMotion.textContent = DATA.meta.motionCount;
  els.tcAtlas.textContent = DATA.meta.atlasCount;

  // ===========================
  // Canvas 按需动画引擎
  // ===========================
  const activeCanvases = new Set(); // 当前在屏幕内的 canvas 记录 { canvas, item, ctx }
  const allCanvasRecords = new Map(); // canvas -> record
  let modalCanvasRec = null;
  let rafId = null;
  let lastDrawTs = 0;
  const startTime = performance.now();

  const canvasObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const rec = allCanvasRecords.get(entry.target);
        if (!rec) continue;
        if (entry.isIntersecting) {
          activeCanvases.add(rec);
          drawSingleRecord(rec, getElapsed());
        } else {
          activeCanvases.delete(rec);
        }
      }
      ensureLoop();
    },
    { rootMargin: "160px 0px" }
  );

  function getElapsed() {
    return (performance.now() - startTime) / 1000;
  }

  function getPack(packId) {
    return window.MotionPrompt && window.MotionPrompt.packs
      ? window.MotionPrompt.packs[packId]
      : null;
  }

  function drawSingleRecord(rec, tSec) {
    const pack = getPack(rec.item.pack);
    if (!pack || !pack.cells) return;
    const cell = pack.cells[rec.item.cellIndex];
    if (typeof cell !== "function") return;
    const cw = pack.width || rec.item.width || 539;
    const ch = pack.height || rec.item.height || 208;
    const cyc = pack.cycle || rec.item.cycle || 4.7;
    const u = state.playing ? (tSec % cyc) : (cyc * 0.42);

    const canvas = rec.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(cw * dpr);
    const targetH = Math.round(ch * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = rec.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    try {
      cell(ctx, cw, ch, u);
    } catch (err) {
      ctx.restore();
      ctx.fillStyle = "#f2f0ea";
      ctx.fillRect(0, 0, cw, ch);
      return;
    }
    ctx.restore();
  }

  function tick(ts) {
    if (!state.playing) {
      rafId = null;
      return;
    }
    // 限帧 30fps，普通笔记本也不发烫
    if (ts - lastDrawTs >= 32) {
      lastDrawTs = ts;
      const tSec = (ts - startTime) / 1000;
      for (const rec of activeCanvases) {
        drawSingleRecord(rec, tSec);
      }
      if (modalCanvasRec && els.modal.open) {
        drawSingleRecord(modalCanvasRec, tSec);
      }
    }
    if (activeCanvases.size > 0 || (modalCanvasRec && els.modal.open)) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function ensureLoop() {
    if (state.playing && !rafId && (activeCanvases.size > 0 || (modalCanvasRec && els.modal.open))) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function registerCanvas(canvas, item) {
    const rec = { canvas, item, ctx: canvas.getContext("2d") };
    allCanvasRecords.set(canvas, rec);
    canvasObserver.observe(canvas);
    // 先画一帧静态画面避免空白
    drawSingleRecord(rec, state.playing ? getElapsed() : 0);
  }

  function clearAllCanvases() {
    for (const c of allCanvasRecords.keys()) {
      canvasObserver.unobserve(c);
    }
    allCanvasRecords.clear();
    activeCanvases.clear();
  }

  // 自动加载更多哨兵
  const loadObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting) && state.renderedCount < state.filtered.length) {
        renderNextBatch();
      }
    },
    { rootMargin: "420px 0px" }
  );
  loadObserver.observe(els.loadSentinel);

  // ===========================
  // 剪贴板与轻提示
  // ===========================
  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("is-show"), 1800);
  }

  async function copyText(text, btn, tempLabel) {
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch (_) {}
    }
    if (!ok) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch (_) {}
      ta.remove();
    }
    if (ok) {
      showToast(tempLabel ? `${tempLabel}：已复制到剪贴板` : "已复制到剪贴板");
      if (btn) {
        const prev = btn.dataset.origLabel || btn.textContent;
        btn.dataset.origLabel = prev;
        btn.textContent = "已复制 ✓";
        btn.classList.add("is-copied");
        setTimeout(() => {
          btn.textContent = prev;
          btn.classList.remove("is-copied");
        }, 1400);
      }
    } else {
      showToast("复制失败，请手动选中复制");
    }
  }

  // ===========================
  // 筛选下拉与快捷标签
  // ===========================
  function buildFilterControls() {
    const select = els.groupFilter;
    select.innerHTML = '<option value="all">全部分类</option>';

    if (state.tab === "all" || state.tab === "motion") {
      const og = document.createElement("optgroup");
      og.label = "动效手法库（motion-prompt · 264）";
      for (const p of DATA.packs) {
        const opt = document.createElement("option");
        opt.value = `mp:${p.id}`;
        opt.textContent = `${p.titleZh}（${p.count}）`;
        og.appendChild(opt);
      }
      select.appendChild(og);
    }

    if (state.tab === "all" || state.tab === "atlas") {
      const ogQuick = document.createElement("optgroup");
      ogQuick.label = "视觉特效史总览（LetzAI · 527）";
      ogQuick.innerHTML = `
        <option value="atlas:historical">历史视觉特效 1820s–2020s（${DATA.meta.atlasHistoricalCount}）</option>
        <option value="atlas:digital">机器与 AI 图像管线（${DATA.meta.atlasDigitalCount}）</option>
      `;
      select.appendChild(ogQuick);

      const ogCh = document.createElement("optgroup");
      ogCh.label = "机器与 AI 章节";
      for (const g of DATA.atlasGroups.filter((x) => x.kind === "digital")) {
        const opt = document.createElement("option");
        opt.value = g.key;
        opt.textContent = `${g.title}（${g.count}）`;
        ogCh.appendChild(opt);
      }
      select.appendChild(ogCh);

      const ogDec = document.createElement("optgroup");
      ogDec.label = "历史年代（1820s–2020s）";
      for (const g of DATA.atlasGroups.filter((x) => x.kind === "historical")) {
        const opt = document.createElement("option");
        opt.value = g.key;
        opt.textContent = `${g.title}（${g.count}）`;
        ogDec.appendChild(opt);
      }
      select.appendChild(ogDec);
    }

    if (!Array.from(select.options).some((o) => o.value === state.group)) {
      state.group = "all";
    }
    select.value = state.group;

    // 快捷胶囊标签
    const chips = [];
    if (state.tab === "motion") {
      chips.push({ label: "全部 264", val: "all" });
      for (const p of DATA.packs) {
        chips.push({ label: p.titleZh, val: `mp:${p.id}` });
      }
    } else if (state.tab === "atlas") {
      chips.push({ label: "全部 527", val: "all" });
      chips.push({ label: "历史特效 333", val: "atlas:historical" });
      chips.push({ label: "机器/AI 管线 194", val: "atlas:digital" });
      for (const g of DATA.atlasGroups.filter((x) => x.kind === "digital")) {
        chips.push({ label: g.title.replace(/^\d+\s+/, ""), val: g.key });
      }
    } else {
      chips.push({ label: "全部", val: "all" });
      chips.push({ label: "镜头与转场", val: "mp:camera" });
      chips.push({ label: "动态图形", val: "mp:motion" });
      chips.push({ label: "摄影与光线", val: "mp:photo" });
      chips.push({ label: "画风名称", val: "mp:artstyle" });
      chips.push({ label: "历史特效", val: "atlas:historical" });
      chips.push({ label: "AI 生成管线", val: "at:ch:08" });
      chips.push({ label: "视频与故障", val: "at:ch:05" });
      chips.push({ label: "空间与光学", val: "at:ch:06" });
    }

    els.quickChips.innerHTML = "";
    for (const c of chips) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (state.group === c.val ? " is-active" : "");
      btn.textContent = c.label;
      btn.addEventListener("click", () => {
        state.group = c.val;
        els.groupFilter.value = c.val;
        syncChipActive();
        applyFilters();
      });
      els.quickChips.appendChild(btn);
    }

    // 仅看带示例图 / 动画勾选
    const lbl = document.createElement("label");
    lbl.className = "toggle-label";
    lbl.innerHTML = `<input type="checkbox" id="only-media-cb" ${state.onlyMedia ? "checked" : ""}> 仅看带动画/授权图`;
    lbl.querySelector("input").addEventListener("change", (e) => {
      state.onlyMedia = e.target.checked;
      applyFilters();
    });
    els.quickChips.appendChild(lbl);
  }

  function syncChipActive() {
    const btns = els.quickChips.querySelectorAll(".chip");
    btns.forEach((b) => {
      const match =
        (b.textContent.startsWith("全部") && state.group === "all") ||
        (b.textContent === "镜头与转场" && state.group === "mp:camera") ||
        (b.textContent === "动态图形" && state.group === "mp:motion") ||
        (b.textContent === "摄影与光线" && state.group === "mp:photo") ||
        (b.textContent === "画风名称" && state.group === "mp:artstyle") ||
        (b.textContent === "历史特效" && state.group === "atlas:historical") ||
        (b.textContent === "AI 生成管线" && state.group === "at:ch:08") ||
        (b.textContent === "视频与故障" && state.group === "at:ch:05") ||
        (b.textContent === "空间与光学" && state.group === "at:ch:06");
      b.classList.toggle("is-active", match);
    });
  }

  // ===========================
  // 应用搜索与筛选
  // ===========================
  function applyFilters() {
    const q = state.query.trim().toLowerCase();
    state.filtered = ALL_ITEMS.filter((it) => {
      if (state.tab === "motion" && it.source !== "motion") return false;
      if (state.tab === "atlas" && it.source !== "atlas") return false;

      if (state.group !== "all") {
        if (state.group === "atlas:historical" && !(it.source === "atlas" && it.kind === "historical")) return false;
        if (state.group === "atlas:digital" && !(it.source === "atlas" && it.kind === "digital")) return false;
        if (!state.group.startsWith("atlas:") && it.groupKey !== state.group) return false;
      }

      if (state.onlyMedia) {
        if (it.source === "atlas" && !it.thumbUrl) return false;
      }

      if (q) {
        const hay = [
          it.code,
          it.nameZh,
          it.nameEn,
          it.desc,
          it.summary || "",
          it.ask || "",
          it.category,
          it.groupTitle,
          it.prompt || "",
          (it.tags || []).join(" "),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 重置懒加载渲染
    clearAllCanvases();
    els.root.innerHTML = "";
    state.renderedCount = 0;

    els.statVisible.textContent = state.filtered.length;
    els.empty.hidden = state.filtered.length > 0;

    if (state.filtered.length === 0) {
      els.loadWrap.hidden = true;
      els.resultSummary.textContent = "共匹配 0 条";
      els.statLoadedNote.textContent = "换个关键词试试";
      return;
    }

    renderNextBatch();
  }

  // ===========================
  // 卡片构建与分组懒加载
  // ===========================
  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function specimenAccent(item) {
    if (item.kind === "digital") return "rgba(124, 142, 166, 0.30)";
    return "rgba(196, 179, 164, 0.34)";
  }

  function buildPlaceholderEl(item) {
    const div = document.createElement("div");
    div.className = "specimen-placeholder";
    div.style.setProperty("--spec-accent", specimenAccent(item));
    div.innerHTML = `
      <span class="specimen-en">${esc(item.nameEn === item.groupTitle ? item.nameZh : item.copyName || item.nameZh)}</span>
      <span class="specimen-meta">${esc(item.groupTitle)} · 点击查看提示词或前往原站查看示例图</span>
    `;
    return div;
  }

  function buildCard(item, filteredIdx) {
    const card = document.createElement("article");
    card.className = "card";

    // 顶部画面区
    const stage = document.createElement("div");
    stage.className = "card-stage";
    stage.title = "点击放大查看详情与完整提示词";
    stage.addEventListener("click", () => openModal(filteredIdx));

    const numBadge = document.createElement("span");
    numBadge.className = "stage-num";
    numBadge.textContent = item.code;
    stage.appendChild(numBadge);

    const badge = document.createElement("span");
    badge.className = "stage-badge";

    if (item.source === "motion") {
      badge.classList.add("is-live");
      badge.textContent = item.pack === "artstyle" ? "画风对比 · 实时" : "实时动画";
      stage.appendChild(badge);
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-label", `${item.nameZh} 动效预览`);
      stage.appendChild(canvas);
      // 延迟一帧注册以便 canvas 进 DOM 后观察
      requestAnimationFrame(() => registerCanvas(canvas, item));
    } else if (item.thumbUrl) {
      badge.classList.add("is-pd");
      badge.textContent = "公有领域/CC 图";
      stage.appendChild(badge);
      const img = document.createElement("img");
      img.src = item.thumbUrl;
      img.alt = `${item.nameZh} 示例图`;
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.onerror = () => {
        img.remove();
        badge.className = "stage-badge is-copy";
        badge.textContent = "点击去原站看图";
        stage.appendChild(buildPlaceholderEl(item));
      };
      stage.appendChild(img);
    } else {
      badge.classList.add("is-copy");
      badge.textContent = "版权外链 ↗";
      stage.appendChild(badge);
      stage.appendChild(buildPlaceholderEl(item));
    }

    card.appendChild(stage);

    // 文本体
    const body = document.createElement("div");
    body.className = "card-body";

    const titles = document.createElement("div");
    titles.className = "card-titles";
    titles.innerHTML = `
      <h3 class="card-title-zh">${esc(item.nameZh)}</h3>
      <span class="card-title-en">${esc(item.nameEn)}</span>
    `;
    body.appendChild(titles);

    const meta = document.createElement("div");
    meta.className = "card-meta-line";
    const tone = item.source === "motion" ? "tone-sage" : item.kind === "digital" ? "tone-blue" : "tone-clay";
    const srcLabel = item.source === "motion" ? "motion-prompt" : item.kind === "digital" ? "机器/AI" : "历史特效";
    meta.innerHTML = `
      <span class="meta-tag ${tone}">${esc(srcLabel)}</span>
      <span class="meta-tag">${esc(item.category)}</span>
    `;
    body.appendChild(meta);

    const desc = document.createElement("p");
    desc.className = "card-desc";
    desc.textContent = item.desc;
    body.appendChild(desc);

    if (item.source === "motion" && item.ask) {
      const ask = document.createElement("p");
      ask.className = "card-ask";
      ask.innerHTML = `<strong>示例说法：</strong>${esc(item.ask)}`;
      body.appendChild(ask);
    }

    // 默认收起的“更多”信息
    const details = document.createElement("details");
    details.className = "card-details";
    const moreParts = [];
    if (item.source === "motion") {
      if (item.use) moreParts.push(`<div><strong>适用场景：</strong>${esc(item.use)}</div>`);
      if (item.summary && item.summary !== item.desc) {
        moreParts.push(`<div><strong>画面说明：</strong>${esc(item.summary)}</div>`);
      }
      if (item.spec && item.spec.length) {
        moreParts.push(`<div><strong>参数要点：</strong>${esc(item.spec.slice(0, 3).join("；"))}</div>`);
      }
    } else {
      if (item.principle) moreParts.push(`<div><strong>技术原理：</strong>${esc(item.principle)}</div>`);
      if (item.funFact) moreParts.push(`<div><strong>冷知识：</strong>${esc(item.funFact)}</div>`);
      if (item.artist) moreParts.push(`<div><strong>图源署名：</strong>${esc(item.artist)}</div>`);
      moreParts.push(`<div><strong>授权标注：</strong>${esc(item.license)}</div>`);
    }
    moreParts.push(`<pre class="details-prompt">${esc(item.prompt)}</pre>`);
    details.innerHTML = `<summary>更多信息与完整提示词</summary><div class="details-inner">${moreParts.join("")}</div>`;
    body.appendChild(details);

    card.appendChild(body);

    // 底部操作按钮
    const actions = document.createElement("div");
    actions.className = "card-actions";

    const btnPrompt = document.createElement("button");
    btnPrompt.type = "button";
    btnPrompt.className = "btn btn-primary";
    btnPrompt.textContent = "复制提示词";
    btnPrompt.addEventListener("click", () => copyText(item.prompt, btnPrompt, item.nameZh));

    const btnName = document.createElement("button");
    btnName.type = "button";
    btnName.className = "btn";
    btnName.textContent = "复制名称";
    btnName.addEventListener("click", () => copyText(item.copyName || item.nameEn || item.nameZh, btnName, "名称"));

    const srcLink = document.createElement("a");
    srcLink.className = "btn btn-ghost";
    srcLink.href = item.sourceUrl;
    srcLink.target = "_blank";
    srcLink.rel = "noopener noreferrer";
    srcLink.textContent = "出处 ↗";

    actions.appendChild(btnPrompt);
    actions.appendChild(btnName);
    actions.appendChild(srcLink);
    card.appendChild(actions);

    return card;
  }

  function getOrCreateGroupGrid(item) {
    const existing = els.root.querySelector(`section[data-group-key="${CSS.escape(item.groupKey)}"]`);
    if (existing) return existing.querySelector(".card-grid");

    const section = document.createElement("section");
    section.className = "group-section";
    section.dataset.groupKey = item.groupKey;

    const totalInGroup = state.filtered.filter((x) => x.groupKey === item.groupKey).length;
    const subText = item.groupSub && item.groupSub !== item.groupTitle ? item.groupSub : "";
    section.innerHTML = `
      <div class="group-head">
        <h2 class="group-title">${esc(item.groupTitle)}</h2>
        ${subText ? `<span class="group-sub">${esc(subText)}</span>` : ""}
        <span class="group-badge">${totalInGroup} 条</span>
      </div>
      <div class="card-grid"></div>
    `;
    els.root.appendChild(section);
    return section.querySelector(".card-grid");
  }

  function renderNextBatch() {
    const start = state.renderedCount;
    const end = Math.min(start + BATCH_SIZE, state.filtered.length);
    for (let i = start; i < end; i++) {
      const item = state.filtered[i];
      const grid = getOrCreateGroupGrid(item);
      grid.appendChild(buildCard(item, i));
    }
    state.renderedCount = end;

    const remaining = state.filtered.length - state.renderedCount;
    els.resultSummary.textContent = `共匹配 ${state.filtered.length} 条（已加载 ${state.renderedCount} 条）`;
    els.statLoadedNote.textContent =
      remaining > 0 ? `已渲染 ${state.renderedCount} / ${state.filtered.length}，向下滚动自动加载` : "已全部渲染完成";

    if (remaining > 0) {
      els.loadWrap.hidden = false;
      els.loadBtn.textContent = `加载更多（剩余 ${remaining} 条）`;
      els.loadHint.textContent = "也可以继续向下滚动自动展开";
    } else {
      els.loadWrap.hidden = true;
    }
    ensureLoop();
  }

  // ===========================
  // 详情放大弹窗
  // ===========================
  function openModal(idx) {
    if (idx < 0 || idx >= state.filtered.length) return;
    state.modalIndex = idx;
    const item = state.filtered[idx];

    els.modalId.textContent = `${item.code} · ${item.groupTitle} (${idx + 1}/${state.filtered.length})`;
    els.modalTitle.textContent = item.nameZh;
    els.modalEn.textContent = item.nameEn;
    els.modalDesc.textContent = item.desc;
    els.modalPrompt.textContent = item.prompt || "暂无提示词";
    els.modalSource.href = item.sourceUrl;

    const tone = item.source === "motion" ? "tone-sage" : item.kind === "digital" ? "tone-blue" : "tone-clay";
    els.modalTags.innerHTML = [
      `<span class="meta-tag ${tone}">${item.source === "motion" ? "motion-prompt" : "Atlas of Visual Effects"}</span>`,
      `<span class="meta-tag">${esc(item.category)}</span>`,
      ...(item.tags || []).slice(0, 4).map((t) => `<span class="meta-tag">${esc(t)}</span>`),
    ].join("");

    // 左侧扩展信息
    const leftParts = [];
    if (item.source === "motion") {
      if (item.ask) leftParts.push(`<h3 class="modal-sec-h">AI 示例说法</h3><p class="modal-text">${esc(item.ask)}</p>`);
      if (item.use) leftParts.push(`<h3 class="modal-sec-h">适用场景</h3><p class="modal-text">${esc(item.use)}</p>`);
      if (item.spec && item.spec.length) {
        leftParts.push(`<h3 class="modal-sec-h">动画规格（Spec）</h3><ul class="modal-list">${item.spec.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`);
      }
    } else {
      if (item.dating) leftParts.push(`<h3 class="modal-sec-h">年代背景</h3><p class="modal-text">${esc(item.dating)}</p>`);
      if (item.principle) leftParts.push(`<h3 class="modal-sec-h">技术原理</h3><p class="modal-text">${esc(item.principle)}</p>`);
      if (item.example) leftParts.push(`<h3 class="modal-sec-h">经典案例</h3><p class="modal-text">${esc(item.example)}</p>`);
      if (item.funFact) leftParts.push(`<h3 class="modal-sec-h">冷知识</h3><p class="modal-text">${esc(item.funFact)}</p>`);
    }
    els.modalExtraLeft.innerHTML = leftParts.join("");

    els.modalLicense.textContent =
      `许可说明：${item.license}` + (item.artist ? ` · 署名：${item.artist}` : "");

    // 舞台渲染
    els.modalStage.innerHTML = "";
    modalCanvasRec = null;
    if (item.source === "motion") {
      const c = document.createElement("canvas");
      els.modalStage.appendChild(c);
      modalCanvasRec = { canvas: c, item, ctx: c.getContext("2d") };
      drawSingleRecord(modalCanvasRec, state.playing ? getElapsed() : 0);
    } else if (item.thumbUrl) {
      const img = document.createElement("img");
      img.src = item.thumbUrl;
      img.alt = `${item.nameZh} 详情示例图`;
      img.referrerPolicy = "no-referrer";
      img.onerror = () => {
        img.remove();
        els.modalStage.appendChild(buildPlaceholderEl(item));
      };
      els.modalStage.appendChild(img);
    } else {
      els.modalStage.appendChild(buildPlaceholderEl(item));
    }

    els.modalPrev.disabled = idx <= 0;
    els.modalNext.disabled = idx >= state.filtered.length - 1;

    if (!els.modal.open) els.modal.showModal();
    if (modalCanvasRec) {
      drawSingleRecord(modalCanvasRec, state.playing ? getElapsed() : 0);
    }
    ensureLoop();
  }

  els.modalClose.addEventListener("click", () => els.modal.close());
  els.modal.addEventListener("click", (e) => {
    if (e.target === els.modal) els.modal.close();
  });
  els.modal.addEventListener("close", () => {
    modalCanvasRec = null;
  });
  els.modalPrev.addEventListener("click", () => openModal(state.modalIndex - 1));
  els.modalNext.addEventListener("click", () => openModal(state.modalIndex + 1));

  els.modalCopyPrompt.addEventListener("click", () => {
    const item = state.filtered[state.modalIndex];
    if (item) copyText(item.prompt, els.modalCopyPrompt, item.nameZh);
  });
  els.modalCopyName.addEventListener("click", () => {
    const item = state.filtered[state.modalIndex];
    if (item) copyText(item.copyName || item.nameEn || item.nameZh, els.modalCopyName, "名称");
  });

  document.addEventListener("keydown", (e) => {
    if (!els.modal.open) return;
    if (e.key === "ArrowLeft" && state.modalIndex > 0) openModal(state.modalIndex - 1);
    if (e.key === "ArrowRight" && state.modalIndex < state.filtered.length - 1) openModal(state.modalIndex + 1);
  });

  // ===========================
  // 事件绑定
  // ===========================
  els.tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tab = btn.dataset.tab;
      state.group = "all";
      els.tabs.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      buildFilterControls();
      applyFilters();
    });
  });

  els.groupFilter.addEventListener("change", () => {
    state.group = els.groupFilter.value;
    syncChipActive();
    applyFilters();
  });

  let searchTimer = null;
  els.search.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = els.search.value;
      applyFilters();
    }, 120);
  });

  els.playToggle.addEventListener("click", () => {
    state.playing = !state.playing;
    els.playToggle.setAttribute("aria-pressed", String(state.playing));
    els.playIcon.textContent = state.playing ? "⏸" : "▶";
    els.playLabel.textContent = state.playing ? "暂停动画" : "播放动画";
    if (!state.playing) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      // 停在一帧好看的状态
      for (const rec of activeCanvases) drawSingleRecord(rec, 0);
      if (modalCanvasRec && els.modal.open) drawSingleRecord(modalCanvasRec, 0);
    } else {
      ensureLoop();
    }
  });

  els.loadBtn.addEventListener("click", renderNextBatch);

  els.resetBtn.addEventListener("click", () => {
    state.query = "";
    state.group = "all";
    state.onlyMedia = false;
    els.search.value = "";
    buildFilterControls();
    applyFilters();
  });

  // 启动！
  buildFilterControls();
  applyFilters();
})();
