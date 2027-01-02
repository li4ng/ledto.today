// 各方做了什么：格子是页面本身（没有脚本也能读），这里只画箭头——「因为这个，才有那个」。
// 箭头从前一步的下沿出来，沿两步之间的空当拐弯，绕开挡路的格子，进后一步的上沿。
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  function el(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }

  // boxes {id: {u0,u1,v0,v1,step}}（u 是从上往下，v 是从左往右）· edges [{a,b}] · between：两列之间的 v
  function route(boxes, edges, between) {
    var all = Object.keys(boxes).map(function (k) { return boxes[k]; });
    var mid = function (b) { return (b.v0 + b.v1) / 2; };
    var steps = Math.max.apply(null, [0].concat(all.map(function (b) { return b.step; })));
    var gap = [];
    for (var i = 0; i < steps; i++) {
      var before = all.filter(function (b) { return b.step <= i; }), after = all.filter(function (b) { return b.step > i; });
      gap.push([Math.max.apply(null, before.map(function (b) { return b.u1; })), Math.min.apply(null, after.map(function (b) { return b.u0; }))]);
    }
    var ends = {};
    var list = edges.map(function (e) {
      var it = { a: boxes[e.a], b: boxes[e.b] };
      (ends[e.a + ">"] = ends[e.a + ">"] || []).push([it, "va", it.a, mid(it.b)]);
      (ends[">" + e.b] = ends[">" + e.b] || []).push([it, "vb", it.b, mid(it.a)]);
      return it;
    });
    Object.keys(ends).forEach(function (k) {
      var es = ends[k];
      es.sort(function (x, y) { return x[3] - y[3]; });
      es.forEach(function (x, n) {
        var box = x[2];
        x[0][x[1]] = mid(box) + (n - (es.length - 1) / 2) * Math.min(18, (box.v1 - box.v0) / (es.length + 1));
        x[0][x[1] + "n"] = es.length;
      });
    });
    var free = function (v, i, j, a, b) {
      return all.every(function (o) { return o === a || o === b || o.step < i || o.step > j || v < o.v0 - 6 || v > o.v1 + 6; });
    };
    var turns = gap.map(function () { return []; }), used = [];
    list.forEach(function (it) {
      var i = it.a.step, j = it.b.step;
      if (it.vbn === 1 && Math.abs(it.va - it.vb) < 14 && it.va > it.b.v0 + 8 && it.va < it.b.v1 - 8 && free(it.va, i, j, it.a, it.b)) { it.vb = it.va; it.way = []; return; }
      if (j === i + 1 || free(it.vb, i, j, it.b)) { turns[i].push({ it: it, from: it.va, to: it.vb }); it.way = [0]; return; }
      if (free(it.va, i, j, it.a)) { turns[j - 1].push({ it: it, from: it.va, to: it.vb }); it.way = [0]; return; }
      var inside = all.filter(function (b) { return b.step > i && b.step < j; });
      var cost = function (v) { return Math.abs(v - it.va) + Math.abs(v - it.vb); };
      var ways = between.concat([].concat.apply([], inside.map(function (b) { return [b.v0 - 11, b.v1 + 11]; })))
        .filter(function (v) { return free(v, i, j); }).sort(function (x, y) { return cost(x) - cost(y); });
      var v = ways.length ? ways[0] : Math.max.apply(null, inside.map(function (b) { return b.v1; })) + 11;
      var offs = [0, 6, -6, 12, -12];
      for (var k = 0; k < offs.length; k++) {
        var off = offs[k];
        if (used.every(function (o) { return Math.abs(o.v - v - off) > 4 || o.j <= i || o.i >= j; }) && free(v + off, i, j)) { v += off; break; }
      }
      used.push({ v: v, i: i, j: j });
      turns[i].push({ it: it, from: it.va, to: v }); turns[j - 1].push({ it: it, from: v, to: it.vb, last: true });
      it.way = [0, 1]; it.along = v;
    });
    var cross = function (x, y) {
      var within = function (v, t) { return v > Math.min(t.from, t.to) && v < Math.max(t.from, t.to); };
      return Number(within(y.from, x)) + Number(within(x.to, y)) + 3 * Number(Math.abs(y.from - x.to) < 5);
    };
    turns.forEach(function (ts, g) {
      for (var n = 0; n < ts.length; n++) for (var k = 0; k + 1 < ts.length; k++) if (cross(ts[k + 1], ts[k]) < cross(ts[k], ts[k + 1])) { var t = ts[k]; ts[k] = ts[k + 1]; ts[k + 1] = t; }
      var from = gap[g][0], room = gap[g][1] - from - 10, pitch = Math.min(10, room / (ts.length + 1));
      ts.forEach(function (t, k) { t.it[t.last ? "u2" : "u1"] = from + room / 2 + (k - (ts.length - 1) / 2) * pitch; });
    });
    return list.map(function (it) {
      var p = { u: it.a.u1, v: it.va }, q = { u: it.b.u0, v: it.vb };
      if (!it.way.length) return [p, q];
      if (it.way.length === 1) return [p, { u: it.u1, v: it.va }, { u: it.u1, v: it.vb }, q];
      return [p, { u: it.u1, v: it.va }, { u: it.u1, v: it.along }, { u: it.u2, v: it.along }, { u: it.u2, v: it.vb }, q];
    });
  }

  function rounded(ps) {
    var d = "M" + ps[0].x + " " + ps[0].y;
    for (var i = 1; i < ps.length - 1; i++) {
      var a = ps[i - 1], b = ps[i], c = ps[i + 1];
      var l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y), k = Math.min(9, l1 / 2, l2 / 2);
      if (!l1 || !l2) continue;
      d += "L" + (b.x + (a.x - b.x) / l1 * k) + " " + (b.y + (a.y - b.y) / l1 * k) + "Q" + b.x + " " + b.y + " " + (b.x + (c.x - b.x) / l2 * k) + " " + (b.y + (c.y - b.y) / l2 * k);
    }
    var z = ps[ps.length - 1];
    return d + "L" + z.x + " " + z.y;
  }

  function board(wrap) {
    var lines = wrap.querySelector(".swim-lines");
    var boxes = Array.prototype.slice.call(wrap.querySelectorAll(".swim-box"));
    var bands = Array.prototype.slice.call(wrap.querySelectorAll(".swim-band"));
    var step = {}, byId = {};
    boxes.forEach(function (b) { byId[b.dataset.id] = b; step[b.dataset.id] = Number(b.parentNode.dataset.step); });
    var edges = [];
    boxes.forEach(function (b) {
      (b.dataset.after || "").split(" ").forEach(function (a) { if (a && byId[a] && step[a] < step[b.dataset.id]) edges.push({ a: a, b: b.dataset.id }); });
    });
    if (!edges.length) return;

    function draw() {
      var base = wrap.getBoundingClientRect();
      if (!base.width || getComputedStyle(wrap).display === "none") return;
      var rect = function (e) { var r = e.getBoundingClientRect(); return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height }; };
      var B = {};
      boxes.forEach(function (b) { var r = rect(b); B[b.dataset.id] = { step: step[b.dataset.id], u0: r.y, u1: r.y + r.h, v0: r.x, v1: r.x + r.w }; });
      var L = bands.map(rect).map(function (r) { return [r.x, r.x + r.w]; });
      var between = L.slice(1).map(function (r, i) { return (L[i][1] + r[0]) / 2; });
      var ways = route(B, edges, between);
      lines.setAttribute("width", base.width); lines.setAttribute("height", base.height);
      while (lines.firstChild) lines.removeChild(lines.firstChild);
      edges.forEach(function (e, i) {
        var ps = ways[i].map(function (p) { return { x: p.v, y: p.u }; }), q = ps[ps.length - 1];
        var g = el("g", { "class": "swim-edge", "data-a": e.a, "data-b": e.b });
        g.appendChild(el("path", { "class": "ln", d: rounded(ps.slice(0, -1).concat([{ x: q.x, y: q.y - 7 }])) }));
        g.appendChild(el("path", { "class": "hd", d: "M" + q.x + " " + (q.y - 1) + "L" + (q.x - 4.5) + " " + (q.y - 8.5) + "L" + (q.x + 4.5) + " " + (q.y - 8.5) + "Z" }));
        lines.appendChild(g);
      });
    }

    // 指着一格：它的箭头和两头亮着，别的淡下去
    function light(id) {
      wrap.classList.toggle("lit", !!id);
      var near = {}; near[id] = 1;
      edges.forEach(function (e) { if (e.a === id || e.b === id) { near[e.a] = 1; near[e.b] = 1; } });
      boxes.forEach(function (b) { b.classList.toggle("on", !!near[b.dataset.id]); });
      Array.prototype.forEach.call(lines.querySelectorAll("g"), function (g) { g.classList.toggle("on", g.dataset.a === id || g.dataset.b === id); });
    }
    boxes.forEach(function (b) {
      b.addEventListener("mouseenter", function () { light(b.dataset.id); });
      b.addEventListener("mouseleave", function () { light(""); });
      b.addEventListener("focus", function () { light(b.dataset.id); });
      b.addEventListener("blur", function () { light(""); });
    });
    var raf = 0;
    var again = function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
    if (window.ResizeObserver) new ResizeObserver(again).observe(wrap); else window.addEventListener("resize", again);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    again();
  }

  Array.prototype.forEach.call(document.querySelectorAll(".swim"), board);
})();
