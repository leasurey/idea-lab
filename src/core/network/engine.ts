export type NodeKind = 'client' | 'dns' | 'router' | 'server' | 'proxy';

export interface StaticRoute {
  dest: string;
  prefix: number;
  via: string;
}

export interface NetNode {
  id: string;
  name: string;
  kind: NodeKind;
  x: number;
  y: number;
  ip: string;
  prefix: number;
  gateway: string;
  ports: number[];
  routes: StaticRoute[];
  dnsRecords: Record<string, string>;
  proxyForward?: { host: string; port: number };
}

export interface NetLink {
  id: string;
  a: string;
  b: string;
}

export interface Topology {
  id: string;
  name: string;
  description: string;
  nodes: NetNode[];
  links: NetLink[];
}

export interface PacketRequest {
  sourceId: string;
  targetHost: string;
  port: number;
  mode: 'direct' | 'proxy';
  proxyId?: string;
  dnsServerId?: string;
}

export interface TraceEvent {
  kind: 'info' | 'dns' | 'hop' | 'port' | 'proxy' | 'success' | 'error';
  nodeId?: string;
  title: string;
  detail: string;
}

export interface SimulationResult {
  ok: boolean;
  path: string[];
  events: TraceEvent[];
  hops: number;
  summary: string;
}

export const NODE_KIND_LABEL: Record<NodeKind, string> = {
  client: '终端',
  dns: 'DNS',
  router: '路由器',
  server: '服务器',
  proxy: '代理',
};

export function ipToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    value = value * 256 + n;
  }
  return value >>> 0;
}

export function intToIp(value: number): string {
  const v = value >>> 0;
  return [24, 16, 8, 0].map((shift) => (v >>> shift) & 255).join('.');
}

export function isValidIp(ip: string): boolean {
  return ipToInt(ip) !== null;
}

export function maskOf(prefix: number): number {
  const p = Math.max(0, Math.min(32, prefix));
  return p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0;
}

export function sameSubnet(ipA: string, prefix: number, ipB: string): boolean {
  const a = ipToInt(ipA);
  const b = ipToInt(ipB);
  if (a === null || b === null) return false;
  const mask = maskOf(prefix);
  return (a & mask) >>> 0 === (b & mask) >>> 0;
}

export function parseRoutes(text: string): { routes: StaticRoute[]; errors: string[] } {
  const routes: StaticRoute[] = [];
  const errors: string[] = [];
  for (const raw of text.split(/\n|;/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})\s+via\s+(\d{1,3}(?:\.\d{1,3}){3})$/i);
    if (!m) {
      errors.push(`无法解析「${line}」，格式应为 10.0.2.0/24 via 10.0.2.1`);
      continue;
    }
    const [, dest, prefixRaw, via] = m;
    const prefix = Number(prefixRaw);
    if (!isValidIp(dest) || !isValidIp(via) || prefix < 0 || prefix > 32) {
      errors.push(`地址无效「${line}」`);
      continue;
    }
    routes.push({ dest, prefix, via });
  }
  return { routes, errors };
}

export function formatRoutes(routes: StaticRoute[]): string {
  return routes.map((r) => `${r.dest}/${r.prefix} via ${r.via}`).join('\n');
}

export function parseDnsRecords(text: string): { records: Record<string, string>; errors: string[] } {
  const records: Record<string, string> = {};
  const errors: string[] = [];
  for (const raw of text.split(/\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z0-9.-]+)\s*=\s*(\d{1,3}(?:\.\d{1,3}){3})$/);
    if (!m) {
      errors.push(`无法解析「${line}」，格式应为 idea.lab=10.0.2.80`);
      continue;
    }
    if (!isValidIp(m[2])) {
      errors.push(`IP 地址无效「${m[2]}」`);
      continue;
    }
    records[m[1].toLowerCase()] = m[2];
  }
  return { records, errors };
}

export function formatDnsRecords(records: Record<string, string>): string {
  return Object.entries(records)
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
}

export function cloneTopology(t: Topology): Topology {
  return JSON.parse(JSON.stringify(t)) as Topology;
}

