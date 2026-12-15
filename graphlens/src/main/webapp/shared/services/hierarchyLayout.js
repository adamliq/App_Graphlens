/**
 * Layered ("hierarchical") graph layout for the Hierarchy view (1.26.0).
 *
 * A pure function - no Cytoscape, no DOM - so it is unit-tested directly
 * and the canvas only has to measure nodes and apply the positions it
 * returns (as a Cytoscape `preset` layout). It follows the usual
 * Sugiyama steps, kept deliberately simple and deterministic:
 *
 *   1. Levels (ranks). With a root node: each node's level is its number
 *      of hops from the root, ignoring direction - "everything one step
 *      from this entity, then two steps, ...". Without one: levels follow
 *      relationship direction (source above target). Cycles are broken by
 *      reversing the edges a depth-first search finds closing a loop, then
 *      each node gets its longest-path level, and any node with no
 *      incoming edge is pulled down to sit just above its nearest child.
 *      Undirected relationships count as source -> target.
 *   2. Edges that span several levels get invisible "dummy" waypoints on
 *      each level in between, so they take part in ordering.
 *   3. Order within each level: barycentre sweeps, down then up, keeping
 *      whichever ordering had the fewest edge crossings.
 *   4. Coordinates: each node is pulled towards the average position of
 *      its neighbours on the adjacent levels, subject to keeping its order
 *      and a minimum gap - solved exactly per level by isotonic regression
 *      (pool-adjacent-violators), a few passes down and up.
 *
 * Disconnected parts of the graph are laid out separately and placed side
 * by side, the root's part (or else the largest) first.
 *
 * @param {object} input
 * @param {{id: string, width: number, height: number}[]} input.nodes
 *        width/height should include the node's label.
 * @param {{id?: string, source: string, target: string, directed?: boolean}[]} input.edges
 * @param {string|null} [input.rootId]   level 0 of its part of the graph
 * @param {'TB'|'LR'} [input.direction] top-to-bottom or left-to-right
 * @param {number} [input.rankSep]       gap between levels
 * @param {number} [input.nodeSep]       minimum gap between nodes in a level
 * @param {number} [input.componentSep]  gap between disconnected parts
 * @returns {{positions: Object<string, {x: number, y: number}>, ranks: Object<string, number>}}
 */
export function computeHierarchyLayout({
  nodes,
  edges,
  rootId = null,
  direction = 'TB',
  rankSep = 80,
  nodeSep = 36,
  componentSep = 90,
}) {
  const horizontal = direction === 'LR';
  const ids = [];
  const size = {};
  nodes.forEach((n) => {
    if (n && typeof n.id === 'string' && !(n.id in size)) {
      ids.push(n.id);
      size[n.id] = { w: Math.max(1, Number(n.width) || 1), h: Math.max(1, Number(n.height) || 1) };
    }
  });

  // Distinct, non-loop edges between known nodes (parallel edges collapse
  // to one for layout purposes).
  const links = [];
  const seenPair = new Set();
  edges.forEach((e) => {
    if (!e || !(e.source in size) || !(e.target in size) || e.source === e.target) return;
    const key = `${e.source}\u0000${e.target}`;
    if (seenPair.has(key)) return;
    seenPair.add(key);
    links.push({ source: e.source, target: e.target });
  });

  const undirected = {};
  ids.forEach((id) => { undirected[id] = []; });
  links.forEach(({ source, target }) => {
    undirected[source].push(target);
    undirected[target].push(source);
  });

  const components = findComponents(ids, undirected);
  const hasRoot = rootId !== null && rootId !== undefined && rootId in size;
  components.sort((a, b) => {
    if (hasRoot && a.includes(rootId) !== b.includes(rootId)) return a.includes(rootId) ? -1 : 1;
    return b.length - a.length || (a[0] < b[0] ? -1 : 1);
  });

  // Size of a node along the level (across) and between levels (along).
  const across = (id) => (horizontal ? size[id].h : size[id].w);
  const along = (id) => (horizontal ? size[id].w : size[id].h);

  const positions = {};
  const ranks = {};
  let offset = 0;
  components.forEach((members) => {
    const memberSet = new Set(members);
    const compLinks = links.filter((l) => memberSet.has(l.source));
    const rank = hasRoot && memberSet.has(rootId)
      ? rankByHops(rootId, members, undirected)
      : rankByDirection(members, compLinks);
    members.forEach((id) => { ranks[id] = rank[id]; });

    const layers = buildLayers(members, compLinks, rank);
    orderLayers(layers);
    const coord = assignCoordinates(layers, across, nodeSep);

    // Level positions along the other axis, each level as deep as its
    // deepest node.
    const levelDepth = layers.nodesByLevel.map((level) => level.reduce((m, v) => Math.max(m, v.dummy ? 0 : along(v.id)), 0));
    const levelPos = [];
    levelDepth.forEach((depth, i) => {
      levelPos[i] = i === 0 ? depth / 2 : levelPos[i - 1] + levelDepth[i - 1] / 2 + rankSep + depth / 2;
    });

    let min = Infinity;
    let max = -Infinity;
    members.forEach((id) => {
      min = Math.min(min, coord[id] - across(id) / 2);
      max = Math.max(max, coord[id] + across(id) / 2);
    });
    members.forEach((id) => {
      const a = offset + (coord[id] - min);
      const b = levelPos[rank[id]];
      positions[id] = horizontal ? { x: b, y: a } : { x: a, y: b };
    });
    offset += (max - min) + componentSep;
  });

  return { positions, ranks };
}

