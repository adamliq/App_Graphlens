import { computeHierarchyLayout, placeInOrder } from '../../src/main/webapp/shared/services/hierarchyLayout';

const box = (id, width = 90, height = 50) => ({ id, width, height });
const edge = (source, target) => ({ id: `${source}->${target}`, source, target, directed: true });

function overlaps(layout, nodes) {
  const found = [];
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i];
      const b = nodes[j];
      const pa = layout.positions[a.id];
      const pb = layout.positions[b.id];
      if (Math.abs(pa.x - pb.x) < (a.width + b.width) / 2 && Math.abs(pa.y - pb.y) < (a.height + b.height) / 2) found.push([a.id, b.id]);
    }
  }
  return found;
}

describe('computeHierarchyLayout - levels', () => {
  test('follows relationship direction when there is no root', () => {
    const nodes = ['a', 'b', 'c', 'd'].map((id) => box(id));
    const layout = computeHierarchyLayout({ nodes, edges: [edge('a', 'b'), edge('b', 'c'), edge('a', 'd')] });
    expect(layout.ranks).toEqual({ a: 0, b: 1, c: 2, d: 1 });
    // Top to bottom: each level strictly below the previous one.
    expect(layout.positions.a.y).toBeLessThan(layout.positions.b.y);
    expect(layout.positions.b.y).toBeLessThan(layout.positions.c.y);
    expect(layout.positions.b.y).toBe(layout.positions.d.y);
  });

  test('a root sets levels by hop count, ignoring direction', () => {
    const nodes = ['a', 'b', 'c', 'd'].map((id) => box(id));
    const layout = computeHierarchyLayout({ nodes, edges: [edge('a', 'b'), edge('b', 'c'), edge('a', 'd')], rootId: 'c' });
    expect(layout.ranks).toEqual({ c: 0, b: 1, a: 2, d: 3 });
  });

  test('cycles are broken rather than looping forever, and every node gets a level', () => {
    const nodes = ['a', 'b', 'c'].map((id) => box(id));
    const layout = computeHierarchyLayout({ nodes, edges: [edge('a', 'b'), edge('b', 'c'), edge('c', 'a')] });
    expect(Object.keys(layout.ranks).sort()).toEqual(['a', 'b', 'c']);
    expect(new Set(Object.values(layout.ranks)).size).toBe(3);
  });

  test('a source pointing only deep into the hierarchy sits just above its child', () => {
    const nodes = ['a', 'b', 'c', 'x'].map((id) => box(id));
    const layout = computeHierarchyLayout({ nodes, edges: [edge('a', 'b'), edge('b', 'c'), edge('x', 'c')] });
    expect(layout.ranks.x).toBe(layout.ranks.c - 1);
  });

  test('ignores self-loops, duplicate edges and edges to unknown nodes', () => {
    const nodes = ['a', 'b'].map((id) => box(id));
    const layout = computeHierarchyLayout({ nodes, edges: [edge('a', 'a'), edge('a', 'b'), edge('a', 'b'), edge('a', 'zzz')] });
    expect(layout.ranks).toEqual({ a: 0, b: 1 });
  });

  test('a root that is not in the graph falls back to direction', () => {
    const nodes = ['a', 'b'].map((id) => box(id));
    const layout = computeHierarchyLayout({ nodes, edges: [edge('a', 'b')], rootId: 'gone' });
    expect(layout.ranks).toEqual({ a: 0, b: 1 });
  });
});

