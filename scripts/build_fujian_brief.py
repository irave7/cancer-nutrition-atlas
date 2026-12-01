"""Build the standalone, narrated Fujian three-hospital presentation."""
from argparse import ArgumentParser
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import quote

from build_brief import ROOT, SRC, beat, link, render_deck
from fujian_brief_detail import make_details

HOSPITALS = {'cancer': 'cancer', 'union': 'union', 'women': 'maternity'}
STAGES = ('entry', 'surgery', 'therapy', 'discharge', 'followup')
STAGE_LABELS = ('首诊入院', '围手术期', '放化疗', '出院交接', '院外复评')
CRC = 'colorectal-guide-2025/support'
CERVIX = 'fj-cervical-plan-2023/treatment-support'
LONGTERM = 'fj-nutrition-plan/fj-plan-continuity'
SCOPE = '材料核对至 2026 年 12 月 1 日。三院医助合作已启动为公司提供的信息。各院当前开展的服务以所引材料及其适用范围为准。'


def load(name):
    return json.loads((SRC / name).read_text(encoding='utf-8'))


def ref(key, label):
    return f'<button type="button" class="fj-link reading-ref" data-cmd="sources" data-source-id="{escape(key, quote=True)}">{escape(label)}</button>'


def jump(page, label):
    return f'<button type="button" class="fj-link reading-ref" data-slide="{page}">{escape(label)}</button>'


def anchor(kicker, heading, tone='mist', graphic='', caption=''):
    note = f'<p class="fj-caption">{escape(caption)}</p>' if caption else ''
    return (f'<div class="fj-anchor tone-{tone}"{beat(0)}><small class="kicker">{escape(kicker)}</small>'
            f'<h3>{heading}</h3>{graphic}{note}</div>')


def number(value, unit):
    return f'<div class="fj-number"><b>{escape(value)}</b><span>{escape(unit)}</span></div>'


def policy_path():
    places = ''.join(f'<li><i aria-hidden="true"></i><b>{place}</b></li>'
                     for place in ('医院', '社区', '家庭'))
    return (f'<ol class="fj-policy-path" aria-label="福建省居民营养计划提出的长期管理路径"{beat(1)}>'
            f'{places}</ol>')


def outside_practices():
    return (
        '<div class="fj-examples">'
        f'<div class="fj-example"{beat(1)}><b>浙江</b>'
        '<div class="fj-example-rate"><div><strong>49.82%</strong><small>风险者获进一步评估 · 2024</small></div>'
        '<i class="fj-rate-track" aria-hidden="true"></i></div></div>'
        f'<div class="fj-example"{beat(2)}><b>湖南</b><div class="fj-week">'
        '<span><small>周一</small>复筛</span><i aria-hidden="true"></i><span><small>周二</small>交班</span>'
        '</div></div>'
        f'<div class="fj-example"{beat(3)}><b>四川</b><div class="fj-log">'
        '<span>患者</span><div class="fj-exchange"><small>提交日志</small><small>回阅反馈</small></div><span>团队</span>'
        '</div></div></div>')


def transfer(labels, times):
    stops = ''.join(f'<span{beat(index)}><i aria-hidden="true"></i>{escape(label)}</span>'
                    for label, index in zip(labels, times, strict=True))
    return f'<div class="fj-transfer">{stops}</div>'


def branches(paths):
    rows = ''.join(f'<div class="fj-branch"{beat(index)}><b>{escape(origin)}</b>'
                   f'<i aria-hidden="true"></i><span>{escape(destination)}</span></div>'
                   for index, (origin, destination) in enumerate(paths, 1))
    return f'<div class="fj-branches">{rows}</div>'


def planned_groups():
    groups = ''.join(f'<div><span>{name}</span><b>42<small> 人</small></b>'
                     f'<i class="fj-dot-grid" aria-hidden="true">{"<s></s>" * 42}</i></div>'
                     for name in ('干预组计划', '对照组计划'))
    return f'<div class="fj-planned"{beat(3)} aria-label="计划人数">{groups}</div>'


def step(index, label, headline, description='', control='', graphic=''):
    sub = f'<p>{escape(description)}</p>' if description else ''
    return (f'<div class="fj-step"{beat(index)}><small>{escape(label)}</small><h3>{escape(headline)}</h3>'
            f'{graphic}{sub}{control}</div>')


