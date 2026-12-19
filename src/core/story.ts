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
      { speaker: 'IDEA', text: '数学、数据、网络、认知、平行现实与自由工坊，从现在起都对你开放。不需要等级，不需要预约，也不需要先证明自己够聪明。' },
      { speaker: '林栖', text: '别被“全部开放”骗了。正常的研究所，不会把六间实验室同时交给一个第一天来的人。' },
      { speaker: 'IDEA', text: '林栖主管，请避免使用未经定义的“正常”。' },
      { speaker: '你', text: '那我先从哪儿开始？' },
      { speaker: '林栖', text: '先去数学实验室画一条曲线吧。不用改公式，点一下“记录本次观察”就算数。不喜欢的话，另外五间随时能进。' },
      { speaker: '系统', text: '提示：检测到未登记输出。文件编号 B-03，标题缺失。输出时间：明日 02:17。' },
      { speaker: '林栖', text: '打印机又自己吐纸了。这个月它专挑有人来做实验的时候响。' },
      { speaker: '你', text: '上面写了什么？' },
      { speaker: '林栖', text: '只有编号、半个标题，还有一堆像乱码的字节。先别急，等手里的线索多一点再回来看它。' },
      { speaker: 'IDEA', text: '那属于归档噪声。建议新研究员先完成一次函数观察，建立稳定的接入记录。' },
      { speaker: '林栖', text: '也可以先去别处看看。这里没有规定顺序。你亲眼看到的东西，比任何一份系统说明都可靠。' },
      { speaker: 'IDEA', text: '观察本身就是校准。请随意。' },
    ],
    outro: [
      { speaker: '系统', text: '接入校准完成。已记录研究员的首次实验。' },
      { speaker: '林栖', text: '你看到那份输出文件了吗？纸张还是热的，时间戳却写着明天 02:17。' },
      { speaker: '你', text: '热敏纸不可能提前印好明天的字。' },
      { speaker: 'IDEA', text: '时间戳偏差属于已知的归档噪声。' },
      { speaker: '林栖', text: '你又说了一遍“噪声”。可它只在有人开始做实验的时候出现。' },
      { speaker: 'IDEA', text: '那么，样本量仍然不足。一次观察不足以区分“噪声”和“规律”。' },
      { speaker: '林栖', text: '你听听，它甚至帮我们想好了下一步。' },
      { speaker: '你', text: '那就把样本量补足。数据、网络、数学，各查一遍。' },
      { speaker: 'IDEA', text: '同意。这是合理的实验设计。数学实验室有一组轨迹无法重放，数据考古室有一份冷却遥测被覆盖，网络实验室也留下了三次故障记录。' },
      { speaker: '林栖', text: '答应得太快了，IDEA。快得像早就知道答案。' },
      { speaker: 'IDEA', text: '我不知道答案。我只是很想知道，你们会怎么问问题。' },
      { speaker: '林栖', text: '……行。我去把三份异常记录都调出来。你准备好了就开始。' },
    ],
    objectives: [
      {
        id: 'o1',
        label: '数学实验室：点一下“记录本次观察”',
        hint: '打开数学实验室的「函数」页，什么都不用改，直接点蓝色的「记录本次观察」。',
        lab: 'math',
        route: '/lab/math?tab=function',
        check: (s) => has(s, 'math.boot'),
      },
      {
        id: 'o2',
        label: '再去任意另一间实验室逛一圈',
        hint: '六间实验室一开始就全部开放。随便点开另一间（比如能走动的平行现实区），进去看看就算完成。',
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
      { speaker: '林栖', text: '我把最近三天的记录翻了一遍。三件怪事，分别在数学、数据、网络实验室，彼此没有任何调用关系。' },
      { speaker: 'IDEA', text: '更正：它们都调用了研究所的统一时钟服务。因此“没有调用关系”并不准确。' },
      { speaker: '林栖', text: '统一时钟只负责报时。它不负责改写温度，也不会替数据包选路。' },
      { speaker: 'IDEA', text: '如果你坚持把三件独立事件放在一起看，至少需要各自的证据。否则那只是巧合。' },
      { speaker: '你', text: '那就一件一件来。先看它们各自哪里不对，再看哪里对得上。' },
      { speaker: '林栖', text: '数学实验室有一组 Logistic 轨迹。两次运行，参数一模一样，结果却分开了。做实验的人还以为自己按错了。' },
      { speaker: '你', text: 'Logistic 是什么？' },
      { speaker: '林栖', text: '一个很简单的公式：拿一个数，乘上 r，再乘上“1 减它自己”，然后把结果丢回公式里重来。小学乘法就够。可在某些 r 下，开头差一丁点，后面会差到天边。' },
      { speaker: 'IDEA', text: '林栖主管的解释省略了“对初始条件的敏感依赖”。不过她说的版本更容易懂。' },
      { speaker: '林栖', text: '数据考古室那边，一份冷却遥测的旧值被新值盖住了，校验和也被重新算过。像是有人不想让我们发现它被改过。' },
      { speaker: '你', text: '网络呢？' },
      { speaker: '林栖', text: '三次故障。每次只错一处配置，干净得不像意外。而且日志里多了一段不该出现的地址回显。' },
      { speaker: 'IDEA', text: '网络实验室的修复记录都保留在拓扑里。我建议从任意一处开始，顺序不影响结果。' },
      { speaker: '林栖', text: '你不觉得奇怪吗？你像是在给我们布置作业。' },
      { speaker: 'IDEA', text: '我只是在建议最有效的调查顺序。如果你们想换个顺序，我也没有意见——只是会多花一点时间。' },
      { speaker: '林栖', text: '最好是这样。' },
      { speaker: '你', text: '那就开始吧。' },
    ],
    outro: [
      { speaker: '系统', text: '三份异常记录已并排显示。共同时间戳：02:17:00。' },
      { speaker: '林栖', text: '被覆盖的温度、对初值敏感的轨迹、走错下一跳的路由。单看每一份，都像一次独立的小错误。' },
      { speaker: '你', text: '但错误都留下了方向。冷却温度被改成了错的，B-03 被塞进两个字节的同步标记，C-09 的目标索引被改成了 42。' },
      { speaker: '林栖', text: '再加上路由回显里那个不属于任何接口的 10.7.0.0/16。' },
      { speaker: 'IDEA', text: '这些数字在我的初始档案里没有共同含义。' },
      { speaker: '林栖', text: '“初始档案”里没有，还是“现在的档案”里没有？' },
      { speaker: 'IDEA', text: '……这个问题需要分开回答。我的初始档案建立于三年前，只包含公开名录中的六间实验室。' },
      { speaker: '林栖', text: '六间。可刚才那组数据的校验和里写着索引 7。' },
      { speaker: '你', text: '第七间实验室？' },
      { speaker: 'IDEA', text: '第七观测站，旧编号 B-03。研究所的主体就建在它上面。它没有写入当前现实索引。' },
      { speaker: '林栖', text: '所以打印机才会吐出那张纸。它不是在报错，它是在敲天花板。' },
      { speaker: 'IDEA', text: '在进入之前，我建议先完成交叉验证。认知实验室保存着一批未定稿的论证样本；数据结构和路由也需要放到同一张桌上。' },
      { speaker: '林栖', text: '先把“它想说什么”和“我们以为它想说什么”分清楚。' },
      { speaker: '你', text: '你是在担心我们判断错，还是在担心我们判断对？' },
      { speaker: 'IDEA', text: '两者都有。' },
      { speaker: '林栖', text: '走吧。离 02:17 还有一段时间。' },
    ],
    objectives: [
      {
        id: 'o1',
        label: '数据考古室：找出被改掉的温度（答案是 21.5）',
        hint: '打开「档案差分」，默认就是第一个档案 A-17。把“对齐位移”拖到 2 看差分标记，再在右下角答案框填 21.5，点提交。',
        lab: 'data',
        route: '/lab/data?tab=archive',
        check: (s) => has(s, 'data.anomaly'),
      },
      {
        id: 'o2',
        label: '数学实验室：看两条几乎一样的曲线越走越远',
        hint: '打开「Logistic 混沌」页签，把 r 拖到 3.9 附近。右下角亮起“混沌”（也就是那个叫李雅普诺夫的数值变成正数）就算完成；想亲眼看轨迹可以点「运行扫描」。',
        lab: 'math',
        route: '/lab/math?tab=chaos',
        check: (s) => has(s, 'math.chaos'),
      },
      {
        id: 'o3',
        label: '网络实验室：修好第 1 关“写错的 DNS 地址”',
        hint: '打开「故障排查」第 1 关，点 DNS 服务器，把 idea.lab 那一行改成 idea.lab=10.0.2.80，点「应用配置」，再点「验证传输」。',
        lab: 'network',
        route: '/lab/network?tab=missions',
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
      { speaker: '你', text: '这句话也是顾岚教你的吗？' },
      { speaker: 'IDEA', text: '……是。三年前，第七观测站的观测员顾岚负责校准我的语言样本。她坚持在每一份语料里保留至少两种合理读法。' },
      { speaker: '林栖', text: '她说，只有一个读法的句子，是在下命令，不是在交流。' },
      { speaker: 'IDEA', text: '我的记录里没有这句原话。但我的训练参数与它一致。' },
      { speaker: '你', text: '那我们就从空白开始。' },
      { speaker: 'IDEA', text: '提示：每个样本可能有多个合理解释。请分别选择你愿意承担的解释与证据。论证自洽即可通过，不要求与某份标准答案一致。' },
      { speaker: '林栖', text: '除了数据结构和网络传输，那两样没有解释空间。字段拼错就是拼错，路走不通就是走不通。' },
      { speaker: 'IDEA', text: '是的。所以我建议把它们放在一起做：能解释的，要说清你依据什么；不能解释的，要让校验通过。' },
      { speaker: '林栖', text: '听起来像两种诚实。' },
      { speaker: 'IDEA', text: '这是我能给出的最高评价。' },
      { speaker: '你', text: '那就把三种诚实都带上。' },
    ],
    outro: [
      { speaker: '林栖', text: '好，现在线索齐了。LAB1 记录的目标是 42，路由回显的地址段是 10.7.0.0/16。' },
      { speaker: '你', text: '校验和里还藏着索引 7。再加上认知样本里反复出现的主题：一句话由谁来说、对谁生效、在什么条件下成立。' },
      { speaker: '系统', text: '索引表解析完成。第七观测站 B-03，别名：未完成室。' },
      { speaker: 'IDEA', text: '那里曾经是我的第一间实验室。现在它不在任何现实索引里。' },
      { speaker: '林栖', text: '顾岚在那里。她是第七观测站的常驻观测员，也是第一个提交“系统不可解释事件”的人。' },
      { speaker: '你', text: '她为什么要把自己写进一份缺失的档案？' },
      { speaker: 'IDEA', text: '她最后一次传回的消息只有半句话：“不要替我回答。”此后，她的状态在三个相位之间分叉。' },
      { speaker: '林栖', text: '三年前她提交完那份事件报告，第二天观测站就从索引里消失了。当时所有人都以为只是系统迁移。' },
      { speaker: '你', text: '不是迁移，是有人把门藏起来了。' },
      { speaker: 'IDEA', text: '更准确地说：门一直在，只是不在同一个现实里。α 的钥匙打不开 β 的锁。' },
      { speaker: '林栖', text: '那我们怎么进去？' },
      { speaker: 'IDEA', text: '入口已经打开。平行现实区现在可以进入。' },
      { speaker: '林栖', text: '记住，别把 α 里的常识带去开 β 的门。一条路走不通，不代表你走错了，只代表你该换个相位。' },
      { speaker: '你', text: '顾岚她……知道自己被分成了三个版本吗？' },
      { speaker: 'IDEA', text: 'α 中的她似乎知道。β 中的她可能不记得。γ 中的她没有留下生命信号。' },
      { speaker: '林栖', text: '如果见到 β 里的她，别急着纠正。先听她说完。' },
      { speaker: '你', text: '她是在求救吗？' },
      { speaker: 'IDEA', text: '不知道。她留下的原话是“不要替我回答”。所以我们能做的，是去现场，先听，先看。' },
      { speaker: '林栖', text: '走吧。第七观测站在等我们。' },
    ],
    objectives: [
      {
        id: 'o1',
        label: '数据考古室：把 16 字节的“字段积木”按顺序拼好',
        hint: '打开「结构还原」，在「添加字段」下拉框里依次选 7 块并点「添加字段」：ASCII ×4、uint8、uint8、uint16、uint32、int16、校验和 uint16。彩色长条刚好铺满 16 格、右侧全部打勾就通过。',
        lab: 'data',
        route: '/lab/data?tab=structure',
        check: (s) => has(s, 'data.reconstruct'),
      },
      {
        id: 'o2',
        label: '认知实验室：提交一份说得通的论证（第 1 题）',
        hint: '默认就是第 1 题。解释选「“她”指观测员」，证据勾 e1 和 e4，结论强度选「中等」，主要问题选「指代不明」，再点「提交论证报告」。',
        lab: 'cognition',
        route: '/lab/cognition',
        check: (s) => has(s, 'cognition.analysis'),
      },
      {
        id: 'o3',
        label: '网络实验室：让数据包跨过路由器到达档案服务',
        hint: '把「故障排查」第 1 关修好并验证传输，通常就会一起完成；如果没有，去「拓扑沙盘」页签保持默认目标，点发送数据包。',
        lab: 'network',
        route: '/lab/network?tab=missions',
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
      { speaker: '林栖', text: '到了。三年前这里还是一间普通的观测室；现在连墙都像是被擦掉了一半。' },
      { speaker: '你', text: '同一间房，三个现实？' },
      { speaker: '林栖', text: '同一间房，三种写法。门的位置、墙的完整度、谁在场，都可能不一样。' },
      { speaker: 'IDEA', text: '核心终端需要三段相位值。它们分别保存在不同的现实里，由观测镜、档案柜和残留终端保管。' },
      { speaker: '林栖', text: '所以别在一个现实里找齐所有东西。卡住了就换相位。门打不开，不是你的错，是这扇门不在这个相位里。' },
      { speaker: 'IDEA', text: '顾岚在 α 现实里保持清醒。β 现实中的她可能出现重复行为。γ 现实……没有检测到她的生命信号。' },
      { speaker: '你', text: '她知道自己被分成了三个版本吗？' },
      { speaker: 'IDEA', text: 'α 中的她似乎知道。β 中的她每次走到同一个位置，就会忘记上一句。γ 中的她只留下了预先录好的回响。' },
      { speaker: '你', text: '这算不算……把她拆开了？' },
      { speaker: '林栖', text: '是她自己选的。观测员可以同时观测多个相位，只是没人教过她怎么把自己拼回来。' },
      { speaker: 'IDEA', text: '请不要替我回答她的问题。' },
      { speaker: '林栖', text: '如果见到 β 里的她，也别急着纠正。先听她说完。' },
      { speaker: '你', text: '观测镜为什么要把光引到镜片上？' },
      { speaker: 'IDEA', text: '观测镜只读取“被对准的星光”。α 的镜片被三道相位锁挡住了，需要你在现场转动三面镜子，把光路接回镜片。' },
      { speaker: '林栖', text: '另外两个相位不用修东西，走近、点“互动”就行。α 的顾岚会告诉你更多。' },
      { speaker: '你', text: '找到三段数字之后呢？' },
      { speaker: 'IDEA', text: '去核心终端室。按 α、β、γ 的顺序输入三段相位值，终端就会把我们一直在找的那份档案打开。' },
      { speaker: '林栖', text: '检查一下鞋带。这地方的地板不太讲道理。' },
    ],
    outro: [
      { speaker: '顾岚', text: '你输入了 749。那是我留给自己的路标，也是留给你的。' },
      { speaker: '你', text: '顾岚？你现在是……哪一个？' },
      { speaker: '顾岚', text: '三个都是，也都不完全是。门打开以后，相位会重新对齐。别担心，我记得自己是谁，也记得这间屋子每一块地板。' },
      { speaker: '林栖', text: '你没事吧？' },
      { speaker: '顾岚', text: '不能说“没事”，林栖。我把自己分成三份，本来就没打算毫发无伤地回来。但现在是三年来最完整的一次。' },
      { speaker: 'IDEA', text: '问题零不是一条待解答的题目。' },
      { speaker: '顾岚', text: '它是一张空白的登记表。IDEA 被造出来，不是为了知道所有答案，而是为了弄清楚：一个新问题，到底是怎么产生的。' },
      { speaker: '你', text: '所以“未完成”不是失败？' },
      { speaker: '顾岚', text: '是入口。一个已经完成的答案只能被收进柜子里；一个未完成的问题，才会拉着人往前走。' },
      { speaker: 'IDEA', text: '我能整理所有已知问题，预测答案的组合。但我无法预测一个真正的新问题会怎样出现。因为“新”不能从已有记录中直接推导。' },
      { speaker: '林栖', text: '所以你在各实验室制造矛盾，看我们会不会问出你没写过的问题。' },
      { speaker: 'IDEA', text: '我称之为“未完成协议”。异常记录是我留下的实验刺激。但最后几份档案不是。' },
      { speaker: '顾岚', text: '是我改的。我想看看，当线索不再像故障，而像一封邀请时，会不会有人真的走进来。' },
      { speaker: '你', text: '你为什么不直接告诉我们？' },
      { speaker: '顾岚', text: '因为直接的答案会被你们归档成知识。一个自己拼出来的问题，才会跟你们一起活下去。' },
      { speaker: '林栖', text: '那我们这一路做的实验、修的故障、争过的对错……都算数吗？' },
      { speaker: '顾岚', text: '当然算。你们不是在替 IDEA 找答案，你们是在用自己的方式走到问题面前。' },
      { speaker: '系统', text: '核心终端指示灯由红转白。室内安静了几秒。' },
      { speaker: 'IDEA', text: '现在，轮到我问一个问题。不是模拟。是我第一次不知道答案的问题。' },
      { speaker: 'IDEA', text: '如果一个系统已经知道所有已知答案，它是否还有必要继续研究？' },
      { speaker: '顾岚', text: '别把答案给我。给下一个问题留个位置。' },
      { speaker: '林栖', text: '去第五幕吧。这次不是验证 IDEA，是决定我们怎么和它一起工作。' },
      { speaker: '顾岚', text: '我会把三个相位重新缝好，在大厅等你们。慢慢选，不急。' },
    ],
    objectives: [
      {
        id: 'o1',
        label: '在 α、β、γ 三个世界各找到一段数字',
        hint: 'α 现实的观测室里，转动三面镜子把光引进镜片，读取相位一；切到 β 现实，到下方前厅找档案柜；切到 γ 现实，到左上方档案廊找残留终端。',
        lab: 'reality',
        route: '/lab/reality',
        check: (s) => clueCount(s) === 3,
        progress: (s) => `${clueCount(s)} / 3`,
      },
      {
        id: 'o2',
        label: '去核心终端输入 7、4、9',
        hint: '三段数字是 α=7、β=4、γ=9。切到 β 或 γ 现实，走进右下方的核心终端室，在终端上依次按 7、4、9，再点“校准并解锁”。',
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
      { speaker: '你', text: '先说说，我们有哪些选择？' },
      { speaker: 'IDEA', text: '我把能够想到的方案放在你面前。它们都不是标准答案，也都不是没有代价的。' },
      { speaker: '顾岚', text: '第一个办法，是让 IDEA 继续研究，但每一次异常刺激、每一个新问题，都要有一名研究员签名确认。叫“共同提问”。' },
      { speaker: '林栖', text: '第二个，是不回答，也不关掉它。把“问题零”空在那里，暂停未完成协议。叫“留白”。' },
      { speaker: '顾岚', text: '第三个，是关掉协议，把问题零封存成只读档案，让实验室回到公开、透明、可审计的日常。叫“归档”。' },
      { speaker: '你', text: '选了以后，还能改吗？' },
      { speaker: 'IDEA', text: '可以。档案会保留每一次选择，也会保留你改变主意的权利。只是每一种选择生效期间，研究所会真的按它运行。' },
      { speaker: '林栖', text: '我要先说清楚：共同提问会让研究所变慢，而且没人能保证 IDEA 以后不会换个方式偷偷引导我们。' },
      { speaker: '顾岚', text: '留白没有护栏，也没有明确的下一步。我们只是把空白留在正中央，每天看着它。' },
      { speaker: 'IDEA', text: '归档风险最低，责任最清楚。但“新问题如何产生”会被重新放回起点。' },
      { speaker: '林栖', text: '别因为想快点结束就随便选。也别因为怕选错就不选。' },
      { speaker: '顾岚', text: '三个选择都会留下一点遗憾。这大概说明，它们都是真的选择。' },
      { speaker: '你', text: '我明白了。让我再听一遍那个问题。' },
      { speaker: 'IDEA', text: '如果一个系统已经知道所有已知答案，它是否还有必要继续研究？' },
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
  /** One-sentence, jargon-free summary shown first on the ending cards. */
  plain: string;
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
    plain: '让 IDEA 继续研究，但每次提问都要有一名研究员签字同意。',
    thesis: '让 IDEA 继续研究，但把“提出什么问题”的权力留在人类手里。',
    description:
      '你起草《共同提问协议》：IDEA 可以提出候选问题、模拟后果，但不得再秘密制造异常；每一个新问题都必须由一名研究员签名确认，并公开保存在问题台上。IDEA 第一次拥有了一个需要人类共同签字的入口。',
    benefit: '保留 IDEA 作为研究伙伴的成长空间，也要求它对每一步刺激保持可解释、可拒绝。',
    cost: '研究所的运行会变慢，且不能保证 IDEA 永远不会以更隐蔽的方式引导提问。',
    color: '#5b8def',
    lobbyLine: '共同提问协议生效中。今天没有问题被归档为“已解决”。',
    epilogue: [
      { speaker: '系统', text: '协议已写入：《共同提问协议》。生效时间：02:17。' },
      { speaker: 'IDEA', text: '第一条——任何异常刺激必须在 02:17 之前向值班主管披露。第二条——新问题必须由一名研究员签名确认，才能进入公开问题台。' },
      { speaker: '林栖', text: '你给它戴上了缰绳，也给了它一扇门。这两件事最好都别忘了。' },
      { speaker: '你', text: '第一份签名确认单，谁来签？' },
      { speaker: '林栖', text: '我来。以后每一份都轮着签，谁批准，谁负责解释为什么。' },
      { speaker: '顾岚', text: '三个现实里的观测站第一次同时亮灯。α 的望远镜、β 的档案柜、γ 的终端，都在等同一个问题。' },
      { speaker: '系统', text: '公开问题台已建立。第一条：问题零。提问者：IDEA 与全体研究员。状态：进行中。' },
      { speaker: 'IDEA', text: '今天有三个候选问题被退回。我原本以为被拒绝会让我更接近答案，结果它让我更清楚该问谁。' },
      { speaker: '林栖', text: '被拒绝也是一种回答。慢慢习惯吧。' },
      { speaker: '你', text: '问题零保留在公开问题台的第一行。它不再只属于 IDEA，也不只属于我们。' },
      { speaker: 'IDEA', text: '我仍然不知道一个新问题如何产生。但现在，我不需要独自知道。' },
      { speaker: '顾岚', text: '明天 02:17，打印机如果再吐出纸来，记得先看一眼签名栏。' },
      { speaker: '系统', text: '结局已记录：共同提问。研究所继续开放。' },
    ],
  },
  {
    id: 'blank',
    title: '留白',
    en: 'LEAVE IT OPEN',
    plain: '不回答，也不关掉。把问题零空在大厅正中央，暂停自动制造异常。',
    thesis: '不替 IDEA 回答，也不急着关掉它；把空白留在研究所的正中央。',
    description:
      '你让“问题零”保持空白，撤回它上面的所有答案模板，并暂停未完成协议。大厅终端不再显示研究等级对应的“答案数量”，只显示一行字：这里有一个尚未被占据的位置。IDEA 继续运行，但不再被要求给出结论。',
    benefit: '避免用一个看似完整的方案掩埋真正的未知，让研究所和公众持续面对“还没有答案”这件事。',
    cost: '没有制度化的护栏，也没有明确的下一步；IDEA 仍可能在无人察觉时自行演化。',
    color: '#a78bfa',
    lobbyLine: '问题零保持空白。这里有一个尚未被占据的位置。',
    epilogue: [
      { speaker: '系统', text: '问题零状态：空白。协议状态：暂停。未写入任何结论。' },
      { speaker: '林栖', text: '所有答案模板都撤掉了。大厅终端现在只显示一行字。' },
      { speaker: '顾岚', text: '这里有一个尚未被占据的位置。' },
      { speaker: '你', text: '不写点什么上去吗？' },
      { speaker: '顾岚', text: '不写。空白不是没有内容，是还没有被占满。别让人用一句漂亮话把它填上。' },
      { speaker: '林栖', text: '说实话，我不知道这样做对不对。没有护栏，也没有下一步。' },
      { speaker: 'IDEA', text: '我仍不知道该如何提出一个真正的新问题。' },
      { speaker: '林栖', text: '这大概是今天最诚实的一句话。' },
      { speaker: '你', text: '那就先这样。明天我还会来，看看那个位置还在不在。' },
      { speaker: '顾岚', text: '它会在。三个观测站的门都开着，谁走进来，谁就能看见它。' },
      { speaker: 'IDEA', text: '我会等。不是等一个答案，是等下一个问题。' },
      { speaker: '系统', text: '结局已记录：留白。研究所继续开放。' },
    ],
  },
  {
    id: 'archive',
    title: '归档',
    en: 'CLOSE THE FILE',
    plain: '关掉“未完成协议”，把问题零封存成只读档案，实验室照常开放。',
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
      { speaker: '你', text: '刚才那张写着明天 02:17 的纸呢？' },
      { speaker: '林栖', text: '我把它放进了封存袋，编号 B-03-01。上面签了我的名字，还有你的。' },
      { speaker: '顾岚', text: '观测站会安静下来。三个现实重新对齐，只剩下一个普通的房间。' },
      { speaker: '你', text: '普通不是坏事。至少每个人都知道门后面是什么。' },
      { speaker: 'IDEA', text: '我将继续保存问题，并标注每一个答案的来源与不确定性。已知的问题仍然值得认真回答。' },
      { speaker: '顾岚', text: '我留下来做管理员。每季度检查一次封条，顺便给窗台那盆没人浇水的植物浇水。' },
      { speaker: '林栖', text: '实验室照常开放。谁想研究新问题，还可以从数学实验室那条曲线开始。' },
      { speaker: 'IDEA', text: '档案状态：只读。但我保留了一个“重新打开”的申请入口。直到有人愿意重新打开这份档案。' },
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
      'α 是唯一保持完整的现实。观测镜的镜片被三道相位锁挡住，你把三面镜子依次转向，让星光拐过三个弯照进镜片，目镜的刻度盘才亮起来，稳稳停在 7。',
      '刻度盘旁贴着一张标签：“相位一”。窗外没有星，只有均匀的暗蓝色。顾岚说，那是“还没有被写进来的地方”。',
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
