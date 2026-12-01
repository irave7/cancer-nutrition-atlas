"""Build the national executive briefing as one offline HTML file."""
from argparse import ArgumentParser
from base64 import b64encode
from html import escape
import json
from pathlib import Path
from brief_closing import outlook_evidence, outlook_spread, policy_evidence, policy_spread
from brief_reading import reading_views

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'src'
ZHEJIANG = 'zhejiang-quality'
HUNAN = 'hunan-radiotherapy'
SICHUAN = 'sichuan-remote-monitor'
BEIJING = 'bj-shijitan-h2h'
LANXI = 'zj-lanxi-hch'
SCREEN = 'clinical-department-2022'
QUALITY = 'quality-2026'
CANCER = 'national-cancer-plan'
NUTRITION = 'national-nutrition-plan'
NETWORK = 'clinical-nutrition-2024'

CASE_META = {
    ZHEJIANG: ('邵逸夫医院', '筛查与评估质控', '2024 年肿瘤患者数据', 3),
    HUNAN: ('湖南省肿瘤医院', '每周复筛与交班', '放疗示范病房', 4),
    SICHUAN: ('四川省肿瘤医院', '居家日志与远程指导', '营养专业工作室', 5),
    BEIJING: ('北京世纪坛医院', '术后每周视频随访', '老年胃肠肿瘤术后研究', 6),
    LANXI: ('兰溪市人民医院', '营养处方交给社区', '县域医共体研究', 7),
}

# Phrase onsets in the recorded chapters. Index 0 is the opening frame.
REVEAL_CUES = {
    'overview': (0, 6.48, 8.58, 10.96),
    'gallery': (0, 3.48, 6.22, 9.98, 11.64, 13.48),
    'screening': (0, 1.68, 6.62, 8.42, 12.50),
    'therapy': (0, 4.84, 7.68, 9.02, 10.32, 11.98),
    'home': (0, 2.62, 5.34, 9.24, 12.54),
    'followup': (0, 2.20, 7.04, 8.30, 12.64, 14.44),
    'handoff': (0, 2.68, 5.94, 8.58, 10.06, 12.88),
    'clinical-map': (0, 1.20, 3.74, 6.48, 9.40, 12.52, 16.10),
    'home-map': (0, 4.66, 7.68, 11.68, 15.96),
    'recap': (0, 1.18, 5.14, 7.22, 9.60, 12.16, 13.86, 17.20),
    'policy-synthesis': (0, 4.67, 8.22, 13.83),
    'national-outlook': (0, 2.02, 10.17, 13.06, 17.27),
}


def beat(step, before=None):
    """Emit the first frame at build time so delayed material never flashes."""
    state = 'shown' if step == 0 else 'pending'
    end = '' if before is None else f' data-build-before="{before}"'
    inert = '' if step == 0 else ' inert'
    return f' data-build="{step}" data-build-state="{state}"{end}{inert}'


def records(file):
    items = json.loads((SRC / file).read_text(encoding='utf-8'))
    indexed = {item['id']: item for item in items}
    if len(indexed) != len(items):
        raise ValueError(f'Duplicate identifiers in {file}')
    return indexed


def link(url, text):
    if not url.startswith('https://'):
        raise ValueError(f'Invalid source URL: {url}')
    return f'<a href="{escape(url, quote=True)}" target="_blank" rel="noopener noreferrer">{escape(text)}</a>'


def source_records(policies, cases, policy_ids, case_ids, note, opinion=False, extra_records=''):
    title = '我的商业判断与验证条件' if opinion else '本页材料范围'
    parts = [f'<section class="source-record interpretation"><h3>{title}</h3><p>{escape(note)}</p></section>']
    if not opinion and case_ids:
        parts.append('<p class="source-illustration-note">案例数据与流程来自下列公开材料，播放控件图标取自 '
                     + link('https://lucide.dev/', 'Lucide 图标库') + '。</p>')
    parts.append(extra_records)
    for key in policy_ids:
        item = policies[key]
        doc_type = item.get('kind', '')
        registry = '　' + link(item['registryUrl'], '查询标准状态') if 'registryUrl' in item else ''
        parts.append(
            f'<article class="source-record" data-record-id="{key}"><small>{escape(item["issuer"])} · {escape(item["date"])} {escape(doc_type)}</small>'
            f'<h3>{escape(item["title"])}</h3><p>{escape(item["locator"])}</p><p>{escape(item["statement"])}</p>'
            f'<small>{escape(item["scope"])}</small><p>{link(item["url"], "打开标准全文" if doc_type else "打开政策全文")}　'
            f'{link(item.get("anchorUrl", item["url"]), "定位条款")}{registry}</p></article>'
        )
    for key in case_ids:
        item = cases[key]
        additional = ''.join('　' + link(ref['url'], ref['title']) for ref in item.get('supplementalSources', []))
        parts.append(
            f'<article class="source-record" data-record-id="{key}"><small>{escape(item["evidenceType"])} · {escape(item["date"])}</small>'
            f'<h3>{escape(item["name"])}</h3><p>{escape(item["summary"])}</p><p>{escape(item["boundary"])}</p>'
            f'<p>{link(item["url"], item["sourceTitle"])}{additional}</p></article>'
        )
    return '<template class="sources">' + ''.join(parts) + '</template>'


