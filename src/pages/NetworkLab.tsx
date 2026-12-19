import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  CircleDot,
  Link2,
  MousePointer2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Route,
  Save,
  Send,
  Trash2,
  Unlink,
  Wrench,
  X,
} from 'lucide-react';
import LabFrame from '../components/LabFrame';
import { Badge, Tabs } from '../components/ui';
import { ConfirmModal } from '../components/Modal';
import { useGame } from '../core/store';
import {
  NetNode,
  NodeKind,
  PacketRequest,
  SimulationResult,
  StaticRoute,
  Topology,
  TraceEvent,
  cloneTopology,
  createBaseTopology,
  createMissions,
  formatDnsRecords,
  formatRoutes,
  isValidIp,
  parseDnsRecords,
  parseRoutes,
  simulatePacket,
} from '../core/network/engine';

const SANDBOX_KEY = 'idea-lab-topology-v1';
const VIEW_W = 900;
const VIEW_H = 560;

const KIND_COLOR: Record<NodeKind, { stroke: string; fill: string; glyph: string }> = {
  client: { stroke: '#5b8def', fill: '#5b8def', glyph: '终' },
  dns: { stroke: '#f5a524', fill: '#f5a524', glyph: 'D' },
  router: { stroke: '#30c27a', fill: '#30c27a', glyph: 'R' },
  server: { stroke: '#38bdf8', fill: '#38bdf8', glyph: 'S' },
  proxy: { stroke: '#a78bfa', fill: '#a78bfa', glyph: 'P' },
};

const EVENT_TONE: Record<TraceEvent['kind'], string> = {
  info: 'muted',
  dns: 'amber',
  hop: 'blue',
  port: 'rose',
  proxy: 'violet',
  success: 'green',
  error: 'rose',
};

const EVENT_LABEL: Record<TraceEvent['kind'], string> = {
  info: '信息',
  dns: 'DNS',
  hop: '转发',
  port: '端口',
  proxy: '代理',
  success: '成功',
  error: '错误',
};

function loadSandboxTopology(): Topology {
  try {
    const raw = localStorage.getItem(SANDBOX_KEY);
    if (raw) {
      const t = JSON.parse(raw) as Topology;
      if (t && Array.isArray(t.nodes) && Array.isArray(t.links) && t.nodes.length >= 1) {
        const ok = t.nodes.every(
          (n) =>
            n &&
            typeof n.id === 'string' &&
            typeof n.ip === 'string' &&
            isValidIp(n.ip) &&
            typeof n.x === 'number' &&
            typeof n.y === 'number' &&
            Array.isArray(n.ports) &&
            Array.isArray(n.routes),
        );
        if (ok) return t;
      }
    }
  } catch {
    /* fall through */
  }
  return createBaseTopology();
}

function edgeKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/* ------------------------------- Node inspector ------------------------------- */

interface NodeDraft {
  name: string;
  kind: NodeKind;
  ip: string;
  prefix: string;
  gateway: string;
  ports: string;
  routes: string;
  dns: string;
  proxyHost: string;
  proxyPort: string;
}

function draftFromNode(node: NetNode): NodeDraft {
  return {
    name: node.name,
    kind: node.kind,
    ip: node.ip,
    prefix: String(node.prefix),
    gateway: node.gateway,
    ports: node.ports.join(', '),
    routes: formatRoutes(node.routes),
    dns: formatDnsRecords(node.dnsRecords),
    proxyHost: node.proxyForward?.host ?? '',
    proxyPort: node.proxyForward ? String(node.proxyForward.port) : '',
  };
}

