"use strict";

const el = (id) => document.getElementById(id);
const MINUS = "−⁠";
const number = (n, digits = 0) => new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
}).format(Math.abs(n));
const sign = (n, digits) => (Number(n.toFixed(digits)) < 0 ? MINUS : "");
const eur = (n, digits = 0) => `${sign(n, digits)}€${number(n, digits)}`;
const million = (n, digits = 2) => `${sign(n, digits)}€${number(n, digits)} million`;
const pct = (n, digits = 2) => `${sign(n, digits)}${number(n, digits)}%`;
const plain = (n, digits) => `${sign(n, digits)}${number(n, digits)}`;
const span = (lo, hi, digits) => `${plain(lo, digits)} to ${plain(hi, digits)}`;
const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
const C = { less: "#0f8a5f", more: "#6a4bc4", net: "#131723", worst: "#2839c6", other: "#9aa3b5", grid: "#e3e7f0", axis: "#a3acbf", text: "#4e5971", cobalt: "#2839c6", band: "#dfe3fb", bandEdge: "#2839c6" };
const FONT = '"Instrument Sans", system-ui, sans-serif';
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthShort = (key) => `${MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3)} ${key.slice(2, 4)}`;
const monthLong = (key) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
const dayLong = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const PERIODS = {
  post: "After the reform, Jun–Nov 2026",
  prior: "Replay, Dec 2025–May 2026",
};

function segments(id, labels, active, onChange) {
  const group = el(id);
  group.replaceChildren(...Object.entries(labels).map(([key, label]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-pressed", String(key === active));
    button.addEventListener("click", () => {
      for (const b of group.children) b.setAttribute("aria-pressed", String(b === button));
      onChange(key);
    });
    return button;
  }));
}

function surface(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return null;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  ctx.font = `12px ${FONT}`;
  ctx.textBaseline = "middle";
  return { ctx, width, height };
}
function line(ctx, x0, y0, x1, y1, color, width = 1, dash = []) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
}
function rect(ctx, x, y, w, h, color, radius = 4) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}
function circle(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, 2 * Math.PI);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

// Hover layer: each region is larger than its mark.
function hover(canvas, regions) {
  canvas.regions = regions;
  if (canvas.wired) return;
  canvas.wired = true;
  const tip = canvas.parentElement.querySelector(".tip");
  canvas.addEventListener("mousemove", (event) => {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    let best = null;
    for (const r of canvas.regions) {
      const d = r.cx === undefined
        ? (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1 ? 0 : Infinity)
        : Math.hypot(x - r.cx, y - r.cy);
      if (d <= (r.reach ?? 0) && (!best || d < best.d)) best = { d, r };
    }
    if (!best) { tip.hidden = true; return; }
    tip.innerHTML = best.r.html;
    tip.hidden = false;
    const left = x + 14 + tip.offsetWidth > box.width ? x - tip.offsetWidth - 14 : x + 14;
    tip.style.left = `${Math.max(0, left)}px`;
    tip.style.top = `${Math.min(Math.max(4, y - tip.offsetHeight / 2), box.height - tip.offsetHeight - 4)}px`;
  });
  canvas.addEventListener("mouseleave", () => { tip.hidden = true; });
  canvas.addEventListener("click", (event) => {
    if (!canvas.onPick) return;
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    let best = null;
    for (const r of canvas.regions) {
      if (r.cx === undefined || !r.key) continue;
      const d = Math.hypot(x - r.cx, y - r.cy);
      if (d <= 12 && (!best || d < best.d)) best = { d, r };
    }
    if (best) canvas.onPick(best.r.key);
  });
}
const tipHtml = (title, rows) => `<strong>${title}</strong>${rows.map(([k, v]) => `<div><span>${k}</span>${v}</div>`).join("")}`;