describe('computeHierarchyLayout - placement', () => {
  test('never overlaps nodes, including labels (given sizes)', () => {
    const nodes = [];
    const edges = [];
    for (let i = 0; i < 40; i += 1) {
      nodes.push(box(`n${i}`, 60 + (i % 5) * 20, 40 + (i % 3) * 10));
      if (i > 0) edges.push(edge(`n${Math.floor((i - 1) / 3)}`, `n${i}`));
      if (i > 10 && i % 7 === 0) edges.push(edge(`n${i}`, `n${i - 9}`)); // some cross links and cycles
    }
    ['TB', 'LR'].forEach((direction) => {
      const layout = computeHierarchyLayout({ nodes, edges, direction });
      expect(overlaps(layout, nodes)).toEqual([]);
    });
  });

  test('left to right puts levels along x instead of y', () => {
    const nodes = ['a', 'b', 'c'].map((id) => box(id));
    const layout = computeHierarchyLayout({ nodes, edges: [edge('a', 'b'), edge('a', 'c')], direction: 'LR' });
    expect(layout.positions.a.x).toBeLessThan(layout.positions.b.x);
    expect(layout.positions.b.x).toBe(layout.positions.c.x);
    expect(layout.positions.b.y).not.toBe(layout.positions.c.y);
  });

  test('a parent is centred over its children', () => {
    const nodes = ['p', 'c1', 'c2', 'c3'].map((id) => box(id));
    const layout = computeHierarchyLayout({ nodes, edges: [edge('p', 'c1'), edge('p', 'c2'), edge('p', 'c3')] });
    const xs = ['c1', 'c2', 'c3'].map((id) => layout.positions[id].x);
    expect(layout.positions.p.x).toBeCloseTo((Math.min(...xs) + Math.max(...xs)) / 2, 5);
  });

  test('a tree is drawn without edge crossings', () => {
    // Children listed in an order that would cross if kept as given.
    const nodes = ['r', 'a', 'b', 'a1', 'b1', 'a2', 'b2'].map((id) => box(id));
    const edges = [edge('r', 'a'), edge('r', 'b'), edge('b', 'b1'), edge('a', 'a1'), edge('b', 'b2'), edge('a', 'a2')];
    const { positions: p } = computeHierarchyLayout({ nodes, edges });
    const segs = edges.map((e) => [p[e.source], p[e.target]]);
    const cross = (s, t) => {
      const [p1, p2] = s;
      const [p3, p4] = t;
      if (p1 === p3 || p1 === p4 || p2 === p3 || p2 === p4) return false;
      const d = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      return d(p1, p2, p3) * d(p1, p2, p4) < 0 && d(p3, p4, p1) * d(p3, p4, p2) < 0;
    };
    let crossings = 0;
    for (let i = 0; i < segs.length; i += 1) for (let j = i + 1; j < segs.length; j += 1) if (cross(segs[i], segs[j])) crossings += 1;
    expect(crossings).toBe(0);
  });

  test('disconnected parts sit side by side, the root\'s part first', () => {
    const nodes = ['a', 'b', 'x', 'y', 'z'].map((id) => box(id));
    const edges = [edge('a', 'b'), edge('x', 'y'), edge('y', 'z')];
    const auto = computeHierarchyLayout({ nodes, edges });
    // Largest part first by default.
    expect(auto.positions.x.x).toBeLessThan(auto.positions.a.x);
    const rooted = computeHierarchyLayout({ nodes, edges, rootId: 'a' });
    expect(rooted.positions.a.x).toBeLessThan(rooted.positions.x.x);
    expect(overlaps(rooted, nodes)).toEqual([]);
  });

  test('is deterministic', () => {
    const nodes = ['a', 'b', 'c', 'd', 'e'].map((id) => box(id));
    const edges = [edge('a', 'b'), edge('a', 'c'), edge('c', 'd'), edge('d', 'a'), edge('e', 'b')];
    expect(computeHierarchyLayout({ nodes, edges })).toEqual(computeHierarchyLayout({ nodes, edges }));
  });

  test('handles an empty graph and a single node', () => {
    expect(computeHierarchyLayout({ nodes: [], edges: [] })).toEqual({ positions: {}, ranks: {} });
    const one = computeHierarchyLayout({ nodes: [box('solo')], edges: [] });
    expect(one.ranks).toEqual({ solo: 0 });
    expect(Number.isFinite(one.positions.solo.x) && Number.isFinite(one.positions.solo.y)).toBe(true);
  });

  test('lays out a few hundred nodes quickly', () => {
    const nodes = [];
    const edges = [];
    for (let i = 0; i < 400; i += 1) {
      nodes.push(box(`n${i}`));
      if (i > 0) edges.push(edge(`n${(i * 7) % i}`, `n${i}`));
      if (i > 20) edges.push(edge(`n${i}`, `n${(i * 13) % 20}`));
    }
    const started = Date.now();
    const layout = computeHierarchyLayout({ nodes, edges });
    expect(Date.now() - started).toBeLessThan(3000);
    expect(Object.keys(layout.positions)).toHaveLength(400);
  });
});

describe('placeInOrder', () => {
  test('keeps desired positions that already satisfy the gaps', () => {
    expect(placeInOrder([0, 100, 200], [0, 50, 50])).toEqual([0, 100, 200]);
  });

  test('spreads items that want the same spot symmetrically, keeping order and gaps', () => {
    expect(placeInOrder([10, 10, 10], [0, 20, 20])).toEqual([-10, 10, 30]);
  });

  test('never reorders items', () => {
    const out = placeInOrder([50, 0, 25], [0, 10, 10]);
    expect(out[1] - out[0]).toBeGreaterThanOrEqual(10 - 1e-9);
    expect(out[2] - out[1]).toBeGreaterThanOrEqual(10 - 1e-9);
  });
});