export function createBaseTopology(): Topology {
  return {
    id: 'institute-backbone',
    name: '研究所骨干网',
    description: '终端经两台路由器访问实验服务；DNS 与代理位于不同网段。',
    nodes: [
      {
        id: 'c1',
        name: '研究员终端',
        kind: 'client',
        x: 120,
        y: 300,
        ip: '10.0.1.10',
        prefix: 24,
        gateway: '10.0.1.1',
        ports: [],
        routes: [],
        dnsRecords: {},
      },
      {
        id: 'dns1',
        name: '目录 DNS',
        kind: 'dns',
        x: 140,
        y: 100,
        ip: '10.0.1.53',
        prefix: 24,
        gateway: '10.0.1.1',
        ports: [53],
        routes: [],
        dnsRecords: { 'idea.lab': '10.0.2.80' },
      },
      {
        id: 'r1',
        name: '边界路由 R1',
        kind: 'router',
        x: 330,
        y: 300,
        ip: '10.0.1.1',
        prefix: 24,
        gateway: '',
        ports: [],
        routes: [{ dest: '10.0.2.0', prefix: 24, via: '10.0.2.1' }],
        dnsRecords: {},
      },
      {
        id: 'r2',
        name: '核心路由 R2',
        kind: 'router',
        x: 590,
        y: 300,
        ip: '10.0.2.1',
        prefix: 24,
        gateway: '',
        ports: [],
        routes: [{ dest: '10.0.1.0', prefix: 24, via: '10.0.1.1' }],
        dnsRecords: {},
      },
      {
        id: 'web1',
        name: '实验档案服务',
        kind: 'server',
        x: 790,
        y: 130,
        ip: '10.0.2.80',
        prefix: 24,
        gateway: '10.0.2.1',
        ports: [80, 443],
        routes: [],
        dnsRecords: {},
      },
      {
        id: 'proxy1',
        name: '出口代理',
        kind: 'proxy',
        x: 790,
        y: 440,
        ip: '10.0.2.8',
        prefix: 24,
        gateway: '10.0.2.1',
        ports: [8080],
        routes: [],
        dnsRecords: {},
        proxyForward: { host: '10.0.2.80', port: 80 },
      },
    ],
    links: [
      { id: 'l1', a: 'c1', b: 'dns1' },
      { id: 'l2', a: 'c1', b: 'r1' },
      { id: 'l3', a: 'r1', b: 'r2' },
      { id: 'l4', a: 'r2', b: 'web1' },
      { id: 'l5', a: 'r2', b: 'proxy1' },
    ],
  };
}

interface RouteOutcome {
  ok: boolean;
  path: string[];
  events: TraceEvent[];
  error?: string;
}

function routeToIp(topology: Topology, sourceId: string, destIp: string, destPort: number): RouteOutcome {
  const events: TraceEvent[] = [];
  const byId = new Map(topology.nodes.map((n) => [n.id, n]));
  const source = byId.get(sourceId);
  if (!source) return { ok: false, path: [], events, error: '找不到源节点' };
  const neighborsOf = (id: string): NetNode[] => {
    const ids = topology.links.filter((l) => l.a === id || l.b === id).map((l) => (l.a === id ? l.b : l.a));
    return ids.map((nid) => byId.get(nid)).filter((n): n is NetNode => Boolean(n));
  };
  let current = source;
  const path: string[] = [current.id];
  const visited = new Set<string>([current.id]);

  for (let ttl = 0; ttl < 16; ttl++) {
    if (current.ip === destIp) {
      if (!current.ports.includes(destPort)) {
        events.push({
          kind: 'port',
          nodeId: current.id,
          title: '端口未开放',
          detail: `${current.name}（${current.ip}）已到达，但端口 ${destPort} 没有监听服务。`,
        });
        return { ok: false, path, events, error: `端口 ${destPort} 未开放` };
      }
      return { ok: true, path, events };
    }
    let nextIp: string | null = null;
    let routeLabel = '';
    if (sameSubnet(current.ip, current.prefix, destIp)) {
      nextIp = destIp;
      routeLabel = `同网段 ${current.ip}/${current.prefix}`;
    } else {
      const candidates: { route: StaticRoute; via: string }[] = [];
      if (current.gateway) candidates.push({ route: { dest: '0.0.0.0', prefix: 0, via: current.gateway }, via: current.gateway });
      for (const r of current.routes) candidates.push({ route: r, via: r.via });
      const destInt = ipToInt(destIp);
      if (destInt === null) return { ok: false, path, events, error: '目标 IP 无效' };
      let best: { route: StaticRoute; via: string } | null = null;
      for (const c of candidates) {
        const d = ipToInt(c.route.dest);
        if (d === null) continue;
        const mask = maskOf(c.route.prefix);
        if (((destInt & mask) >>> 0) === ((d & mask) >>> 0)) {
          if (!best || c.route.prefix > best.route.prefix) best = c;
        }
      }
      if (!best) {
        events.push({
          kind: 'error',
          nodeId: current.id,
          title: '无可用路由',
          detail: `${current.name} 的路由表中没有匹配 ${destIp} 的条目，也没有默认网关。`,
        });
        return { ok: false, path, events, error: `${current.name} 无可用路由` };
      }
      nextIp = best.via;
      routeLabel = best.route.prefix === 0 ? '默认路由' : `${best.route.dest}/${best.route.prefix}`;
    }
    let neighbor = neighborsOf(current.id).find((n) => n.ip === nextIp);
    // On this simplified topology only routers are linked between subnets. A host that shares a
    // subnet with the destination but has no direct link to it must hand the packet to its gateway first.
    if (!neighbor && nextIp === destIp && current.gateway) {
      neighbor = neighborsOf(current.id).find((n) => n.ip === current.gateway);
      if (neighbor) {
        nextIp = neighbor.ip;
        routeLabel = `${routeLabel}，经网关 ${current.gateway}`;
      }
    }
    if (!neighbor) {
      events.push({
        kind: 'error',
        nodeId: current.id,
        title: '下一跳不可达',
        detail: `${current.name} 需要把数据包交给 ${nextIp}，但该地址没有直连的邻居。`,
      });
      return { ok: false, path, events, error: `下一跳 ${nextIp} 未直连` };
    }
    if (visited.has(neighbor.id)) {
      events.push({
        kind: 'error',
        nodeId: current.id,
        title: '路由环路',
        detail: `数据包被转回了 ${neighbor.name}，TTL 即将耗尽。`,
      });
      return { ok: false, path: [...path, neighbor.id], events, error: '检测到路由环路' };
    }
    visited.add(neighbor.id);
    events.push({
      kind: 'hop',
      nodeId: neighbor.id,
      title: `${current.name} → ${neighbor.name}`,
      detail: `依据 ${routeLabel}，下一跳 ${nextIp}。`,
    });
    path.push(neighbor.id);
    current = neighbor;
  }
  events.push({ kind: 'error', title: 'TTL 耗尽', detail: '数据包经过 16 跳仍未到达目标。' });
  return { ok: false, path, events, error: 'TTL 耗尽' };
}