def publisher(policies, key):
    doc = policies[key]
    return (
        f'<button type="button" class="publisher" data-cmd="sources" data-source-id="{key}" '
        f'aria-label="查看{escape(doc["issuer"])}发布的{escape(doc["title"])}">{escape(doc["issuer"])}</button>'
    )


def overview_case(key, value, label, step):
    name, _, scope, target = CASE_META[key]
    return (f'<div class="overview-case"{beat(step)}><button type="button" class="case-jump" data-slide="{target}" '
            f'aria-label="查看{name}的{label}"><h3>{name}</h3><span class="overview-figure">{value}</span>'
            f'<span class="overview-measure">{label}</span><small class="case-caption">{scope}</small></button></div>')


def hospital_matrix(cases):
    columns = ['住院时', '治疗中', '出院后']
    selected = [
        (ZHEJIANG, 0, '追踪评估率', f'{cases[ZHEJIANG]["metrics"][1]["end"]:g}%', '风险患者进一步评估率'),
        (HUNAN, 1, '每周复筛交班', '周一 → 周二', '复筛后护理交班'),
        (SICHUAN, 2, '跟进居家日志', '营养百家', '患者提交日志的平台'),
        (BEIJING, 2, '每周视频回访', '76 人', '术后研究干预组'),
        (LANXI, 2, '社区接收处方', '16 家', '参与的社区卫生服务机构'),
    ]
    filters = [(-1, '全部'), *enumerate(columns)]
    header = ''.join(
        f'<button type="button" class="matrix-filter" data-stage-filter="{idx}" '
        f'aria-pressed="{str(idx == -1).lower()}" aria-controls="matrix-rows">'
        f'{phase}<small>{len(selected) if idx == -1 else sum(row[1] == idx for row in selected)} 家</small></button>'
        for idx, phase in filters)
    rows = []
    for step, (key, stage, label, evidence, definition) in enumerate(selected, 1):
        name, _, scope, target = CASE_META[key]
        cells = ''.join(
            (f'<span class="matrix-cell selected"><b>{label}</b><small>{phase}</small></span>'
             if i == stage else '<span class="matrix-cell" aria-hidden="true"></span>')
            for i, phase in enumerate(columns))
        rows.append(f'<button type="button" class="evidence-row"{beat(step)} data-stage="{stage}" data-slide="{target}" '
                    f'aria-label="查看{name}，{columns[stage]}的{label}">'
                    f'<span class="matrix-name"><b>{name}</b><small>{scope}</small></span>{cells}'
                    f'<span class="matrix-proof" id="proof-{key}"><strong>{evidence}</strong><small>{definition}</small></span></button>')
    return (f'<div class="evidence-matrix"><div class="matrix-opening"{beat(0, 1)}>'
            '<strong>5 <small>家医院</small></strong><i aria-hidden="true"></i>'
            '<strong>3 <small>个服务环节</small></strong></div>'
            f'<div class="matrix-head" role="group" aria-label="按代表做法的环节筛选"{beat(1)}>{header}</div>'
            '<div id="matrix-rows">' + ''.join(rows) + '</div></div>')


def policy_panel(policies, key, topic, goal, css='policy-panel'):
    return (f'<section class="{css}">{publisher(policies, key)}<h3>{escape(topic)}</h3>'
            f'<p class="policy-item">{escape(goal)}</p></section>')


def chart(metrics):
    groups = []
    for step, metric in enumerate(metrics, 3):
        rows = []
        for year, field in ((2021, 'start'), (2024, 'end')):
            value = metric[field]
            completed, population = metric[field + 'Count']
            if not 0 <= value <= 100 or not 0 <= completed <= population or population == 0:
                raise ValueError(f'Invalid {year} rate for {metric["label"]}')
            rows.append(
                f'<div class="rate-row" data-year="{year}"><time>{year}</time>'
                f'<div class="rate-track"><i style="--value:{value:g}%"></i></div><b>{value:g}%</b>'
                f'<small><span>完成</span> {completed:,} <span>/ 纳入</span> {population:,} 人</small></div>')
        gain = metric['end'] - metric['start']
        groups.append(f'<figure class="rate-group"{beat(step)}><figcaption>{escape(metric["label"])}'
                      f'<span class="rate-gain">{gain:+.2f} 个百分点</span></figcaption>'
                      + ''.join(rows) + '</figure>')
    controls = ''.join(f'<label><input type="radio" name="chart-period" value="{value}"'
                       + (' checked' if value == 'both' else '') + f'><span>{label}</span></label>'
                       for value, label in [('both', '两年对照'), ('2021', '2021'), ('2024', '2024')])
    return ('<div class="rate-chart"><fieldset class="year-picker"><legend>选择统计年度</legend>'
            + controls + '</fieldset>' + ''.join(groups) + '</div>')


SCENE_FOLDER = SRC / 'brief-scenes'


def scene_svg(name):
    artwork = (SCENE_FOLDER / f'{name}.svg').read_text(encoding='utf-8').strip()
    photo = (SCENE_FOLDER / f'{name}.webp').read_bytes()
    reference = f'asset:{name}.webp'
    if reference not in artwork or not photo.startswith(b'RIFF') or photo[8:12] != b'WEBP':
        raise ValueError(f'Invalid photographic scene: {name}')
    return artwork.replace(reference, 'data:image/webp;base64,' + b64encode(photo).decode('ascii'))


