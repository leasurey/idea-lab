import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import LabFrame from '../components/LabFrame';
import { Badge, SliderRow, Tabs, Toggle } from '../components/ui';
import { useGame } from '../core/store';
import {
  DataArchive,
  StructToken,
  alignmentStats,
  bytesToBinary,
  bytesToHex,
  changedOffsets,
  dataArchives,
  decodeField,
  evaluateStructure,
  formatFieldValue,
  indexPuzzles,
  runArrayOps,
  structTokenInfo,
  structureRecordBytes,
  toBase64,
} from '../core/data/archive';

/* ------------------------------- Archive Diff ------------------------------- */

function checkArchiveAnswer(archive: DataArchive, raw: string): boolean {
  const n = Number(raw.trim().replace(/°C|℃/g, ''));
  if (!Number.isFinite(n)) return false;
  const target = Number(archive.task.answer);
  return Math.abs(n - target) < 1e-3;
}

function ArchiveDiff() {
  const { recordExperiment, recordFlag, toast } = useGame();
  const [archiveId, setArchiveId] = useState(dataArchives[0].id);
  const archive = dataArchives.find((a) => a.id === archiveId) ?? dataArchives[0];
  const [shift, setShift] = useState(0);
  const [diffMark, setDiffMark] = useState(true);
  const [selectedOffset, setSelectedOffset] = useState<number | null>(null);
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [solved, setSolved] = useState<string[]>([]);

  useEffect(() => {
    setShift(0);
    setSelectedOffset(null);
    setAnswer('');
    setStatus('idle');
  }, [archiveId]);

  const stats = useMemo(() => alignmentStats(archive.oldBytes, archive.newBytes, shift), [archive, shift]);
  const changed = useMemo(() => changedOffsets(archive.oldBytes, archive.newBytes, shift), [archive, shift]);
  const changedSet = useMemo(() => new Set(changed), [changed]);
  const lengthDelta = archive.newBytes.length - archive.oldBytes.length;

  const selectedField = useMemo(() => {
    if (selectedOffset === null) return null;
    const field = archive.schema.find((f) => selectedOffset >= f.offset && selectedOffset < f.offset + f.length);
    if (!field) return null;
    return {
      ...field,
      oldValue: formatFieldValue(decodeField(archive.oldBytes, field.offset, field.length, field.type)),
      newValue: formatFieldValue(decodeField(archive.newBytes, shift + field.offset, field.length, field.type)),
      changed: changed.some((i) => i >= field.offset && i < field.offset + field.length),
    };
  }, [selectedOffset, archive, shift, changed]);

  const rowCount = Math.ceil(archive.oldBytes.length / 8);

  const submit = () => {
    if (!answer.trim()) {
      toast('请先填写答案。', 'warn');
      return;
    }
    if (checkArchiveAnswer(archive, answer)) {
      setStatus('correct');
      if (!solved.includes(archive.id)) setSolved((prev) => [...prev, archive.id]);
      recordFlag('data.anomaly');
      recordExperiment({
        lab: 'data',
        title: `档案差分 · ${archive.code} ${archive.title}`,
        summary: `对齐位移 = ${shift} 字节；新快照相对旧快照长度变化 ${lengthDelta >= 0 ? '+' : ''}${lengthDelta} 字节；共 ${changed.length} 个字节不同。任务答案：${archive.task.answer}${archive.task.unit}。${archive.task.explanation}`,
        params: { 档案: archive.code, 对齐位移: shift, 差异字节数: changed.length, 长度差: lengthDelta },
        result: `正确还原：${archive.task.answer}${archive.task.unit}`,
        xpKey: `data:archive:${archive.id}`,
        xp: 15,
      });
    } else {
      setStatus('wrong');
    }
  };

  return (
    <div className="lab-grid lab-grid-side-wide">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>档案差分仪</h2>
            <p>选择一份虚构档案，对照旧快照与新快照。点击任意字节查看它属于哪个字段，再回答右下角的问题。</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setShift(0);
              setSelectedOffset(null);
              setAnswer('');
              setStatus('idle');
              setDiffMark(true);
            }}
          >
            <RotateCcw size={14} /> 重置视图
          </button>
        </div>
        <div className="preset-row">
          {dataArchives.map((a) => (
            <button key={a.id} type="button" className={`chip-btn ${archiveId === a.id ? 'active' : ''}`} onClick={() => setArchiveId(a.id)} data-testid={`archive-${a.id}`}>
              {a.code} · {a.title}
              {solved.includes(a.id) && <Check size={13} />}
            </button>
          ))}
        </div>
        <div className="story-note">
          <b>{archive.code} 背景</b>
          <p>{archive.story}</p>
        </div>
        <div className="diff-controls">
          <SliderRow
            label="对齐位移 · 把新快照左移多少字节"
            value={shift}
            min={0}
            max={4}
            step={1}
            onChange={(v) => {
              setShift(Math.round(v));
              setSelectedOffset(null);
            }}
            hint="新快照下标 = 旧快照下标 + 位移"
            testId="archive-shift"
          />
          <Toggle checked={diffMark} onChange={setDiffMark} label="差分标记" hint="用琥珀色标出当前对齐下不同的字节" />
        </div>
        <div className="diff-stats" data-testid="diff-stats">
          <div><span>旧快照</span><b>{archive.oldBytes.length} 字节</b></div>
          <div><span>新快照</span><b>{archive.newBytes.length} 字节</b></div>
          <div><span>长度变化</span><b>{lengthDelta >= 0 ? '+' : ''}{lengthDelta} 字节</b></div>
          <div className={changed.length > 0 ? 'stat-warn' : 'stat-ok'}><span>不同字节</span><b>{changed.length} / {stats.compared}</b></div>
          <div><span>相同字节</span><b>{stats.same} / {stats.compared}</b></div>
        </div>
        <h3 className="minor-title">字段结构表 · 点击字段定位字节</h3>
        <div className="table-scroll">
          <table className="data-table schema-table">
            <thead>
              <tr><th>字段</th><th>偏移</th><th>长度</th><th>类型</th><th>说明</th></tr>
            </thead>
            <tbody>
              {archive.schema.map((f) => (
                <tr key={f.name} className={selectedField?.name === f.name ? 'row-highlight' : ''} onClick={() => setSelectedOffset(f.offset)}>
                  <td><b>{f.name}</b></td>
                  <td className="mono">{f.offset}–{f.offset + f.length - 1}</td>
                  <td>{f.length}</td>
                  <td className="mono">{f.type}</td>
                  <td className="note-cell">{f.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="callout">
          <b>差分提示</b>
          <span>{archive.alignmentHint} {archive.diffNote}</span>
        </div>
      </section>
      <div className="stack-col">
        <section className="panel">
          <div className="panel-head compact">
            <div>
              <h2>字节对照</h2>
              <p className="fine-print">每行 8 字节；左列为旧快照下标，右列为对齐后的新快照下标。</p>
            </div>
            <Badge tone={diffMark ? 'amber' : 'default'}>{diffMark ? '差分标记开启' : '原始对照'}</Badge>
          </div>
          <div className="hex-scroll">
            <div className="hex-grid" style={{ minWidth: 590 }}>
              <div className="hex-row hex-head">
                <span className="hex-off">旧#</span>
                {Array.from({ length: 8 }, (_, i) => <span key={i} className="hex-col">+{i}</span>)}
              </div>
              {Array.from({ length: rowCount }, (_, row) => (
                <div key={row} className="hex-block">
                  <div className="hex-row">
                    <span className="hex-off">{(row * 8).toString().padStart(2, '0')}</span>
                    {Array.from({ length: 8 }, (_, col) => {
                      const i = row * 8 + col;
                      if (i >= archive.oldBytes.length) return <span key={col} className="hex-cell empty">··</span>;
                      const diff = diffMark && changedSet.has(i);
                      return (
                        <button
                          key={col}
                          type="button"
                          className={`hex-cell old ${diff ? 'diff' : ''} ${selectedOffset === i ? 'selected' : ''}`}
                          onClick={() => setSelectedOffset(i)}
                          aria-label={`旧快照偏移 ${i}，十六进制 ${archive.oldBytes[i].toString(16)}`}
                          data-testid={`old-byte-${i}`}
                        >
                          {archive.oldBytes[i].toString(16).padStart(2, '0').toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                  <div className="hex-row new-row">
                    <span className="hex-off">{(row * 8 + shift).toString().padStart(2, '0')}</span>
                    {Array.from({ length: 8 }, (_, col) => {
                      const i = row * 8 + col;
                      const j = i + shift;
                      if (i >= archive.oldBytes.length) return <span key={col} className="hex-cell empty">··</span>;
                      if (j >= archive.newBytes.length) return <span key={col} className="hex-cell empty">--</span>;
                      const diff = diffMark && changedSet.has(i);
                      return (
                        <button
                          key={col}
                          type="button"
                          className={`hex-cell new ${diff ? 'diff' : ''} ${selectedOffset === i ? 'selected' : ''}`}
                          onClick={() => setSelectedOffset(i)}
                          aria-label={`新快照偏移 ${j}，十六进制 ${archive.newBytes[j].toString(16)}`}
                          data-testid={`new-byte-${j}`}
                        >
                          {archive.newBytes[j].toString(16).padStart(2, '0').toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="byte-inspector" data-testid="byte-inspector">
            {selectedField ? (
              <>
                <div className="bi-head">
                  <div>
                    <span className="eyebrow">偏移 {selectedField.offset}–{selectedField.offset + selectedField.length - 1}</span>
                    <b>{selectedField.name}</b>
                  </div>
                  <Badge tone={selectedField.changed ? 'amber' : 'success'}>{selectedField.changed ? '该字段已变化' : '该字段未变化'}</Badge>
                </div>
                <div className="bi-grid">
                  <div><span>类型 / 长度</span><b>{selectedField.type} · {selectedField.length} 字节</b></div>
                  <div><span>旧值</span><b>{selectedField.oldValue}</b></div>
                  <div><span>新值（对齐后）</span><b>{selectedField.newValue}</b></div>
                  <div><span>旧 / 新字节</span><b className="mono">{bytesToHex(archive.oldBytes.slice(selectedField.offset, selectedField.offset + selectedField.length))} / {bytesToHex(archive.newBytes.slice(selectedField.offset + shift, selectedField.offset + shift + selectedField.length))}</b></div>
                </div>
                <p className="fine-print">{selectedField.note}</p>
              </>
            ) : (
              <p className="hex-placeholder">点击上方任一字节或字段，查看十六进制、类型与解码值。</p>
            )}
          </div>
        </section>
        <section className={`panel task-panel ${status === 'correct' ? 'task-correct' : ''}`}>
          <div className="eyebrow">档案任务 · {archive.code}</div>
          <h2>{archive.task.question}</h2>
          {status === 'correct' ? (
            <div className="task-result" data-testid="archive-result">
              <div className="task-result-head">
                <CheckCircle2 size={20} />
                <b>还原成功：{archive.task.answer}{archive.task.unit}</b>
              </div>
              <p>{archive.task.explanation}</p>
            </div>
          ) : (
            <>
              {status === 'wrong' && (
                <div className="inline-error" role="alert">
                  <X size={15} /> 还不是正确答案。检查对齐位移、字节序（大端 / 小端）与有符号类型后再试一次。
                </div>
              )}
              <div className="answer-row">
                <input
                  className="input"
                  value={answer}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    if (status === 'wrong') setStatus('idle');
                  }}
                  placeholder={archive.task.placeholder}
                  inputMode="decimal"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submit();
                  }}
                  data-testid="archive-answer"
                />
                <button type="button" className="btn btn-primary" onClick={submit} data-testid="archive-submit">
                  验证答案
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------------------------------- Binary ---------------------------------- */

function BinaryTool() {
  const { recordExperiment, recordFlag, toast } = useGame();
  const [mode, setMode] = useState<'text' | 'number'>('text');
  const [text, setText] = useState('IDEA');
  const [number, setNumber] = useState(749);
  const [numberDraft, setNumberDraft] = useState('749');

  const textBytes = useMemo(() => Array.from(new TextEncoder().encode(text)), [text]);
  const numberBytes = useMemo(() => [(number >>> 24) & 255, (number >>> 16) & 255, (number >>> 8) & 255, number & 255], [number]);
  const bytes = mode === 'text' ? textBytes : numberBytes;
  const hex = bytesToHex(bytes) || '—';
  const binary = bytesToBinary(bytes) || '—';
  const base64 = bytes.length ? toBase64(bytes) : '';

  const toggleBit = (byteIndex: number, bitIndex: number) => {
    const byteOrder = numberBytes[byteIndex] ?? 0;
    const toggled = byteOrder ^ (1 << bitIndex);
    const nextBytes = [...numberBytes];
    nextBytes[byteIndex] = toggled;
    const next = ((nextBytes[0] << 24) | (nextBytes[1] << 16) | (nextBytes[2] << 8) | nextBytes[3]) >>> 0;
    setNumber(next);
    setNumberDraft(String(next));
    recordFlag('data.encode');
  };

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast(`${label} 已复制。`, 'success');
    } catch {
      toast('当前浏览器不允许自动复制，请手动选择文本。', 'warn');
    }
  };

  const record = () => {
    recordFlag('data.encode');
    recordExperiment({
      lab: 'data',
      title: mode === 'text' ? `编码转换 · 文本「${text.slice(0, 20)}」` : `编码转换 · 无符号整数 ${number}`,
      summary: mode === 'text' ? `UTF-8 编码为 ${bytes.length} 字节：${hex}。二进制：${binary}。` : `32 位无符号整数 ${number} 的大端字节为 ${hex}；二进制 ${binary}。`,
      params: mode === 'text' ? { 模式: 'UTF-8 文本', 字节数: bytes.length } : { 模式: 'uint32 大端', 十进制: number },
      result: hex,
      xpKey: 'data:binary',
      xp: 8,
    });
  };

  return (
    <div className="lab-grid">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>进制与位翻转</h2>
            <p>文本按 UTF-8 拆成字节；无符号整数按 32 位大端序拆成 4 个字节。点击二进制位可以翻转它，观察十进制与十六进制同步变化。</p>
          </div>
          <div className="segmented small">
            <button type="button" className={mode === 'text' ? 'active' : ''} onClick={() => setMode('text')}>文本 · UTF-8</button>
            <button type="button" className={mode === 'number' ? 'active' : ''} onClick={() => setMode('number')}>整数 · uint32</button>
          </div>
        </div>
        {mode === 'text' ? (
          <label className="field">
            <span>输入文本</span>
            <input className="input" value={text} onChange={(e) => setText(e.target.value.slice(0, 48))} placeholder="输入任意文字或符号" data-testid="binary-text" />
          </label>
        ) : (
          <div className="two-col">
            <label className="field">
              <span>无符号十进制（0 – 4294967295）</span>
              <input
                className="input input-mono"
                value={numberDraft}
                inputMode="numeric"
                onChange={(e) => {
                  setNumberDraft(e.target.value);
                  const n = Number(e.target.value);
                  if (/^\d+$/.test(e.target.value.trim()) && Number.isFinite(n) && n >= 0 && n <= 4294967295) setNumber(Math.floor(n));
                }}
                onBlur={() => {
                  const n = Math.floor(Number(numberDraft));
                  if (Number.isFinite(n)) {
                    const clamped = Math.min(4294967295, Math.max(0, n));
                    setNumber(clamped);
                    setNumberDraft(String(clamped));
                  } else setNumberDraft(String(number));
                }}
                data-testid="binary-number"
              />
            </label>
            <div className="formula-box compact-box">
              <div><span>十六进制</span><code>0x{number.toString(16).toUpperCase().padStart(8, '0')}</code></div>
              <div><span>二进制（32 位）</span><code>{number.toString(2).padStart(32, '0')}</code></div>
            </div>
          </div>
        )}
        <div className="encoding-results">
          <div>
            <span>HEX</span>
            <code data-testid="binary-hex">{hex}</code>
            <button type="button" className="mini-icon-btn" onClick={() => copy('十六进制', hex)} aria-label="复制十六进制"><Copy size={14} /></button>
          </div>
          <div>
            <span>BINARY</span>
            <code data-testid="binary-bin">{binary}</code>
            <button type="button" className="mini-icon-btn" onClick={() => copy('二进制', binary)} aria-label="复制二进制"><Copy size={14} /></button>
          </div>
          <div>
            <span>BASE64</span>
            <code>{base64 || '—'}</code>
            <button type="button" className="mini-icon-btn" onClick={() => copy('Base64', base64)} aria-label="复制 Base64" disabled={!base64}><Copy size={14} /></button>
          </div>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={record} data-testid="binary-record">
            <Save size={15} /> 记录本次观察
          </button>
        </div>
      </section>
      <section className="panel">
        <h2>字节与比特</h2>
        {mode === 'number' && <p className="fine-print">共 4 个字节，从高位字节到低位字节排列。点击每个位（0/1）即可翻转；最高位对应 2³¹，最低位对应 2⁰。</p>}
        {mode === 'text' && <p className="fine-print">UTF-8 每个字节为 8 位。ASCII 字符占 1 字节，常见汉字通常占 3 字节。下方每个字节都可读取十六进制、十进制与二进制。</p>}
        <div className="byte-cards">
          {bytes.map((b, byteIndex) => (
            <div key={byteIndex} className="byte-card">
              <div className="byte-card-head">
                <span>byte[{byteIndex}]</span>
                <b className="mono">0x{b.toString(16).padStart(2, '0').toUpperCase()}</b>
              </div>
              <div className="bit-row">
                {Array.from({ length: 8 }, (_, k) => {
                  const bitIndex = 7 - k;
                  const on = Boolean(b & (1 << bitIndex));
                  const weight = byteIndex === 0 ? 2 ** (24 + bitIndex) : byteIndex === 1 ? 2 ** (16 + bitIndex) : byteIndex === 2 ? 2 ** (8 + bitIndex) : 2 ** bitIndex;
                  if (mode === 'number') {
                    return (
                      <button
                        key={k}
                        type="button"
                        className={`bit ${on ? 'on' : ''}`}
                        onClick={() => toggleBit(byteIndex, bitIndex)}
                        title={`权重 2^${Math.log2(weight)} = ${weight}`}
                        aria-label={`字节 ${byteIndex} 的第 ${bitIndex} 位，当前 ${on ? 1 : 0}`}
                      >
                        {on ? 1 : 0}
                      </button>
                    );
                  }
                  return <span key={k} className={`bit readonly ${on ? 'on' : ''}`}>{on ? 1 : 0}</span>;
                })}
              </div>
              <div className="byte-card-foot">
                <span>十进制 {b}</span>
                {mode === 'text' && <span>字符 {b >= 32 && b < 127 ? JSON.stringify(String.fromCharCode(b)) : '·'}</span>}
                {mode === 'number' && <span>高位字节</span>}
              </div>
            </div>
          ))}
          {bytes.length === 0 && <p className="hex-placeholder">输入文本或数字后显示字节。</p>}
        </div>
        <div className="callout">
          <b>为什么是 749？</b>
          <span>在十六进制中，749 是 <code>0x02ED</code>；在二进制中，它翻转的每一个位都对应一个 2 的幂。试着把它翻成 0x02EC 或 0x02FF，看看哪个位改变了。</span>
        </div>
      </section>
    </div>
  );
}

/* ---------------------------- Structure reconstruction ---------------------------- */

const TOKEN_ORDER: StructToken[] = ['ascii4', 'u8', 'u16', 'i16', 'u32', 'ascii2', 'checksum16'];

function StructureRestore() {
  const { recordExperiment, recordFlag, toast } = useGame();
  const [tokens, setTokens] = useState<StructToken[]>([]);
  const [addType, setAddType] = useState<StructToken>('ascii4');
  const lastLogged = useRef('');

  const evaluation = useMemo(() => evaluateStructure(tokens, structureRecordBytes), [tokens]);

  useEffect(() => {
    if (evaluation.passed) {
      const key = tokens.join(',');
      if (lastLogged.current !== key) {
        lastLogged.current = key;
        recordFlag('data.reconstruct');
        recordExperiment({
          lab: 'data',
          title: '结构还原 · LAB1 记录',
          summary: '成功还原 16 字节记录结构：ASCII×4（LAB1）→ uint8（版本 2）→ uint8（索引 7）→ uint16（计数 42）→ uint32（时间戳）→ int16（读数 −18）→ 校验和 uint16。魔数、版本、覆盖长度与校验和全部通过。',
          params: { 字段数: tokens.length, 总字节: evaluation.coverage, 校验和: evaluation.checksumStored ?? '—' },
          result: '完整性校验通过；索引 7 指向公开名录中不存在的实验室。',
          xpKey: 'data:structure',
          xp: 20,
        });
        toast('记录结构通过完整性校验，新档案已归档。', 'success');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evaluation.passed, tokens]);

  const addToken = () => {
    if (tokens.length >= 10) {
      toast('字段数量已到上限。', 'warn');
      return;
    }
    setTokens((prev) => [...prev, addType]);
  };

  const updateToken = (index: number, token: StructToken) => {
    setTokens((prev) => prev.map((t, i) => (i === index ? token : t)));
  };

  const move = (index: number, dir: -1 | 1) => {
    setTokens((prev) => {
      const next = [...prev];
      const j = index + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  };

  const rawHex = bytesToHex(structureRecordBytes);

  return (
    <div className="lab-grid lab-grid-side-wide">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>结构还原台</h2>
            <p>这是一条 16 字节的未知记录。根据字节特征与约束，把字段类型按顺序拼出来；每加一个字段，系统就按你的切分实时解码并重算校验和。</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTokens([])}>
            <RotateCcw size={14} /> 清空重来
          </button>
        </div>
        <div className="raw-dump">
          <span className="eyebrow">原始十六进制 · 16 字节</span>
          <code data-testid="structure-hex">{rawHex}</code>
          <div className="raw-ascii">
            {structureRecordBytes.map((b, i) => (
              <span key={i} title={`偏移 ${i} · 0x${b.toString(16).padStart(2, '0')}`}>{b >= 32 && b <= 126 ? String.fromCharCode(b) : '·'}</span>
            ))}
          </div>
        </div>
        <div className="byte-tape-wrap">
          <div className="byte-tape-head">
            <span className="eyebrow">字段拼图 · 16 格彩色长条</span>
            <span>{Math.min(16, evaluation.coverage)} / 16 格已覆盖</span>
          </div>
          <div className="byte-tape-scroll">
            <div className="byte-tape" data-testid="struct-tape">
              {structureRecordBytes.map((b, i) => {
                const segIndex = evaluation.segments.findIndex((seg) => i >= seg.offset && i < seg.offset + seg.length);
                const seg = segIndex >= 0 ? evaluation.segments[segIndex] : null;
                return (
                  <div
                    key={i}
                    className={`tape-cell ${seg ? `filled tape-c${segIndex % 7}` : ''}`}
                    title={seg ? `第 ${i} 格 · ${structTokenInfo[seg.token].label}` : `第 ${i} 格 · 还没有被字段覆盖`}
                  >
                    <small>{i}</small>
                    <b>{b.toString(16).padStart(2, '0').toUpperCase()}</b>
                  </div>
                );
              })}
            </div>
            {evaluation.segments.length > 0 && (
              <div className="tape-legend" aria-hidden="true">
                {evaluation.segments.map((seg, i) => (
                  <span key={i} className={`tape-piece tape-c${i % 7}`} style={{ flexGrow: Math.max(1, seg.length) }}>
                    {seg.token === 'checksum16' ? '校验和' : structTokenInfo[seg.token].label}
                  </span>
                ))}
              </div>
            )}
          </div>
          {tokens.length === 0 && (
            <p className="tape-hint">每加一块字段，对应的格子就会染上颜色。目标：把 16 格全部铺满，并且颜色分块和字段顺序对得上。</p>
          )}
        </div>
        <div className="constraint-list">
          <div className="constraint"><span>总长度</span><b>16 字节，字段恰好覆盖全部字节</b></div>
          <div className="constraint"><span>记录标签</span><b>前 4 字节为 ASCII 文本，且内容应为 LAB1</b></div>
          <div className="constraint"><span>版本</span><b>第 5 字节为无符号 8 位版本号，值应为 2</b></div>
          <div className="constraint"><span>尾部校验</span><b>最后 2 字节是前序字节求和的低 16 位（大端）</b></div>
          <div className="constraint"><span>中间字段</span><b>包含一个 8 位索引、一个 16 位无符号计数、一个 32 位时间戳和一个 16 位有符号读数</b></div>
        </div>
        <div className="builder-bar">
          <label className="field inline-field">
            <span>添加字段</span>
            <select className="input select" value={addType} onChange={(e) => setAddType(e.target.value as StructToken)} data-testid="struct-type-select">
              {TOKEN_ORDER.map((t) => (
                <option key={t} value={t}>
                  {structTokenInfo[t].label} · {structTokenInfo[t].length} 字节 — {structTokenInfo[t].hint}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-primary" onClick={addToken} data-testid="struct-add">
            <Plus size={16} /> 添加字段
          </button>
        </div>
        <div className="struct-rows" data-testid="struct-rows">
          {tokens.length === 0 && <p className="hex-placeholder">还没有字段。先从最明显的开头开始：前 4 个字节看起来像什么？</p>}
          {tokens.map((token, i) => {
            const seg = evaluation.segments[i];
            return (
              <div key={i} className={`struct-row ${evaluation.passed ? 'ok' : ''}`}>
                <span className="struct-index">{i + 1}</span>
                <select className="input select small-select" value={token} onChange={(e) => updateToken(i, e.target.value as StructToken)} aria-label={`第 ${i + 1} 个字段类型`}>
                  {TOKEN_ORDER.map((t) => (
                    <option key={t} value={t}>{structTokenInfo[t].label}</option>
                  ))}
                </select>
                <div className="struct-meta">
                  <span>偏移 {seg?.offset ?? '—'} · {seg?.length ?? '—'} 字节</span>
                  <code>{seg?.hex ?? '—'}</code>
                </div>
                <div className="struct-decoded">
                  <span>解码</span>
                  <b>{seg?.decoded ?? '—'}</b>
                </div>
                <div className="struct-actions">
                  <button type="button" className="mini-icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="上移字段"><ArrowUp size={14} /></button>
                  <button type="button" className="mini-icon-btn" onClick={() => move(i, 1)} disabled={i === tokens.length - 1} aria-label="下移字段"><ArrowDown size={14} /></button>
                  <button type="button" className="mini-icon-btn danger-text" onClick={() => setTokens((p) => p.filter((_, k) => k !== i))} aria-label="移除字段"><Trash2 size={14} /></button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <div className="stack-col">
        <section className={`panel ${evaluation.passed ? 'task-correct' : ''}`}>
          <div className="eyebrow">完整性校验</div>
          <h2>{evaluation.passed ? '结构成立' : '尚未通过'}</h2>
          <div className="check-list" data-testid="structure-checks">
            <div className={evaluation.fullyCovered ? 'pass' : ''}>
              {evaluation.fullyCovered ? <CheckCircle2 size={17} /> : <X size={17} />}
              <span>字段恰好覆盖 16 字节</span>
              <b>{evaluation.coverage} / {evaluation.total}</b>
            </div>
            <div className={evaluation.magicValid ? 'pass' : ''}>
              {evaluation.magicValid ? <CheckCircle2 size={17} /> : <X size={17} />}
              <span>魔数为 LAB1</span>
              <b>{evaluation.segments[0]?.token === 'ascii4' ? evaluation.segments[0].decoded : '—'}</b>
            </div>
            <div className={evaluation.versionValid ? 'pass' : ''}>
              {evaluation.versionValid ? <CheckCircle2 size={17} /> : <X size={17} />}
              <span>版本字段为 2</span>
              <b>{evaluation.segments[1]?.decoded ?? '—'}</b>
            </div>
            <div className={evaluation.checksumValid ? 'pass' : ''}>
              {evaluation.checksumValid ? <CheckCircle2 size={17} /> : <X size={17} />}
              <span>末尾 16 位校验和匹配</span>
              <b>{evaluation.checksumStored !== null ? `${evaluation.checksumStored} / 重算 ${evaluation.checksumComputed ?? '不匹配'}` : '未设置'}</b>
            </div>
            <div className={evaluation.passed ? 'pass' : ''}>
              {evaluation.passed ? <CheckCircle2 size={17} /> : <X size={17} />}
              <span>全部字段类型与顺序符合记录格式</span>
              <b>{tokens.length} / 7 字段</b>
            </div>
          </div>
          {evaluation.passed && (
            <div className="task-result" data-testid="structure-result">
              <div className="task-result-head"><CheckCircle2 size={20} /><b>完整性校验全部通过</b></div>
              <p>解码结果：标签 LAB1，版本 2，索引 7，计数 42，时间戳 1700003600，读数 −18，校验和 {evaluation.checksumStored}。索引 7 指向公开名录中不存在的第七间实验室——已写入实验日志。</p>
            </div>
          )}
          <div className="callout">
            <b>解码规则</b>
            <span>多字节整数均为大端序（高位字节在前）。例如 <code>00 2A</code> 作为 uint16 读作 42；<code>FF EE</code> 作为 int16 读作 −18。</span>
          </div>
        </section>
        <section className="panel">
          <h2>校验和怎么算</h2>
          <p className="fine-print">
            把校验和字段之前的每一个字节当作 0–255 的整数相加，再取二进制低 16 位（对 65536 取余）。如果末尾字段不是「校验和 uint16」，就无法通过校验。
          </p>
          <div className="byte-card-foot" style={{ marginTop: 12 }}>
            <span>当前已有字节和</span>
            <b className="mono">{tokens.slice(0, -1).reduce((sum, t) => sum + structTokenInfo[t].length, 0)} / 16</b>
          </div>
        </section>
      </div>
    </div>
  );
}

/* -------------------------------- Index Tracker -------------------------------- */

function IndexTracker() {
  const { recordExperiment, recordFlag, toast } = useGame();
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const puzzle = indexPuzzles[puzzleIndex];
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [solved, setSolved] = useState<string[]>([]);

  useEffect(() => {
    setStep(0);
    setAnswer('');
    setStatus('idle');
  }, [puzzleIndex]);

  const states = useMemo(() => runArrayOps(puzzle.initial, puzzle.ops, puzzle.ops.length), [puzzle]);
  const current = states[Math.min(step, states.length - 1)];
  const prev = step > 0 ? states[step - 1] : null;
  const currentOp = step > 0 ? puzzle.ops[step - 1] : null;
  const changedIdx = prev ? current.map((v, i) => (v !== prev[i] ? i : -1)).filter((i) => i >= 0) : [];

  const submit = () => {
    const n = Number(answer.trim());
    if (!Number.isFinite(n)) {
      toast('请输入一个数值作为 a[' + puzzle.targetIndex + '] 的最终值。', 'warn');
      return;
    }
    if (Math.abs(n - puzzle.answer) < 1e-9) {
      setStatus('correct');
      if (!solved.includes(puzzle.id)) setSolved((p) => [...p, puzzle.id]);
      recordFlag('data.index');
      recordExperiment({
        lab: 'data',
        title: `索引追踪 · ${puzzle.id} ${puzzle.title}`,
        summary: `按顺序执行 ${puzzle.ops.length} 步数组操作，推演得到最终 a[${puzzle.targetIndex}] = ${puzzle.answer}。${puzzle.brief}`,
        params: { 题号: puzzle.id, 操作步数: puzzle.ops.length, 目标索引: puzzle.targetIndex },
        result: `a[${puzzle.targetIndex}] = ${puzzle.answer}`,
        xpKey: `data:index:${puzzle.id}`,
        xp: 12,
      });
    } else {
      setStatus('wrong');
    }
  };

  return (
    <div className="lab-grid lab-grid-side-wide">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>数组索引追踪器</h2>
            <p>数组中的修改按时间顺序生效：后一步操作看到的是前一步改写后的结果。逐步推进，跟踪每个下标里的值。</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setStep(0); setAnswer(''); setStatus('idle'); }}>
            <RotateCcw size={14} /> 回到初始数组
          </button>
        </div>
        <div className="preset-row">
          {indexPuzzles.map((p, i) => (
            <button key={p.id} type="button" className={`chip-btn ${puzzleIndex === i ? 'active' : ''}`} onClick={() => setPuzzleIndex(i)}>
              {p.id} · {p.title}
              {solved.includes(p.id) && <Check size={13} />}
            </button>
          ))}
        </div>
        <div className="story-note">
          <b>{puzzle.id} 案情</b>
          <p>{puzzle.brief}</p>
        </div>
        <div className="array-stage">
          <div className="array-label">
            <span>数组 a</span>
            <Badge tone="accent">第 {step} / {puzzle.ops.length} 步</Badge>
          </div>
          <div className="array-cells" data-testid="array-cells">
            {current.map((v, i) => (
              <div key={i} className={`array-cell ${changedIdx.includes(i) ? 'changed' : ''}`}>
                <span>a[{i}]</span>
                <b>{v}</b>
                {prev && prev[i] !== v && <small>{prev[i]} →</small>}
              </div>
            ))}
          </div>
          <div className="array-indexes" aria-hidden="true">
            {current.map((_, i) => <span key={i}>{i}</span>)}
          </div>
        </div>
        <SliderRow label="执行步数" value={step} min={0} max={puzzle.ops.length} step={1} onChange={(v) => { setStep(Math.round(v)); setStatus('idle'); }} hint={`共 ${puzzle.ops.length} 步操作`} testId="array-step" />
        <div className="op-list">
          {puzzle.ops.map((op, i) => (
            <div key={i} className={`op-item ${step === i + 1 ? 'current' : ''} ${step > i + 1 ? 'done' : ''}`}>
              <span className="op-num">{step > i + 1 ? <Check size={13} /> : i + 1}</span>
              <code>{op.label}</code>
            </div>
          ))}
        </div>
      </section>
      <div className="stack-col">
        <section className="panel">
          <h2>状态对照</h2>
          <div className="table-scroll">
            <table className="data-table mono-table">
              <thead>
                <tr>
                  <th>步骤</th>
                  {current.map((_, i) => <th key={i}>a[{i}]</th>)}
                </tr>
              </thead>
              <tbody>
                {states.map((arr, s) => (
                  <tr key={s} className={s === step ? 'row-highlight' : ''}>
                    <td>{s === 0 ? '初始' : `#${s}`}</td>
                    {arr.map((v, i) => (
                      <td key={i} className={s > 0 && states[s - 1][i] !== v ? 'cell-changed' : ''}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {currentOp && (
            <div className="callout">
              <b>本步操作</b>
              <span><code>{currentOp.label}</code>。高亮单元格是这一步实际改变的位置。</span>
            </div>
          )}
        </section>
        <section className={`panel task-panel ${status === 'correct' ? 'task-correct' : ''}`}>
          <div className="eyebrow">推演任务 · {puzzle.id}</div>
          <h2>{puzzle.question}</h2>
          {status === 'correct' ? (
            <div className="task-result" data-testid="array-result">
              <div className="task-result-head"><CheckCircle2 size={20} /><b>a[{puzzle.targetIndex}] = {puzzle.answer}，推演正确</b></div>
              <p>把步数滑到最后一步，就能看到完整状态表。每一次 swap 与赋值都改变了后续操作面对的下标含义。</p>
            </div>
          ) : (
            <>
              {status === 'wrong' && <div className="inline-error"><X size={15} /> 这个值还不对。把步数滑到最后，再检查每一步是否作用在“当时的数组”上。</div>}
              <div className="answer-row">
                <input
                  className="input"
                  value={answer}
                  onChange={(e) => { setAnswer(e.target.value); if (status === 'wrong') setStatus('idle'); }}
                  placeholder={`最终 a[${puzzle.targetIndex}] = ?`}
                  inputMode="numeric"
                  onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
                  data-testid="array-answer"
                />
                <button type="button" className="btn btn-primary" onClick={submit} data-testid="array-submit">验证答案</button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------------------------------- Data Lab ---------------------------------- */

const TABS = [
  { id: 'archive', label: '档案差分' },
  { id: 'binary', label: '进制与位' },
  { id: 'structure', label: '结构还原' },
  { id: 'index', label: '索引追踪' },
];

export default function DataLab() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab = TABS.some((t) => t.id === requested) ? (requested as string) : 'archive';
  const setTab = (id: string) => {
    const next = new URLSearchParams(searchParams);
    if (id === 'archive') next.delete('tab');
    else next.set('tab', id);
    setSearchParams(next, { replace: true });
  };
  return (
    <LabFrame lab="data" subnav={<Tabs tabs={TABS} active={tab} onChange={setTab} ariaLabel="数据考古室实验" className="lab-tabs" />}>
      {tab === 'archive' && <ArchiveDiff />}
      {tab === 'binary' && <BinaryTool />}
      {tab === 'structure' && <StructureRestore />}
      {tab === 'index' && <IndexTracker />}
    </LabFrame>
  );
}