export function simulatePacket(topology: Topology, request: PacketRequest): SimulationResult {
  const events: TraceEvent[] = [];
  const byId = new Map(topology.nodes.map((n) => [n.id, n]));
  const source = byId.get(request.sourceId);
  const host = request.targetHost.trim().toLowerCase();
  const port = Math.floor(request.port);
  if (!source) {
    return { ok: false, path: [], events: [{ kind: 'error', title: '无效源节点', detail: '请选择发送数据包的终端。' }], hops: 0, summary: '无法发送：源节点不存在' };
  }
  if (!host) {
    return { ok: false, path: [], events: [{ kind: 'error', title: '目标为空', detail: '请输入目标域名或 IP 地址。' }], hops: 0, summary: '目标地址为空' };
  }
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    return { ok: false, path: [], events: [{ kind: 'error', title: '端口无效', detail: '端口应为 1–65535 的整数。' }], hops: 0, summary: '端口无效' };
  }

  const dnsNodes = topology.nodes.filter((n) => n.kind === 'dns');
  const resolve = (domain: string, clientId: string, label: string): { ip: string | null; events: TraceEvent[]; path: string[] } => {
    const local: TraceEvent[] = [];
    const direct = ipToInt(domain);
    if (direct !== null) {
      local.push({ kind: 'info', title: `${label} 使用字面 IP`, detail: `无需 DNS 查询，目标为 ${domain}。` });
      return { ip: domain, events: local, path: [] };
    }
    const dnsNode = byId.get(request.dnsServerId ?? '') ?? dnsNodes[0];
    if (!dnsNode) {
      local.push({ kind: 'error', title: '没有 DNS 服务器', detail: '拓扑中不存在 DNS 节点，无法解析域名。' });
      return { ip: null, events: local, path: [] };
    }
    const dnsPort = dnsNode.ports.includes(53) ? 53 : dnsNode.ports[0] ?? 53;
    const dnsRoute = routeToIp(topology, clientId, dnsNode.ip, dnsPort);
    local.push({ kind: 'dns', nodeId: dnsNode.id, title: `DNS 查询 ${domain}`, detail: `向 ${dnsNode.name}（${dnsNode.ip}）发起查询。` });
    local.push(...dnsRoute.events);
    if (!dnsRoute.ok) {
      local.push({ kind: 'error', title: 'DNS 查询失败', detail: `无法把查询送达 ${dnsNode.name}：${dnsRoute.error ?? '链路或端口故障'}。` });
      return { ip: null, events: local, path: dnsRoute.path };
    }
    const mapped = dnsNode.dnsRecords[domain];
    if (!mapped) {
      local.push({ kind: 'error', nodeId: dnsNode.id, title: 'NXDOMAIN', detail: `${dnsNode.name} 的记录中没有域名 ${domain}。` });
      return { ip: null, events: local, path: dnsRoute.path };
    }
    local.push({ kind: 'dns', nodeId: dnsNode.id, title: 'DNS 应答', detail: `${domain} → ${mapped}` });
    return { ip: mapped, events: local, path: dnsRoute.path };
  };

  if (request.mode === 'proxy') {
    const proxy = byId.get(request.proxyId ?? '') ?? topology.nodes.find((n) => n.kind === 'proxy');
    if (!proxy) {
      return {
        ok: false,
        path: [],
        events: [{ kind: 'error', title: '没有代理节点', detail: '当前拓扑中没有可用的代理。' }],
        hops: 0,
        summary: '失败：拓扑中没有代理',
      };
    }
    const proxyPort = proxy.ports[0] ?? 8080;
    events.push({ kind: 'proxy', nodeId: proxy.id, title: '请求经代理转发', detail: `终端把 ${host}:${port} 的请求交给 ${proxy.name}（${proxy.ip}:${proxyPort}）。` });
    const toProxy = routeToIp(topology, source.id, proxy.ip, proxyPort);
    events.push(...toProxy.events);
    if (!toProxy.ok) {
      events.push({ kind: 'error', title: '代理不可达', detail: `数据包未能到达 ${proxy.name}：${toProxy.error}` });
      return { ok: false, path: toProxy.path, events, hops: Math.max(0, toProxy.path.length - 1), summary: `失败：${toProxy.error}` };
    }
    if (!proxy.proxyForward) {
      events.push({ kind: 'error', nodeId: proxy.id, title: '代理未配置转发', detail: `${proxy.name} 没有设置转发目标。` });
      return { ok: false, path: toProxy.path, events, hops: toProxy.path.length - 1, summary: '失败：代理未配置转发目标' };
    }
    const proxyResolved = resolve(proxy.proxyForward.host, proxy.id, '代理转发目标');
    events.push(...proxyResolved.events);
    if (!proxyResolved.ip) {
      events.push({ kind: 'error', nodeId: proxy.id, title: '代理转发失败', detail: '代理无法解析或确定转发目标。' });
      return { ok: false, path: toProxy.path, events, hops: toProxy.path.length - 1, summary: '失败：代理无法解析转发目标' };
    }
    const forwardPort = proxy.proxyForward.port;
    events.push({
      kind: 'proxy',
      nodeId: proxy.id,
      title: '代理转发请求',
      detail: `${proxy.name} 将请求转发到 ${proxy.proxyForward.host}:${forwardPort}。`,
    });
    const toDest = routeToIp(topology, proxy.id, proxyResolved.ip, forwardPort);
    events.push(...toDest.events);
    const path = [...toProxy.path, ...toDest.path.slice(1)];
    if (!toDest.ok) {
      events.push({ kind: 'error', title: '转发目标不可达', detail: `代理到目标的转发失败：${toDest.error}` });
      return { ok: false, path, events, hops: Math.max(0, path.length - 1), summary: `失败：${toDest.error}` };
    }
    const targetNode = topology.nodes.find((n) => n.ip === proxyResolved.ip);
    events.push({
      kind: 'success',
      nodeId: targetNode?.id,
      title: '连接建立',
      detail: `${host}:${port} 经代理 ${proxy.name} 到达 ${targetNode?.name ?? proxyResolved.ip}（${proxyResolved.ip}:${forwardPort}）。`,
    });
    return {
      ok: true,
      path,
      events,
      hops: path.length - 1,
      summary: `成功：经代理到达 ${targetNode?.name ?? proxyResolved.ip}，共 ${Math.max(0, path.length - 1)} 跳`,
    };
  }

  // direct mode
  const resolved = resolve(host, source.id, '目标');
  events.push(...resolved.events);
  if (!resolved.ip) {
    events.push({ kind: 'error', title: '目标无法解析', detail: '域名没有解析出可用 IP，数据包未发出。' });
    return { ok: false, path: resolved.path, events, hops: Math.max(0, resolved.path.length - 1), summary: '失败：域名解析失败' };
  }
  const route = routeToIp(topology, source.id, resolved.ip, port);
  events.push(...route.events);
  if (!route.ok) {
    events.push({ kind: 'error', title: '传输失败', detail: route.error ?? '路由或端口异常' });
    return { ok: false, path: [...resolved.path, ...route.path.slice(1)], events, hops: Math.max(0, route.path.length - 1), summary: `失败：${route.error}` };
  }
  const destNode = topology.nodes.find((n) => n.ip === resolved.ip);
  events.push({
    kind: 'success',
    nodeId: destNode?.id,
    title: '连接建立',
    detail: `${host}:${port} 到达 ${destNode?.name ?? resolved.ip}（${resolved.ip}），端口 ${port} 已开放。`,
  });
  return {
    ok: true,
    path: route.path,
    events,
    hops: Math.max(0, route.path.length - 1),
    summary: `成功：到达 ${destNode?.name ?? resolved.ip}，共 ${Math.max(0, route.path.length - 1)} 跳`,
  };
}

