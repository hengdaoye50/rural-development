/* 首页的统计、地图和省份选择 */
(function () {
  "use strict";

  const kit = window.RDKit;
  if (!kit) return;

  const summary = window.RD || {};
  const totals = summary.totals || {};
  document.querySelectorAll("[data-total]").forEach((value) => {
    value.textContent = kit.fmt(totals[value.dataset.total]);
  });

  const snapshot = /^(\d{4})-(\d{2})-(\d{2})$/.exec(summary.snapshot);
  if (snapshot) {
    const [, year, month, day] = snapshot;
    document.querySelectorAll("[data-snapshot]").forEach((time) => {
      time.dateTime = summary.snapshot;
      time.textContent = `${year}年${Number(month)}月${Number(day)}日`;
    });
  }

  const years = Object.entries(summary.years || {})
    .filter(([year, row]) => /^[1-9]\d{3}$/.test(year) && Number.isInteger(row?.main) && row.main >= 0)
    .sort(([a], [b]) => a.localeCompare(b));
  if (years.length) {
    const plot = document.getElementById("home-years");
    const max = Math.max(1, ...years.map(([, row]) => row.main));
    for (const [year, row] of years) {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.className = "home-year-label";
      label.textContent = year;
      const count = document.createElement("span");
      count.className = "home-year-count";
      count.textContent = kit.fmt(row.main);
      const bar = document.createElement("span");
      bar.className = "home-year-bar";
      bar.setAttribute("aria-hidden", "true");
      bar.style.setProperty("--year-share", row.main / max);
      item.append(label, count, bar);
      plot.append(item);
    }
    plot.hidden = false;
    document.getElementById("home-years-empty").hidden = true;
  }

  const provinces = (summary.provinces || [])
    .filter((province) => kit.isProvinceInScope(province.code))
    .sort((a, b) => a.code.localeCompare(b.code));
  const provinceByCode = new Map(provinces.map((province) => [province.code, province]));
  const select = document.getElementById("home-province-select");
  const provinceStatus = document.getElementById("home-province-status");
  const readout = document.getElementById("home-province-readout");
  const provinceName = document.getElementById("home-province-name");
  const provinceTotals = readout.querySelectorAll("[data-province-total]");
  const provinceLink = document.getElementById("home-province-link");
  const mapMessage = document.getElementById("home-map-message");

  if (!provinces.length) {
    provinceStatus.textContent = "省份数据暂不可用。";
    mapMessage.textContent = "地图暂不可用，仍可检索片区。";
    return;
  }

  for (const province of provinces) select.add(new Option(province.name, province.code));
  select.disabled = false;

  const bands = [
    [0, "0"], [1, "1–9"], [10, "10–29"], [30, "30–79"], [80, "80–149"], [150, "150 及以上"]
  ];
  const map = kit.buildMap(document.getElementById("home-map"), {
    metric: "areas",
    fixedBreaks: bands.slice(1).map(([min]) => min),
    selectable: true,
    onSelect: (province) => selectProvince(province.code)
  });

  function selectProvince(code) {
    const province = provinceByCode.get(code);
    select.value = province ? code : "";
    if (map) map.setSelected(select.value);
    readout.hidden = !province;
    provinceLink.hidden = !province;

    if (!province) {
      provinceStatus.textContent = "选择省份查看该地片区";
      provinceStatus.hidden = false;
      return;
    }

    provinceName.textContent = province.name;
    provinceTotals.forEach((value) => {
      value.textContent = kit.fmt(province[value.dataset.provinceTotal]);
    });

    const empty = province.areas === 0;
    provinceStatus.textContent = "该省暂无收录";
    provinceStatus.hidden = !empty;
    provinceLink.textContent = empty ? "检索全国片区" : "查看该省片区";
    provinceLink.href = empty ? "explore.html" : `explore.html?prov=${encodeURIComponent(code)}`;
  }

  select.addEventListener("change", () => selectProvince(select.value));
  if (!map) return;

  mapMessage.hidden = true;
  const legend = document.getElementById("home-map-legend");
  const legendTitle = document.getElementById("home-map-legend-title");
  const legendBins = document.getElementById("home-map-bins");

  [...bands.map(([, label]) => label), "统计范围外"].forEach((label, index) => {
    const item = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = "home-legend-swatch";
    swatch.setAttribute("aria-hidden", "true");
    if (index === bands.length) swatch.classList.add("outside");
    else swatch.style.setProperty("--legend-color", `var(--map-${index})`);
    item.append(swatch, label);
    legendBins.append(item);
  });
  legend.hidden = false;

  const metricButtons = document.querySelectorAll("[data-metric]");
  metricButtons.forEach((button) => {
    button.disabled = false;
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      map.setMetric(button.dataset.metric);
      legendTitle.textContent = button.textContent;
      metricButtons.forEach((candidate) => {
        candidate.setAttribute("aria-pressed", String(candidate === button));
      });
    });
  });
})();
