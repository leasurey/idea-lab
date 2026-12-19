import { useMemo, useState } from 'react';
import { CheckCircle2, CircleAlert, FileCheck2, Quote, RotateCcw, Send, X } from 'lucide-react';
import LabFrame from '../components/LabFrame';
import { Badge, Tabs } from '../components/ui';
import { useGame } from '../core/store';

type Strength = 'strong' | 'moderate' | 'weak' | 'open';

interface Interpretation {
  id: string;
  label: string;
  summary: string;
  expectedStrength: Strength;
  supports: string[];
  rationale: string;
}

interface EvidenceCard {
  id: string;
  text: string;
  source: string;
}

interface IssueOption {
  id: string;
  label: string;
}

interface CognitiveCase {
  id: number;
  code: string;
  title: string;
  skill: string;
  source: string;
  text: string;
  task: string;
  anchors: { phrase: string; note: string }[];
  interpretationPrompt: string;
  interpretations: Interpretation[];
  evidencePrompt: string;
  evidence: EvidenceCard[];
  neutralIds: string[];
  issuePrompt: string;
  issues: IssueOption[];
  requiredIssues: string[];
}

const ISSUE_LIBRARY: Record<string, string> = {
  reference: '指代不明',
  scope: '范围 / 量化歧义',
  causality: '因果混淆（相关不等于因果）',
  affirming: '肯定后件',
  denying: '否定前件',
  premise: '隐含前提缺失',
  concept: '概念偷换',
  authority: '诉诸权威',
  sample: '样本偏差 / 以偏概全',
  circular: '循环论证',
  false_dilemma: '虚假两难',
};

function issues(...ids: string[]): IssueOption[] {
  return ids.map((id) => ({ id, label: ISSUE_LIBRARY[id] ?? id }));
}

