"""Evidence drawers for the three-hospital Fujian briefing."""

from html import escape
from urllib.parse import urlsplit

from brief_reading import reference


HOSPITALS = ('cancer', 'union', 'women')
DISEASES = {'colorectal': '结直肠癌', 'cervical': '宫颈癌'}
PHASE = {'entry': '术前', 'surgery': '围术期', 'therapy': '放化疗', 'followup': '居家'}

# Discharge is a distinct handover in the five-module comparison.
DISCHARGE = {
    'cancer': ('研究记录术后第 7 天体重，缺失时取离院前末次记录。',
               '205 例结直肠癌根治术研究患者。', 'fj-cancer-crc-follow'),
    'union': ('特定清扫术研究记录并发症处理及恢复进食。常规离院交接需院内核实。',
              '左侧结直肠癌腹主动脉旁淋巴结清扫术后乳糜腹水患者。', 'fj-union-surgery'),
    'women': ('宫颈残端癌手术个案在出院前获告知复查安排。',
              '省妇幼院级个案，手术院区及出院营养记录未披露。', 'mat-surgery'),
}

QUESTIONS = {
    'entry': {'cancer': '门诊转住院时，谁接收上次营养评估？',
              'union': '择日住院时，哪些患者需要把放化疗前的记录带进病区？',
              'women': '五四北妇瘤首诊或入院时，谁接收营养转介？'},
    'surgery': {'cancer': '术前会诊意见怎样进入术后进食与复评安排？',
                'union': '哪些常规手术病例也采用书面营养交接？',
                'women': '五四北手术病区由谁登记术后进食和复评？'},
    'therapy': {'cancer': '放疗与化疗各在哪个节点复评，由谁接单？',
                'union': '两次日间化疗之间，谁接收进食或体重改变的反馈？',
                'women': '登记研究实际在哪个院区招募，五四北现行营养复评如何安排？'},
    'discharge': {'cancer': '出院摘要是否有营养计划、接收岗位和下次复评日期？',
                  'union': '常规出院计划由谁签发，患者的第一条反馈交给谁？',
                  'women': '跨病区或院区转接时，营养计划由谁签收？'},
    'followup': {'cancer': '常规服务中哪些患者到期，谁负责追访并反馈异常？',
                 'union': '肿瘤复查以外，居家营养问题走哪条转介路径？',
                 'women': '康复随访中发现营养问题，能转给哪位责任医护？'},
}

ADDITIONAL = {
    ('union', 'entry'): 'fj-union-admission',
    ('cancer', 'therapy'): 'fj-cancer-cervix-proctitis',
    ('union', 'therapy'): 'fj-union-rectal-cohort',
    ('women', 'therapy'): 'mat-rt',
}

# Some modules in the atlas give two local or two international examples.
# Supplement those with a relevant example already documented in the atlas.
EXTRA_CASE = {
    ('cancer', 'surgery'): 'ln-cmu1-crc-day-surgery-eras',
    ('union', 'entry'): 'jl-cancer-rectal-mdt-followup',
    ('union', 'therapy'): 'world-poland-gdansk-crc-chemo',
    ('women', 'entry'): 'world-nl-radboud-gyne-prehab',
    ('women', 'therapy'): 'gx-guilin-cervical-nurse-nutrition',
}


def source_button(source_id, label='查阅本院出处'):
    return reference(source_id, label) if source_id else ''


def original_link(url, label):
    parts = urlsplit(url)
    if parts.scheme not in ('https', 'http') or not parts.netloc:
        raise ValueError(f'Invalid source URL: {url}')
    return (f'<a href="{escape(url)}" target="_blank" rel="noopener noreferrer">'
            f'{escape(label)}</a>')


def evidence_for(hospital_key, hospital, stage):
    if stage == 'discharge':
        return DISCHARGE[hospital_key]
    record = next(r for r in hospital['stages'] if r['phase'] == PHASE[stage])
    return record['evidence'], record['scope'], record['source']


def reference_for(hospital, source_id):
    source = next(s for s in hospital['sources'] if s['id'] == source_id)
    return source_button(source_id, source['title'])


def dossier(hospital):
    parts = [f'<h3>{escape(hospital["name"])} · 公开案例</h3>',
             '<ol class="reading-trail">']
    for stage in hospital['stages']:
        parts.append(f'<li><strong>{escape(stage["phase"])}</strong>'
                     f'<p>{escape(stage["evidence"])}</p><small>{escape(stage["scope"])}</small>'
                     f'{source_button(stage["source"])}</li>')
    parts.append('</ol><h3>分癌种查看</h3><dl class="reading-defs">')
    for disease, label in DISEASES.items():
        item = hospital['cancers'][disease]
        parts.append(f'<dt>{label}</dt><dd>{escape(item["text"])} {source_button(item["source"])}</dd>')
    parts.extend(['</dl><h3>公司拟议试点</h3>', f'<p>{escape(hospital["pilot"])}</p>',
                  f'<p><strong>拟用指标</strong>　{escape(hospital["metric"])}</p>',
                  '<div class="reading-index"><details><summary><b>本院全部出处</b></summary>'])
    for source in hospital['sources']:
        parts.append(f'<p>{reference_for(hospital, source["id"])}</p>')
    return ''.join(parts) + '</details></div>'