def spread(plate, rows, cover=False):
    return f'<div class="fj-spread{" fj-cover" if cover else ""}">{plate}<div class="fj-rail">{"".join(rows)}</div></div>'


def record(key, label, title, body):
    return (f'<article class="source-record fj-detail" data-record-id="{escape(key)}">'
            f'<small>{escape(label)}</small><h3>{escape(title)}</h3>{body}</article>')


def matrix():
    # These short labels distinguish a research observation from a routine service.
    text = [
        ('入院营养评估', '治疗前体成分研究', '妇瘤首诊入口'),
        ('术前饮食个案', '并发症营养支持', '宫颈癌手术个案¹'),
        ('妇瘤多学科门诊', '直肠癌放化疗队列', '化疗预康复登记¹'),
        ('离院前体重记录²', '营养交接待核实', '出院复查个案¹'),
        ('术后营养随访研究', '随访以肿瘤结局为主', '淋巴水肿康复随访'),
    ]
    rows = []
    for i, (stage, label, cells) in enumerate(zip(STAGES, STAGE_LABELS, text, strict=True)):
        body = ''.join(f'<td data-hospital="{name}">{escape(cell)}</td>' for name, cell in zip(('省肿瘤', '协和', '省妇产'), cells, strict=True))
        rows.append(f'<tr{beat((0,1,1,2,2)[i])}><th scope="row">{ref("compare-" + stage, label)}</th>{body}</tr>')
    head = ''.join(f'<th scope="col">{jump(i, name)}</th>' for i, name in [(3,'省肿瘤医院'),(4,'协和医院'),(5,'省妇产医院')])
    return ('<div class="fj-compare"><table class="fj-matrix"><thead><tr><th scope="col">照护环节</th>'+head+'</tr></thead><tbody>'
            + ''.join(rows) + '</tbody></table>'
            + f'<p class="fj-scope"{beat(1)}>¹ 省妇幼院级材料，实施院区未注明。</p>'
            + f'<p class="fj-scope"{beat(2)}>² 研究记录术后第 7 天体重，缺失时取离院前末次记录。</p>'
            + f'<p class="fj-matrix-help"{beat(3)}>点环节并排读三院，点院名回看独立案例。</p></div>')


