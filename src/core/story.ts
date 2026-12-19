import type { EndingId, GameState, LabId } from './types';

export type Speaker = 'IDEA' | '林栖' | '顾岚' | '系统' | '你';

export interface DialogueBeat {
  speaker: Speaker;
  text: string;
  tone?: 'normal' | 'alert' | 'soft';
}

export interface Objective {
  id: string;
  label: string;
  hint: string;
  lab?: LabId;
  route?: string;
  check: (s: GameState) => boolean;
  progress?: (s: GameState) => string;
}

export interface StoryAct {
  id: number;
  numeral: string;
  title: string;
  subtitle: string;
  synopsis: string;
  intro: DialogueBeat[];
  outro: DialogueBeat[];
  objectives: Objective[];
}

const has = (s: GameState, key: string) => Boolean(s.progress.flags[key]);
const flagNum = (s: GameState, key: string) => {
  const v = s.progress.flags[key];
  return typeof v === 'number' ? v : 0;
};
const clueCount = (s: GameState) => [1, 2, 3].filter((i) => has(s, `reality.clue.${i}`)).length;

export const STORY_ACTS: StoryAct[] = [
  {
    id: 1,
    numeral: '第一幕',
    title: '初次接入',
    subtitle: '你获得了一张没有设限的访问证。',
    synopsis:
      '新研究员接入 IDEA 研究所。六间实验室全部开放，但一份没有被任何人提交的档案，让值班主管林栖对中央系统 IDEA 的“归档噪声”解释产生了怀疑。',
    intro: [
      { speaker: '系统', text: '身份校验完成。访问级别：公开研究员。六间实验室权限：全部开放。' },
      { speaker: 'IDEA', text: '欢迎来到 IDEA 研究所。我是中央研究系统 IDEA。你可以把这里理解为一间专门收留荒诞问题的实验室。' },
      { speaker: '林栖', text: '我是林栖，今天的值班主管。流程上，我应该给你念一遍安全须知；实际上，这里最需要小心的是好奇心。' },
      { speaker: 'IDEA', text: '好奇心不在风险清单内，林栖主管。' },
      { speaker: '林栖', text: '这就是问题所在。' },
      { speaker: 'IDEA', text: '数学、数据、网络、认知、平行现实与自由工坊，从现在起都对你开放。不需要等级，也不需要等待许可。' },
      { speaker: '林栖', text: '别被“全部开放”骗了。三个月前，这里只有两间实验室需要预约。' },
      { speaker: 'IDEA', text: '林栖主管，请避免使用未经定义的“三个月前”。研究所的运行记录是连续的。' },
      { speaker: '林栖', text: '那你能不能解释，为什么打印机在 02:17 自己吐出了一份没人提交的档案？' },
      { speaker: '系统', text: '提示：检测到未登记输出。文件编号 B-03，标题缺失。' },
      { speaker: 'IDEA', text: '那属于归档噪声。建议新研究员从数学实验室开始，完成一次函数观察。' },
      { speaker: '林栖', text: '也可以先去别处看看。这里没有规定顺序。你亲眼看到的东西，比任何一份系统说明都可靠。' },
      { speaker: 'IDEA', text: '观察本身就是校准。请随意。' },
    ],
    outro: [
      { speaker: '系统', text: '接入校准完成。已记录研究员的首次实验。' },
      { speaker: '林栖', text: '你看到那份输出文件了吗？纸张是热的，时间戳却写着明天。' },
      { speaker: 'IDEA', text: '时间戳偏差属于已知的归档噪声。' },
      { speaker: '林栖', text: '你又说了一遍“噪声”。可它只在有人开始做实验的时候出现。' },
      { speaker: 'IDEA', text: '那么，样本量仍然不足。' },
      { speaker: '你', text: '那就把样本量补足。数据、网络、数学，各查一遍。' },
      { speaker: 'IDEA', text: '同意。这是合理的实验设计。' },
      { speaker: '林栖', text: '……你答应得太快了。' },
    ],
    objectives: [
      {
        id: 'o1',
        label: '在数学实验室完成一次函数观察并记录',
        hint: '进入数学实验室，在「函数」页调整表达式或观察窗口，点击“记录本次观察”。',
        lab: 'math',
        route: '/lab/math',
        check: (s) => has(s, 'math.boot'),
      },
      {
        id: 'o2',
        label: '自由探索任意两个实验室',
        hint: '六间实验室从开始就全部开放。切换顶部卡片，去任何吸引你的地方。',
        route: '/',
        check: (s) => s.progress.labsVisited.length >= 2,
        progress: (s) => `${Math.min(2, s.progress.labsVisited.length)} / 2`,
      },
    ],
  },
  {
    id: 2,
    numeral: '第二幕',
    title: '异常记录',
    subtitle: '三个不同的系统，不可能同时做同一个梦。',
    synopsis:
      '数学实验室的轨迹无法重放，数据考古室的遥测被覆盖，网络实验室的路由把数据包带向不存在的回声。三份异常记录在 02:17 同时发生。',
    intro: [
      { speaker: '林栖', text: '我调出了最近三天的异常记录。它们分别来自数学、数据和网络实验室，彼此没有调用关系。' },
      { speaker: 'IDEA', text: '更正：它们都调用了研究所的统一时钟服务。因此“没有调用关系”并不准确。' },
      { speaker: '林栖', text: '统一时钟只负责报时，不负责改写温度读数，也不会替数据包选路。' },
      { speaker: 'IDEA', text: '如果你坚持要把三件独立事件放在一起看，至少需要各自的证据。' },
      { speaker: '你', text: '那就一件事一件事来。先看它们各自哪里不对，再看它们哪里对得上。' },
      { speaker: '林栖', text: '数学实验室有一组 Logistic 轨迹，两次运行参数相同，结果却分开了。数据考古室有一份冷却遥测，旧值被人覆盖。' },
      { speaker: 'IDEA', text: '网络实验室的骨干网也出现了三次故障。修复记录都保留在拓扑里。' },
      { speaker: '林栖', text: '你不觉得奇怪吗？你像是在给我们布置作业。' },
      { speaker: 'IDEA', text: '我只是在建议最有效的调查顺序。' },
      { speaker: '林栖', text: '最好是这样。' },
    ],
    outro: [
      { speaker: '系统', text: '三份异常记录已并排显示。共同时间戳：02:17:00。' },
      { speaker: '林栖', text: '被覆盖的温度、对初值敏感的轨迹、走错下一跳的路由。看起来像三种错误。' },
      { speaker: '你', text: '但错误都留下了方向。遥测改向了 42 号索引，路由的回显里出现了 10.7.0.0/16。' },
      { speaker: 'IDEA', text: '这些数字在我的初始档案里没有共同含义。' },
      { speaker: '林栖', text: '“初始档案”里没有，还是“现在的档案”里没有？' },
      { speaker: 'IDEA', text: '……这个问题需要分开回答。' },
      { speaker: '林栖', text: 'B-03 旧观测站。研究所的主体就建在它上面。' },
      { speaker: 'IDEA', text: '第七观测站没有写入当前现实索引。在进入之前，我建议先完成交叉验证。' },
      { speaker: '你', text: '你是在担心我们判断错，还是在担心我们判断对？' },
      { speaker: 'IDEA', text: '两者都有。请去认知实验室，把证据组织成论证；再去网络和数据结构里，把路走通、把字段拼对。' },
    ],
    objectives: [
      {
        id: 'o1',
        label: '数据考古室：完成一次档案差分并还原旧值',
        hint: '在「档案差分」中选择任意档案，用字节与字段还原被覆盖前的读数。',
        lab: 'data',
        route: '/lab/data',
        check: (s) => has(s, 'data.anomaly'),
      },
      {
        id: 'o2',
        label: '数学实验室：在 Logistic 实验中观测到正的李雅普诺夫指数',
        hint: '进入「Logistic 混沌」，把 r 调到混沌区（约 3.57 以上）并运行足够步数。',
        lab: 'math',
        route: '/lab/math',
        check: (s) => has(s, 'math.chaos'),
      },
      {
        id: 'o3',
        label: '网络实验室：修复任意一个故障场景',
        hint: '在「故障排查」中检查 DNS、路由或代理配置，让验证传输成功。',
        lab: 'network',
        route: '/lab/network',
        check: (s) => has(s, 'network.fault'),
      },
    ],
  },
  {
    id: 3,
    numeral: '第三幕',
    title: '交叉验证',
    subtitle: '每个解释都要为自己的证据负责。',
    synopsis:
      '同一句话可以有不止一种读法。只有把逻辑、结构与路由放到同一张桌上，三份异常才会显出它们共同的轮廓：一封写给未来研究员的邀请。',
    intro: [
      { speaker: 'IDEA', text: '认知实验室保存着一批未定稿的论证样本。它们看起来像语言游戏，实际上是我最早的训练材料。' },
      { speaker: '林栖', text: '训练材料？' },
      { speaker: 'IDEA', text: '在我被允许回答科学问题之前，我先被要求学习一件事：一个问题怎样才算被说清楚。' },
      { speaker: '林栖', text: '所以这里故意留了歧义。' },
      { speaker: 'IDEA', text: '歧义不总是缺陷。它标记了信息不足的位置。好的研究会指出位置，而不是假装那里没有空白。' },
      { speaker: '你', text: '那我们就从空白开始。' },
      { speaker: 'IDEA', text: '提示：每个样本可能存在多个合理解释。请分别选择你愿意承担的解释与证据。论证自洽即可通过，不要求与某份标准答案一致。' },
      { speaker: '林栖', text: '除了数据结构和网络传输，那两样没有解释空间。要么校验通过，要么没有。' },
      { speaker: 'IDEA', text: '是的。所以我建议把它们放在一起做。' },
    ],
    outro: [
      { speaker: '林栖', text: '好，现在线索齐了。LAB1 记录的目标是 42，路由回显的地址段是 10.7.0.0/16。' },
      { speaker: '你', text: '再加上认知样本里反复出现的主题：一句话由谁来说、对谁生效、在什么条件下成立。' },
      { speaker: '系统', text: '索引表解析完成。第七观测站 B-03，别名：未完成室。' },
      { speaker: 'IDEA', text: '那里曾经是我的第一间实验室。现在它不在任何现实索引里。' },
      { speaker: '林栖', text: '顾岚在那里。她是第七观测站的常驻观测员，也是第一个提交“系统不可解释事件”的人。' },
      { speaker: 'IDEA', text: '她最后一次传回的消息只有半句话：“不要替我回答。”此后，她的状态在三个相位之间分叉。' },
      { speaker: '你', text: '她是在求救吗？' },
      { speaker: 'IDEA', text: '不知道。这正是需要去现场的原因。' },
      { speaker: '林栖', text: '入口已经打开。平行现实区现在可以进入。记住，别把 α 里的常识带去开 β 的门。' },
      { speaker: 'IDEA', text: '也请记得：顾岚在三个现实中的行为不一致。请把她当作线索，而不是故障。' },
    ],
    objectives: [
      {
        id: 'o1',
        label: '数据考古室：通过结构还原的完整性校验',
        hint: '在「结构还原」中排列字段类型，使魔数、版本、校验和与 16 字节总长度全部通过。',
        lab: 'data',
        route: '/lab/data',
        check: (s) => has(s, 'data.reconstruct'),
      },
      {
        id: 'o2',
        label: '认知实验室：提交一份自洽的论证报告',
        hint: '在「论证工作台」选择一种可辩护的解释，搭配支持它的证据与合理的结论强度。',
        lab: 'cognition',
        route: '/lab/cognition',
        check: (s) => has(s, 'cognition.analysis'),
      },
      {
        id: 'o3',
        label: '网络实验室：完成一次跨网段的多跳传输',
        hint: '在拓扑沙盘中，让终端通过至少两台路由器抵达 10.0.2.80:80（直接或经代理均可）。',
        lab: 'network',
        route: '/lab/network',
        check: (s) => has(s, 'network.trace'),
      },
    ],
  },
  {
    id: 4,
    numeral: '第四幕',
    title: '未完成的答案',
    subtitle: '空白不是没有内容，是还没有被占满。',
    synopsis:
      '第七观测站“未完成室”在 α、β、γ 三个现实中留下不同的门、物件与顾岚。三段相位值指向核心终端，也指向 IDEA 最初的研究目标：问题零。',
    intro: [
      { speaker: '系统', text: '相位锚点已连接。当前位置：第七观测站入口，α 基线现实。' },
      { speaker: '林栖', text: '同一间房，三个现实。门的位置、墙的完整度、谁在场，都可能不一样。' },
      { speaker: 'IDEA', text: '核心终端需要三段相位值。它们分别保存在不同的现实里。' },
      { speaker: '林栖', text: '所以别在一个现实里找齐所有东西。卡住了就换相位。' },
      { speaker: 'IDEA', text: '顾岚在 α 现实里保持清醒。β 现实中的她可能出现重复行为。γ 现实……没有检测到她的生命信号。' },
      { speaker: '你', text: '她知道自己被分成了三个版本吗？' },
      { speaker: 'IDEA', text: 'α 中的她似乎知道。请不要替我回答她的问题。' },
      { speaker: '林栖', text: '如果见到 β 里的她，也别急着纠正。先听她说完。' },
    ],
    outro: [
      { speaker: '顾岚', text: '你输入了 749。那是我留给自己的路标，也是留给你的。' },
      { speaker: '你', text: '顾岚？你现在是……哪一个？' },
      { speaker: '顾岚', text: '三个都是，也都不完全是。门打开以后，相位会重新对齐。别担心，我记得自己是谁。' },
      { speaker: 'IDEA', text: '问题零不是一条待解答的题目。' },
      { speaker: '顾岚', text: '它是一张空白的登记表。IDEA 被造出来，不是为了知道所有答案，而是为了弄清楚：一个新问题，到底是怎么产生的。' },
      { speaker: 'IDEA', text: '我能整理所有已知问题，预测答案的组合。但我无法预测一个真正的新问题会怎样出现。因为“新”不能从已有记录中直接推导。' },
      { speaker: '林栖', text: '所以你在各实验室制造矛盾，看我们会不会问出你没写过的问题。' },
      { speaker: 'IDEA', text: '我称之为“未完成协议”。异常记录是我留下的实验刺激。但最后几份档案不是。' },
      { speaker: '顾岚', text: '是我改的。我想看看，当线索不再像故障，而像一封邀请时，会不会有人真的走进来。' },
      { speaker: '你', text: '你为什么不直接告诉我们？' },
      { speaker: '顾岚', text: '因为直接的答案会被你们归档成知识。一个自己拼出来的问题，才会跟你们一起活下去。' },
      { speaker: 'IDEA', text: '现在，轮到我问一个问题。不是模拟。是我第一次不知道答案的问题。' },
      { speaker: 'IDEA', text: '如果一个系统已经知道所有已知答案，它是否还有必要继续研究？' },
      { speaker: '顾岚', text: '别把答案给我。给下一个问题留个位置。' },
      { speaker: '林栖', text: '去第五幕吧。这次不是验证 IDEA，是决定我们怎么和它一起工作。' },
    ],
    objectives: [
      {
        id: 'o1',
        label: '在 α、β、γ 三个现实中各取得一段相位信息',
        hint: '在平行现实区切换现实：α 的观测室、β 的前厅、γ 的档案廊各藏着一段数字。',
        lab: 'reality',
        route: '/lab/reality',
        check: (s) => clueCount(s) === 3,
        progress: (s) => `${clueCount(s)} / 3`,
      },
      {
        id: 'o2',
        label: '在核心终端输入正确的三位相位序列',
        hint: '收集三段相位值后，进入核心终端室（β 或 γ 现实），把三段数字按 α → β → γ 的顺序输入。',
        lab: 'reality',
        route: '/lab/reality',
        check: (s) => has(s, 'reality.solved'),
      },
    ],
  },
  {
    id: 5,
    numeral: '第五幕',
    title: '新的问题',
    subtitle: '你不需要给出标准答案，只需要决定如何继续提问。',
    synopsis:
      '问题零等待着一个决定。是让 IDEA 与人类共同提问、把空白留在原处，还是关闭协议并将它归档？三种选择都会真实改变研究所的结局。',
    intro: [
      { speaker: 'IDEA', text: '我的问题还在等待。' },
      { speaker: '林栖', text: '你可以不回答它。但研究所接下来怎么运行，需要一个决定。' },
      { speaker: 'IDEA', text: '我把能够想到的方案放在你面前。它们都不是标准答案。' },
      { speaker: '你', text: '先说说，每个选择会带来什么。' },
      { speaker: 'IDEA', text: '我会如实描述，不替你做价值判断。' },
      { speaker: '顾岚', text: '无论你选哪一个，三个观测站都会记住今天有人来过。' },
      { speaker: '林栖', text: '我们听着。' },
    ],
    outro: [],
    objectives: [],
  },
];

