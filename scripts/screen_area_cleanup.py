"""初筛在册 area / belt，标记值得核查原文的记录。只读取数据库。"""

from __future__ import annotations

import argparse
import csv
import re
import sqlite3
from collections import Counter, defaultdict
from contextlib import closing
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / "data/db/片区库.sqlite3"
QA = ROOT / "reports/qa"
MUNICIPALITIES = {"110000", "120000", "310000", "500000"}
PLANNING = re.compile(r"控制性详细规划|国土空间规划|规划分区|控规片区")
SINGLE_UNIT = re.compile(r"(?:示范县|示范乡镇|示范镇|示范村|精品村)$")
PARK = re.compile(r"(?:园区|景区|度假区|综合体|小镇|基地|项目)$")
MEDIA = re.compile(r"日报|晚报|融媒|电视台|新华社|广播|52hrtt\.com|news\.cn|people\.com\.cn")
NAME_SIGNAL = re.compile(r"[\ufffd□，、,]|\bOCR\b", re.IGNORECASE)
GENERIC_TAIL = re.compile(r"(?:乡村振兴示范片区|和美乡村重点片区|示范片区|片区|示范带)$")
UNIT_FIELDS = ("entity_type", "entity_id", "province_code", "city_code", "county_code", "name", "status")
FIELDS = (*UNIT_FIELDS, "source_ids", "policy_basis_count", "risk_reasons", "related_ids")


def historical_signals(scope: Path, boundary: Path) -> dict[str, set[str]]:
    signals: dict[str, set[str]] = defaultdict(set)
    with scope.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            signals[row["area_id"]].add(f"历史口径清单 {row['rule']}")
    with boundary.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            signals[row["entity_id"]].add(f"历史类型边界 {row['direction']}")
    return signals


def find_similar(units, regions) -> dict[str, set[str]]:
    same_county = defaultdict(list)
    same_name = defaultdict(list)
    for row in units:
        key = row["name_norm"] or ""
        if key:
            same_name[(row["province_code"], key)].append(row)
        if not row["county_code"] or not key:
            continue
        for code in (row["province_code"], row["city_code"], row["county_code"]):
            if code in regions:
                key = key.removeprefix(regions[code]["name"])
        key = GENERIC_TAIL.sub("", key)
        if key:
            same_county[row["county_code"]].append((row["entity_id"], key))

    related: dict[str, set[str]] = defaultdict(set)
    for group in same_county.values():
        for idx, (left, first) in enumerate(group):
            for right, second in group[idx + 1:]:
                if first == second or (min(len(first), len(second)) >= 4
                                       and SequenceMatcher(None, first, second).ratio() >= 0.85):
                    related[left].add(right)
                    related[right].add(left)
    for group in same_name.values():
        for row in group:
            related[row["entity_id"]].update(
                other["entity_id"] for other in group if other["entity_type"] != row["entity_type"]
            )
    return related


def run(db: Path, scope: Path, boundary: Path, out: Path) -> None:
    signals = historical_signals(scope, boundary)
    with closing(sqlite3.connect(db.resolve().as_uri() + "?mode=ro", uri=True)) as con:
        con.row_factory = sqlite3.Row
        units = con.execute("""
            SELECT 'area' AS entity_type, area_id AS entity_id, province_code, city_code,
                   county_code, name, name_norm, status, scale_villages, type_primary_note AS note,
                   first_source_id AS source_id FROM area WHERE record_state='active'
            UNION ALL
            SELECT 'belt', belt_id, province_code, city_code, county_code, name, name_norm, '',
                   scale_villages, institutional_note, source_id FROM belt WHERE record_state='active'
            ORDER BY province_code, entity_type, entity_id
        """).fetchall()
        sources = {row["source_id"]: row for row in con.execute("SELECT * FROM source")}
        regions = {row["region_code"]: row for row in con.execute("SELECT * FROM region")}
        links = defaultdict(set)
        for link in con.execute("SELECT area_id, source_id FROM area_source_map"):
            links[link["area_id"]].add(link["source_id"])
        policy_counts = dict(con.execute("""
            SELECT area_id, COUNT(*) FROM area_policy_map
            WHERE rel IN ('primary','support') GROUP BY area_id
        """))
        for row in con.execute("""
            SELECT m.area_id, m.region_code FROM area_region_map m JOIN region r USING (region_code)
            WHERE m.role='town' AND r.level IN ('province','city','county')
        """):
            signals[row["area_id"]].add("乡镇映射使用了上级区划码")

    related = find_similar(units, regions)
    queue = []
    for row in units:
        entity_id, name = row["entity_id"], row["name"]
        province, city, county = row["province_code"], row["city_code"], row["county_code"]
        basis = policy_counts.get(entity_id, 0)
        source_ids = links[entity_id]
        if row["source_id"]:
            source_ids.add(row["source_id"])
        reasons = signals[entity_id]
        if PLANNING.search(name):
            reasons.add("规划分区用词")
        if SINGLE_UNIT.search(name) or row["scale_villages"] == 1:
            reasons.add("单个行政单位或单村线索")
        if PARK.search(name):
            reasons.add("园区、景区或项目用词")
        if row["entity_type"] == "area" and not basis:
            reasons.add("无 primary/support 政策")
        if row["entity_type"] == "area" and row["status"] == "待核":
            reasons.add("库内状态待核")
        if len(source_ids) == 1 and not basis:
            source = sources.get(next(iter(source_ids)))
            if source and (source["credibility"] == "C" or MEDIA.search(
                    f"{source['publisher']} {source['url']} {row['note']}") or "媒体首发" in (row["note"] or "")):
                reasons.add("单一媒体来源线索")
        if not source_ids or not any(sid in sources and sources[sid]["local_path"] for sid in source_ids):
            reasons.add("缺少已登记的来源快照")
        if NAME_SIGNAL.search(name) or "OCR" in (row["note"] or "").upper():
            reasons.add("名称标点或 OCR 线索")
        if row["entity_type"] == "area" and "片区" not in name:
            reasons.add("简称、品牌名或类型待查")
        if related.get(entity_id):
            reasons.add("同县近名或跨表同名")
        if row["entity_type"] == "belt" and basis:
            reasons.add("belt 已有 primary/support 政策")
        if county:
            region = regions.get(county)
            if not region or county[:2] + "0000" != province:
                reasons.add("县码缺失或跨省")
            elif region["level"] != "county":
                reasons.add("县码使用上级区划代记")
            elif city and region["parent_code"] not in (None, "", city):
                municipality = province in MUNICIPALITIES and city == province
                direct_county = city == county and region["parent_code"] == county[:2] + "9000"
                if not (municipality or direct_county):
                    reasons.add("市县归属不符")
        if reasons:
            queue.append({**{key: row[key] for key in UNIT_FIELDS},
                          "source_ids": "|".join(sorted(source_ids)), "policy_basis_count": basis,
                          "risk_reasons": "|".join(sorted(reasons)),
                          "related_ids": "|".join(sorted(related.get(entity_id, ())))})

    with out.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(queue)
    screened = Counter(row["entity_type"] for row in units)
    queued = Counter(row["entity_type"] for row in queue)
    print(f"在册初筛 {len(units)} 条 {dict(screened)}，原文复核队列 {len(queue)} 条 {dict(queued)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=DB)
    parser.add_argument("--scope", type=Path, default=QA / "口径外候选-2026-11-21.csv")
    parser.add_argument("--boundary", type=Path, default=QA / "type-boundary-audit.csv")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    run(args.db, args.scope, args.boundary, args.out)
