/* 鳄梨口播动效编辑台 — 本地零 Token 自动配卡 + 8 款透明发布会动效组件 + 透明 WebM 导出引擎 */
(function () {
  "use strict";

  const STORAGE_KEY = "avocado_motion_deck_v1";

  // 8 款中文优先「发布会级」口播动效组件
  const TEMPLATES = [
    { id: "kinetic-title", name: "弹性主标题卡", short: "主标题", desc: "开场钩子 / 章节亮明观点" },
    { id: "kpi-odometer", name: "滚动数字里程表", short: "数字", desc: "讲数据、经验时长、结果对比" },
    { id: "callout-pill", name: "毛玻璃重点胶囊", short: "重点", desc: "提醒避坑、动作要点、核心词" },
    { id: "compare-split", name: "双条对比卡（误区 vs 正确）", short: "对比", desc: "前后对比、错误与正确拆解" },
    { id: "checklist-step", name: "步骤打钩清单卡", short: "步骤", desc: "1/2/3 方法步骤、实操清单" },
    { id: "quote-ribbon", name: "金句细线长条", short: "金句", desc: "底部金句收束、态度表达" },
    { id: "chapter-chip", name: "轻量角标提示", short: "角标", desc: "侧面不遮脸的小标签提醒" },
    { id: "cta-badge", name: "结尾互动引导卡", short: "结尾", desc: "关注、收藏、评论引导收尾" },
  ];

  // 莫兰迪 + 发布会高对比主题
  const THEMES = {
    blue: { name: "雾霾蓝", accent: "#7C8EA6", bg: "rgba(250,249,246,0.92)", ink: "#24272D", sub: "#5B606A", pillText: "#FFFFFF" },
    sage: { name: "鼠尾草绿", accent: "#8FA396", bg: "rgba(248,250,248,0.92)", ink: "#232A26", sub: "#58665E", pillText: "#FFFFFF" },
    clay: { name: "暖灰陶土", accent: "#B89D88", bg: "rgba(251,248,244,0.92)", ink: "#2D2722", sub: "#6E6157", pillText: "#FFFFFF" },
    obsidian: { name: "炭黑发布会", accent: "#7C8EA6", bg: "rgba(24,27,33,0.88)", ink: "#F7F6F2", sub: "#B8BCC6", pillText: "#FFFFFF" },
    pure: { name: "极简纯白", accent: "#2C2E33", bg: "rgba(255,255,255,0.95)", ink: "#1F2227", sub: "#616670", pillText: "#FFFFFF" },
  };

  // 快捷位置预设（相对画布百分比偏移）
  const POS_PRESETS = {
    top: { x: 0, y: -26 },
    center: { x: 0, y: 0 },
    lower: { x: 0, y: 20 },
    "left-low": { x: -16, y: 18 },
    "right-low": { x: 16, y: 18 },
  };

  // 示例口播 SRT（贴合健身教练干货口播场景）
  const SAMPLE_SRT = `1
00:00:00,000 --> 00:00:03,400
带了 5000 多节团课，我发现新手练肩最容易踩这个坑

2
00:00:03,400 --> 00:00:06,800
错误做法：耸肩借力硬推；正确做法：沉肩收核心再上推

3
00:00:06,800 --> 00:00:10,200
记住 3 步动作检查：站稳脚跟、下巴微收、肘部略微向前

4
00:00:10,200 --> 00:00:13,400
练的不是举多重，而是肌肉真正发力的控制感

5
00:00:13,400 --> 00:00:16,500
先收藏这条慢慢对照练，下一期拆解深蹲膝盖内扣`;

  const state = {
    ratio: "9:16", // '9:16' | '16:9'
    bg: "checker", // 'checker' | 'dark' | 'light'
    showChapter: true,
    showSubtitle: true,
    duration: 16.5,
    currentTime: 0.8,
    playing: false,
    selectedId: null,
    cards: [],
    aiBaseline: [], // 存 AI / 自动配卡的初始快照，用于导出审美对比 diff
    exporting: false,
    cancelExport: false,
  };

  // DOM 缓存
  const els = {
    canvas: document.getElementById("studio-canvas"),
    stageFrame: document.getElementById("stage-frame"),
    cardList: document.getElementById("card-list"),
    cardCountBadge: document.getElementById("card-count-badge"),
    timelineTrack: document.getElementById("timeline-track"),
    scrubber: document.getElementById("time-scrubber"),
    timeReadout: document.getElementById("time-readout"),
    btnPlayPause: document.getElementById("btn-play-pause"),
    cbChapter: document.getElementById("cb-show-chapter"),
    cbSubtitle: document.getElementById("cb-show-subtitle"),
    inspectorEmpty: document.getElementById("inspector-empty"),
    inspectorForm: document.getElementById("inspector-form"),
    fTemplate: document.getElementById("f-template"),
    fTitle: document.getElementById("f-title"),
    fSub: document.getElementById("f-sub"),
    fBadge: document.getElementById("f-badge"),
    fStart: document.getElementById("f-start"),
    fEnd: document.getElementById("f-end"),
    fX: document.getElementById("f-x"),
    fY: document.getElementById("f-y"),
    fScale: document.getElementById("f-scale"),
    fSpeed: document.getElementById("f-speed"),
    valX: document.getElementById("val-x"),
    valY: document.getElementById("val-y"),
    valScale: document.getElementById("val-scale"),
    valSpeed: document.getElementById("val-speed"),
    fSubtitle: document.getElementById("f-subtitle"),
    themeSwatches: document.getElementById("theme-swatches"),
    posPills: document.getElementById("pos-pills"),
    btnDelete: document.getElementById("btn-delete-card"),
    btnAdd: document.getElementById("btn-add-card"),
    btnAutoPair: document.getElementById("btn-auto-pair"),
    btnSample: document.getElementById("btn-load-sample"),
    srtFileInput: document.getElementById("srt-file-input"),
    btnPasteSrt: document.getElementById("btn-paste-srt"),
    pasteModal: document.getElementById("paste-modal"),
    pasteTextarea: document.getElementById("paste-textarea"),
    pasteClose: document.getElementById("paste-close"),
    pasteCancel: document.getElementById("paste-cancel"),
    pasteConfirm: document.getElementById("paste-confirm"),
    btnAiPrompt: document.getElementById("btn-ai-prompt"),
    btnImportJson: document.getElementById("btn-import-json"),
    importModal: document.getElementById("import-modal"),
    importTextarea: document.getElementById("import-textarea"),
    jsonFileInput: document.getElementById("json-file-input"),
    importClose: document.getElementById("import-close"),
    importCancel: document.getElementById("import-cancel"),
    importConfirm: document.getElementById("import-confirm"),
    btnExportJson: document.getElementById("btn-export-json"),
    btnExportDiff: document.getElementById("btn-export-diff"),
    btnExportPng: document.getElementById("btn-export-png"),
    btnExportVideo: document.getElementById("btn-export-video"),
    exportOverlay: document.getElementById("export-overlay"),
    exportStatusText: document.getElementById("export-status-text"),
    btnCancelExport: document.getElementById("btn-cancel-export"),
    toast: document.getElementById("toast"),
  };

  const ctx = els.canvas.getContext("2d");
  const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

  // ===========================
  // 基础工具
  // ===========================
  let toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("is-show"), 2200);
  }

  async function copyText(text, successMsg) {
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
      try { ok = document.execCommand("copy"); } catch (_) {}
      ta.remove();
    }
    toast(ok ? (successMsg || "已复制到剪贴板") : "复制失败，请手动复制");
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function fmtTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = (s % 60).toFixed(1).padStart(4, "0");
    return `${String(m).padStart(2, "0")}:${r}`;
  }

  function uid() {
    return "c_" + Math.random().toString(36).slice(2, 9);
  }

  function clamp(v, a = 0, b = 1) {
    return Math.min(b, Math.max(a, v));
  }

  function easeOutCubic(x) {
    return 1 - Math.pow(1 - clamp(x), 3);
  }

  function easeSpring(x) {
    const t = clamp(x);
    if (t === 0 || t === 1) return t;
    return 1 - Math.exp(-7 * t) * Math.cos(11 * t);
  }

  function rr(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function wrapLines(c, text, maxW, maxLines = 2) {
    const str = String(text || "").trim();
    if (!str) return [];
    const lines = [];
    let line = "";
    for (const ch of str) {
      const test = line + ch;
      if (c.measureText(test).width > maxW && line) {
        lines.push(line);
        line = ch;
        if (lines.length === maxLines - 1) break;
      } else {
        line = test;
      }
    }
    const used = lines.join("").length;
    const rem = str.slice(used);
    if (rem) {
      let last = rem;
      if (c.measureText(last).width > maxW) {
        while (last.length > 1 && c.measureText(last + "…").width > maxW) {
          last = last.slice(0, -1);
        }
        last += "…";
      }
      lines.push(last);
    }
    return lines;
  }

  // ===========================
  // SRT 与口播稿解析
  // ===========================
  function parseTimestamp(str) {
    const m = String(str).trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
    if (!m) return 0;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  }

  function parseSrtOrText(raw) {
    const text = String(raw || "").replace(/\r\n/g, "\n").trim();
    if (!text) return [];

    // 尝试标准 SRT
    if (text.includes("-->")) {
      const blocks = text.split(/\n{2,}/);
      const segs = [];
      for (const b of blocks) {
        const lines = b.split("\n").map((l) => l.trim()).filter(Boolean);
        const arrowIdx = lines.findIndex((l) => l.includes("-->"));
        if (arrowIdx === -1) continue;
        const [a, z] = lines[arrowIdx].split("-->");
        const start = Number(parseTimestamp(a).toFixed(2));
        const end = Number(Math.max(start + 1.2, parseTimestamp(z)).toFixed(2));
        const body = lines.slice(arrowIdx + 1).join(" ");
        if (body) segs.push({ start, end, text: body });
      }
      if (segs.length) return segs;
    }

    // 纯文本逐行自动估算时长
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    let cursor = 0;
    return lines.map((line) => {
      const dur = Number(Math.max(2.6, Math.min(5.2, line.length * 0.22 + 1.2)).toFixed(1));
      const seg = { start: Number(cursor.toFixed(2)), end: Number((cursor + dur).toFixed(2)), text: line };
      cursor += dur;
      return seg;
    });
  }

  // ===========================
  // 本地零 Token 语义配卡引擎
  // ===========================
  function pickCardForSegment(seg, idx, total) {
    const t = seg.text;
    const isFirst = idx === 0;
    const isLast = idx === total - 1 && total >= 3;
    const hasCompare = /错误|误区|对比|vs|VS|但是|别再|而是|正确/.test(t) && (t.includes("；") || t.includes(";") || t.includes("正确") || t.includes("vs"));
    const hasSteps = /[2-9]\s*步|[2-9]\s*个|[1-9][、.．]|先.*再.*|第一|第二|清单/.test(t);
    const hasNumber = /\d{2,}|\d+\s*[%％倍节天次秒]|5000|\d+,\d+/.test(t);
    const hasCta = /收藏|点赞|关注|评论|私信|下期|关注我|记得/.test(t);

    let template = "callout-pill";
    let theme = "blue";
    let badge = `0${idx + 1}`.slice(-2);
    let title = t.length > 16 ? t.slice(0, 15) + "…" : t;
    let sub = t.length > 16 ? t.slice(0, 28) : "";
    let pos = { x: 0, y: -22 };

    if (hasCompare) {
      template = "compare-split";
      theme = "clay";
      badge = "对比";
      const parts = t.split(/[；;]|正确做法[：:]/).map((s) => s.replace(/错误做法[：:]|误区[：:]/g, "").trim()).filter(Boolean);
      title = parts[0] || "常见误区";
      sub = parts[1] || "更推荐的做法";
      pos = { x: 0, y: -12 };
    } else if (hasNumber && isFirst) {
      template = "kpi-odometer";
      theme = "blue";
      badge = "实战数据";
      const numMatch = t.match(/\d[\d,]*\s*[\+＋%％万千节倍次天]*/);
      title = numMatch ? numMatch[0].replace(/\s+/g, "") + "+" : "核心数据";
      sub = t.replace(/，/g, " · ").slice(0, 22);
      pos = { x: 0, y: -22 };
    } else if (hasNumber) {
      template = "kpi-odometer";
      theme = "sage";
      badge = "关键数字";
      const numMatch = t.match(/\d[\d,]*\s*[\+＋%％万千节倍次天]*/);
      title = numMatch ? numMatch[0].trim() : title;
      sub = t.slice(0, 24);
      pos = { x: 0, y: -20 };
    } else if (hasSteps) {
      template = "checklist-step";
      theme = "sage";
      badge = "动作清单";
      title = t.split(/[：:]/)[0].slice(0, 14) || "动作检查清单";
      const rest = t.split(/[：:]/)[1] || t;
      sub = rest.replace(/[、，,]/g, " | ").slice(0, 34);
      pos = { x: 0, y: -12 };
    } else if (hasCta || isLast) {
      template = "cta-badge";
      theme = "obsidian";
      badge = "收藏备用";
      title = t.slice(0, 14);
      sub = t.slice(14, 34) || "点赞收藏 · 持续更新";
      pos = { x: 0, y: 18 };
    } else if (isFirst) {
      template = "kinetic-title";
      theme = "obsidian";
      badge = "开场重点";
      title = t.slice(0, 14);
      sub = t.slice(14, 32);
      pos = { x: 0, y: -22 };
    } else {
      template = idx % 2 === 0 ? "quote-ribbon" : "callout-pill";
      theme = idx % 2 === 0 ? "obsidian" : "blue";
      badge = idx % 2 === 0 ? "金句" : "核心要点";
      title = t.slice(0, 18);
      sub = t.length > 18 ? t.slice(18, 36) : "";
      pos = template === "quote-ribbon" ? { x: 0, y: 18 } : { x: 0, y: -24 };
    }

    return {
      id: uid(),
      template,
      title,
      sub,
      badge,
      start: seg.start,
      end: seg.end,
      x: pos.x,
      y: pos.y,
      scale: 1,
      speed: 1,
      theme,
      subtitle: t,
      edited: false,
    };
  }

  function applySegments(segs, keepToast) {
    if (!segs.length) {
      toast("没有识别到有效字幕内容");
      return;
    }
    state.cards = segs.map((s, i) => pickCardForSegment(s, i, segs.length));
    state.aiBaseline = JSON.parse(JSON.stringify(state.cards));
    state.duration = Math.max(4, ...state.cards.map((c) => Number(c.end) || 0));
    state.currentTime = Math.min(state.currentTime, state.duration);
    if (state.currentTime === 0) state.currentTime = 0.8;
    state.selectedId = state.cards[0] ? state.cards[0].id : null;
    syncAllUI();
    saveLocal();
    if (!keepToast) toast(`已解析 ${state.cards.length} 段口播并自动配卡（0 Token）`);
  }

  // ===========================
  // 8 款发布会透明动效绘制引擎
  // ===========================
  function renderCard(c, card, W, H, t) {
    const dur = Math.max(0.5, card.end - card.start);
    const localT = t - card.start;
    if (localT < 0 || localT > dur) return;

    const spd = Number(card.speed) || 1;
    const enterDur = 0.48 / spd;
    const exitDur = 0.34 / spd;
    const enterP = easeOutCubic(localT / enterDur);
    const springP = easeSpring(localT / (enterDur * 1.15));
    const exitP = localT > dur - exitDur ? 1 - easeOutCubic((localT - (dur - exitDur)) / exitDur) : 1;
    const alpha = clamp(enterP * exitP, 0, 1);

    const th = THEMES[card.theme] || THEMES.blue;
    const isPortrait = H > W;
    const unit = isPortrait ? W / 720 : H / 720;
    const scale = (Number(card.scale) || 1) * unit;

    const cx = W / 2 + (Number(card.x) || 0) / 100 * W;
    const cy = H / 2 + (Number(card.y) || 0) / 100 * H;

    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, cy + (1 - enterP) * 28 * unit - (1 - exitP) * 14 * unit);
    c.scale(scale, scale);

    // 柔和苹果阴影
    const cardW = isPortrait ? 590 : 620;

    if (card.template === "kinetic-title") {
      const h = card.sub ? 154 : 116;
      const sPop = 0.88 + 0.12 * springP;
      c.scale(sPop, sPop);
      c.shadowColor = "rgba(20,24,32,0.22)";
      c.shadowBlur = 32;
      c.shadowOffsetY = 12;
      c.fillStyle = th.bg;
      rr(c, -cardW / 2, -h / 2, cardW, h, 26);
      c.fill();
      c.shadowBlur = 0;

      // 左侧强调细条
      c.fillStyle = th.accent;
      rr(c, -cardW / 2, -h / 2 + 18, 8, h - 36, 4);
      c.fill();

      // 角标
      if (card.badge) {
        c.font = `600 18px ${FONT}`;
        const bw = c.measureText(card.badge).width + 24;
        c.fillStyle = th.accent;
        rr(c, -cardW / 2 + 30, -h / 2 + 20, bw, 30, 15);
        c.fill();
        c.fillStyle = th.pillText;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(card.badge, -cardW / 2 + 30 + bw / 2, -h / 2 + 35);
      }

      c.fillStyle = th.ink;
      c.textAlign = "left";
      c.textBaseline = "alphabetic";
      c.font = `700 40px ${FONT}`;
      c.fillText(card.title || "弹性主标题", -cardW / 2 + 30, card.sub ? 14 : 20, cardW - 60);
      if (card.sub) {
        c.fillStyle = th.sub;
        c.font = `500 22px ${FONT}`;
        c.fillText(card.sub, -cardW / 2 + 30, 52, cardW - 60);
      }
    } else if (card.template === "kpi-odometer") {
      const h = 178;
      c.shadowColor = "rgba(20,24,32,0.20)";
      c.shadowBlur = 30;
      c.shadowOffsetY = 12;
      c.fillStyle = th.bg;
      rr(c, -cardW / 2, -h / 2, cardW, h, 28);
      c.fill();
      c.shadowBlur = 0;

      // 数字滚动递增
      const rawNum = (card.title || "0").match(/[\d,]+/);
      let displayNum = card.title || "5000+";
      if (rawNum) {
        const target = parseInt(rawNum[0].replace(/,/g, ""), 10);
        const cur = Math.round(target * easeOutCubic(localT / (0.85 / spd)));
        const fmt = rawNum[0].includes(",") ? cur.toLocaleString("en-US") : String(cur);
        displayNum = card.title.replace(rawNum[0], fmt);
      }

      c.fillStyle = th.accent;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `600 18px ${FONT}`;
      c.fillText(card.badge || "核心数据", 0, -56);

      c.fillStyle = th.ink;
      c.font = `800 68px ${FONT}`;
      c.fillText(displayNum, 0, 2, cardW - 48);

      c.fillStyle = th.sub;
      c.font = `500 22px ${FONT}`;
      c.fillText(card.sub || "", 0, 58, cardW - 48);
    } else if (card.template === "callout-pill") {
      c.font = `650 30px ${FONT}`;
      const tw = Math.min(cardW - 80, c.measureText(card.title || "核心重点").width);
      const bText = card.badge || "重点";
      c.font = `600 19px ${FONT}`;
      const bw = c.measureText(bText).width + 28;
      const totalW = Math.min(cardW, tw + bw + 56);
      const h = card.sub ? 108 : 74;

      c.shadowColor = "rgba(20,24,32,0.18)";
      c.shadowBlur = 24;
      c.shadowOffsetY = 8;
      c.fillStyle = th.bg;
      rr(c, -totalW / 2, -h / 2, totalW, h, h > 80 ? 24 : 37);
      c.fill();
      c.shadowBlur = 0;

      c.fillStyle = th.accent;
      rr(c, -totalW / 2 + 16, -h / 2 + (card.sub ? 18 : 19), bw, 36, 18);
      c.fill();
      c.fillStyle = th.pillText;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `600 18px ${FONT}`;
      c.fillText(bText, -totalW / 2 + 16 + bw / 2, -h / 2 + (card.sub ? 36 : 37));

      c.fillStyle = th.ink;
      c.textAlign = "left";
      c.font = `700 28px ${FONT}`;
      c.fillText(card.title || "核心重点", -totalW / 2 + bw + 32, -h / 2 + (card.sub ? 38 : 39), totalW - bw - 48);

      if (card.sub) {
        c.fillStyle = th.sub;
        c.font = `500 20px ${FONT}`;
        c.fillText(card.sub, -totalW / 2 + 20, 26, totalW - 40);
      }
    } else if (card.template === "compare-split") {
      const gap = 14;
      const rowH = 82;
      const p1 = easeOutCubic(localT / (0.38 / spd));
      const p2 = easeOutCubic((localT - 0.18 / spd) / (0.38 / spd));

      // 错误 / 上条
      c.save();
      c.globalAlpha *= p1;
      c.translate(-(1 - p1) * 32, 0);
      c.fillStyle = "rgba(250,244,242,0.94)";
      c.shadowColor = "rgba(20,24,32,0.16)";
      c.shadowBlur = 20;
      c.shadowOffsetY = 8;
      rr(c, -cardW / 2, -rowH - gap / 2, cardW, rowH, 20);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = "#B86E65";
      rr(c, -cardW / 2 + 18, -rowH - gap / 2 + 22, 38, 38, 19);
      c.fill();
      c.fillStyle = "#fff";
      c.font = `700 22px ${FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("✕", -cardW / 2 + 37, -rowH / 2 - gap / 2);
      c.fillStyle = "#2E2524";
      c.textAlign = "left";
      c.font = `650 26px ${FONT}`;
      c.fillText(card.title || "常见误区", -cardW / 2 + 72, -rowH / 2 - gap / 2, cardW - 92);
      c.restore();

      // 正确 / 下条
      c.save();
      c.globalAlpha *= p2;
      c.translate((1 - p2) * 32, 0);
      c.fillStyle = "rgba(241,247,243,0.95)";
      c.shadowColor = "rgba(20,24,32,0.16)";
      c.shadowBlur = 20;
      c.shadowOffsetY = 8;
      rr(c, -cardW / 2, gap / 2, cardW, rowH, 20);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = "#62826E";
      rr(c, -cardW / 2 + 18, gap / 2 + 22, 38, 38, 19);
      c.fill();
      c.fillStyle = "#fff";
      c.font = `700 22px ${FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("✓", -cardW / 2 + 37, rowH / 2 + gap / 2);
      c.fillStyle = "#212B25";
      c.textAlign = "left";
      c.font = `650 26px ${FONT}`;
      c.fillText(card.sub || "正确做法", -cardW / 2 + 72, rowH / 2 + gap / 2, cardW - 92);
      c.restore();
    } else if (card.template === "checklist-step") {
      const steps = String(card.sub || "第一步|第二步|第三步")
        .split(/[|｜、，,]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4);
      const rowH = 48;
      const h = 76 + steps.length * rowH;

      c.shadowColor = "rgba(20,24,32,0.18)";
      c.shadowBlur = 28;
      c.shadowOffsetY = 10;
      c.fillStyle = th.bg;
      rr(c, -cardW / 2, -h / 2, cardW, h, 26);
      c.fill();
      c.shadowBlur = 0;

      c.fillStyle = th.ink;
      c.textAlign = "left";
      c.textBaseline = "middle";
      c.font = `700 28px ${FONT}`;
      c.fillText(card.title || "动作检查清单", -cardW / 2 + 28, -h / 2 + 38, cardW - 56);

      steps.forEach((st, i) => {
        const sp = easeOutCubic((localT - i * 0.28 / spd) / (0.3 / spd));
        const y = -h / 2 + 76 + i * rowH + 14;
        c.save();
        c.globalAlpha *= sp;
        c.fillStyle = th.accent;
        rr(c, -cardW / 2 + 28, y - 14, 28, 28, 9);
        c.fill();
        c.fillStyle = "#fff";
        c.font = `700 17px ${FONT}`;
        c.textAlign = "center";
        c.fillText("✓", -cardW / 2 + 42, y + 1);
        c.fillStyle = th.ink;
        c.textAlign = "left";
        c.font = `550 24px ${FONT}`;
        c.fillText(st, -cardW / 2 + 70, y + 1, cardW - 96);
        c.restore();
      });
    } else if (card.template === "quote-ribbon") {
      const h = card.sub ? 116 : 84;
      c.shadowColor = "rgba(20,24,32,0.2)";
      c.shadowBlur = 26;
      c.shadowOffsetY = 10;
      c.fillStyle = th.bg;
      rr(c, -cardW / 2, -h / 2, cardW, h, 18);
      c.fill();
      c.shadowBlur = 0;

      c.fillStyle = th.accent;
      c.fillRect(-cardW / 2 + 20, -h / 2 + 18, 6, h - 36);

      c.fillStyle = th.ink;
      c.textAlign = "left";
      c.textBaseline = "middle";
      c.font = `700 30px ${FONT}`;
      c.fillText(card.title || "真正重要的是控制感", -cardW / 2 + 42, card.sub ? -16 : 2, cardW - 64);

      if (card.sub) {
        c.fillStyle = th.sub;
        c.font = `500 20px ${FONT}`;
        c.fillText(card.sub, -cardW / 2 + 42, 26, cardW - 64);
      }
    } else if (card.template === "chapter-chip") {
      const w = 310;
      const h = 84;
      c.shadowColor = "rgba(20,24,32,0.16)";
      c.shadowBlur = 20;
      c.shadowOffsetY = 8;
      c.fillStyle = th.bg;
      rr(c, -w / 2, -h / 2, w, h, 18);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = th.accent;
      c.textAlign = "left";
      c.textBaseline = "middle";
      c.font = `700 15px ${FONT}`;
      c.fillText(card.badge || "POINT", -w / 2 + 20, -18);
      c.fillStyle = th.ink;
      c.font = `650 24px ${FONT}`;
      c.fillText(card.title || "小贴士", -w / 2 + 20, 14, w - 40);
    } else if (card.template === "cta-badge") {
      const h = 112;
      const sPop = 0.85 + 0.15 * springP;
      c.scale(sPop, sPop);
      c.shadowColor = "rgba(20,24,32,0.22)";
      c.shadowBlur = 28;
      c.shadowOffsetY = 10;
      c.fillStyle = th.bg;
      rr(c, -cardW / 2, -h / 2, cardW, h, 56);
      c.fill();
      c.shadowBlur = 0;

      c.fillStyle = th.accent;
      rr(c, -cardW / 2 + 22, -30, 60, 60, 30);
      c.fill();
      c.fillStyle = "#fff";
      c.font = `700 26px ${FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("★", -cardW / 2 + 52, 2);

      c.fillStyle = th.ink;
      c.textAlign = "left";
      c.font = `700 29px ${FONT}`;
      c.fillText(card.title || "收藏备用", -cardW / 2 + 100, -12, cardW - 130);
      c.fillStyle = th.sub;
      c.font = `500 20px ${FONT}`;
      c.fillText(card.sub || "关注我 · 持续更新", -cardW / 2 + 100, 24, cardW - 130);
    }

    c.restore();
  }

  function renderFrame(c, W, H, t) {
    c.clearRect(0, 0, W, H);
    const isPortrait = H > W;
    const unit = isPortrait ? W / 720 : H / 720;

    // 常驻顶部章节进度条
    if (state.showChapter && state.cards.length > 0) {
      const progress = state.duration > 0 ? clamp(t / state.duration) : 0;
      const barY = 30 * unit;
      const barH = 6 * unit;
      const barX = 36 * unit;
      const barW = W - barX * 2;
      c.save();
      c.fillStyle = "rgba(255,255,255,0.45)";
      rr(c, barX, barY, barW, barH, barH / 2);
      c.fill();
      c.fillStyle = "#7C8EA6";
      rr(c, barX, barY, Math.max(barH, barW * progress), barH, barH / 2);
      c.fill();

      const active = state.cards.find((x) => t >= x.start && t <= x.end);
      if (active) {
        c.font = `600 ${Math.round(20 * unit)}px ${FONT}`;
        const label = `${active.badge || "章节"} · ${active.title || ""}`;
        const lw = Math.min(barW, c.measureText(label).width + 24 * unit);
        c.fillStyle = "rgba(250,249,246,0.82)";
        rr(c, barX, barY + 14 * unit, lw, 32 * unit, 16 * unit);
        c.fill();
        c.fillStyle = "#2C2E33";
        c.textAlign = "left";
        c.textBaseline = "middle";
        c.fillText(label, barX + 12 * unit, barY + 30 * unit, lw - 24 * unit);
      }
      c.restore();
    }

    // 所有当前时间激活的动效卡
    for (const card of state.cards) {
      renderCard(c, card, W, H, t);
    }

    // 可选底部口播字幕预览（默认仅方便看卡点，不需要进导出时关掉即可）
    if (state.showSubtitle) {
      const active = state.cards.find((x) => t >= x.start && t <= x.end);
      if (active && active.subtitle) {
        c.save();
        c.font = `600 ${Math.round(28 * unit)}px ${FONT}`;
        const lines = wrapLines(c, active.subtitle, W * 0.84, 2);
        const lineH = 38 * unit;
        const startY = H - (isPortrait ? 130 : 88) * unit - (lines.length - 1) * lineH / 2;
        c.textAlign = "center";
        c.textBaseline = "middle";
        lines.forEach((line, i) => {
          const y = startY + i * lineH;
          c.lineWidth = 6 * unit;
          c.strokeStyle = "rgba(20,24,30,0.68)";
          c.strokeText(line, W / 2, y);
          c.fillStyle = "#FFFFFF";
          c.fillText(line, W / 2, y);
        });
        c.restore();
      }
    }
  }

  function canvasSize() {
    return state.ratio === "9:16" ? { w: 720, h: 1280 } : { w: 1280, h: 720 };
  }

  function drawCurrent() {
    const { w, h } = canvasSize();
    if (els.canvas.width !== w || els.canvas.height !== h) {
      els.canvas.width = w;
      els.canvas.height = h;
    }
    renderFrame(ctx, w, h, state.currentTime);
    els.timeReadout.textContent = `${fmtTime(state.currentTime)} / ${fmtTime(state.duration)}`;
    els.scrubber.max = String(state.duration);
    els.scrubber.value = String(state.currentTime);
    const ph = els.timelineTrack.querySelector(".tl-playhead");
    if (ph && state.duration > 0) {
      ph.style.left = `${clamp(state.currentTime / state.duration) * 100}%`;
    }
  }

  // 播放循环
  let rafId = null;
  let lastTs = 0;
  function playLoop(ts) {
    if (!state.playing) {
      rafId = null;
      return;
    }
    if (!lastTs) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    state.currentTime += dt;
    if (state.currentTime >= state.duration) {
      state.currentTime = 0;
    }
    drawCurrent();
    rafId = requestAnimationFrame(playLoop);
  }

  function setPlaying(p) {
    state.playing = p;
    els.btnPlayPause.textContent = p ? "⏸ 暂停" : "▶ 播放";
    if (p) {
      lastTs = 0;
      if (!rafId) rafId = requestAnimationFrame(playLoop);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  // ===========================
  // UI 渲染与联动
  // ===========================
  function renderCardList() {
    els.cardCountBadge.textContent = `${state.cards.length} 张`;
    els.cardList.innerHTML = "";
    state.cards.forEach((card, i) => {
      const tpl = TEMPLATES.find((t) => t.id === card.template);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "deck-item" + (card.id === state.selectedId ? " is-selected" : "");
      btn.innerHTML = `
        <div class="deck-item-top">
          <span>#${String(i + 1).padStart(2, "0")} · ${fmtTime(card.start)} → ${fmtTime(card.end)}</span>
          <span class="deck-item-type">${tpl ? tpl.short : card.template}</span>
        </div>
        <div class="deck-item-title">${card.title || "未命名动效卡"}</div>
        <div class="deck-item-sub">${card.subtitle || card.sub || ""}</div>
        ${card.edited ? '<span class="deck-item-edited">● 已手动微调</span>' : ""}
      `;
      btn.addEventListener("click", () => {
        state.selectedId = card.id;
        state.currentTime = Math.min(card.end - 0.1, card.start + 0.65);
        syncAllUI();
      });
      els.cardList.appendChild(btn);
    });
  }

  function renderTimeline() {
    els.timelineTrack.innerHTML = "";
    const dur = Math.max(1, state.duration);
    state.cards.forEach((card) => {
      const block = document.createElement("button");
      block.type = "button";
      block.className = "tl-block" + (card.id === state.selectedId ? " is-selected" : "");
      const left = clamp(card.start / dur) * 100;
      const width = Math.max(3, clamp((card.end - card.start) / dur) * 100);
      const th = THEMES[card.theme] || THEMES.blue;
      block.style.left = `${left}%`;
      block.style.width = `${width}%`;
      block.style.background = th.accent;
      block.textContent = card.title || card.badge || "卡";
      block.title = `${card.title} (${fmtTime(card.start)}–${fmtTime(card.end)})`;
      block.addEventListener("click", () => {
        state.selectedId = card.id;
        state.currentTime = Math.min(card.end - 0.1, card.start + 0.65);
        syncAllUI();
      });
      els.timelineTrack.appendChild(block);
    });
    const ph = document.createElement("div");
    ph.className = "tl-playhead";
    ph.style.left = `${clamp(state.currentTime / dur) * 100}%`;
    els.timelineTrack.appendChild(ph);
  }

  function renderInspector() {
    const card = state.cards.find((c) => c.id === state.selectedId);
    if (!card) {
      els.inspectorEmpty.hidden = false;
      els.inspectorForm.hidden = true;
      els.btnDelete.disabled = true;
      return;
    }
    els.inspectorEmpty.hidden = true;
    els.inspectorForm.hidden = false;
    els.btnDelete.disabled = false;

    els.fTemplate.value = card.template;
    els.fTitle.value = card.title || "";
    els.fSub.value = card.sub || "";
    els.fBadge.value = card.badge || "";
    els.fStart.value = card.start;
    els.fEnd.value = card.end;
    els.fX.value = card.x || 0;
    els.fY.value = card.y || 0;
    els.fScale.value = card.scale || 1;
    els.fSpeed.value = card.speed || 1;
    els.valX.textContent = card.x || 0;
    els.valY.textContent = card.y || 0;
    els.valScale.textContent = Number(card.scale || 1).toFixed(2);
    els.valSpeed.textContent = Number(card.speed || 1).toFixed(1);
    els.fSubtitle.value = card.subtitle || "";

    els.themeSwatches.querySelectorAll(".swatch-btn").forEach((sw) => {
      sw.classList.toggle("is-active", sw.dataset.theme === card.theme);
    });
  }

  function syncAllUI() {
    renderCardList();
    renderTimeline();
    renderInspector();
    drawCurrent();
  }

  function updateSelected(patch) {
    const card = state.cards.find((c) => c.id === state.selectedId);
    if (!card) return;
    Object.assign(card, patch, { edited: true });
    state.duration = Math.max(4, ...state.cards.map((c) => Number(c.end) || 0));
    renderCardList();
    renderTimeline();
    drawCurrent();
    saveLocal();
  }

  function saveLocal() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ratio: state.ratio,
          showChapter: state.showChapter,
          showSubtitle: state.showSubtitle,
          cards: state.cards,
          aiBaseline: state.aiBaseline,
        })
      );
    } catch (_) {}
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (Array.isArray(d.cards) && d.cards.length) {
        state.ratio = d.ratio === "16:9" ? "16:9" : "9:16";
        state.showChapter = d.showChapter !== false;
        state.showSubtitle = d.showSubtitle !== false;
        state.cards = d.cards;
        state.aiBaseline = Array.isArray(d.aiBaseline) ? d.aiBaseline : JSON.parse(JSON.stringify(d.cards));
        state.duration = Math.max(4, ...state.cards.map((c) => Number(c.end) || 0));
        state.selectedId = state.cards[0].id;
        state.currentTime = Math.min(state.duration, state.cards[0].start + 0.65);
        return true;
      }
    } catch (_) {}
    return false;
  }

  // ===========================
  // 导出透明 WebM 视频（真 Alpha 通道）
  // ===========================
  async function exportTransparentWebM() {
    if (!state.cards.length) {
      toast("还没有动效卡可以导出");
      return;
    }
    if (typeof MediaRecorder === "undefined" || !els.canvas.captureStream) {
      toast("当前浏览器不支持直接导出透明视频，请换 Chrome / Edge 或先导出 PNG");
      return;
    }

    const mimeCandidates = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

    setPlaying(false);
    state.exporting = true;
    state.cancelExport = false;
    els.exportOverlay.hidden = false;
    els.exportStatusText.textContent = "准备透明渲染…";

    const { w, h } = canvasSize();
    const fps = 30;
    const totalFrames = Math.max(1, Math.ceil(state.duration * fps));

    // 用独立离屏画布录制，保持纯净 Alpha
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");

    const stream = off.captureStream(fps);
    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 6_000_000,
    });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise((resolve) => {
      recorder.onstop = resolve;
    });

    recorder.start();
    const frameIntervalMs = 1000 / fps;

    for (let f = 0; f <= totalFrames; f++) {
      if (state.cancelExport) break;
      const t = f / fps;
      renderFrame(octx, w, h, t);
      if (f % 10 === 0 || f === totalFrames) {
        const pct = Math.round((f / totalFrames) * 100);
        els.exportStatusText.textContent = `正在渲染透明视频 ${pct}%（${fmtTime(t)} / ${fmtTime(state.duration)}）`;
      }
      await new Promise((r) => setTimeout(r, frameIntervalMs));
    }

    recorder.stop();
    await donePromise;
    stream.getTracks().forEach((tr) => tr.stop());

    els.exportOverlay.hidden = true;
    state.exporting = false;

    if (state.cancelExport) {
      toast("已取消导出");
      return;
    }

    const blob = new Blob(chunks, { type: mimeType || "video/webm" });
    downloadBlob(blob, `avocado-motion-overlay-${state.ratio.replace(":", "x")}.webm`);
    toast("透明视频已导出（.webm），拖进剪映叠在原口播上方即可");
  }

  // ===========================
  // 初始化控件与事件绑定
  // ===========================
  TEMPLATES.forEach((t) => {
    const opt = document.createElement("option");
    opt.value = t.id;
    opt.textContent = `${t.name} — ${t.desc}`;
    els.fTemplate.appendChild(opt);
  });

  Object.entries(THEMES).forEach(([key, th]) => {
    const sw = document.createElement("button");
    sw.type = "button";
    sw.className = "swatch-btn";
    sw.dataset.theme = key;
    sw.title = th.name;
    sw.style.background = key === "obsidian" ? "#24272D" : th.accent;
    sw.addEventListener("click", () => {
      updateSelected({ theme: key });
      renderInspector();
    });
    els.themeSwatches.appendChild(sw);
  });

  // 表单联动
  els.fTemplate.addEventListener("change", () => updateSelected({ template: els.fTemplate.value }));
  els.fTitle.addEventListener("input", () => updateSelected({ title: els.fTitle.value }));
  els.fSub.addEventListener("input", () => updateSelected({ sub: els.fSub.value }));
  els.fBadge.addEventListener("input", () => updateSelected({ badge: els.fBadge.value }));
  els.fSubtitle.addEventListener("input", () => updateSelected({ subtitle: els.fSubtitle.value }));
  els.fStart.addEventListener("change", () => {
    const s = Math.max(0, Number(els.fStart.value) || 0);
    const card = state.cards.find((c) => c.id === state.selectedId);
    const e = card ? Math.max(s + 0.5, Number(card.end)) : s + 3;
    updateSelected({ start: s, end: e });
    els.fEnd.value = e;
  });
  els.fEnd.addEventListener("change", () => {
    const card = state.cards.find((c) => c.id === state.selectedId);
    const s = card ? Number(card.start) : 0;
    const e = Math.max(s + 0.5, Number(els.fEnd.value) || s + 2);
    updateSelected({ end: e });
  });
  els.fX.addEventListener("input", () => {
    els.valX.textContent = els.fX.value;
    updateSelected({ x: Number(els.fX.value) });
  });
  els.fY.addEventListener("input", () => {
    els.valY.textContent = els.fY.value;
    updateSelected({ y: Number(els.fY.value) });
  });
  els.fScale.addEventListener("input", () => {
    els.valScale.textContent = Number(els.fScale.value).toFixed(2);
    updateSelected({ scale: Number(els.fScale.value) });
  });
  els.fSpeed.addEventListener("input", () => {
    els.valSpeed.textContent = Number(els.fSpeed.value).toFixed(1);
    updateSelected({ speed: Number(els.fSpeed.value) });
  });

  els.posPills.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = POS_PRESETS[btn.dataset.pos];
      if (!p) return;
      updateSelected({ x: p.x, y: p.y });
      renderInspector();
    });
  });

  // 比例 / 背景 / 辅助开关
  document.querySelectorAll("[data-ratio]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ratio = btn.dataset.ratio;
      document.querySelectorAll("[data-ratio]").forEach((b) => b.classList.toggle("is-active", b === btn));
      els.stageFrame.classList.toggle("ratio-9-16", state.ratio === "9:16");
      els.stageFrame.classList.toggle("ratio-16-9", state.ratio === "16:9");
      drawCurrent();
      saveLocal();
    });
  });

  document.querySelectorAll("[data-bg]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.bg = btn.dataset.bg;
      document.querySelectorAll("[data-bg]").forEach((b) => b.classList.toggle("is-active", b === btn));
      els.stageFrame.classList.remove("bg-checker", "bg-dark", "bg-light");
      els.stageFrame.classList.add(`bg-${state.bg}`);
    });
  });

  els.cbChapter.addEventListener("change", () => {
    state.showChapter = els.cbChapter.checked;
    drawCurrent();
    saveLocal();
  });

  els.cbSubtitle.addEventListener("change", () => {
    state.showSubtitle = els.cbSubtitle.checked;
    drawCurrent();
    saveLocal();
  });

  // 播放与进度条
  els.btnPlayPause.addEventListener("click", () => setPlaying(!state.playing));
  els.scrubber.addEventListener("input", () => {
    state.currentTime = Number(els.scrubber.value) || 0;
    drawCurrent();
  });

  // 加卡 / 删卡 / 重新配卡 / 载入示例
  els.btnAdd.addEventListener("click", () => {
    const start = Number(state.currentTime.toFixed(1));
    const card = {
      id: uid(),
      template: "callout-pill",
      title: "新建重点提示",
      sub: "点右侧面板改文字、配色和速度",
      badge: "重点",
      start,
      end: Number((start + 3).toFixed(1)),
      x: 0,
      y: -18,
      scale: 1,
      speed: 1,
      theme: "blue",
      subtitle: "",
      edited: true,
    };
    state.cards.push(card);
    state.selectedId = card.id;
    state.duration = Math.max(state.duration, card.end);
    syncAllUI();
    saveLocal();
    toast("已新增一张动效卡");
  });

  els.btnDelete.addEventListener("click", () => {
    const idx = state.cards.findIndex((c) => c.id === state.selectedId);
    if (idx === -1) return;
    state.cards.splice(idx, 1);
    state.selectedId = state.cards[Math.min(idx, state.cards.length - 1)]?.id || null;
    state.duration = Math.max(4, ...state.cards.map((c) => Number(c.end) || 0));
    syncAllUI();
    saveLocal();
    toast("已删除该动效卡");
  });

  els.btnAutoPair.addEventListener("click", () => {
    if (!state.cards.length) {
      applySegments(parseSrtOrText(SAMPLE_SRT));
      return;
    }
    const segs = state.cards.map((c) => ({ start: c.start, end: c.end, text: c.subtitle || c.title }));
    applySegments(segs);
  });

  els.btnSample.addEventListener("click", () => {
    applySegments(parseSrtOrText(SAMPLE_SRT));
  });

  // 上传 SRT / 粘贴弹窗
  els.srtFileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => applySegments(parseSrtOrText(String(reader.result || "")));
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  });

  els.btnPasteSrt.addEventListener("click", () => {
    els.pasteTextarea.value = "";
    els.pasteModal.showModal();
  });
  els.pasteClose.addEventListener("click", () => els.pasteModal.close());
  els.pasteCancel.addEventListener("click", () => els.pasteModal.close());
  els.pasteConfirm.addEventListener("click", () => {
    const segs = parseSrtOrText(els.pasteTextarea.value);
    if (segs.length) {
      applySegments(segs);
      els.pasteModal.close();
    } else {
      toast("请先粘贴 SRT 或至少一行口播文字");
    }
  });

  // 复制「AI 精排词」（一次 Token 搞定语义配卡）
  els.btnAiPrompt.addEventListener("click", () => {
    const segsText = state.cards
      .map((c, i) => `${i + 1}. [${c.start}s–${c.end}s] ${c.subtitle || c.title}`)
      .join("\n");
    const prompt = `你是我的口播视频动效导演。请根据下面的口播时间轴，为每段挑最合适的动效卡并返回纯 JSON（不要解释文字）。
风格要求：克制、发布会质感、中文优先、去 AI 味、不要 PPT 式堆砌。

可用模板 template（8选1）：
${TEMPLATES.map((t) => `- ${t.id}（${t.name}：${t.desc}）`).join("\n")}

可用配色 theme：blue（雾霾蓝）/ sage（鼠尾草绿）/ clay（暖灰陶土）/ obsidian（炭黑）/ pure（纯白）

当前口播分段：
${segsText}

请返回 JSON 格式：
{"ratio":"${state.ratio}","cards":[{"template":"...","title":"短标题≤12字","sub":"副标题或对比下条/步骤用|分隔","badge":"2-4字角标","start":0,"end":3.4,"x":0,"y":-20,"scale":1,"speed":1,"theme":"obsidian","subtitle":"原句"}]}`;
    copyText(prompt, "已复制 AI 精排词！粘给 Claude/Gemini 后把返回的 JSON 点「导入 JSON」即可");
  });

  // 导入 / 导出工程 JSON + 审美对比 diff
  els.btnImportJson.addEventListener("click", () => {
    els.importTextarea.value = "";
    els.importModal.showModal();
  });
  els.importClose.addEventListener("click", () => els.importModal.close());
  els.importCancel.addEventListener("click", () => els.importModal.close());
  els.jsonFileInput.addEventListener("change", (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { els.importTextarea.value = String(r.result || ""); };
    r.readAsText(f, "utf-8");
    e.target.value = "";
  });
  els.importConfirm.addEventListener("click", () => {
    try {
      const raw = els.importTextarea.value.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : parsed.cards;
      if (!Array.isArray(list) || !list.length) throw new Error("missing cards");
      state.cards = list.map((c) => ({
        id: c.id || uid(),
        template: TEMPLATES.some((t) => t.id === c.template) ? c.template : "callout-pill",
        title: c.title || "标题",
        sub: c.sub || "",
        badge: c.badge || "",
        start: Number(c.start) || 0,
        end: Math.max((Number(c.start) || 0) + 0.5, Number(c.end) || 3),
        x: Number(c.x) || 0,
        y: Number(c.y) || -18,
        scale: Number(c.scale) || 1,
        speed: Number(c.speed) || 1,
        theme: THEMES[c.theme] ? c.theme : "blue",
        subtitle: c.subtitle || "",
        edited: false,
      }));
      state.aiBaseline = JSON.parse(JSON.stringify(state.cards));
      if (parsed.ratio === "16:9" || parsed.ratio === "9:16") {
        state.ratio = parsed.ratio;
      }
      state.duration = Math.max(4, ...state.cards.map((c) => c.end));
      state.selectedId = state.cards[0].id;
      state.currentTime = state.cards[0].start + 0.6;
      els.stageFrame.classList.toggle("ratio-9-16", state.ratio === "9:16");
      els.stageFrame.classList.toggle("ratio-16-9", state.ratio === "16:9");
      syncAllUI();
      saveLocal();
      els.importModal.close();
      toast(`成功导入 ${state.cards.length} 张动效卡`);
    } catch (_) {
      toast("JSON 格式有误，请确认只包含合法的 JSON");
    }
  });

  els.btnExportJson.addEventListener("click", () => {
    const payload = {
      ratio: state.ratio,
      duration: state.duration,
      exportedAt: new Date().toISOString(),
      cards: state.cards,
      aiBaseline: state.aiBaseline,
    };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), "avocado-motion-project.json");
    toast("工程 JSON 已下载");
  });

  els.btnExportDiff.addEventListener("click", () => {
    const diffs = [];
    state.cards.forEach((cur, i) => {
      const base = state.aiBaseline[i];
      if (!base) return;
      const changes = {};
      ["template", "theme", "x", "y", "scale", "speed", "title", "badge"].forEach((k) => {
        if (String(base[k]) !== String(cur[k])) changes[k] = { before: base[k], after: cur[k] };
      });
      if (Object.keys(changes).length) diffs.push({ index: i + 1, subtitle: cur.subtitle, changes });
    });
    const text = diffs.length
      ? `这是我本次手动调整后的动效审美偏好对比（以后请优先按 after 的风格给我排片）：\n${JSON.stringify(diffs, null, 2)}`
      : "本次还没有与初始配卡不同的手动改动。";
    copyText(text, diffs.length ? `已复制 ${diffs.length} 处审美修改对比` : "暂无修改差异");
  });

  els.btnExportPng.addEventListener("click", () => {
    const { w, h } = canvasSize();
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    renderFrame(off.getContext("2d"), w, h, state.currentTime);
    off.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `avocado-frame-${fmtTime(state.currentTime).replace(":", "-")}.png`);
        toast("当前帧透明 PNG 已下载");
      }
    }, "image/png");
  });

  els.btnExportVideo.addEventListener("click", exportTransparentWebM);
  els.btnCancelExport.addEventListener("click", () => { state.cancelExport = true; });

  // 启动：优先恢复上次本地编辑状态，否则载入示例口播稿
  if (!loadLocal()) {
    applySegments(parseSrtOrText(SAMPLE_SRT), true);
  } else {
    els.stageFrame.classList.toggle("ratio-9-16", state.ratio === "9:16");
    els.stageFrame.classList.toggle("ratio-16-9", state.ratio === "16:9");
    document.querySelectorAll("[data-ratio]").forEach((b) => b.classList.toggle("is-active", b.dataset.ratio === state.ratio));
    els.cbChapter.checked = state.showChapter;
    els.cbSubtitle.checked = state.showSubtitle;
    syncAllUI();
  }
})();
