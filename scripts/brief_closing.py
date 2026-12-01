"""The two concluding spreads in the national briefing."""
from brief_reading import reference


def policy_spread(beat):
    years = ''.join(
        f'<span><button type="button" data-cmd="sources" data-source-id="quality-target-{year}" '
        f'aria-label="定位 {year} 年住院营养评估质控目标">{year}</button></span>'
        for year in range(2022, 2027)
    )
    return (
        '<div class="policy-spread">'
        '<div class="policy-thesis"><span class="closing-kicker">政策总体解读</span>'
        '<p>营养管理<br>贯穿诊疗</p></div>'
        '<ol class="policy-reading-line">'
        f'<li{beat(1)}><div class="policy-word"><small>癌症防治行动</small><h3>把营养支持纳入诊疗</h3></div>'
        + reference('national-cancer-plan', '看第十四项') + '</li>'
        f'<li{beat(2)}><div class="policy-word"><small>住院患者质控</small><h3>连续 5 年关注营养评估率</h3>'
        f'<div class="quality-years" aria-label="2022 年至 2026 年的五份国家质控目标">{years}</div></div>'
        + reference('quality-series', '查五年目标') + '</li>'
        f'<li{beat(3)}><div class="policy-word"><small>长期营养管理</small><h3>医院、社区与家庭接续</h3></div>'
        + reference('clinical-nutrition-2024', '看医联体条款') + '</li>'
        '</ol></div>'
    )


def outlook_spread(beat):
    return (
        '<div class="outlook-spread">'
        f'<section class="outlook-record"><span class="closing-kicker">全国项目记录<span{beat(1)}> · 截至 2024 年 7 月</span></span>'
        '<h3>规范化肿瘤营养<br>示范病房</h3>'
        f'<div class="outlook-figures"{beat(1)}><div class="outlook-totals">'
        '<p><b>379</b><small>个示范病房</small></p><p><b>29</b><small>个省级地区</small></p></div>'
        + reference('ward-program', '查看项目来源与统计口径') + '</div></section>'
        '<section class="outlook-future" aria-label="我的展望">'
        f'<h3 class="outlook-label"{beat(2)}>我的展望</h3>'
        f'<div class="outlook-question"{beat(3)}><small>院内</small><h3>让示范病房的做法<br>成为更多科室的日常</h3>'
        + reference('hubei-practice', '2026 年湖北省肿瘤医院 · 多学科诊疗') + '</div>'
        f'<div class="outlook-question"{beat(4)}><small>院外</small><h3>让随访发现的异常<br>回到医生手中</h3>'
        + reference('zj-lanxi-hch', '兰溪市人民医院 · 社区交接') + '</div>'
        '</section></div>'
    )


def policy_evidence(policies, link):
    annual_targets = (
        (2022, 9, 'https://www.nhc.gov.cn/cms-search/downFiles/6d5bcd1ce2004ced9ca9b2be29e40e6a.pdf'),
        (2023, 14, 'https://www.nhc.gov.cn/yzygj/c100068/202302/5d9f7e4ef1d8472fa9ac6d19140dfb83/files/1733999837319_35389.pdf'),
        (2024, 9, 'https://www.nhc.gov.cn/yzygj/c100068/202402/0359e2adda284e69b676e94c24426b0d/files/1733999813310_73423.pdf'),
        (2025, 11, 'https://www.nhc.gov.cn/wjw/c100378/202503/62073c6fc3064f7f9d971f0b1b9c7dd5/files/1743410147158_61714.pdf'),
        (2026, 9, policies['quality-2026']['url']),
    )
    year_links = '　'.join(
        f'<span class="annual-ref" data-record-id="quality-target-{year}">'
        + link(f'{url}#page={page}', f'{year} 年 · 第 {page} 页') + '</span>'
        for year, page, url in annual_targets
    )
    food_guidance = 'https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/tssps/art/2026/art_81290de7385d4573939b6790103a5fb1.html'

    reading_body = (
        '<h3>纳入诊疗</h3><p>癌症专项行动把营养支持列为规范化诊疗的一项任务，与康复指导、疼痛管理等并列。</p>'
        + reference('national-cancer-plan', '查看癌症防治行动第十四项')
        + '<h3>评估可追踪</h3><p>2022—2026 年，临床营养专业连续五年将提高住院患者营养评估率列为年度改进目标。'
          '2026 年要求医院定期分析评估数据、反馈问题，并推动评估报告进入病历。</p>'
        + f'<p>{year_links}</p>'
        + '<h3>院外接续</h3><p>《国民营养计划》提出，癌症等营养相关慢性病的长期管理要衔接医院、社区和家庭。'
          '2024 年通知要求各地将临床营养纳入医联体建设，提高下级医院的接续治疗能力。</p>'
        + reference('national-nutrition-plan', '查看国民营养计划“临床营养行动”')
        + reference('clinical-nutrition-2024', '查看医联体接续条款')
        + '<div class="reading-index"><details><summary><b>院内使用特医食品时</b></summary>'
          '<p>2026 年两部门指导意见适用于医疗机构内特医食品的遴选、销售和使用。'
          '第六、七项要求专业人员优先提出膳食指导，按指征建议使用特医食品，住院期间的使用情况应记入病历。</p>'
        + link(food_guidance, '查看指导意见第三部分')
        + '</details></div>'
    )
    extra_source_records = (
        '<article class="source-record" data-record-id="quality-series">'
        '<small>国家卫生健康委办公厅 · 2022—2026 年</small>'
        '<h3>五年临床营养专业质控目标</h3>'
        '<p>各年度《各专业质控工作改进目标》的临床营养专业条目均关注住院患者营养评估率。'
        '适用对象包括各病种的住院患者，医院以本机构数据监测改进。</p>'
        f'<p>{year_links}</p></article>'
    )
    return reading_body, extra_source_records