def comparison(hospitals, stage, title):
    parts = [f'<h3>{escape(title)} · 三院对照</h3>',
             '<table class="reading-matrix"><thead><tr><th scope="col">查看项目</th>']
    for key in HOSPITALS:
        parts.append(f'<th scope="col">{escape(hospitals[key]["short"])}</th>')
    parts.append('</tr></thead><tbody>')
    for row in ('公开做法', '材料适用范围', '与科室核实'):
        parts.append(f'<tr><th scope="row">{row}</th>')
        for key in HOSPITALS:
            hospital = hospitals[key]
            evidence, scope, source_id = evidence_for(key, hospital, stage)
            body = escape({'公开做法': evidence, '材料适用范围': scope,
                           '与科室核实': QUESTIONS[stage][key]}[row])
            if row == '材料适用范围':
                body += ' ' + source_button(source_id)
                extra = ADDITIONAL.get((key, stage))
                if extra:
                    body += ' ' + reference_for(hospital, extra)
            parts.append(f'<td data-phase="{escape(hospital["short"])}">{body}</td>')
        parts.append('</tr>')
    return ''.join(parts) + '</tbody></table>'


def policy_reference(ref, policies):
    doc = policies[ref['id']]
    clause = next(item for item in doc['clauses'] if item['id'] == ref['clause'])
    source_id = f'{doc["id"]}/{clause["id"]}'
    return (f'<li>{source_button(source_id, ref["label"])}'
            f'<small>{escape(doc["title"])} · {escape(clause["locator"])}</small></li>')


def benchmark(hospital_key, hospital, guide, cases, policies):
    bench = guide['benchmarks']
    parts = [f'<h3>{escape(hospital["short"])} · 国内外参考</h3>',
             '<p class="reading-lead">按治疗阶段展开，可查阅参考医院原文，并核对拟试点做法和验收方式。</p>',
             '<div class="reading-index">']
    for module in bench['hospitals'][hospital_key]['modules']:
        stage = module['id']
        evidence, scope, source_id = evidence_for(hospital_key, hospital, stage)
        parts.append(f'<details><summary><small>{escape(bench["stages"][stage])}</small>'
                     f'<b>{escape(module["title"])}</b></summary>'
                     f'<p><strong>本院公开基础</strong>　{escape(evidence)}</p>'
                     f'<p>{escape(scope)} {source_button(source_id)}</p>'
                     f'<p><strong>待院方核实</strong>　{escape(QUESTIONS[stage][hospital_key])}</p>')
        refs = list(module['references'])
        extra_id = EXTRA_CASE.get((hospital_key, stage))
        if extra_id and all(ref['id'] != extra_id for ref in refs):
            case = cases[extra_id]
            refs.append({'id': extra_id, 'label': case['institution'], 'detail': case['summary']})
        for ref in refs:
            case = cases[ref['id']]
            place = case['country'] or '中国大陆'
            parts.append(f'<p><strong>{escape(place)} · {escape(ref["label"])}</strong><br>'
                         f'{escape(ref["detail"])}<br><small>适用范围　{escape(case["scope"])}</small>'
                         f'{original_link(case["url"], "查阅案例原文")}</p>')
        parts.append(f'<dl class="reading-defs"><dt>拟用于本院</dt><dd>{escape(module["apply"])}</dd>'
                     f'<dt>怎样验证</dt><dd>{escape(module["measure"])}</dd></dl>'
                     '<h4>对应政策条款</h4><ul>')
        parts.extend(policy_reference(p, policies) for p in module['policy'])
        parts.append('</ul></details>')
    return ''.join(parts) + '</div>'


def disease_detail(hospitals, disease):
    parts = [f'<h3>{DISEASES[disease]} · 三院证据</h3><dl class="reading-defs">']
    for key in HOSPITALS:
        hospital = hospitals[key]
        item = hospital['cancers'][disease]
        parts.append(f'<dt>{escape(hospital["short"])}</dt><dd>{escape(item["text"])}')
        if item['source']:
            parts.append(reference_for(hospital, item['source']))
        if (key, disease) == ('women', 'cervical'):
            parts.append(reference_for(hospital, 'mat-rt'))
        parts.append('</dd>')
    return ''.join(parts) + '</dl>'


def make_details(hospitals, guide, policies, cases):
    records = {}
    for key in HOSPITALS:
        hospital = hospitals[key]
        records['dossier-' + key] = dossier(hospital)
        records['bench-' + key] = benchmark(key, hospital, guide, cases, policies)
    for stage, title in guide['benchmarks']['stages'].items():
        records['compare-' + stage] = comparison(hospitals, stage, title)
    for disease in DISEASES:
        records['disease-' + disease] = disease_detail(hospitals, disease)
    return records