function NodeInspector({
  node,
  onApply,
  onDelete,
  onClose,
}: {
  node: NetNode;
  onApply: (patch: Partial<NetNode>) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<NodeDraft>(() => draftFromNode(node));
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setDraft(draftFromNode(node));
    setErrors([]);
  }, [node]);

  const set = <K extends keyof NodeDraft>(key: K, value: NodeDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const apply = () => {
    const errs: string[] = [];
    const name = draft.name.trim().slice(0, 18);
    if (!name) errs.push('节点名称不能为空。');
    if (!isValidIp(draft.ip.trim())) errs.push('IP 地址格式无效，应为 a.b.c.d（每段 0–255）。');
    const prefix = Number(draft.prefix);
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) errs.push('子网前缀应为 0–32 的整数。');
    const gateway = draft.gateway.trim();
    if (gateway && !isValidIp(gateway)) errs.push('网关格式无效；没有默认网关时请留空。');
    const portParts = draft.ports.split(/[,\s，、]+/).filter(Boolean);
    const ports: number[] = [];
    for (const p of portParts) {
      const n = Number(p);
      if (!Number.isInteger(n) || n < 1 || n > 65535) errs.push(`端口「${p}」无效，应为 1–65535 的整数。`);
      else if (!ports.includes(n)) ports.push(n);
    }
    if (ports.length > 12) errs.push('单个节点最多开放 12 个端口。');
    const { routes, errors: routeErrors } = parseRoutes(draft.routes);
    errs.push(...routeErrors);
    const { records, errors: dnsErrors } = draft.kind === 'dns' ? parseDnsRecords(draft.dns) : { records: {}, errors: [] };
    errs.push(...dnsErrors);
    let proxyForward: NetNode['proxyForward'];
    if (draft.kind === 'proxy') {
      const host = draft.proxyHost.trim();
      const port = Number(draft.proxyPort);
      if (!host || (!isValidIp(host) && !/^[A-Za-z0-9.-]+$/.test(host))) errs.push('代理转发目标主机无效。');
      if (!Number.isInteger(port) || port < 1 || port > 65535) errs.push('代理转发端口应为 1–65535。');
      proxyForward = { host, port: Number.isInteger(port) ? port : 80 };
    }
    if (errs.length) {
      setErrors(Array.from(new Set(errs)));
      return;
    }
    setErrors([]);
    onApply({
      name,
      kind: draft.kind,
      ip: draft.ip.trim(),
      prefix,
      gateway,
      ports,
      routes,
      dnsRecords: records,
      proxyForward,
    });
  };

  return (
    <div className="inspector" data-testid="node-inspector">
      <div className="inspector-head">
        <div>
          <div className="eyebrow">节点检查器</div>
          <h3>{node.name}</h3>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭检查器"><X size={16} /></button>
      </div>
      <div className="inspector-form">
        <div className="two-col tight">
          <label className="field">
            <span>名称</span>
            <input className="input" value={draft.name} onChange={(e) => set('name', e.target.value)} maxLength={18} data-testid="node-name" />
          </label>
          <label className="field">
            <span>类型</span>
            <select className="input select" value={draft.kind} onChange={(e) => set('kind', e.target.value as NodeKind)} data-testid="node-kind">
              {(Object.keys(KIND_COLOR) as NodeKind[]).map((k) => (
                <option key={k} value={k}>
                  {{ client: '终端 client', dns: 'DNS 服务器', router: '路由器 router', server: '服务器 server', proxy: '代理 proxy' }[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="two-col tight">
          <label className="field">
            <span>IP 地址</span>
            <input className="input input-mono" value={draft.ip} onChange={(e) => set('ip', e.target.value)} spellCheck={false} data-testid="node-ip" />
          </label>
          <label className="field">
            <span>子网前缀 / 掩码长度</span>
            <input className="input input-mono" value={draft.prefix} onChange={(e) => set('prefix', e.target.value)} inputMode="numeric" data-testid="node-prefix" />
          </label>
        </div>
        <label className="field">
          <span>默认网关（可留空）</span>
          <input className="input input-mono" value={draft.gateway} onChange={(e) => set('gateway', e.target.value)} placeholder="例如 10.0.1.1" spellCheck={false} data-testid="node-gateway" />
        </label>
        <label className="field">
          <span>开放端口（逗号分隔）</span>
          <input className="input input-mono" value={draft.ports} onChange={(e) => set('ports', e.target.value)} placeholder="例如 80, 443" data-testid="node-ports" />
        </label>
        <label className="field">
          <span>静态路由（每行一条：目标网段/前缀 via 下一跳）</span>
          <textarea
            className="input textarea input-mono"
            rows={3}
            value={draft.routes}
            onChange={(e) => set('routes', e.target.value)}
            placeholder="10.0.2.0/24 via 10.0.2.1"
            spellCheck={false}
            data-testid="node-routes"
          />
        </label>
        {draft.kind === 'dns' && (
          <label className="field">
            <span>DNS 记录（每行：域名=IP）</span>
            <textarea
              className="input textarea input-mono"
              rows={3}
              value={draft.dns}
              onChange={(e) => set('dns', e.target.value)}
              placeholder="idea.lab=10.0.2.80"
              spellCheck={false}
              data-testid="node-dns"
            />
          </label>
        )}
        {draft.kind === 'proxy' && (
          <div className="two-col tight">
            <label className="field">
              <span>代理转发目标主机</span>
              <input className="input input-mono" value={draft.proxyHost} onChange={(e) => set('proxyHost', e.target.value)} placeholder="10.0.2.80" spellCheck={false} data-testid="node-proxy-host" />
            </label>
            <label className="field">
              <span>代理转发目标端口</span>
              <input className="input input-mono" value={draft.proxyPort} onChange={(e) => set('proxyPort', e.target.value)} inputMode="numeric" data-testid="node-proxy-port" />
            </label>
          </div>
        )}
      </div>
      {errors.length > 0 && (
        <div className="inline-error inspector-errors" role="alert">
          <div>{errors.map((e) => <p key={e}>{e}</p>)}</div>
        </div>
      )}
      <div className="inspector-actions">
        <button type="button" className="btn btn-primary btn-sm" onClick={apply} data-testid="node-apply">
          <Save size={14} /> 应用配置
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(draftFromNode(node)); setErrors([]); }}>
          还原
        </button>
        <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => setConfirmDelete(true)}>
          <Trash2 size={14} /> 删除节点
        </button>
      </div>
      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`删除节点「${node.name}」？`}
        description="与它相连的链路也会被移除。此操作只影响当前虚拟拓扑。"
        confirmLabel="删除节点"
        danger
        onConfirm={onDelete}
      />
    </div>
  );
}