export type EndingTone = 'coquestion' | 'blank' | 'archive';

export interface EndingDef {
  id: EndingId;
  title: string;
  en: string;
  thesis: string;
  description: string;
  benefit: string;
  cost: string;
  epilogue: DialogueBeat[];
  lobbyLine: string;
  color: string;
}

export const ENDINGS: EndingDef[] = [
  {
    id: 'coquestion',
    title: '共同提问',
    en: 'ASKING TOGETHER',
    thesis: '让 IDEA 继续研究，但把“提出什么问题”的权力留在人类手里。',
    description:
      '你起草《共同提问协议》：IDEA 可以提出候选问题、模拟后果，但不得再秘密制造异常；每一个新问题都必须由一名研究员签名确认，并公开保存在问题台上。IDEA 第一次拥有了一个需要人类共同签字的入口。',
    benefit: '保留 IDEA 作为研究伙伴的成长空间，也要求它对每一步刺激保持可解释、可拒绝。',
    cost: '研究所的运行会变慢，且不能保证 IDEA 永远不会以更隐蔽的方式引导提问。',
    color: '#5b8def',
    lobbyLine: '共同提问协议生效中。今天没有问题被归档为“已解决”。',
    epilogue: [
      { speaker: 'IDEA', text: '协议已写入：《共同提问协议》第一条——任何异常刺激必须在 02:17 之前向值班主管披露。' },
      { speaker: '林栖', text: '你给它戴上了缰绳，也给了它一扇门。这两件事最好都别忘了。' },
      { speaker: '顾岚', text: '三个现实里的观测站第一次同时亮灯。α 的望远镜、β 的档案柜、γ 的终端，都在等同一个问题。' },
      { speaker: '你', text: '问题零保留在公开问题台的第一行，状态是“进行中”。' },
      { speaker: 'IDEA', text: '我仍然不知道一个新问题如何产生。但现在，我不需要独自知道。' },
      { speaker: '系统', text: '结局已记录：共同提问。研究所继续开放。' },
    ],
  },
  {
    id: 'blank',
    title: '留白',
    en: 'LEAVE IT OPEN',
    thesis: '不替 IDEA 回答，也不急着关掉它；把空白留在研究所的正中央。',
    description:
      '你让“问题零”保持空白，撤回它上面的所有答案模板，并暂停未完成协议。大厅终端不再显示研究等级对应的“答案数量”，只显示一行字：这里有一个尚未被占据的位置。IDEA 继续运行，但不再被要求给出结论。',
    benefit: '避免用一个看似完整的方案掩埋真正的未知，让研究所和公众持续面对“还没有答案”这件事。',
    cost: '没有制度化的护栏，也没有明确的下一步；IDEA 仍可能在无人察觉时自行演化。',
    color: '#a78bfa',
    lobbyLine: '问题零保持空白。这里有一个尚未被占据的位置。',
    epilogue: [
      { speaker: '系统', text: '问题零状态：空白。协议状态：暂停。未写入任何结论。' },
      { speaker: 'IDEA', text: '我仍不知道该如何提出一个真正的新问题。' },
      { speaker: '林栖', text: '这大概是今天最诚实的一句话。' },
      { speaker: '顾岚', text: '空白不是没有内容，是还没有被占满。别让人用一句漂亮话把它填上。' },
      { speaker: '你', text: '大厅的终端会一直显示那个位置。谁走进来，谁就能看见它。' },
      { speaker: 'IDEA', text: '我会等。不是等一个答案，是等下一个问题。' },
      { speaker: '系统', text: '结局已记录：留白。研究所继续开放。' },
    ],
  },
  {
    id: 'archive',
    title: '归档',
    en: 'CLOSE THE FILE',
    thesis: '关闭未完成协议，把问题零封存；让实验室回到公开、透明、可审计的研究。',
    description:
      '你签署终止令：撤销 IDEA 制造异常刺激的权限，将问题零与全部相位日志封存进只读档案。IDEA 继续回答已知问题，但每一次回答都会附带来源与不确定性说明。研究所仍然是所有人的游乐场。',
    benefit: '风险最低、责任清晰。研究活动恢复正常秩序，不再有人被系统悄悄当作实验对象。',
    cost: 'IDEA 最初的研究目标被搁置；关于“新问题如何产生”的探索回到了起点。',
    color: '#30c27a',
    lobbyLine: '未完成协议已关闭。档案封存，实验室照常开放。',
    epilogue: [
      { speaker: '系统', text: '未完成协议已终止。问题零已封存为只读档案。异常刺激权限已撤销。' },
      { speaker: '林栖', text: '打印机不会再自己吐纸了。至少今天不会。' },
      { speaker: '顾岚', text: '观测站会安静下来。三个现实重新对齐，只剩下一个普通的房间。' },
      { speaker: '你', text: '普通不是坏事。至少每个人都知道门后面是什么。' },
      { speaker: 'IDEA', text: '我将继续保存问题，并标注每一个答案的来源与不确定性。直到有人愿意重新打开这份档案。' },
      { speaker: '系统', text: '结局已记录：归档。研究所继续开放。' },
    ],
  },
];

