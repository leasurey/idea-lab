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
    tagline: '改一个数，看曲线怎么动。',
    plain: '写一个公式或者拖一下滑块，曲线会跟着重画；也可以试试那个越算越乱的小公式。',
    description: '从函数图像、复合函数到求导、极限、数列、递归和 Logistic 混沌。每个参数改动都会重新计算，图上看到的就是算出来的结果。',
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
    tagline: '东西改过，字节里总会留下点什么。',
    plain: '把两份档案错开对齐，找出被改掉的那一格；再把十六个字节按字段顺序拼回去。',
    description: '看二进制和十六进制，做档案差分，还原字段结构，追数组里每一个位置的变化。',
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
    tagline: '数据包每过一站，都有迹可循。',
    plain: '在沙盘里点一台设备、改一行配置，再点“发送数据包”，看它一站一站走到终点；卡住了就去修故障。',
    description: '搭拓扑，配 DNS、路由、代理和端口，盯着数据包逐跳走完，再动手排查几个模拟故障。',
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
    tagline: '先看清一句话到底在说什么。',
    plain: '读一句有歧义的话，选一种你觉得说得通的解释，再挑出真正支持它的证据。没有标准答案。',
    description: '拆解歧义句，组织证据，掂量结论能说多重。这里看的是论证能不能经得起追问，不看谁答得快。',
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
    tagline: '同一间房，三个没写完的现实。',
    plain: '用方向键或屏幕上的方向按钮在屋子里走，随时按 Shift 或点「跃迁」在 α、β、γ 三个现实间切换。同一间房，门、物件和人都可能不一样。',
    description: '走进第七观测站。在三个现实之间来回切换，找齐三段相位值，绕过相位墙，到核心终端打开那份档案。',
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
    tagline: '规则你来定，能不能玩通也由你试。',
    plain: '像搭积木一样填数字、加规则，右边马上可以试玩；满意了就存下来，也可以发到广场给别人玩。',
    description: '用变量、运算、逻辑条件、事件、数据序列和输出模块拼出自己的实验，带安全规则引擎、草稿、导入导出和公开分享。',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    features: ['模块化编辑器', '安全规则引擎', '实时预览', '草稿与发布', '导入导出', '实验广场'],
  },
];

export const LAB_BY_ID: Record<LabId, LabMeta> = Object.fromEntries(LABS.map((l) => [l.id, l])) as Record<LabId, LabMeta>;

export const LAB_ORDER: LabId[] = ['math', 'data', 'network', 'cognition', 'reality', 'workshop'];
