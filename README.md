# 癌症患者营养全周期管理图谱

从阅读导览进入政策、全周期照护路径、标志性案例或福建试点专题。出于演示和分享的需要，网页将交互、索引与底图打包到一个 HTML 文件中。外部政策原文与原始案例仍从各自来源打开。

## 修改与发布

| 文件 | 用途 |
| --- | --- |
| `src/guide.json` | 导览、标志性案例、福建优先措施、试点安排和指标 |
| `src/atlas-data.json` | 原版案例、政策、条款和地区坐标 |
| `src/extensions.json` | 国内外增补案例与地方政策 |
| `src/app.js`、`src/guide-view.js`、`src/style.css` | 页面交互、导览视图和样式 |
| `docs/index.html` | 生成的网页，可离线打开，也是 GitHub Pages 的发布入口 |
| `src/fujian-brief-{cancer,union,maternity}.json` | 福建三院独立案例、适用院区和人群、研究与服务的原始出处 |
| `src/fujian-brief-audio/` | 福建简报的逐页男声、讲稿与分步显示时间 |
| `docs/fujian-brief.html` | 福建三院独立播放文件，内嵌音轨和字体，第 8 页为三院对照，第 9 页为参照案例 |

修改后在项目目录执行 `python3 scripts/build.py`。构建会检查案例、政策、条款和导览之间的索引。浏览器打开 `docs/index.html` 核对改动。将源文件与生成的网页一起提交到 `main`，GitHub Pages 会从 `/docs` 更新同一网址。保留案例的原始来源、公开日期、适用范围和证据限制，编辑时在 `guide.json` 更新资料核验日期。

公开链接可直达首页导览（`#guide`）、福建专题（`#fujian`）与三院并排对照（`#benchmarks/all`）。福建专题中的试点时间表和指标为图谱作者建议。机构实践与政策现行范围请核对原文。

如有三院的新材料，更新对应医院的 JSON。影响投屏结论时，在 `scripts/build_fujian_brief.py` 更新该页图文，核对相应配音、显示顺序及来源。福建简报和全国简报都随图谱构建，可从图谱首页分别播放。

中国底图为保留审图号的标准地图，案例标记由网页另行叠加。国际所用底图为 Natural Earth 的世界陆地轮廓。
