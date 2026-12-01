"""Build the national executive briefing as one offline HTML file."""
from argparse import ArgumentParser
from base64 import b64encode
from html import escape
import json
from pathlib import Path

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


def source_records(policies, cases, policy_ids, case_ids, note, opinion=False):
    title = '我的商业判断与验证条件' if opinion else '本页材料范围'
    parts = [f'<section class="source-record interpretation"><h3>{title}</h3><p>{escape(note)}</p></section>']
    if not opinion and case_ids:
        parts.append('<p class="source-illustration-note">案例数据与流程来自下列公开材料，播放控件图标取自 '
                     + link('https://lucide.dev/', 'Lucide 图标库') + '。</p>')
    for key in policy_ids:
        item = policies[key]
        parts.append(
            f'<article class="source-record" data-record-id="{key}"><small>{escape(item["issuer"])} · {escape(item["date"])}</small>'
            f'<h3>{escape(item["title"])}</h3><p>{escape(item["locator"])}</p><p>{escape(item["statement"])}</p>'
            f'<small>{escape(item["scope"])}</small><p>{link(item["url"], "打开政策全文")}　'
            f'{link(item.get("anchorUrl", item["url"]), "定位条款")}</p></article>'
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


def overview_case(key, value, label):
    name, _, scope, target = CASE_META[key]
    return (f'<div class="overview-case"><button type="button" class="case-jump" data-slide="{target}" '
            f'aria-label="查看{name}的{label}"><h3>{name}</h3><span class="overview-figure">{value}</span>'
            f'<span class="overview-measure">{label}</span><small class="case-caption">{scope}</small></button></div>')


def hospital_matrix():
    columns = ['住院时', '治疗中', '出院后']
    selected = [
        (ZHEJIANG, 0, '追踪评估率'), (HUNAN, 1, '每周复筛交班'),
        (SICHUAN, 2, '跟进居家日志'), (BEIJING, 2, '每周视频回访'), (LANXI, 2, '社区接收处方'),
    ]
    header = ''.join(f'<span>{phase}</span>' for phase in columns)
    rows = []
    for key, stage, label in selected:
        name, _, scope, target = CASE_META[key]
        cells = ''.join(
            (f'<span class="matrix-cell selected"><b>{label}</b><small>{phase}</small></span>'
             if i == stage else '<span class="matrix-cell" aria-hidden="true"></span>')
            for i, phase in enumerate(columns))
        rows.append(f'<button type="button" class="evidence-row" data-slide="{target}" '
                    f'aria-label="查看{name}，{columns[stage]}的{label}">'
                    f'<span class="matrix-name"><b>{name}</b><small>{scope}</small></span>{cells}</button>')
    return (f'<div class="evidence-matrix"><div class="matrix-head"><span>每院一项代表做法</span>{header}</div>'
            + ''.join(rows) + '</div>')


def policy_panel(policies, key, topic, goal, css='policy-panel'):
    return (f'<section class="{css}">{publisher(policies, key)}<h3>{escape(topic)}</h3>'
            f'<p class="policy-item">{escape(goal)}</p></section>')


def chart(metrics):
    groups = []
    for metric in metrics:
        rows = []
        for year, field in ((2021, 'start'), (2024, 'end')):
            value = metric[field]
            completed, population = metric[field + 'Count']
            if not 0 <= value <= 100 or not 0 <= completed <= population or population == 0:
                raise ValueError(f'Invalid {year} rate for {metric["label"]}')
            rows.append(
                f'<div class="rate-row" data-year="{year}"><time>{year}</time>'
                f'<div class="rate-track"><i style="--value:{value:g}%"></i></div><b>{value:g}%</b>'
                f'<small>{completed:,} / {population:,} 人</small></div>')
        groups.append(f'<figure class="rate-group"><figcaption>{escape(metric["label"])}</figcaption>'
                      + ''.join(rows) + '</figure>')
    controls = ''.join(f'<label><input type="radio" name="chart-period" value="{value}"'
                       + (' checked' if value == 'both' else '') + f'><span>{label}</span></label>'
                       for value, label in [('both', '两年对照'), ('2021', '2021'), ('2024', '2024')])
    return ('<div class="rate-chart"><fieldset class="year-picker"><legend>选择统计年度</legend>'
            + controls + '</fieldset>' + ''.join(groups) + '</div>')


# These scenes illustrate the documented material at each handoff.
# Text in the frames is generic. No patient results or completion records are implied.
MATERIAL_SCENES = {
    'diary': (
        '<div class="material-scene diary-scene" aria-hidden="true">'
        '<div class="diary-sheet"><b>康复日志</b><span class="diary-lines"><i></i><i></i><i></i></span>'
        '<span class="diary-review">医生查看</span></div>'
        '<div class="guidance-sheet"><b>营养指导</b><i></i><i></i></div></div>'
    ),
    'video': (
        '<div class="material-scene video-scene" aria-hidden="true">'
        '<div class="video-frame plan-sheet"><b>家庭膳食计划</b><span><i></i><i></i><i></i></span></div>'
        '<div class="video-frame video-call"><div><b>患者</b><span>居家</span></div>'
        '<div><b>团队</b><span>视频随访</span></div></div>'
        '<div class="video-frame review-sheet"><b>随访记录</b><div><span>体重记录</span><i></i></div>'
        '<div><span>饮食日志</span><i></i></div></div></div>'
    ),
    'handoff': (
        '<div class="material-scene transfer-scene" aria-hidden="true">'
        '<div class="transfer-line"></div><span class="transfer-origin">病房</span>'
        '<span class="transfer-destination">社区</span><div class="transfer-packet">'
        '<span>患者资料</span><span>营养处方</span></div></div>'
    ),
}


def path_demo(name, scene, steps):
    buttons = []
    for i, (actor, action, detail) in enumerate(steps):
        buttons.append(f'<button type="button" class="path-stop" data-path-step="{i}" '
                       f'aria-pressed="{str(i == 0).lower()}" aria-label="{actor}，{action}" '
                       f'data-detail="{escape(detail, quote=True)}"><small>{actor}</small><b>{action}</b></button>')
    return (f'<section class="path-demo" data-current="0" aria-label="{name}">'
            f'<div class="path-top"><b>{name}</b><button type="button" data-path-play>演示流程</button></div>'
            f'{MATERIAL_SCENES[scene]}<div class="path-stops">{"".join(buttons)}</div>'
            f'<p class="path-detail" aria-live="off">{escape(steps[0][2])}</p></section>')


def case_heading(key, scope=None):
    name, _, default_scope, _ = CASE_META[key]
    scope = default_scope if scope is None else scope
    return f'<div class="practice-heading"><span class="region-label">{scope}</span><h3>{name}</h3></div>'


def pages(policies, cases):
    data = []

    def add(kind, name, title, content, policy_ids, case_ids, note):
        data.append((kind, name, title, content, source_records(policies, cases, policy_ids, case_ids, note, opinion=kind == "recap")))

    stages = [
        ('住院时', '筛查', '识别营养风险', SCREEN, ZHEJIANG),
        ('治疗中', '支持', '把营养支持纳入诊疗', CANCER, HUNAN),
        ('出院后', '接续', '连接医院、社区和家庭', NUTRITION, LANXI),
    ]
    band = ''.join(
        f'<section class="overview-stage"><span class="stage-time">{time}</span><h2>{action}</h2>'
        f'<p class="stage-goal">{goal}</p>{publisher(policies, doc)}</section>'
        for time, action, goal, doc, *_ in stages
    )
    risk_rate = cases[ZHEJIANG]['metrics'][1]['end']
    examples = (overview_case(ZHEJIANG, f'{risk_rate:g}<em>%</em>', '风险患者进一步评估率') +
                overview_case(HUNAN, '周一 <em>→</em> 周二', '复筛后交班') +
                overview_case(LANXI, '16 <em>家</em>', '社区机构参与营养管理'))
    overview = (f'<div class="overview-band" aria-label="政策方向与发文单位">{band}</div>'
                f'<div class="overview-cases" aria-label="医院实践">{examples}</div>')
    add('overview', '全周期总览', '癌症营养，从住院到居家', overview,
        [SCREEN, CANCER, NUTRITION], [ZHEJIANG,HUNAN,LANXI],
        '三项政策分别涉及住院筛查、治疗支持和长期营养管理。对应实践取自邵逸夫医院院级研究、湖南放疗示范病房研究、兰溪县域医共体研究。')

    gallery = hospital_matrix()
    add('gallery', '五院实践', '五家医院，各自做到了哪一步？', gallery,
        [SCREEN,QUALITY,CANCER,NUTRITION,NETWORK], list(CASE_META),
        '图中标出本简报选取的代表做法。五项材料分别是质控研究、病房实践、院方服务介绍、单中心干预研究及县域医共体研究。各院开展的其他环节可查看原始材料。')

    screening_policy = (f'<section class="policy-panel">{publisher(policies, SCREEN)}<h3>入院 24 小时内首筛</h3>'
                        f'<p class="policy-item">筛出风险，及时申请评估。</p>'
                        f'<button type="button" class="policy-item policy-link" data-cmd="sources" data-source-id="{QUALITY}">'
                        f'2026 年质控目标 · 提高住院患者营养评估率</button></section>')
    screening_case = (f'<section class="practice-panel rate-panel">{case_heading(ZHEJIANG, "2021 与 2024 年肿瘤患者数据")}'
                      f'{chart(cases[ZHEJIANG]["metrics"])}</section>')
    add('screening', '住院筛评', '筛出风险，谁得到进一步评估？',
        f'<div class="detail-layout">{screening_policy}{screening_case}</div>',
        [SCREEN,QUALITY],[ZHEJIANG],
        '图中人数为完成人数 / 适用人数。2021 年筛查 21,367/33,223，进一步评估 816/4,306。原文报告该项为 18.94%，按所列人数计算约为 18.95%，图中保留原文百分比。2024 年筛查 33,159/33,159，进一步评估 2,987/5,995。两项指标的分母分别为纳入统计的肿瘤患者和筛出营养风险者。入院 24 小时的时限来自国家规范。')

    care_policy = policy_panel(policies, CANCER, '规范诊疗包含营养支持', '癌症防治行动实施方案，第十四项')
    care_case = (
        f'<section class="practice-panel week-panel">{case_heading(HUNAN)}'
        '<ol class="week-rail"><li><time>每周一</time><b>复筛营养风险</b></li>'
        '<li><time>每周二</time><b>护理交班汇报</b></li>'
        '<li><span>风险持续时</span><b>多学科查房</b></li></ol>'
        '<div class="ward-stat"><strong>100<em>%</em></strong>'
        '<div><b>营养评估率</b><small>该病房 NRS 2002 筛查 ≥3 分者</small></div></div></section>')
    add('therapy', '治疗中复评', '放疗期间，如何跟进营养变化？',
        f'<div class="detail-layout">{care_policy}{care_case}</div>',
        [CANCER],[HUNAN], '示范病房研究报告，NRS 2002 评分 ≥3 分者的 PG-SGA 营养评估率为 100%。病房周一复筛、周二护理交班，持续有风险或干预效果不佳时医生组织多学科查房。')

    home_policy = policy_panel(policies, NUTRITION, '推动癌症患者长期营养管理', '国民营养计划 · 医院、社区、家庭', css='policy-banner')
    diary = path_demo('一份居家日志怎样得到回应', 'diary', [
        ('患者', '提交日志', '回家后，患者在“营养百家”平台记录康复情况。'),
        ('医生', '查看变化', '医生在线查看患者日志，了解近期变化。'),
        ('营养顾问', '调整指导', '营养顾问根据记录，调整给患者的个体化指导。'),
    ])
    platform = '<div class="case-number"><strong class="service-name">营养百家</strong><small>患者使用的线上平台</small></div>'
    sichuan = f'<section class="case-spread">{case_heading(SICHUAN)}{platform}{diary}</section>'
    add('home', '居家日志', '回家后，谁来跟进营养日志？', home_policy + sichuan,
        [NUTRITION],[SICHUAN], '四川省肿瘤医院公开了营养工作室的服务流程。院方材料未披露患者持续提交日志的比例。')

    followup = path_demo('家庭膳食计划怎样随访', 'video', [
        ('出院前', '制定膳食计划', '干预组在出院前收到个体化家庭膳食计划。'),
        ('回家后', '每周视频回访', '团队每周与患者视频联系，跟进计划执行情况。'),
        ('视频回访中', '核查体重和饮食', '团队结合体重和饮食日志开展随访指导。'),
    ])
    cohort = ('<div class="case-number"><strong>76<em> 人</em></strong><b>研究干预组</b>'
              '<span class="cohort-bar" aria-hidden="true"><i></i></span><small>研究共纳入 152 人</small></div>')
    beijing = (f'<section class="case-spread">{case_heading(BEIJING)}{cohort}{followup}</section>')
    add('followup', '术后视频随访', '术后回到家，每周视频跟进什么？', home_policy + beijing,
        [NUTRITION],[BEIJING], '北京世纪坛医院的研究纳入 152 名老年胃肠道肿瘤手术患者，76 人接受包括家庭膳食计划和每周视频回访的干预。这是研究分组人数。')

    net_policy = policy_panel(policies, NETWORK, '临床营养纳入医联体建设', '提高下级医院接续治疗能力', css='policy-banner')
    handoff = path_demo('一张处方怎样交给社区', 'handoff', [
        ('医共体平台', '留存档案', '医共体平台记录患者的营养管理资料。'),
        ('病房护士', '交出处方', '护士指导患者与家属，并向社区转交患者资料和营养处方。'),
        ('社区团队', '接收资料', '社区卫生服务中心接收患者资料和营养处方。'),
    ])
    sites = ('<div class="case-number network-number"><strong>16<em> 家</em></strong><b>社区卫生服务机构</b>'
             '<span class="network-dots" aria-hidden="true">' + '<i></i>' * 16 + '</span></div>')
    lanxi = f'<section class="case-spread">{case_heading(LANXI)}{sites}{handoff}</section>'
    add('handoff', '基层交接', '出了医院，社区怎么接得住？', net_policy + lanxi,
        [NETWORK],[LANXI], '医院与 16 家社区卫生服务机构组建团队。研究回顾 2022 年的 100 例晚期胃肠道肿瘤术后营养不良患者，50 例接受医共体管理。病例早于 2024 年国家通知。')

    lanes = [
        ('住院时', [(SCREEN, '入院筛查与评估'), (QUALITY, '提高评估率')],
         [(3, '邵逸夫', '追踪评估完成率')]),
        ('治疗中', [(CANCER, '癌症诊疗纳入营养支持')],
         [(4, '湖南', '每周复筛、交班')]),
        ('出院后', [(NUTRITION, '长期营养管理'), (NETWORK, '医联体接续')],
         [(5, '四川', '居家日志'), (6, '北京', '术后视频回访'), (7, '兰溪', '社区交接')]),
    ]
    rows = []
    for phase, docs, examples in lanes:
        policy_links = ''.join(
            f'<button type="button" class="cross-doc" data-cmd="sources" data-source-id="{key}">'
            f'<time>{policies[key]["date"][:4]}</time><span>{label}</span></button>' for key, label in docs)
        hospital_links = ''.join(
            f'<button type="button" class="cross-case" data-slide="{page}">'
            f'<b>{hospital}</b><span>{practice}</span></button>' for page, hospital, practice in examples)
        rows.append(f'<tr><th scope="row">{phase}</th><td>{policy_links}</td><td>{hospital_links}</td></tr>')
    summary = ('<table class="policy-crosswalk"><thead><tr><th scope="col">阶段</th>'
               '<th scope="col">政策条款</th><th scope="col">医院做法</th></tr></thead>'
               '<tbody>' + ''.join(rows) + '</tbody></table>')
    add('summary', '政策与实践对照', '五份政策，如何对应五家医院？', summary,
        [SCREEN,QUALITY,CANCER,NUTRITION,NETWORK], list(CASE_META),
        '对应关系按政策涉及的服务环节整理。医院研究、服务介绍的发表时间和适用人群各有不同，部分实践早于相应政策。')

    assessed, risk_count = cases[ZHEJIANG]['metrics'][1]['endCount']
    rate = assessed / risk_count
    split = (f'<figure class="opportunity-count"><figcaption>邵逸夫医院 · 2024 年肿瘤患者</figcaption>'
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
    ]
    choices, panels = [], []
    for position, (key, name, graphic, action, basis, metric, target, source_label) in enumerate(opportunities):
        checked = ' checked' if position == 0 else ''
        choices.append(f'<input type="radio" id="opp-{key}" name="opportunity" aria-controls="opp-panel-{key}"{checked}>'
                       f'<label for="opp-{key}">{name}</label>')
        panels.append(f'<section class="opportunity-panel" id="opp-panel-{key}" aria-label="{name}">{graphic}'
                      f'<div class="opportunity-copy"><h3>{action}</h3><p>{basis}</p>'
                      f'<p class="opportunity-metric"><span>试点看</span><strong>{metric}</strong></p>'
                      f'<button type="button" class="opportunity-source" data-slide="{target}">{source_label}</button>'
                      '</div></section>')
    decision = ('<fieldset class="opportunity-choices"><legend class="visually-hidden">选择要验证的服务</legend>'
                + ''.join(choices + panels) + '</fieldset>'
                '<p class="recap-foot">拟议试点 · 仍需验证医院需求、系统接入和付费意愿。</p>')
    add('recap', '我的看法', '我的看法：先从院内待评患者做起', decision,
        [SCREEN,QUALITY,CANCER,NUTRITION,NETWORK], list(CASE_META),
        '第一优先是入院待评名单。2024 年邵逸夫医院样本中，5,995 名风险患者有 2,987 人得到进一步评估，根据已报告数字，约 50.18% 未计入已评估。其原因和拟合作医院基线应先核对。湖南示范病房的异常处置及时率、四川服务中持续记录率和异常响应率、北京医院常规服务按期随访率，以及兰溪社区签收和首访率均待核实。以上属于公司的判断和试点假设。需先验证院方需求、数据接入条件和付费意愿。评估完成率分母为有营养风险的患者；异常按时处理率分母为应跟进的异常任务；签收率分母为已发交接单；首访率分母为应首次联系的患者。试点前由双方约定时限和记录方式。')
    return data


def build(destination=ROOT / 'docs' / 'national-brief.html'):
    policies = records('brief-policies.json')
    cases = records('brief-cases.json')
    content_pages = pages(policies, cases)
    audio_dir = SRC / 'brief-audio'
    narration = json.loads((audio_dir / 'script.json').read_text(encoding='utf-8'))
    if [item['page'] for item in narration] != list(range(1, len(content_pages) + 1)):
        raise ValueError('Each briefing page needs its own narration in order')
    slides = []
    links = []
    for index,(kind,name,title,content,sources) in enumerate(content_pages, 1):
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
        slides.append(f'<section class="slide slide-{kind}" data-name="{escape(name)}" aria-labelledby="slide-title-{index}"{hidden}>'
                      f'<header class="slide-head"><{heading} id="slide-title-{index}">{escape(title)}</{heading}></header>'
                      f'{content}{sources}{audio_template}</section>')
        links.append(f'<button type="button" data-slide="{index}">{index:02d}　{escape(title)}</button>')
    result = (SRC / 'brief-template.html').read_text(encoding='utf-8')
    css = '\n'.join((SRC / file).read_text(encoding='utf-8') for file in ('brief.css', 'brief-viz.css', 'brief-summary.css'))
    if css.count('BRIEF_FONT_DATA') != 1:
        raise ValueError('Missing or duplicated embedded briefing font')
    font = b64encode((SRC / 'brief-font' / 'noto-sans-sc-presentation.woff2').read_bytes()).decode('ascii')
    css = css.replace('BRIEF_FONT_DATA', f'data:font/woff2;base64,{font}')
    player = '\n'.join((SRC / file).read_text(encoding='utf-8') for file in ('brief-player.js', 'brief-viz.js'))
    for key, value in {'BRIEF_CSS':css,
                       'BRIEF_SLIDES':''.join(slides), 'BRIEF_INDEX':''.join(links),
                       'BRIEF_FONT_LICENSE':(SRC / 'brief-font' / 'OFL.txt').read_text(encoding='utf-8'),
                       'BRIEF_JS':player}.items():
        if result.count(key) != 1:
            raise ValueError(f'Missing or duplicated template key {key}')
        result = result.replace(key, value)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(result, encoding='utf-8')
    print(f'{len(slides)} pages · {len(policies)} policies · {len(cases)} hospitals · {destination}')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs' / 'national-brief.html')
    build(parser.parse_args().output)