/* ---------- Hero ---------- */
function renderHero(data) {
  const n = data.national.post;
  const t = data.wind.post.ten_costliest;
  el("hero-figures").innerHTML = `
    <div class="less"><strong>${million(n.relief_m)}</strong><small>less paid by positions that worsened the system imbalance</small></div>
    <div class="more"><strong>${million(-n.higher_cost_m)}</strong><small>more paid by positions that helped balance it</small></div>
    <div><strong>${million(n.saving_m)}</strong><small>net fall in imbalance cost, ${pct(n.saving_pct)}</small></div>
    <div class="wind"><strong>${eur(t.per_day_saving)} a day</strong><small>cheaper on a 100 MW wind book’s ten most expensive days</small></div>`;
}

/* ---------- Where the money moved ---------- */
function setupMoney(data) {
  let period = "post";
  let month = null;
  const canvas = el("waterfall");
  const pick = () => {
    const n = data.national[period];
    if (!month) return { relief: n.relief_m, higher: n.higher_cost_m, net: n.saving_m, sub: `${pct(n.saving_pct)} of the total`, name: PERIODS[period], yMax: 16, step: 4 };
    const m = n.months.find((r) => r.month === month);
    return { relief: m.relief_m, higher: m.higher_cost_m, net: m.saving_m, sub: "in the month", name: monthLong(month), yMax: 4, step: 1 };
  };

  function draw() {
    const s = surface(canvas);
    if (!s) return;
    const { ctx, width, height } = s;
    const p = pick();
    const steps = [
      { label: "Worsening the system", sub: "pays less", from: 0, to: p.relief, color: C.less, value: p.relief },
      { label: "Helping the system", sub: "pays more", from: p.relief, to: p.net, color: C.more, value: p.higher },
      { label: "Net fall in cost", sub: p.sub, from: 0, to: p.net, color: C.net, value: p.net },
    ];
    const [left, right, top, bottom] = [40, width - 10, 24, height - 42];
    const yMax = p.yMax;
    const y = (v) => bottom - (bottom - top) * v / yMax;
    ctx.textAlign = "right";
    for (let v = 0; v <= yMax; v += p.step) {
      line(ctx, left, y(v), right, y(v), v === 0 ? C.axis : C.grid);
      ctx.fillStyle = C.text;
      ctx.fillText(String(v), left - 8, y(v));
    }
    const slot = (right - left) / steps.length;
    const w = Math.min(120, slot * .56);
    const regions = [];
    steps.forEach((st, i) => {
      const cx = left + slot * (i + .5);
      const yt = y(Math.max(st.from, st.to));
      const yb = y(Math.min(st.from, st.to));
      rect(ctx, cx - w / 2, yt, w, yb - yt, st.color);
      if (i < steps.length - 1) {
        const next = left + slot * (i + 1.5) - w / 2;
        line(ctx, cx + w / 2, y(st.to), next, y(st.to), C.axis, 1, [4, 3]);
      }
      ctx.textAlign = "center";
      ctx.fillStyle = C.net;
      ctx.font = `700 14px ${FONT}`;
      const label = i === 1 ? `${MINUS}${number(st.value, 2)}` : number(st.value, 2);
      ctx.fillText(label, cx, (i === 1 ? yb + 12 : yt - 12));
      ctx.font = `600 12.5px ${FONT}`;
      ctx.fillText(width < 560 ? st.label.replace("Worsening the system", "Worsening").replace("Helping the system", "Helping").replace("Net fall in cost", "Net fall") : st.label, cx, bottom + 15);
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = C.text;
      ctx.fillText(width < 560 && i === 2 && !month ? pct(data.national[period].saving_pct) : st.sub, cx, bottom + 31);
      regions.push({
        x0: cx - slot / 2, x1: cx + slot / 2, y0: top - 20, y1: bottom + 40, reach: 0,
        html: tipHtml(`${st.label}: ${st.sub}`, [["Change in cost", million(i === 1 ? -st.value : st.value)], ["Period", p.name]]),
      });
    });
    hover(canvas, regions);
    el("waterfall-title").textContent = `Change in imbalance cost, all Finnish balance responsible parties, € million: ${p.name}`;
    canvas.setAttribute("aria-label", `Waterfall, ${p.name}: positions worsening the system pay ${million(p.relief)} less, helping positions pay ${million(-p.higher)} more, net fall ${million(p.net)}.`);
  }

  function desk() {
    const n = data.national[period];
    if (month) {
      const p = pick();
      el("money-desk").innerHTML = `<h3>${p.name}</h3>
        <span class="big">${million(p.net)} net</span>
        <p>Positions against the system paid ${million(p.relief)} less and helping positions ${million(-p.higher)} more.</p>
        <dl>${row("Worsening the system: pays less", million(p.relief))}${row("Helping the system: pays more", million(-p.higher))}${row("Net fall in cost", million(p.net))}</dl>
        <p><button type="button" class="link-button" id="month-reset">Back to the whole period</button></p>`;
      el("month-reset").addEventListener("click", () => { month = null; render(); });
      return;
    }
    const lead = period === "post"
      ? `<span class="big">About 3× the net</span><p>The cut for positions against the system was about three times the net change, because positions that helped paid ${million(-n.higher_cost_m)} more. A book that usually helps the system now earns less or pays more for it.</p>`
      : `<span class="big">Same pattern</span><p>Replayed on the six months before the reform, positions against the system pay ${million(n.relief_m)} less and helping positions ${million(-n.higher_cost_m)} more.</p>`;
    el("money-desk").innerHTML = `<h3>Reading it from a desk</h3>${lead}
      <dl>
        ${row("Net fall in cost", `${million(n.saving_m)} (${pct(n.saving_pct)})`)}
        ${row("95% interval", `€${span(n.saving_ci7_m[0], n.saving_ci7_m[1], 2)} million`)}
        ${row("Quarter-hours where the prices differ", number(n.repriced_qh))}
        ${row("…where the national position worsens the system", pct(n.aggravating_share_pct, 1))}
        ${row("Ten most expensive days, all parties", `${pct(n.worst10_pct)} cheaper`)}
      </dl>`;
  }

  function grid() {
    const months = data.national[period].months;
    const max = Math.max(...months.flatMap((m) => [m.relief_m, -m.higher_cost_m]));
    const cell = (value, rgb) => `<td style="background: rgba(${rgb}, ${(.1 + .45 * Math.abs(value) / max).toFixed(2)})">${plain(value, 2)}</td>`;
    const body = [
      ["Worsening the system: pays less", (m) => cell(m.relief_m, "15, 138, 95")],
      ["Helping the system: pays more", (m) => cell(-m.higher_cost_m, "106, 75, 196")],
      ["Net fall in cost", (m) => cell(m.saving_m, "19, 23, 35")],
    ].map(([label, fn]) => `<tr><td>${label}</td>${months.map(fn).join("")}</tr>`).join("");
    el("month-grid").innerHTML = `<table class="grid"><thead><tr><th></th>${months.map((m) => `<th><button type="button" class="month-button" data-month="${m.month}" aria-pressed="${m.month === month}" aria-label="Show ${monthLong(m.month)} in the waterfall">${monthShort(m.month)}</button></th>`).join("")}</tr></thead><tbody>${body}</tbody></table>`;
    for (const b of el("month-grid").querySelectorAll(".month-button")) {
      b.addEventListener("click", () => { month = month === b.dataset.month ? null : b.dataset.month; render(); el("waterfall").scrollIntoView({ block: "nearest", behavior: "smooth" }); });
    }
    months.forEach((m, i) => {
      if (m.month !== month) return;
      for (const r of el("month-grid").querySelectorAll("tbody tr")) r.children[i + 1].classList.add("picked");
    });
    for (const r of el("month-grid").querySelectorAll("tbody tr")) {
      [...r.children].slice(1).forEach((td, i) => {
        td.classList.add("clickable");
        td.addEventListener("click", () => { const key = months[i].month; month = month === key ? null : key; render(); });
      });
    }
    el("month-note").textContent = period === "post"
      ? `Both moves show up in every month, and the cut is larger than the extra cost each month. From 1 June to 25 October the net change is ${million(data.national.post.saving_to_25oct_m)}, of similar size month by month to the cost change Fingrid simulates under the old rule.`
      : "Both moves show up in every month, and the cut is larger than the extra cost each month.";
  }

  function render() { draw(); desk(); grid(); }
  segments("money-period", PERIODS, period, (key) => { period = key; month = null; render(); });
  window.addEventListener("resize", draw);
  render();
}

