(function () {
  "use strict";

  const D = window.SKY_DATA;
  const STORE_KEY = "sky-companion-v1";
  const SKY_TZ = "America/Los_Angeles"; // 光遇伺服器時間（太平洋時間）

  /* ---------- 儲存 ---------- */

  const defaults = () => ({
    theme: "light",
    daily: { date: "", done: {}, quests: ["與一位好友擊掌", "在雲野收集 10 個光芒", "在暮土重溫 1 位先祖回憶", "坐在長椅上欣賞風景"] },
    runs: { date: "", done: {} },
    wings: {},
    reminders: {},
    notified: {},
    season: { candles: 0, owned: {}, endDate: D.season.endDate, items: D.season.items.slice() },
    spirit: { candles: 0, hearts: 0, ac: 0, owned: {}, nextDate: "" }
  });

  let state;
  try {
    state = Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE_KEY) || "{}"));
  } catch (e) {
    state = defaults();
  }
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- 時間（以光遇伺服器的太平洋時間計算） ---------- */

  const ptFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: SKY_TZ, hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short"
  });
  const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  function pt(date = new Date()) {
    const p = {};
    for (const part of ptFormatter.formatToParts(date)) p[part.type] = part.value;
    return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second, wd: WEEKDAYS[p.weekday] };
  }
  const ptDateKey = () => { const p = pt(); return `${p.y}-${String(p.mo).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`; };
  const secsIntoDay = (p) => p.h * 3600 + p.mi * 60 + p.s;

  // 把太平洋時間的某日 00:00 換成實際時間戳
  function ptMidnight(dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const guess = Date.UTC(y, m - 1, d);
    const p = pt(new Date(guess));
    const asUtc = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
    return guess - (asUtc - guess);
  }

  function nextThursdayKey() {
    const p = pt();
    const add = (4 - p.wd + 7) % 7 || 7;
    const t = new Date(Date.UTC(p.y, p.mo - 1, p.d + add));
    return t.toISOString().slice(0, 10);
  }
  if (!state.spirit.nextDate) state.spirit.nextDate = nextThursdayKey();

  function fmtDuration(sec) {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400);
    const h = String(Math.floor((sec % 86400) / 3600)).padStart(2, "0");
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return d > 0 ? `${d} 天 ${h}:${m}:${s}` : `${h}:${m}:${s}`;
  }
  const localTime = (ms) => new Date(ms).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
  const localDateTime = (ms) => new Date(ms).toLocaleString("zh-TW", { month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });

  /* ---------- 定時活動 ---------- */

  const every2h = (minute, duration) => () => {
    const p = pt();
    const elapsed = (p.h % 2) * 3600 + p.mi * 60 + p.s;
    const since = (elapsed - minute * 60 + 7200) % 7200;
    let until = minute * 60 - elapsed;
    if (until <= 0) until += 7200;
    return { until, active: since < duration * 60, remaining: duration * 60 - since };
  };

  const EVENTS = [
    { id: "reset", name: "每日重置", icon: "restart_alt", where: "全地圖", rule: "每天 00:00（太平洋時間）",
      calc: () => ({ until: 86400 - secsIntoDay(pt()), active: false }) },
    { id: "grandma", name: "老奶奶晚餐", icon: "restaurant", where: "雨林・秘密花園", rule: "每偶數小時 :35 開始，持續約 10 分鐘",
      calc: every2h(35, 10) },
    { id: "geyser", name: "污染間歇泉", icon: "water_drop", where: "雨林・溪流", rule: "每偶數小時 :05 開始，持續約 10 分鐘",
      calc: every2h(5, 10) },
    { id: "turtle", name: "聖島海龜", icon: "waves", where: "雲野・聖島", rule: "每偶數小時 :50 開始，持續約 10 分鐘",
      calc: every2h(50, 10) },
    { id: "eden", name: "伊甸獻祭重置", icon: "cyclone", where: "伊甸之眼", rule: "每週日 00:00（太平洋時間）",
      calc: () => {
        const p = pt();
        let until = ((7 - p.wd) % 7) * 86400 - secsIntoDay(p);
        if (until <= 0) until += 7 * 86400;
        return { until, active: false };
      } },
    { id: "spirit", name: "旅行先祖到訪", icon: "hiking", where: "禁閣・先祖之家", rule: "每兩週週四 00:00，停留 4 天",
      calc: () => {
        let start = ptMidnight(state.spirit.nextDate);
        const stay = 4 * 86400 * 1000;
        while (Date.now() > start + stay) start += 14 * 86400 * 1000;
        const until = (start - Date.now()) / 1000;
        return { until: until > 0 ? until : until + 14 * 86400, active: until <= 0, remaining: (start + stay - Date.now()) / 1000 };
      } }
  ];
  const eventById = (id) => EVENTS.find((e) => e.id === id);

  function upcoming() {
    return EVENTS.map((e) => ({ e, r: e.calc() })).sort((a, b) => a.r.until - b.r.until);
  }

  /* ---------- 每日自動重置 ---------- */

  function rollDaily() {
    const key = ptDateKey();
    if (state.daily.date !== key) { state.daily.date = key; state.daily.done = {}; }
    if (state.runs.date !== key) { state.runs.date = key; state.runs.done = {}; }
  }

  /* ---------- 共用 UI ---------- */

  const toastEl = document.getElementById("toast");
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    document.getElementById("theme-icon").textContent = state.theme === "dark" ? "dark_mode" : "light_mode";
    document.querySelector('meta[name="theme-color"]').content = state.theme === "dark" ? "#0f0c22" : "#fff7f8";
  }

  const bar = (pct) => `<div class="bar"><span style="width:${Math.min(100, pct)}%"></span></div>`;
  const icon = (name) => `<span class="material-symbols-outlined">${name}</span>`;
  const timer = (kind, extra = "") => `<span data-timer="${kind}" ${extra}></span>`;

  /* ---------- 頁面 ---------- */

  function dailyProgress() {
    const total = state.daily.quests.length + 3;
    const done = Object.values(state.daily.done).filter(Boolean).length;
    return { done, total };
  }

  function wingCounts() {
    let total = 0, done = 0;
    for (const [realm, list] of Object.entries(D.wings)) {
      list.forEach((_, i) => { total++; if (state.wings[`${realm}|${i}`]) done++; });
    }
    return { total, done };
  }

  function seasonCalc() {
    const s = state.season;
    const left = s.items.reduce((sum, it, i) => sum + (s.owned[i] ? 0 : Number(it.cost) || 0), 0);
    const need = Math.max(0, left - (Number(s.candles) || 0));
    const days = Math.max(0, Math.ceil((ptMidnight(s.endDate) - Date.now()) / 86400000));
    return { left, need, days, perDay: days ? Math.ceil(need / days) : need };
  }

  const pages = {
    home() {
      const dp = dailyProgress();
      const wc = wingCounts();
      const sc = seasonCalc();
      const next = upcoming().find((x) => x.e.id !== "reset");
      return `
      <section class="card hero">
        <div class="row" style="justify-content:space-between;align-items:flex-start">
          <div class="col">
            <span class="eyebrow">SKY · CHILDREN OF THE LIGHT</span>
            <h1>旅人，歡迎回到遇境。</h1>
            <span class="muted">伺服器時間 ${timer("ptclock")}</span>
          </div>
          <div class="timer-box">
            <span class="muted">距離重置</span>
            <span class="countdown">${timer("reset")}</span>
          </div>
        </div>
        <div class="grid2" style="margin-top:16px">
          <a class="stat" href="#/daily" style="text-decoration:none;color:inherit">
            <div class="chip-icon">${icon("task_alt")}</div>
            <div class="col"><span class="muted">今日任務</span><strong>${dp.done} / ${dp.total}</strong></div>
          </a>
          <a class="stat" href="#/wings" style="text-decoration:none;color:inherit">
            <div class="chip-icon">${icon("flutter_dash")}</div>
            <div class="col"><span class="muted">光之翼</span><strong>${wc.done} / ${wc.total}</strong></div>
          </a>
        </div>
      </section>

      <a class="list-item card" href="#/reminders" style="padding:16px">
        <div class="chip-icon lg">${icon(next.e.icon)}</div>
        <div class="col grow">
          <span class="muted">下一個活動・${esc(next.e.where)}</span>
          <h3 class="truncate">${esc(next.e.name)}</h3>
        </div>
        <div class="col" style="align-items:flex-end">
          <span class="countdown" style="font-size:18px">${timer("event", `data-id="${next.e.id}"`)}</span>
          <span class="muted">${timer("eventstate", `data-id="${next.e.id}"`)}</span>
        </div>
      </a>

      <section>
        <div class="section-head"><h2>快速功能</h2></div>
        <div class="grid3">
          <a class="shortcut" href="#/map">${icon("route")}跑圖收燭</a>
          <a class="shortcut" href="#/wings">${icon("flutter_dash")}光之翼圖鑑</a>
          <a class="shortcut" href="#/reminders">${icon("notifications_active")}活動提醒</a>
        </div>
      </section>

      <section>
        <div class="section-head"><h2>核心焦點</h2><span class="badge live">進行中</span></div>
        <div class="grid2">
          <a class="card" href="#/season" style="text-decoration:none;color:inherit">
            <span class="badge">剩餘 ${sc.days} 天</span>
            <h3 style="margin-top:8px">${esc(D.season.name)}</h3>
            <p class="muted" style="margin:4px 0 10px">${esc(D.season.subtitle)}</p>
            <span class="muted">還差 <strong style="color:var(--accent)">${sc.need}</strong> 季節蠟燭</span>
          </a>
          <a class="card" href="#/spirits" style="text-decoration:none;color:inherit">
            <span class="badge">${timer("spiritbadge")}</span>
            <h3 style="margin-top:8px">${esc(D.spirit.name)}</h3>
            <p class="muted" style="margin:4px 0 10px">${esc(D.spirit.place)}</p>
            <span class="muted">${timer("spiritshort")}</span>
          </a>
        </div>
      </section>

      <button class="btn primary block" data-action="launch">${icon("flight_takeoff")}拾光啟程・進入天空王國</button>
      <p class="note">所有進度只儲存在這台裝置的瀏覽器中。</p>`;
    },

    daily() {
      const dp = dailyProgress();
      const extras = [
        { key: "x-season", name: "收集今日季節蠟燭", icon: "local_fire_department" },
        { key: "x-big", name: "收集今日大蠟燭", icon: "emoji_objects" },
        { key: "x-hearts", name: "與好友交換心火", icon: "favorite" }
      ];
      const row = (key, title, ic, editIdx) => {
        const tag = editIdx !== undefined ? "div" : "label";
        return `
        <${tag} class="list-item ${state.daily.done[key] ? "done" : ""}">
          <div class="chip-icon">${icon(ic)}</div>
          <div class="grow">
            ${editIdx !== undefined
              ? `<input class="editable item-title" data-action="quest-name" data-idx="${editIdx}" value="${esc(title)}" aria-label="任務名稱" />`
              : `<span class="item-title" style="font-weight:700">${esc(title)}</span>`}
          </div>
          <input type="checkbox" class="check" data-action="daily" data-key="${key}" ${state.daily.done[key] ? "checked" : ""} aria-label="完成" />
        </${tag}>`;
      };
      return `
      <section class="card hero">
        <div class="row" style="justify-content:space-between">
          <div class="col"><span class="eyebrow">DAILY QUESTS</span><h1>每日任務</h1><span class="muted">${state.daily.date}（伺服器日期）</span></div>
          <div class="timer-box"><span class="muted">距離重置</span><span class="countdown">${timer("reset")}</span></div>
        </div>
        <div style="margin-top:14px" class="stack">
          <div class="row" style="justify-content:space-between"><span class="muted">今日進度</span><strong>${dp.done} / ${dp.total}</strong></div>
          ${bar((dp.done / dp.total) * 100)}
        </div>
      </section>
      <section class="stack">
        <div class="section-head"><h2>今日 4 個任務</h2><span class="muted">點文字可修改</span></div>
        ${state.daily.quests.map((q, i) => row("q" + i, q, "auto_awesome", i)).join("")}
      </section>
      <section class="stack">
        <div class="section-head"><h2>每日收集</h2></div>
        ${extras.map((x) => row(x.key, x.name, x.icon)).join("")}
      </section>
      <a class="btn block" href="#/map">${icon("route")}前往跑圖收燭地圖</a>
      <p class="note">每天伺服器重置時（台灣時間下午 3 或 4 點）會自動清除勾選。</p>`;
    },

    schedule() {
      const list = upcoming();
      return `
      <section class="card hero">
        <span class="eyebrow">EVENT SCHEDULE</span>
        <h1>定時活動時刻表</h1>
        <span class="muted">時間已換算為你的當地時間（${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}）</span>
      </section>
      <section class="stack">
        ${list.map(({ e }) => `
          <div class="list-item">
            <div class="chip-icon">${icon(e.icon)}</div>
            <div class="col grow">
              <div class="row" style="gap:6px"><h3 class="truncate">${esc(e.name)}</h3>${timer("livebadge", `data-id="${e.id}"`)}</div>
              <span class="muted truncate">${esc(e.where)}・${esc(e.rule)}</span>
              <span class="muted">下一次：${timer("nextat", `data-id="${e.id}"`)}</span>
            </div>
            <span class="countdown" style="font-size:16px">${timer("event", `data-id="${e.id}"`)}</span>
          </div>`).join("")}
      </section>
      <a class="btn primary block" href="#/reminders">${icon("notifications_active")}設定活動提醒</a>`;
    },

    season() {
      const s = state.season;
      const sc = seasonCalc();
      return `
      <section class="card hero">
        <span class="eyebrow">SEASON</span>
        <h1>${esc(D.season.name)}</h1>
        <span class="muted">${esc(D.season.subtitle)}</span>
        <div class="grid3" style="margin-top:14px;text-align:center">
          <div class="stat" style="flex-direction:column;gap:2px"><span class="muted">剩餘天數</span><strong style="font-size:20px">${sc.days}</strong></div>
          <div class="stat" style="flex-direction:column;gap:2px"><span class="muted">還差蠟燭</span><strong style="font-size:20px;color:var(--accent)">${sc.need}</strong></div>
          <div class="stat" style="flex-direction:column;gap:2px"><span class="muted">每天需收</span><strong style="font-size:20px">${sc.perDay}</strong></div>
        </div>
      </section>
      <section class="card stack">
        <h2>蠟燭計算機</h2>
        <div class="grid2">
          <label class="field">目前季節蠟燭<input class="input" type="number" min="0" data-action="season-field" data-field="candles" value="${Number(s.candles) || 0}" /></label>
          <label class="field">季節結束日<input class="input" type="date" data-action="season-field" data-field="endDate" value="${esc(s.endDate)}" /></label>
        </div>
        <span class="muted">${sc.need === 0 ? "🎉 目前的蠟燭足夠兌換所有想要的物品！" : `想要的物品共需 ${sc.left} 根，扣掉手上的還差 ${sc.need} 根。`}</span>
      </section>
      <section class="stack">
        <div class="section-head"><h2>兌換清單</h2><span class="muted">勾選＝已擁有</span></div>
        ${s.items.map((it, i) => `
          <label class="list-item ${s.owned[i] ? "done" : ""}">
            <div class="chip-icon">${icon("star")}</div>
            <div class="col grow"><span class="item-title" style="font-weight:700">${esc(it.name)}</span><span class="muted">${it.cost} 季節蠟燭</span></div>
            <input type="checkbox" class="check" data-action="season-own" data-idx="${i}" ${s.owned[i] ? "checked" : ""} />
            <button type="button" class="del" data-action="season-del" data-idx="${i}" aria-label="刪除">${icon("delete")}</button>
          </label>`).join("") || `<div class="empty">還沒有物品</div>`}
        <form class="card soft row" data-form="season-add">
          <input class="input grow" name="name" placeholder="物品名稱" required />
          <input class="input num" name="cost" type="number" min="0" placeholder="蠟燭" required />
          <button class="btn small" type="submit">新增</button>
        </form>
      </section>`;
    },

    spirits() {
      const sp = state.spirit;
      const have = { "蠟燭": Number(sp.candles) || 0, "愛心": Number(sp.hearts) || 0, "升華蠟燭": Number(sp.ac) || 0 };
      const need = { "蠟燭": 0, "愛心": 0, "升華蠟燭": 0 };
      D.spirit.items.forEach((it, i) => { if (!sp.owned[i]) need[it.unit] += it.cost; });
      return `
      <section class="card hero">
        <span class="eyebrow">TRAVELING SPIRIT</span>
        <h1>${esc(D.spirit.name)}</h1>
        <span class="muted">${esc(D.spirit.place)}</span>
        <div class="row" style="margin-top:14px;justify-content:space-between">
          <div class="col"><span class="muted">${timer("spiritlabel")}</span><span class="countdown">${timer("event", 'data-id="spirit"')}</span></div>
          <div class="row" style="gap:6px">
            <button class="btn small" data-action="spirit-shift" data-days="-7">－1 週</button>
            <button class="btn small" data-action="spirit-shift" data-days="7">＋1 週</button>
          </div>
        </div>
        <p class="muted" style="margin:8px 0 0">倒數不準時，用按鈕把下次到訪日調整到正確的週四。</p>
      </section>
      <section class="card stack">
        <h2>貨幣計算機</h2>
        <div class="grid3">
          <label class="field">蠟燭<input class="input" type="number" min="0" data-action="spirit-field" data-field="candles" value="${have["蠟燭"]}" /></label>
          <label class="field">愛心<input class="input" type="number" min="0" data-action="spirit-field" data-field="hearts" value="${have["愛心"]}" /></label>
          <label class="field">升華蠟燭<input class="input" type="number" min="0" data-action="spirit-field" data-field="ac" value="${have["升華蠟燭"]}" /></label>
        </div>
        ${Object.keys(need).map((k) => {
          const short = Math.max(0, need[k] - have[k]);
          return `<div class="row" style="justify-content:space-between"><span>${k}</span><span class="${short ? "" : "muted"}">${short ? `還差 <strong style="color:var(--accent)">${short}</strong>` : "足夠 ✓"}（需要 ${need[k]}）</span></div>`;
        }).join("")}
      </section>
      <section class="stack">
        <div class="section-head"><h2>兌換樹</h2><span class="muted">勾選＝已擁有</span></div>
        ${D.spirit.items.map((it, i) => `
          <label class="list-item ${sp.owned[i] ? "done" : ""}">
            <div class="chip-icon">${icon("star_outline")}</div>
            <div class="col grow"><span class="item-title" style="font-weight:700">${esc(it.name)}</span><span class="muted">${it.cost} ${it.unit}</span></div>
            <input type="checkbox" class="check" data-action="spirit-own" data-idx="${i}" ${sp.owned[i] ? "checked" : ""} />
          </label>`).join("")}
      </section>`;
    },

    map() {
      const realmId = state.mapRealm || "prairie";
      const realm = D.realms.find((r) => r.id === realmId);
      const run = D.candleRuns[realmId];
      const done = state.runs.done[realmId] || {};
      const count = run.points.filter((_, i) => done[i]).length;
      const pathD = run.points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
      return `
      <div class="tabs">
        ${D.realms.map((r) => `<button class="tab ${r.id === realmId ? "active" : ""}" data-action="realm" data-id="${r.id}">${r.name}</button>`).join("")}
      </div>
      <section class="card stack">
        <div class="row" style="justify-content:space-between">
          <div class="col"><span class="eyebrow">${realm.en}</span><h2>${realm.name}・跑圖路線圖</h2></div>
          <span class="badge">${icon("touch_app")}點擊標記切換</span>
        </div>
        <div class="map-canvas">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M0 85 Q20 70 40 80 T80 75 T100 80 L100 100 L0 100Z" fill="var(--card)" opacity=".6"/>
            <path d="${pathD}" fill="none" stroke="var(--accent-2)" stroke-width=".8" stroke-dasharray="2 1.6" vector-effect="non-scaling-stroke" style="stroke-width:2px"/>
          </svg>
          ${run.points.map((p, i) => `
            <button class="pin ${done[i] ? "done" : ""}" style="left:${p.x}%;top:${p.y}%" data-action="run" data-idx="${i}" aria-label="${esc(p.name)}">
              <span class="dot">${icon(done[i] ? "check" : "local_fire_department")}</span>
              <span class="num">#${i + 1}</span>
            </button>`).join("")}
        </div>
      </section>
      <section class="card stack">
        <div class="grid3" style="text-align:center">
          <div class="col"><span class="muted">本圖燭光</span><strong style="color:var(--accent);font-size:18px">已收 ${count}/${run.points.length}</strong></div>
          <div class="col"><span class="muted">預估時間</span><strong style="font-size:18px">${run.minutes} 分鐘</strong></div>
          <div class="col"><span class="muted">可得蠟燭</span><strong style="color:var(--gold);font-size:18px">+${run.candles} 根</strong></div>
        </div>
        ${bar((count / run.points.length) * 100)}
        <button class="btn block" data-action="run-reset">${icon("restart_alt")}重置本圖進度</button>
      </section>
      <section class="stack">
        <div class="section-head"><h2>可勾選的點位清單</h2><span class="muted">依建議路線排序</span></div>
        ${run.points.map((p, i) => `
          <label class="list-item ${done[i] ? "done" : ""}">
            <input type="checkbox" class="check" data-action="run" data-idx="${i}" ${done[i] ? "checked" : ""} />
            <span class="item-title grow" style="font-weight:700">#${i + 1} ${esc(p.name)}</span>
            <span class="badge">${p.piles} 堆燭光</span>
          </label>`).join("")}
      </section>
      <p class="note">點位為示意資料，進度每天伺服器重置時自動清除。</p>`;
    },

    wings() {
      const wc = wingCounts();
      const pct = wc.total ? Math.round((wc.done / wc.total) * 100) : 0;
      const q = (state.wingQuery || "").trim();
      const filter = state.wingFilter || "all";
      const groups = Object.entries(D.wings).map(([realm, list]) => {
        const rows = list.map((name, i) => ({ name, i, done: !!state.wings[`${realm}|${i}`] }))
          .filter((r) => (filter === "all" || (filter === "done") === r.done) && (!q || r.name.includes(q) || realm.includes(q)));
        const got = list.filter((_, i) => state.wings[`${realm}|${i}`]).length;
        if (!rows.length && (q || filter !== "all")) return "";
        const open = state.wingOpen && state.wingOpen[realm];
        return `
        <details class="group" data-realm="${esc(realm)}" ${open || q ? "open" : ""}>
          <summary>
            <div class="row" style="justify-content:space-between"><h3>${esc(realm)}</h3><div class="row" style="gap:8px"><span class="muted"><strong style="color:var(--accent)">${got}</strong> / ${list.length}</span><span class="material-symbols-outlined chev">expand_more</span></div></div>
            <div style="margin-top:8px">${bar((got / list.length) * 100)}</div>
          </summary>
          <div class="group-body">
            ${rows.map((r) => `
              <label class="wing-row ${r.done ? "done" : ""}">
                <span class="wing-icon">${icon("star")}</span>
                <span class="item-title grow" style="font-weight:700">${esc(r.name)}</span>
                <input type="checkbox" class="check" data-action="wing" data-key="${esc(realm)}|${r.i}" ${r.done ? "checked" : ""} />
              </label>`).join("") || `<div class="empty">沒有符合的項目</div>`}
          </div>
        </details>`;
      }).join("");
      return `
      <section class="card row">
        <div class="ring" style="--p:${pct}"><div><div><strong>${pct}%</strong><span class="muted">收集率</span></div></div></div>
        <div class="col">
          <span class="badge gold">${icon("flight")}光之翼圖鑑</span>
          <h2>已收集 ${wc.done} / ${wc.total} 光之翼</h2>
          <span class="muted">勾選後自動儲存</span>
        </div>
      </section>
      <input class="input" type="search" placeholder="搜尋光之翼位置或地圖…" data-action="wing-search" value="${esc(q)}" />
      <div class="tabs">
        ${[["all", "全部"], ["todo", "未收集"], ["done", "已收集"]].map(([k, l]) => `<button class="tab ${filter === k ? "active" : ""}" data-action="wing-filter" data-id="${k}">${l}</button>`).join("")}
      </div>
      <section class="stack" id="wing-groups">${groups || `<div class="empty">找不到符合的光之翼</div>`}</section>
      <p class="note">位置名稱為示意資料，可在 data.js 中修改。</p>`;
    },

    reminders() {
      const perm = "Notification" in window ? Notification.permission : "unsupported";
      const next = upcoming()[0];
      return `
      <section class="card hero">
        <div class="row" style="justify-content:space-between">
          <span class="badge">${icon("radio_button_checked")}即將開始</span>
          <span class="muted">${icon("location_on")}${esc(next.e.where)}</span>
        </div>
        <div class="row" style="justify-content:space-between;margin-top:14px;flex-wrap:wrap">
          <div class="col"><span class="muted">下一個活動</span><h1 style="font-size:24px;white-space:nowrap">${esc(next.e.name)}</h1></div>
          <span class="countdown big">${timer("event", `data-id="${next.e.id}"`)}</span>
        </div>
      </section>
      <section class="stack">
        <div class="section-head"><div class="col"><h2>活動提醒設定</h2><span class="muted">開啟後，活動開始前會跳出通知</span></div></div>
        ${EVENTS.map((e) => {
          const r = state.reminders[e.id] || { on: false, lead: 5 };
          return `
          <div class="list-item">
            <div class="chip-icon">${icon(e.icon)}</div>
            <div class="col grow">
              <h3 class="truncate">${esc(e.name)}</h3>
              <span class="muted">${esc(e.rule)}</span>
              <select class="select" style="align-self:flex-start;margin-top:4px" data-action="rem-lead" data-id="${e.id}">
                ${[0, 5, 10, 15, 30].map((m) => `<option value="${m}" ${r.lead === m ? "selected" : ""}>${m ? `提前 ${m} 分鐘` : "準時提醒"}</option>`).join("")}
              </select>
            </div>
            <label class="switch"><input type="checkbox" data-action="rem-on" data-id="${e.id}" ${r.on ? "checked" : ""} /><span></span></label>
          </div>`;
        }).join("")}
      </section>
      ${perm === "granted"
        ? `<button class="btn block" data-action="test-notify">${icon("notifications")}已允許通知・傳送測試通知</button>`
        : perm === "unsupported"
          ? `<p class="note">這個瀏覽器不支援通知，提醒會改用頁面內提示。</p>`
          : `<button class="btn primary block" data-action="ask-notify">${icon("notifications_active")}允許瀏覽器通知</button>`}
      <p class="note">目前時區：${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}。<br>提醒需要這個網頁（或安裝後的 App）保持開啟才會觸發。</p>`;
    }
  };

  const NAV_FOR = { home: "home", daily: "daily", schedule: "schedule", season: "season", spirits: "spirits", map: "home", wings: "home", reminders: "schedule" };

  /* ---------- 路由與渲染 ---------- */

  const main = document.getElementById("main");
  const route = () => {
    const r = (location.hash.replace(/^#\/?/, "") || "home").split("?")[0];
    return pages[r] ? r : "home";
  };

  function render(keepScroll) {
    rollDaily();
    const r = route();
    const y = window.scrollY;
    main.innerHTML = pages[r]();
    document.querySelectorAll(".nav-link").forEach((a) => a.classList.toggle("active", a.dataset.nav === NAV_FOR[r]));
    tick();
    if (keepScroll) window.scrollTo(0, y);
  }

  window.addEventListener("hashchange", () => { render(false); window.scrollTo(0, 0); });

  /* ---------- 每秒更新倒數 ---------- */

  function tick() {
    const nowPt = pt();
    document.querySelectorAll("[data-timer]").forEach((el) => {
      const kind = el.dataset.timer;
      const ev = el.dataset.id && eventById(el.dataset.id);
      const r = ev && ev.calc();
      let text = "";
      switch (kind) {
        case "reset": text = fmtDuration(86400 - secsIntoDay(nowPt)); break;
        case "ptclock": text = `${String(nowPt.h).padStart(2, "0")}:${String(nowPt.mi).padStart(2, "0")}（太平洋時間）`; break;
        case "event": text = r.active && r.remaining ? fmtDuration(r.remaining) : fmtDuration(r.until); break;
        case "eventstate": text = r.active ? "進行中・剩餘" : "後開始"; break;
        case "livebadge": el.innerHTML = r.active ? '<span class="badge live">進行中</span>' : ""; return;
        case "nextat": text = localDateTime(Date.now() + r.until * 1000); break;
        case "spiritlabel": text = eventById("spirit").calc().active ? "到訪中・距離離開" : "距離下次到訪"; break;
        case "spiritbadge": {
          const s = eventById("spirit").calc();
          text = s.active ? `倒數 ${Math.ceil(s.remaining / 86400)} 日離境` : `${Math.ceil(s.until / 86400)} 天後到訪`;
          break;
        }
        case "spiritshort": {
          const s = eventById("spirit").calc();
          text = s.active ? `停留中・${localTime(Date.now() + s.remaining * 1000)} 離開` : `下次：${localDateTime(Date.now() + s.until * 1000)}`;
          break;
        }
      }
      if (el.textContent !== text) el.textContent = text;
    });
    checkReminders();
  }

  /* ---------- 提醒 ---------- */

  function notify(title, body) {
    toast(`${title}：${body}`);
    if ("Notification" in window && Notification.permission === "granted") {
      const opts = { body, icon: "icon.svg", badge: "icon.svg", tag: title };
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, opts)).catch(() => new Notification(title, opts));
      } else {
        try { new Notification(title, opts); } catch (e) { /* 部分手機瀏覽器只允許透過 Service Worker 通知 */ }
      }
    }
  }

  function checkReminders() {
    for (const e of EVENTS) {
      const cfg = state.reminders[e.id];
      if (!cfg || !cfg.on) continue;
      const r = e.calc();
      if (r.active) continue;
      const lead = cfg.lead * 60;
      if (r.until <= lead && r.until > lead - 60) {
        const occurrence = Math.round((Date.now() + r.until * 1000) / 60000);
        const key = `${e.id}@${occurrence}`;
        if (state.notified[e.id] === key) continue;
        state.notified[e.id] = key;
        save();
        notify(e.name, cfg.lead ? `${cfg.lead} 分鐘後開始（${e.where}）` : `現在開始了！（${e.where}）`);
      }
    }
  }

  /* ---------- 互動 ---------- */

  function launchGame() {
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (mobile) {
      window.open("https://www.thatskygame.com/", "_blank", "noopener");
    } else {
      toast("正在嘗試透過 Steam 開啟光遇…");
      location.href = "steam://rungameid/2325290";
    }
  }

  main.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-action]");
    if (!el) return;
    const a = el.dataset.action;
    if (a === "launch") launchGame();
    else if (a === "realm") { state.mapRealm = el.dataset.id; save(); render(true); }
    else if (a === "run" && el.tagName === "BUTTON") {
      const realm = state.mapRealm || "prairie";
      const done = (state.runs.done[realm] = state.runs.done[realm] || {});
      done[el.dataset.idx] = !done[el.dataset.idx];
      save(); render(true);
    }
    else if (a === "run-reset") { state.runs.done[state.mapRealm || "prairie"] = {}; save(); render(true); toast("已重置本圖進度"); }
    else if (a === "wing-filter") { state.wingFilter = el.dataset.id; render(true); }
    else if (a === "spirit-shift") {
      const t = ptMidnight(state.spirit.nextDate) + Number(el.dataset.days) * 86400000 + 12 * 3600000;
      state.spirit.nextDate = new Date(t).toISOString().slice(0, 10);
      save(); render(true);
    }
    else if (a === "season-del") {
      ev.preventDefault();
      state.season.items.splice(Number(el.dataset.idx), 1);
      state.season.owned = {};
      save(); render(true);
    }
    else if (a === "ask-notify") {
      Notification.requestPermission().then((p) => {
        toast(p === "granted" ? "已允許通知 🎉" : "通知權限未開啟，可在瀏覽器設定中修改");
        render(true);
      });
    }
    else if (a === "test-notify") notify("Sky 光遇", "這是一則測試通知 ✨");
  });

  main.addEventListener("change", (ev) => {
    const el = ev.target;
    const a = el.dataset.action;
    if (!a) return;
    if (a === "daily") state.daily.done[el.dataset.key] = el.checked;
    else if (a === "run") {
      const realm = state.mapRealm || "prairie";
      (state.runs.done[realm] = state.runs.done[realm] || {})[el.dataset.idx] = el.checked;
    }
    else if (a === "wing") state.wings[el.dataset.key] = el.checked;
    else if (a === "season-own") state.season.owned[el.dataset.idx] = el.checked;
    else if (a === "spirit-own") state.spirit.owned[el.dataset.idx] = el.checked;
    else if (a === "season-field") state.season[el.dataset.field] = el.value;
    else if (a === "spirit-field") state.spirit[el.dataset.field] = el.value;
    else if (a === "quest-name") { state.daily.quests[el.dataset.idx] = el.value.trim() || state.daily.quests[el.dataset.idx]; save(); return; }
    else if (a === "rem-on" || a === "rem-lead") {
      const r = (state.reminders[el.dataset.id] = state.reminders[el.dataset.id] || { on: false, lead: 5 });
      if (a === "rem-on") {
        r.on = el.checked;
        if (r.on && "Notification" in window && Notification.permission === "default") {
          Notification.requestPermission().then(() => render(true));
        }
        toast(r.on ? `已開啟「${eventById(el.dataset.id).name}」提醒` : "已關閉提醒");
      } else r.lead = Number(el.value);
      save();
      return;
    }
    else return;
    save();
    render(true);
  });

  function updateWingSearch(box) {
    state.wingQuery = box.value;
    const groups = document.getElementById("wing-groups");
    const tmp = document.createElement("div");
    tmp.innerHTML = pages.wings();
    groups.innerHTML = tmp.querySelector("#wing-groups").innerHTML;
  }
  main.addEventListener("input", (ev) => {
    if (ev.target.dataset.action === "wing-search" && !ev.isComposing) updateWingSearch(ev.target);
  });
  main.addEventListener("compositionend", (ev) => {
    if (ev.target.dataset.action === "wing-search") updateWingSearch(ev.target);
  });

  main.addEventListener("toggle", (ev) => {
    const d = ev.target;
    if (d.matches && d.matches("details.group")) {
      state.wingOpen = state.wingOpen || {};
      state.wingOpen[d.dataset.realm] = d.open;
    }
  }, true);

  main.addEventListener("submit", (ev) => {
    const f = ev.target;
    if (f.dataset.form === "season-add") {
      ev.preventDefault();
      const name = f.name.value.trim();
      const cost = Number(f.cost.value);
      if (!name) return;
      state.season.items.push({ name, cost });
      save(); render(true);
      toast(`已加入「${name}」`);
    }
  });

  document.getElementById("theme-toggle").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    save(); applyTheme();
    toast(state.theme === "dark" ? "已切換為深色夜空主題 🌙" : "已切換為粉白主題 ☀️");
  });

  /* ---------- 啟動 ---------- */

  applyTheme();
  render(false);
  setInterval(() => {
    const before = state.daily.date;
    rollDaily();
    if (before !== state.daily.date) { save(); render(true); } else tick();
  }, 1000);

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
