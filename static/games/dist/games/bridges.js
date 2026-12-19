"use strict";
// --- src/bridges.ts ---
"use strict";
var Bridges;
(function (Bridges) {
    Bridges.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 7, h: 7, islands: 10, extraProb: 0.25 },
        medium: { w: 9, h: 9, islands: 16, extraProb: 0.30 },
        hard: { w: 11, h: 11, islands: 24, extraProb: 0.32 },
    };
    function buildGraph(w, h, islands) {
        const grid = new Int32Array(w * h).fill(-1);
        for (const isl of islands)
            grid[isl.r * w + isl.c] = isl.id;
        const edges = [];
        for (const isl of islands) {
            // Look right
            for (let c = isl.c + 1; c < w; c++) {
                const other = grid[isl.r * w + c];
                if (other !== -1) {
                    edges.push({ id: edges.length, a: isl.id, b: other, dir: 'h' });
                    break;
                }
            }
            // Look down
            for (let r = isl.r + 1; r < h; r++) {
                const other = grid[r * w + isl.c];
                if (other !== -1) {
                    edges.push({ id: edges.length, a: isl.id, b: other, dir: 'v' });
                    break;
                }
            }
        }
        const crosses = Array.from({ length: edges.length }, () => []);
        for (let i = 0; i < edges.length; i++) {
            const e1 = edges[i];
            if (e1.dir !== 'h')
                continue;
            const r = islands[e1.a].r;
            const c1 = Math.min(islands[e1.a].c, islands[e1.b].c);
            const c2 = Math.max(islands[e1.a].c, islands[e1.b].c);
            for (let j = 0; j < edges.length; j++) {
                const e2 = edges[j];
                if (e2.dir !== 'v')
                    continue;
                const c = islands[e2.a].c;
                const r1 = Math.min(islands[e2.a].r, islands[e2.b].r);
                const r2 = Math.max(islands[e2.a].r, islands[e2.b].r);
                if (r > r1 && r < r2 && c > c1 && c < c2) {
                    crosses[i].push(j);
                    crosses[j].push(i);
                }
            }
        }
        return { edges, crosses };
    }
    Bridges.buildGraph = buildGraph;
    function isConnected(islandCount, edges, bridges) {
        if (islandCount <= 1)
            return true;
        const uf = new PuzzleCore.UnionFind(islandCount);
        for (let i = 0; i < edges.length; i++) {
            if (bridges[i] > 0)
                uf.union(edges[i].a, edges[i].b);
        }
        return uf.components === 1;
    }
    Bridges.isConnected = isConnected;
    function countSolutions(islands, edges, crosses, limit = 2, nodeLimit = 24000, bounds) {
        const nIsl = islands.length;
        const nEdge = edges.length;
        const islEdges = Array.from({ length: nIsl }, () => []);
        for (const e of edges) {
            islEdges[e.a].push(e.id);
            islEdges[e.b].push(e.id);
        }
        // Domain bounds for each edge: lo[e]..hi[e] in [0..2]
        const lo = new Int8Array(nEdge);
        const hi = new Int8Array(nEdge).fill(2);
        const trail = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function tighten(e, newLo, newHi) {
            const cl = lo[e];
            const ch = hi[e];
            const nl = Math.max(cl, newLo);
            const nh = Math.min(ch, newHi);
            if (nl > nh)
                return false;
            if (nl === cl && nh === ch)
                return true;
            trail.push({ e, prevLo: cl, prevHi: ch });
            lo[e] = nl;
            hi[e] = nh;
            if (nl > 0) {
                for (const cr of crosses[e]) {
                    if (!tighten(cr, 0, 0))
                        return false;
                }
            }
            return true;
        }
        function undo(mark) {
            while (trail.length > mark) {
                const t = trail.pop();
                lo[t.e] = t.prevLo;
                hi[t.e] = t.prevHi;
            }
        }
        function propagate() {
            let changed = true;
            while (changed) {
                changed = false;
                for (let i = 0; i < nIsl; i++) {
                    const req = islands[i].req;
                    const es = islEdges[i];
                    let minSum = 0;
                    let maxSum = 0;
                    for (let j = 0; j < es.length; j++) {
                        const e = es[j];
                        minSum += lo[e];
                        maxSum += hi[e];
                    }
                    if (minSum > req || maxSum < req)
                        return false;
                    for (let j = 0; j < es.length; j++) {
                        const e = es[j];
                        const otherMin = minSum - lo[e];
                        const otherMax = maxSum - hi[e];
                        const reqLo = req - otherMax;
                        const reqHi = req - otherMin;
                        if (reqLo > lo[e] || reqHi < hi[e]) {
                            if (!tighten(e, reqLo, reqHi))
                                return false;
                            changed = true;
                            break;
                        }
                    }
                }
            }
            // Connectivity upper-bound check: using all edges with hi > 0, graph must be connected
            const ufMax = new PuzzleCore.UnionFind(nIsl);
            for (let e = 0; e < nEdge; e++) {
                if (hi[e] > 0)
                    ufMax.union(edges[e].a, edges[e].b);
            }
            if (ufMax.components > 1)
                return false;
            // Isolated closed component check: if a component of fixed bridges is completely saturated
            // (all its islands have minSum === req === maxSum) yet doesn't contain all islands, prune!
            const ufMin = new PuzzleCore.UnionFind(nIsl);
            for (let e = 0; e < nEdge; e++) {
                if (lo[e] > 0)
                    ufMin.union(edges[e].a, edges[e].b);
            }
            if (ufMin.components > 1) {
                const compSize = new Int32Array(nIsl);
                const compOpen = new Uint8Array(nIsl);
                for (let i = 0; i < nIsl; i++) {
                    const r = ufMin.find(i);
                    compSize[r] = compSize[r] + 1;
                    for (const e of islEdges[i]) {
                        if (hi[e] > lo[e]) {
                            compOpen[r] = 1;
                            break;
                        }
                    }
                }
                for (let i = 0; i < nIsl; i++) {
                    if (compSize[i] > 0 && compSize[i] < nIsl && compOpen[i] === 0)
                        return false;
                }
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            const mark = trail.length;
            if (!propagate()) {
                undo(mark);
                return;
            }
            // Pick first undecided edge (prefer smallest domain)
            let pick = -1;
            let bestSpan = 4;
            for (let e = 0; e < nEdge; e++) {
                const span = hi[e] - lo[e];
                if (span > 0 && span < bestSpan) {
                    bestSpan = span;
                    pick = e;
                    if (span === 1)
                        break;
                }
            }
            if (pick < 0) {
                const sol = new Array(nEdge);
                for (let e = 0; e < nEdge; e++)
                    sol[e] = lo[e];
                if (isConnected(nIsl, edges, sol)) {
                    solutions++;
                    if (!firstSol)
                        firstSol = sol;
                }
                undo(mark);
                return;
            }
            const start = hi[pick];
            const end = lo[pick];
            for (let v = start; v >= end; v--) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const m = trail.length;
                if (tighten(pick, v, v))
                    search();
                undo(m);
            }
            undo(mark);
        }
        // A drawn bridge is a lower bound. A single bridge may still become a pair.
        if (bounds) {
            for (const { id } of edges) {
                const cap = bounds.maximum?.edgeId === id ? bounds.maximum.value : 2;
                if (!tighten(id, bounds.minimum[id], cap))
                    return { count: 0, solution: null, truncated: false };
            }
        }
        search();
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Bridges.countSolutions = countSolutions;
    function tryBuildCandidate(w, h, targetIslands, extraProb, rng) {
        // occ: 0 empty, 1 island, 2 bridge
        const occ = new Int8Array(w * h);
        const coords = [];
        const rawBridges = [];
        const sr = PuzzleCore.randInt(rng, 1, h - 2);
        const sc = PuzzleCore.randInt(rng, 1, w - 2);
        occ[sr * w + sc] = 1;
        coords.push({ r: sr, c: sc });
        function hasAdjIsland(r, c) {
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w && occ[nr * w + nc] === 1)
                    return true;
            }
            return false;
        }
        let failures = 0;
        while (coords.length < targetIslands && failures < 160) {
            const baseId = Math.floor(rng() * coords.length);
            const base = coords[baseId];
            const dirs = PuzzleCore.shuffle(PuzzleCore.DIRS4.slice(), rng);
            let placed = false;
            for (const [dr, dc] of dirs) {
                const cands = [];
                for (let step = 2; step < Math.max(w, h); step++) {
                    const nr = base.r + dr * step;
                    const nc = base.c + dc * step;
                    if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                        break;
                    // Check intermediate cell immediately before (nr, nc)
                    const prevR = base.r + dr * (step - 1);
                    const prevC = base.c + dc * (step - 1);
                    if (occ[prevR * w + prevC] !== 0)
                        break;
                    if (occ[nr * w + nc] !== 0)
                        break;
                    if (!hasAdjIsland(nr, nc))
                        cands.push(step);
                }
                if (cands.length === 0)
                    continue;
                // Prefer shorter/medium jumps for denser, richer graphs
                const pickIdx = Math.min(cands.length - 1, Math.floor(rng() * rng() * cands.length));
                const dist = cands[pickIdx];
                const nr = base.r + dr * dist;
                const nc = base.c + dc * dist;
                for (let s = 1; s < dist; s++) {
                    occ[(base.r + dr * s) * w + (base.c + dc * s)] = 2;
                }
                occ[nr * w + nc] = 1;
                const newId = coords.length;
                coords.push({ r: nr, c: nc });
                rawBridges.push({ a: baseId, b: newId, count: rng() < 0.48 ? 2 : 1 });
                placed = true;
                break;
            }
            if (!placed)
                failures++;
        }
        if (coords.length < Math.max(6, Math.floor(targetIslands * 0.78)))
            return null;
        // Build full visibility graph
        const tempIslands = coords.map((pt, id) => ({ id, r: pt.r, c: pt.c, req: 0 }));
        const { edges, crosses } = buildGraph(w, h, tempIslands);
        const sol = new Array(edges.length).fill(0);
        // Map tree bridges into sol
        for (const rb of rawBridges) {
            const eid = edges.findIndex(e => (e.a === rb.a && e.b === rb.b) || (e.a === rb.b && e.b === rb.a));
            if (eid < 0)
                return null;
            sol[eid] = rb.count;
        }
        // Add extra non-crossing bridges for cycles
        const edgeOrder = edges.map(e => e.id);
        PuzzleCore.shuffle(edgeOrder, rng);
        for (const eid of edgeOrder) {
            if (sol[eid] !== 0)
                continue;
            if (rng() > extraProb)
                continue;
            let blocked = false;
            for (const cr of crosses[eid]) {
                if (sol[cr] > 0) {
                    blocked = true;
                    break;
                }
            }
            if (!blocked)
                sol[eid] = rng() < 0.45 ? 2 : 1;
        }
        // Compute island degrees
        const deg = new Int32Array(coords.length);
        for (let i = 0; i < edges.length; i++) {
            const c = sol[i];
            if (c > 0) {
                deg[edges[i].a] = deg[edges[i].a] + c;
                deg[edges[i].b] = deg[edges[i].b] + c;
            }
        }
        const islands = coords.map((pt, id) => ({ id, r: pt.r, c: pt.c, req: deg[id] }));
        const check = countSolutions(islands, edges, crosses, 2, 16000);
        if (check.count !== 1 || check.truncated)
            return null;
        return {
            width: w,
            height: h,
            difficulty: 'easy',
            seed: '',
            islands,
            edges,
            crosses,
            solution: sol,
        };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const rng = PuzzleCore.createRng(`bridges:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 90; attempt++) {
            const built = tryBuildCandidate(cfg.w, cfg.h, cfg.islands, cfg.extraProb, rng);
            if (built) {
                return { ...built, difficulty, seed };
            }
        }
        // Each top corner needs three bridges. Each lower corner can accept
        // only one, so the top edge is double and both verticals are single.
        const islands = [
            { id: 0, r: 1, c: 1, req: 3 },
            { id: 1, r: 1, c: 5, req: 3 },
            { id: 2, r: 5, c: 1, req: 1 },
            { id: 3, r: 5, c: 5, req: 1 },
        ];
        const { edges, crosses } = buildGraph(cfg.w, cfg.h, islands);
        const res = countSolutions(islands, edges, crosses, 2);
        return {
            width: cfg.w,
            height: cfg.h,
            difficulty,
            seed,
            islands,
            edges,
            crosses,
            solution: res.solution ?? new Array(edges.length).fill(0),
        };
    }
    Bridges.generate = generate;
    function evaluate(puzzle, bridges) {
        const nIsl = puzzle.islands.length;
        const islandDeg = new Array(nIsl).fill(0);
        const islandState = new Array(nIsl).fill(0);
        let totalBridges = 0;
        const targetBridges = puzzle.islands.reduce((sum, island) => sum + island.req, 0) / 2;
        for (let i = 0; i < puzzle.edges.length; i++) {
            const c = bridges[i];
            totalBridges += c;
            if (c > 0) {
                const e = puzzle.edges[i];
                islandDeg[e.a] = islandDeg[e.a] + c;
                islandDeg[e.b] = islandDeg[e.b] + c;
            }
        }
        let errorCount = 0;
        let allSatisfied = true;
        for (let i = 0; i < nIsl; i++) {
            const deg = islandDeg[i];
            const req = puzzle.islands[i].req;
            if (deg > req) {
                islandState[i] = 2;
                errorCount++;
                allSatisfied = false;
            }
            else if (deg === req) {
                islandState[i] = 1;
            }
            else {
                islandState[i] = 0;
                allSatisfied = false;
            }
        }
        // Check any crossing bridges
        for (let i = 0; i < puzzle.edges.length; i++) {
            if (bridges[i] > 0) {
                for (const cr of puzzle.crosses[i]) {
                    if (cr > i && bridges[cr] > 0)
                        errorCount++;
                }
            }
        }
        const connected = isConnected(nIsl, puzzle.edges, bridges);
        const solved = errorCount === 0 && allSatisfied && connected;
        return { islandDeg, islandState, totalBridges, targetBridges, connected, errorCount, solved };
    }
    Bridges.evaluate = evaluate;
    function explain(game) {
        if (game.won)
            return null;
        const { width: w, islands, edges, crosses } = game.puzzle;
        const { bridges } = game;
        const t = hintText;
        const name = (i) => CountHints.cell(w, islands[i].r * w + islands[i].c);
        const channel = (i) => name(edges[i].a) + '–' + name(edges[i].b);
        const around = (i) => edges.filter(e => e.a === i || e.b === i).map(e => e.id);
        const solve = (bounds) => countSolutions(islands, edges, crosses, 1, 24000, bounds);
        const current = solve({ minimum: bridges });
        if (current.truncated)
            return null;
        const witness = current.solution ?? solve().solution;
        if (!witness)
            return null;
        const totals = (a, b) => [a, b].map(i => name(i) + '  ' + around(i).map(j => witness[j]).join(' + ') + ' = ' + islands[i].req);
        const rules = t('逐通道试排 0、1、2 座桥，须满足每岛数字、桥不交叉且全图连通。', '逐通道試排 0、1、2 座橋，須滿足每島數字、橋不交叉且全圖連通。', 'Test 0, 1 or 2 bridges per channel. Meet all island totals, avoid crossings and connect all islands.', '各経路に 0・1・2 本を試し、島の数字を満たし、交差せず全島をつなぐ配置を調べます。');
        if (current.count) {
            const free = islands.map(({ id, req }) => req - around(id).reduce((sum, i) => sum + bridges[i], 0));
            const cap = edges.map(({ id, a, b }) => game.isBlocked(id) ? 0 : Math.min(2 - bridges[id], free[a], free[b]));
            for (const { id, req } of islands) {
                const group = around(id);
                for (const edgeId of group) {
                    const others = group.filter(i => i !== edgeId);
                    const max = others.reduce((sum, i) => sum + cap[i], 0);
                    const minimum = free[id] - max;
                    if (minimum <= 0)
                        continue;
                    const limits = others.map(i => channel(i) + ' ≤ ' + cap[i]).join(', ');
                    const reason = [
                        name(id) + ' (' + req + ')' + t(' 还缺 ', ' 還缺 ', ' still needs ', ' の不足 ') + free[id],
                        t('其他通道最多还能补 ', '其他通道最多還能補 ', 'Other channels can add at most ', '他の経路に追加できる上限は ') +
                            max + (limits ? ' (' + limits + ')' : ''),
                        channel(edgeId) + t(' 至少补 ', ' 至少補 ', ' must add at least ', ' に最低限追加 ') + free[id] + ' − ' + max + ' = ' + minimum,
                    ].join('\n');
                    return { edgeId, target: (bridges[edgeId] + minimum), minimum, reason, kind: 'rule' };
                }
            }
        }
        // With inconsistent marks, test an excess in isolation so another mistake
        // cannot be used as evidence against this channel. Otherwise try a lower cap.
        let example = null;
        for (const { id: edgeId, a, b } of edges) {
            const value = bridges[edgeId];
            const target = witness[edgeId];
            if (current.count ? target <= value : target >= value)
                continue;
            if (current.count) {
                for (let lower = target; lower > value; lower--) {
                    const trial = solve({ minimum: bridges, maximum: { edgeId, value: (lower - 1) } });
                    if (trial.count || trial.truncated)
                        continue;
                    const reason = t('保留已有桥梁，假设 ', '保留已有橋梁，假設 ', 'Keep the existing bridges and assume ', '既存の橋を保ち、仮定 ') +
                        channel(edgeId) + ' ≤ ' + (lower - 1) + '\n' + rules + '\n' +
                        t('可行布局为 0，因此至少要 ', '可行佈局為 0，因此至少要 ', 'No layout survives. The lower bound is ', '配置は 0 通りなので、最低本数は ') + lower +
                        '\n' + t('可行布局中两端的桥数', '可行佈局中兩端的橋數', 'Endpoint totals in a feasible layout', '可能な配置での両端の本数') +
                        '\n' + totals(a, b).join('\n');
                    return { edgeId, target: lower, minimum: lower - value, reason, kind: 'contradiction' };
                }
            }
            else {
                const minimum = new Array(edges.length).fill(0);
                for (let upper = target; upper < value; upper++) {
                    minimum[edgeId] = (upper + 1);
                    const trial = solve({ minimum });
                    if (trial.count || trial.truncated)
                        continue;
                    const reason = t('只按题面，假设 ', '只按題面，假設 ', 'From the clues alone, assume ', '問題の条件だけで仮定 ') +
                        channel(edgeId) + ' ≥ ' + (upper + 1) + '\n' + rules + '\n' +
                        t('可行布局为 0，因此最多允许 ', '可行佈局為 0，因此最多允許 ', 'No layout survives. The upper bound is ', '配置は 0 通りなので、上限は ') + upper;
                    return { edgeId, target: upper, minimum: 0, reason, kind: 'contradiction' };
                }
            }
            if (!example) {
                const intro = current.count
                    ? t('一种可行布局，未证明此步唯一。', '一種可行佈局，未證明此步唯一。', 'One possible layout. This move is not proven necessary.', '可能な配置の一例です。この手が必須とは限りません。')
                    : t('已有桥梁无法共存，以下是一种修正方案。', '已有橋梁無法共存，以下是一種修正方案。', 'The current bridges conflict. Here is one possible repair.', '現在の橋は両立しません。修正案の一例です。');
                example = { edgeId, target, minimum: 0, kind: 'example',
                    reason: [intro, ...totals(a, b), channel(edgeId) + ' → ' + target].join('\n') };
            }
        }
        return example;
    }
    Bridges.explain = explain;
    class Game {
        puzzle;
        bridges;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.bridges = new Array(this.puzzle.edges.length).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.bridges);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        isBlocked(edgeId) {
            if (edgeId < 0 || edgeId >= this.bridges.length)
                return true;
            for (const cr of this.puzzle.crosses[edgeId]) {
                if (this.bridges[cr] > 0)
                    return true;
            }
            return false;
        }
        findEdge(a, b) {
            return this.puzzle.edges.findIndex(e => (e.a === a && e.b === b) || (e.a === b && e.b === a));
        }
        setBridge(edgeId, next) {
            if (edgeId < 0 || edgeId >= this.bridges.length)
                return 'noop';
            const prev = this.bridges[edgeId];
            if (prev === next)
                return 'noop';
            if (next > 0 && this.isBlocked(edgeId))
                return 'blocked';
            this.bridges[edgeId] = next;
            this.history.push({ edgeId, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return 'ok';
        }
        cycleEdge(edgeId, dir = 1) {
            if (edgeId < 0 || edgeId >= this.bridges.length)
                return 'noop';
            const cur = this.bridges[edgeId];
            const next = ((cur + dir + 3) % 3);
            return this.setBridge(edgeId, next);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.bridges[step.edgeId] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.bridges.fill(0);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            return explain(this);
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                bridges: this.bridges.slice(),
                history: this.history.slice(-200),
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const obj = raw;
            if (obj.v !== 1)
                return null;
            const diff = obj.difficulty;
            if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard')
                return null;
            if (typeof obj.seed !== 'string' || !obj.seed.trim())
                return null;
            if (!Array.isArray(obj.bridges))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.bridges.length !== game.bridges.length)
                return null;
            for (let i = 0; i < obj.bridges.length; i++) {
                const b = obj.bridges[i];
                if (b !== 0 && b !== 1 && b !== 2)
                    return null;
                game.bridges[i] = b;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.edgeId === 'number' && h.edgeId >= 0 && h.edgeId < game.bridges.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ edgeId: h.edgeId, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.bridges.some(b => b !== 0) || game.history.length > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    Bridges.Game = Game;
})(Bridges || (Bridges = {}));

// --- src/bridges-ui.ts ---
"use strict";
function bridgesGame() {
    const storageKey = 'puzzle.bridges.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Bridges.Game.restore(savedObj.game) : null;
    let game = restored ?? new Bridges.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverEdge = -1;
    let dragFromIsland = -1;
    let dragX = 0;
    let dragY = 0;
    let hintEdge = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 26;
        const w = game.puzzle.width;
        const h = game.puzzle.height;
        const step = Math.floor(Math.min((width - pad * 2) / Math.max(1, w - 1), (height - pad * 2) / Math.max(1, h - 1)));
        const bw = step * (w - 1);
        const bh = step * (h - 1);
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bh) / 2);
        const radius = Math.max(11, Math.min(22, step * 0.36));
        return { step, ox, oy, radius };
    }
    function islandCenter(id, step, ox, oy) {
        const isl = game.puzzle.islands[id];
        return [ox + isl.c * step, oy + isl.r * step];
    }
    function hitIsland(x, y, width, height) {
        const { step, ox, oy, radius } = layout(width, height);
        const limit = radius * 1.25;
        for (const isl of game.puzzle.islands) {
            const [ix, iy] = islandCenter(isl.id, step, ox, oy);
            if (Math.hypot(x - ix, y - iy) <= limit)
                return isl.id;
        }
        return -1;
    }
    function hitChannel(x, y, width, height) {
        const { step, ox, oy, radius } = layout(width, height);
        const maxD = Math.max(13, step * 0.32);
        let best = -1;
        let bestD = maxD;
        for (const edge of game.puzzle.edges) {
            const [x1, y1] = islandCenter(edge.a, step, ox, oy);
            const [x2, y2] = islandCenter(edge.b, step, ox, oy);
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            if (len < 1)
                continue;
            const proj = ((x - x1) * dx + (y - y1) * dy) / len;
            if (proj < radius * 0.6 || proj > len - radius * 0.6)
                continue;
            const px = x1 + (dx / len) * proj;
            const py = y1 + (dy / len) * proj;
            const d = Math.hypot(x - px, y - py);
            if (d < bestD) {
                bestD = d;
                best = edge.id;
            }
        }
        return best;
    }
    function preview() {
        return svgPreviewById('bridges');
    }
    return puzzleShell.register({
        id: 'bridges',
        title: tx => tx.bridgesTitle,
        intro: tx => tx.bridgesIntro,
        rules: tx => [tx.bridgesRules1, tx.bridgesRules2, tx.bridgesRules3],
        modeLabels: tx => [tx.bridgesModeA, tx.bridgesModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            const allSat = st.islandState.every(s => s === 1);
            const subtitle = allSat && !st.connected && st.errorCount === 0
                ? tx.bridgesDisconnected
                : tx.bridgesSub;
            return {
                statLabel: tx.bridgesStat,
                statValue: `${st.totalBridges}/${st.targetBridges}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.totalBridges, st.targetBridges),
                progressTotal: st.targetBridges,
                title: tx.bridgesReady,
                subtitle,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Bridges.Game(diff, seed);
            hintEdge = -1;
            dragFromIsland = -1;
        },
        reset: () => {
            game.reset();
            hintEdge = -1;
            dragFromIsland = -1;
        },
        undo: () => {
            hintEdge = -1;
            return game.undo();
        },
        hint: tx => {
            const h = PathHints.bridges(game);
            if (!h)
                return null;
            hintEdge = h.edgeId;
            hintAt = performance.now();
            if (h.kind === 'example')
                return h.reason;
            const action = h.minimum
                ? hintText('先补足这个下限，再检查两端余量。', '先補足這個下限，再檢查兩端餘量。', 'Meet this lower bound first, then recheck both ends.', 'まず最低本数を足し、両端の残りを確認します。')
                : h.target < game.bridges[h.edgeId] ? tx.bridgesHintRemove : tx.bridgesHintAdd.replace('{n}', String(h.target));
            return h.reason + '\n' + action;
        },
        draw: (ctx, width, height, colors, now) => {
            const { step, ox, oy, radius } = layout(width, height);
            const st = game.status;
            // Subtle guide grid dots
            ctx.fillStyle = colors.line;
            ctx.globalAlpha = colors.dark ? 0.25 : 0.4;
            for (let r = 0; r < game.puzzle.height; r++) {
                for (let c = 0; c < game.puzzle.width; c++) {
                    ctx.beginPath();
                    ctx.arc(ox + c * step, oy + r * step, 1.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.globalAlpha = 1;
            // Hover channel preview
            if (hoverEdge >= 0 && !game.won && !game.isBlocked(hoverEdge)) {
                const edge = game.puzzle.edges[hoverEdge];
                const [x1, y1] = islandCenter(edge.a, step, ox, oy);
                const [x2, y2] = islandCenter(edge.b, step, ox, oy);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.24;
                ctx.lineWidth = Math.max(8, radius * 0.65);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Active drag rubber-band
            if (dragFromIsland >= 0 && !game.won) {
                const [x1, y1] = islandCenter(dragFromIsland, step, ox, oy);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.5;
                ctx.lineWidth = 3;
                ctx.setLineDash([5, 4]);
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(dragX, dragY);
                ctx.stroke();
                ctx.restore();
            }
            // Built bridges
            for (const edge of game.puzzle.edges) {
                const cnt = game.bridges[edge.id];
                if (cnt === 0)
                    continue;
                const [x1, y1] = islandCenter(edge.a, step, ox, oy);
                const [x2, y2] = islandCenter(edge.b, step, ox, oy);
                ctx.strokeStyle = game.won ? '#10b981' : colors.accent;
                ctx.lineWidth = Math.max(2.6, radius * 0.18);
                ctx.lineCap = 'round';
                if (cnt === 1) {
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
                else {
                    const offset = Math.max(3.2, radius * 0.22);
                    const nx = edge.dir === 'h' ? 0 : offset;
                    const ny = edge.dir === 'h' ? offset : 0;
                    ctx.beginPath();
                    ctx.moveTo(x1 - nx, y1 - ny);
                    ctx.lineTo(x2 - nx, y2 - ny);
                    ctx.moveTo(x1 + nx, y1 + ny);
                    ctx.lineTo(x2 + nx, y2 + ny);
                    ctx.stroke();
                }
            }
            // Hint pulse channel
            if (hintEdge >= 0 && now - hintAt < 6000) {
                const edge = game.puzzle.edges[hintEdge];
                const [x1, y1] = islandCenter(edge.a, step, ox, oy);
                const [x2, y2] = islandCenter(edge.b, step, ox, oy);
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 5 + pulse * 3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Islands
            ctx.font = `700 ${Math.round(radius * 1.05)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (const isl of game.puzzle.islands) {
                const [ix, iy] = islandCenter(isl.id, step, ox, oy);
                const state = st.islandState[isl.id];
                const isDragSrc = dragFromIsland === isl.id;
                ctx.fillStyle = state === 1
                    ? (colors.dark ? '#14532d' : '#dcfce7')
                    : state === 2
                        ? (colors.dark ? '#7f1d1d' : '#fee2e2')
                        : colors.surface;
                ctx.strokeStyle = isDragSrc
                    ? colors.accent
                    : state === 1
                        ? '#16a34a'
                        : state === 2
                            ? '#ef4444'
                            : colors.ink;
                ctx.lineWidth = isDragSrc ? 3 : 2.2;
                ctx.beginPath();
                ctx.arc(ix, iy, radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = state === 2 ? '#ef4444' : state === 1 ? (colors.dark ? '#86efac' : '#15803d') : colors.ink;
                ctx.fillText(String(isl.req), ix, iy + 1);
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            hintEdge = -1;
            const isl = hitIsland(x, y, width, height);
            if (isl >= 0) {
                dragFromIsland = isl;
                dragX = x;
                dragY = y;
                return false;
            }
            const ch = hitChannel(x, y, width, height);
            if (ch < 0)
                return false;
            const dir = button === 2 || altMode ? -1 : 1;
            const res = game.cycleEdge(ch, dir);
            if (res === 'blocked') {
                const loc = document.documentElement.lang in puzzlesText
                    ? document.documentElement.lang : 'en';
                puzzleShell.setBanner(puzzlesText[loc].bridgesBlocked);
                tone(180);
                return false;
            }
            return res === 'ok';
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            if (dragFromIsland >= 0) {
                dragX = x;
                dragY = y;
                return false;
            }
            hoverEdge = hitChannel(x, y, width, height);
            return false;
        },
        onPointerUp: (x, y, button, altMode, width, height) => {
            if (dragFromIsland < 0)
                return false;
            const from = dragFromIsland;
            dragFromIsland = -1;
            const to = hitIsland(x, y, width, height);
            if (to < 0 || to === from)
                return false;
            const eid = game.findEdge(from, to);
            if (eid < 0)
                return false;
            const dir = button === 2 || altMode ? -1 : 1;
            const res = game.cycleEdge(eid, dir);
            if (res === 'blocked') {
                const loc = document.documentElement.lang in puzzlesText
                    ? document.documentElement.lang : 'en';
                puzzleShell.setBanner(puzzlesText[loc].bridgesBlocked);
                tone(180);
                return false;
            }
            return res === 'ok';
        },
        onPointerLeave: () => {
            hoverEdge = -1;
            dragFromIsland = -1;
        },
        clearTransient: () => { hoverEdge = -1; dragFromIsland = -1; hintEdge = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('bridges', () => [bridgesGame()]);
