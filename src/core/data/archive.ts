export type DataFieldType = 'u8' | 'i8' | 'u16' | 'i16' | 'u32' | 'i32' | 'ascii' | 'bytes';

export interface DataFieldSpec {
  name: string;
  offset: number;
  length: number;
  type: DataFieldType;
  note: string;
}

export interface DataArchive {
  id: string;
  code: string;
  title: string;
  summary: string;
  story: string;
  schema: DataFieldSpec[];
  oldBytes: number[];
  newBytes: number[];
  alignmentHint: string;
  task: {
    question: string;
    answer: string;
    placeholder: string;
    unit: string;
    explanation: string;
  };
  diffNote: string;
}

export function u16be(v: number): number[] {
  const x = v & 0xffff;
  return [(x >> 8) & 0xff, x & 0xff];
}
export function i16be(v: number): number[] {
  return u16be(v < 0 ? v + 0x10000 : v);
}
export function u32be(v: number): number[] {
  return [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff];
}
export function asciiBytes(text: string, length?: number): number[] {
  const bytes = Array.from(text).map((c) => c.charCodeAt(0) & 0xff);
  const len = length ?? bytes.length;
  return Array.from({ length: len }, (_, i) => bytes[i] ?? 0);
}
export function bytesToHex(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
}
export function bytesToBinary(bytes: number[]): string {
  return bytes.map((b) => b.toString(2).padStart(8, '0')).join(' ');
}
export function toBase64(bytes: number[]): string {
  if (typeof btoa === 'function') {
    let s = '';
    bytes.forEach((b) => (s += String.fromCharCode(b)));
    return btoa(s);
  }
  return Buffer.from(bytes).toString('base64');
}

export function checksum16(bytes: number[], end = bytes.length): number {
  let sum = 0;
  for (let i = 0; i < end; i++) sum = (sum + bytes[i]) & 0xffff;
  return sum;
}

function buildFieldedRecord(
  schema: Pick<DataFieldSpec, 'offset' | 'length' | 'type'>[],
  values: (number | string)[],
): number[] {
  const length = Math.max(...schema.map((f) => f.offset + f.length));
  const out = new Array<number>(length).fill(0);
  schema.forEach((field, i) => {
    const value = values[i];
    let part: number[];
    if (field.type === 'ascii') part = asciiBytes(String(value), field.length);
    else if (field.type === 'u8' || field.type === 'bytes') part = [Number(value) & 0xff];
    else if (field.type === 'i8') part = [Number(value) & 0xff];
    else if (field.type === 'u16') part = u16be(Number(value));
    else if (field.type === 'i16') part = i16be(Number(value));
    else part = u32be(Number(value));
    part.slice(0, field.length).forEach((b, j) => (out[field.offset + j] = b));
  });
  return out;
}

export function decodeField(bytes: number[], offset: number, length: number, type: DataFieldType): number | string | null {
  if (offset < 0 || offset + length > bytes.length) return null;
  const view = new DataView(new Uint8Array(bytes).buffer);
  switch (type) {
    case 'u8':
      return view.getUint8(offset);
    case 'i8':
      return view.getInt8(offset);
    case 'u16':
      return view.getUint16(offset, false);
    case 'i16':
      return view.getInt16(offset, false);
    case 'u32':
      return view.getUint32(offset, false);
    case 'i32':
      return view.getInt32(offset, false);
    case 'ascii':
      return String.fromCharCode(...bytes.slice(offset, offset + length)).replace(/\0/g, '·');
    case 'bytes':
      return bytesToHex(bytes.slice(offset, offset + length));
  }
}

export function formatFieldValue(value: number | string | null): string {
  if (value === null) return '—';
  if (typeof value === 'string') return value;
  return String(value);
}

/* ---------------------------------- Archives ---------------------------------- */

