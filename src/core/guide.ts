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
        title: '听完问题，选一个你的答案',
        plain: [
          '打开主线档案，翻到「新的问题」。',
          '页面下方有三张卡片：共同提问、留白、归档。点一张你认同的，再点确认。',
          '三个选择没有对错，选完都可以回来重新选。',
        ],
        actionLabel: '去做出选择',
        to: '/story',
        secondaryLabel: '先回大厅',
        secondaryTo: '/',
      };
    }
    return {
      key: 'after-ending',
      badge: '主线完成 · 随便玩',
      title: '主线通关了，接下来随你玩',
      plain: [
        '六间实验室一直开着，随时可以回去做实验。',
        '想自己当设计师？去「自由创造工坊」，用现成模板改一个自己的小实验。',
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
        title: '先画一条曲线（只要点一下）',
        plain: [
          '不用懂数学，也不用改公式。',
          '打开数学实验室后，找到图表上方的蓝色按钮「记录本次观察」，点一下就好。',
        ],
        actionLabel: '带我去点那一下',
        to: '/lab/math?tab=function',
      };
    }
    if (labsVisited.length < 2) {
      return {
        key: 'a1-explore',
        badge: '第一幕 · 第 2 步',
        title: '再去另一间实验室逛逛',
        plain: [
          '不用做任务，进去看一眼就算数。',
          '推荐去「平行现实区」：可以用方向键走动、切换三个世界。',
          '逛完回到主线档案，就能提交第一幕。',
        ],
        actionLabel: '去平行现实区逛逛',
        to: '/lab/reality',
        secondaryLabel: '回主线提交',
        secondaryTo: '/story',
      };
    }
    return {
      key: 'a1-submit',
      badge: '第一幕 · 可以交卷了',
      title: '第一幕做完了，去提交记录',
      plain: ['打开主线档案，点页面下方的「提交记录，进入下一幕」。', '选「完成开场记录」也可以，接着会播放下一幕。'],
      actionLabel: '去交卷',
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
          '打开「档案差分」页，不用换档案。',
          '把「对齐位移」的滑块拖到 2，就能看到右边上下两行字节亮起来不一样的地方。',
          '在右下角答案框里填 21.5，再点「验证答案」。',
        ],
        actionLabel: '去改温度答案',
        to: '/lab/data?tab=archive',
        secondaryLabel: '看主线提示',
        secondaryTo: '/story',
      };
    }
    if (!has(state, 'math.chaos')) {
      return {
        key: 'a2-chaos',
        badge: '第二幕 · 第 2 步',
        title: '在数学实验室看两条曲线“分家”',
        plain: [
          '打开「Logistic 混沌」页签（别被名字吓到，它只是一个反复乘来乘去的简单公式）。',
          '把滑块 r 拖到 3.9 附近，右下角会亮起「混沌」两个字——这一步就完成了。',
          '想亲眼看两条曲线分家，可以再点一下「运行扫描」。',
        ],
        actionLabel: '去看混沌',
        to: '/lab/math?tab=chaos',
      };
    }
    if (!has(state, 'network.fault')) {
      return {
        key: 'a2-network',
        badge: '第二幕 · 第 3 步',
        title: '在网络实验室修好一个“写错的地址”',
        plain: [
          '打开「故障排查」页签，选第 1 关「沉默的域名」。',
          '在左边图里点「DNS 服务器」，在右边把 idea.lab 那一行改成 idea.lab=10.0.2.80，点「应用配置」。',
          '再点「验证传输」，看到绿色成功就完成了。',
        ],
        actionLabel: '去修 DNS',
        to: '/lab/network?tab=missions',
      };
    }
    return {
      key: 'a2-submit',
      badge: '第二幕 · 可以交卷了',
      title: '三个异常都查完了，去提交记录',
      plain: ['打开主线档案，点「提交记录，进入下一幕」，听他们说说这三件事哪里对得上。'],
      actionLabel: '去交卷',
      to: '/story',
    };
  }

  if (act === 3) {
    if (!has(state, 'data.reconstruct')) {
      return {
        key: 'a3-data',
        badge: '第三幕 · 第 1 步',
        title: '把 16 个字节的积木排回原样',
        plain: [
          '打开数据考古室，点「结构还原」页签。',
          '在「添加字段」下拉框里按这个顺序选 7 次，每选一次就点「添加字段」：ASCII ×4、uint8、uint8、uint16、uint32、int16、校验和 uint16。',
          '每加一块，下面的彩色长条会变长；刚好铺满 16 格、右边全部打勾就通过。',
        ],
        actionLabel: '去拼字段积木',
        to: '/lab/data?tab=structure',
      };
    }
    if (!has(state, 'cognition.analysis')) {
      return {
        key: 'a3-cognition',
        badge: '第三幕 · 第 2 步',
        title: '在认知实验室选一种说得通的解释',
        plain: [
          '打开认知实验室，默认就是第 1 题，不用换题。',
          '按顺序点：解释选「“她”指观测员」；证据勾第一个和第四个（e1、e4）；结论强度选「中等」；主要问题选「指代不明」。',
          '最后点「提交论证报告」。这题没有唯一标准答案，说得通就能过。',
        ],
        actionLabel: '去选解释',
        to: '/lab/cognition',
      };
    }
    if (!has(state, 'network.trace')) {
      return {
        key: 'a3-network',
        badge: '第三幕 · 第 3 步',
        title: '让数据包跨过两个路由器',
        plain: [
          '打开网络实验室的「故障排查」第 1 关，修好 DNS 后验证传输，这一步通常就会一起完成。',
          '如果还没亮，去「拓扑沙盘」页签，保持默认目标 idea.lab，点「发送数据包」看它一路走到档案服务。',
        ],
        actionLabel: '去网络实验室',
        to: '/lab/network?tab=missions',
      };
    }
    return {
      key: 'a3-submit',
      badge: '第三幕 · 可以交卷了',
      title: '线索齐了，去主线档案拼出答案',
      plain: ['点击「提交记录，进入下一幕」。第四幕会打开一间可以走进去的屋子：第七观测站。'],
      actionLabel: '去交卷',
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
        '进入平行现实区，你会在 α 世界。用键盘方向键或屏幕左下角方向键，往右上方的「观测室」走。',
        '走到望远镜旁，点屏幕右下角的「互动」。',
        '三面镜子，每点一下转一次方向。把三面镜子转到让光从左边出发、拐三次弯照进下面的镜片，再点「读取相位一」。',
      ],
      actionLabel: '去观测室',
      to: '/lab/reality',
    };
  }
  if (!has(state, 'reality.clue.2')) {
    return {
      key: 'a4-clue2',
      badge: '第四幕 · 第 2 步（共 3 步）',
      title: '切换到 β 世界，打开会跑的档案柜',
      plain: [
        '在平行现实区，点屏幕上标着「β」的按钮（顶部的切换条或下方卡片都行；键盘按 2 也可以）。',
        'β 世界里档案廊被墙堵住了，档案柜跑到了下方的「前厅」。',
        '走到那个柜子旁，点「互动」，就能拿到第二段数字。',
      ],
      actionLabel: '去平行现实区',
      to: '/lab/reality',
    };
  }
  if (!has(state, 'reality.clue.3')) {
    return {
      key: 'a4-clue3',
      badge: '第四幕 · 第 3 步（共 3 步）',
      title: '切换到 γ 世界，看那台还在亮的旧终端',
      plain: [
        '点屏幕上标着「γ」的按钮（或按键盘 3）。',
        'γ 世界里的人都消失了，但左上方的「档案廊」里有一台还亮着的终端。',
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
        '三段数字已经齐了：α 是 7，β 是 4，γ 是 9。',
        '在平行现实区随便走到右下方「核心终端室」（α 世界的门没开，切到 β 或 γ 就通了）。',
        '走到终端旁点「互动」，依次按 7、4、9，再点「校准并解锁」。',
      ],
      actionLabel: '回平行现实区',
      to: '/lab/reality',
    };
  }
  return {
    key: 'a4-submit',
    badge: '第四幕 · 可以交卷了',
    title: '终端开了，回主线听听真相',
    plain: ['打开主线档案，点「提交记录，进入下一幕」。第五幕只需要做一个选择。'],
    actionLabel: '去交卷',
    to: '/story',
  };
}
