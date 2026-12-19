import type { GameState } from './types';

export interface GuideStep {
  /** Stable key so the helper can react to progress changes. */
  key: string;
  badge: string;
  title: string;
  /** Plain-language explanation, one short paragraph per item. */
  plain: string[];
  actionLabel: string;
  to: string;
  secondaryLabel?: string;
  secondaryTo?: string;
}

function has(s: GameState, key: string): boolean {
  return Boolean(s.progress.flags[key]);
}

/**
 * "What do I do now?" helper. Every step names one concrete click in everyday Chinese,
 * never more than one experiment at a time, and deep-links straight to the right tab.
 */
export function nextGuideStep(state: GameState): GuideStep {
  const { act, flags, labsVisited, ending } = state.progress;

  if (ending || act >= 5) {
    if (!ending) {
      return {
        key: 'final-choice',
        badge: '第五幕 · 最后一步',
        title: '听完那个问题，选你要的方案',
        plain: [
          '打开主线档案，翻到第五幕。',
          '下面有三张卡片：共同提问、留白、归档。点你愿意承担的那一张，再确认。',
          '三个都能回头重选，不用怕选错。',
        ],
        actionLabel: '去第五幕',
        to: '/story',
        secondaryLabel: '先回大厅',
        secondaryTo: '/',
      };
    }
    return {
      key: 'after-ending',
      badge: '主线完成 · 随便玩',
      title: '主线看完了，接下来随便逛',
      plain: [
        '六间实验室一直开着，随时可以回去做实验。',
        '想自己搭一个？去「自由创造工坊」，挑个现成模板改改看。',
        '也可以去「实验广场」看看别人分享的作品。',
      ],
      actionLabel: '去自由创造工坊',
      to: '/lab/workshop',
      secondaryLabel: '去实验广场',
      secondaryTo: '/gallery',
    };
  }

  if (act === 1) {
    if (!has(state, 'math.boot')) {
      return {
        key: 'a1-math',
        badge: '第一幕 · 第 1 步',
        title: '先画一条曲线',
        plain: [
          '不用改公式，也不用懂数学。',
          '进数学实验室后，点图表上方那个蓝色的「记录本次观察」就行。',
        ],
        actionLabel: '去点那一下',
        to: '/lab/math?tab=function',
      };
    }
    if (labsVisited.length < 2) {
      return {
        key: 'a1-explore',
        badge: '第一幕 · 第 2 步',
        title: '再去另一间实验室逛逛',
        plain: [
          '不用做任务，进去看一眼就算。',
          '推荐去「平行现实区」走走，方向键能移动，还能切换三个世界。',
          '逛完回主线档案，就能提交第一幕。',
        ],
        actionLabel: '去平行现实区',
        to: '/lab/reality',
        secondaryLabel: '回主线档案',
        secondaryTo: '/story',
      };
    }
    return {
      key: 'a1-submit',
      badge: '第一幕 · 可以交卷了',
      title: '第一幕做完了，回主线提交记录',
      plain: ['打开主线档案，点页面下方的「提交本幕研究记录」，会先播放一段结幕剧情。', '想重听开场，可以点「回放开场记录」。'],
      actionLabel: '回主线档案',
      to: '/story',
    };
  }

  if (act === 2) {
    if (!has(state, 'data.anomaly')) {
      return {
        key: 'a2-data',
        badge: '第二幕 · 第 1 步',
        title: '在数据考古室找出被改掉的温度',
        plain: [
          '打开「档案差分」，第一份就是 A-17，不用换。',
          '把「对齐位移」拖到 2，右边两行字节不一样的地方会亮起来。',
          '在右下角答案框里填 21.5，再点「验证答案」。',
        ],
        actionLabel: '去做档案差分',
        to: '/lab/data?tab=archive',
        secondaryLabel: '看主线提示',
        secondaryTo: '/story',
      };
    }
    if (!has(state, 'math.chaos')) {
      return {
        key: 'a2-chaos',
        badge: '第二幕 · 第 2 步',
        title: '去数学实验室把 r 拖到 3.9',
        plain: [
          '打开「Logistic 混沌」页签。名字唬人，其实就是把一个数反复代进同一个简单公式。',
          '把滑块 r 拖到 3.9 附近，右下角亮起「混沌」就算完成。',
          '想亲眼看两条轨迹分开，可以再点一下「运行扫描」。',
        ],
        actionLabel: '去看 Logistic',
        to: '/lab/math?tab=chaos',
      };
    }
    if (!has(state, 'network.fault')) {
      return {
        key: 'a2-network',
        badge: '第二幕 · 第 3 步',
        title: '去网络实验室修好第 1 关的 DNS',
        plain: [
          '打开「故障排查」，第 1 关是「沉默的域名」。',
          '在左边点「DNS 服务器」，把右边 idea.lab 那一行改成 idea.lab=10.0.2.80，点「应用配置」。',
          '再点「验证传输」，跑通了就算完成。',
        ],
        actionLabel: '去修 DNS',
        to: '/lab/network?tab=missions',
      };
    }
    return {
      key: 'a2-submit',
      badge: '第二幕 · 可以交卷了',
      title: '三份异常都查完了，回主线提交',
      plain: ['打开主线档案，点「提交本幕研究记录」，听他们说说这三件事怎么对上。'],
      actionLabel: '回主线档案',
      to: '/story',
    };
  }

  if (act === 3) {
    if (!has(state, 'data.reconstruct')) {
      return {
        key: 'a3-data',
        badge: '第三幕 · 第 1 步',
        title: '把 16 个字节按字段排回去',
        plain: [
          '打开数据考古室的「结构还原」页签。',
          '在「添加字段」下拉框里按顺序选七次，每选一次点一下「添加字段」：ASCII ×4、uint8、uint8、uint16、uint32、int16、校验和 uint16。',
          '每加一块，下面的彩色条会长一截。刚好铺满 16 格、右边全打勾，就通过了。',
        ],
        actionLabel: '去拼字段',
        to: '/lab/data?tab=structure',
      };
    }
    if (!has(state, 'cognition.analysis')) {
      return {
        key: 'a3-cognition',
        badge: '第三幕 · 第 2 步',
        title: '去认知实验室交一份论证报告',
        plain: [
          '打开认知实验室，默认是第 1 题，不用换。',
          '按顺序选：解释挑「“她”指观测员」；证据勾第一个和第四个（e1、e4）；结论强度选「中等」；主要问题选「指代不明」。',
          '最后点「提交论证报告」。这题看得通就行，没有唯一答案。',
        ],
        actionLabel: '去做第 1 题',
        to: '/lab/cognition',
      };
    }
    if (!has(state, 'network.trace')) {
      return {
        key: 'a3-network',
        badge: '第三幕 · 第 3 步',
        title: '让数据包跨过两个路由器',
        plain: [
          '打开网络实验室的「故障排查」第 1 关，修好 DNS 并验证传输，这一步通常会一起完成。',
          '如果还没亮，去「拓扑沙盘」，保持默认目标 idea.lab，点「发送数据包」看它走到档案服务。',
        ],
        actionLabel: '去网络实验室',
        to: '/lab/network?tab=missions',
      };
    }
    return {
      key: 'a3-submit',
      badge: '第三幕 · 可以交卷了',
      title: '线索齐了，回主线看他们拼出什么',
      plain: ['点「提交本幕研究记录」，然后听顾岚留下的那半句话。'],
      actionLabel: '回主线档案',
      to: '/story',
    };
  }

  // Act 4
  if (!has(state, 'reality.clue.1')) {
    return {
      key: 'a4-clue1',
      badge: '第四幕 · 第 1 步（共 3 步）',
      title: '在 α 世界把星光引进镜片',
      plain: [
        '进平行现实区，默认就在 α 世界。用方向键或左下角方向按钮，往右上方的「观测室」走。',
        '走到望远镜旁，点右下角的「互动」。',
        '三面镜子，每点一下转一次方向。让光从左边出发，拐三次弯照进下面的镜片，再点「读取相位一」。',
      ],
      actionLabel: '去观测室',
      to: '/lab/reality',
    };
  }
  if (!has(state, 'reality.clue.2')) {
    return {
      key: 'a4-clue2',
      badge: '第四幕 · 第 2 步（共 3 步）',
      title: '切到 β 世界，打开那只会跑的档案柜',
      plain: [
        '在平行现实区，点屏幕上标着「β」的按钮（顶部切换条或下方卡片都行，键盘按 2 也可以）。',
        'β 世界里档案廊被墙堵死了，档案柜挪到了下方的「前厅」。',
        '走到柜子旁点「互动」，拿到第二段数字。',
      ],
      actionLabel: '去平行现实区',
      to: '/lab/reality',
    };
  }
  if (!has(state, 'reality.clue.3')) {
    return {
      key: 'a4-clue3',
      badge: '第四幕 · 第 3 步（共 3 步）',
      title: '切到 γ 世界，看那台还亮着的旧终端',
      plain: [
        '点屏幕上标着「γ」的按钮，或者按键盘 3。',
        'γ 世界里没有顾岚，左上方「档案廊」里有一台终端还亮着。',
        '走到它旁边点「互动」，记下第三段数字。',
      ],
      actionLabel: '去平行现实区',
      to: '/lab/reality',
    };
  }
  if (!has(state, 'reality.solved')) {
    return {
      key: 'a4-terminal',
      badge: '第四幕 · 最后一步',
      title: '去核心终端，输入 7、4、9',
      plain: [
        '三段数字齐了：α 是 7，β 是 4，γ 是 9。',
        '切到 γ，从右下方「核心终端室」的入口走廊进去。走廊里有几格「相位墙」，只挡住当前现实的一条道。',
        '按键盘 Shift（或画面上的「跃迁」）在 β 和 γ 之间切换。先沿下道走到走廊中段，切到 β；往右再折回上道，在上道中段切回 γ，从上方出口出去。',
        '走到终端旁点「互动」，依次按 7、4、9，再点「校准并解锁」。',
      ],
      actionLabel: '回平行现实区',
      to: '/lab/reality',
    };
  }
  return {
    key: 'a4-submit',
    badge: '第四幕 · 可以交卷了',
    title: '终端开了，回主线听顾岚把话说完',
    plain: ['打开主线档案，点「提交本幕研究记录」。第五幕只需要做一个选择。'],
    actionLabel: '回主线档案',
    to: '/story',
  };
}
