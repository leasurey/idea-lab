import type { LabId } from './types';

export interface LabMeta {
  id: LabId;
  route: string;
  number: string;
  name: string;
  en: string;
  tagline: string;
  /** One jargon-free sentence telling a first-time player what they will actually do here. */
  plain: string;
  description: string;
  accent: string;
  accentSoft: string;
  features: string[];
}

export const LABS: LabMeta[] = [
  {
    id: 'math',
    route: '/lab/math',
    number: '01',
    name: '数学实验室',
    en: 'MATHEMATICS',
    tagline: '把“如果”变成曲线。',
    plain: '改一个公式或拖一下滑块，马上看到曲线怎么变；还有一个越算越“乱”的简单公式。',
    description: '函数、复合、连续求导、极限、数列、递归与混沌。每个参数都会真实改变计算结果。',
    accent: '#5b8def',
    accentSoft: 'rgba(91, 141, 239, 0.14)',
    features: ['函数可视化', '复合函数', '连续求导', '极限与数列', '递归与迭代', 'Logistic 混沌'],
  },
  {
    id: 'data',
    route: '/lab/data',
    number: '02',
    name: '数据考古室',
    en: 'DATA ARCHAEOLOGY',
    tagline: '字节不会说谎，但会被重新排列。',
    plain: '把两份档案上下对齐，找出被改掉的那一格；再把 16 块“字段积木”拼回原来的顺序。',
    description: '检查二进制与十六进制、对照档案差分、重建字段结构、追踪数组索引，找出被隐藏的改动。',
    accent: '#f5a524',
    accentSoft: 'rgba(245, 165, 36, 0.14)',
    features: ['进制与位翻转', '档案差分', '错位对齐', '结构还原', '索引追踪'],
  },
  {
    id: 'network',
    route: '/lab/network',
    number: '03',
    name: '网络实验室',
    en: 'NETWORK SYSTEMS',
    tagline: '数据包只走路由表允许的路。',
    plain: '在图上点一个设备、改一行配置，再点“发送数据包”，看它一跳一跳走到终点；卡住了可以修故障。',
    description: '搭建虚拟拓扑、配置 DNS / 路由 / 代理 / 端口，观察数据包逐跳传输并排查模拟故障。',
    accent: '#30c27a',
    accentSoft: 'rgba(48, 194, 122, 0.14)',
    features: ['拓扑沙盘', 'DNS 解析', '静态路由', '代理转发', '故障排查'],
  },
  {
    id: 'cognition',
    route: '/lab/cognition',
    number: '04',
    name: '认知实验室',
    en: 'COGNITION',
    tagline: '一句话，可以有不止一种读法。',
    plain: '读一句有歧义的话，选一种你觉得说得通的解释，再挑出真正支持它的证据。没有唯一标准答案。',
    description: '分析歧义文本、组织证据、评估推理强度。这里不奖励最快的答案，而奖励经得起追问的论证。',
    accent: '#a78bfa',
    accentSoft: 'rgba(167, 139, 250, 0.14)',
    features: ['语言歧义', '证据判断', '缺失前提', '因果混淆', '逻辑推理'],
  },
  {
    id: 'reality',
    route: '/lab/reality',
    number: '05',
    name: '平行现实区',
    en: 'PARALLEL REALITIES',
    tagline: '同一间房，在另一个现实里没有写完。',
    plain: '用方向键或屏幕上的方向按钮走进屋子，随时切换 α / β / γ 三个世界：同一间房，门、物件和人都可能不一样。',
    description: '可探索的第七观测站。切换 α / β / γ 三个现实，观察门、物件与人物如何改变，用跨现实线索打开核心终端。',
    accent: '#f472b6',
    accentSoft: 'rgba(244, 114, 182, 0.14)',
    features: ['可探索场景', '三现实切换', '环境线索', '差异 NPC', '核心终端'],
  },
  {
    id: 'workshop',
    route: '/lab/workshop',
    number: '06',
    name: '自由创造工坊',
    en: 'CREATION WORKSHOP',
    tagline: '把你脑子里的规则搭出来。',
    plain: '像搭积木一样填几格数字、加几条规则，右边马上能玩；满意了可以存下来，也可以分享给别人。',
    description: '组合变量、数学运算、逻辑条件、事件、数据序列与输出模块，创建属于你的实验并公开分享。',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    features: ['模块化编辑器', '安全规则引擎', '实时预览', '草稿与发布', '导入导出', '实验广场'],
  },
];

export const LAB_BY_ID: Record<LabId, LabMeta> = Object.fromEntries(LABS.map((l) => [l.id, l])) as Record<LabId, LabMeta>;

export const LAB_ORDER: LabId[] = ['math', 'data', 'network', 'cognition', 'reality', 'workshop'];
