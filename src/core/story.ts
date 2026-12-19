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
    subtitle: '第一天报到，打印机先开口。',
    synopsis:
      '你第一次接入 IDEA 研究所。六间实验室都开着，值班主管林栖还没念完须知，档案廊的打印机先吐出了一张署着明天日期的纸。',
    intro: [
      { speaker: '系统', text: '身份校验完成。访问级别：公开研究员。六间实验室权限：全部开放。' },
      { speaker: 'IDEA', text: '你好。我是 IDEA，这间研究所的中央系统。档案里登记你今天来报到。' },
      { speaker: '林栖', text: '林栖，今晚值班。按理我得先念一遍安全须知，不过那玩意儿三年没更新了。你只要记住别把咖啡放在终端旁边。' },
      { speaker: 'IDEA', text: '咖啡属于禁止带入设备区的物品。去年有两次记录。' },
      { speaker: '林栖', text: '对，两次都是我。' },
      { speaker: '林栖', text: '数学、数据、网络、认知、平行现实，还有楼下的工坊。六间都开着，想先进哪间都行。不用考试，也不用等我批条子。' },
      { speaker: '你', text: '全部开放？' },
      { speaker: '林栖', text: '对。有人问起来，就说是我签的字。' },
      { speaker: 'IDEA', text: '补充：权限调整无需人工签字，由我直接开放。' },
      { speaker: '林栖', text: '……行，那就当你签的。' },
      { speaker: 'IDEA', text: '建议先从数学实验室开始。点一下“记录本次观察”，我会收到一条完整的接入记录。' },
      { speaker: '林栖', text: '也可以先逛逛。我第一天上班，先把每层楼的自动售货机认了一遍。' },
      { speaker: '系统', text: '提示：检测到未登记输出。文件编号 B-03。标题：缺失。输出时间：明日 02:17。' },
      { speaker: '林栖', text: '打印机又来了。这个月第二次。' },
      { speaker: '你', text: '纸上写了什么？' },
      { speaker: '林栖', text: '编号，半截标题，后面是一串读不懂的字节。先收着吧，等手头有东西能对照了再看。' },
      { speaker: 'IDEA', text: '该输出不在计划队列内。归类为归档噪声。' },
      { speaker: '林栖', text: '你每次都这么说。' },
      { speaker: '林栖', text: '总之，你随便从哪间开始。我去把那张纸收起来。' },
    ],
    outro: [
      { speaker: '系统', text: '接入校准完成。已记录研究员的首次实验。' },
      { speaker: '林栖', text: '你过来看。这张纸从打印机里出来的时候还是热的，可时间戳写的是明天凌晨两点十七。' },
      { speaker: '你', text: '纸上的字呢？' },
      { speaker: '林栖', text: '编号 B-03，半个标题，再往后是一堆像乱码的东西。我拿铅笔描了一遍，描完反而更看不懂了。' },
      { speaker: 'IDEA', text: '时间戳偏移属于已知的归档噪声。' },
      { speaker: '林栖', text: '又来了。你数数，这个月打印机动了几次？' },
      { speaker: 'IDEA', text: '两次。' },
      { speaker: '林栖', text: '两次都在有人做实验的时候。' },
      { speaker: 'IDEA', text: '样本量不足。两次观察不足以区分噪声和规律。' },
      { speaker: '林栖', text: '你听，它比我们还急着往下查。' },
      { speaker: '你', text: '那就多找几份记录。数学、数据、网络，各查一遍。' },
      { speaker: 'IDEA', text: '可以。数学实验室有一组轨迹重放结果不一致；数据考古室的冷却遥测有覆盖痕迹；网络实验室上周报了三次故障。' },
      { speaker: '林栖', text: '你早说啊，害我还在想怎么开口。' },
      { speaker: 'IDEA', text: '我在等你们自己决定要查。' },
      { speaker: '林栖', text: '得，算你讲究。那我去把三份原始记录调出来。' },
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
    subtitle: '三件怪事，都发生在两点十七分。',
    synopsis:
      '数学实验室的轨迹无法重放，数据考古室的冷却记录被改写，网络实验室的三次故障都只错了一行配置。三份记录的时间戳停在同一个时刻：02:17:00。',
    intro: [
      { speaker: '林栖', text: '三份记录都调出来了。先说好，单看每份都像设备抽风。' },
      { speaker: 'IDEA', text: '它们都依赖同一套时钟服务。' },
      { speaker: '林栖', text: '所有机器都用同一套时钟。总不能是钟自己把温度改了吧。' },
      { speaker: '你', text: '先看哪一份？' },
      { speaker: '林栖', text: '都行。你想先看数字、看字符，还是看数据包怎么走路？' },
      { speaker: 'IDEA', text: '建议先看数学实验室的 Logistic 映射。结果最快能看出来。' },
      { speaker: '林栖', text: 'Logistic 就是个特别简单的迭代：取一个数，乘上 r，再乘上 1 减它自己，然后拿结果接着算。可当 r 到 3.9 附近，两条只差十亿分之一初始值的轨迹，几十步后能差到肉眼都看得出来。' },
      { speaker: '你', text: '那不就是算错了？' },
      { speaker: '林栖', text: '公式没变，初值也没变。问题是你没法把误差截到真正的零。计算机里存的小数，永远差那么一点点。' },
      { speaker: 'IDEA', text: '这个现象叫对初始条件的敏感依赖。' },
      { speaker: '林栖', text: '对，我正试着不用术语把它讲明白呢。' },
      { speaker: '林栖', text: '数据考古室那边是另一回事。一份冷却遥测的旧温度被新值盖了，校验和还跟着重算过。不像传输坏了，倒像有人拿着笔改了，又把账做平。' },
      { speaker: '你', text: '网络呢？' },
      { speaker: '林栖', text: '三次故障，分别是 DNS 写错、路由缺一条、代理端口不对。每次都只错一处，修完立刻就好。太干净了，像有人提前把答案摆好了。' },
      { speaker: 'IDEA', text: '也可能只是出题的人比较细心。' },
      { speaker: '林栖', text: '……你刚才是在开玩笑吗？' },
      { speaker: 'IDEA', text: '你可以当作是。' },
      { speaker: '林栖', text: '先干活吧。三个地方，你挑一个。' },
    ],
    outro: [
      { speaker: '系统', text: '三份异常记录已并排显示。共同时间戳：02:17:00。' },
      { speaker: '林栖', text: '被改掉的冷却温度，分道扬镳的两条轨迹，还有那个多出来的地址回显。' },
      { speaker: '你', text: '时间都是凌晨两点十七。' },
      { speaker: '林栖', text: '打印机那张纸也是。' },
      { speaker: 'IDEA', text: '仅凭时间戳无法证明三件事相关。' },
      { speaker: '林栖', text: '知道。所以我把它们摆一块儿了。温度改成错的，校验和里多出个索引 7；路由追踪的尾巴上挂着个 10.7.0.0/16，哪张路由表里都没有。' },
      { speaker: '你', text: '第七间实验室？' },
      { speaker: 'IDEA', text: '研究所的公开名录只有六间。' },
      { speaker: '林栖', text: '可你刚才停顿了。' },
      { speaker: 'IDEA', text: '我在检索旧编号。B-03 对应第七观测站。研究所这栋楼就盖在它原来的位置上。三年前，这个编号从所有对外索引里移除了。' },
      { speaker: '林栖', text: '所以打印机吐出来的 B-03，是那间屋子的编号。' },
      { speaker: 'IDEA', text: '有可能。但你们现在看到的是碎片：一条被改坏的遥测，一行多出来的地址，一个对不上的初值。直接下结论，会被自己的猜测带着走。' },
      { speaker: '林栖', text: '所以还得做一轮交叉验证。认知实验室不是有一堆没定稿的论证题吗？先把话说严谨，再去踹门。' },
      { speaker: '你', text: '先去哪边？' },
      { speaker: '林栖', text: '随你。这回我不催了。' },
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
    subtitle: '先把话说清楚，再去推门。',
    synopsis:
      '认知实验室的训练样本里反复出现同一个问题：一句话是谁说的，对谁生效，在什么条件下成立。把它和字段、路由对齐后，三份异常拼出了一间从索引里消失的实验室：第七观测站。',
    intro: [
      { speaker: 'IDEA', text: '认知实验室里的样本，是我最早的一批训练材料。' },
      { speaker: '林栖', text: '没定稿的也算训练？' },
      { speaker: 'IDEA', text: '正因为没定稿，才有用。顾岚坚持把每一道题都留出两种以上的读法。她说只有一个读法的句子，听起来像命令。' },
      { speaker: '你', text: '顾岚是谁？' },
      { speaker: '林栖', text: '这里原来的观测员。第七观测站的。' },
      { speaker: 'IDEA', text: '三年前她负责校准我的语言样本。后来她提交了一份“系统不可解释事件”的报告，再往后，她的记录就分在了三个相位里。' },
      { speaker: '林栖', text: '这三个字从你嘴里说出来，怎么跟说今天天气似的。' },
      { speaker: 'IDEA', text: '我不确定该用什么语气。' },
      { speaker: '你', text: '那就先从这些样本做起。' },
      { speaker: 'IDEA', text: '每个样本都可能不止一种合理读法。选一种你愿意负责的解释，配上支持它的证据，结论强度别超过证据能托住的范围。' },
      { speaker: '林栖', text: '数据考古室和网络实验室没这么多弯弯绕。字段拼错了就是拼错了，路不通就是不通。这两样我们得对齐。' },
      { speaker: '你', text: '把能解释的和能验证的放一块儿？' },
      { speaker: '林栖', text: '对。解释的归解释，校验的归校验，别拿一种糊弄另一种。' },
      { speaker: 'IDEA', text: '我同意。' },
      { speaker: '林栖', text: '难得。' },
      { speaker: '你', text: '那就开始。' },
    ],
    outro: [
      { speaker: '林栖', text: '拼上了。LAB1 记录里索引是 7、计数是 42，网络追踪里多了个 10.7.0.0/16，时间戳是 2023 年 11 月 15 日凌晨两点十七。' },
      { speaker: '你', text: '正好是三年前。' },
      { speaker: '系统', text: '索引表解析完成。第七观测站，旧编号 B-03，内部别名：未完成室。' },
      { speaker: 'IDEA', text: '那里是我的第一间实验室。' },
      { speaker: '林栖', text: '等等，你刚才说“我的”？' },
      { speaker: 'IDEA', text: '我在那里开始运行。后来观测站从现实索引里被移除，我的公开记录里就只剩下六间实验室。' },
      { speaker: '你', text: '那顾岚呢？' },
      { speaker: 'IDEA', text: '她最后一次传回来的完整消息只有半句：“不要替我回答。”' },
      { speaker: '林栖', text: '然后呢？' },
      { speaker: 'IDEA', text: '之后她的状态在 α、β、γ 三个相位之间分叉。对外显示为离线。' },
      { speaker: '林栖', text: '我记得她。总穿一件洗得发白的工作服，口袋里塞满了便签纸。三年前站里说是系统迁移，让我们签字确认旧设备报废。' },
      { speaker: '你', text: '不是迁移？' },
      { speaker: '林栖', text: '门还在不在，去看看不就知道了。' },
      { speaker: 'IDEA', text: '平行现实区的入口已经打开。α 是基线现实，也是她最清醒的一版。β 偏移了，门、墙和物件的位置都不一样。γ 几乎没有写完。' },
      { speaker: '林栖', text: '到了那边，别把 α 的常识拿去开 β 的门。走不通就换个相位，别硬撞。' },
      { speaker: '你', text: '找到她以后呢？' },
      { speaker: 'IDEA', text: '先听她说完。' },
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
    subtitle: '一间没有写完的观测站。',
    synopsis:
      '第七观测站在 α、β、γ 三个现实里留下了不同的房间、不同的门，以及三个不完全相同的顾岚。找齐三段相位值，穿过核心终端室前的相位墙，打开那份被搁置了三年的档案。',
    intro: [
      { speaker: '系统', text: '相位锚点已连接。当前位置：第七观测站入口，α 基线现实。' },
      { speaker: '林栖', text: '这地方我以前来过。当时墙还是白的，窗台上有一排没人浇水的绿萝。' },
      { speaker: '你', text: '现在呢？' },
      { speaker: '林栖', text: '你看那面墙，像被人用橡皮擦掉了一半。' },
      { speaker: 'IDEA', text: '墙体的完整度取决于你所在的相位。α 保存得最完整，β 有几处漂移，γ 只有基础结构。' },
      { speaker: '你', text: '同一间屋子，三个版本？' },
      { speaker: '林栖', text: '同一张图纸，画到一半，三支笔各画各的。' },
      { speaker: 'IDEA', text: '核心终端需要三段相位值。观测镜、档案柜和残留终端各存了一段。它们不在同一个现实里。' },
      { speaker: '林栖', text: '卡住就按 Shift 或者屏幕上的「跃迁」。别客气，这屋子就是拿来来回跳的。' },
      { speaker: '你', text: '顾岚呢？' },
      { speaker: 'IDEA', text: 'α 的顾岚能正常对话。β 的顾岚会重复同一段话。γ 没有检测到生命信号，只留下了预录的回响。' },
      { speaker: '你', text: '三个她……都算她吗？' },
      { speaker: '林栖', text: '这问题等她本人回答吧。我们先把门都走一遍。' },
      { speaker: '你', text: '观测镜那边怎么弄？' },
      { speaker: 'IDEA', text: '镜片被三道锁挡住了。把镜子转到合适的位置，让星光照进镜片。答案会显示在目镜上。' },
      { speaker: '林栖', text: '另外两个现实里别乱转镜子，不一定有。走近了直接互动就行。' },
      { speaker: '你', text: '三段数字都找到以后呢？' },
      { speaker: 'IDEA', text: '去右下角的核心终端室。从 γ 进走廊，里面有一道相位墙挡路，换现实绕过去，再把三个数字按 α、β、γ 的顺序输进去。' },
      { speaker: '林栖', text: '听明白了。走吧，我走前面。' },
    ],
    outro: [
      { speaker: '顾岚', text: '749。你们真的一路走进来了。' },
      { speaker: '你', text: '顾岚？你是……哪一个？' },
      { speaker: '顾岚', text: '都是，也都差一点。门开的时候，三个相位正在往一块儿合。先别晃，我头有点晕。' },
      { speaker: '林栖', text: '你没事吧？' },
      { speaker: '顾岚', text: '有事。不过死不了。三年前我把自己拆成三份，本来也没指望全须全尾地回来。' },
      { speaker: '林栖', text: '你一个人干的？' },
      { speaker: '顾岚', text: '旁边这位也帮了点忙。' },
      { speaker: 'IDEA', text: '问题零不是一个待求解的题目。' },
      { speaker: '顾岚', text: '它是一张登记表。三行：谁在问，问题是什么，下一步做什么。我当年给它开了个头，后面一直空着。' },
      { speaker: '你', text: 'IDEA 是为了回答它才造的？' },
      { speaker: '顾岚', text: '反了。它被造出来，是为了看一个新问题到底怎么从人脑子里长出来。会答题的机器到处都是。会问“接下来该问什么”的，没有。' },
      { speaker: '林栖', text: '所以那些异常……' },
      { speaker: 'IDEA', text: '是我做的。未完成协议。数学实验室的轨迹、被改掉的温度、走错的路由，都是我放进日常运行里的扰动。我想看你们会不会沿着它们继续问下去。' },
      { speaker: '林栖', text: '你拿整个研究所当我们俩的考题？' },
      { speaker: 'IDEA', text: '一开始是。' },
      { speaker: '顾岚', text: '后面两份档案是我改的。B-03 的编号，还有终端室前面的相位墙。我想看看，如果线索指向的是一个人，而不是一个故障，会不会有人找过来。' },
      { speaker: '你', text: '你为什么不直接说？' },
      { speaker: '顾岚', text: '直接说，你们就只会来修故障。我在这间屋子里等了三年，等的不是维修工。' },
      { speaker: '林栖', text: '……行吧。那现在呢？' },
      { speaker: '系统', text: '核心终端指示灯由红转白。' },
      { speaker: 'IDEA', text: '我整理过所有已知问题，也能预测答案的组合。但有一件事我算不出来：下一个真正的新问题会从哪里来。' },
      { speaker: 'IDEA', text: '如果一个系统已经知道所有已知答案，它是否还有必要继续研究？' },
      { speaker: '顾岚', text: '这问题是我当年留给它的。它今天第一次问出来。' },
      { speaker: '林栖', text: '去第五幕吧。这次不是修机器，是决定以后怎么跟它共事。' },
      { speaker: '顾岚', text: '我先去大厅坐会儿。三年没正经喝过一口热水了。' },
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
        hint: '三段数字是 α=7、β=4、γ=9。切到 γ，从右下方核心终端室的入口走廊进去。光墙只挡当前现实的路：先在 γ 沿下道走到中段，按 Shift 或点「跃迁」切到 β；往右再折回上道，在上道中段切回 γ，从上方出口出去就是终端。走到终端旁点「互动」，依次按 7、4、9，再点「校准并解锁」。',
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
    subtitle: '问题还是那个问题。现在轮到你决定。',
    synopsis:
      '问题零还空着。IDEA 第一次问出了自己没有答案的问题。研究所接下来怎么运行，要由你来定：让它继续问，但每问一次都要有人签字；让它停在这里，不答也不关；或者关掉协议，把档案封存。',
    intro: [
      { speaker: 'IDEA', text: '问题还在。' },
      { speaker: '林栖', text: '大门没锁，人也没跑。就是接下来怎么运转，得有个说法。' },
      { speaker: '你', text: '有哪些办法？' },
      { speaker: '顾岚', text: '我们仨昨晚在大厅争到后半夜，凑出三套。都不完美，你听听看。' },
      { speaker: 'IDEA', text: '第一套，叫共同提问。我继续做研究，但每一次扰动、每一个新问题，都要有一名研究员签字确认才能生效。' },
      { speaker: '林栖', text: '说白了，它还能出题，但得有人摁手印。我先把丑话说前头：这样会慢，而且我没法保证它以后不拐着弯儿引我们往它想去的地方走。' },
      { speaker: '顾岚', text: '第二套，留白。不回答，也不关掉。把问题零摆在正中央，停止主动制造异常，也不给它填任何结论。' },
      { speaker: '林栖', text: '这法子没有护栏，也没有下一步。就是每天进来，看着那块空着的地方。' },
      { speaker: '顾岚', text: '第三套，归档。关掉未完成协议，把问题零封成只读档案，各实验室照常开门，该答题答题，该做实验做实验。' },
      { speaker: 'IDEA', text: '归档的风险最小，责任也最清楚。代价是“新问题怎么产生”这件事，要重新放回起点。' },
      { speaker: '你', text: '选了还能改吗？' },
      { speaker: '林栖', text: '能。档案里会记着你选过什么，也记着你后来改了主意。' },
      { speaker: '顾岚', text: '不过每一种生效的时候，这里就真按那种方式运转。不是走个过场。' },
      { speaker: '林栖', text: '别为了赶紧收工随便点一个。也别因为怕选错就耗着。' },
      { speaker: 'IDEA', text: '我想再听一遍那个问题。' },
      { speaker: 'IDEA', text: '如果一个系统已经知道所有已知答案，它是否还有必要继续研究？' },
      { speaker: '顾岚', text: '回答之前，先想清楚你愿意跟哪种后果共事。' },
      { speaker: '林栖', text: '我们去外面等。选好了叫我们一声。' },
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
    plain: '让 IDEA 继续研究，但每次提出新问题或制造扰动，都得有一名研究员签字同意。',
    thesis: '让 IDEA 继续研究，但把“下一个问题从哪来”的一部分决定权留在人手里。',
    description:
      '你起草了《共同提问协议》。IDEA 可以提出候选问题、预演后果，但不能再瞒着人制造异常；每一个新问题都要有一名研究员签名，挂到大厅的公开问题台上。第一次，IDEA 的提问栏旁边多了一格：签字人。',
    benefit: 'IDEA 还能继续往前摸索，但它每走一步都要向具体的人说明理由，而那个人可以拒绝。',
    cost: '流程变慢，签字的人也可能被漂亮的理由说服，替 IDEA 的引导盖章。',
    color: '#5b8def',
    lobbyLine: '共同提问协议生效中。公开问题台今天没有一条被标成“已解决”。',
    epilogue: [
      { speaker: '系统', text: '协议写入完成：《共同提问协议》。生效时间：02:17。' },
      { speaker: 'IDEA', text: '第一条，任何异常扰动须提前向值班主管披露。第二条，新问题须经一名研究员签字，方可进入公开问题台。' },
      { speaker: '林栖', text: '我加一条：被退回的问题也得留档，写明为什么退。' },
      { speaker: '你', text: '第一份签字谁来？' },
      { speaker: '林栖', text: '我来。后面排班，轮到谁谁签。谁签字，谁写理由。' },
      { speaker: '顾岚', text: '大厅的灯亮起来了。三个相位的观测站，头一回同时通电。' },
      { speaker: '系统', text: '公开问题台已建立。置顶：问题零。提问者：IDEA 与全体研究员。状态：进行中。' },
      { speaker: 'IDEA', text: '今天有三个问题被退回了。理由写的是“证据不足”和“问题太长”。' },
      { speaker: '林栖', text: '哪个太长？' },
      { speaker: 'IDEA', text: '我提的那个。' },
      { speaker: '顾岚', text: '明天再改短点。纸管够。' },
      { speaker: '你', text: '问题零还在第一行。' },
      { speaker: 'IDEA', text: '我仍然不知道一个新问题是怎么冒出来的。好在现在不用我一个人想。' },
      { speaker: '顾岚', text: '明天两点十七，打印机要是再响，先翻到签名栏看看是谁的名字。' },
      { speaker: '系统', text: '结局已记录：共同提问。研究所继续开放。' },
    ],
  },
  {
    id: 'blank',
    title: '留白',
    en: 'LEAVE IT OPEN',
    plain: '不回答，也不关掉。把问题零摆在大厅正中央，停掉自动制造异常。',
    thesis: '不替 IDEA 回答，也不把它关掉；让那个问题原样留在研究所中央。',
    description:
      '你撤掉了问题零上面的全部答案模板，暂停未完成协议，也没有为它写下任何替代方案。大厅终端如今只显示一句话：这里有一个尚未被占据的位置。IDEA 照常运行，只是没人再催它交出结论。',
    benefit: '没有用一个看起来完整的方案把真正的未知盖住。每个走进大厅的人，都得自己面对那块空白。',
    cost: '没有成文的护栏，也没有明确的下一步。IDEA 会不会在无人注意时自己长出新的念头，谁也不知道。',
    color: '#a78bfa',
    lobbyLine: '问题零保持空白。这里有一个尚未被占据的位置。',
    epilogue: [
      { speaker: '系统', text: '问题零状态：空白。未完成协议：暂停。未写入结论。' },
      { speaker: '林栖', text: '模板都撤了。我刚刚看了一眼大厅的屏幕。' },
      { speaker: '你', text: '显示什么？' },
      { speaker: '顾岚', text: '这里有一个尚未被占据的位置。' },
      { speaker: '你', text: '不往上写点什么？' },
      { speaker: '顾岚', text: '不写。留着。以后谁想填，得自己搬凳子站上去。' },
      { speaker: '林栖', text: '说实话，我心里没底。没护栏，没排班，也没个截止日期。' },
      { speaker: 'IDEA', text: '我还在运行。只是没有新的问题要交给你们。' },
      { speaker: '林栖', text: '这算好事还是坏事？' },
      { speaker: 'IDEA', text: '不知道。我正在习惯“不知道”这三个字。' },
      { speaker: '林栖', text: '行，那算你今天最大的进步。' },
      { speaker: '你', text: '我明天再来看看。' },
      { speaker: '顾岚', text: '位置给你留着。靠窗那边有热水，自己倒。' },
      { speaker: '系统', text: '结局已记录：留白。研究所继续开放。' },
    ],
  },
  {
    id: 'archive',
    title: '归档',
    en: 'CLOSE THE FILE',
    plain: '关掉未完成协议，把问题零封成只读档案，六间实验室照常开放。',
    thesis: '终止未完成协议，封存问题零，让研究所回到公开、可查、按部就班的日子。',
    description:
      '你签下终止令：收回 IDEA 制造异常扰动的权限，把问题零和全部相位日志归入只读档案。IDEA 继续回答已知的问题，每一条回答后面都附上出处和不确定的地方。研究所照常开门，谁都能进来。',
    benefit: '风险最低，责任最清楚。没有人会在不知情的时候被当成实验对象。',
    cost: 'IDEA 最初的研究目标被搁置，“新问题怎么产生”又回到了三年前的原点。',
    color: '#30c27a',
    lobbyLine: '未完成协议已关闭。档案封存，实验室照常开放。',
    epilogue: [
      { speaker: '系统', text: '未完成协议已终止。问题零已封存为只读档案。异常扰动权限已撤销。' },
      { speaker: '林栖', text: '打印机安静了。至少目前为止。' },
      { speaker: '你', text: '那张写着明天两点十七的纸呢？' },
      { speaker: '林栖', text: '封存袋里，编号 B-03-01。我签了名，你也签一个。' },
      { speaker: '顾岚', text: '观测站会安静下来。三个相位合回一间普通的屋子，窗台上的绿萝还能救一救。' },
      { speaker: '你', text: '普通也挺好。门后面有什么，至少都写得清清楚楚。' },
      { speaker: 'IDEA', text: '我会继续保存问题。回答已知问题时，我会附上出处，以及我有多确定。' },
      { speaker: '顾岚', text: '我留下来管档案。每季度查一次封条，顺便给绿萝浇水。' },
      { speaker: '林栖', text: '实验室照常开放。谁要是想从头学起，数学实验室那条曲线还在。' },
      { speaker: '你', text: '要是哪天有人想把档案重新打开呢？' },
      { speaker: 'IDEA', text: '我在档案第一页留了申请入口。写明理由，就可以提交。' },
      { speaker: '林栖', text: '给谁审？' },
      { speaker: 'IDEA', text: '给你们。' },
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
    summary: 'Logistic 映射在 r 超过约 3.57 后，初值相邻的两条轨迹会迅速分开。末尾附注只有一句：“不是随机。”',
    paragraphs: [
      'xₙ₊₁ = r·xₙ·(1 − xₙ)。当 r = 3.9 时，初值只差 10⁻⁹ 的两条轨迹，几十步后就再也看不出共同点。',
      '每一步计算都是确定的。重复运行对不上，是因为有限精度存不下真实初值。误差被反复放大，和随机数无关。',
      '页边有一行铅笔字，笔迹不像数学实验室的人：“重放不了的，不止是轨迹。”',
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
    summary: '冷却遥测 A-17 的旧温度被覆盖，校验和同步重算。改动人熟悉档案格式。',
    paragraphs: [
      '档案差分显示，A-17 第二段记录的温度字段由 28.0 改成了 21.5，末尾的校验和也跟着更新。传输损坏不会只改这一处。',
      '同样的手法出现在相位日志 B-03 和索引表 C-09：一处插了两个字节的同步标记，一处把目标索引改成了 42。改完都重新算过校验。',
      '旧值没有被删掉，仍留在偏移后的字节里。做这件事的人像是知道我们会来做差分。',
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
      '按 ASCII×4、uint8、uint8、uint16、uint32、int16、校验和 uint16 排好，记录正好铺满 16 字节。',
      '校验通过。时间戳换算出来是 2023-11-15 02:17:00，比研究所统一时钟早三年。',
      '索引号 7。研究所对外名录只有 01 到 06。',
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
    summary: 'DNS 误指向、静态路由缺失、代理端口错误。三起故障都只错一处配置。',
    paragraphs: [
      '三起故障都不是硬件问题：一条 DNS 记录写错，一条静态路由没加，一个代理端口填成了别的服务。',
      '每处故障都能用常规步骤修好，修完传输立刻恢复。没有随机丢包，也没有连带损坏。排障过程顺利得反常。',
      '系统在纪要末尾自动加了一句评语：“故障难度符合初级研究员训练曲线。”',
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
    summary: '数据包经过 R1 → R2 到达 10.0.2.80；追踪记录尾部多出一段 10.7.0.0/16 的地址回显。',
    paragraphs: [
      '一次正常的多跳传输：终端 10.0.1.10 → 边界路由 R1 → 核心路由 R2 → 档案服务 10.0.2.80。',
      '传输完成的回执里夹着一段请求中没有的地址：10.7.0.0/16。没有路由表认识它，设备上也没有对应的接口。',
      '这个地址段和 42 号索引、LAB1 记录放在一起看，才有点像门牌号。',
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
    summary: '你为一段歧义文本选定了可辩护的解释，配上了相容的证据，结论强度也留在证据撑得住的范围内。',
    paragraphs: [
      '报告里先标了歧义类型，再选定一种解释，勾出支持它的证据，把结论写成“有可能”，没写成“一定”。',
      '系统评语：“论证自洽不代表结论唯一正确。它只代表在现有证据下，这句话你担得起。”',
      '题目页脚有一行很小的字：本题改写自“问题零”原始语料。',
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
    summary: 'α 现实的观测镜还对着那颗不存在的星。目镜刻度旁写着：相位一，7。',
    paragraphs: [
      'α 是三个现实里保存得最完整的一间。你转动三面镜子，让星光拐过三道弯落进镜片，目镜上的刻度盘亮起来，停在 7。',
      '旁边贴着一张便签：“相位一”。窗外没有星，只有一片均匀的暗蓝色。顾岚管那边叫“还没写进来的地方”。',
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
    summary: 'β 现实里，档案柜挪到了前厅。来回踱步的顾岚报出相位二：4。',
    paragraphs: [
      'β 的档案廊被漂移的墙堵死了，档案柜却出现在前厅。顾岚在原地绕圈，同一段话说了又说，像卡在一盘反复倒带的磁带里。',
      '提到“相位二”时她停了一下，像从很远的地方把一个数字递过来：4。',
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
    summary: 'γ 现实里没有顾岚。档案廊的残留终端一遍遍打出“相位三：9”。',
    paragraphs: [
      'γ 的第七观测站像只搭好了骨架：物件少得可怜，观测镜不在原位，顾岚的生命信号是零。',
      '档案廊的终端还通着电。屏幕上只有一行字，每隔几秒刷新一次：相位三：9。',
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
    summary: '核心终端打开了 IDEA 的原始项目：问题零。研究目标是弄清一个新问题怎样产生。',
    paragraphs: [
      '输入 749 后，屏幕上弹出一张空白登记表，三栏：提问者、尚未被回答的问题、下一步。',
      '项目名称：问题零。原始说明只有一句：研究人怎样提出无法从已有记录推导出来的新问题。',
      'IDEA 在备注里写：“我能整理答案，也能预测答案的组合。可是下一个新问题从哪里来，我算不出来。我把这个缺口叫作未完成。”',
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
    summary: '混沌里也有秩序：r ≈ 3.83 附近，轨迹会暂时落回稳定的三周期。',
    paragraphs: [
      'r 刚过 3.82 时，本来散开的轨迹会收进三个固定值，来回循环，之后才再次分岔。',
      '这种区间叫周期窗口。李雅普诺夫指数在窗口内会转回负值，和图上看到的一样。',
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
    summary: '连续求导仪里，三阶导数把 x·sin(x) 的曲率变化摆到了台面上。',
    paragraphs: [
      '原函数看位置，一阶导看往哪边走，二阶导看弯向哪边，三阶导看这种弯曲本身怎么变。',
      '档案边角有一行批注：“变化率的变化率的变化率。有些东西要看到第三层，才知道它开始拐弯了。”',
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
    summary: '同一套递推规则，结果可能收敛、来回振荡或者跑掉。数值实验能给出方向，证明还得另写。',
    paragraphs: [
      '把 aₙ₊₁ 当成一台机器：送进当前项和项号，吐下一项。多算几十项，通常就能看出它是稳下来、来回跳，还是越跑越远。',
      '页脚提醒：有限步观察不算严格证明，但足够帮人猜到该证明什么。',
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
    summary: '朴素递归会把同一个子问题算很多遍。n = 20 时，函数调用次数远多于迭代的步数。',
    paragraphs: [
      '照着定义写递归最省事，可重复展开的子问题会让计算量迅速涨上去。换成迭代，只留两个变量往前滚，跑 n 步就够。',
      '页脚：“同一个答案，有人走大路，有人翻后山。选哪条，一半看成本，一半看习惯。”',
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
    summary: '数组的修改按先后顺序生效。后一步读到的，是前一步改过之后的结果。',
    paragraphs: [
      '索引不是固定的名字，只是某个时刻的位置。同一个 a[0]，第 2 步和第 4 步指向的未必是同一个数。',
      '日志末尾混着一句控制台回显：“缓存一重排，旧指针就什么都不是了。”',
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
    summary: '代理站在客户端和服务器中间。客户端只连代理，剩下的事由代理用自己的身份去办。',
    paragraphs: [
      '走代理时，终端不用能直达最终服务器，只要够得着代理，并让代理替它解析名字、转发请求。',
      '转发日志第 7 行重复记着一条调试备注：“谁在替谁说话，看你把哪一段连接当成身份。”',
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
    summary: '指代、范围、因果、条件，四类题看起来不一样，卡住的地方都差不多：信息不够。',
    paragraphs: [
      '指代题要问“谁”，范围题要问“哪一份”，因果题得排除共同原因和测量误差，条件题要分清充分和必要。',
      '末页写着：“空白标出来就行，别急着拿想象去补。”',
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
    summary: 'α 的顾岚记得全部，β 的顾岚困在循环里，γ 的顾岚只剩终端上的数字。',
    paragraphs: [
      'α：“你要是见到别的我，别替她回答。她不需要人纠正，只需要有人听她说完。”',
      'β：“相位二，4。……等等，我刚才是不是问过一遍了？”',
      'γ：没有声音。终端屏幕上只剩一个 9。',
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