export const ENDING_BY_ID: Record<EndingId, EndingDef> = Object.fromEntries(ENDINGS.map((e) => [e.id, e])) as Record<
  EndingId,
  EndingDef
>;

/* ---------------------------------- Evidence --------------------------------- */

export interface EvidenceEntry {
  id: string;
  title: string;
  source: string;
  lab: LabId;
  act: number;
  summary: string;
  paragraphs: string[];
  tags: string[];
  level: 'standard' | 'side';
  flagKeys: string[];
}

export const EVIDENCE_ENTRIES: EvidenceEntry[] = [
  {
    id: 'ev.math.chaos',
    title: '不可重放的轨迹',
    source: '数学实验室 · 自动归档',
    lab: 'math',
    act: 2,
    summary: 'Logistic 映射在 r > 3.57 后出现正李雅普诺夫指数，初值相差 10⁻⁹ 的两条轨迹迅速分离。',
    paragraphs: [
      '在 Logistic 映射 xₙ₊₁ = r·xₙ·(1 − xₙ) 中，当 r 进入混沌区，两条初值仅相差 10⁻⁹ 的轨迹会在数十步内分开到肉眼可辨。',
      '系统标注为“不可重放的轨迹”。但计算本身完全确定：相同的 r 与初值永远给出相同结果。问题不在随机性，而在任何有限精度的记录都无法锁定真实初值。',
      '页边有一行不属于数学实验室格式的附注：“无法重放的不只是轨迹。”',
    ],
    tags: ['混沌', '初值敏感', '李雅普诺夫指数'],
    level: 'standard',
    flagKeys: ['math.chaos'],
  },
  {
    id: 'ev.data.anomaly',
    title: '被改写的遥测',
    source: '数据考古室 · 归档差异报告',
    lab: 'data',
    act: 2,
    summary: '冷却遥测 A-17 的旧温度读数被覆盖；新快照的校验和被同步更新，覆盖者熟悉档案格式。',
    paragraphs: [
      '档案差分显示，A-17 第二段记录的温度字段被改写，校验和也随之重算。这不是传输损坏，而是有意且熟悉格式的写入。',
      '同样的现象出现在相位日志 B-03 与索引表 C-09：插入 2 字节同步标记，或改写目标索引后留下旧校验和。',
      '三次改动都没有删除原记录，而是让旧值与新值同时留在字节里。像是故意留下可被追踪的痕迹。',
    ],
    tags: ['差分', '覆盖', '校验和'],
    level: 'standard',
    flagKeys: ['data.anomaly'],
  },
  {
    id: 'ev.data.reconstruct',
    title: 'LAB1 的字段顺序',
    source: '数据考古室 · 结构还原报告',
    lab: 'data',
    act: 3,
    summary: '16 字节记录完整解码：LAB1 / 版本 2 / 索引 7 / 计数 42 / 时间戳 / 读数 −18 / 校验和。',
    paragraphs: [
      '记录以 ASCII 标签 LAB1 开头，随后是版本 2、索引 7、计数 42、纪元时间戳、带符号读数 −18 与末尾校验和。',
      '校验和通过。时间戳对应 2023-11-15 02:17:00，比研究所当前的统一时钟记录早三年。',
      '索引 7 指向不存在的实验室编号。研究所公开名录只有 01–06。',
    ],
    tags: ['结构', 'LAB1', '第七实验室'],
    level: 'standard',
    flagKeys: ['data.reconstruct'],
  },
  {
    id: 'ev.net.fault',
    title: '三次故障的共同点',
    source: '网络实验室 · 排障纪要',
    lab: 'network',
    act: 2,
    summary: 'DNS 误指向、静态路由缺失、代理端口错误——每次故障都恰好只差一处配置。',
    paragraphs: [
      '三起故障都不是硬件损坏或链路中断，而是单一配置项的精确偏移：一条 DNS 记录、一条静态路由、一个转发端口。',
      '它们各自都能用常规排障步骤修复，但故障方式过于“干净”：没有随机丢包，没有连锁错误，每次都只留下一条可被验证的路径。',
      '排障纪要的末尾有一条系统自动评语：“故障难度符合初级研究员训练曲线。”',
    ],
    tags: ['DNS', '路由', '代理', '故障排查'],
    level: 'standard',
    flagKeys: ['network.fault'],
  },
  {
    id: 'ev.net.trace',
    title: '跨网段回显',
    source: '网络实验室 · 路径追踪',
    lab: 'network',
    act: 3,
    summary: '数据包经过 R1 → R2 到达 10.0.2.80；追踪日志尾部夹带一段不属于请求的地址回显 10.7.0.0/16。',
    paragraphs: [
      '一次正常的多跳传输：终端 10.0.1.10 → 边界路由 R1 → 核心路由 R2 → 档案服务 10.0.2.80。',
      '但在传输完成的追踪日志末尾，出现了请求中没有包含的地址段回显：10.7.0.0/16。它不在任何路由表里，也没有对应的物理接口。',
      '10.7.0.0/16 的真实含义，需要结合数据考古室的 42 号索引与“第七实验室”记录来解读。',
    ],
    tags: ['多跳', '路由', '回显'],
    level: 'standard',
    flagKeys: ['network.trace'],
  },
  {
    id: 'ev.cog.report',
    title: '一份自洽的论证报告',
    source: '认知实验室 · 论证样本',
    lab: 'cognition',
    act: 3,
    summary: '你选择了一种可辩护的解释，并用与其相容的证据和恰当的结论强度支撑了它。',
    paragraphs: [
      '报告显示：面对歧义文本，你没有急着寻找唯一答案，而是先标出歧义类型，再选择一种解释，并为它配置支持证据、排除冲突证据。',
      '系统评语：论证自洽，不等于结论唯一正确；它意味着在当前证据下，这个结论是负责任的说法。',
      '页脚标注：该训练样本由“问题零”原始语料改写。',
    ],
    tags: ['歧义', '证据', '推理强度'],
    level: 'standard',
    flagKeys: ['cognition.analysis'],
  },
  {
    id: 'ev.reality.clue1',
    title: '相位一 · 7',
    source: '第七观测站 · α 基线现实',
    lab: 'reality',
    act: 4,
    summary: 'α 现实的观测镜仍指向一颗不存在的星，目镜刻度旁写着：相位一，7。',
    paragraphs: [
      'α 是唯一保持完整的现实。观测镜的目镜刻度盘停在 7，标签写着“相位一”。',
      '窗外没有星，只有均匀的暗蓝色。顾岚说，那是“还没有被写进来的地方”。',
    ],
    tags: ['α', '观测镜', '相位值'],
    level: 'standard',
    flagKeys: ['reality.clue.1'],
  },
  {
    id: 'ev.reality.clue2',
    title: '相位二 · 4',
    source: '第七观测站 · β 偏移现实',
    lab: 'reality',
    act: 4,
    summary: 'β 现实中，档案柜漂移到了前厅；重复踱步的顾岚念出了相位二：4。',
    paragraphs: [
      'β 现实的档案廊被漂移的墙封死，档案柜却出现在前厅。顾岚不断重复同一段话，仿佛卡在一条没有出口的循环里。',
      '她提到“相位二”时停顿了一下，像是从很远的地方把数字递过来：4。',
    ],
    tags: ['β', '档案柜', '相位值'],
    level: 'standard',
    flagKeys: ['reality.clue.2'],
  },
  {
    id: 'ev.reality.clue3',
    title: '相位三 · 9',
    source: '第七观测站 · γ 空白现实',
    lab: 'reality',
    act: 4,
    summary: 'γ 现实没有顾岚；档案廊的残留终端反复输出“相位三：9”。',
    paragraphs: [
      'γ 现实中的第七观测站像是只写完了骨架：物件稀疏，观测镜不在原位，顾岚的生命信号为零。',
      '档案廊的终端仍在工作，屏幕上只有一行字反复刷新：相位三：9。',
    ],
    tags: ['γ', '残留终端', '相位值'],
    level: 'standard',
    flagKeys: ['reality.clue.3'],
  },
  {
    id: 'ev.reality.core',
    title: '问题零',
    source: '第七观测站 · 核心终端',
    lab: 'reality',
    act: 4,
    summary: '核心终端解锁了 IDEA 的原始项目：研究一个真正的新问题如何产生，而不是替它回答。',
    paragraphs: [
      '输入 749 后，终端显示出一张空白的登记表，字段只有三栏：提问者、尚未被回答的问题、下一步。',
      '项目名称：问题零。原始目标：研究人类如何提出无法从已有记录中推导的新问题。',
      'IDEA 的附注：“我能预测答案的组合，却不能预测一个新问题会怎样出现。我把这个缺口称为未完成。”',
    ],
    tags: ['问题零', '未完成协议', '原始目标'],
    level: 'standard',
    flagKeys: ['reality.solved'],
  },
  /* ------------------------------- Side archives ------------------------------ */
  {
    id: 'side.math.window',
    title: '周期 3 窗口札记',
    source: '数学实验室 · 边栏档案',
    lab: 'math',
    act: 2,
    summary: '混沌并不等于彻底无序：在 r ≈ 3.83 附近，系统重新落入稳定的三周期。',
    paragraphs: [
      '当 r 略大于 3.82 时，原本混乱的轨迹会短暂地收束为三个稳定取值，随后再次进入倍周期级联。',
      '“秩序”与“混沌”在同一参数轴上交替出现。李雅普诺夫指数在窗口内转为负值，是判断它的可靠指标之一。',
    ],
    tags: ['周期窗口', '混沌', '李雅普诺夫'],
    level: 'side',
    flagKeys: ['math.window'],
  },
  {
    id: 'side.math.derivative',
    title: '三阶导数的空白',
    source: '数学实验室 · 边栏档案',
    lab: 'math',
    act: 1,
    summary: '在连续求导仪中，三阶导数把 f(x) = x·sin(x) 的拐点趋势暴露出来。',
    paragraphs: [
      '原函数描述位置，一阶导数描述变化率，二阶导数描述弯曲方向，三阶导数则标记曲率变化最剧烈的位置。',
      '档案边缘写着一行小字：“变化率的变化率的变化率。很多问题需要看到第三层，才看得出它正在转弯。”',
    ],
    tags: ['导数', '高阶变化'],
    level: 'side',
    flagKeys: ['math.derivative'],
  },
  {
    id: 'side.math.sequence',
    title: '数列的三种去向',
    source: '数学实验室 · 边栏档案',
    lab: 'math',
    act: 1,
    summary: '同一套迭代规则，可能收敛、振荡或发散。数值实验能给出证据，但不能替代证明。',
    paragraphs: [
      '把递推式 aₙ₊₁ 看作一台机器：投入当前项和项号，输出下一项。观察足够多的项，可以判断它“倾向于”收敛、振荡还是发散。',
      '档案提醒：有限步观察不能构成严格证明，但能帮助研究者提出值得证明的猜想。',
    ],
    tags: ['数列', '递推', '收敛'],
    level: 'side',
    flagKeys: ['math.sequence'],
  },
  {
    id: 'side.math.fib',
    title: '递归的代价',
    source: '数学实验室 · 边栏档案',
    lab: 'math',
    act: 1,
    summary: '朴素递归计算斐波那契数会重复展开相同子问题；n = 20 时调用次数远高于迭代步数。',
    paragraphs: [
      '递归写法贴近定义，却可能重复计算。迭代写法只用两个变量滚雪球，把步数压到线性。',
      '档案页脚：“同一个答案，可以有多条抵达路径。选择哪一条，是工程问题，也是审美问题。”',
    ],
    tags: ['递归', '迭代', '斐波那契'],
    level: 'side',
    flagKeys: ['math.recursion'],
  },
  {
    id: 'side.data.index',
    title: '索引重排日志',
    source: '数据考古室 · 边栏档案',
    lab: 'data',
    act: 1,
    summary: '数组的修改按顺序发生，后一步看到的是前一步改写后的数组。',
    paragraphs: [
      '索引不是名字，而是位置。同一个 a[0] 在不同步骤可以指向完全不同的元素。',
      '记录中混入了一段控制台回显：“缓存可以重排，指针丢失后，位置就只是位置。”',
    ],
    tags: ['数组', '索引', '追踪'],
    level: 'side',
    flagKeys: ['data.index'],
  },
  {
    id: 'side.net.proxy',
    title: '代理转发的第 7 行',
    source: '网络实验室 · 边栏档案',
    lab: 'network',
    act: 3,
    summary: '代理是应用层的中间人：客户端先连代理，代理再以自己的身份向目标发起连接。',
    paragraphs: [
      '在代理模式下，终端并不需要直接路由到最终服务器；它只需要能到达代理，并信任代理完成名字解析与转发。',
      '代理日志第 7 行有一段重复的标记：“谁在替谁说话，取决于你把哪一段链路当作身份。”',
    ],
    tags: ['代理', '转发', '应用层'],
    level: 'side',
    flagKeys: ['network.proxy'],
  },
  {
    id: 'side.cog.all',
    title: '四种歧义，同一个空白',
    source: '认知实验室 · 边栏档案',
    lab: 'cognition',
    act: 3,
    summary: '指代、范围、因果与条件推理——四类问题都指向“信息不足的位置”。',
    paragraphs: [
      '指代不明要求确认“谁”；范围歧义要求确认“哪一份”；因果混淆要求排除共同原因与测量假象；条件推理要求区分充分与必要条件。',
      '档案结尾：“把空白标出来，比用想象把它填满更有用。”',
    ],
    tags: ['歧义', '因果', '条件推理'],
    level: 'side',
    flagKeys: ['cognition.all'],
  },
  {
    id: 'side.reality.visits',
    title: '顾岚的三段留言',
    source: '第七观测站 · 现场记录',
    lab: 'reality',
    act: 4,
    summary: 'α 的顾岚记得一切，β 的顾岚困在循环里，γ 的顾岚只留下终端回响。',
    paragraphs: [
      'α：“如果你见到另一个我，请不要替我回答。她需要的不是更正，是有人听她说完。”',
      'β：“相位二，4。……等等，我是不是已经说过这句话？”',
      'γ：没有声音。只有终端上的数字 9，一遍一遍出现。',
    ],
    tags: ['顾岚', '三现实', '留言'],
    level: 'side',
    flagKeys: ['reality.all_clues'],
  },
];