def outlook_evidence(link):
    reading = (
        '<p class="reading-lead">一些医院已经能把病房里的营养计划带到家。要判断这种服务能否推广，'
        '可以沿一位患者的病程，核对下面三次交接。</p>'
        '<h3>已经做到哪一步</h3>'
        '<p>截至 2024 年 7 月，学会发起的规范化肿瘤营养示范病房项目覆盖 29 个省级地区，'
        '共有 379 个病房。2026 年，湖北省肿瘤医院报告营养科已常态参与全院多学科诊疗。'
        '前一项描述项目分布，后一项展示一家医院如何把营养工作带到多个科室。</p>'
        + reference('ward-program', '查示范病房项目口径')
        + reference('hubei-practice', '查湖北省肿瘤医院实践')
        + '<h3>下一步可以沿病程核验什么</h3>'
        '<dl class="reading-defs"><dt>入院后谁接手</dt>'
        '<dd>在不同病区抽查筛出风险的患者，核对是否有评估报告、负责人和完成时间。</dd>'
        '<dt>治疗中谁复评</dt><dd>在手术或放化疗前后，核对病区记录的复评节点，以及风险变化后医生如何调整方案。</dd>'
        '<dt>回家后谁反馈</dt><dd>用同一份出院名单核对接收团队、约定的首次随访和实际日期。'
        '再抽查患者报告的进食困难等异常，是否传回医护团队并留下处理记录。</dd></dl>'
        + reference('sichuan-remote-monitor', '看四川的日志回阅')
        + reference('zj-lanxi-hch', '看兰溪的社区交接')
        + '<h3>为什么要让患者说一遍计划</h3>'
        '<p>一项多中心问卷中，35.12% 的受访恶性肿瘤患者知晓膳食指导标准，'
        '受访临床医师中为 78.15%。可以在首次随访时请患者复述自己的计划，再问执行中遇到了什么困难。</p>'
        + reference('diet-awareness', '看多中心问卷的样本与口径')
    )
    records = (
        '<article class="source-record" data-record-id="ward-program">'
        '<small>项目发起人采访 · 健康时报 · 2024-07-23</small><h3>规范化肿瘤营养示范病房的项目规模</h3>'
        '<p>截至 2024 年 7 月，项目有 379 个示范病房，覆盖 29 个省级地区。采访指出，当时病房主要设在大型三甲医院。</p>'
        '<p>统计单位是这一项目的病房。估算全国医院的全周期服务覆盖率，另需统一医院分母，并核实各院的院内与院外服务。</p>'
        '<p>' + link('https://paper.people.com.cn/jksb/html/2024-07/23/content_26071491.htm', '阅读项目发起人采访')
        + '</p></article>'
        '<article class="source-record" data-record-id="hubei-practice">'
        '<small>医院工作介绍 · 湖北省肿瘤医院 · 2026-05-08</small><h3>营养科常态参与全院多学科诊疗</h3>'
        '<p>医院介绍，营养科与中西医结合科联合开设体重管理门诊，并对口帮扶省内基层医院建设临床营养科。</p>'
        '<p>院方报告本院住院患者营养风险筛查率达 99%。出院首访和异常反馈的完成比例仍需另行核验。</p>'
        '<p>' + link('https://www.hbch.com.cn/index.php/archive/2-41-8986.html', '查看医院公开材料')
        + '</p></article>'
        '<article class="source-record" data-record-id="diet-awareness">'
        '<small>多中心问卷调查 · 肿瘤代谢与营养电子杂志 · 2025 年第 5 期</small><h3>患者和医师对恶性肿瘤膳食指导标准的知晓情况</h3>'
        '<p>2023 年 4 月至 2024 年 5 月，504 名恶性肿瘤患者、238 名临床医师参加调查。'
        '患者对该标准的知晓率为 35.12%，医师为 78.15%。两个比例分别以各自的受访人群为分母。</p>'
        '<p>调查测量的是对特定标准的知晓情况。患者能否按自己的膳食计划执行，需通过随访单独了解。</p>'
        '<p>' + link('https://www.ejmnc.com/CN/abstract/abstract1311.shtml', '查看原始研究与调查方法')
        + '</p></article>'
    )
    return reading, records
