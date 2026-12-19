import { describe, expect, it } from 'vitest';
import {
  createBaseTopology,
  createMissions,
  formatRoutes,
  intToIp,
  ipToInt,
  isValidIp,
  maskOf,
  parseDnsRecords,
  parseRoutes,
  sameSubnet,
  simulatePacket,
} from '../src/core/network/engine';
import type { Topology } from '../src/core/network/engine';

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('IP, subnet and config parsers', () => {
  it('converts IPv4 addresses and computes subnet membership', () => {
    expect(ipToInt('10.0.2.80')).toBe(167772752);
    expect(intToIp(167772752)).toBe('10.0.2.80');
    expect(isValidIp('10.0.2.80')).toBe(true);
    expect(isValidIp('10.0.2.999')).toBe(false);
    expect(isValidIp('idea.lab')).toBe(false);
    expect(maskOf(24)).toBe(0xffffff00);
    expect(sameSubnet('10.0.2.80', 24, '10.0.2.1')).toBe(true);
    expect(sameSubnet('10.0.2.80', 24, '10.0.1.1')).toBe(false);
  });

  it('parses valid configs and reports line errors', () => {
    const routes = parseRoutes('10.0.2.0/24 via 10.0.2.1\nbad route\n192.168.0.0/16 via 10.0.0.1');
    expect(routes.routes).toEqual([
      { dest: '10.0.2.0', prefix: 24, via: '10.0.2.1' },
      { dest: '192.168.0.0', prefix: 16, via: '10.0.0.1' },
    ]);
    expect(routes.errors.length).toBe(1);
    expect(formatRoutes(routes.routes)).toBe('10.0.2.0/24 via 10.0.2.1\n192.168.0.0/16 via 10.0.0.1');

    const dns = parseDnsRecords('idea.lab = 10.0.2.80\nbad line');
    expect(dns.records).toEqual({ 'idea.lab': '10.0.2.80' });
    expect(dns.errors.length).toBe(1);
  });
});

describe('packet simulation', () => {
  it('delivers a direct request end-to-end with DNS resolution and ports', () => {
    const topology = createBaseTopology();
    const result = simulatePacket(topology, { sourceId: 'c1', targetHost: 'idea.lab', port: 80, mode: 'direct' });
    expect(result.ok).toBe(true);
    expect(result.path).toContain('web1');
    expect(result.path[0]).toBe('c1');
    expect(result.path).not.toContain('proxy1');
    expect(result.hops).toBeGreaterThan(0);
    const dnsEvents = result.events.filter((e) => e.kind === 'dns');
    expect(dnsEvents.length).toBeGreaterThan(0);
    expect(dnsEvents.some((e) => e.detail.includes('10.0.2.80'))).toBe(true);
    expect(result.events.at(-1)?.kind).toBe('success');
  });

  it('fails on a closed port and unknown host with informative events', () => {
    const topology = createBaseTopology();
    const closed = simulatePacket(topology, { sourceId: 'c1', targetHost: 'idea.lab', port: 81, mode: 'direct' });
    expect(closed.ok).toBe(false);
    expect(closed.events.some((e) => e.kind === 'error')).toBe(true);
    const unknown = simulatePacket(topology, { sourceId: 'c1', targetHost: 'missing.lab', port: 80, mode: 'direct' });
    expect(unknown.ok).toBe(false);
  });

  it('routes through the proxy when asked', () => {
    const topology = createBaseTopology();
    const viaProxy = simulatePacket(topology, {
      sourceId: 'c1',
      targetHost: 'idea.lab',
      port: 80,
      mode: 'proxy',
      proxyId: 'proxy1',
    });
    expect(viaProxy.ok).toBe(true);
    expect(viaProxy.path).toContain('proxy1');
    expect(viaProxy.path).toContain('web1');
    expect(viaProxy.events.at(-1)?.kind).toBe('success');

    // Broken upstream port on the proxy: client reaches the proxy, forwarding fails.
    const wrongForward = clone(topology) as Topology;
    wrongForward.nodes.find((n) => n.id === 'proxy1')!.proxyForward = { host: '10.0.2.80', port: 8080 };
    const wrongPort = simulatePacket(wrongForward, {
      sourceId: 'c1',
      targetHost: 'idea.lab',
      port: 80,
      mode: 'proxy',
      proxyId: 'proxy1',
    });
    expect(wrongPort.ok).toBe(false);
    expect(wrongPort.path).toContain('proxy1');
  });
});

describe('fault missions', () => {
  it('starts broken and succeeds once the intended fault is repaired', () => {
    const missions = createMissions();
    expect(missions).toHaveLength(3);
    for (const mission of missions) {
      const broken = simulatePacket(mission.topology, mission.request);
      expect(broken.ok).toBe(false);
    }

    // Mission 1: wrong DNS A record.
    const m1 = clone(missions[0].topology) as Topology;
    m1.nodes.find((n) => n.id === 'dns1')!.dnsRecords['idea.lab'] = '10.0.2.80';
    expect(simulatePacket(m1, missions[0].request).ok).toBe(true);

    // Mission 2: missing static route on r1.
    const m2 = clone(missions[1].topology) as Topology;
    m2.nodes.find((n) => n.id === 'r1')!.routes.push({ dest: '10.0.2.0', prefix: 24, via: '10.0.2.1' });
    expect(simulatePacket(m2, missions[1].request).ok).toBe(true);

    // Mission 3: proxy forwards to the wrong upstream port.
    const m3 = clone(missions[2].topology) as Topology;
    m3.nodes.find((n) => n.id === 'proxy1')!.proxyForward = { host: '10.0.2.80', port: 80 };
    expect(simulatePacket(m3, missions[2].request).ok).toBe(true);
  });
});
