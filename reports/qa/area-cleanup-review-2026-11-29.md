# 存量片区清洗与补采对账

基线为上游 `main@7b7177663736f69fc78528336039e5cd81a60223`，建库和导出快照日为 2026-11-29。

## 初筛与原文复核

初筛覆盖全部 1,612 条在册记录，其中 `area` 1,382 条、`belt` 230 条。按历史口径及类型边界、来源和主依据、名称及近名、区划映射等线索筛出 1,087 条队列记录，其中 `area` 990 条、`belt` 97 条。队列记录的是基线风险信号。同县近名采用去通用后缀后至少四字、相似度不低于 0.85 的规则，规范名称相同也列作线索。[初筛队列](area-cleanup-queue-2026-11-29.csv) · [初筛脚本](../../scripts/screen_area_cleanup.py)

逐条复核在册记录 18 条，包括首批 8 条、天津同批扩核 7 条及 `belt` 类型边界 3 条。裁定为保留 3 条、改名 9 条、下架 1 条、待核 5 条。另复查了 1 条历史下架记录 `A120004`。本批新增片区 0 条、转表 0 条、合并 0 条、新存档政策 1 份。[逐条裁定与证据](area-cleanup-decisions-2026-11-29.csv)

- 北京 `A110004` 的名称沿用，核准意见以 `P110011` 存档为 `support`，并依据官方建设材料更新状态和已知范围。发文日期属于配套工程，片区设立日待补。`A110011` 采用正式公示里的全称，沿用原政策关系。[北京市农业农村局](https://www.beijing.gov.cn/ywdt/gzdt/202407/t20240712_3744798.html) · [北京市发展和改革委员会](https://fgw.beijing.gov.cn/fzggzl/yfxz/xzxk_sgs/202505/t20250521_4094473.htm) · [延庆分局公示](https://ghzrzyw.beijing.gov.cn/zhengwuxinxi/tzgg/yq/202506/t20250617_4115015.html)
- 天津 `A120002`、`A120006`–`A120012` 采用正式实施方案中的片区名称，旧推介名留在裁定表。八条按列明的范围补证并转为运行中，`P120001` 关联统一为 `primary`，其中 `A120006` 原来缺这条关联。设立年沿用库内 `2024/year`。方案印发日为 2024-03-18，个别片区的挂牌日期待补。[正式通知及附件入口](https://nync.tj.gov.cn/ZWGK0/TZGG152022/202403/t20240329_6585877.html) · [方案存档](../../data/raw/TJ/20240318-tj-shi-xcly-shifanpianqu-tisheng-fangan/原文.md)
- 广东 `A440173` 记作 `withdrawn`。镇政府材料把同名对象定位为高桥社区和黄溪村合作的水稻种植示范田，另有不同范围的源潭乡村振兴示范带及省级片区组团。保留编号、区划引用及原档。[源潭镇原文](https://www.qingcheng.gov.cn/xxgk/wmbs/jzdz/content/post_1838638.html) · [省农业农村厅转载](https://dara.gd.gov.cn/ywdt/mtgz/content/post_4917476.html)
- 陕西 `A610014`–`A610016` 转待核并保留编号。罗店核实了四村范围，吴庄和花果可定位到报道所称范围，三条仍需实体点名设立依据。西安 `A610027` 的“锺”与逗号均核对原文，市县归属沿用基线。[汉台区政府工作报告](https://www.htq.gov.cn/hzshtqzf/zwgk/ghjh/zfgzbg/202404/26354c6bc4f344ffa10db5943832c5f4.shtml) · [西安建成名单](https://www.shaanxi.gov.cn/xw/ldx/ds/202507/t20250725_3547035.html)

## 补采对账

上游 PR #1 的分支头 `2cd327b2738ccf2857fcb8fd1943b80fef330d8c` 已合入上述基线。核对了湘潭 `A430047`–`A430051` 对应 `P430034` 的五个实体，以及徐州 `A320021`、`A320070`、`A320071` 与 `P320123`–`P320125` 的支持关系。逐项匹配了现有编号、候选、关联和归档哈希。徐州各公告里的建设范围沿用原批记录。本轮上游 PR 列表无另行提交的黎补采批次。[上游 PR #1](https://github.com/hengdaoye50/rural-development/pull/1) · [原批复核](../pilot/backfill-report-xiangtan-xuzhou.md)

## 统计对账

| 指标 | 基线 | 本批 | 差值 |
| --- | ---: | ---: | ---: |
| M 层命名单元 | 1,612 | 1,611 | −1 |
| 在册 `area` | 1,382 | 1,381 | −1 |
| 在册 `belt` | 230 | 230 | 0 |
| 主统计 A+B | 555 | 563 | +8 |
| 宽统计 A+B+C | 780 | 789 | +9 |
| 待核 `area` | 432 | 426 | −6 |
| 在册覆盖县级单位 | 614 | 614 | 0 |
| 证据欠账 | 657 | 647 | −10 |

M 层减少来自 `A440173` 下架。天津八条进入主统计，`A110004` 设立时间仍未知，计入宽统计。县级覆盖按 `region.level='county'` 计算，覆盖 614／2,856 个县级单位。[项目健康度](health-latest.md)

## 复现与校验

在本 PR 检出后，从分省 CSV 重建并校验。地图边界使用仓库缓存，站点构建使用 Node.js 22。下载文件与首页数据取自同次重建。

Python 3.12.14 的结构校验为 `issues=0`。质量审计为 `ERROR 0 / WARN 41 / INFO 13`，与基线逐条一致。41 条历史警告涉及 29 条无法在快照定位的摘录和 12 条缺少快照的来源。文档口径检查通过。Node.js 22.23.5 构建通过，省、市 GeoJSON 与各自汇总 CSV 对账，首页总量与数据库一致，5 份下载文件与导出文件逐字节一致。

```bash
python scripts/merge_by_province.py
python scripts/build_db.py
python scripts/validate_db.py
python scripts/audit_data_quality.py
python scripts/health_report.py
python scripts/check_doc_caliber.py
python scripts/export_map_data.py
python scripts/export_web_assets.py
node scripts/build-site.mjs
```

如需从基线重跑清洗，使用本 PR 中的脚本版本。把 `POL-wu-bj-20261129-policy.jsonl` 复制到 `data/stage/batches/`，先通过 `ingest_policy.py` 存档并编号北京单条政策。按裁定表用 `rename_area.py --id <编号> --name <新名>` 改名，用 `adjudicate_pending_areas.py --csv <状态与关联裁定>` 更正状态、覆盖与政策关联，用 `withdraw_by_decision.py --file <下架执行表> --actions 下架` 处理下架。各项均先执行 `--dry-run`。分省表合并重建后，通过 `classify_setup_kind.py --id <编号>` 重新派生设立方式，对 `A110004`、`A110011` 和天津八条重复传 `--id`。之后刷新 `build_evidence_debt.py`、合并并完成上述重建。[政策 JSONL](POL-wu-bj-20261129-policy.jsonl) · [状态与关联裁定](../../data/stage/candidates/pending-decisions-wu-2026-11-29.csv) · [下架执行表](area-cleanup-withdrawals-2026-11-29.csv)

复现初筛队列时，先在基线检出中运行 `build_db.py`。从本 PR 检出运行 `screen_area_cleanup.py --db <基线库> --out <输出CSV>`，脚本默认读取仓库保留的两份历史清单。

## 提交终审的事项

- `A120004` 的正式方案逐村部署三个村的建设任务。请复核历史下架依据并裁定是否恢复。
- `B330001` 有省级认定，涉及已建档县级片区的部分范围。`B420003` 已见黄陂区部门明确建设范围。两条需进一步核对独立实体、区划映射和历史关联，再决定跨表迁移。`B130001` 是市域示范带，藁城区执行单元 `A130005` 已单独入库。
- `A610014`–`A610016` 待补各自的点名设立资料。`A110004` 记录中另有历史乡镇映射使用了市级代码，留待核对乡镇映射。`A120009` 的历史事件 `E120007` 仍保留原登记的主题表述，`A120002` 的 `E120013` 涉及同镇的另一类项目，均已在裁定表中注明。[逐条裁定与证据](area-cleanup-decisions-2026-11-29.csv)