export interface NetworkMission {
  id: string;
  index: number;
  title: string;
  brief: string;
  goal: string;
  hints: string[];
  topology: Topology;
  request: PacketRequest;
  successNote: string;
}

export function createMissions(): NetworkMission[] {
  const base = createBaseTopology();

  const t1 = cloneTopology(base);
  const dns = t1.nodes.find((n) => n.id === 'dns1')!;
  dns.dnsRecords['idea.lab'] = '10.0.2.99';

  const t2 = cloneTopology(base);
  const r1 = t2.nodes.find((n) => n.id === 'r1')!;
  r1.routes = [];

  const t3 = cloneTopology(base);
  const proxy = t3.nodes.find((n) => n.id === 'proxy1')!;
  proxy.proxyForward = { host: '10.0.2.80', port: 8080 };

  return [
    {
      id: 'dns',
      index: 1,
      title: '沉默的域名',
      brief: '终端访问 idea.lab 时收到“目标无法解析”。链路指示灯全部正常，DNS 服务也在监听 53 端口。',
      goal: '在不使用代理的情况下，让终端成功访问 idea.lab:80。',
      hints: [
        '检查 DNS 节点中的域名记录：idea.lab 当前指向了哪里？',
        '结合档案服务的 IP 地址与节点信息，判断记录是否写错。',
        '在检查器中修改 DNS 记录后，再运行一次传输。',
      ],
      topology: t1,
      request: { sourceId: 'c1', targetHost: 'idea.lab', port: 80, mode: 'direct', dnsServerId: 'dns1' },
      successNote: 'DNS 记录写成了不存在的 10.0.2.99。将 idea.lab 指回 10.0.2.80 后，解析与路由恢复。',
    },
    {
      id: 'route',
      index: 2,
      title: '断掉的下一跳',
      brief: '域名可以解析，但数据包停在边界路由 R1。R1 知道自己不属于 10.0.2.0/24，却不知道该把包交给谁。',
      goal: '在不使用代理的情况下，让终端经 R1、R2 抵达 idea.lab:80。',
      hints: [
        '选中 R1，查看它的路由表。',
        'R2 的 10.0.2.1 接口与目标服务器位于同一网段，且 R1 与 R2 之间已有链路。',
        '为 R1 添加静态路由：目标 10.0.2.0/24 via 10.0.2.1。',
      ],
      topology: t2,
      request: { sourceId: 'c1', targetHost: 'idea.lab', port: 80, mode: 'direct', dnsServerId: 'dns1' },
      successNote: 'R1 缺少去往 10.0.2.0/24 的静态路由。补上下一跳 10.0.2.1 后，数据包可以跨越两个网段。',
    },
    {
      id: 'proxy',
      index: 3,
      title: '迷路的代理',
      brief: '外访终端被要求只能经出口代理访问档案服务。请求到达了代理，却在代理转发阶段失败。',
      goal: '使用出口代理，让终端经代理成功访问 idea.lab:80。',
      hints: [
        '确认“经代理”模式被选中，代理节点是出口代理。',
        '检查出口代理的转发目标：档案服务实际监听哪个端口？',
        '修改代理转发配置后，再次验证传输。',
      ],
      topology: t3,
      request: { sourceId: 'c1', targetHost: 'idea.lab', port: 80, mode: 'proxy', proxyId: 'proxy1', dnsServerId: 'dns1' },
      successNote: '出口代理把请求转发到了 10.0.2.80:8080，而档案服务只监听 80 与 443。把代理目标端口改为 80 后恢复。',
    },
  ];
}
