# 全国乡村片区化数据库

统计中国大陆 31 个省级单位**县/区以下**设立「片区」推进乡村振兴的实践，建成可核验、可查询、可重建的结构化数据库。

**在线站点**：<https://ruraldevelopment.jinhuazhang.top>（GitHub Actions → Cloudflare Pages 自动部署，站点源码在 `web/`，构建脚本 `scripts/build-site.mjs`）

一句话说清它现在是什么：**一个以浙苏鲁为重心的抽样库，政策全文层已经很厚，片区实体层还远未铺满。**

新成员和 Codex 可直接查看[协作说明](#九协作说明)。

---

## 一、现在有多少数据

| 层 | 表 | 量 | 说明 |
|---|---|---|---|
| 片区实体 | `area` | 1491 行 | active 1382（含待核 432）／superseded 12／withdrawn 97 |
| 象征单元 | `belt` | 230 行 | 示范带／圈／廊等未实体化命名单元，单列不与片区合并计数 |
| 政策 | `policy` | **1747 份** | 原文存档，A 级 520 份；全文约 **1049.5 万汉字** |
| 挂接 | `area_policy_map` | 2001 条 | 片区 ↔ 政策多对多 |
| 名单台账 | `province_roster` / `city_roster` | 31 省 / 40 市 | 省级、市级名单状态与官方数 vs 库内数 |
| 事件 | `event` | 731 条 | 设立／挂牌／批复／更名等生命周期节点 |
| 来源 | `source` | 536 条 | 片区层来源，524 条有本地快照 |
| 区划 | `region` | 3229 行 | 34 省 / 339 市 / 2856 县级单位 |

> 本表数字随快照变动，权威来源是 `scripts/health_report.py` 生成的
> [`reports/qa/health-latest.md`](reports/qa/health-latest.md)（含建库时间）。上面是 **2026-11-29** 快照。

证据链状况：1747 份政策全文全部本地存档，`sha256(file) == hash_sha256` 逐条可验；断链 0。

---

## 二、报数字之前必须选口径

这个库有**三个不同的「片区数」**，用途完全不同。说「有多少个片区」而不指明口径，等于没说。

| 口径 | 数量 | 含义 | 能回答什么 |
|---|---|---|---|
| **主统计**（A+B） | **555** | 成立时间在 2022–2066 窗内或判为延续至今，且有 `primary`/`support` 政策依据 | 政策分析、年份序列、跨省比较只能用这个 |
| 宽统计（A+B+C） | **780** | 同上但含时间不详 | 不得进年份分布 |
| 全量库（在册非待核） | **950** | 所有在册片区 | 只用于说明采集规模，**不得当结论基数** |
| **宏观层 M** | **1612** | 命名单元 = `area` + `belt` 去跨表重名 | 只看各省量级与分布，**不得当政策依据数** |

口径定义在 [`docs/01-概念界定.md`](docs/01-概念界定.md) §10–§11，落地为视图 `area_caliber` / `macro_unit`，
`scripts/health_report.py` 每次重算。

**跨层相减没有意义**：M 减主统计的差额不是「质量差的片区」，而是「证据强度不足但确实被这样称呼的单元」。

---

## 三、地域分布很不均衡（用之前必须知道）

宏观层命名单元较多的省份有浙江 428、山东 350、广东 176、江苏 107、湖南 51。

这不是发展水平差异，是**采集覆盖差异**：有公开省级名单的省采得深，没有的省采得浅。
青海 3 个不代表青海只有 3 个，只代表我们只采到 3 个。

县级覆盖：2856 个县级单位里有 **620 个**有片区建档（21.7%）。分省建档率从浙江 92%、山东 67%
一路降到四川 6%、新疆 1%。

> 620 为建档片区记录的区划代码数，含 6 个以市码代记的单元，按县级区划代码严格计为 614。
> 只算可信记录是 **498**（17.4%）。

政策层反而覆盖 31 省全覆盖——**证据侧厚、实体侧薄**，是这个库当前最基本的不平衡。

---

## 四、目录结构

```
├── CLAUDE.md              # 项目约束与约定（唯一权威，改规则先看这里）
├── README.md              # 本文件
├── docs/                  # 概念界定、数据字典、采集规范、政策层、并行编排
├── data/
│   ├── raw/{ABBR}/        # 原始证据，按省两字母码分目录，只追加不覆盖
│   ├── stage/             # 采集中间产物（batches / shards / candidates）
│   ├── clean/             # 主数据 CSV（禁止手改，一切修改走脚本）
│   │   └── by_province/   # 分省分片，多人/多 agent 并行时写这里再合并
│   └── db/片区库.sqlite3  # SQLite 主库，由 build_db.py 从 clean 重建
├── scripts/               # 管线脚本（采集入库、校验、统计报告、清洗）
├── reports/               # 统计报告、QA 报告、缺口清单、试点小结
└── archive/               # 废弃版本与剔除记录，按年月归档，不删
```

数据流：`raw 证据 → stage 批次 JSONL → clean CSV → SQLite`。每一层可由上一层重建。

---

## 五、跑起来

依赖 Python 3.11+。所有命令在项目根目录执行。

```powershell
# 从 clean CSV 重建库（幂等）
python scripts/build_db.py

# 结构与字段校验（issues 应为 0）
python scripts/validate_db.py

# 分省分片合并进主 CSV（多人并行采集后跑）
python scripts/merge_by_province.py

# 统计报告
python scripts/health_report.py             # -> reports/qa/health-latest.md
python scripts/report_macro_layer.py        # -> reports/宏观层-分省数量.md
python scripts/report_corpus_overview.py    # -> reports/采集成果总览.md
```

政策批次入库：`python scripts/ingest_policy.py data/stage/batches/POL-{省码}{序号}-policy.jsonl`

完整命令与约定见 [`CLAUDE.md`](CLAUDE.md)。

---

## 六、当前进度与已知局限

**里程碑**：M0 规范、M1 试点已完成；M2 类型学仍 v0.1 未升版；M3 分批铺开名义完成但地域失衡；
M4 全覆盖未达成（青海零计入片区）；M5 统计报告、M6 地图未开始。

**四个已知局限**（用数据前请先读）：

1. **这不是全国普查，是抽样库。** 完整度由采集覆盖决定，不由现实决定。任何全国性结论都必须先声明重心在浙苏鲁。
2. **`area` 与 `belt` 的分界仍在逐条裁定中。** 现行判据是「有无官方设立动作」，且设立动作分
   名单型（`roster`）与部署型（`deployment`）两种——主统计 555 内为 145 / 264。
   两类数字在裁定完成前不得相加当总量。
3. **351 条待核不计入统计。** 其中 172 条唯一来源是媒体稿，其余卡在名称/规模/实体认定
   （判词见 `reports/qa/接手审校-2026-11-18.md`）。另有 170 个片区完全没有
   `primary`/`support` 依据（正文只提地名，仅够 `mention`）。
4. **「片区」一词在基层大量用于城市控规分区、产业园区、流域治理分区。** 这些都按
   [`docs/01`](docs/01-概念界定.md) §3 排除，不做名称匹配式收录。

**查无 ≠ 不存在**：搜不到时记为缺口清单，不改写成否定结论。缺采县清单见
`reports/gaps/coverage-gaps.md`（2026-11-18 重算：2317 个零单元县里，114 个手里已有证据文件）。

---

## 七、文档索引

| 想看 | 去哪 |
|---|---|
| 项目约束、目录约定、决策日志 | [`CLAUDE.md`](CLAUDE.md) |
| **论文可引用的数据声明（来源/范围/边界/分析层次）** | [`docs/09-研究数据与边界声明.md`](docs/09-研究数据与边界声明.md) |
| 整体规划、里程碑、统计口径 | [`docs/00-整体规划.md`](docs/00-整体规划.md) |
| 什么算「片区」、纳入与排除、口径卡 | [`docs/01-概念界定.md`](docs/01-概念界定.md) |
| 字段定义与取值 | [`docs/02-数据字典.md`](docs/02-数据字典.md) |
| 采集规范与质检 | [`docs/03-采集规范.md`](docs/03-采集规范.md) |
| 政策层的准入与工具编码 | [`docs/07-政策层.md`](docs/07-政策层.md) |
| 最新健康度 | [`reports/qa/health-latest.md`](reports/qa/health-latest.md) |
| 分省数量表 | [`reports/宏观层-分省数量.md`](reports/宏观层-分省数量.md) |
| 采集成果总览 | [`reports/采集成果总览.md`](reports/采集成果总览.md) |
| 数据清洗记录 | [`reports/qa/data-cleaning-2026-11.md`](reports/qa/data-cleaning-2026-11.md) |

---

## 八、设计原则

1. **证据制准入**：无来源不入库；有线索但不达标 → `status=待核`，保留不删
2. **口径与数据分离**：库里可以放宽（有线索即留档），统计必须收紧（可比才算数）。
   口径变更只改视图与文档，不回溯改数据
3. **分层可重建**：`raw / stage / clean / db` 四层，每层可由上一层重建
4. **只摘不写**：摘要与覆盖描述一律取自原文逐字句，摘不到就留空——留空比编造一句强
5. **查无 ≠ 不存在**：用缺口清单代替否定结论

---

## 九、协作说明

数据清洗和补采分工见[三人协作计划](docs/14-优化路线与三人分工.md)。两位执行成员分别查看[吴的清洗任务书](docs/15-吴-存量片区清洗任务书.md)和[黎的补采任务书](docs/16-黎-缺口检索与补采任务书.md)。

当前优化目标、成员工作包与首轮验收见[数据库优化路线与三人分工](docs/14-优化路线与三人分工.md)。

前置数据工作从各自的任务书开工。 [存量片区清洗](docs/15-吴-存量片区清洗任务书.md) · [缺口检索与补采](docs/16-黎-缺口检索与补采任务书.md)

### 1. 新成员和 Codex 从这里开始

先读本页的目录结构，再读项目约定、片区纳入标准和数据字典。查看当前统计时，以所在分支的健康度报告为入口。 [项目约定](CLAUDE.md) · [概念与口径](docs/01-概念界定.md) · [数据字典](docs/02-数据字典.md) · [健康度报告](reports/qa/health-latest.md)

给 Codex 下达任务时，附上要处理的省份、分片、数据表或站点页面，以及预期交付物。让它先检查 `git status`，确认改动应落在哪一层、需要什么证据、如何复跑验证。采集任务还要核对政策来源门槛和分片交接约定。 [政策层规范](docs/07-政策层.md) · [并行采集编排](docs/08-并行采集编排.md)

### 2. 用独立分支工作

克隆时设置 `core.autocrlf=false`，保留原始证据文件的字节，使 SHA-256 校验可复现。已有仓库写权限的成员从 `origin/main` 创建分支。把示例 `codex/update-readme` 换成本次任务的分支名。

```powershell
git clone -c core.autocrlf=false https://github.com/hengdaoye50/rural-development.git
cd rural-development
git fetch origin
git switch -c codex/update-readme origin/main
```

通过 fork 协作时，用同样的配置克隆自己的 fork，进入目录后改用下列命令创建分支。首次添加原仓库为 `upstream`，以后每次从最新的 `upstream/main` 开分支。提交后仍推送到 `origin`。

```powershell
git remote add upstream https://github.com/hengdaoye50/rural-development.git
git fetch upstream
git switch -c codex/update-readme upstream/main
```

### 3. 采集、入库与验证

- **采集与证据**。按省或分片领取任务，使用对应的 `data/stage/shards/` 简报和县清单。新证据按省追加到 `data/raw/{ABBR}/`，保留来源 URL、原文摘录和抓取日期。来源不足时保留为待核线索，未知字段按数据字典处理。
- **仅交付采集成果**。政策批次放在本地 `data/stage/batches/`，该目录由 Git 忽略。PR 可提交仓库已跟踪的候选或裁定台账，也可在 `reports/pilot/` 提交分片小结。在 PR 中附批次的 ZIP 或审阅者可访问的链接。GitHub 仓库和 PR 附件均公开，仅上传适合公开的材料。 [GitHub 附件说明](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)
- **正式入库与修订**。由负责入库的成员使用 `scripts/` 中的脚本，在最新 `main` 基础上逐批分配 ID 和合并。分省改动走 `data/clean/by_province/` → 主 CSV → SQLite。并行 PR 涉及同一分片或共用汇总时，合并前基于最新上游重跑管线，核对 ID 和关联关系。

数据改动在仓库根目录用 Python 3.11+ 验证。分省 CSV 有变化时从第一条开始，其他数据改动从重建开始。

```powershell
python scripts/merge_by_province.py
python scripts/build_db.py
python scripts/validate_db.py
python scripts/audit_data_quality.py
python scripts/health_report.py
python scripts/check_doc_caliber.py
```

结构校验应达到 `issues=0`。在 PR 里记录相对于基线新增或修复的审计项。发布数据有变动时，从同一个 SQLite 快照先后运行 `python scripts/export_map_data.py` 和 `python scripts/export_web_assets.py`，并提交更新后的 `data/export/map/` 下载文件和 `web/assets/data/` 数据。站点改动在本地用 `npm run build` 验证，CI 使用 Node.js 22。SQLite 和 `dist/` 由脚本重建。

### 4. 通过 Pull Request 交付

下面以 README 改动为例。暂存时选择本次任务涉及的文件，并查看暂存区的差异。

```powershell
git diff --check
git add -- README.md
git diff --cached --check
git diff --cached
git commit -m "docs: update README"
git push -u origin codex/update-readme
```

在 GitHub 发起 PR，目标选 `hengdaoye50/rural-development` 的 `main`，来源选刚推送的工作分支。PR 正文写明任务范围、主要改动、验证命令和结果。数据任务附来源 URL、证据路径或采集批次，涉及报数时说明统计口径、数据快照日和数字变化。审阅期间把修改推到同一个分支，PR 会自动更新。由维护者审阅并合并，合并到 `main` 会触发 GitHub Actions 部署生产站点。 [创建 Pull Request](https://docs.github.com/en/pull-requests/how-tos/create-pull-requests/creating-a-pull-request) · [部署工作流](.github/workflows/deploy.yml)