def case_preview(name, step):
    # Render the exact scene state the button opens. SVG image documents keep
    # clip-paths, masks and marks local to each policy thumbnail.
    css = (SCENE_FOLDER / f'{name}.css').read_text(encoding='utf-8')
    preview = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 275" class="slide is-current">'
               f'<style><![CDATA[svg{{font-family:"PingFang SC","Microsoft YaHei",sans-serif}}'
               f'{css} *{{animation:none!important;transition:none!important}}'
               f']]></style><g class="path-demo" data-current="{step}">{scene_svg(name)}</g></svg>')
    encoded = b64encode(preview.encode('utf-8')).decode('ascii')
    return f'<img class="bridge-case-preview" alt="" src="data:image/svg+xml;base64,{encoded}">'


def path_demo(name, scene, steps):
    chapter, first = {'home': ('home', 2), 'video': ('followup', 3), 'handoff': ('handoff', 1)}[scene]
    cues = REVEAL_CUES[chapter]
    if scene == 'home':
        opening = ('<span class="prelude-title">营养工作室</span><div class="prelude-flow">'
                   '<strong class="prelude-token">从病房开始</strong>'
                   f'<i class="prelude-link"{beat(1)}></i><strong class="prelude-token"{beat(1)}>筛查与评估</strong></div>')
    elif scene == 'video':
        opening = ('<span class="prelude-title">老年胃肠道肿瘤术后研究</span><div class="prelude-flow">'
                   f'<strong class="prelude-token"{beat(1)}>152 <small>人入组</small></strong>'
                   f'<i class="prelude-link"{beat(2)}></i><strong class="prelude-token"{beat(2)}>76 <small>人接受干预</small></strong></div>'
                   f'<div class="prelude-cohort" aria-hidden="true"{beat(1)}><i class="prelude-half"></i><i class="prelude-half"></i></div>')
    else:
        opening = ('<span class="prelude-title">浙江兰溪</span><div class="prelude-flow">'
                   '<strong class="prelude-token">县域医共体</strong></div>')
    buttons = []
    for i, (actor, action, detail) in enumerate(steps):
        step = first + i
        buttons.append(f'<button type="button" class="path-stop"{beat(step)} data-path-step="{i}" data-cue="{cues[step]}" '
                       f'aria-pressed="{str(i == 0).lower()}" aria-label="{actor}，{action}" '
                       f'data-detail="{escape(detail, quote=True)}"><small>{actor}</small><b>{action}</b></button>')
    return (f'<section class="path-demo" data-current="0" aria-label="{name}">'
            f'<div class="path-top"{beat(first)}><b>{name}</b><button type="button" data-path-play>演示流程</button></div>'
            f'<div class="story-prelude"{beat(0, first)}>{opening}</div>'
            f'<div class="material-scene story-art"{beat(first)} aria-hidden="true">{scene_svg(scene)}</div>'
            f'<div class="path-stops">{"".join(buttons)}</div>'
            f'<p class="path-detail" aria-live="off"{beat(first)}>{escape(steps[0][2])}</p></section>')


def case_heading(key, scope=None):
    name, _, default_scope, _ = CASE_META[key]
    scope = default_scope if scope is None else scope
    return f'<div class="practice-heading"><span class="region-label">{scope}</span><h3>{name}</h3></div>'