const CASES: CognitiveCase[] = [
  {
    id: 1,
    code: 'COG-01',
    title: '“她”的模型',
    skill: '指代与语义',
    source: '认知实验室 · 语料 01',
    text: '观测员告诉工程师，她的模型漏掉了一个相位。',
    task: '这句话里的“她”至少有两种合理读法：可以指观测员，也可以指工程师。哪一种是更受证据支持的解读？请选择你的解释，并只放入真正支持它的证据。',
    anchors: [
      { phrase: '“她”', note: '第三人称代词没有显式先行词。“她”既可能回指主语“观测员”，也可能指靠近动作的“工程师”。' },
      { phrase: '“漏掉了一个相位”', note: '这是对模型内容的评价，不包含关于模型归属的信息；不能靠常识判断是谁的模型。' },
    ],
    interpretationPrompt: '你愿意为哪一种读法辩护？',
    interpretations: [
      {
        id: 'observer',
        label: '“她”指观测员',
        summary: '观测员在告诉工程师：观测员自己的模型漏掉了一个相位。',
        expectedStrength: 'moderate',
        supports: ['e1', 'e4'],
        rationale: 'e1 与 e4 都直接指向观测员拥有并谈论“我的模型”，支持这一读法，但原句本身仍未明示，因此结论强度以“中等”为宜。',
      },
      {
        id: 'engineer',
        label: '“她”指工程师',
        summary: '观测员在告诉工程师：工程师的模型漏掉了一个相位。',
        expectedStrength: 'moderate',
        supports: ['e2', 'e3'],
        rationale: 'e2 表明工程师提交过待测试的模型，e3 说明模型为共同署名；这些支持“工程师的模型”这一读法，但同样需要补充语境，强度为“中等”。',
      },
    ],
    evidencePrompt: '选择支持你所选解释的证据（可多选）',
    evidence: [
      { id: 'e1', text: '观测员上周完成了相位模型的第三版，并把它登记在自己的项目名下。', source: '项目登记' },
      { id: 'e2', text: '工程师在会议纪要里写道：“我提交的相位模型还需要一轮测试。”', source: '会议纪要' },
      { id: 'e3', text: '两位研究员共用同一份模型代码库，提交记录显示为共同作者。', source: '版本库' },
      { id: 'e4', text: '观测员在值班日志中写：“我请她检查我的模型。”', source: '值班日志' },
      { id: 'e5', text: '观测员与工程师都曾在星期三进入过档案室。', source: '门禁记录' },
    ],
    neutralIds: ['e5'],
    issuePrompt: '这句话的主要信息问题是什么？',
    issues: issues('reference', 'scope', 'premise', 'authority', 'sample', 'circular'),
    requiredIssues: ['reference'],
  },
  {
    id: 2,
    code: 'COG-02',
    title: '“一份”日志',
    skill: '范围与量化',
    source: '认知实验室 · 语料 02',
    text: '所有实验室都检查了一份异常日志，并确认各自的结果一致。',
    task: '“一份异常日志”可以指所有实验室共同检查的那一份，也可以指每个实验室各自检查的一份。哪种读法得到的证据更多？请为你的读法配置证据与强度。',
    anchors: [
      { phrase: '“一份异常日志”', note: '量词“一份”的作用范围不明确：它可能落在“所有实验室”的共同对象上，也可能落在每个实验室各自的对象上。' },
      { phrase: '“各自的结果一致”', note: '“各自”暗示每个实验室有自己的结果，但这并不能单独证明他们检查的文件不同。' },
    ],
    interpretationPrompt: '你选择哪一种读法？',
    interpretations: [
      {
        id: 'same',
        label: '所有实验室检查同一份日志',
        summary: '“一份”指唯一的、被全部实验室共同检查的日志。',
        expectedStrength: 'moderate',
        supports: ['e1', 'e4'],
        rationale: 'e1 与 e4 都指向“只有一个版本”，但“被标记异常的日志只有一份”并不能直接推出四个实验室检查的就是它，所以是中等强度。',
      },
      {
        id: 'distinct',
        label: '每个实验室各检查了一份',
        summary: '每个实验室检查自己的日志，文件可能互不相同。',
        expectedStrength: 'strong',
        supports: ['e2', 'e3'],
        rationale: 'e2 给出四个不同的档案编号，e3 说明副本互不同步，两条独立证据直接支持“各自一份”，可评为强。',
      },
    ],
    evidencePrompt: '选择支持你所选读法的证据（可多选）',
    evidence: [
      { id: 'e1', text: '档案系统显示，当天只有一份日志被标记为“异常”。', source: '档案索引' },
      { id: 'e2', text: '四个实验室的检查记录分别对应档案编号 L-01、L-02、L-03、L-04。', source: '检查记录' },
      { id: 'e3', text: '每个实验室都保存了独立的数据副本，副本之间没有自动同步。', source: '系统架构' },
      { id: 'e4', text: '系统发出的异常日志只有一份校验和版本。', source: '校验服务' },
      { id: 'e5', text: '当天的值班表上，四个实验室的负责人都在岗。', source: '值班表' },
    ],
    neutralIds: ['e5'],
    issuePrompt: '这句话的主要信息问题是什么？',
    issues: issues('scope', 'reference', 'causality', 'premise', 'authority', 'sample'),
    requiredIssues: ['scope'],
  },
  {
    id: 3,
    code: 'COG-03',
    title: '冷却系统与异常记录',
    skill: '因果与证据',
    source: '认知实验室 · 语料 03',
    text: '自新冷却系统上线后，IDEA 的异常记录增加了 38%。因此，新冷却系统导致了异常记录增加。',
    task: '“在它之后发生”不等于“由它导致”。请选择你认为最经得起证据检验的结论，并用能排除替代解释的证据支持它。',
    anchors: [
      { phrase: '“自……后”', note: '时间上的先后只建立时序关系，不自动建立因果关系。' },
      { phrase: '“因此”', note: '结论把相关性直接升级为因果。需要排除共同原因、反向因果和测量口径变化。' },
    ],
    interpretationPrompt: '哪一种结论更受当前证据支持？',
    interpretations: [
      {
        id: 'cause',
        label: '冷却系统导致异常记录增加',
        summary: '把记录增加直接归因于新冷却系统。',
        expectedStrength: 'weak',
        supports: [],
        rationale: '没有证据把冷却系统接入日志写入链路，也无法解释审计模块上线与关闭后的回落。仅凭先后顺序不足以支持这一因果结论。',
      },
      {
        id: 'artifact',
        label: '更可能是审计模块或统计口径变化',
        summary: '记录增加来自新审计模块的覆盖范围或计数方式，而非冷却系统。',
        expectedStrength: 'strong',
        supports: ['e1', 'e2', 'e4', 'e6'],
        rationale: 'e1/e4 指出时间点与统计口径变化，e2 说明冷却系统不接入日志模块，e6 在保留冷却系统的情况下撤销新审计模块，记录随即回落——多项证据共同支持替代解释。',
      },
    ],
    evidencePrompt: '选择支持你所选结论的证据（可多选）',
    evidence: [
      { id: 'e1', text: '异常记录的增加恰好从系统升级“日志审计模块”当天开始。', source: '升级日志' },
      { id: 'e2', text: '冷却系统只调节机房温度，不接入 IDEA 的日志写入模块。', source: '系统拓扑' },
      { id: 'e3', text: '过去两年，机房温度与异常记录数量都呈现季节性波动。', source: '历史统计' },
      { id: 'e4', text: '升级前后各抽查 1000 条原始事件：异常比例不变，但记录总数增加了。', source: '抽样审计' },
      { id: 'e5', text: '冷却系统供应商提供了设备合格证书。', source: '采购档案' },
      { id: 'e6', text: '关闭新审计模块后，异常记录数量回落到升级前水平，而冷却系统仍在运行。', source: '对照测试' },
    ],
    neutralIds: ['e3', 'e5'],
    issuePrompt: '原论证的主要逻辑问题是什么？',
    issues: issues('causality', 'reference', 'scope', 'affirming', 'authority', 'sample', 'premise'),
    requiredIssues: ['causality'],
  },
  {
    id: 4,
    code: 'COG-04',
    title: '失效的门禁卡',
    skill: '条件推理',
    source: '认知实验室 · 语料 04',
    text: '如果一名研究员的权限被撤销，那么其门禁卡会失效。林栖的门禁卡失效了。所以，林栖的权限被撤销了。',
    task: '检查这个“如果……那么……”推理：从“结果发生”能否倒推出“条件成立”？请选择你愿意辩护的判断与证据。',
    anchors: [
      { phrase: '“门禁卡会失效”', note: '规则只说明：权限撤销 ⇒ 门禁卡失效。它没有说：门禁卡失效 ⇒ 权限撤销。' },
      { phrase: '“所以”', note: '结论把必要条件当成了充分条件，属于“肯定后件”的形式谬误。' },
    ],
    interpretationPrompt: '你会如何评价这个推理？',
    interpretations: [
      {
        id: 'valid',
        label: '推理有效：权限一定被撤销了',
        summary: '门禁卡失效足以推出权限被撤销。',
        expectedStrength: 'strong',
        supports: [],
        rationale: '规则只给出了权限撤销到门禁卡失效的单向保证。没有证据排除其他原因，因此不能从结果倒推条件。',
      },
      {
        id: 'invalid',
        label: '推理无效：门禁卡失效还有其他原因',
        summary: '这是肯定后件；门禁卡失效不能唯一推出权限被撤销。',
        expectedStrength: 'strong',
        supports: ['e2', 'e4', 'e5'],
        rationale: 'e2 列出门禁卡失效的多种原因，e4 给出权限撤销只占少数的历史数据，e5 表明林栖的账号仍可用，三者共同支持“推理无效”。',
      },
    ],
    evidencePrompt: '选择支持你判断的证据（可多选）',
    evidence: [
      { id: 'e1', text: '研究所门禁规则写明：权限撤销必然导致门禁卡失效。', source: '门禁规则' },
      { id: 'e2', text: '安保手册列出三种门禁卡失效原因：权限撤销、卡片消磁、主动挂失。', source: '安保手册' },
      { id: 'e3', text: '林栖当天上午曾向前台报告门禁卡刷不开。', source: '前台记录' },
      { id: 'e4', text: '过去半年所有门禁卡失效事件中，只有 12% 由权限撤销引起。', source: '安保统计' },
      { id: 'e5', text: '权限撤销会同步停用系统账号；林栖今天仍能正常登录内部系统。', source: '账号日志' },
    ],
    neutralIds: ['e1', 'e3'],
    issuePrompt: '原推理的主要逻辑问题是什么？',
    issues: issues('affirming', 'denying', 'reference', 'scope', 'causality', 'premise', 'concept', 'circular'),
    requiredIssues: ['affirming'],
  },
];

