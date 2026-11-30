const tip = d3.select('#tooltip');
const pct = d3.format('.1%');
const pct0 = d3.format('.0%');
const num = d3.format(',');

function showTip(event, html) {
  tip.classed('hidden', false).html(html)
    .style('left', (event.pageX + 14) + 'px')
    .style('top', (event.pageY - 10) + 'px');
}
function hideTip() { tip.classed('hidden', true); }

d3.json('data/steam_agg.json').then(data => {
  const { meta, labels, edges, overall, hist, games } = data;
  games.forEach(g => {
    g.total = d3.sum(g.n);
    g.rate = d3.sum(g.r) / g.total;
  });
  d3.select('#m-rows').text(num(meta.rows));
  d3.select('#m-overall').text(pct(meta.overall_rate));

  const edgeLabel = i => edges[i] === null ? 'max' : (edges[i] + ' h');
  const edgeIndex = v => v === 'max' ? edges.length - 1 : edges.indexOf(+v);
  const binRate = (g, lo, hi) => {
    let n = 0, r = 0;
    for (let i = lo; i < hi; i++) { n += g.n[i]; r += g.r[i]; }
    return { n, r, rate: n ? r / n : NaN };
  };

  drawHist();
  const rateChart = drawRate();
  const rank = drawRank();

  function drawHist() {
    const W = 860, H = 260, m = { t: 20, r: 20, b: 40, l: 60 };
    const svg = d3.select('#hist').append('svg').attr('viewBox', [0, 0, W, H]).attr('width', '100%');
    const bins = hist.counts.map((c, i) => ({ x0: hist.edges[i], x1: hist.edges[i + 1], c }));
    const x = d3.scaleLog().domain([1, 1000]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(bins, d => d.c)]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('class', 'axis gridline').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(d3.format('~s')));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).tickValues([1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]).tickFormat(d3.format('~g')));
    svg.append('text').attr('class', 'annot').attr('x', W - m.r).attr('y', H - 6).attr('text-anchor', 'end')
      .text("Reviewer's total hours on the game (log scale; under 1 h grouped at 1 h)");
    svg.append('g').selectAll('rect').data(bins).join('rect')
      .attr('class', 'bar').attr('x', d => x(d.x0) + 0.5).attr('width', d => Math.max(0, x(d.x1) - x(d.x0) - 1))
      .attr('y', d => y(d.c)).attr('height', d => y(0) - y(d.c))
      .on('mousemove', function (e, d) {
        d3.select(this).classed('hl', true);
        showTip(e, `<b>${d3.format('.1f')(d.x0)}–${d3.format('.1f')(d.x1)} h</b><br>${num(d.c)} reviews`);
      })
      .on('mouseleave', function () { d3.select(this).classed('hl', false); hideTip(); });
    const mx = x(meta.median_hours);
    svg.append('line').attr('x1', mx).attr('x2', mx).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#222').attr('stroke-dasharray', '4 3');
    svg.append('text').attr('class', 'annot').attr('x', mx + 6).attr('y', m.t + 10).text(`median review: ${meta.median_hours} h`);
  }

  function drawRate() {
    const W = 860, H = 280, m = { t: 24, r: 20, b: 40, l: 60 };
    const svg = d3.select('#rate').append('svg').attr('viewBox', [0, 0, W, H]).attr('width', '100%');
    const x = d3.scaleBand().domain(labels).range([m.l, W - m.r]).padding(0.18);
    const y = d3.scaleLinear().domain([0.5, 1]).range([H - m.b, m.t]);
    svg.append('g').attr('class', 'axis gridline').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(pct0));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x));
    svg.append('text').attr('class', 'annot').attr('x', W - m.r).attr('y', H - 6).attr('text-anchor', 'end').text("Reviewer's total hours on the game");
    svg.append('text').attr('class', 'annot').attr('x', m.l).attr('y', m.t - 10).text('Axis starts at 50%');
    const bars = svg.append('g').selectAll('rect').data(overall).join('rect')
      .attr('class', 'bar').attr('x', d => x(d.label)).attr('width', x.bandwidth())
      .attr('y', d => y(d.rec / d.n)).attr('height', d => y(0.5) - y(d.rec / d.n))
      .style('cursor', 'pointer')
      .on('mousemove', (e, d) => showTip(e, `<b>${d.label} h</b><br>${pct(d.rec / d.n)} recommend<br>${num(d.n)} reviews`))
      .on('mouseleave', hideTip)
      .on('click', (e, d) => { rank.setWindow(d.lo, d.hi); document.getElementById('s3').scrollIntoView({ behavior: 'smooth' }); });
    svg.append('g').selectAll('text').data(overall).join('text').attr('class', 'annot').attr('text-anchor', 'middle')
      .attr('x', d => x(d.label) + x.bandwidth() / 2).attr('y', d => y(d.rec / d.n) - 4).text(d => pct0(d.rec / d.n));
    const oy = y(meta.overall_rate);
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', oy).attr('y2', oy).attr('stroke', '#c2410c').attr('stroke-dasharray', '5 4').attr('stroke-width', 1.5);
    svg.append('text').attr('class', 'annot').attr('x', x(labels[0])).attr('y', oy - 6).attr('fill', '#c2410c')
      .text(`Steam-style overall rate: ${pct(meta.overall_rate)}`);
    return {
      highlight(lo, hi) { bars.classed('sel', d => d.lo < hi && d.hi > lo); }
    };
  }

  function drawRank() {
    const TOP = 15, W = 860, BASE = 210, LIST_Y = 250, ROW = 34, COLS = 2, COL_W = W / COLS, PER_COL = Math.ceil((TOP - 3) / COLS);
    const H = LIST_Y + PER_COL * ROW + 10;
    const steps = [
      { rank: 2, cx: W / 2 - 230, w: 220, h: 82, cls: 'silver' },
      { rank: 1, cx: W / 2, w: 230, h: 112, cls: 'gold' },
      { rank: 3, cx: W / 2 + 230, w: 220, h: 60, cls: 'bronze' }
    ];
    const svg = d3.select('#rank').append('svg').attr('viewBox', [0, 0, W, H]).attr('width', '100%');
    const stepG = svg.append('g').selectAll('g').data(steps).join('g').attr('class', d => `step ${d.cls}`);
    stepG.append('rect').attr('x', d => d.cx - d.w / 2).attr('y', d => BASE - d.h).attr('width', d => d.w).attr('height', d => d.h).attr('rx', 4);
    stepG.append('text').attr('class', 'step-num').attr('x', d => d.cx).attr('y', d => BASE - d.h / 2 + 12).attr('text-anchor', 'middle').text(d => d.rank);
    svg.append('line').attr('class', 'podium-base').attr('x1', W / 2 - 360).attr('x2', W / 2 + 360).attr('y1', BASE).attr('y2', BASE);
    svg.append('line').attr('class', 'list-rule').attr('x1', 0).attr('x2', W).attr('y1', LIST_Y - 14).attr('y2', LIST_Y - 14);
    const g = svg.append('g');
    const empty = svg.append('text').attr('class', 'annot').attr('x', W / 2).attr('y', LIST_Y + 40).attr('text-anchor', 'middle');
    const lo = d3.select('#lo'), hi = d3.select('#hi'), minn = d3.select('#minn'), order = d3.select('#order'), find = d3.select('#find');
    d3.select('#titles').selectAll('option').data(games).join('option').attr('value', d => d.t);

    const presets = d3.selectAll('.presets button');
    presets.each(function () { this.dataset.lo = edgeIndex(this.dataset.from); this.dataset.hi = edgeIndex(this.dataset.to); });
    lo.attr('max', edges.length - 2);
    hi.attr('max', edges.length - 1);
    let preset = presets.filter(function () { return +this.dataset.lo === +lo.property('value') && +this.dataset.hi === +hi.property('value'); }).node();

    function setWindow(a, b, btn = null) { preset = btn; lo.property('value', a); hi.property('value', b); update(); }
    lo.on('input', () => { preset = null; if (+lo.property('value') >= +hi.property('value')) hi.property('value', +lo.property('value') + 1); update(); });
    hi.on('input', () => { preset = null; if (+hi.property('value') <= +lo.property('value')) lo.property('value', +hi.property('value') - 1); update(); });
    minn.on('input', update);
    order.on('change', update);
    find.on('input', update);
    presets.on('click', function () { setWindow(+this.dataset.lo, +this.dataset.hi, this); });

    const short = (s, k) => s.length > k ? s.slice(0, k - 1) + '…' : s;
    const slot = i => {
      if (i < 3) {
        const s = steps.find(d => d.rank === i + 1);
        return { x: s.cx, y: BASE - s.h - 40, podium: true };
      }
      const j = i - 3, c = Math.floor(j / PER_COL), r = j % PER_COL;
      return { x: c * COL_W + 6, y: LIST_Y + r * ROW, podium: false };
    };
    const change = d => {
      if (d.allRank == null) return { txt: 'n/a', cls: 'same' };
      const k = d.allRank - d.rank;
      return k > 0 ? { txt: `▲${num(k)}`, cls: 'up' } : k < 0 ? { txt: `▼${num(-k)}`, cls: 'down' } : { txt: '–', cls: 'same' };
    };
    const info = d => `${pct0(d.rate)} · ${num(d.n)} reviews`;

    function update() {
      const a = +lo.property('value'), b = +hi.property('value'), mn = +minn.property('value'), ord = order.property('value');
      const q = find.property('value').trim().toLowerCase();
      d3.select('#lo-label').text(edgeLabel(a));
      d3.select('#hi-label').text(edgeLabel(b));
      d3.select('#minn-label').text(mn);
      presets.classed('on', function () { return this === preset; }).attr('aria-pressed', function () { return this === preset; });
      rateChart.highlight(a, b);
      const elig = games.map(gm => ({ ...binRate(gm, a, b), g: gm })).filter(d => d.n >= mn);
      elig.forEach(d => { d.diff = d.rate - d.g.rate; });
      const sorters = {
        top: (p, q2) => d3.descending(p.rate, q2.rate) || d3.descending(p.n, q2.n),
        bottom: (p, q2) => d3.ascending(p.rate, q2.rate) || d3.descending(p.n, q2.n),
        gain: (p, q2) => d3.descending(p.diff, q2.diff),
        loss: (p, q2) => d3.ascending(p.diff, q2.diff)
      };
      const allSort = ord === 'bottom'
        ? (p, q2) => d3.ascending(p.g.rate, q2.g.rate) || d3.descending(p.g.total, q2.g.total)
        : (p, q2) => d3.descending(p.g.rate, q2.g.rate) || d3.descending(p.g.total, q2.g.total);
      elig.slice().sort(allSort).forEach((d, i) => { d.allRank = i + 1; });
      elig.sort(sorters[ord]);
      elig.forEach((d, i) => { d.rank = i + 1; });
      let shown = elig.slice(0, TOP);
      let found = null;
      if (q) {
        found = elig.find(d => d.g.t.toLowerCase() === q) || elig.find(d => d.g.t.toLowerCase().includes(q));
        if (found && !shown.includes(found)) shown = [...shown.slice(0, TOP - 1), found];
      }
      const notFoundMsg = q && !found ? ` "${find.property('value')}" has fewer than ${mn} reviews in this window (or is not in the ${num(games.length)} games kept).` : '';
      const foundMsg = found ? ` ${found.g.t} ranks #${found.rank} with ${pct(found.rate)} (all hours: ${pct(found.g.rate)}).` : '';
      d3.select('#rank-status').text(`${num(elig.length)} games have at least ${mn} reviews between ${edgeLabel(a)} and ${edgeLabel(b)}.${foundMsg}${notFoundMsg}`);
      empty.text(elig.length ? '' : 'No game has enough reviews in this window. Lower the minimum or widen the window.');

      shown.forEach((d, i) => { d.slot = slot(i); d.chg = change(d); });
      const t = svg.transition().duration(750).ease(d3.easeCubicInOut);
      g.selectAll('g.r').data(shown, d => d.g.id).join(
        enter => {
          const e = enter.append('g').attr('class', 'r')
            .attr('transform', d => `translate(${d.slot.x},${d.slot.y + 24})`).style('opacity', 0);
          e.append('circle').attr('class', 'badge').attr('r', 11).attr('cx', 12).attr('cy', 0);
          e.append('text').attr('class', 'badge-num').attr('x', 12).attr('y', 4).attr('text-anchor', 'middle');
          e.append('text').attr('class', 'rname');
          const s = e.append('text').attr('class', 'rinfo');
          s.append('tspan').attr('class', 'rstat');
          s.append('tspan').attr('class', 'rchg').attr('dx', 8);
          return e;
        },
        update => update,
        exit => exit.transition(t).style('opacity', 0).attr('transform', d => `translate(${d.slot.x},${d.slot.y + 24})`).remove()
      )
        .classed('podium', d => d.slot.podium)
        .classed('found', d => d === found)
        .on('mousemove', (e, d) => showTip(e, `<b>${d.g.t}</b><br>#${d.rank} in this window${d.allRank != null ? `, was #${d.allRank} across all hours` : ', no all-hours rank'}<br>${edgeLabel(a)}–${edgeLabel(b)}: ${pct(d.rate)} (${num(d.r)} of ${num(d.n)})<br>All hours: ${pct(d.g.rate)} (${num(d.g.total)} reviews)<br>Difference: ${d.diff >= 0 ? '+' : ''}${d3.format('.1f')(d.diff * 100)} pts`))
        .on('mouseleave', hideTip)
        .call(sel => {
          sel.transition(t).style('opacity', 1).attr('transform', d => `translate(${d.slot.x},${d.slot.y})`);
          sel.select('.badge').transition(t).style('opacity', d => d.slot.podium ? 0 : 1);
          sel.select('.badge-num').text(d => d.rank).transition(t).style('opacity', d => d.slot.podium ? 0 : 1);
          sel.select('.rname')
            .attr('text-anchor', d => d.slot.podium ? 'middle' : 'start')
            .text(d => short(d.g.t, d.slot.podium ? 26 : 30))
            .transition(t).attr('x', d => d.slot.podium ? 0 : 30).attr('y', d => d.slot.podium ? 0 : -1);
          sel.select('.rinfo')
            .attr('text-anchor', d => d.slot.podium ? 'middle' : 'start')
            .transition(t).attr('x', d => d.slot.podium ? 0 : 30).attr('y', d => d.slot.podium ? 18 : 13);
          sel.select('.rstat').text(info);
          sel.select('.rchg').attr('class', d => `rchg ${d.chg.cls}`).text(d => d.chg.txt);
        });
    }
    update();
    return { setWindow };
  }
});
