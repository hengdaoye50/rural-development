/* 概览页 · 全国指标、分省浏览、成立年份 */
(function () {
  "use strict";
  var rd = window.RD || {}, totals = rd.totals || {};
  var kit = window.RDKit;
  var fmt = kit ? kit.fmt : function (n) { return n == null ? "—" : Number(n).toLocaleString("zh-CN"); };
  var byId = function (id) { return document.getElementById(id); };
  var text = function (id, value) { byId(id).textContent = value; };

  if (rd.snapshot) {
    var snapshot = byId("home-snapshot");
    snapshot.dateTime = rd.snapshot;
    snapshot.textContent = rd.snapshot;
    text("f-snapshot", rd.snapshot);
  }
  text("home-macro", fmt(totals.macro));
  text("home-main", fmt(totals.main));
  text("home-county", fmt(totals.county_all_strict));
  if (totals.county_all_strict != null && totals.county_n > 0) {
    text("home-denom", " / " + fmt(totals.county_n));
    text("home-coverage-note", (100 * totals.county_all_strict / totals.county_n).toFixed(1) +
      "% · 含待核片区，按县级区划去重");
  }
  text("home-wide", fmt(totals.wide));
  text("home-pending", fmt(totals.pending));

  var years = rd.years || {};
  var validYears = Object.keys(years).filter(function (y) {
    return /^[1-9]\d{3}$/.test(y) && Number.isInteger(years[y]?.main) && years[y].main >= 0;
  }).sort();
  if (validYears.length) {
    var yearValues = validYears.map(function (y) { return years[y].main; });
    var max = Math.max(1, ...yearValues);
    validYears.forEach(function (y) {
      var n = years[y].main;
      var row = document.createElement("li");
      var label = document.createElement("span");
      label.textContent = y;
      var track = document.createElement("span");
      track.className = "home-year-track";
      track.setAttribute("aria-hidden", "true");
      var fill = document.createElement("span");
      fill.className = "home-year-fill";
      fill.style.width = (100 * n / max) + "%";
      track.appendChild(fill);
      var count = document.createElement("span");
      count.className = "home-year-value";
      count.textContent = fmt(n);
      row.append(label, track, count);
      byId("home-years").appendChild(row);
    });
    var known = yearValues.reduce(function (sum, n) { return sum + n; }, 0);
    var note = "按主统计样本的成立年份汇总（单位：条）";
    if (rd.snapshot) note += "，数据截至 " + rd.snapshot;
    if (totals.main > known) note += "；另有 " + fmt(totals.main - known) + " 条未列入年份图";
    text("home-year-note", note + "。");
  } else {
    text("home-year-note", window.RD ? "暂无可展示的成立年份记录。" : "成立年份数据暂不可用。");
  }

  var provinces = new Map();
  var select = byId("home-province");
  var selectLink = byId("home-province-link");
  var map;
  (rd.provinces || []).filter(function (pr) {
    return !kit || kit.isProvinceInScope(pr.code);
  }).sort(function (a, b) { return a.code.localeCompare(b.code); }).forEach(function (pr) {
    provinces.set(pr.code, pr);
    select.add(new Option(pr.name, pr.code));
  });
  byId("home-filter").hidden = !provinces.size;

  function selectProvince(code) {
    var pr = provinces.get(code);
    select.value = pr ? code : "";
    if (map) map.setSelected(select.value);
    text("home-province-name", pr ? pr.name : "省份概况");
    text("home-province-note", !pr ? "选择省份以查看该地收录的片区。" :
      pr.areas === 0 ? "该省暂无收录。可继续浏览其他省份或检索全国。" : "查看该省在册片区及其核验状态。");
    byId("home-province-metrics").hidden = !pr;
    ["areas", "main", "pending"].forEach(function (key) {
      text("home-prov-" + key, fmt(pr && pr[key]));
    });
    selectLink.hidden = !pr;
    selectLink.href = pr && pr.areas !== 0 ? "explore.html?prov=" + encodeURIComponent(code) : "explore.html";
    selectLink.firstChild.nodeValue = pr && pr.areas === 0 ? "检索全国片区 " : "查看该省片区 ";
  }
  select.addEventListener("change", function () { selectProvince(select.value); });
  if (!provinces.size) {
    text("home-province-note", "分省摘要暂不可用，可打开检索页继续查找片区。");
    return;
  }
  if (!kit) return;

  var metric = "areas";
  var labels = { areas: "在册片区", main: "主统计片区" };
  var thresholds = [1, 10, 30, 80, 150];
  var bins = ["0"].concat(thresholds.map(function (n, i) {
    return i + 1 < thresholds.length ? n + "–" + (thresholds[i + 1] - 1) : n + "+";
  }), "统计范围外");
  function paintLegend() {
    if (!map) return;
    text("home-legend-title", labels[metric] + "（条）");
    var colors = map.getPalette();
    var list = byId("home-legend-bins");
    list.replaceChildren();
    bins.forEach(function (bin, i) {
      var item = document.createElement("li");
      var swatch = document.createElement("span");
      swatch.className = i < colors.length ? "swatch" : "swatch na";
      swatch.setAttribute("aria-hidden", "true");
      if (i < colors.length) swatch.style.backgroundColor = colors[i];
      item.append(swatch, bin);
      list.appendChild(item);
    });
  }
  map = kit.buildMap(byId("home-map"), {
    metric: metric,
    thresholds: thresholds,
    selectable: true,
    onSelect: function (pr) { selectProvince(pr.code); },
    onRedraw: paintLegend
  });
  if (!map) return;
  byId("home-map-message").hidden = true;
  byId("home-legend").hidden = false;
  var toggle = byId("home-metrics-toggle");
  toggle.hidden = false;
  toggle.addEventListener("click", function (event) {
    var button = event.target.closest("button[data-metric]");
    if (!button || metric === button.dataset.metric) return;
    metric = button.dataset.metric;
    Array.prototype.forEach.call(toggle.querySelectorAll("button"), function (other) {
      other.setAttribute("aria-pressed", String(other === button));
    });
    map.setMetric(metric);
  });
  paintLegend();
})();
