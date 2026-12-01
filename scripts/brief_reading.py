"""Optional evidence views available from the ten-page national briefing."""
from html import escape


def reference(key, label):
    return (f'<button type="button" class="reading-ref" data-cmd="sources" '
            f'data-source-id="{escape(key)}">{escape(label)}</button>')


def trail(items):
    return '<ol class="reading-trail">' + ''.join(
        f'<li><strong>{escape(stage)}</strong><p>{escape(detail)}</p></li>' for stage, detail in items
    ) + '</ol>'


def policy_index(policies):
    groups = [('五份核心政策', ['national-nutrition-plan', 'clinical-department-2022', 'national-cancer-plan',
                             'clinical-nutrition-2024', 'quality-2026']),
              ('两项肿瘤营养专业标准', ['oncology-pgsga', 'oncology-diet'])]
    result = []
    for name, keys in groups:
        result.append(f'<h3>{name}</h3><div class="reading-index">')
        for key in keys:
            p = policies[key]
            label = p.get('number', p['date'][:4])
            result.append(f'<details><summary><small>{escape(label)}</small><b>{escape(p["shortTitle"])}</b></summary>'
                          f'<p>{escape(p["statement"])}</p>{reference(key, "查看条款与出处")}</details>')
        result.append('</div>')
    return ''.join(result)


def hospital_comparison(cases, case_meta):
    phases = ['住院时', '治疗中', '出院后']
    content = ['<p class="reading-lead">沿同一行读，能看到这家医院如何把营养服务接到下一步。</p>',
               '<table class="reading-matrix"><thead><tr><th scope="col">医院及材料</th>']
    content.extend(f'<th scope="col">{phase}</th>' for phase in phases)
    content.append('</tr></thead><tbody>')
    for key, (short_name, _, _, _) in case_meta.items():
        case = cases[key]
        content.append(f'<tr><th scope="row">{reference(key, short_name)}<small>{escape(case["evidenceType"])}</small></th>')
        for phase, text in zip(phases, case['stages'], strict=True):
            content.append(f'<td data-phase="{phase}">{escape(text or "公开材料未详述")}</td>')
        content.append('</tr>')
    content.append('</tbody></table><p class="reading-note">范围限于所引材料。点击院名可核对原始研究或院方介绍。</p>')
    return ''.join(content)


def quality_detail(case):
    body = ['<p class="reading-lead">同一所医院，两年的质控数据。先看每项指标统计了谁。</p>',
            '<table class="reading-numbers"><thead><tr><th>指标</th><th>2021 年</th><th>2024 年</th></tr></thead><tbody>']
    for metric in [*case['metrics'], case['riskTreatment']]:
        body.append(f'<tr><th scope="row">{escape(metric["label"])}</th>')
        for field in ('start', 'end'):
            num, denom = metric[field + 'Count']
            value = metric[field]
            body.append(f'<td><b>{value:g}%</b><small>{num:,} / {denom:,} 人</small></td>')
        body.append('</tr>')
    body.append('</tbody></table><p class="reading-note">筛查率以纳入统计的肿瘤患者为分母。后两行分别统计有风险者接受评估和治疗的比例，两组患者可能重叠。研究未单列入院 24 小时内完成筛查的人数。</p>')
    return ''.join(body)


def outcome_plot(case):
    metric = case['studyOutcome']
    figures = []
    for group, label in [('intervention', '医院到家庭营养支持组'), ('comparison', '常规营养管理组')]:
        values = metric[group]
        count, total = values['events'], values['total']
        if not 0 <= count <= total or round(100 * count / total, 2) != values['rate']:
            raise ValueError(f'Inconsistent outcomes for {label}')
        marks = '<i class="occurred"></i>' * count + '<i></i>' * (total - count)
        figures.append(f'<figure><figcaption>{label}</figcaption><strong>{values["rate"]}%</strong>'
                       f'<div class="outcome-dots" aria-hidden="true">{marks}</div>'
                       f'<small>{count} / {total} 人发生并发症</small></figure>')
    return ('<h3>总并发症发生率</h3><div class="reading-outcome">' + ''.join(figures)
            + '</div><p class="reading-note">每点代表 1 人，深色为发生并发症的患者。数据见论文表 7。</p>')