const STRENGTH_LABEL: Record<Strength, string> = {
  strong: '强：证据直接、相互独立，且排除了主要替代解释',
  moderate: '中等：证据支持该解释，但仍存在未排除的其他可能',
  weak: '弱：仅有间接或单一线索，尚不足以支持结论',
  open: '证据不足：目前无法判断',
};

interface DimensionResult {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
}

function evaluateReport(caseDef: CognitiveCase, interpId: string | null, selected: string[], strength: Strength | null, selectedIssues: string[]) {
  const dims: DimensionResult[] = [];
  const interp = caseDef.interpretations.find((i) => i.id === interpId) ?? null;
  if (!interp) {
    dims.push({ key: 'interp', label: '解释', passed: false, detail: '请先选择一种你想辩护的解释。' });
  } else if (interp.supports.length === 0) {
    dims.push({ key: 'interp', label: '解释', passed: false, detail: '当前证据库中没有直接支持这种解释的证据。换一种读法，或重新审视推理是否把相关性、结果当成了原因。' });
  } else {
    dims.push({ key: 'interp', label: '解释', passed: true, detail: `可辩护的解释：“${interp.label}”。它是否成立，取决于下面的证据选择。` });
  }

  if (interp) {
    const missing = interp.supports.filter((id) => !selected.includes(id));
    const conflicts = selected.filter((id) => !interp.supports.includes(id) && !caseDef.neutralIds.includes(id));
    const neutral = selected.filter((id) => caseDef.neutralIds.includes(id));
    const passed = interp.supports.length > 0 && missing.length === 0 && conflicts.length === 0;
    let detail: string;
    if (interp.supports.length === 0) detail = '没有可用的支持证据。';
    else if (passed) detail = neutral.length ? `支持证据已全部纳入；另选中了 ${neutral.length} 条中性证据，它们不构成冲突，也不会增强结论。` : '所选证据与解释一致，且涵盖了全部关键支持证据。';
    else {
      const parts: string[] = [];
      if (missing.length) parts.push(`还缺少 ${missing.length} 条关键支持证据（${missing.map((id) => `e${id.slice(1)}`).join('、')}）`);
      if (conflicts.length) parts.push(`纳入了 ${conflicts.length} 条与该解释冲突或无关的证据（${conflicts.map((id) => `e${id.slice(1)}`).join('、')}）`);
      detail = `${parts.join('；')}。支持一种解释，不意味着把所有看起来相关的材料都放进来。`;
    }
    dims.push({ key: 'evidence', label: '证据', passed, detail });
  } else {
    dims.push({ key: 'evidence', label: '证据', passed: false, detail: '选择解释后再挑选证据。' });
  }

  if (interp) {
    const ok = strength === interp.expectedStrength;
    dims.push({
      key: 'strength',
      label: '推理强度',
      passed: ok,
      detail: ok
        ? `你选择的强度与当前证据的支撑程度相符：${STRENGTH_LABEL[strength as Strength]}。`
        : `在所选解释与证据下，这个强度偏高或偏低。想一想：证据是直接还是间接？有没有排除主要的替代解释？`,
    });
  } else {
    dims.push({ key: 'strength', label: '推理强度', passed: false, detail: '选择解释后再评估推理强度。' });
  }

  const issueMissing = caseDef.requiredIssues.filter((id) => !selectedIssues.includes(id));
  const issuePassed = issueMissing.length === 0 && selectedIssues.length > 0;
  dims.push({
    key: 'issue',
    label: '问题类型',
    passed: issuePassed,
    detail: issuePassed
      ? '你指出的信息缺口与这段文本的核心问题相符。'
      : selectedIssues.length === 0
        ? '请至少选择一种信息问题类型。'
        : '所选标签还没有准确指出这段文本的核心问题。再看一遍标记短语的提示。',
  });

  const valid = Boolean(interp) && interp!.supports.length > 0 && dims.every((d) => d.passed);
  return { valid, dims, interp };
}