const baseSchemaA: Pick<DataFieldSpec, 'offset' | 'length' | 'type'>[] = [
  { offset: 0, length: 1, type: 'u8' },
  { offset: 1, length: 1, type: 'u8' },
  { offset: 2, length: 2, type: 'i16' },
  { offset: 4, length: 4, type: 'u32' },
  { offset: 8, length: 2, type: 'u16' },
  { offset: 10, length: 2, type: 'u16' },
];

function recordA(seq: number, status: number, temp: number, ts: number, flow: number): number[] {
  const head = buildFieldedRecord(baseSchemaA.slice(0, 5), [seq, status, temp, ts, flow]);
  return [...head, ...u16be(checksum16(head))];
}

const A_old = [...recordA(17, 2, 184, 1700000060, 1240), ...recordA(18, 2, 215, 1700000120, 1275)];
const A_new = [...recordA(17, 2, 184, 1700000060, 1240), ...recordA(18, 2, 275, 1700000120, 1275)];

const baseSchemaB: Pick<DataFieldSpec, 'offset' | 'length' | 'type'>[] = [
  { offset: 0, length: 1, type: 'u8' },
  { offset: 1, length: 1, type: 'u8' },
  { offset: 2, length: 2, type: 'i16' },
  { offset: 4, length: 4, type: 'ascii' },
  { offset: 8, length: 4, type: 'u32' },
];
const B_rec1 = buildFieldedRecord(baseSchemaB, [1, 0, 120, 'OBS1', 1700002400]);
const B_rec2_old = buildFieldedRecord(baseSchemaB, [2, 0, 146, 'OBS2', 1700002460]);
const B_rec2_new = buildFieldedRecord(baseSchemaB, [2, 0, 151, 'OBS2', 1700002460]);
const B_old = [...B_rec1, ...B_rec2_old];
const B_new = [0xfa, 0xce, ...B_rec1, ...B_rec2_new];

const baseSchemaC: Pick<DataFieldSpec, 'offset' | 'length' | 'type'>[] = [
  { offset: 0, length: 4, type: 'ascii' },
  { offset: 4, length: 1, type: 'u8' },
  { offset: 5, length: 1, type: 'u8' },
  { offset: 6, length: 2, type: 'u16' },
  { offset: 8, length: 4, type: 'u32' },
  { offset: 12, length: 2, type: 'u16' },
  { offset: 14, length: 2, type: 'u16' },
];
function recordC(slot: number, target: number, generation: number, checksumOverride?: number): number[] {
  const head = buildFieldedRecord(baseSchemaC.slice(0, 5), ['IDX1', 3, slot, target, generation]);
  return [...head, ...u16be(checksumOverride ?? checksum16(head)), 0, 0];
}
const C_old = [...recordC(6, 18, 71), ...recordC(7, 29, 72)];
const C_new = [...recordC(6, 42, 71, checksum16(recordC(6, 18, 71).slice(0, 12))), ...recordC(7, 29, 72)];