def pages(policies, cases, closing_records):
    data = []

    def add(kind, name, title, content, policy_ids, case_ids, note):
        sources = source_records(policies, cases, policy_ids, case_ids, note,
                                 opinion=kind == "recap", extra_records=closing_records.get(kind, ''))
        data.append((kind, name, title, content, sources))

    stages = [
        ('住院时', '筛查', '识别营养风险', SCREEN, 8),
        ('治疗中', '支持', '把营养支持纳入诊疗', CANCER, 8),
        ('出院后', '接续', '连接医院、社区和家庭', NUTRITION, 9),
    ]
    band = ''.join(
        f'<section class="overview-stage"{beat(step)}><span class="stage-time">{time}</span><h2>'
        f'<button type="button" class="open-stage" data-slide="{page}" data-bridge-entry="{doc}" '
        f'aria-label="查看{time}的政策与医院做法对照" title="查看政策与医院做法对照">{action}</button></h2>'
        f'<p class="stage-goal">{goal}</p>{publisher(policies, doc)}</section>'
        for step, (time, action, goal, doc, page) in enumerate(stages, 1)
    )
    risk_rate = cases[ZHEJIANG]['metrics'][1]['end']
    examples = (overview_case(ZHEJIANG, f'{risk_rate:g}<em>%</em>', '风险患者进一步评估率', 1) +
                overview_case(HUNAN, '周一 <em>→</em> 周二', '复筛后交班', 2) +
                overview_case(LANXI, '16 <em>家</em>', '社区机构参与营养管理', 3))
    overview = (f'<div class="reveal-opening" data-build-intro{beat(0, 1)}><span>住院</span><i aria-hidden="true"></i>'
                '<span>治疗</span><i aria-hidden="true"></i><span>居家</span></div>'
                f'<div class="overview-band" aria-label="政策方向与发文单位">{band}</div>'
                f'<div class="overview-cases" aria-label="医院实践">{examples}</div>')
    add('overview', '全周期总览', '癌症营养，从住院到居家', overview,
        list(policies), [ZHEJIANG,HUNAN,LANXI],
        '三项政策分别涉及住院筛查、治疗支持和长期营养管理。对应实践取自邵逸夫医院院级研究、湖南放疗示范病房研究、兰溪县域医共体研究。')

    gallery = hospital_matrix(cases)
    add('gallery', '五院实践', '五家医院，各选一项代表做法', gallery,
        [SCREEN,QUALITY,CANCER,NUTRITION,NETWORK], list(CASE_META),
        '图中标出本简报选取的代表做法。五项材料分别是质控研究、病房实践、院方服务介绍、单中心干预研究及县域医共体研究。各院开展的其他环节可查看原始材料。')

    screening_policy = (f'<section class="policy-panel">{publisher(policies, SCREEN)}'
                        f'<h3 class="screening-intro"{beat(0, 1)}>住院营养筛评规范</h3>'
                        f'<h3 class="screening-intro"{beat(1)}>入院 24 小时内首筛</h3>'
                        f'<p class="policy-item"{beat(4)}>筛出风险，及时申请评估。</p>'
                        f'<button type="button" class="policy-item policy-link"{beat(4)} data-cmd="sources" data-source-id="{QUALITY}">'
                        f'2026 年质控目标 · 提高住院患者营养评估率</button></section>')
    screening_case = (f'<section class="practice-panel rate-panel"{beat(2)}>{case_heading(ZHEJIANG, "2021 与 2024 年肿瘤患者数据")}'
                      f'{chart(cases[ZHEJIANG]["metrics"])}</section>')
    add('screening', '住院筛评', '筛出风险，谁得到进一步评估？',
        f'<div class="detail-layout">{screening_policy}{screening_case}</div>',
        [SCREEN,QUALITY],[ZHEJIANG],
        '图中人数为完成人数 / 适用人数。2021 年筛查 21,367/33,223，进一步评估 816/4,306。原文报告该项为 18.94%，按所列人数计算约为 18.95%，图中保留原文百分比。2024 年筛查 33,159/33,159，进一步评估 2,987/5,995。两项指标的分母分别为纳入统计的肿瘤患者和筛出营养风险者。入院 24 小时的时限来自国家规范。')

    care_policy = policy_panel(policies, CANCER, '规范诊疗包含营养支持', '癌症防治行动实施方案，第十四项')
    care_case = (
        f'<section class="practice-panel week-panel"{beat(1)}>{case_heading(HUNAN)}'
        f'<ol class="week-rail"><li{beat(2)}><button type="button" data-ward-step="0" data-cue="7.68" data-detail="周一复筛，结合人体成分测量和检验结果。"><time>每周一</time><b>复筛营养风险</b></button></li>'
        f'<li{beat(3)}><button type="button" data-ward-step="1" data-cue="9.02" data-detail="周二晨间，护理团队汇报复筛结果。"><time>每周二</time><b>护理交班汇报</b></button></li>'
        f'<li{beat(4)}><button type="button" data-ward-step="2" data-cue="11.98" data-detail="风险持续或改善不足，医生组织多学科查房并调整方案。"><span>风险持续时</span><b{beat(5)}>多学科查房</b></button></li></ol>'
        f'<p class="week-detail" aria-live="off"{beat(2)}>周一复筛，结合人体成分测量和检验结果。</p>'
        f'<div class="ward-stat"{beat(5)}><strong>100<em>%</em></strong>'
        '<div><b>营养评估率</b><small>该病房 NRS 2002 筛查 ≥3 分者</small></div></div></section>')
    add('therapy', '治疗中复评', '放疗期间，如何跟进营养变化？',
        f'<div class="detail-layout">{care_policy}{care_case}</div>',
        [CANCER],[HUNAN], '示范病房研究报告，NRS 2002 评分 ≥3 分者的 PG-SGA 营养评估率为 100%。病房周一复筛、周二护理交班，持续有风险或干预效果不佳时医生组织多学科查房。')

    home_policy = policy_panel(policies, NUTRITION, '推动癌症患者长期营养管理', '国民营养计划 · 医院、社区、家庭', css='policy-banner')
    diary = path_demo('一份居家日志怎样得到回应', 'home', [
        ('患者', '提交日志', '回家后，患者在“营养百家”平台记录康复情况。'),
        ('医生', '查看变化', '医生在线查看患者日志，了解近期变化。'),
        ('营养顾问', '调整指导', '营养顾问根据记录，调整给患者的个体化指导。'),
    ])
    platform = f'<div class="case-number"{beat(2)}><strong class="service-name">营养百家</strong><small>平台涵盖 10 个病种</small></div>'
    sichuan = f'<section class="case-spread story-stage">{case_heading(SICHUAN)}{platform}{diary}</section>'
    add('home', '居家日志', '回家后，谁来跟进营养日志？', home_policy + sichuan,
        [NUTRITION],[SICHUAN], '四川省肿瘤医院公开了营养工作室的服务流程。居家静物为生成图，日志界面为流程示意。院方材料未披露日志持续提交比例。')

    followup = path_demo('家庭膳食计划怎样随访', 'video', [
        ('出院前', '制定膳食计划', '干预组在出院前收到个体化家庭膳食计划。'),
        ('回家后', '每周视频回访', '家属记录摄食量，团队每周通过微信视频随访。'),
        ('视频回访中', '核查体重和饮食', '团队核对体重、饮食日志及并发症预警，反馈指导。'),
    ])
    cohort = (f'<div class="case-number"{beat(3)}><strong>76<em> 人</em></strong><b>研究干预组</b>'
              '<span class="cohort-bar" aria-hidden="true"><i></i></span><small>研究共纳入 152 人</small></div>')
    beijing = (f'<section class="case-spread story-stage">{case_heading(BEIJING)}{cohort}{followup}</section>')
    add('followup', '术后视频随访', '术后回到家，每周视频跟进什么？', home_policy + beijing,
        [NUTRITION],[BEIJING], '北京世纪坛医院的研究纳入 152 名老年胃肠道肿瘤手术患者，76 人接受包括家庭膳食计划和每周视频回访的干预。这是研究分组人数。诊室静物为生成图，通话界面为流程示意。')

    net_policy = (f'<section class="policy-banner"{beat(4)}><h3>2022 年研究病例</h3>'
                  f'<span class="policy-item"{beat(5)}>早于 2024 年医联体临床营养通知</span>'
                  f'<div{beat(5)}>{publisher(policies, NETWORK)}</div></section>')
    handoff = path_demo('一张处方怎样交给社区', 'handoff', [
        ('医共体平台', '留存档案', '医共体平台记录患者的营养管理资料。'),
        ('病房护士', '交出处方', '护士指导患者与家属，并向社区转交患者资料和营养处方。'),
        ('社区团队', '接收资料', '社区端接续管理，参与团队含 16 名社区医生、16 名社区护士。'),
    ])
    sites = (f'<div class="case-number network-number"{beat(1)}><strong>16<em> 家</em></strong><b>社区卫生服务机构</b>'
             '<span class="network-dots" aria-hidden="true">' + '<i></i>' * 16 + '</span></div>')
    lanxi = f'<section class="case-spread story-stage">{case_heading(LANXI)}{sites}{handoff}</section>'
    add('handoff', '基层交接', '出了医院，社区怎么接得住？', net_policy + lanxi,
        [NETWORK],[LANXI], '医院与 16 家社区卫生服务机构组建团队。研究回顾 2022 年的 100 例晚期胃肠道肿瘤术后营养不良患者，50 例接受医共体管理。病例早于 2024 年国家通知。交接静物为生成图，资料传递动作为流程示意。')

    screening, assessment = cases[ZHEJIANG]['metrics']
    screened, screened_total = screening['endCount']
    assessed, risk_count = assessment['endCount']

    def percentage(metric, total, completed, caption):
        value = metric['end']
        return (f'<div class="bridge-metric"><strong>{value:g}<small>%</small></strong>'
                f'<span>{caption}</span></div>'
                f'<div class="bridge-meter" style="--bridge-ratio:{value:g}%" aria-hidden="true"><i></i></div>'
                f'<p class="bridge-denom">{completed:,} / {total:,} 人 · 2024 年</p>')

    def sequence(first, second, first_label, second_label):
        return (f'<div class="bridge-pair"><div><b>{first}</b><span>{first_label}</span></div>'
                f'<i aria-hidden="true"></i><div><b>{second}</b><span>{second_label}</span></div></div>')

    ward = sequence('周一', '周二', '营养复筛', '护理交班')
    diary_case = ('<div class="bridge-journal" aria-label="居家日志的传递流程">'
                  '<b>患者记录</b><i aria-hidden="true"></i><b>医生查看</b><i aria-hidden="true"></i>'
                  '<b>顾问指导</b></div>')
    video_case = ('<div class="bridge-video"><strong>每周视频</strong>'
                  '<div><span><b>76</b> / 152 人 · 研究干预组</span>'
                  '<div class="bridge-cohort" aria-hidden="true"><i></i></div></div></div>')
    transfer = ('<div class="bridge-network"><div><strong>16<small> 家</small></strong>'
                '<span>社区卫生服务机构</span></div><div class="bridge-sites" aria-hidden="true">'
                + '<i></i>' * 16 + '</div></div><p class="bridge-denom">病房把患者资料和营养处方交给社区。</p>')
    indoor = [
        (SCREEN, '入院筛查', '入院 24 小时内首筛', '临床营养科建设与管理指南',
         [(ZHEJIANG, '研究统计的肿瘤患者 · 首筛时限未披露', percentage(screening, screened_total, screened, '完成营养筛查'))]),
        (QUALITY, '营养评估', '提高住院患者营养评估率', '临床营养专业质控目标',
         [(ZHEJIANG, '研究中筛出营养风险者', percentage(assessment, risk_count, assessed, '得到进一步评估'))]),
        (CANCER, '治疗支持', '把营养支持纳入癌症诊疗', '癌症防治行动实施方案',
         [(HUNAN, '放疗示范病房', ward)]),
    ]
    aftercare = [
        (NUTRITION, '长期管理', '推动癌症患者长期营养管理', '国民营养计划',
         [(SICHUAN, '营养工作室 · 居家日志', diary_case), (BEIJING, '老年胃肠肿瘤术后研究', video_case)]),
        (NETWORK, '基层接续', '临床营养纳入医联体建设', '进一步推进临床营养工作的通知',
         [(LANXI, '2022 年病例 · 早于 2024 年通知', transfer)]),
    ]

    def bridge(name, policies_to_show):
        tabs, panels = [], []
        chapter = 'clinical-map' if name == 'ward' else 'home-map'
        tab_steps = (0, 2, 5) if name == 'ward' else (0, 3)
        case_steps = ((1,), (3,), (6,)) if name == 'ward' else ((1, 2), (4,))
        for index, (key, compact, action, document, evidence) in enumerate(policies_to_show):
            tab_id, panel_id = f'bridge-tab-{key}', f'bridge-panel-{key}'
            selected = index == 0
            tabs.append(
                f'<button role="tab" type="button" id="{tab_id}" data-bridge-tab="{index}"'
                f'{beat(tab_steps[index])} data-cue="{REVEAL_CUES[chapter][tab_steps[index]]}" '
                f'aria-controls="{panel_id}" aria-selected="{str(selected).lower()}" '
                f'tabindex="{0 if selected else -1}"><time>{policies[key]["date"][:4]}</time>'
                f'<b class="bridge-wide-action">{action}</b><b class="bridge-compact-action">{compact}</b>'
                f'<span>{document}</span></button>')
            hospitals = []
            for case_step, (case_id, scope, graphic) in zip(case_steps[index], evidence, strict=True):
                hospital, _, _, page = CASE_META[case_id]
                artwork = {SICHUAN: ('home', 0), BEIJING: ('video', 1), LANXI: ('handoff', 2)}.get(case_id)
                preview = case_preview(*artwork) if artwork else ''
                entry = f' data-entry-step="{artwork[1]}"' if artwork else ''
                if key == QUALITY:
                    graphic = f'<div class="bridge-data"{beat(4)}>{graphic}</div>'
                hospitals.append(
                    f'<article class="bridge-practice" data-bridge-case="{case_id}"{beat(case_step)}>'
                    f'<div class="bridge-evidence-head"><div><small>{scope}</small><h3>{hospital}</h3></div>'
                    f'<button class="bridge-jump" type="button" data-slide="{page}"{entry} '
                    f'aria-label="查看{hospital}的案例做法">{preview}<span>看案例</span></button></div>{graphic}</article>')
            panels.append(
                f'<div class="bridge-panel" role="tabpanel" id="{panel_id}" aria-labelledby="{tab_id}" '
                f'data-bridge-panel="{index}"' + ('' if selected else ' hidden') + '>'
                f'<div class="bridge-practices" data-branches="{len(hospitals)}">{"".join(hospitals)}</div>'
                '<div class="bridge-source">'
                f'<span class="bridge-mobile-policy">{action}</span>'
                f'<button type="button" data-cmd="sources" data-source-id="{key}" '
                f'aria-label="查看{policies[key]["title"]}的具体条款">查看政策条款</button></div></div>')
        return (f'<section class="policy-bridge" data-bridge="{name}" aria-label="政策与医院做法交互对照">'
                '<div class="bridge-toolbar"><span>选择政策</span>'
                '<button type="button" class="bridge-replay" data-bridge-replay>重播连线</button></div>'
                '<div class="bridge-graph"><div class="bridge-switch" role="tablist" aria-label="政策选择">'
                + ''.join(tabs) + '</div><svg class="bridge-wires" aria-hidden="true" focusable="false"></svg>'
                '<div class="bridge-panels">' + ''.join(panels) + '</div></div></section>')

    add('clinical-map', '院内政策对照', '病房怎样落实营养政策？', bridge('ward', indoor),
        [SCREEN, QUALITY, CANCER], [ZHEJIANG, HUNAN],
        '连线按服务环节对照。邵逸夫医院的 2024 年筛查覆盖率统计纳入样本中完成筛查的人数，研究未报告入院 24 小时内完成的比例。2026 年评估质控目标晚于该院样本；图中进一步评估率以筛出营养风险者为分母。湖南的做法来自放疗示范病房。')
    add('home-map', '院外政策对照', '出院后，谁继续跟进？', bridge('home', aftercare),
        [NUTRITION, NETWORK, 'oncology-pgsga', 'oncology-diet'], [SICHUAN, BEIJING, LANXI],
        '长期营养管理与两类不同材料对照：四川院方的居家日志服务，以及北京单中心研究中 76 名干预组患者的每周视频随访。兰溪与 16 家社区卫生服务机构组建团队，研究回顾 2022 年病例，早于 2024 年通知，作为相应环节的先行实践。')

    rate = assessed / risk_count
    split = (f'<figure class="opportunity-count"{beat(1)}><figcaption>邵逸夫医院 · 2024 年肿瘤患者</figcaption>'
             f'<p><b>{risk_count:,}</b> 名患者筛出营养风险</p>'
             f'<div class="opportunity-bar" aria-hidden="true"><i style="width:{rate:.2%}"></i></div>'
             f'<div class="opportunity-key"><span><b>{assessed:,} 人</b>已进一步评估</span>'
             f'<span><b>{risk_count - assessed:,} 人</b>未计入进一步评估</span></div></figure>')

    def proposed_steps(items):
        return ('<figure class="opportunity-sequence"><figcaption>拟议协作流程</figcaption><ol>'
                + ''.join(f'<li>{item}</li>' for item in items) + '</ol></figure>')

    opportunities = [
        ('entry', '优先 · 院内评估', split, '先核实待评原因', '与科室核对名单，由医助提醒责任人。',
         '有风险者进一步评估率', 3, '查看邵逸夫数据'),
        ('therapy', '治疗期异常', proposed_steps(['发现异常', '医助提醒', '医生处置']),
         '先核实异常处理用时', '湖南示范病房已有复筛交班，先查哪些异常需要追踪。',
         '异常按时处理率', 4, '查看湖南病房'),
        ('handoff', '出院交接', proposed_steps(['病房交接', '社区签收', '首次随访']),
         '先核实签收和首访', '与医院和社区核对处方交给谁、何时首次联系患者。',
         '交接签收率、首访率', 7, '查看兰溪交接'),
        ('home', '居家随访', proposed_steps(['患者提交', '医助核对', '团队反馈']),
         '先核实记录多久得到回应', '和营养团队核对日志提交、回阅与反馈时间。',
         '按约回访完成率、日志反馈时长', 5, '查看四川日志'),
    ]
    choices, panels = [], []
    for position, (key, name, graphic, action, basis, metric, target, source_label) in enumerate(opportunities):
        checked = ' checked' if position == 0 else ''
        step = {'entry':1, 'therapy':5, 'handoff':6, 'home':7}[key]
        label_step = 0 if key == 'entry' else step
        spoken = '' if key == 'home' else f' data-present-choice="{step}"'
        choices.append(f'<input type="radio" id="opp-{key}" name="opportunity"{beat(label_step)}{spoken} aria-controls="opp-panel-{key}"{checked}>'
                       f'<label for="opp-{key}"{beat(label_step)}>{name}</label>')
        panels.append(f'<section class="opportunity-panel" id="opp-panel-{key}" aria-label="{name}">{graphic}'
                      f'<div class="opportunity-copy"{beat(2 if key == "entry" else step)}><h3>{action}</h3>'
                      f'<p{beat(3) if key == "entry" else ""}>{basis}</p>'
                      f'<p class="opportunity-metric"{beat(4) if key == "entry" else ""}><span>试点看</span><strong>{metric}</strong></p>'
                      f'<button type="button" class="opportunity-source" data-slide="{target}">{source_label}</button>'
                      + (' <button type="button" class="opportunity-source" data-slide="6">查看北京随访</button>' if key == 'home' else '')
                      + '</div></section>')
    decision = ('<fieldset class="opportunity-choices"><legend class="visually-hidden">选择要验证的服务</legend>'
                + ''.join(choices + panels) + '</fieldset>'
                f'<p class="recap-foot"{beat(7)}>拟议试点 · 仍需验证医院需求、系统接入和付费意愿。</p>')
    add('recap', '我的看法', '我的看法：先从院内待评患者做起', decision,
        [SCREEN,QUALITY,CANCER,NUTRITION,NETWORK], list(CASE_META),
        '第一优先是入院待评名单。2024 年邵逸夫医院样本中，5,995 名风险患者有 2,987 人得到进一步评估，根据已报告数字，约 50.18% 未计入已评估。其原因和拟合作医院基线应先核对。湖南示范病房的异常处置及时率、四川服务中持续记录率和异常响应率、北京医院常规服务按期随访率，以及兰溪社区签收和首访率均待核实。以上属于公司的判断和试点假设。需先验证院方需求、数据接入条件和付费意愿。评估完成率分母为有营养风险的患者；异常按时处理率分母为应跟进的异常任务；签收率分母为已发交接单；首访率分母为应首次联系的患者。试点前由双方约定时限和记录方式。')
    add('policy-synthesis', '国家政策总体解读', '国家政策，合起来怎么看？', policy_spread(beat),
        [CANCER, QUALITY, SCREEN, NUTRITION, NETWORK], [],
        '本页综合解读癌症防治行动、住院患者年度质控目标及长期管理规划。连续五年指 2022—2026 年的五份国家年度文件。')
    add('national-outlook', '全国医院展望', '全国医院，下一步看什么？', outlook_spread(beat),
        [NETWORK], [ZHEJIANG, SICHUAN, LANXI],
        '示范病房数量来自所标日期的项目统计。多科室推广和随访异常反馈是基于公开实践提出的展望。全国全流程覆盖率需按统一定义，另外调查医院和患者。')
    return data