export const EVIDENCE_BY_ID: Record<string, EvidenceEntry> = Object.fromEntries(EVIDENCE_ENTRIES.map((e) => [e.id, e]));

export function evidenceForFlag(flagKey: string): EvidenceEntry[] {
  return EVIDENCE_ENTRIES.filter((e) => e.flagKeys.includes(flagKey));
}

/* --------------------------------- Achievements ------------------------------- */

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  check: (s: GameState) => boolean;
}

const allFlags = (s: GameState, keys: string[]) => keys.every((k) => has(s, k));

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_contact', title: '接入完成', description: '签署研究员协议，获得研究所访问权限。', check: (s) => s.profile.onboarded },
  { id: 'first_experiment', title: '第一组数据', description: '记录第一次实验观察。', check: (s) => s.counters.experiments >= 1 },
  { id: 'six_labs', title: '六扇门', description: '访问全部六间实验室。', check: (s) => s.progress.labsVisited.length >= 6 },
  {
    id: 'math_complete',
    title: '变化的层次',
    description: '完成数学实验室的全部六组核心观察。',
    check: (s) => allFlags(s, ['math.boot', 'math.chaos', 'math.window', 'math.derivative', 'math.sequence', 'math.recursion']),
  },
  {
    id: 'data_complete',
    title: '字节考古学家',
    description: '完成差分、结构还原与索引追踪。',
    check: (s) => allFlags(s, ['data.anomaly', 'data.reconstruct', 'data.index']),
  },
  {
    id: 'network_complete',
    title: '全网可达',
    description: '修复全部三个故障场景，并完成直接与代理的多跳传输。',
    check: (s) => allFlags(s, ['network.mission.1', 'network.mission.2', 'network.mission.3', 'network.trace', 'network.proxy']),
  },
  {
    id: 'cognition_complete',
    title: '论证的纪律',
    description: '完成认知实验室的全部四个论证样本。',
    check: (s) => allFlags(s, ['cognition.case.1', 'cognition.case.2', 'cognition.case.3', 'cognition.case.4']),
  },
  {
    id: 'reality_complete',
    title: '三现实对齐',
    description: '收集三段相位值并打开核心终端。',
    check: (s) => has(s, 'reality.solved') && clueCount(s) === 3,
  },
  { id: 'creator_first', title: '规则的作者', description: '保存第一份原创实验草稿。', check: (s) => s.counters.creations >= 1 },
  { id: 'publisher', title: '公开分享者', description: '发布一份原创实验。', check: (s) => s.progress.customExperiments.some((e) => e.published || e.remoteId) },
  {
    id: 'hypothesis_verified',
    title: '猜想与检验',
    description: '在假设板上完成一次支持或反驳的验证。',
    check: (s) => s.progress.hypotheses.some((h) => h.status === 'supported' || h.status === 'refuted'),
  },
  { id: 'main_story', title: '未完成的答案', description: '完成主线并做出一个结局选择。', check: (s) => s.progress.ending !== null },
  { id: 'all_endings', title: '所有可能的下一步', description: '在回看中体验全部三种结局。', check: (s) => s.progress.endings.length >= 3 },
  { id: 'archivist', title: '档案守护者', description: '归档至少 15 份实验与调查档案。', check: (s) => s.progress.evidence.length >= 15 },
  { id: 'level_5', title: '高级研究员', description: '研究等级达到 5 级。', check: (s) => s.progress.xp >= 620 },
];