function CognitiveWorkbench() {
  const { state, recordFlag, recordExperiment, toast } = useGame();
  const [caseIndex, setCaseIndex] = useState(0);
  const caseDef = CASES[caseIndex];
  const [interpId, setInterpId] = useState<string | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<string[]>([]);
  const [strength, setStrength] = useState<Strength | null>(null);
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [anchorIndex, setAnchorIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ valid: boolean; dims: DimensionResult[]; attempted: boolean } | null>(null);
  const [lastReport, setLastReport] = useState<{ caseId: number; text: string[] } | null>(null);

  const completed = Boolean(state.progress.flags[`cognition.case.${caseDef.id}`]);

  const switchCase = (idx: number) => {
    setCaseIndex(idx);
    setInterpId(null);
    setSelectedEvidence([]);
    setStrength(null);
    setSelectedIssues([]);
    setAnchorIndex(0);
    setFeedback(null);
    setLastReport(null);
  };

  const resetDraft = () => {
    setInterpId(null);
    setSelectedEvidence([]);
    setStrength(null);
    setSelectedIssues([]);
    setFeedback(null);
    setAnchorIndex(0);
  };

  const toggleEvidence = (id: string) => {
    setSelectedEvidence((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setFeedback(null);
  };
  const toggleIssue = (id: string) => {
    setSelectedIssues((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setFeedback(null);
  };

  const submit = () => {
    const ev = evaluateReport(caseDef, interpId, selectedEvidence, strength, selectedIssues);
    setFeedback({ valid: ev.valid, dims: ev.dims, attempted: true });
    if (!ev.valid) {
      toast('论证还不够自洽，逐项看看右侧反馈。', 'warn');
      return;
    }
    const interp = ev.interp!;
    const evidenceTexts = caseDef.evidence.filter((e) => selectedEvidence.includes(e.id));
    const issueLabels = caseDef.issues.filter((i) => selectedIssues.includes(i.id)).map((i) => i.label);
    const reportLines = [
      `文本：「${caseDef.text}」`,
      `我的解释：${interp.label} —— ${interp.summary}`,
      `采用证据：${evidenceTexts.map((e) => `[${e.id}] ${e.text}`).join(' ')}`,
      `推理强度：${STRENGTH_LABEL[strength as Strength]}`,
      `问题类型：${issueLabels.join('、')}`,
      `保留意见：${interp.rationale}`,
    ];
    setLastReport({ caseId: caseDef.id, text: reportLines });
    recordFlag('cognition.analysis');
    recordFlag(`cognition.case.${caseDef.id}`);
    recordExperiment({
      lab: 'cognition',
      title: `论证报告 · ${caseDef.code} ${caseDef.title}`,
      summary: reportLines.join(' '),
      params: { 样本: caseDef.code, 解释: interp.id, 证据数: selectedEvidence.length, 推理强度: strength ?? '', 问题类型: issueLabels.join('、') },
      result: `论证自洽：${interp.label}`,
      xpKey: `cognition:case:${caseDef.id}`,
      xp: 15,
    });
    toast('论证自洽，报告已写入实验日志。', 'success');
  };

  const tabs = useMemo(
    () =>
      CASES.map((c) => ({
        id: String(c.id),
        label: `${c.code.replace('COG-', '样本 ')} · ${c.title}`,
        badge: state.progress.flags[`cognition.case.${c.id}`] ? '✓' : undefined,
      })),
    [state.progress.flags],
  );

  const activeAnchor = caseDef.anchors[anchorIndex] ?? caseDef.anchors[0];

  return (
    <div className="cognition-wrap">
      <div className="cog-disclaimer">
        <Quote size={18} />
        <p>
          这里没有“唯一正确答案”的选择题。同一段文本可能允许多种合理解释；你要做的是选择一种愿意承担的解释，并让证据、结论强度与问题类型彼此对齐。通过自洽检验后，也可以换一种解释再次提交。
        </p>
      </div>
      <Tabs tabs={tabs} active={String(caseDef.id)} onChange={(id) => switchCase(Number(id) - 1)} ariaLabel="认知样本" className="lab-tabs" />

      <div className="cog-grid">
        <div className="cog-left">
          <section className="panel">
            <div className="panel-head compact">
              <div>
                <div className="eyebrow">{caseDef.code} · {caseDef.skill} · {caseDef.source}</div>
                <h2>{caseDef.title}</h2>
              </div>
              {completed && <Badge tone="success"><CheckCircle2 size={13} /> 已提交自洽论证</Badge>}
            </div>
            <blockquote className="cog-quote">{caseDef.text}</blockquote>
            <div className="anchor-row">
              {caseDef.anchors.map((a, i) => (
                <button
                  key={a.phrase}
                  type="button"
                  className={`chip-btn ${anchorIndex === i ? 'active' : ''}`}
                  onClick={() => setAnchorIndex(i)}
                  data-testid={`cog-anchor-${i}`}
                >
                  <span className="anchor-mark">◌</span> {a.phrase}
                </button>
              ))}
            </div>
            <div className="anchor-note">
              <b>语言透镜 · {activeAnchor.phrase}</b>
              <p>{activeAnchor.note}</p>
            </div>
            <div className="callout">
              <b>任务</b>
              <span>{caseDef.task}</span>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head compact">
              <div>
                <h2>{caseDef.evidencePrompt}</h2>
                <p>{caseDef.evidence.length} 条候选证据。有些与解释无关，有些会支持另一种解释——不要因为“看起来相关”就放进来。</p>
              </div>
              <span className="count-pill">{selectedEvidence.length} 已选</span>
            </div>
            <div className="evidence-list">
              {caseDef.evidence.map((e) => {
                const checked = selectedEvidence.includes(e.id);
                return (
                  <label key={e.id} className={`evidence-card ${checked ? 'checked' : ''}`} data-testid={`evidence-${e.id}`}>
                    <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggleEvidence(e.id)} />
                    <span className="evidence-check">{checked ? <CheckCircle2 size={17} /> : <span className="fake-check" />}</span>
                    <span className="evidence-body">
                      <span className="evidence-id">[{e.id.toUpperCase()}] <em>{e.source}</em></span>
                      <span className="evidence-text">{e.text}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>

        <div className="cog-right">
          <section className="panel">
            <div className="panel-head compact">
              <div>
                <div className="eyebrow">论证工作台</div>
                <h2>组织你的报告</h2>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetDraft}>
                <RotateCcw size={14} /> 重置草稿
              </button>
            </div>

            <div className="report-step">
              <div className="step-title"><span>1</span>{caseDef.interpretationPrompt}</div>
              <div className="interp-list">
                {caseDef.interpretations.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    className={`interp-card ${interpId === it.id ? 'active' : ''}`}
                    onClick={() => { setInterpId(it.id); setFeedback(null); }}
                    aria-pressed={interpId === it.id}
                    data-testid={`interp-${it.id}`}
                  >
                    <span className="radio-dot" />
                    <span>
                      <strong>{it.label}</strong>
                      <small>{it.summary}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="report-step">
              <div className="step-title"><span>2</span>这个结论应该说得多强？</div>
              <div className="strength-list">
                {(['strong', 'moderate', 'weak', 'open'] as Strength[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`strength-card ${strength === s ? 'active' : ''}`}
                    onClick={() => { setStrength(s); setFeedback(null); }}
                    aria-pressed={strength === s}
                    data-testid={`strength-${s}`}
                  >
                    <b>{{ strong: '强', moderate: '中等', weak: '弱', open: '证据不足' }[s]}</b>
                    <small>{STRENGTH_LABEL[s]}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="report-step">
              <div className="step-title"><span>3</span>{caseDef.issuePrompt}</div>
              <div className="tag-cloud">
                {caseDef.issues.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    className={`chip-btn ${selectedIssues.includes(it.id) ? 'active' : ''}`}
                    onClick={() => toggleIssue(it.id)}
                    aria-pressed={selectedIssues.includes(it.id)}
                    data-testid={`issue-${it.id}`}
                  >
                    {it.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="report-summary">
              <span>当前草稿</span>
              <div>
                <b>{caseDef.interpretations.find((i) => i.id === interpId)?.label ?? '未选择解释'}</b>
                <small>{selectedEvidence.length} 条证据 · {strength ? STRENGTH_LABEL[strength].split('：')[0] : '未选强度'} · {selectedIssues.length} 个问题标签</small>
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-block btn-lg" onClick={submit} data-testid="cog-submit">
              <Send size={16} /> 提交论证报告
            </button>
          </section>

          {feedback?.attempted && (
            <section className={`panel feedback-panel ${feedback.valid ? 'task-correct' : 'feedback-fail'}`} data-testid="cog-feedback">
              <div className="feedback-head">
                {feedback.valid ? <FileCheck2 size={22} /> : <CircleAlert size={22} />}
                <div>
                  <div className="eyebrow">{feedback.valid ? '报告已归档' : '还需要调整'}</div>
                  <h2>{feedback.valid ? '论证自洽' : '论证尚未自洽'}</h2>
                </div>
              </div>
              <div className="dimension-list">
                {feedback.dims.map((d) => (
                  <div key={d.key} className={`dimension ${d.passed ? 'pass' : 'fail'}`}>
                    {d.passed ? <CheckCircle2 size={17} /> : <X size={17} />}
                    <div>
                      <b>{d.label}</b>
                      <p>{d.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
              {feedback.valid && lastReport && (
                <div className="report-output">
                  <div className="eyebrow">论证报告</div>
                  {lastReport.text.map((line, i) => <p key={i}>{line}</p>)}
                  <p className="fine-print">报告已保存到实验日志。你可以保持当前解释，也可以重置草稿，尝试为另一种合理解释构建同样自洽的论证。</p>
                </div>
              )}
            </section>
          )}

          {!feedback?.attempted && completed && (
            <section className="panel compact-note">
              <CheckCircle2 size={18} />
              <p>这个样本已有一份自洽论证记录在案。你可以直接进入下一样本，或重新配置证据，比较不同解释各自的说服力。</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CognitiveLab() {
  return (
    <LabFrame lab="cognition">
      <CognitiveWorkbench />
    </LabFrame>
  );
}