def build(destination=ROOT / 'docs' / 'national-brief.html'):
    policies = records('brief-policies.json')
    cases = records('brief-cases.json')
    readings = reading_views(policies, cases, CASE_META)
    policy_body, policy_records = policy_evidence(policies, link)
    outlook_body, outlook_records = outlook_evidence(link)
    readings['policy-synthesis'] = ('看政策与条款', '三层政策依据与五年质控目标', policy_body)
    readings['national-outlook'] = ('看展望依据', '全国医院展望的证据与核验方式', outlook_body)
    content_pages = pages(policies, cases, {'policy-synthesis':policy_records, 'national-outlook':outlook_records})
    render_deck(destination, content_pages, readings, SRC / 'brief-audio', REVEAL_CUES,
                title='癌症营养管理 · 全国政策与医院实践', edition='全国政策与医院实践',
                css_files=NATIONAL_CSS, script_files=('brief-viz.js', 'brief-crosswalk.js'))
    standards = sum('registryUrl' in item for item in policies.values())
    print(f'{len(content_pages)} pages · {len(policies) - standards} policies · {standards} standards · {len(cases)} hospitals · {destination}')


NATIONAL_CSS = ('brief.css', 'brief-viz.css', 'brief-summary.css', 'brief-crosswalk.css', 'brief-zoom.css',
                 'brief-story.css', 'brief-scenes/home.css', 'brief-scenes/video.css', 'brief-scenes/handoff.css',
                 'brief-reading.css', 'brief-reveal.css', 'brief-closing.css')



