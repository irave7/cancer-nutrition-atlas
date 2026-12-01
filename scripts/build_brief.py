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
    BEIJING: ('北京世纪坛医院', '术后每周视频随访', '老年胃肠肿瘤术后研究', 5),
    LANXI: ('兰溪市人民医院', '营养处方交给社区', '县域医共体研究', 6),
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
        parts.append('<p class="source-illustration-note">案例数据与流程来自下列公开材料，场景图标取自 '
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


def mark(key):
    svg = (SRC / 'brief-marks' / f'{key}.svg').read_bytes()
    image = b64encode(svg).decode('ascii')
    return f'<img class="case-mark" src="data:image/svg+xml;base64,{image}" alt="{escape(CASE_META[key][1])}示意图">'


def publisher(policies, key):
    doc = policies[key]
    return (
        f'<button type="button" class="publisher" data-cmd="sources" data-source-id="{key}" '
        f'aria-label="查看{escape(doc["issuer"])}发布的{escape(doc["title"])}">{escape(doc["issuer"])}</button>'
    )


def gallery_tile(key, gallery=False):
    name, _, scope, target = CASE_META[key]
    style = 'hospital-tile' if gallery else 'case-jump'
    return (f'<button type="button" class="{style}" data-slide="{target}" aria-label="查看{name}实践与条款">'
            f'<h3>{name}</h3>{mark(key)}<p class="case-caption">{scope}</p></button>')


def flow(steps):
    return '<ol class="flow">' + ''.join(f'<li>{escape(step)}</li>' for step in steps) + '</ol>'



def policy_panel(policies, key, topic, goal, css='policy-panel'):
    return (f'<section class="{css}">{publisher(policies, key)}<h3>{escape(topic)}</h3>'
            f'<p class="policy-item">{escape(goal)}</p></section>')


def practice_panel(key, content):
    name, _, scope, _ = CASE_META[key]
    return (f'<section class="practice-panel"><span class="region-label">{scope}</span><h3>{name}</h3>'
            f'{mark(key)}{content}</section>')


def chart(metrics):
    groups = []
    for metric in metrics:
        lines = []
        for year, value in ((2021, metric['start']), (2024, metric['end'])):
            if not 0 <= value <= 100:
                raise ValueError('Rate out of range')
            lines.append(f'<div class="bar-row"><time>{year}</time><span class="bar-track" aria-hidden="true">'
                         f'<i style="--value:{value:g}%"></i></span><b>{value:g}%</b></div>')
        groups.append(f'<figure class="chart-group"><figcaption>{escape(metric["label"])}</figcaption>{"".join(lines)}</figure>')
    return '<div class="chart">' + ''.join(groups) + '</div>'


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
    examples = ''.join(f'<div class="overview-case">{gallery_tile(row[4])}</div>' for row in stages)
    overview = (f'<div class="overview-band" aria-label="政策方向与发文单位">{band}</div>'
                f'<div class="overview-cases" aria-label="医院实践">{examples}</div>')
    add('overview', '全周期总览', '癌症营养，从住院到居家', overview,
        [SCREEN, CANCER, NUTRITION], [ZHEJIANG,HUNAN,LANXI],
        '三项政策分别涉及住院筛查、治疗支持和长期营养管理。对应实践取自邵逸夫医院院级研究、湖南放疗示范病房研究、兰溪县域医共体研究。')

    gallery = '<div class="hospital-gallery">' + ''.join(gallery_tile(key, gallery=True) for key in CASE_META) + '</div>'
    add('gallery', '五院实践', '五家医院，各自做到了哪一步？', gallery,
        [SCREEN,QUALITY,CANCER,NUTRITION,NETWORK], list(CASE_META),
        '五项材料分别是质控研究、病房实践、院方服务介绍、单中心干预研究及县域医共体研究。每家医院的患者范围、公开年份和指标口径见下方原始材料。')

    screening_policy = (f'<section class="policy-panel">{publisher(policies, SCREEN)}<h3>入院 24 小时内首筛</h3>'
                        f'<p class="policy-item">筛出风险，及时申请评估。</p>'
                        f'<button type="button" class="policy-item policy-link" data-cmd="sources" data-source-id="{QUALITY}">'
                        f'2026 年质控目标 · 提高住院患者营养评估率</button></section>')
    screening_case = (f'<section class="practice-panel"><span class="region-label">2021—2024 年肿瘤患者数据</span>'
                      f'<h3>{CASE_META[ZHEJIANG][0]}</h3>{chart(cases[ZHEJIANG]["metrics"])}'
                      '<p class="gap-note">2024 年，2,987 / 5,995 名风险患者得到进一步评估。</p></section>')
    add('screening', '住院筛评', '筛出风险，谁得到进一步评估？',
        f'<div class="detail-layout">{screening_policy}{screening_case}</div>',
        [SCREEN,QUALITY],[ZHEJIANG],
        '研究报告的是 2021 年和 2024 年的筛查覆盖率及风险者进一步评估率。2024 年筛查覆盖率为 33,159/33,159，风险者进一步评估率为 2,987/5,995。入院 24 小时的时限来自国家规范。')

    care_policy = policy_panel(policies, CANCER, '规范诊疗包含营养支持', '癌症防治行动实施方案，第十四项')
    care_case = practice_panel(HUNAN, flow(['按风险分层','复筛结果交班','必要时会诊调整']))
    add('therapy', '治疗中复评', '放疗期间，如何跟进营养变化？',
        f'<div class="detail-layout">{care_policy}{care_case}</div>',
        [CANCER],[HUNAN], '研究记录了放疗营养示范病房固定复筛、护理交班与医生组织多学科查房等工作安排。')

    home_policy = policy_panel(policies, NUTRITION, '推动癌症患者长期营养管理', '医院、社区、家庭共同参与', css='policy-banner')
    home_cases = (practice_panel(SICHUAN, '<p class="policy-item">营养顾问根据日志调整指导</p>') +
                  practice_panel(BEIJING, '<p class="policy-item">干预组 76 人获家庭方案</p>'))
    add('home', '院外随访', '回家后，营养指导怎样继续？', home_policy + f'<div class="home-pair">{home_cases}</div>',
        [NUTRITION],[SICHUAN,BEIJING], '四川公开的是营养工作室服务流程。北京的家庭膳食计划和每周视频回访是特定研究中 76 名干预组患者的安排。')

    net_policy = policy_panel(policies, NETWORK, '临床营养纳入医联体建设', '提高下级医院接续治疗能力')
    net_case = practice_panel(LANXI, flow(['医共体建档','病房交出处方','社区接收资料']))
    add('handoff', '基层交接', '出了医院，社区怎么接得住？',
        f'<div class="detail-layout">{net_policy}{net_case}</div>',
        [NETWORK],[LANXI], '兰溪研究记录了处方与患者资料从病房转给社区，研究所回顾的病例来自 2022 年。2024 年国家通知随后提出推进临床营养医联体上下接续。')

    summary = (
        '<div class="recap-grid">'
        '<section class="recap-item"><small>住院时</small><h3>筛查与评估</h3>'
        '<p>2022 筛查规范<br>2026 评估质控目标</p>'
        '<button type="button" class="summary-open" data-slide="3">邵逸夫 · 追踪完成率</button></section>'
        '<section class="recap-item"><small>治疗中</small><h3>营养支持</h3>'
        '<p>癌症防治行动实施方案</p>'
        '<button type="button" class="summary-open" data-slide="4">湖南 · 每周复筛交班</button></section>'
        '<section class="recap-item"><small>出院后</small><h3>长期接续</h3>'
        '<p>国民营养计划<br>推进临床营养工作通知</p>'
        '<button type="button" class="summary-open" data-slide="5">四川与北京 · 居家随访</button>'
        '<button type="button" class="summary-open" data-slide="6">兰溪 · 向社区交出处方</button></section></div>'
    )
    add('summary', '政策与实践对照', '五份政策，如何对应五家医院？', summary,
        [SCREEN,QUALITY,CANCER,NUTRITION,NETWORK], list(CASE_META),
        '对应关系按政策涉及的服务环节整理。医院研究、服务介绍的发表时间和适用人群各有不同，部分实践早于相应政策。')

    recap_items = [
        (3, '第一优先 · 入院', '待评名单与提醒', '邵逸夫医院 2024 年样本中，约半数风险患者未计入进一步评估。先核实原因。', '看进一步评估完成率'),
        (4, '下一步 · 治疗', '异常任务跟踪', '病房已有复筛交班；异常处置及时率待核实。', '看异常按时处理率'),
        (6, '下一步 · 院外', '交接回执与随访', '已有处方交接、日志和随访；签收、首访及异常响应待核实。', '看签收率与首访率'),
    ]
    buttons = ''.join(f'<button type="button" class="recap-item" data-slide="{page}"><small>{phase}</small>'
                      f'<h3>{name}</h3><p>{basis}</p><strong>{metric}</strong></button>'
                      for page,phase,name,basis,metric in recap_items)
    add('recap', '我的看法', '我的看法：先从院内待评患者做起',
        f'<div class="recap-grid">{buttons}</div><p class="recap-foot">拟议试点 · 医院需求、系统接入和付费意愿均待验证。</p>',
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
    for key, value in {'BRIEF_CSS':(SRC / 'brief.css').read_text(encoding='utf-8'),
                       'BRIEF_SLIDES':''.join(slides), 'BRIEF_INDEX':''.join(links),
                       'BRIEF_JS':(SRC / 'brief-player.js').read_text(encoding='utf-8')}.items():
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