def build(destination=ROOT / 'docs' / 'fujian-brief.html'):
    guide = load('guide.json')
    hospitals = {key:load(f'fujian-brief-{file}.json') for key,file in HOSPITALS.items()}
    base, extra = load('atlas-data.json'), load('extensions.json')
    policies = {doc['id']:doc for doc in base['policies'] + extra['policies']}
    cases = {doc['id']:doc for doc in base['cases'] + extra['cases']}
    details = make_details(hospitals, guide, policies, cases)
    records = {}
    for hospital in hospitals.values():
        for s in hospital['sources']:
            key = s['id']
            if key in records:
                raise ValueError(f'Duplicate source: {key}')
            records[key] = record(key, s['issuer'] + ' · ' + s['date'], s['title'],
                f'<p>{escape(s["finding"])}</p><p>{escape(s["scope"])}</p><p>{escape(s["locator"])}</p>'
                + link(s['url'], '打开原始材料'))
    for doc in policies.values():
        for c in doc['clauses']:
            key = doc['id']+'/'+c['id']
            url = c.get('url') or doc.get('fullTextUrl') or doc['url']
            target = url + (('#page='+str(c['page'])) if c.get('page') else ('#:~:text='+quote(c['find'])) if c.get('find') else '')
            records[key] = record(key, doc['issuer']+' · '+doc['date'], doc['title'],
                f'<p>{escape(c["locator"])}　{escape(c["summary"])}</p>'
                + link(doc['url'], '文件发布页') + '　' + link(target, '定位原文条款'))
    for item in load('brief-cases.json'):
        records[item['id']] = record(item['id'], item['evidenceType']+' · '+item['date'],item['name'],
            f'<p>{escape(item["summary"])}</p><p>{escape(item["boundary"])}</p>'+link(item['url'],item['sourceTitle']))
    titles = {**{'dossier-'+k:v['name']+' · 独立案例' for k,v in hospitals.items()},
              **{'bench-'+k:v['short']+' · 五个照护模块的参照案例' for k,v in hospitals.items()},
              **{'compare-'+k:v+' · 三院并排对照' for k,v in zip(STAGES,STAGE_LABELS,strict=True)},
              'disease-colorectal':'结直肠癌 · 三院证据与适用范围','disease-cervical':'宫颈癌 · 三院证据与适用范围'}
    for key,body in details.items():
        records[key] = record(key,'福建三院 · 对照详览',titles[key],body)
    def scope_for(keys, content):
        # Each slide carries only the evidence reachable from its own controls.
        queue = list(dict.fromkeys(keys + re.findall(r'data-source-id="([^"]+)"',content)))
        included = {}
        while queue:
            key = queue.pop(0)
            if key in included:
                continue
            included[key] = records[key]
            queue.extend(re.findall(r'data-source-id="([^"]+)"', included[key]))
        return '<template class="sources" data-focused-records>' + ''.join(included.values()) + '</template>'

    pages, readings = [], {}
    def add(kind, name, title, body, read_label, read_title, read_body, keys=()):
        readings[kind] = (read_label, read_title, read_body)
        pages.append((kind,name,title,body,scope_for(list(keys),body+read_body)))

    key_list = lambda keys: '<div class="fj-detail-list">' + ''.join(ref(k,titles[k]) for k in keys) + '</div>'
    overview_read = ('<p class="reading-lead">'+SCOPE+'</p>' + key_list(['dossier-'+k for k in HOSPITALS])
                     + '<h3>按问题跳读</h3>'+jump(8,'按同一环节对照三院')+jump(9,'查国内外参照案例')+jump(11,'看各院试点建议'))
    add('fj-intro','三院总览','福建三院的癌症营养管理',spread(
        anchor('两类目标癌种','结直肠癌<br>宫颈癌','dark',transfer(('院内治疗','转科交接','出院随访'), (0,0,0))),
        [step(1,'福建省肿瘤医院','看术后营养怎么追踪',control=jump(3,'进入省肿瘤案例')),
         step(2,'福建医科大学附属协和医院','看放化疗怎样接到手术',control=jump(4,'进入协和案例')),
         step(3,'福建省妇产医院 · 五四北院区','看妇瘤治疗怎样衔接营养',control=jump(5,'进入妇产案例'))],True),
        '查看导览','三院、两类癌种与阅读顺序',overview_read)

    policy_keys = [(LONGTERM,'福建居民营养计划'),(CRC,'结直肠癌诊疗规范'),(CERVIX,'福建宫颈癌行动方案'),('clinical-department-2022/screen24','入院首筛时限'),('clinical-department-2022/assess24','收到申请后的评估时限'),('clinical-nutrition-2024/continuity','医联体接续条款'),('fj-cervical-clinic-2026/provincial-mdt','福建妇幼门诊多学科条款 · 2026')]
    add('fj-policy','适用政策','福建的政策把营养放在哪里？',spread(
        anchor('国家规范与福建政策','营养支持<br>贯穿治疗','blue',policy_path()),
        [step(1,'福建省居民营养计划','从医院接到社区和家庭',control=ref(LONGTERM,'第四部分 · 临床营养行动')),
         step(2,'结直肠癌诊疗规范','把营养支持纳入全程支持治疗',control=ref(CRC,'第 6.5 节 · 最佳支持治疗')),
         step(3,'福建省加速消除宫颈癌行动计划实施方案','在规范诊疗中安排护理和营养支持',control=ref(CERVIX,'四（一）· PDF 第 6–7 页'))]),
        '查七项条款','两类癌种与临床营养条款','<p class="reading-lead">省级规划给出长期方向，癌种方案说明诊疗要求，医院工作规范明确筛查和评估的起算点。</p>'+''.join(ref(k,v) for k,v in policy_keys))

    add('fj-cancer','省肿瘤医院','福建省肿瘤医院',spread(
        anchor('结直肠癌 · 单中心前瞻性研究','根治术后的营养追踪','dark',number('205','名患者')),
        [step(1,'研究随访','术后通过复诊或电话追踪',graphic='<div class="fj-months"><span>1 个月</span><span>3 个月</span><span>6 个月</span></div>'),
         step(2,'术后第 6 个月','68 / 205 人符合营养不良标准',graphic='<div class="fj-ratio" aria-label="33.2%"><i style="--pct:33.2%"></i></div>',control=ref('fj-cancer-crc-follow','33.2% · 查研究口径')),
         step(3,'拟与院方核实','研究随访能否接入日常营养复评',control=ref('fj-cancer-center-entry','看健康管理中心入组方式'))]),
        '查看完整院例',titles['dossier-cancer'],details['dossier-cancer'],[s['id'] for s in hospitals['cancer']['sources']])

    add('fj-union','协和医院','福建医科大学附属协和医院',spread(
        anchor('局部晚期直肠癌 · 单中心回顾性研究','放化疗衔接手术','mist',number('198','名患者') + transfer(('治疗前评估','放化疗','转外科'), (1,2,2))),
        [step(1,'放化疗前','研究分析体重变化和体成分',control=ref('fj-union-rectal-cohort','看原始研究')),
         step(2,'这组患者的治疗顺序','先放化疗，再手术',control=ref('fj-union-surgery','另看特定术后并发症的营养处理')),
         step(3,'拟与院方核实','转手术病区时，谁接营养记录？',control=ref('fj-union-admission','看择日住院服务'))]),
        '查看完整院例',titles['dossier-union'],details['dossier-union'],[s['id'] for s in hospitals['union']['sources']])

    add('fj-women','省妇产医院','福建省妇产医院',spread(
        anchor('省妇产医院为省妇幼保健院五四北院区','院区放疗协作<br>院级营养研究登记','blue',planned_groups()),
        [step(1,'五四北院区已有实践','妇瘤团队参与精准放疗协作',control=ref('mat-network','查院区与协作平台')),
         step(2,'省妇幼院级研究登记','化疗预康复纳入营养支持','方案同时包括运动和心理干预。',ref('mat-prehab','查临床试验登记')),
         step(3,'研究计划 · 实施院区未注明','每组计划 42 人','实际入组和研究结果待核实。',ref('mat-registry-cn','查中国临床试验注册中心'))]),
        '查看完整院例',titles['dossier-women'],details['dossier-women'],[s['id'] for s in hospitals['women']['sources']])

    add('fj-crc','结直肠癌路径','结直肠癌怎么交接营养记录？',spread(
        anchor('拟议服务 · 依实际医嘱分流','择期手术<br>或先放化疗','dark',branches((('择期手术','术后病区复核'),('术前放化疗','转外科交接')))),
        [step(1,'择期手术路径','术前登记，术后病区复核','核对近期进食、体重和院方安排的复评。',ref('fj-cancer-crc-follow','省肿瘤 · 术后研究')),
         step(2,'部分直肠癌患者','放化疗转外科时交接最近评估',control=ref('fj-union-rectal-cohort','协和 · 术前放化疗队列')),
         step(3,'每次出院','写清下一次联系谁、何时复评',control=ref('compare-discharge','并排看三院出院交接'))]),
        '看三院结直肠癌材料',titles['disease-colorectal'],details['disease-colorectal'],[CRC])
    add('fj-cervix','宫颈癌路径','宫颈癌怎样跨治疗团队接续？',spread(
        anchor('拟议服务 · 以妇瘤团队判断为准','手术路径<br>或根治性放化疗','mist',branches((('手术路径','核对辅助治疗安排'),('根治性放化疗','按疗程复评')))),
        [step(1,'手术路径','术后核对是否需要辅助治疗',control=ref('mat-surgery','省妇幼 · 院级手术个案')),
         step(2,'根治性放化疗路径','按治疗团队约定安排营养复评',control=ref('fj-cancer-cervix-mdt','省肿瘤 · 放疗与营养团队')),
         step(3,'离院后','进食困难等变化交回责任团队',control=ref('mat-rehab','区分五四北康复随访与营养随访'))]),
        '看三院宫颈癌材料',titles['disease-cervical'],details['disease-cervical'],[CERVIX,'mat-rt','fj-union-cervix-surgery'])
    add('fj-compare','三院对照','同一环节，三院分别做到了哪一步？',matrix(),
        '按模块详查','五个照护模块 · 三院对照', '<p class="reading-lead">三个病例群、研究用途及公开范围各不相同。这里比较每一步能找到的材料，逐项核对后再讨论试点。</p>'+key_list(['compare-'+k for k in STAGES]))

    add('fj-bench','参照案例','哪些外地做法可以带到福建？',spread(
        anchor('参照案例 · 按模块选取','从现有做法中<br>选具体动作','blue',outside_practices()),
        [step(1,'邵逸夫医院 · 对照省肿瘤','跟踪风险患者的进一步评估',control=ref('zhejiang-quality','查看原始质控数据')),
         step(2,'湖南省肿瘤医院 · 对照协和','把复筛和交班排进放疗病房',control=ref('hunan-radiotherapy','查看放疗示范病房流程')),
         step(3,'四川省肿瘤医院 · 对照省妇产','患者在家写日志，团队回阅反馈',control=ref('sichuan-remote-monitor','查看营养工作室公开做法'))]),
        '三院参照案例库','按医院与模块查看国内外参照','<p class="reading-lead">每院分首诊、手术、放化疗、出院、院外复评五个模块。各项列出外院证据、福建可借鉴的动作和验收方式。</p>'+key_list(['bench-'+k for k in HOSPITALS]))

    clinic = guide['fujian']
    pilot = '<h3>合作起点</h3><p>据公司提供，三院均已开始医助合作。合作的具体科室、数据权限和营养任务需分别与院方确认。</p>'
    pilot += ''.join(f'<h3>{escape(t["title"])}</h3><p>{escape(t["detail"])}</p>' for t in clinic['roles'])
    pilot += '<h3>建议的 90 天试点</h3>'+''.join(f'<p><b>{escape(x["label"])}　{escape(x["title"])}</b><br>{escape(x["detail"])}</p>' for x in clinic['pilot'])
    pilot += '<h3>验收口径</h3>'+''.join(f'<p><b>{escape(m["name"])}</b><br>{escape(m["definition"])}　{escape(m["note"])}</p>' for m in clinic['metrics'])
    pilot += '<p><b>首次有效联系率</b><br>在约定时限内完成首次双向联系的人数 ÷ 同期到期应联系人数。另统计实际完成院外营养复评的人数，以确认多少人从联系进入临床评估。</p>'
    records['pilot-terms']=record('pilot-terms','公司建议 · 待三院分别确认','试点分工与验收口径',pilot)
    add('fj-pilot','院内医助协作','从院内开始，医生与医助怎样分工？',spread(
        anchor('合作背景 · 公司提供','三院已启动<br>医助合作','mist',transfer(('医助登记','临床评估','医助确认回执'), (1,2,3)),caption='营养管理的试点范围待各院确认'),
        [step(1,'医助协作','核对名单、预约与交接回执'),
         step(2,'临床团队','评估风险、制定方案、处理异常'),
         step(3,'试点指标','看评估完成率和首次有效联系率',control=ref('pilot-terms','查分母与 90 天安排'))]),
        '看试点口径','院内协作分工与试点验收',pilot,['clinical-department-2022/assess24'])
    add('fj-recap','我的判断','三院各先验证哪一项交接？',spread(
        anchor('公司试点建议','共用一份记录<br>各选一个起点','dark',branches((('省肿瘤','到期复评'),('协和','转科签收'),('省妇产','首次随访')))),
        [step(1,'省肿瘤医院','术后到期，营养复评完成了吗？',control=ref('dossier-cancer','回看依据')),
         step(2,'协和医院','放化疗转外科，病区签收了吗？',control=ref('dossier-union','回看依据')),
         step(3,'省妇产医院','回家后，首次营养随访谁来接？',control=ref('dossier-women','回看依据'))]),
        '看三院验证指标','三家医院的验证问题与指标','<p class="reading-lead">先由院方确认责任科室、适用人群和时间窗，按医院分别计算基线，再判断医助协作的效果。</p>'
        + ''.join(f'<h3>{escape(h["short"])}</h3><p>{escape(h["pilot"])}</p><p>{escape(h["metric"])}</p>' for h in hospitals.values())+ref('pilot-terms','详查流程与口径'))

    audio_dir=SRC/'fujian-brief-audio'
    tracks=json.loads((audio_dir/'script.json').read_text())
    cues={page[0]:tuple(track['cues']) for page,track in zip(pages,tracks,strict=True)}
    for page in pages:
        present={int(t) for t in re.findall(r' data-build="(\d+)"',page[3])}
        if present != set(range(len(cues[page[0]]))):
            raise ValueError(f'{page[0]}: incomplete reveal layers {present}')
    render_deck(destination,pages,readings,audio_dir,cues,title='福建三院 · 癌症营养管理',edition='福建三院 · 癌症营养管理',
        css_files=('brief.css','brief-viz.css','brief-summary.css','brief-reading.css','brief-reveal.css','fujian-brief.css','fujian-brief-policy-viz.css'),
        font_file='brief-font/noto-sans-sc-fujian.woff2')
    print(f'{len(pages)} pages · 3 hospitals · 2 cancers · {destination}')


if __name__ == '__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'docs'/'fujian-brief.html')
    build(parser.parse_args().output)