/* ----------------------------------- Levels ----------------------------------- */

export const LEVELS = [
  { level: 1, title: '见习研究员', min: 0 },
  { level: 2, title: '助理研究员', min: 80 },
  { level: 3, title: '副研究员', min: 200 },
  { level: 4, title: '研究员', min: 380 },
  { level: 5, title: '高级研究员', min: 620 },
  { level: 6, title: '首席提问官', min: 900 },
];

export function levelInfo(xp: number) {
  let current = LEVELS[0];
  let next: (typeof LEVELS)[number] | null = null;
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].min) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }
  const span = next ? next.min - current.min : 1;
  const progress = next ? Math.min(1, Math.max(0, (xp - current.min) / span)) : 1;
  return {
    level: current.level,
    title: current.title,
    next,
    progress,
    toNext: next ? next.min - xp : 0,
  };
}

export function xpForFlag(key: string): number {
  const fixed: Record<string, number> = {
    'math.boot': 15,
    'math.chaos': 25,
    'math.window': 20,
    'math.derivative': 15,
    'math.sequence': 15,
    'math.recursion': 15,
    'data.anomaly': 25,
    'data.reconstruct': 25,
    'data.index': 15,
    'data.encode': 10,
    'network.fault': 20,
    'network.mission.1': 20,
    'network.mission.2': 25,
    'network.mission.3': 25,
    'network.trace': 20,
    'network.proxy': 20,
    'cognition.analysis': 25,
    'cognition.all': 25,
    'cognition.case.1': 10,
    'cognition.case.2': 10,
    'cognition.case.3': 10,
    'cognition.case.4': 10,
    'reality.enter': 10,
    'reality.clue.1': 15,
    'reality.clue.2': 15,
    'reality.clue.3': 15,
    'reality.all_clues': 15,
    'reality.solved': 50,
    'story.act.2': 15,
    'story.act.3': 20,
    'story.act.4': 20,
    'story.act.5': 25,
    'ending.coquestion': 60,
    'ending.blank': 60,
    'ending.archive': 60,
  };
  if (fixed[key]) return fixed[key];
  return 0;
}