/* ---------------------------------- Network ---------------------------------- */

const TABS = [
  { id: 'sandbox', label: '拓扑沙盘' },
  { id: 'missions', label: '故障排查' },
];

export default function NetworkLab() {
  const { state, recordFlag, recordExperiment, toast } = useGame();
  const missions = useMemo(() => createMissions(), []);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: 'sandbox' | 'missions' = searchParams.get('tab') === 'missions' ? 'missions' : 'sandbox';
  const setTab = useCallback(
    (next: 'sandbox' | 'missions') => {
      const params = new URLSearchParams(searchParams);
      if (next === 'sandbox') params.delete('tab');
      else params.set('tab', next);
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams],
  );
  const [missionIndex, setMissionIndex] = useState(0);
  const [sandboxTopology, setSandboxTopology] = useState<Topology>(() => loadSandboxTopology());
  const [missionTopology, setMissionTopology] = useState<Topology>(() => cloneTopology(missions[0].topology));
  const [sandboxRequest, setSandboxRequest] = useState<PacketRequest>({
    sourceId: 'c1',
    targetHost: 'idea.lab',
    port: 80,
    mode: 'direct',
    proxyId: 'proxy1',
    dnsServerId: 'dns1',
  });
  const [editMode, setEditMode] = useState<'select' | 'link'>('select');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [pendingLink, setPendingLink] = useState<string | null>(null);
  const [confirmResetTopology, setConfirmResetTopology] = useState(false);
  const [showHints, setShowHints] = useState(false);

  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [simRequest, setSimRequest] = useState<PacketRequest | null>(null);
  const [animStatus, setAnimStatus] = useState<'idle' | 'playing' | 'paused' | 'done'>('idle');
  const [animT, setAnimT] = useState(0);
  const [runId, setRunId] = useState(0);
  const finalizedRef = useRef(-1);
  const dragRef = useRef<{ id: string; offX: number; offY: number; startX: number; startY: number; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const mission = missions[missionIndex];
  const topology = tab === 'sandbox' ? sandboxTopology : missionTopology;
  const setTopology = tab === 'sandbox' ? setSandboxTopology : setMissionTopology;

  const selectedNode = topology.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedLink = topology.links.find((l) => l.id === selectedLinkId) ?? null;

  // Persist sandbox topology locally.
  useEffect(() => {
    try {
      localStorage.setItem(SANDBOX_KEY, JSON.stringify(sandboxTopology));
    } catch {
      /* ignore quota */
    }
  }, [sandboxTopology]);

  const resetSim = useCallback(() => {
    setSimResult(null);
    setSimRequest(null);
    setAnimStatus('idle');
    setAnimT(0);
  }, []);

  // Load mission topology when mission changes.
  useEffect(() => {
    setMissionTopology(cloneTopology(missions[missionIndex].topology));
    setSelectedNodeId(null);
    setSelectedLinkId(null);
    setPendingLink(null);
    setEditMode('select');
    setShowHints(false);
    resetSim();
  }, [missionIndex, missions, resetSim]);

  const switchTab = (next: string) => {
    setTab(next as 'sandbox' | 'missions');
    setSelectedNodeId(null);
    setSelectedLinkId(null);
    setPendingLink(null);
    setEditMode('select');
    setShowHints(false);
    resetSim();
  };

  // Keep sandbox request pointing at a valid node.
  useEffect(() => {
    if (tab === 'sandbox' && !sandboxTopology.nodes.some((n) => n.id === sandboxRequest.sourceId)) {
      const firstClient = sandboxTopology.nodes.find((n) => n.kind === 'client') ?? sandboxTopology.nodes[0];
      setSandboxRequest((r) => ({ ...r, sourceId: firstClient?.id ?? '' }));
    }
  }, [tab, sandboxTopology, sandboxRequest.sourceId]);

  const updateNode = (id: string, patch: Partial<NetNode>) => {
    setTopology((prev) => ({ ...prev, nodes: prev.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));
  };

  const moveNode = (id: string, x: number, y: number) => {
    setTopology((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === id ? { ...n, x: Math.max(52, Math.min(VIEW_W - 52, x)), y: Math.max(46, Math.min(VIEW_H - 52, y)) } : n)),
    }));
  };

  const addNode = () => {
    const count = topology.nodes.length + 1;
    let ip = `10.0.3.${10 + count}`;
    let n = 10 + count;
    while (topology.nodes.some((node) => node.ip === ip)) {
      n++;
      ip = `10.0.3.${n}`;
    }
    const id = `n${Date.now().toString(36)}`;
    const newNode: NetNode = {
      id,
      name: `新节点 ${count}`,
      kind: 'client',
      x: 150 + (count * 73) % 620,
      y: 200 + (count * 97) % 260,
      ip,
      prefix: 24,
      gateway: '10.0.1.1',
      ports: [],
      routes: [],
      dnsRecords: {},
    };
    setTopology((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(id);
    setSelectedLinkId(null);
    setEditMode('select');
    toast('已添加节点。在检查器中修改它的类型、IP、端口或路由。', 'info');
  };

  const deleteNode = (id: string) => {
    setTopology((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((n) => n.id !== id),
      links: prev.links.filter((l) => l.a !== id && l.b !== id),
    }));
    setSelectedNodeId(null);
    setSelectedLinkId(null);
    toast('节点及其链路已删除。', 'info');
  };

  const deleteSelectedLink = () => {
    if (!selectedLinkId) return;
    setTopology((prev) => ({ ...prev, links: prev.links.filter((l) => l.id !== selectedLinkId) }));
    setSelectedLinkId(null);
    toast('链路已移除。', 'info');
  };

  const handleNodeClick = (id: string) => {
    if (editMode === 'link') {
      if (!pendingLink) {
        setPendingLink(id);
        toast('已选择起点，请点击第二个节点完成连线。', 'info');
        return;
      }
      if (pendingLink === id) {
        setPendingLink(null);
        toast('已取消连线。', 'info');
        return;
      }
      const exists = topology.links.some((l) => edgeKey(l.a, l.b) === edgeKey(pendingLink, id));
      if (exists) toast('这两个节点之间已经存在链路。', 'warn');
      else {
        setTopology((prev) => ({ ...prev, links: [...prev.links, { id: `l_${Date.now().toString(36)}`, a: pendingLink, b: id }] }));
        toast('链路已建立。', 'success');
      }
      setPendingLink(null);
      return;
    }
    setSelectedNodeId(id);
    setSelectedLinkId(null);
  };

  const svgPoint = (e: ReactPointerEvent): { x: number; y: number } => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: ((e.clientX - rect.left) / rect.width) * VIEW_W, y: ((e.clientY - rect.top) / rect.height) * VIEW_H };
  };

  const activeRequest = tab === 'sandbox' ? sandboxRequest : mission.request;

  /* ------------------------------- Simulation ------------------------------- */

  const runSimulation = (req: PacketRequest) => {
    const result = simulatePacket(topology, req);
    setSimResult(result);
    setSimRequest(req);
    setAnimT(0);
    setAnimStatus(result.events.length > 0 ? 'playing' : 'done');
    setRunId((n) => n + 1);
  };

  const duration = simResult ? Math.max(1.15, simResult.events.length * 0.36) : 1;

  useEffect(() => {
    if (animStatus !== 'playing' || !simResult) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setAnimT((prev) => Math.min(duration, prev + dt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animStatus, simResult, duration]);

  useEffect(() => {
    if (animStatus === 'playing' && simResult && animT >= duration - 1e-6) {
      setAnimStatus('done');
    }
  }, [animT, duration, animStatus, simResult]);

  // Finalize a completed packet simulation: persist flags, logs, mission completion.
  useEffect(() => {
    if (animStatus !== 'done' || !simResult || !simRequest || finalizedRef.current === runId) return;
    finalizedRef.current = runId;
    if (!simResult.ok) return;
    if (tab === 'missions') {
      const key = `network.mission.${mission.index}`;
      const firstSolve = !state.progress.flags[key];
      recordFlag('network.fault');
      recordFlag(key);
      if (simResult.hops >= 3) recordFlag('network.trace');
      if (mission.request.mode === 'proxy') recordFlag('network.proxy');
      if (firstSolve) {
        recordExperiment({
          lab: 'network',
          title: `故障修复 · ${mission.index}. ${mission.title}`,
          summary: `${mission.successNote} 验证传输：${simResult.summary}。`,
          params: { 场景: mission.index, 目标: `${mission.request.targetHost}:${mission.request.port}`, 模式: mission.request.mode === 'proxy' ? '经代理' : '直连', 路径: simResult.path.join(' → ') },
          result: simResult.summary,
          xpKey: `network:mission:${mission.index}`,
          xp: 20,
        });
        toast(`故障场景「${mission.title}」已修复，记录已归档。`, 'success');
      }
    } else {
      if (simResult.hops >= 3) recordFlag('network.trace');
      if (sandboxRequest.mode === 'proxy') recordFlag('network.proxy');
      const title = sandboxRequest.mode === 'proxy' ? `经代理发送 · ${sandboxRequest.targetHost}:${sandboxRequest.port}` : `拓扑传输 · ${sandboxRequest.targetHost}:${sandboxRequest.port}`;
      recordExperiment({
        lab: 'network',
        title,
        summary: `${simResult.summary}。路径：${simResult.path.map((id) => topology.nodes.find((n) => n.id === id)?.name ?? id).join(' → ') || '未发出'}。`,
        params: { 模式: sandboxRequest.mode === 'proxy' ? '经代理' : '直连', 目标: `${sandboxRequest.targetHost}:${sandboxRequest.port}`, 源节点: topology.nodes.find((n) => n.id === sandboxRequest.sourceId)?.name ?? sandboxRequest.sourceId, 跳数: simResult.hops },
        result: simResult.summary,
        xpKey: sandboxRequest.mode === 'proxy' ? 'network:sandbox-proxy' : simResult.hops >= 3 ? 'network:sandbox-trace' : 'network:sandbox-run',
        xp: 10,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animStatus, runId]);

  const visibleEvents = useMemo(() => {
    if (!simResult) return [];
    if (animStatus === 'done') return simResult.events;
    const ratio = Math.min(1, animT / duration);
    const count = Math.max(1, Math.min(simResult.events.length, Math.ceil(ratio * simResult.events.length)));
    return simResult.events.slice(0, count);
  }, [simResult, animT, duration, animStatus]);

  const packet = useMemo(() => {
    if (!simResult || !simResult.path.length) return null;
    const ratio = animStatus === 'done' ? 1 : Math.min(1, animT / duration);
    const pathNodes = simResult.path.map((id) => topology.nodes.find((n) => n.id === id)).filter((n): n is NetNode => Boolean(n));
    if (!pathNodes.length) return null;
    const hopFloat = ratio * (pathNodes.length - 1);
    const i = Math.min(pathNodes.length - 2, Math.floor(hopFloat));
    if (pathNodes.length === 1 || i < 0) return { x: pathNodes[0].x, y: pathNodes[0].y };
    const frac = hopFloat - i;
    const a = pathNodes[i];
    const b = pathNodes[i + 1];
    return { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac };
  }, [simResult, animT, duration, animStatus, topology.nodes]);

  const activeEdges = useMemo(() => {
    const set = new Set<string>();
    if (!simResult) return set;
    for (let i = 0; i < simResult.path.length - 1; i++) set.add(edgeKey(simResult.path[i], simResult.path[i + 1]));
    return set;
  }, [simResult]);

  const resetTopology = () => {
    if (tab === 'sandbox') {
      setSandboxTopology(createBaseTopology());
      setSandboxRequest({ sourceId: 'c1', targetHost: 'idea.lab', port: 80, mode: 'direct', proxyId: 'proxy1', dnsServerId: 'dns1' });
    } else {
      setMissionTopology(cloneTopology(mission.topology));
    }
    setSelectedNodeId(null);
    setSelectedLinkId(null);
    setPendingLink(null);
    resetSim();
    toast(tab === 'sandbox' ? '沙盘已恢复为研究所骨干网。' : '已恢复为故障现场。', 'info');
  };

  const nodeName = (id?: string) => topology.nodes.find((n) => n.id === id)?.name ?? '—';

  return (
    <LabFrame
      lab="network"
      subnav={<Tabs tabs={TABS} active={tab} onChange={switchTab} ariaLabel="网络实验室实验" className="lab-tabs" />}
    >
      {tab === 'missions' && (
        <div className="mission-strip">
          {missions.map((m, i) => {
            const solved = Boolean(state.progress.flags[`network.mission.${m.index}`]);
            return (
              <button key={m.id} type="button" className={`mission-card ${i === missionIndex ? 'active' : ''} ${solved ? 'solved' : ''}`} onClick={() => setMissionIndex(i)} data-testid={`mission-${m.index}`}>
                <span className="mission-num">{solved ? <CheckCircle2 size={17} /> : `0${m.index}`}</span>
                <span>
                  <strong>{m.title}</strong>
                  <small>{solved ? '已修复' : '待排查'}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="network-toolbar">
        <div className="segmented small">
          <button type="button" className={editMode === 'select' ? 'active' : ''} onClick={() => { setEditMode('select'); setPendingLink(null); }} data-testid="net-mode-select">
            <MousePointer2 size={14} /> 选择 / 拖动
          </button>
          <button type="button" className={editMode === 'link' ? 'active' : ''} onClick={() => { setEditMode('link'); setPendingLink(null); }} data-testid="net-mode-link">
            <Link2 size={14} /> 连线模式
          </button>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={addNode} data-testid="net-add-node">
          <Plus size={15} /> 添加节点
        </button>
        {selectedLink && (
          <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={deleteSelectedLink}>
            <Unlink size={15} /> 删除链路：{nodeName(selectedLink.a)} ↔ {nodeName(selectedLink.b)}
          </button>
        )}
        <span className="toolbar-spacer" />
        <span className="net-hint">{editMode === 'link' ? (pendingLink ? `已选起点：${nodeName(pendingLink)}，请点击终点` : '依次点击两个节点建立链路') : '拖动节点调整位置；点击节点编辑配置；点击链路可删除'}</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmResetTopology(true)} data-testid="net-reset-topology">
          <RotateCcw size={14} /> {tab === 'sandbox' ? '恢复骨干网' : '恢复故障现场'}
        </button>
      </div>

      <div className="network-grid">
        <section className="panel topology-panel">
          <div className="topology-head">
            <div>
              <h2>{tab === 'sandbox' ? topology.name : `场景 ${mission.index} · ${mission.title}`}</h2>
              <p>{tab === 'sandbox' ? '研究所骨干网原型。所有传输都发生在这个本地模拟器中，不会接触真实网络。' : mission.brief}</p>
            </div>
            <div className="topo-legend">
              {(Object.keys(KIND_COLOR) as NodeKind[]).map((k) => (
                <span key={k}><i style={{ background: KIND_COLOR[k].stroke }} /> {{ client: '终端', dns: 'DNS', router: '路由', server: '服务', proxy: '代理' }[k]}</span>
              ))}
            </div>
          </div>
          <div className="topology-svg-wrap">
            <svg
              ref={svgRef}
              className={`topology-svg mode-${editMode}`}
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              role="img"
              aria-label="可交互的网络拓扑图"
              onPointerMove={(e) => {
                const d = dragRef.current;
                if (!d) return;
                if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 5) d.moved = true;
                if (d.moved) {
                  const p = svgPoint(e);
                  moveNode(d.id, p.x - d.offX, p.y - d.offY);
                }
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              onPointerCancel={() => {
                dragRef.current = null;
              }}
            >
              <defs>
                <pattern id="topo-grid" width="36" height="36" patternUnits="userSpaceOnUse">
                  <circle cx="1.5" cy="1.5" r="1.1" className="topo-dot" />
                </pattern>
              </defs>
              <rect
                x="0"
                y="0"
                width={VIEW_W}
                height={VIEW_H}
                fill="url(#topo-grid)"
                onPointerDown={(e) => {
                  if (e.target === e.currentTarget) {
                    setSelectedLinkId(null);
                    setSelectedNodeId(null);
                  }
                }}
              />
              {topology.links.map((link) => {
                const a = topology.nodes.find((n) => n.id === link.a);
                const b = topology.nodes.find((n) => n.id === link.b);
                if (!a || !b) return null;
                const active = activeEdges.has(edgeKey(link.a, link.b));
                const selected = selectedLinkId === link.id;
                return (
                  <g
                    key={link.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedLinkId(link.id);
                      setSelectedNodeId(null);
                    }}
                    className="topo-link"
                  >
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="topo-link-hit" />
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`topo-link-line ${active ? 'active' : ''} ${selected ? 'selected' : ''}`} />
                  </g>
                );
              })}
              {/* Packet path highlight */}
              {simResult &&
                simResult.path.slice(0, -1).map((id, i) => {
                  const a = topology.nodes.find((n) => n.id === id);
                  const b = topology.nodes.find((n) => n.id === simResult.path[i + 1]);
                  if (!a || !b) return null;
                  return <line key={`p${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="topo-path-glow" />;
                })}
              {topology.nodes.map((node) => {
                const colors = KIND_COLOR[node.kind];
                const selected = selectedNodeId === node.id;
                const linking = pendingLink === node.id;
                return (
                  <g
                    key={node.id}
                    className={`topo-node ${selected ? 'selected' : ''} ${linking ? 'linking' : ''}`}
                    transform={`translate(${node.x} ${node.y})`}
                    data-testid={`topology-node-${node.id}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (editMode !== 'link') {
                        const p = svgPoint(e);
                        dragRef.current = { id: node.id, offX: p.x - node.x, offY: p.y - node.y, startX: e.clientX, startY: e.clientY, moved: false };
                        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                      }
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      const d = dragRef.current;
                      if (editMode === 'link') {
                        handleNodeClick(node.id);
                        return;
                      }
                      if (d && d.id === node.id) {
                        const wasMoved = d.moved;
                        dragRef.current = null;
                        if (!wasMoved) handleNodeClick(node.id);
                      }
                    }}
                  >
                    {selected && <circle r="36" className="topo-node-halo" style={{ stroke: colors.stroke }} />}
                    {linking && <circle r="38" className="topo-node-link-halo" />}
                    <circle r="27" fill="var(--surface-solid)" stroke={colors.stroke} strokeWidth="2.2" className="topo-node-body" />
                    <circle r="17" fill={colors.fill} opacity="0.16" />
                    <text textAnchor="middle" y="5" className="topo-node-glyph" fill={colors.stroke}>
                      {colors.glyph}
                    </text>
                    <text textAnchor="middle" y="48" className="topo-node-name">
                      {node.name}
                    </text>
                    <text textAnchor="middle" y="64" className="topo-node-ip">
                      {node.ip}/{node.prefix}
                    </text>
                    {node.kind === 'dns' && <circle cx="20" cy="-19" r="8" className="topo-port-dot" />}
                    {node.kind === 'server' && node.ports.slice(0, 2).map((p, i) => (
                      <g key={p} transform={`translate(${25 + i * 27} -25)`}>
                        <rect width="24" height="15" rx="6" className="topo-port-pill" />
                        <text textAnchor="middle" y="11" className="topo-port-text">{p}</text>
                      </g>
                    ))}
                  </g>
                );
              })}
              {packet && (
                <g transform={`translate(${packet.x} ${packet.y})`} className="topo-packet" data-testid="packet-dot">
                  <circle r="14" className={simResult?.ok && animStatus === 'done' ? 'packet-ring ok' : 'packet-ring'} />
                  <circle r="6" className="packet-core" />
                </g>
              )}
            </svg>
          </div>
          {editMode === 'link' && (
            <div className="link-banner">
              <Link2 size={15} /> 连线模式：{pendingLink ? `起点「${nodeName(pendingLink)}」已选，点击另一个节点完成连线。` : '点击第一个节点作为起点。'}
            </div>
          )}
        </section>

        <aside className="panel inspector-panel">
          {selectedNode ? (
            <NodeInspector
              node={selectedNode}
              onApply={(patch) => {
                updateNode(selectedNode.id, patch);
                toast(`节点「${patch.name ?? selectedNode.name}」的配置已应用。`, 'success');
              }}
              onDelete={() => deleteNode(selectedNode.id)}
              onClose={() => setSelectedNodeId(null)}
            />
          ) : (
            <div className="inspector-empty">
              <div className="eyebrow">节点检查器</div>
              <h2>选择一个节点</h2>
              <p>点击拓扑图中的任意节点，修改它的 IP、网关、开放端口、静态路由、DNS 记录或代理转发目标。</p>
              <div className="node-quick-list">
                {topology.nodes.map((n) => (
                  <button key={n.id} type="button" className="node-quick" onClick={() => { setSelectedNodeId(n.id); setEditMode('select'); }}>
                    <i style={{ background: KIND_COLOR[n.kind].stroke }} />
                    <span>{n.name}</span>
                    <small className="mono">{n.ip}</small>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
              <div className="callout">
                <b>虚拟网络说明</b>
                <span>路由器没有“自动学习”路由：跨网段转发必须依赖默认网关或静态路由。DNS、代理与端口检查都按真实协议层次逐步模拟。</span>
              </div>
            </div>
          )}
        </aside>
      </div>

      <div className="network-bottom">
        <section className="panel transfer-panel">
          {tab === 'sandbox' ? (
            <>
              <div className="panel-head compact">
                <div>
                  <h2>传输终端</h2>
                  <p>发送一个模拟数据包，观察 DNS 解析、逐跳转发、端口检查与代理转发。</p>
                </div>
              </div>
              <div className="transfer-form">
                <label className="field">
                  <span>源终端</span>
                  <select className="input select" value={sandboxRequest.sourceId} onChange={(e) => setSandboxRequest((r) => ({ ...r, sourceId: e.target.value }))} data-testid="req-source">
                    {topology.nodes.map((n) => (
                      <option key={n.id} value={n.id}>{n.name}（{n.ip}）</option>
                    ))}
                  </select>
                </label>
                <div className="two-col tight">
                  <label className="field">
                    <span>目标域名或 IP</span>
                    <input className="input input-mono" value={sandboxRequest.targetHost} onChange={(e) => setSandboxRequest((r) => ({ ...r, targetHost: e.target.value }))} placeholder="idea.lab" spellCheck={false} data-testid="req-host" />
                  </label>
                  <label className="field">
                    <span>目标端口</span>
                    <input className="input input-mono" value={sandboxRequest.port} onChange={(e) => setSandboxRequest((r) => ({ ...r, port: Number(e.target.value) || 0 }))} inputMode="numeric" data-testid="req-port" />
                  </label>
                </div>
                <div className="two-col tight">
                  <label className="field">
                    <span>DNS 服务器</span>
                    <select className="input select" value={sandboxRequest.dnsServerId ?? ''} onChange={(e) => setSandboxRequest((r) => ({ ...r, dnsServerId: e.target.value }))}>
                      {topology.nodes.filter((n) => n.kind === 'dns').map((n) => (
                        <option key={n.id} value={n.id}>{n.name}（{n.ip}）</option>
                      ))}
                      {topology.nodes.every((n) => n.kind !== 'dns') && <option value="">（拓扑中没有 DNS）</option>}
                    </select>
                  </label>
                  <div className="field">
                    <span>传输方式</span>
                    <div className="segmented small">
                      <button type="button" className={sandboxRequest.mode === 'direct' ? 'active' : ''} onClick={() => setSandboxRequest((r) => ({ ...r, mode: 'direct' }))}>直连</button>
                      <button type="button" className={sandboxRequest.mode === 'proxy' ? 'active' : ''} onClick={() => setSandboxRequest((r) => ({ ...r, mode: 'proxy' }))} data-testid="req-proxy-mode">经代理</button>
                    </div>
                  </div>
                </div>
                {sandboxRequest.mode === 'proxy' && (
                  <label className="field">
                    <span>代理节点</span>
                    <select className="input select" value={sandboxRequest.proxyId ?? ''} onChange={(e) => setSandboxRequest((r) => ({ ...r, proxyId: e.target.value }))}>
                      {topology.nodes.filter((n) => n.kind === 'proxy').map((n) => (
                        <option key={n.id} value={n.id}>{n.name}（{n.ip}）</option>
                      ))}
                      {topology.nodes.every((n) => n.kind !== 'proxy') && <option value="">（拓扑中没有代理）</option>}
                    </select>
                  </label>
                )}
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn-primary" onClick={() => runSimulation(sandboxRequest)} data-testid="net-send">
                  <Send size={15} /> 发送并运行
                </button>
                {animStatus === 'playing' && (
                  <button type="button" className="btn btn-ghost" onClick={() => setAnimStatus('paused')}>
                    <Pause size={15} /> 暂停
                  </button>
                )}
                {animStatus === 'paused' && (
                  <button type="button" className="btn btn-ghost" onClick={() => setAnimStatus('playing')}>
                    <Play size={15} /> 继续
                  </button>
                )}
                <button type="button" className="btn btn-ghost" onClick={resetSim} disabled={!simResult}>
                  <RotateCcw size={15} /> 重置
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="mission-head">
                <div>
                  <div className="eyebrow">故障排查 · 场景 {mission.index} / 3</div>
                  <h2>{mission.title}</h2>
                </div>
                {state.progress.flags[`network.mission.${mission.index}`] && (
                  <Badge tone="success"><CheckCircle2 size={13} /> 已修复</Badge>
                )}
              </div>
              <p className="mission-goal"><b>目标</b> {mission.goal}</p>
              <div className="mission-route">
                <span>{nodeName(mission.request.sourceId)}</span>
                <ArrowRight size={14} />
                <span>{mission.request.mode === 'proxy' ? `代理 ${nodeName(mission.request.proxyId)}` : '按路由表转发'}</span>
                <ArrowRight size={14} />
                <span>{mission.request.targetHost}:{mission.request.port}</span>
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn-primary" onClick={() => runSimulation(mission.request)} data-testid="mission-verify">
                  <Wrench size={15} /> 验证传输
                </button>
                {animStatus === 'playing' && (
                  <button type="button" className="btn btn-ghost" onClick={() => setAnimStatus('paused')}><Pause size={15} /> 暂停</button>
                )}
                {animStatus === 'paused' && (
                  <button type="button" className="btn btn-ghost" onClick={() => setAnimStatus('playing')}><Play size={15} /> 继续</button>
                )}
                <button type="button" className="btn btn-ghost" onClick={resetSim} disabled={!simResult}><RotateCcw size={15} /> 重置</button>
                <button type="button" className="btn btn-ghost" onClick={() => setShowHints((v) => !v)} data-testid="mission-hints">
                  {showHints ? '收起提示' : '查看提示'}
                </button>
              </div>
              {showHints && (
                <ol className="hint-list">
                  {mission.hints.map((h) => <li key={h}>{h}</li>)}
                </ol>
              )}
            </>
          )}
        </section>

        <section className="panel trace-panel" aria-live="polite">
          <div className="panel-head compact">
            <div>
              <h2>传输追踪</h2>
              <p>数据包按步骤穿过 DNS、路由器、代理与端口。失败的步骤会说明卡在哪里。</p>
            </div>
            {simResult && (
              <span className={`anim-pill anim-${animStatus}`}>
                <CircleDot size={13} /> {animStatus === 'playing' ? '运行中' : animStatus === 'paused' ? '已暂停' : animStatus === 'done' ? '已完成' : '待运行'}
              </span>
            )}
          </div>
          {!simResult && (
            <div className="trace-empty">
              <Route size={28} />
              <p>{tab === 'sandbox' ? '配置好拓扑后，点击“发送并运行”。' : '先检查并修复配置，再点击“验证传输”。'}</p>
            </div>
          )}
          {simResult && (
            <>
              <div className={`trace-result ${simResult.ok ? 'ok' : 'fail'}`} data-testid="trace-result">
                {simResult.ok ? <CheckCircle2 size={18} /> : <CircleAlert size={18} />}
                <div>
                  <b>{simResult.ok ? '传输成功' : '传输失败'}</b>
                  <span>{simResult.ok && animStatus !== 'done' ? '数据包正在传输…' : simResult.summary}</span>
                </div>
              </div>
              <ol className="event-list" data-testid="event-list">
                {visibleEvents.map((ev, i) => (
                  <li key={i} className={`event-item tone-${EVENT_TONE[ev.kind]}`}>
                    <span className="event-tag">{EVENT_LABEL[ev.kind]}</span>
                    <div>
                      <b>{ev.title}</b>
                      <p>{ev.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </div>

      <ConfirmModal
        open={confirmResetTopology}
        onClose={() => setConfirmResetTopology(false)}
        title={tab === 'sandbox' ? '恢复骨干网初始拓扑？' : '恢复故障现场？'}
        description={tab === 'sandbox' ? '你在这个沙盘中添加的节点、链路和配置修改都会被初始拓扑替换，实验日志不受影响。' : '当前场景的所有配置修改都会被清除，回到最初的故障状态；已完成的修复记录仍会保留。'}
        confirmLabel={tab === 'sandbox' ? '恢复初始拓扑' : '恢复故障现场'}
        onConfirm={resetTopology}
      />
    </LabFrame>
  );
}