export const dataArchives: DataArchive[] = [
  {
    id: 'A-17',
    code: 'A-17',
    title: '冷却遥测快照',
    summary: 'B2 机房冷却回路的两份遥测快照，间隔 60 秒。',
    story:
      '档案员在例检中发现，A-17 第二段记录的温度读数与机房巡检表相差 6°C。系统日志却声称这份快照“从未被写入”。',
    schema: [
      { name: '序号', offset: 0, length: 1, type: 'u8', note: '遥测包序号' },
      { name: '状态位', offset: 1, length: 1, type: 'u8', note: '0x02 表示回路在线' },
      { name: '温度 ×10', offset: 2, length: 2, type: 'i16', note: '有符号 16 位整数，大端序；除以 10 即摄氏度' },
      { name: '时间戳', offset: 4, length: 4, type: 'u32', note: '纪元秒，大端序' },
      { name: '流量', offset: 8, length: 2, type: 'u16', note: '升 / 分钟' },
      { name: '校验和', offset: 10, length: 2, type: 'u16', note: '前 10 字节逐字节求和，取低 16 位' },
    ],
    oldBytes: A_old,
    newBytes: A_new,
    alignmentHint: '两份快照长度一致，按相同偏移逐字节对照。',
    task: {
      question: '第二段记录中，被覆盖前的温度读数（°C）是多少？',
      answer: '21.5',
      placeholder: '例如 20.0',
      unit: '°C',
      explanation:
        '旧值字节为 00 D7，按有符号 16 位大端序读作 215，即 21.5°C；新值为 01 13（275，即 27.5°C）。校验和也随之更新，说明覆盖者了解档案格式。',
    },
    diffNote: '选中“差分标记”后，变化字节会以琥珀色标识。',
  },
  {
    id: 'B-03',
    code: 'B-03',
    title: '相位日志快照',
    summary: '观测站 B-03 的相位日志。新快照比旧快照长，疑似存在错位。',
    story:
      '“未完成室”的相位日志被重新同步过一次。直接对照时几乎每个字节都不同，但其中大部分只是整体错位造成的假象。',
    schema: [
      { name: '序号', offset: 0, length: 1, type: 'u8', note: '记录序号' },
      { name: '相位', offset: 1, length: 1, type: 'u8', note: '0 = 基线相位' },
      { name: '读数', offset: 2, length: 2, type: 'i16', note: '有符号 16 位，大端序' },
      { name: '标签', offset: 4, length: 4, type: 'ascii', note: '4 字节 ASCII' },
      { name: '时间戳', offset: 8, length: 4, type: 'u32', note: '纪元秒，大端序' },
    ],
    oldBytes: B_old,
    newBytes: B_new,
    alignmentHint: '调整“对齐位移”，把新快照左移若干字节后再与旧快照逐字节比较。相同字节最多时即为正确对齐。',
    task: {
      question: '新快照头部多出的同步标记占几个字节？（即需要把新快照左移多少字节才能对齐）',
      answer: '2',
      placeholder: '输入 0–4 的整数',
      unit: '字节',
      explanation:
        '新快照开头插入了 2 字节同步标记 FA CE。左移 2 字节后，两段记录重新对齐，只有第二段的“读数”从 146 变为 151。',
    },
    diffNote: '错位时差异数量会虚高；正确对齐后差异数应显著下降。',
  },
  {
    id: 'C-09',
    code: 'C-09',
    title: '访问索引表',
    summary: '门禁索引表的两个槽位。其中一条记录的校验和与内容不一致。',
    story:
      '索引表负责把门禁槽位映射到实验室编号。有一条记录被改写后，校验和没有同步更新——像是有人只改了指向。',
    schema: [
      { name: '魔数', offset: 0, length: 4, type: 'ascii', note: '固定为 IDX1' },
      { name: '表号', offset: 4, length: 1, type: 'u8', note: '固定为 3' },
      { name: '槽位', offset: 5, length: 1, type: 'u8', note: '门禁槽位编号' },
      { name: '目标索引', offset: 6, length: 2, type: 'u16', note: '大端序索引' },
      { name: '世代', offset: 8, length: 4, type: 'u32', note: '写入世代号' },
      { name: '校验和', offset: 12, length: 2, type: 'u16', note: '前 12 字节求和，取低 16 位' },
      { name: '保留', offset: 14, length: 2, type: 'u16', note: '应为 0' },
    ],
    oldBytes: C_old,
    newBytes: C_new,
    alignmentHint: '两份快照均为 32 字节。先计算每条记录的校验和，找出异常记录。',
    task: {
      question: '校验和不匹配的那条记录中，“目标索引”被改写成了多少？',
      answer: '42',
      placeholder: '输入十进制整数',
      unit: '',
      explanation:
        '第一段记录的校验和不匹配：按改写后的内容重算应为 0x0190（400），而记录中仍写着旧校验和 0x0178（376）。它的目标索引字段在偏移 6–7，字节为 00 2A，十进制为 42。',
    },
    diffNote: '对照校验和字段与按前 12 字节重新计算的结果，可定位被改写的记录。',
  },
];