/* ---------- Wind book ---------- */
function setupWind(data) {
  const w = data.wind.post;
  const t = w.ten_costliest;
  const byCost = [...w.daily].sort((a, b) => b[1] - a[1]).map((d) => d[0]);
  const canvas = el("scatter");
  let mode = "10";
  let picked = null;
  const marked = () => new Set(mode === "dearer" ? w.daily.filter((d) => d[2] < 0).map((d) => d[0]) : byCost.slice(0, Number(mode)));
  const sx = (v) => Math.sign(v) * Math.sqrt(Math.abs(v));

  function draw() {
    const s = surface(canvas);
    if (!s) return;
    const { ctx, width, height } = s;
    const [left, right, top, bottom] = [52, width - 14, 10, height - 26];
    const xr = [sx(-5000), sx(55000)];
    const yr = [-3500, 3200];
    const x = (v) => left + (right - left) * (sx(v) - xr[0]) / (xr[1] - xr[0]);
    const y = (v) => bottom - (bottom - top) * (v - yr[0]) / (yr[1] - yr[0]);
    ctx.textAlign = "right";
    for (const v of [-3000, -2000, -1000, 0, 1000, 2000, 3000]) {
      line(ctx, left, y(v), right, y(v), v === 0 ? C.axis : C.grid, v === 0 ? 1.5 : 1);
      ctx.fillStyle = C.text;
      ctx.fillText(v === 0 ? "0" : `${v < 0 ? MINUS : "+"}${number(v)}`, left - 8, y(v));
    }
    ctx.textAlign = "center";
    const ticks = width < 560 ? [0, 5000, 20000, 50000] : [-4000, 0, 2000, 5000, 10000, 20000, 50000];
    for (const v of ticks) {
      line(ctx, x(v), top, x(v), bottom, C.grid);
      ctx.fillStyle = C.text;
      ctx.fillText(v === 0 ? "0" : `${v < 0 ? MINUS : ""}${number(v)}`, x(v), bottom + 14);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = C.less;
    ctx.fillText(width < 560 ? "Cheaper ↑" : "Cheaper under the new rule ↑", left + 6, y(2900));
    ctx.fillStyle = C.more;
    ctx.textAlign = "right";
    ctx.fillText(width < 560 ? "Dearer ↓" : "Dearer under the new rule ↓", right - 6, y(-3250));
    const regions = [];
    const set = marked();
    const hot = mode === "dearer" ? C.more : C.worst;
    const days = [...w.daily].sort((a, b) => Number(set.has(a[0])) - Number(set.has(b[0])));
    for (const [day, old, saving, relief, lost] of days) {
      const worst = set.has(day);
      const cx = x(old);
      const cy = y(saving);
      circle(ctx, cx, cy, worst ? 5.5 : 3.8, worst ? hot : C.other);
      if (day === picked) {
        ctx.strokeStyle = C.net;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, 2 * Math.PI);
        ctx.stroke();
      }
      regions.push({
        cx, cy, reach: 9, key: day,
        html: tipHtml(dayLong(day), [
          ["Cost, old rule", eur(old)], ["Saving", eur(saving)],
          ["Against the system: cut", eur(relief)], ["Helping: lost reward", eur(lost)],
        ]),
      });
    }
    if (!picked) {
      // Callout on one dot so readers see the dots open a day card.
      const d = w.daily.find((r) => r[0] === byCost[7]);
      const cx = x(d[1]);
      const cy = y(d[2]);
      ctx.strokeStyle = C.cobalt;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, 2 * Math.PI);
      ctx.stroke();
      const narrow = width < 560;
      const text = narrow ? "Tap any dot to open that day" : "Click any dot to open that day";
      ctx.font = `600 12.5px ${FONT}`;
      const tw = ctx.measureText(text).width;
      const roomRight = cx + 34 + tw < right - 4;
      const tx = narrow ? Math.min(Math.max(left + 4, cx - tw / 2), right - tw - 6) : roomRight ? cx + 34 : Math.max(left + 4, cx - tw - 34);
      const ty = narrow ? cy + 34 : cy + 6;
      if (narrow) line(ctx, cx, cy + 10, cx, ty - 10, C.cobalt, 1.5);
      else if (roomRight) line(ctx, cx + 10, cy + 2, tx - 6, ty, C.cobalt, 1.5);
      else line(ctx, cx - 10, cy + 2, tx + tw + 6, ty, C.cobalt, 1.5);
      ctx.fillStyle = "#fff";
      ctx.fillRect(tx - 4, ty - 10, tw + 10, 20);
      ctx.fillStyle = C.cobalt;
      ctx.textAlign = "left";
      ctx.fillText(text, tx, ty);
      ctx.font = `12px ${FONT}`;
    }
    hover(canvas, regions);
    canvas.onPick = (key) => { picked = key; draw(); dayCard(); };
    canvas.setAttribute("aria-label", `One dot per day, June to November 2026: daily imbalance cost under the old rule against the day's saving. The ten most expensive days save ${eur(t.per_day_saving)} a day on average; the other ${t.other_days} days lose ${eur(t.other_per_day_loss, 2)} a day.`);
  }

  const nov2 = w.days_costliest.find((d) => d.saving < 0);
  const summary = () => { el("wind-desk").innerHTML = `<h3>What it means for a wind book</h3>
    <span class="big">${eur(t.per_day_saving)} a day cheaper</span>
    <p>on its ten most expensive days, while the other ${t.other_days} days got ${eur(t.other_per_day_loss, 2)} a day dearer. Over six months the book saved ${eur(w.saving)} net (${pct(w.saving_pct)} of cost), and the 95% interval, ${eur(w.saving_ci7[0])} to ${eur(w.saving_ci7[1])}, includes zero. The gain sits in the tail, not in the average.</p>
    <dl>
      ${row("Ten most expensive days: cut", eur(t.relief))}
      ${row("Ten most expensive days: lost reward", eur(-t.lost))}
      ${row("Ten most expensive days cheaper", `${w.top10_cheaper[0]} of 10`)}
      ${row("20 most expensive days cheaper", `${w.top20_cheaper[0]} of 20`)}
      ${row(`The exception, ${dayLong(nov2.day).replace(/ \d{4}$/, "")}`, `${eur(-nov2.saving)} dearer`)}
    </dl>
    <p class="note">Click any dot to see that day.</p>`; };

  function dayCard() {
    const d = w.daily.find((r) => r[0] === picked);
    const [day, old, saving, relief, lost] = d;
    const scale = Math.max(relief, -lost, 1);
    const rank = byCost.indexOf(day) + 1;
    el("wind-desk").innerHTML = `<h3>${dayLong(day)}</h3>
      <span class="big">${saving >= 0 ? `${eur(saving)} cheaper` : `${eur(-saving)} dearer`}</span>
      <p>under the new rule. The cut for its positions against the system, less the reward it lost for helping:</p>
      <div class="splitbar"><span style="width:${(48 * relief / scale).toFixed(1)}%;background:${C.less}"></span><span style="width:${(48 * -lost / scale).toFixed(1)}%;background:${C.more}"></span></div>
      <dl>
        ${row("Cost under the old rule", eur(old))}
        ${row("Cut against the system", eur(relief))}
        ${row("Lost reward for helping", eur(-lost))}
        ${row("Rank by old-rule cost", `${rank} of ${w.daily.length}`)}
      </dl>
      <p><button type="button" class="link-button" id="day-reset">Back to the summary</button></p>`;
    el("day-reset").addEventListener("click", () => { picked = null; draw(); summary(); });
  }
  summary();
  segments("wind-mode", { 5: "5 worst days", 10: "10 worst days", 20: "20 worst days", dearer: "Days that got dearer" }, mode, (key) => {
    mode = key;
    el("mode-label").textContent = key === "dearer" ? "Days that got dearer under the new rule" : `${key} most expensive days`;
    el("mode-key").className = `key ${key === "dearer" ? "dearer" : "worst"}`;
    draw();
  });

  const names = { worst5: "Mean of the 5 worst days", worst10: "Mean of the 10 worst days", worst20: "Mean of the 20 worst days", p95: "95th percentile day" };
  el("risk-table").innerHTML = `<table><thead><tr><th>Daily cost measure</th><th>Old rule, €</th><th>New rule, €</th><th>Change</th><th>Leave one day out</th><th>95% interval</th></tr></thead><tbody>${
    ["worst5", "worst10", "worst20", "p95"].map((key) => {
      const r = w.tail[key];
      return `<tr><td>${names[key]}</td><td>${number(r.old)}</td><td>${number(r.new)}</td><td>${pct(r.pct)} lower</td><td>${span(r.loo[0], r.loo[1], 2)}% lower</td><td>${span(r.ci7[0], r.ci7[1], 1)}% lower</td></tr>`;
    }).join("")}</tbody></table>`;

  window.addEventListener("resize", draw);
  draw();
}