function findComponents(ids, adjacency) {
  const seen = new Set();
  const components = [];
  ids.forEach((start) => {
    if (seen.has(start)) return;
    const comp = [];
    const queue = [start];
    seen.add(start);
    while (queue.length) {
      const v = queue.shift();
      comp.push(v);
      adjacency[v].forEach((w) => {
        if (!seen.has(w)) { seen.add(w); queue.push(w); }
      });
    }
    components.push(comp);
  });
  return components;
}

/** Level = hop count from the root, direction ignored. */
function rankByHops(rootId, members, undirected) {
  const rank = { [rootId]: 0 };
  const queue = [rootId];
  while (queue.length) {
    const v = queue.shift();
    undirected[v].forEach((w) => {
      if (!(w in rank)) { rank[w] = rank[v] + 1; queue.push(w); }
    });
  }
  members.forEach((id) => { if (!(id in rank)) rank[id] = 0; });
  return rank;
}

/** Level from relationship direction, cycles broken by DFS. */
function rankByDirection(members, links) {
  const out = {};
  const indeg = {};
  members.forEach((id) => { out[id] = []; indeg[id] = 0; });
  links.forEach(({ source, target }) => { out[source].push(target); indeg[target] += 1; });

  // Depth-first search, sources first so they end up on top; an edge to a
  // node still on the stack closes a cycle and is reversed.
  const state = {};
  const dag = [];
  const starts = members.filter((id) => indeg[id] === 0).concat(members.filter((id) => indeg[id] !== 0));
  starts.forEach((start) => {
    if (state[start]) return;
    const stack = [[start, 0]];
    state[start] = 1;
    while (stack.length) {
      const top = stack[stack.length - 1];
      const [v, i] = top;
      if (i < out[v].length) {
        top[1] += 1;
        const w = out[v][i];
        if (state[w] === 1) dag.push([w, v]); // back edge: reverse it
        else {
          dag.push([v, w]);
          if (!state[w]) { state[w] = 1; stack.push([w, 0]); }
        }
      } else {
        state[v] = 2;
        stack.pop();
      }
    }
  });

  // Longest path from the sources (Kahn's order).
  const succ = {};
  const pred = {};
  const deg = {};
  members.forEach((id) => { succ[id] = []; pred[id] = []; deg[id] = 0; });
  dag.forEach(([a, b]) => { succ[a].push(b); pred[b].push(a); deg[b] += 1; });
  const rank = {};
  const queue = members.filter((id) => deg[id] === 0);
  queue.forEach((id) => { rank[id] = 0; });
  const topo = [];
  while (queue.length) {
    const v = queue.shift();
    topo.push(v);
    succ[v].forEach((w) => {
      rank[w] = Math.max(rank[w] || 0, rank[v] + 1);
      deg[w] -= 1;
      if (deg[w] === 0) queue.push(w);
    });
  }
  // Pull each source down to just above its nearest child, so a node that
  // only points at something deep in the hierarchy sits next to it rather
  // than on the top level with a long edge.
  for (let i = topo.length - 1; i >= 0; i -= 1) {
    const v = topo[i];
    if (pred[v].length === 0 && succ[v].length > 0) {
      rank[v] = Math.min(...succ[v].map((w) => rank[w])) - 1;
    }
  }
  const lowest = Math.min(...members.map((id) => rank[id]));
  members.forEach((id) => { rank[id] -= lowest; });
  return rank;
}

/**
 * Layers of real and dummy vertices, plus the edges between adjacent
 * layers (always pointing from level i to level i + 1). Same-level edges
 * (possible with a root: two siblings related to each other) take no part
 * in ordering.
 */
function buildLayers(members, links, rank) {
  const levels = Math.max(0, ...members.map((id) => rank[id])) + 1;
  const nodesByLevel = Array.from({ length: levels }, () => []);
  const vertex = {};
  members.forEach((id) => {
    const v = { id, dummy: false, level: rank[id], up: [], down: [] };
    vertex[id] = v;
    nodesByLevel[rank[id]].push(v);
  });
  let dummyCount = 0;
  links.forEach(({ source, target }) => {
    let a = vertex[source];
    let b = vertex[target];
    if (a.level === b.level) return;
    if (a.level > b.level) [a, b] = [b, a];
    let prev = a;
    for (let lvl = a.level + 1; lvl < b.level; lvl += 1) {
      dummyCount += 1;
      const d = { id: `\u0000dummy${dummyCount}`, dummy: true, level: lvl, up: [], down: [] };
      nodesByLevel[lvl].push(d);
      prev.down.push(d);
      d.up.push(prev);
      prev = d;
    }
    prev.down.push(b);
    b.up.push(prev);
  });
  return { nodesByLevel };
}

