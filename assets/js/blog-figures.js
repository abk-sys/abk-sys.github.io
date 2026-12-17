// Figures for the post on the round lower bound with contractive compression.
// Every figure draws into an existing <svg> by id and does nothing if that id is absent.
(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function label(parent, x, y, str, cls, anchor) {
    var t = el("text", { x: x, y: y, class: cls || "viz-label", "text-anchor": anchor || "start" }, parent);
    t.textContent = str;
    return t;
  }

  function clear(svg) { while (svg.firstChild) svg.removeChild(svg.firstChild); }

  // Small seeded generator (mulberry32), so that the first render is the same for every reader.
  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var SUP = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
              "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  function pow10(e) { return e === 0 ? "1" : "10" + String(e).split("").map(function (c) { return SUP[c]; }).join(""); }

  function fmt(v, d) {
    if (v === 0) return "0";
    var a = Math.abs(v);
    if (a >= 1e4 || a < 1e-3) {
      var e = Math.floor(Math.log10(a)), m = v / Math.pow(10, e);
      return m.toFixed(2) + "×" + pow10(e);
    }
    return v.toFixed(d === undefined ? 3 : d);
  }

  // ---------- tooltip ----------
  function tooltip(wrap) {
    var tip = document.createElement("div");
    tip.className = "viz-tip";
    tip.setAttribute("aria-hidden", "true");
    wrap.appendChild(tip);
    return {
      show: function (title, rows, px, py) {
        tip.textContent = "";
        if (title) {
          var h = document.createElement("div");
          h.className = "tip-title";
          h.textContent = title;
          tip.appendChild(h);
        }
        rows.forEach(function (r) {
          var row = document.createElement("div");
          row.className = "tip-row";
          if (r.color) {
            var key = document.createElement("span");
            key.className = "tip-key";
            key.style.borderColor = r.color;
            if (r.dashed) key.style.borderTopStyle = "dashed";
            row.appendChild(key);
          }
          var v = document.createElement("span");
          v.className = "tip-val";
          v.textContent = r.value;
          row.appendChild(v);
          if (r.name) {
            var n = document.createElement("span");
            n.className = "tip-name";
            n.textContent = r.name;
            row.appendChild(n);
          }
          tip.appendChild(row);
        });
        tip.style.display = "block";
        var w = wrap.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
        var left = px + 14;
        if (left + tw > w) left = px - tw - 14;
        if (left < 0) left = Math.max(0, Math.min(w - tw, px - tw / 2));
        var top = Math.max(0, py - th - 10);
        tip.style.left = left + "px";
        tip.style.top = top + "px";
      },
      hide: function () { tip.style.display = "none"; }
    };
  }

  function cssColor(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // Position of an svg point inside the figure wrapper, in css pixels.
  function toWrap(svg, wrap, x, y) {
    var pt = svg.createSVGPoint();
    pt.x = x; pt.y = y;
    var m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    var p = pt.matrixTransform(m), r = wrap.getBoundingClientRect();
    return { x: p.x - r.left, y: p.y - r.top };
  }

  function fromEvent(svg, evt) {
    var pt = svg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    var m = svg.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }

  // ---------- line chart ----------
  // opt: W, H, m {t,r,b,l}; x, y: {type: "lin"|"log", min, max, ticks, tickFmt, label};
  // series: [{name, cls, cssVar, pts, step, markers, dashed, label: {text, x, y, dx, dy, anchor}}];
  // refs: [{pts, text, tx, ty, anchor}]; hover: {xs, title(i), rows(i)}; after(g, sx, sy)
  function lineChart(svg, opt) {
    clear(svg);
    var W = opt.W, H = opt.H, m = opt.m;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    function scale(ax, len, flip) {
      var lg = ax.type === "log";
      var a = lg ? Math.log10(ax.min) : ax.min, b = lg ? Math.log10(ax.max) : ax.max;
      return function (v) {
        var u = ((lg ? Math.log10(v) : v) - a) / (b - a);
        return flip ? m.t + ih - u * ih : m.l + u * len;
      };
    }
    var sx = scale(opt.x, iw, false), sy = scale(opt.y, ih, true);

    var g = el("g", {}, svg);
    // grid and ticks
    opt.y.ticks.forEach(function (v) {
      var y = sy(v);
      el("line", { x1: m.l, x2: m.l + iw, y1: y, y2: y, class: "viz-grid" }, g);
      label(g, m.l - 8, y + 4, opt.y.tickFmt ? opt.y.tickFmt(v) : String(v), "viz-muted", "end");
    });
    el("line", { x1: m.l, x2: m.l + iw, y1: m.t + ih, y2: m.t + ih, class: "viz-axis" }, g);
    opt.x.ticks.forEach(function (v) {
      var x = sx(v);
      el("line", { x1: x, x2: x, y1: m.t + ih, y2: m.t + ih + 4, class: "viz-axis" }, g);
      label(g, x, m.t + ih + 17, opt.x.tickFmt ? opt.x.tickFmt(v) : String(v), "viz-muted", "middle");
    });
    if (opt.x.label) label(g, m.l + iw / 2, H - 6, opt.x.label, "viz-muted", "middle");
    if (opt.y.label) {
      var yl = label(g, 0, 0, opt.y.label, "viz-muted", "middle");
      yl.setAttribute("transform", "translate(" + 13 + "," + (m.t + ih / 2) + ") rotate(-90)");
    }

    var clipId = "clip-" + svg.id;
    var defs = el("defs", {}, svg);
    var cp = el("clipPath", { id: clipId }, defs);
    el("rect", { x: m.l, y: m.t - 2, width: iw, height: ih + 4 }, cp);
    var plot = el("g", { "clip-path": "url(#" + clipId + ")" }, svg);

    (opt.refs || []).forEach(function (r) {
      var d = r.pts.map(function (p, i) { return (i ? "L" : "M") + sx(p[0]).toFixed(2) + "," + sy(p[1]).toFixed(2); }).join("");
      el("path", { d: d, class: "viz-ref" }, plot);
      if (r.text) label(svg, r.tx, r.ty, r.text, "viz-muted", r.anchor || "start");
    });

    opt.series.forEach(function (s) {
      var d = "";
      s.pts.forEach(function (p, i) {
        var x = sx(p[0]), y = sy(p[1]);
        if (i === 0) d = "M" + x.toFixed(2) + "," + y.toFixed(2);
        else if (s.step) d += "H" + x.toFixed(2) + "V" + y.toFixed(2);
        else d += "L" + x.toFixed(2) + "," + y.toFixed(2);
      });
      el("path", { d: d, class: "viz-line " + s.cls + (s.dashed ? " dashed" : "") }, plot);
    });
    opt.series.forEach(function (s) {
      if (!s.markers) return;
      s.pts.forEach(function (p) {
        el("circle", { cx: sx(p[0]), cy: sy(p[1]), r: 4.5, class: "viz-dot " + s.cls.replace("c-", "f-") }, svg);
      });
    });
    opt.series.forEach(function (s) {
      if (!s.label) return;
      var L = s.label;
      label(svg, sx(L.x) + (L.dx || 0), sy(L.y) + (L.dy || 0), L.text, "viz-label", L.anchor || "start");
    });

    if (opt.after) opt.after(svg, sx, sy, m, iw, ih);

    // hover layer
    if (!opt.hover) return;
    var wrap = svg.parentNode;
    if (!wrap._tip) wrap._tip = tooltip(wrap);
    var tip = wrap._tip;
    var cross = el("line", { y1: m.t, y2: m.t + ih, class: "viz-cross", visibility: "hidden" }, svg);
    var marks = opt.series.map(function (s) {
      return el("circle", { r: 5, class: "viz-dot " + s.cls.replace("c-", "f-"), visibility: "hidden" }, svg);
    });
    var hit = el("rect", { x: m.l, y: m.t, width: iw, height: ih, class: "viz-hit" }, svg);
    var xs = opt.hover.xs, cur = -1;

    function show(i) {
      cur = i;
      var x = sx(xs[i]);
      cross.setAttribute("x1", x); cross.setAttribute("x2", x);
      cross.setAttribute("visibility", "visible");
      var topY = m.t + ih;
      opt.series.forEach(function (s, k) {
        var v = s.valueAt ? s.valueAt(i) : null;
        if (v === null || v === undefined || v < opt.y.min || v > opt.y.max) { marks[k].setAttribute("visibility", "hidden"); return; }
        marks[k].setAttribute("cx", x); marks[k].setAttribute("cy", sy(v));
        marks[k].setAttribute("visibility", "visible");
        topY = Math.min(topY, sy(v));
      });
      var p = toWrap(svg, wrap, x, Math.max(m.t + 10, topY));
      var rows = opt.hover.rows(i).map(function (r) { return { value: r.value, name: r.name, color: r.cssVar ? cssColor(r.cssVar) : null, dashed: r.dashed }; });
      tip.show(opt.hover.title(i), rows, p.x, p.y);
    }
    function hide() {
      cross.setAttribute("visibility", "hidden");
      marks.forEach(function (c) { c.setAttribute("visibility", "hidden"); });
      tip.hide();
    }
    function nearest(px) {
      var best = 0, bd = Infinity;
      for (var i = 0; i < xs.length; i++) { var d = Math.abs(sx(xs[i]) - px); if (d < bd) { bd = d; best = i; } }
      return best;
    }
    hit.addEventListener("pointermove", function (e) { show(nearest(fromEvent(svg, e).x)); });
    hit.addEventListener("pointerleave", hide);
    svg.setAttribute("tabindex", "0");
    svg.onfocus = function () { show(cur < 0 ? 0 : cur); };
    svg.onblur = hide;
    svg.onkeydown = function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var step = e.shiftKey ? 10 : 1;
        var i = cur < 0 ? 0 : cur + (e.key === "ArrowRight" ? step : -step);
        show(Math.max(0, Math.min(xs.length - 1, i)));
      } else if (e.key === "Escape") { hide(); }
    };
  }

  function range(a, b, n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(a + (b - a) * i / (n - 1));
    return out;
  }

  // ---------- Figure: the split of J_k between the two halves ----------
  function matrices() {
    var ids = ["mat-j1", "mat-j2", "mat-jk"];
    if (!document.getElementById(ids[0])) return;
    var k = 6, cell = 26, gap = 3, pad = 2;
    function own(r) { return r % 2 === 0 ? 1 : 2; }
    // contributions[half][i][j], 0-based indices
    function zero() { var a = []; for (var i = 0; i < k; i++) { a.push([]); for (var j = 0; j < k; j++) a[i].push(0); } return a; }
    var C = { 1: zero(), 2: zero() };
    C[1][0][0] += 1;                                   // e1 e1^T, starts the chain
    for (var r = 1; r <= k - 1; r++) {                 // link r joins coordinates r and r+1
      var h = own(r), a = r - 1, b = r;
      C[h][a][a] += 1; C[h][b][b] += 1; C[h][a][b] -= 1; C[h][b][a] -= 1;
    }
    C[own(k - 1) === 1 ? 2 : 1][k - 1][k - 1] += 1;    // boundary term to the half not owning link k-1

    function why(h, i, j) {
      if (i === j) {
        var parts = [];
        if (h === 1 && i === 0) parts.push("start term e₁e₁ᵀ");
        if (i === k - 1 && own(k - 1) !== h) parts.push("boundary term eₖeₖᵀ");
        if (i >= 1 && own(i) === h) parts.push("link " + i);
        if (i <= k - 2 && own(i + 1) === h) parts.push("link " + (i + 1));
        return parts.join(" + ");
      }
      return "link " + (Math.min(i, j) + 1);
    }

    ids.forEach(function (id, idx) {
      var svg = document.getElementById(id);
      var size = pad * 2 + k * cell + (k - 1) * gap;
      svg.setAttribute("viewBox", "0 0 " + size + " " + size);
      var wrap = svg.parentNode;
      var tip = wrap._tip || (wrap._tip = tooltip(wrap));
      for (var i = 0; i < k; i++) for (var j = 0; j < k; j++) {
        var x = pad + j * (cell + gap), y = pad + i * (cell + gap);
        var v1 = C[1][i][j], v2 = C[2][i][j];
        var v = idx === 0 ? v1 : idx === 1 ? v2 : v1 + v2;
        var has1 = idx !== 1 && v1 !== 0, has2 = idx !== 0 && v2 !== 0;
        if (!has1 && !has2) {
          el("rect", { x: x + 0.5, y: y + 0.5, width: cell - 1, height: cell - 1, rx: 3, class: "viz-empty" }, svg);
          continue;
        }
        if (has1 && has2) {
          // shared diagonal entry: upper-left triangle half 1, lower-right half 2
          el("path", { d: "M" + x + "," + y + "h" + cell + "L" + x + "," + (y + cell) + "z", class: "viz-tint-s1" }, svg);
          el("path", { d: "M" + (x + cell) + "," + y + "v" + cell + "h" + (-cell) + "z", class: "viz-tint-s2" }, svg);
        } else {
          el("rect", { x: x, y: y, width: cell, height: cell, rx: 3, class: has1 ? "viz-tint-s1" : "viz-tint-s2" }, svg);
        }
        label(svg, x + cell / 2, y + cell / 2 + 4.5, v < 0 ? "−" + (-v) : String(v), "viz-label", "middle");
        (function (i, j, v, v1, v2) {
          var hitR = el("rect", { x: x, y: y, width: cell, height: cell, rx: 3, class: "viz-cell-hit" }, svg);
          var name = idx === 0 ? "J⁽¹⁾" : idx === 1 ? "J⁽²⁾" : "J₆";
          function on() {
            var rows = [];
            if (idx !== 1 && v1) rows.push({ value: (v1 > 0 ? "+" : "−") + Math.abs(v1), name: "half 1: " + why(1, i, j), color: cssColor("--s1") });
            if (idx !== 0 && v2) rows.push({ value: (v2 > 0 ? "+" : "−") + Math.abs(v2), name: "half 2: " + why(2, i, j), color: cssColor("--s2") });
            var p = toWrap(svg, wrap, x + cell, y);
            tip.show(name + " entry (" + (i + 1) + ", " + (j + 1) + ") = " + (v < 0 ? "−" + (-v) : v), rows, p.x, p.y);
          }
          hitR.addEventListener("pointerenter", on);
          hitR.addEventListener("pointerleave", function () { tip.hide(); });
        })(i, j, v, v1, v2);
      }
    });
  }

  // ---------- Figure: restricted minimizers are shorter ramps ----------
  function ramps() {
    var svg = document.getElementById("fig-ramps");
    if (!svg) return;
    var k = 8, js = [2, 5, 8], cls = ["c-o1", "c-o2", "c-o3"], vars = ["--ord1", "--ord2", "--ord3"];
    function val(j, r) { return r <= j ? 1 - r / (j + 1) : 0; }
    var xs = []; for (var r = 1; r <= k; r++) xs.push(r);
    var series = js.map(function (j, n) {
      return {
        cls: cls[n], markers: true,
        pts: xs.map(function (r) { return [r, val(j, r)]; }),
        valueAt: function (i) { return val(j, xs[i]); },
        label: j === k ? { text: "j = k = 8: the minimizer x*", x: 5.6, y: val(j, 5.6), dx: 2, dy: -12 }
                       : { text: "j = " + j, x: j, y: val(j, j), dx: 8, dy: -9 }
      };
    });
    lineChart(svg, {
      W: 680, H: 300, m: { t: 18, r: 24, b: 46, l: 56 },
      x: { type: "lin", min: 0.7, max: 8.3, ticks: xs, label: "coordinate r" },
      y: { type: "lin", min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], tickFmt: function (v) { return v.toFixed(2); }, label: "[z]ᵣ / s" },
      series: series,
      hover: {
        xs: xs,
        title: function (i) { return "coordinate r = " + xs[i]; },
        rows: function (i) {
          return js.map(function (j, n) {
            return { value: val(j, xs[i]).toFixed(3), name: j === k ? "j = 8 (x*)" : "j = " + j, cssVar: vars[n] };
          });
        }
      }
    });
  }

  // ---------- Figure: the relay over the erasure channel (interactive) ----------
  function relay() {
    var svg = document.getElementById("fig-relay");
    if (!svg) return;
    var T = 48, seed = 7;
    var slider = document.getElementById("relay-delta"), out = document.getElementById("relay-delta-out");
    var btn = document.getElementById("relay-reroll"), readout = document.getElementById("relay-readout");
    var tbody = document.getElementById("relay-tbody");

    function render() {
      var delta = parseFloat(slider.value);
      out.textContent = delta.toFixed(2);
      var u = rng(seed), h = [], P = [0];
      for (var t = 0; t < T; t++) { h.push(u() < delta ? 1 : 0); P.push(P[t] + h[t]); }
      var PT = P[T], ymax = Math.max(4, Math.ceil(Math.max(PT, delta * T) / 4) * 4 + 4);
      var yt = []; var stepY = ymax <= 16 ? 4 : ymax <= 32 ? 8 : 12;
      for (var v = 0; v <= ymax; v += stepY) yt.push(v);
      var xs = []; for (var i = 0; i <= T; i++) xs.push(i);
      var a = delta * T + 2;
      lineChart(svg, {
        W: 680, H: 330, m: { t: 18, r: 110, b: 78, l: 56 },
        x: { type: "lin", min: 0, max: T, ticks: [0, 8, 16, 24, 32, 40, 48], label: "round t" },
        y: { type: "lin", min: 0, max: ymax, ticks: yt, label: "coordinates at the server" },
        refs: [{ pts: [[0, 0], [T, delta * T]] }],
        series: [{
          cls: "c-s1", step: true, pts: P.map(function (p, t) { return [t, p]; }),
          valueAt: function (i) { return P[xs[i]]; }
        }],
        after: function (svg, sx, sy, m, iw, ih) {
          label(svg, sx(T) + 8, sy(PT) + 4, "P = " + PT, "viz-label");
          label(svg, sx(T) + 8, sy(delta * T) + (Math.abs(sy(delta * T) - sy(PT)) < 16 ? (delta * T > PT ? -12 : 20) : 4),
                "δT = " + (delta * T).toFixed(1), "viz-muted");
          var cy = m.t + ih + 38;
          label(svg, m.l - 8, cy + 4, "coins", "viz-small", "end");
          for (var t = 0; t < T; t++) {
            var cx = sx(t + 0.5);
            el("circle", { cx: cx, cy: cy, r: 4, class: h[t] ? "f-s1 viz-dot" : "viz-hollow" }, svg);
          }
        },
        hover: {
          xs: xs,
          title: function (i) { return i === 0 ? "start" : "after round " + (i - 1); },
          rows: function (i) {
            var rows = [{ value: String(P[i]), name: "coordinates the server holds", cssVar: "--s1" },
                        { value: (delta * i).toFixed(1), name: "δt, their mean bound", cssVar: "--muted", dashed: true }];
            if (i > 0) rows.push({ value: h[i - 1] ? "delivered" : "lost", name: "round " + (i - 1) + "'s packets" });
            return rows;
          }
        }
      });
      var k = Math.ceil(2 * a) - 1;
      var bound = 1 / (20 * a * a);
      readout.textContent = "In this run " + PT + " of " + T + " rounds got through, so the server holds at most coordinates 1 to " + PT +
        " and any output can use at most the first " + (PT + 1) + ". Averaged over runs, the server holds at most δT = " + (delta * T).toFixed(1) +
        " coordinates, so on the instance with k = " + k + " coordinates every method's expected gap after T = " + T +
        " rounds is at least LD²/(20(δT+2)²) = " + fmt(bound, 5) + "·LD².";
      tbody.textContent = "";
      for (var t2 = 0; t2 < T; t2++) {
        var tr = document.createElement("tr");
        [t2, h[t2] ? "1 (delivered)" : "0 (lost)", P[t2 + 1]].forEach(function (c) {
          var td = document.createElement("td"); td.textContent = String(c); tr.appendChild(td);
        });
        tbody.appendChild(tr);
      }
    }
    slider.addEventListener("input", render);
    btn.addEventListener("click", function () { seed = (seed * 48271 + 11) % 2147483647; render(); });
    render();
  }

  // ---------- Figure: the two-point instance for the sampling term ----------
  function sampling() {
    var s1 = document.getElementById("fig-gaps"), s2 = document.getElementById("fig-answers");
    if (!s1) return;
    // left: gaps of f_{+1} and f_{-1} with lambda = D = 1, as functions of u = x - x0
    var us = range(-2, 2, 161);
    function gp(u) { return 0.5 * (u - 1) * (u - 1); }
    function gm(u) { return 0.5 * (u + 1) * (u + 1); }
    lineChart(s1, {
      W: 340, H: 280, m: { t: 16, r: 14, b: 46, l: 46 },
      x: { type: "lin", min: -2, max: 2, ticks: [-1, 0, 1],
           tickFmt: function (v) { return v === 0 ? "x₀" : v < 0 ? "x₀−D" : "x₀+D"; }, label: "query point x" },
      y: { type: "lin", min: 0, max: 2.5, ticks: [0, 0.5, 1, 1.5, 2, 2.5], tickFmt: function (v) { return v.toFixed(1); }, label: "gap / (λD²)" },
      refs: [{ pts: [[-2, 0.5], [2, 0.5]] }],
      series: [
        { cls: "c-s1", pts: us.map(function (u) { return [u, gp(u)]; }), valueAt: function (i) { return gp(us[i]); },
          label: { text: "ς = +1", x: -1.1, y: 2.2, dx: 0, dy: 0, anchor: "end" } },
        { cls: "c-s2", dashed: true, pts: us.map(function (u) { return [u, gm(u)]; }), valueAt: function (i) { return gm(us[i]); },
          label: { text: "ς = −1", x: 1.1, y: 2.2, dx: 0, dy: 0 } }
      ],
      after: function (svg, sx, sy) {
        label(svg, sx(2) - 2, sy(0.5) - 6, "λD²/2", "viz-muted", "end");
        el("circle", { cx: sx(0), cy: sy(0.5), r: 4.5, class: "viz-dot f-text" }, svg);
      },
      hover: {
        xs: us,
        title: function (i) { var u = us[i]; return "x − x₀ = " + u.toFixed(2) + "·D"; },
        rows: function (i) {
          var a = gp(us[i]), b = gm(us[i]);
          return [{ value: a.toFixed(3), name: "gap if ς = +1", cssVar: "--s1" },
                  { value: b.toFixed(3), name: "gap if ς = −1", cssVar: "--s2", dashed: true },
                  { value: Math.max(a, b).toFixed(3), name: "larger of the two (≥ 0.5)" }];
        }
      }
    });

    // right: laws of one oracle answer at x0, in units of sigma/sqrt(b); means differ by 1/sqrt(nT)
    var nT = 8, half = 0.5 / Math.sqrt(nT);
    var zs = range(-3.5, 3.5, 141);
    function phi(z, mu) { return Math.exp(-0.5 * (z - mu) * (z - mu)) / Math.sqrt(2 * Math.PI); }
    lineChart(s2, {
      W: 340, H: 280, m: { t: 16, r: 14, b: 46, l: 46 },
      x: { type: "lin", min: -3.5, max: 3.5, ticks: [-3, -2, -1, 0, 1, 2, 3],
           tickFmt: function (v) { return v < 0 ? "−" + (-v) : String(v); }, label: "oracle answer at x₀, in units of σ/√b" },
      y: { type: "lin", min: 0, max: 0.45, ticks: [0, 0.1, 0.2, 0.3, 0.4], tickFmt: function (v) { return v.toFixed(1); }, label: "density" },
      series: [
        { cls: "c-s1", pts: zs.map(function (z) { return [z, phi(z, -half)]; }), valueAt: function (i) { return phi(zs[i], -half); },
          label: { text: "ς = +1", x: -1.6, y: phi(-1.6, -half), dx: -6, dy: -4, anchor: "end" } },
        { cls: "c-s2", dashed: true, pts: zs.map(function (z) { return [z, phi(z, half)]; }), valueAt: function (i) { return phi(zs[i], half); },
          label: { text: "ς = −1", x: 1.6, y: phi(1.6, half), dx: 6, dy: -4 } }
      ],
      hover: {
        xs: zs,
        title: function (i) { return "answer = " + zs[i].toFixed(2) + " σ/√b"; },
        rows: function (i) {
          return [{ value: phi(zs[i], -half).toFixed(3), name: "density if ς = +1", cssVar: "--s1" },
                  { value: phi(zs[i], half).toFixed(3), name: "density if ς = −1", cssVar: "--s2", dashed: true }];
        }
      }
    });
  }

  // ---------- Figure: upper and lower bound on the hard instance ----------
  function bounds() {
    var svg = document.getElementById("fig-bounds");
    if (!svg) return;
    var buttons = Array.prototype.slice.call(document.querySelectorAll("#bounds-delta button"));
    var Ts = []; for (var e = 0; e <= 80; e++) Ts.push(Math.pow(10, e / 20));
    function lower(T, d) { return 1 / (20 * Math.pow(d * T + 2, 2)); }
    function upper(T, d) { return 4 / (d * d * (T + 1) * (T + 2)); }
    function render(d) {
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(parseFloat(b.value) === d)); });
      lineChart(svg, {
        W: 680, H: 320, m: { t: 16, r: 150, b: 46, l: 60 },
        x: { type: "log", min: 1, max: 1e4, ticks: [1, 10, 100, 1000, 10000], tickFmt: function (v) { return pow10(Math.round(Math.log10(v))); }, label: "rounds T" },
        y: { type: "log", min: 1e-10, max: 1e3, ticks: [1e-9, 1e-6, 1e-3, 1], tickFmt: function (v) { return pow10(Math.round(Math.log10(v))); }, label: "E f(yₜ) − f*, in units of LD²" },
        series: [
          { cls: "c-s2", dashed: true, pts: Ts.map(function (T) { return [T, upper(T, d)]; }), valueAt: function (i) { return upper(Ts[i], d); },
            label: { text: "upper: NAG on", x: 1e4, y: upper(1e4, d), dx: 8, dy: -6 } },
          { cls: "c-s1", pts: Ts.map(function (T) { return [T, lower(T, d)]; }), valueAt: function (i) { return lower(Ts[i], d); },
            label: { text: "lower: every method", x: 1e4, y: lower(1e4, d), dx: 8, dy: 12 } }
        ],
        after: function (svg, sx, sy) {
          label(svg, sx(1e4) + 8, sy(upper(1e4, d)) + 11, "delivered rounds", "viz-label");
        },
        hover: {
          xs: Ts,
          title: function (i) { return "T = " + (Ts[i] < 10 ? Ts[i].toFixed(1) : Math.round(Ts[i]).toLocaleString("en-US")) + ", δ = " + d; },
          rows: function (i) {
            var u = upper(Ts[i], d), l = lower(Ts[i], d);
            return [{ value: fmt(u), name: "upper bound (Remark 3)", cssVar: "--s2", dashed: true },
                    { value: fmt(l), name: "lower bound (Theorem 1a)", cssVar: "--s1" },
                    { value: (u / l).toFixed(1) + "×", name: "ratio" }];
          }
        }
      });
    }
    buttons.forEach(function (b) { b.addEventListener("click", function () { render(parseFloat(b.value)); }); });
    render(0.1);
  }

  // ---------- Figure: shared versus independent seeds ----------
  function seeds() {
    var a = document.getElementById("fig-shared"), b = document.getElementById("fig-indep");
    if (!a) return;
    var btn = document.getElementById("seeds-reroll");
    var n = 6, T = 16, delta = 0.5, seed = 3;
    var cell = 18, gap = 4, left = 92, top = 8;

    function grid(svg, on, summaryId, summary) {
      clear(svg);
      var W = left + T * (cell + gap) + 6, H = top + n * (cell + gap) + 30;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      var wrap = svg.parentNode;
      var tip = wrap._tip || (wrap._tip = tooltip(wrap));
      for (var i = 0; i < n; i++) {
        var y = top + i * (cell + gap);
        label(svg, left - 10, y + cell / 2 + 5, "worker " + (i + 1), "viz-label", "end");
        for (var t = 0; t < T; t++) {
          var x = left + t * (cell + gap);
          if (on[i][t]) el("rect", { x: x, y: y, width: cell, height: cell, rx: 3, class: "f-s1" }, svg);
          else el("rect", { x: x + 0.75, y: y + 0.75, width: cell - 1.5, height: cell - 1.5, rx: 3, class: "viz-hollow" }, svg);
          (function (i, t, x, y) {
            var hr = el("rect", { x: x - 1, y: y - 1, width: cell + 2, height: cell + 2, rx: 3, class: "viz-cell-hit" }, svg);
            hr.addEventListener("pointerenter", function () {
              var p = toWrap(svg, wrap, x + cell, y);
              tip.show("worker " + (i + 1) + " (half " + (i < 3 ? 1 : 2) + "), round " + t,
                       [{ value: on[i][t] ? "delivered" : "lost", color: on[i][t] ? cssColor("--s1") : null }], p.x, p.y);
            });
            hr.addEventListener("pointerleave", function () { tip.hide(); });
          })(i, t, x, y);
        }
      }
      // half brackets
      [[0, 2, "half 1"], [3, 5, "half 2"]].forEach(function (hb) {
        var y1 = top + hb[0] * (cell + gap), y2 = top + hb[1] * (cell + gap) + cell;
        el("line", { x1: 22, x2: 22, y1: y1, y2: y2, class: "viz-axis" }, svg);
        var hl = label(svg, 0, 0, hb[2], "viz-label", "middle");
        hl.setAttribute("transform", "translate(14," + ((y1 + y2) / 2) + ") rotate(-90)");
      });
      label(svg, left + (T * (cell + gap)) / 2, H - 6, "round t = 0, …, " + (T - 1), "viz-muted", "middle");
      document.getElementById(summaryId).textContent = summary;
    }

    function render() {
      var u = rng(seed);
      var shared = [], indep = [], col = [];
      for (var t = 0; t < T; t++) col.push(u() < delta);
      for (var i = 0; i < n; i++) {
        shared.push([]); indep.push([]);
        for (var t2 = 0; t2 < T; t2++) { shared[i].push(col[t2]); indep[i].push(u() < delta); }
      }
      var lostAll = col.filter(function (c) { return !c; }).length;
      var blocked1 = 0, blocked2 = 0;
      for (var t3 = 0; t3 < T; t3++) {
        if (!indep[0][t3] && !indep[1][t3] && !indep[2][t3]) blocked1++;
        if (!indep[3][t3] && !indep[4][t3] && !indep[5][t3]) blocked2++;
      }
      grid(a, shared, "shared-summary", "Rounds in which every packet was lost: " + lostAll + " of " + T + " (expected " + (T * (1 - delta)) + ").");
      grid(b, indep, "indep-summary", "Rounds in which all of half 1 lost its packets: " + blocked1 + " of " + T +
           "; all of half 2: " + blocked2 + " (expected " + (T * Math.pow(1 - delta, 3)) + " each).");
    }
    btn.addEventListener("click", function () { seed = (seed * 48271 + 5) % 2147483647; render(); });
    render();
  }

  // ---------- reading progress ----------
  function progress() {
    var bar = document.querySelector(".read-progress"), art = document.querySelector("article");
    if (!bar || !art) return;
    function upd() {
      var r = art.getBoundingClientRect(), h = r.height - window.innerHeight;
      var f = h > 0 ? Math.min(1, Math.max(0, -r.top / h)) : 1;
      bar.style.width = (f * 100).toFixed(2) + "%";
    }
    window.addEventListener("scroll", upd, { passive: true });
    window.addEventListener("resize", upd);
    upd();
  }

  // Keep inline math together with a following "," "." ")" etc. (and a preceding "("),
  // so punctuation never starts a line on its own.
  function gluePunctuation() {
    var list = document.querySelectorAll("mjx-container:not([display='true'])");
    Array.prototype.forEach.call(list, function (mj) {
      var next = mj.nextSibling, prev = mj.previousSibling;
      var after = next && next.nodeType === 3 ? /^[.,;:!?)\]]+/.exec(next.nodeValue) : null;
      var before = prev && prev.nodeType === 3 ? /[(\[]+$/.exec(prev.nodeValue) : null;
      if (!after && !before) return;
      var span = document.createElement("span");
      span.className = "nowrap";
      mj.parentNode.insertBefore(span, mj);
      if (before) {
        prev.nodeValue = prev.nodeValue.slice(0, before.index);
        span.appendChild(document.createTextNode(before[0]));
      }
      span.appendChild(mj);
      if (after) {
        next.nodeValue = next.nodeValue.slice(after[0].length);
        span.appendChild(document.createTextNode(after[0]));
      }
    });
  }
  function afterMath(fn) {
    var tries = 0;
    (function wait() {
      var mj = window.MathJax;
      if (mj && mj.startup && mj.startup.promise) mj.startup.promise.then(fn);
      else if (tries++ < 100) setTimeout(wait, 100);
    })();
  }

  function all() { matrices(); ramps(); relay(); sampling(); bounds(); seeds(); progress(); afterMath(gluePunctuation); }

  // Colors live in css variables, so tooltips re-read them; charts restyle by themselves on a theme switch.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", all);
  else all();
})();