export function alignmentStats(oldBytes: number[], newBytes: number[], shift: number): { same: number; compared: number } {
  let same = 0;
  let compared = 0;
  for (let i = 0; i < oldBytes.length; i++) {
    const j = i + shift;
    if (j < 0 || j >= newBytes.length) continue;
    compared++;
    if (oldBytes[i] === newBytes[j]) same++;
  }
  return { same, compared };
}

export function changedOffsets(oldBytes: number[], newBytes: number[], shift: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < oldBytes.length; i++) {
    const j = i + shift;
    if (j < 0 || j >= newBytes.length) continue;
    if (oldBytes[i] !== newBytes[j]) out.push(i);
  }
  return out;
}

/* --------------------------- Structure reconstruction -------------------------- */

export type StructToken = 'u8' | 'u16' | 'i16' | 'u32' | 'ascii4' | 'ascii2' | 'checksum16';

export const structTokenInfo: Record<StructToken, { label: string; length: number; hint: string }> = {
  u8: { label: 'uint8', length: 1, hint: '无符号 8 位整数' },
  u16: { label: 'uint16', length: 2, hint: '无符号 16 位，大端' },
  i16: { label: 'int16', length: 2, hint: '有符号 16 位，大端' },
  u32: { label: 'uint32', length: 4, hint: '无符号 32 位，大端' },
  ascii4: { label: 'ASCII ×4', length: 4, hint: '4 字节文本标签' },
  ascii2: { label: 'ASCII ×2', length: 2, hint: '2 字节文本' },
  checksum16: { label: '校验和 uint16', length: 2, hint: '前序字节求和低 16 位' },
};

export const STRUCT_EXPECTED: StructToken[] = ['ascii4', 'u8', 'u8', 'u16', 'u32', 'i16', 'checksum16'];

const structHead = [
  ...asciiBytes('LAB1', 4),
  0x02,
  0x07,
  ...u16be(42),
  ...u32be(1700003600),
  ...i16be(-18),
];
export const structureRecordBytes: number[] = [...structHead, ...u16be(checksum16(structHead))];

export interface StructSegment {
  token: StructToken;
  offset: number;
  length: number;
  hex: string;
  decoded: string;
  asciiValid?: boolean;
}

export interface StructureEvaluation {
  segments: StructSegment[];
  coverage: number;
  total: number;
  fullyCovered: boolean;
  magicValid: boolean;
  versionValid: boolean;
  checksumValid: boolean;
  checksumComputed: number | null;
  checksumStored: number | null;
  passed: boolean;
}

export function evaluateStructure(tokens: StructToken[], bytes: number[] = structureRecordBytes): StructureEvaluation {
  let offset = 0;
  const segments: StructSegment[] = [];
  let checksumStored: number | null = null;
  let checksumValid = false;
  for (const token of tokens) {
    const info = structTokenInfo[token];
    const slice = bytes.slice(offset, offset + info.length);
    let decoded = '';
    let asciiValid: boolean | undefined;
    const view = new DataView(new Uint8Array(bytes).buffer);
    if (slice.length < info.length) {
      decoded = '越界';
    } else if (token === 'u8') decoded = String(view.getUint8(offset));
    else if (token === 'u16') decoded = String(view.getUint16(offset, false));
    else if (token === 'i16') decoded = String(view.getInt16(offset, false));
    else if (token === 'u32') decoded = String(view.getUint32(offset, false));
    else if (token === 'ascii4' || token === 'ascii2') {
      decoded = String.fromCharCode(...slice);
      asciiValid = slice.every((b) => b >= 0x20 && b <= 0x7e);
    } else if (token === 'checksum16') {
      const stored = view.getUint16(offset, false);
      const computed = checksum16(bytes, offset);
      checksumStored = stored;
      checksumValid = stored === computed;
      decoded = `${stored}（重算 ${computed}）`;
    }
    segments.push({
      token,
      offset,
      length: info.length,
      hex: bytesToHex(slice),
      decoded,
      asciiValid,
    });
    offset += info.length;
  }
  const total = bytes.length;
  const coverage = Math.min(offset, total);
  const first = segments[0];
  const magicValid = first?.token === 'ascii4' && first.decoded === 'LAB1';
  const versionValid = tokens[1] === 'u8' && segments[1]?.decoded === '2';
  const passed =
    tokens.length === STRUCT_EXPECTED.length &&
    tokens.every((t, i) => t === STRUCT_EXPECTED[i]) &&
    offset === total &&
    magicValid &&
    versionValid &&
    checksumValid;
  return {
    segments,
    coverage,
    total,
    fullyCovered: coverage === total && segments.length > 0,
    magicValid,
    versionValid,
    checksumValid,
    checksumComputed: checksumValid && checksumStored !== null ? checksumStored : checksumValid ? checksumStored : null,
    checksumStored,
    passed,
  };
}