function crossingsBetween(upper, lower) {
  const pos = new Map(lower.map((v, i) => [v, i]));
  const ends = [];
  upper.forEach((v, i) => { v.down.forEach((w) => ends.push([i, pos.get(w)])); });
  let count = 0;
  for (let i = 0; i < ends.length; i += 1) {
    for (let j = i + 1; j < ends.length; j += 1) {
      const [a1, b1] = ends[i];
      const [a2, b2] = ends[j];
      if ((a1 - a2) * (b1 - b2) < 0) count += 1;
    }
  }
  return count;
}

function totalCrossings(nodesByLevel) {
  let total = 0;
  for (let i = 0; i + 1 < nodesByLevel.length; i += 1) total += crossingsBetween(nodesByLevel[i], nodesByLevel[i + 1]);
  return total;
}

/** Barycentre ordering, in place; keeps the best ordering seen. */
function orderLayers(layers) {
  const L = layers.nodesByLevel;
  const reorder = (level, neighbours, refLevel) => {
    const pos = new Map(refLevel.map((v, i) => [v, i]));
    const keyed = level.map((v, i) => {
      const ns = neighbours(v);
      const bary = ns.length ? ns.reduce((s, w) => s + pos.get(w), 0) / ns.length : i;
      return { v, bary, i };
    });
    keyed.sort((a, b) => a.bary - b.bary || a.i - b.i);
    return keyed.map((k) => k.v);
  };
  let best = L.map((level) => level.slice());
  let bestCrossings = totalCrossings(L);
  for (let iter = 0; iter < 8 && bestCrossings > 0; iter += 1) {
    if (iter % 2 === 0) {
      for (let i = 1; i < L.length; i += 1) L[i] = reorder(L[i], (v) => v.up, L[i - 1]);
    } else {
      for (let i = L.length - 2; i >= 0; i -= 1) L[i] = reorder(L[i], (v) => v.down, L[i + 1]);
    }
    const c = totalCrossings(L);
    if (c < bestCrossings) {
      bestCrossings = c;
      best = L.map((level) => level.slice());
    }
  }
  best.forEach((level, i) => { L[i] = level; });
}

/**
 * Closest positions to `desired` (least squares) that keep the order and
 * at least gap[i] between item i - 1 and item i: isotonic regression of
 * desired[i] - offset[i], with offset the running sum of gaps.
 */
export function placeInOrder(desired, gaps) {
  const n = desired.length;
  const offset = new Array(n);
  for (let i = 0; i < n; i += 1) offset[i] = i === 0 ? 0 : offset[i - 1] + gaps[i];
  const blocks = []; // {sum, count}
  for (let i = 0; i < n; i += 1) {
    blocks.push({ sum: desired[i] - offset[i], count: 1 });
    while (blocks.length > 1) {
      const b = blocks[blocks.length - 1];
      const a = blocks[blocks.length - 2];
      if (a.sum / a.count <= b.sum / b.count) break;
      blocks.pop();
      a.sum += b.sum;
      a.count += b.count;
    }
  }
  const out = [];
  blocks.forEach((b) => {
    const value = b.sum / b.count;
    for (let k = 0; k < b.count; k += 1) out.push(value + offset[out.length]);
  });
  return out;
}

function assignCoordinates(layers, across, nodeSep) {
  const L = layers.nodesByLevel;
  const width = (v) => (v.dummy ? 0 : across(v.id));
  const gapsFor = (level) => level.map((v, i) => (i === 0 ? 0 : width(level[i - 1]) / 2 + (level[i - 1].dummy || v.dummy ? nodeSep / 2 : nodeSep) + width(v) / 2));
  const x = new Map();
  L.forEach((level) => {
    const gaps = gapsFor(level);
    let acc = 0;
    level.forEach((v, i) => { acc += gaps[i]; x.set(v, acc); });
    // Centre each level on 0 to start with.
    const mid = level.length ? (x.get(level[0]) + x.get(level[level.length - 1])) / 2 : 0;
    level.forEach((v) => x.set(v, x.get(v) - mid));
  });
  const pass = (levelIdxs, neighbours) => {
    levelIdxs.forEach((i) => {
      const level = L[i];
      if (!level.length) return;
      const desired = level.map((v) => {
        const ns = neighbours(v);
        return ns.length ? ns.reduce((s, w) => s + x.get(w), 0) / ns.length : x.get(v);
      });
      placeInOrder(desired, gapsFor(level)).forEach((value, k) => x.set(level[k], value));
    });
  };
  const down = L.map((_, i) => i).slice(1);
  const up = L.map((_, i) => i).reverse().slice(1);
  for (let iter = 0; iter < 4; iter += 1) {
    pass(down, (v) => v.up);
    pass(up, (v) => v.down);
  }
  // Final pass using both neighbouring levels, so a parent with children
  // on either side ends up between them.
  pass(L.map((_, i) => i), (v) => v.up.concat(v.down));
  const coord = {};
  L.forEach((level) => level.forEach((v) => { if (!v.dummy) coord[v.id] = x.get(v); }));
  return coord;
}

export const HIERARCHY_DIRECTIONS = ['TB', 'LR'];