/* ---------- Reserve deliveries ---------- */
function setupReserves(data) {
  let k = "10";
  const canvas = el("ranges");
  const word = { 5: "5", 10: "10", 20: "20" };

  function draw() {
    const s = surface(canvas);
    if (!s) return;
    const { ctx, width, height } = s;
    const narrow = width < 560;
    const [left, right, top, bottom] = [narrow ? 10 : 210, width - 52, 16, height - 24];
    const x = (v) => left + (right - left) * v / 11;
    ctx.textAlign = "center";
    for (let v = 0; v <= 10; v += 2) {
      line(ctx, x(v), top, x(v), bottom, v === 0 ? C.axis : C.grid);
      ctx.fillStyle = C.text;
      ctx.fillText(`${v}%`, x(v), bottom + 13);
    }
    const regions = [];
    ["post", "prior"].forEach((key, i) => {
      const r = data.ranges[key][k];
      const cy = top + (bottom - top) * (i + .5) / 2 + (narrow ? 8 : 0);
      ctx.fillStyle = C.net;
      ctx.font = `600 12.5px ${FONT}`;
      if (narrow) {
        ctx.textAlign = "left";
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, cy - 32, ctx.measureText(PERIODS[key]).width + 6, 16);
        ctx.fillStyle = C.net;
        ctx.fillText(PERIODS[key], 0, cy - 24);
      } else {
        ctx.textAlign = "right";
        ctx.fillText(PERIODS[key], left - 14, cy);
      }
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = C.band;
      ctx.strokeStyle = C.bandEdge;
      ctx.beginPath();
      ctx.roundRect(x(r.min), cy - 10, x(r.max) - x(r.min), 20, 10);
      ctx.fill();
      ctx.stroke();
      rect(ctx, x(r.unadjusted) - 2, cy - 13, 4, 26, C.net, 2);
      ctx.fillStyle = C.net;
      ctx.textAlign = "right";
      ctx.fillText(pct(r.min), x(r.min) - 6, cy);
      ctx.textAlign = "left";
      ctx.fillText(pct(r.max), x(r.max) + 6, cy);
      regions.push({
        x0: 0, x1: width, y0: cy - 28, y1: cy + 28, reach: 0,
        html: tipHtml(PERIODS[key], [["Worst case", `${pct(r.min)} lower`], ["Best case", `${pct(r.max)} lower`], ["Without reserve deliveries", `${pct(r.unadjusted)} lower`]]),
      });
    });
    hover(canvas, regions);
    canvas.setAttribute("aria-label", `Fall in the mean cost of the ${word[k]} most expensive wind days over every reserve correction, after the reform and in the replay before the reform.`);
  }

  function desk() {
    const a = data.ranges.post[k];
    const b = data.ranges.prior[k];
    el("range-title").textContent = `Fall in the mean cost of the ${word[k]} most expensive wind days`;
    el("range-desk").innerHTML = `<h3>The worst case is still a gain</h3>
      <span class="big">At least ${pct(a.min)}</span>
      <p>Whatever the reserve correction, the mean cost of the ${word[k]} most expensive days falls by between ${pct(a.min)} and ${pct(a.max)} after the reform, and by between ${pct(b.min)} and ${pct(b.max)} in the replay before the reform.</p>
      <dl>
        ${row("Days that always get cheaper, after the reform", `${a.fewest_old} of ${k}`)}
        ${row("…in the replay", `${b.fewest_old} of ${k}`)}
      </dl>
      <p class="note">Days counted under the old rule’s ranking; under the new rule’s ranking: ${a.fewest_new} and ${b.fewest_new} of ${k}. Limits rounded to 0.01 percentage point.</p>`;
  }

  segments("k-choice", { 5: "5 worst days", 10: "10 worst days", 20: "20 worst days" }, k, (key) => { k = key; draw(); desk(); });
  window.addEventListener("resize", draw);
  draw();
  desk();
}