/* ------------------------------- Index tracking ------------------------------- */

export type ArrayOp =
  | { kind: 'set'; index: number; value: number; label: string }
  | { kind: 'add'; index: number; delta: number; label: string }
  | { kind: 'swap'; a: number; b: number; label: string }
  | { kind: 'rotate'; step: number; label: string };

export interface IndexPuzzle {
  id: string;
  title: string;
  brief: string;
  initial: number[];
  ops: ArrayOp[];
  question: string;
  targetIndex: number;
  answer: number;
}

export function applyArrayOp(arr: number[], op: ArrayOp): number[] {
  const out = [...arr];
  if (op.kind === 'set') out[op.index] = op.value;
  else if (op.kind === 'add') out[op.index] += op.delta;
  else if (op.kind === 'swap') [out[op.a], out[op.b]] = [out[op.b], out[op.a]];
  else {
    const n = out.length;
    for (let i = 0; i < n; i++) out[i] = arr[(i - op.step + n * 100) % n];
  }
  return out;
}

export function runArrayOps(initial: number[], ops: ArrayOp[], steps = ops.length): number[][] {
  const states: number[][] = [[...initial]];
  let cur = [...initial];
  for (let i = 0; i < Math.min(steps, ops.length); i++) {
    cur = applyArrayOp(cur, ops[i]);
    states.push(cur);
  }
  return states;
}

export const indexPuzzles: IndexPuzzle[] = [
  {
    id: 'IDX-01',
    title: '缓存槽位重排',
    brief: 'IDEA 的短期缓存数组在一次垃圾回收后被执行了四步操作。以 a[0] 为起点，逐步推演每次修改。',
    initial: [12, 7, 19, 4, 23, 11, 8, 16],
    ops: [
      { kind: 'swap', a: 1, b: 5, label: 'swap(a[1], a[5])' },
      { kind: 'add', index: 3, delta: 9, label: 'a[3] = a[3] + 9' },
      { kind: 'rotate', step: 2, label: '右旋 2 位：a[i] = 旧 a[(i − 2) mod 8]' },
      { kind: 'set', index: 6, value: 30, label: 'a[6] = 30' },
    ],
    question: '执行完全部操作后，a[2] 的值是多少？',
    targetIndex: 2,
    answer: 12,
  },
  {
    id: 'IDX-02',
    title: '偏移写入追踪',
    brief: '一次索引越界修复留下了操作记录。注意第三步：修改发生在当时的 a[0]，而不是初始数组的 a[0]。',
    initial: [5, 14, 9, 21, 6, 17, 3],
    ops: [
      { kind: 'add', index: 0, delta: 8, label: 'a[0] = a[0] + 8' },
      { kind: 'swap', a: 2, b: 4, label: 'swap(a[2], a[4])' },
      { kind: 'set', index: 0, value: 11, label: 'a[0] = 11' },
      { kind: 'swap', a: 0, b: 3, label: 'swap(a[0], a[3])' },
      { kind: 'add', index: 5, delta: -4, label: 'a[5] = a[5] − 4' },
    ],
    question: '执行完全部操作后，a[3] 的值是多少？',
    targetIndex: 3,
    answer: 11,
  },
];