def render_deck(destination, content_pages, readings, audio_dir, reveal_cues, *,
                title, edition, css_files, script_files=(), font_file='brief-font/noto-sans-sc-presentation.woff2'):
    narration = json.loads((audio_dir / 'script.json').read_text(encoding='utf-8'))
    if [item['page'] for item in narration] != list(range(1, len(content_pages) + 1)):
        raise ValueError('Each briefing page needs its own narration in order')
    slides = []
    links = []
    for index,(kind,name,slide_title,content,sources) in enumerate(content_pages, 1):
        track = narration[index - 1]
        duration = float(track['duration'])
        if not 0 < duration < 3600 or not track['text'].strip():
            raise ValueError(f'Invalid narration on page {index}')
        mp3 = (audio_dir / f'{index:02}.mp3').read_bytes()
        encoded = b64encode(mp3).decode('ascii')
        audio_template = (f'<template class="narration" data-duration="{duration:.3f}">'
                          f'data:audio/mpeg;base64,{encoded}</template>')
        hidden = '' if index == 1 else ' hidden'
        heading = 'h1' if index == 1 else 'h2'
        expandable = kind in {'screening', 'therapy', 'home', 'followup', 'handoff', 'clinical-map', 'home-map'}
        label, reading_title, reading_body = readings[kind]
        reading_button = (f'<button type="button" class="reading-open" data-cmd="sources" data-reading '
                          f'aria-haspopup="dialog" aria-controls="source-dialog">{escape(label)}</button>')
        controls = f'<div class="diagram-tools">{reading_button}</div>'
        if expandable:
            back = ('<button type="button" class="case-return" hidden>返回政策对照</button>'
                    if kind in {'screening', 'therapy', 'home', 'followup', 'handoff'} else '')
            controls = (f'<div class="diagram-tools">{back}{reading_button}<button type="button" class="diagram-zoom" '
                        f'data-cmd="zoom-diagram" aria-pressed="false" aria-controls="diagram-{index}" '
                        f'title="放大图解（Z）">放大图解</button></div>')
            content = f'<div class="diagram-view" id="diagram-{index}">{content}</div>'
        cues = reveal_cues[kind]
        if cues != tuple(sorted(set(cues))) or cues[0] != 0 or cues[-1] >= duration:
            raise ValueError(f'Invalid presentation cues on page {index}')
        cue_times = ','.join(str(t) for t in cues)
        steps_bar = (f'<nav class="reveal-controls" aria-label="本页分步展示">'
                     f'<button type="button" data-build-prev title="上一步（[）" disabled>上一步</button>'
                     f'<span data-build-status>1 / {len(cues)}</span>'
                     '<button type="button" data-build-next title="下一步（]）">下一步</button>'
                     '<button type="button" data-build-all aria-pressed="false">看全页</button></nav>')
        slides.append(f'<section class="slide slide-{kind}" data-name="{escape(name)}" data-reveal="0" '
                      f'data-reveal-mode="follow" data-reveal-cues="{cue_times}" aria-labelledby="slide-title-{index}"{hidden}>'
                      f'<header class="slide-head"><{heading} id="slide-title-{index}">{escape(slide_title)}</{heading}>{controls}</header>'
                      f'{steps_bar}{content}{sources}<template class="reading" data-title="{escape(reading_title)}">'
                      f'<div class="reading-body">{reading_body}</div></template>{audio_template}</section>')
        links.append(f'<button type="button" data-slide="{index}">{index:02d}　{escape(slide_title)}</button>')
    result = (SRC / 'brief-template.html').read_text(encoding='utf-8')
    css = '\n'.join((SRC / file).read_text(encoding='utf-8') for file in css_files)
    if css.count('BRIEF_FONT_DATA') != 1:
        raise ValueError('Missing or duplicated embedded briefing font')
    font = b64encode((SRC / font_file).read_bytes()).decode('ascii')
    css = css.replace('BRIEF_FONT_DATA', f'data:font/woff2;base64,{font}')
    player = '\n'.join((SRC / file).read_text(encoding='utf-8') for file in ('brief-reveal.js', 'brief-player.js', *script_files))
    for key, value in {'BRIEF_TITLE':escape(title), 'BRIEF_EDITION':escape(edition), 'BRIEF_CSS':css,
                       'BRIEF_SLIDES':''.join(slides), 'BRIEF_INDEX':''.join(links),
                       'BRIEF_FONT_LICENSE':(SRC / 'brief-font' / 'OFL.txt').read_text(encoding='utf-8'),
                       'BRIEF_JS':player}.items():
        if result.count(key) != 1:
            raise ValueError(f'Missing or duplicated template key {key}')
        result = result.replace(key, value)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(result, encoding='utf-8')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs' / 'national-brief.html')
    build(parser.parse_args().output)