/* ---------- Replay check ---------- */
function renderRegime(data) {
  const [a, b] = [data.wind.post, data.wind.prior];
  const [na, nb] = [data.national.post, data.national.prior];
  const [ra, rb] = [data.ranges.post["10"], data.ranges.prior["10"]];
  const holds = '<span class="tag">✓ Holds</span>';
  const differs = '<span class="tag differs">≠ Differs by period</span>';
  const rows = [
    ["All parties: net fall in imbalance cost", `${million(na.saving_m)} (${pct(na.saving_pct)})`, `${million(nb.saving_m)} (${pct(nb.saving_pct)})`, holds],
    ["Wind book: cut against the system vs lost reward for helping", `${eur(a.relief)} vs ${eur(-a.lost)}`, `${eur(b.relief)} vs ${eur(-b.lost)}`, holds],
    ["Wind book: net saving (95% interval)", `${eur(a.saving)} (${eur(a.saving_ci7[0])} to ${eur(a.saving_ci7[1])})`, `${eur(b.saving)} (${eur(b.saving_ci7[0])} to ${eur(b.saving_ci7[1])})`, holds],
    ["Mean cost of the 10 worst days (95% interval)", `${pct(a.tail.worst10.pct)} lower (${span(a.tail.worst10.ci7[0], a.tail.worst10.ci7[1], 1)}%)`, `${pct(b.tail.worst10.pct)} lower (${span(b.tail.worst10.ci7[0], b.tail.worst10.ci7[1], 1)}%)`, holds],
    ["Same, under any reserve correction", `${span(ra.min, ra.max, 2)}% lower`, `${span(rb.min, rb.max, 2)}% lower`, holds],
    ["10 worst days that got cheaper", `${a.top10_cheaper[0]} of 10`, `${b.top10_cheaper[0]} of 10`, differs],
    ["…at least, under any reserve correction", `${ra.fewest_old} of 10`, `${rb.fewest_old} of 10`, differs],
    ["Fall in the 95th percentile day", pct(a.tail.p95.pct), pct(b.tail.p95.pct), differs],
  ];
  el("regime-table").innerHTML = `<table><thead><tr><th></th><th>After the reform<br>Jun–Nov 2026</th><th>Replay before the reform<br>Dec 2025–May 2026</th><th style="text-align:left">Across periods</th></tr></thead>
    <tbody>${rows.map(([label, x, y, tag]) => `<tr><td>${label}</td><td>${x}</td><td>${y}</td><td style="text-align:left">${tag}</td></tr>`).join("")}</tbody></table>`;
}

fetch("data.json")
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then((data) => {
    renderHero(data);
    el("content").hidden = false;
    el("load-status").hidden = true;
    setupMoney(data);
    setupWind(data);
    setupReserves(data);
    renderRegime(data);
    if (document.fonts) document.fonts.ready.then(() => window.dispatchEvent(new Event("resize")));
  })
  .catch((error) => {
    el("load-status").textContent = `The data could not be loaded (${error.message}).`;
  });