def reading_views(policies, cases, case_meta):
    zj, hn, sc, bj, lx = ('zhejiang-quality', 'hunan-radiotherapy', 'sichuan-remote-monitor',
                           'bj-shijitan-h2h', 'zj-lanxi-hch')
    quality = quality_detail(cases[zj]) + reference(zj, '核对原始数据')
    ward = (
        '<p class="reading-lead">放疗病房把出院后的营养随访，排进三个固定节点。</p>'
        + trail([('第 1 周', '首次出院后随访'), ('第 1 个月', '再次随访'), ('第 3 个月', '继续随访')])
        + '<h3>每次随访核对什么</h3><p>临床护士通过平台、电话或微信核对体重、检验指标、进食量、营养支持方式和活动情况，营养护士负责质量控制。论文公布了随访安排，各节点实际完成人数未披露。</p>'
        + reference(hn, '查看研究方法 1.4.4'))
    diary = (
        '<p class="reading-lead">院方公开的起点在病房，营养指导随患者延伸到家庭。</p>'
        + trail([('病房', '团队筛查、评估并按需开展分阶梯营养治疗。'), ('回家后', '患者在“营养百家”提交康复日志，留下连续记录。'),
                 ('团队回阅', '医生了解变化，营养顾问调整指导并开展营养教育。')])
        + '<h3>10 个病种</h3><p>院方介绍的平台覆盖范围包含胃肠道肿瘤。院方未给出日志固定提交频次、持续提交率或平均回阅时间。</p>'
        + reference(sc, '查看院方工作室介绍'))
    followup = (
        '<p class="reading-lead">152 名术前筛出营养风险的老年胃肠道肿瘤手术患者，随机分为两组。</p>'
        + outcome_plot(cases[bj])
        + trail([('术后第 4 天', '干预组复评营养风险。'), ('出院前后', '营养师制定家庭膳食计划，团队每周视频随访。'),
                 ('第 2、4 周', '研究评估营养状况、血清指标与活动情况。')])
        + '<p>两组均做量化训练。研究比较了整套营养管理方案，视频回访的独立效果仍待验证。</p>'
        + reference(bj, '查看研究设计与原始论文'))
    handoff = (
        '<p class="reading-lead">一所医院与 16 家社区卫生服务机构组成县域团队，病房把患者资料和营养处方一起转出。</p>'
        + trail([('医院', '建立营养档案，指导患者和家属进行膳食自评。'), ('出院交接', '病房护士把患者资料和营养处方交给社区。'),
                 ('社区与家庭', '社区团队接续管理，个案管理师通过微信群提供咨询。')])
        + '<h3>这项研究比较了谁</h3><p>研究回顾 2022 年 100 例晚期胃肠道肿瘤术后营养不良患者，50 例接受医共体管理。16 家是参与机构数。公开材料未给出处方签收率或首次随访完成率。</p>'
        + reference(lx, '查看方法与团队组成'))
    timing = (
        '<p class="reading-lead">先定位起算点，再判断是否按时完成。</p>'
        '<div class="reading-pair"><div><small>患者入院后</small><strong>24 小时内</strong><p>首次营养筛查，首诊医师负首责。</p></div>'
        '<div><small>临床营养专业技术人员收到申请后</small><strong>24 小时内</strong><p>完成营养评估。申请由有营养风险触发。</p></div></div>'
        + reference('clinical-department-2022', '查看筛查及评估工作规范')
        + '<h3>质控还看什么</h3><p>2026 年改进目标关注住院患者的营养评估，提出定期监测、分析、反馈，并推动评估报告进入病历。邵逸夫研究中的 49.82% 统计的是筛出风险者，两者的分母需分别核对。</p>'
        + reference('quality-2026', '查看年度质控目标'))
    home_policy = (
        '<p class="reading-lead">一次视频随访与一次正式营养评估，各自回答不同的问题。</p>'
        + trail([('每周', '北京研究的干预组视频回访，核对体重与饮食日志。'), ('每 3 个月', 'WS/T 555 对符合适用条件的居家肿瘤患者列出门诊营养评估节点。')])
        + reference(bj, '查看北京研究方法') + reference('oncology-pgsga', '查看标准第 3.2 节')
        + '<h3>从记录到膳食指导</h3><p>WS/T 559 的适用范围包括成人恶性肿瘤患者的治疗期和康复期，关注体重稳定和膳食摄入。四川、北京分别给出日志和视频的实施样例。医院采用哪些工具及频次，以各自材料为准。</p>'
        + reference('oncology-diet', '查看膳食指导第 1、3 节'))
    validation = (
        '<p class="reading-lead">建议先和科室确定责任人、时限、分母，再判断医助服务能否改善执行。</p>'
        '<dl class="reading-defs"><dt>院内评估</dt><dd>有营养风险且完成进一步评估的人数 ÷ 筛出营养风险的人数。先核对患者去向与资料缺失原因。</dd>'
        '<dt>治疗期异常</dt><dd>约定时限内完成临床处置的异常数 ÷ 应跟进的异常数。由医生负责判断和处置。</dd>'
        '<dt>出院交接</dt><dd>社区已确认接收的交接单 ÷ 病房发出的交接单。首次随访另用应首访人数作分母。</dd>'
        '<dt>居家随访</dt><dd>按约完成回访人数 ÷ 当期应回访人数。另记录日志提交到专业团队首次反馈的时长。</dd></dl>'
        '<p class="reading-note">以上为拟议试点口径。医院流程、系统接入、服务成本和付费意愿需与拟合作科室核实。</p>')
    return {
        'overview': ('看政策依据', '五份核心政策与两项专业标准', policy_index(policies)),
        'gallery': ('对照完整路径', '五家医院的公开实践路径', hospital_comparison(cases, case_meta)),
        'screening': ('看三项数据', '邵逸夫医院的三项质控数据', quality),
        'therapy': ('看随访节点', '湖南放疗病房的出院随访', ward),
        'home': ('看服务范围', '四川营养工作室的服务范围', diary),
        'followup': ('看研究结果', '北京术后营养研究如何比较', followup),
        'handoff': ('看交接分工', '兰溪县域团队如何分工', handoff),
        'clinical-map': ('看筛评时限', '两处 24 小时，从何时起算？', timing),
        'home-map': ('看随访依据', '居家随访与门诊营养评估', home_policy),
        'recap': ('看试点口径', '四类服务如何验证', validation),
    }
