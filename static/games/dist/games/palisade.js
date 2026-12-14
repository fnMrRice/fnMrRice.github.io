"use strict";
// --- src/palisade.ts ---
"use strict";
// Palisade: draw interior walls to partition the grid into equal-size connected regions
// of size K while matching every cell's wall-count clue (including outer borders).
var Palisade;
(function (Palisade) {
    const DIRS = [
        [-1, 0], [1, 0], [0, -1], [0, 1],
    ];
    const CONFIG = {
        easy: { width: 4, height: 4, regionSize: 4, minClueRatio: 0.35 },
        medium: { width: 5, height: 4, regionSize: 4, minClueRatio: 0.30 },
        hard: { width: 6, height: 5, regionSize: 5, minClueRatio: 0.28 },
    };
    function hEdgeCount(w, h) {
        return (h - 1) * w;
    }
    Palisade.hEdgeCount = hEdgeCount;
    function totalEdgeCount(w, h) {
        return (h - 1) * w + h * (w - 1);
    }
    Palisade.totalEdgeCount = totalEdgeCount;
    function hEdgeIndex(w, r, c) {
        return r * w + c; // between (r, c) and (r+1, c)
    }
    Palisade.hEdgeIndex = hEdgeIndex;
    function vEdgeIndex(w, h, r, c) {
        return (h - 1) * w + r * (w - 1) + c; // between (r, c) and (r, c+1)
    }
    Palisade.vEdgeIndex = vEdgeIndex;
    function cellEdges(w, h, idx) {
        const r = Math.floor(idx / w);
        const c = idx % w;
        let borderWalls = 0;
        const edges = [];
        if (r === 0)
            borderWalls++;
        else
            edges.push(hEdgeIndex(w, r - 1, c));
        if (r === h - 1)
            borderWalls++;
        else
            edges.push(hEdgeIndex(w, r, c));
        if (c === 0)
            borderWalls++;
        else
            edges.push(vEdgeIndex(w, h, r, c - 1));
        if (c === w - 1)
            borderWalls++;
        else
            edges.push(vEdgeIndex(w, h, r, c));
        return { borderWalls, edges };
    }
    function edgeCells(w, h, e) {
        const hc = (h - 1) * w;
        if (e < hc) {
            const r = Math.floor(e / w);
            const c = e % w;
            return [r * w + c, (r + 1) * w + c];
        }
        const ve = e - hc;
        const r = Math.floor(ve / (w - 1));
        const c = ve % (w - 1);
        return [r * w + c, r * w + c + 1];
    }
    function generateEqualPartition(w, h, k, rng) {
        const n = w * h;
        const reg = new Int32Array(n).fill(-1);
        const seen = new Uint8Array(n);
        const q = new Int32Array(n);
        function remainingDivisible() {
            seen.fill(0);
            for (let i = 0; i < n; i++) {
                if (reg[i] !== -1 || seen[i])
                    continue;
                let head = 0;
                let tail = 0;
                seen[i] = 1;
                q[tail++] = i;
                while (head < tail) {
                    const u = q[head++];
                    const ur = Math.floor(u / w);
                    const uc = u % w;
                    for (const [dr, dc] of DIRS) {
                        const nr = ur + dr;
                        const nc = uc + dc;
                        if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                            continue;
                        const ni = nr * w + nc;
                        if (reg[ni] === -1 && !seen[ni]) {
                            seen[ni] = 1;
                            q[tail++] = ni;
                        }
                    }
                }
                if (tail % k !== 0)
                    return false;
            }
            return true;
        }
        const totalRegs = n / k;
        for (let rid = 0; rid < totalRegs; rid++) {
            // Pick first unassigned cell (prefer corners/low-degree to avoid dead ends)
            let start = -1;
            let bestDeg = 9;
            for (let i = 0; i < n; i++) {
                if (reg[i] !== -1)
                    continue;
                const r = Math.floor(i / w);
                const c = i % w;
                let deg = 0;
                for (const [dr, dc] of DIRS) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < h && nc >= 0 && nc < w && reg[nr * w + nc] === -1)
                        deg++;
                }
                if (deg < bestDeg) {
                    bestDeg = deg;
                    start = i;
                }
            }
            if (start < 0)
                return null;
            const cells = [start];
            reg[start] = rid;
            let ok = true;
            while (cells.length < k) {
                const frontier = [];
                for (const u of cells) {
                    const ur = Math.floor(u / w);
                    const uc = u % w;
                    for (const [dr, dc] of DIRS) {
                        const nr = ur + dr;
                        const nc = uc + dc;
                        if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                            continue;
                        const ni = nr * w + nc;
                        if (reg[ni] === -1 && !frontier.includes(ni))
                            frontier.push(ni);
                    }
                }
                if (frontier.length === 0) {
                    ok = false;
                    break;
                }
                PuzzleCore.shuffle(frontier, rng);
                let picked = false;
                for (const cand of frontier) {
                    reg[cand] = rid;
                    if (cells.length + 1 < k || remainingDivisible()) {
                        cells.push(cand);
                        picked = true;
                        break;
                    }
                    reg[cand] = -1;
                }
                if (!picked) {
                    ok = false;
                    break;
                }
            }
            if (!ok)
                return null;
        }
        return Array.from(reg);
    }
    function countSolutions(w, h, k, clues, limit = 2, nodeLimit = 30000) {
        const n = w * h;
        const eCount = totalEdgeCount(w, h);
        const cInfo = Array.from({ length: n }, (_, i) => cellEdges(w, h, i));
        const ePair = Array.from({ length: eCount }, (_, e) => edgeCells(w, h, e));
        // Precompute neighbor edges per cell
        const cellAdj = Array.from({ length: n }, () => []);
        for (let e = 0; e < eCount; e++) {
            const [a, b] = ePair[e];
            cellAdj[a].push({ nb: b, edge: e });
            cellAdj[b].push({ nb: a, edge: e });
        }
        const init = new Int8Array(eCount).fill(-1); // -1 unknown, 0 open, 1 wall
        let solutions = 0;
        let sample = null;
        let nodes = 0;
        const compId = new Int32Array(n);
        const compSize = new Int32Array(n);
        const q = new Int32Array(n);
        function propagate(st) {
            let changed = true;
            while (changed) {
                changed = false;
                // 1. Cell wall-count clues
                for (let i = 0; i < n; i++) {
                    const target = clues[i];
                    if (target < 0)
                        continue;
                    const info = cInfo[i];
                    let walls = info.borderWalls;
                    let unks = 0;
                    for (let j = 0; j < info.edges.length; j++) {
                        const v = st[info.edges[j]];
                        if (v === 1)
                            walls++;
                        else if (v === -1)
                            unks++;
                    }
                    if (walls > target || walls + unks < target)
                        return false;
                    if (unks > 0) {
                        if (walls === target) {
                            for (let j = 0; j < info.edges.length; j++) {
                                const e = info.edges[j];
                                if (st[e] === -1) {
                                    st[e] = 0;
                                    changed = true;
                                }
                            }
                        }
                        else if (walls + unks === target) {
                            for (let j = 0; j < info.edges.length; j++) {
                                const e = info.edges[j];
                                if (st[e] === -1) {
                                    st[e] = 1;
                                    changed = true;
                                }
                            }
                        }
                    }
                }
                // 2. Open-edge components (must have size <= k; if == k, close boundary)
                compId.fill(-1);
                let cid = 0;
                for (let i = 0; i < n; i++) {
                    if (compId[i] !== -1)
                        continue;
                    let head = 0;
                    let tail = 0;
                    compId[i] = cid;
                    q[tail++] = i;
                    while (head < tail) {
                        const u = q[head++];
                        const adj = cellAdj[u];
                        for (let j = 0; j < adj.length; j++) {
                            const item = adj[j];
                            if (st[item.edge] === 0 && compId[item.nb] === -1) {
                                compId[item.nb] = cid;
                                q[tail++] = item.nb;
                            }
                        }
                    }
                    if (tail > k)
                        return false;
                    compSize[cid] = tail;
                    cid++;
                }
                for (let e = 0; e < eCount; e++) {
                    const [a, b] = ePair[e];
                    const ca = compId[a];
                    const cb = compId[b];
                    if (ca === cb) {
                        // Same open component -> cannot have internal wall
                        if (st[e] === 1)
                            return false;
                        if (st[e] === -1) {
                            st[e] = 0;
                            changed = true;
                        }
                    }
                    else if (compSize[ca] + compSize[cb] > k) {
                        // Merging would exceed k -> must be a wall
                        if (st[e] === 0)
                            return false;
                        if (st[e] === -1) {
                            st[e] = 1;
                            changed = true;
                        }
                    }
                }
                // 3. Non-wall components (size must be multiple of k; if == k, all internal edges open)
                compId.fill(-1);
                cid = 0;
                for (let i = 0; i < n; i++) {
                    if (compId[i] !== -1)
                        continue;
                    let head = 0;
                    let tail = 0;
                    compId[i] = cid;
                    q[tail++] = i;
                    while (head < tail) {
                        const u = q[head++];
                        const adj = cellAdj[u];
                        for (let j = 0; j < adj.length; j++) {
                            const item = adj[j];
                            if (st[item.edge] !== 1 && compId[item.nb] === -1) {
                                compId[item.nb] = cid;
                                q[tail++] = item.nb;
                            }
                        }
                    }
                    if (tail % k !== 0)
                        return false;
                    compSize[cid] = tail;
                    cid++;
                }
                for (let e = 0; e < eCount; e++) {
                    if (st[e] !== -1)
                        continue;
                    const [a, b] = ePair[e];
                    if (compId[a] === compId[b] && compSize[compId[a]] === k) {
                        st[e] = 0;
                        changed = true;
                    }
                }
            }
            return true;
        }
        function dfs(st) {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (!propagate(st))
                return;
            // Pick unknown edge touching a clue cell first
            let pick = -1;
            for (let e = 0; e < eCount; e++) {
                if (st[e] !== -1)
                    continue;
                const [a, b] = ePair[e];
                if (clues[a] >= 0 || clues[b] >= 0) {
                    pick = e;
                    break;
                }
                if (pick < 0)
                    pick = e;
            }
            if (pick < 0) {
                solutions++;
                if (!sample)
                    sample = Array.from(st, v => (v === 1 ? 1 : 0));
                return;
            }
            for (const val of [1, 0]) {
                if (solutions >= limit || nodes >= nodeLimit)
                    return;
                const next = st.slice();
                next[pick] = val;
                dfs(next);
            }
        }
        dfs(init);
        return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Palisade.countSolutions = countSolutions;
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`palisade:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const { width: w, height: h, regionSize: k } = cfg;
        const n = w * h;
        const eCount = totalEdgeCount(w, h);
        const minClues = Math.max(4, Math.round(n * cfg.minClueRatio));
        for (let attempt = 0; attempt < 250; attempt++) {
            const reg = generateEqualPartition(w, h, k, rng);
            if (!reg)
                continue;
            const walls = new Array(eCount).fill(0);
            for (let e = 0; e < eCount; e++) {
                const [a, b] = edgeCells(w, h, e);
                if (reg[a] !== reg[b])
                    walls[e] = 1;
            }
            const clues = new Array(n);
            for (let i = 0; i < n; i++) {
                const info = cellEdges(w, h, i);
                let cnt = info.borderWalls;
                for (const e of info.edges) {
                    if (walls[e] === 1)
                        cnt++;
                }
                clues[i] = cnt;
            }
            const init = countSolutions(w, h, k, clues, 2, 10000);
            if (init.count !== 1 || init.truncated)
                continue;
            let remaining = n;
            const order = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
            for (const idx of order) {
                if (remaining <= minClues)
                    break;
                const saved = clues[idx];
                clues[idx] = -1;
                const res = countSolutions(w, h, k, clues, 2, 10000);
                if (res.count === 1 && !res.truncated) {
                    remaining--;
                }
                else {
                    clues[idx] = saved;
                }
            }
            const finalCheck = countSolutions(w, h, k, clues, 2, 25000);
            if (finalCheck.count === 1 && !finalCheck.truncated) {
                return { width: w, height: h, regionSize: k, difficulty, seed: actualSeed, clues, solutionWalls: walls };
            }
        }
        // Fallback: horizontal stripes of size w (if w == k) or vertical stripes
        const walls = new Array(eCount).fill(0);
        for (let r = 0; r < h - 1; r++) {
            for (let c = 0; c < w; c++)
                walls[hEdgeIndex(w, r, c)] = 1;
        }
        const clues = new Array(n);
        for (let i = 0; i < n; i++) {
            const info = cellEdges(w, h, i);
            clues[i] = info.borderWalls + info.edges.filter(e => walls[e] === 1).length;
        }
        return { width: w, height: h, regionSize: k, difficulty, seed: actualSeed, clues, solutionWalls: walls };
    }
    Palisade.generate = generate;
    function validate(puzzle, marks) {
        const { width: w, height: h, regionSize: k, clues } = puzzle;
        const n = w * h;
        const eCount = totalEdgeCount(w, h);
        const badClues = [];
        const okClues = [];
        for (let i = 0; i < n; i++) {
            const target = clues[i];
            if (target < 0)
                continue;
            const info = cellEdges(w, h, i);
            let walls = info.borderWalls;
            for (const e of info.edges) {
                if (marks[e] === 1)
                    walls++;
            }
            if (walls === target)
                okClues.push(i);
            else if (walls > target)
                badClues.push(i);
        }
        // Connected components bounded by walls (marks[e] === 1)
        const seen = new Uint8Array(n);
        const cellAdj = Array.from({ length: n }, () => []);
        for (let e = 0; e < eCount; e++) {
            const [a, b] = edgeCells(w, h, e);
            cellAdj[a].push({ nb: b, edge: e });
            cellAdj[b].push({ nb: a, edge: e });
        }
        let validRegions = 0;
        const totalRegions = Math.floor(n / k);
        const completeRegionCells = [];
        let internalWallErrors = 0;
        for (let i = 0; i < n; i++) {
            if (seen[i])
                continue;
            const comp = [i];
            seen[i] = 1;
            let head = 0;
            while (head < comp.length) {
                const u = comp[head++];
                for (const item of cellAdj[u]) {
                    if (marks[item.edge] !== 1 && !seen[item.nb]) {
                        seen[item.nb] = 1;
                        comp.push(item.nb);
                    }
                }
            }
            if (comp.length === k) {
                // Check no internal dangling walls inside this component
                const compSet = new Set(comp);
                let hasInternal = false;
                for (const u of comp) {
                    for (const item of cellAdj[u]) {
                        if (marks[item.edge] === 1 && compSet.has(item.nb))
                            hasInternal = true;
                    }
                }
                if (!hasInternal) {
                    validRegions++;
                    for (const u of comp)
                        completeRegionCells.push(u);
                }
                else {
                    internalWallErrors++;
                }
            }
        }
        const totalClues = clues.filter(c => c >= 0).length;
        const allCluesOk = okClues.length === totalClues;
        const solved = validRegions === totalRegions && allCluesOk && badClues.length === 0 && internalWallErrors === 0;
        return {
            solved,
            errorCount: badClues.length + internalWallErrors,
            validRegions,
            totalRegions,
            badClues,
            okClues,
            completeRegionCells,
        };
    }
    Palisade.validate = validate;
    function getHint(puzzle, marks) {
        const eCount = totalEdgeCount(puzzle.width, puzzle.height);
        for (let e = 0; e < eCount; e++) {
            if (marks[e] === 1 && puzzle.solutionWalls[e] === 0)
                return { edge: e, wall: false };
        }
        for (let e = 0; e < eCount; e++) {
            if (puzzle.solutionWalls[e] === 1 && marks[e] !== 1)
                return { edge: e, wall: true };
        }
        return null;
    }
    Palisade.getHint = getHint;
})(Palisade || (Palisade = {}));

// --- src/palisade-ui.ts ---
"use strict";
const palisadeGame = () => {
    const SAVE_KEY = 'puzzle.palisade.v1';
    let puzzle = Palisade.generate('easy');
    let marks = new Array(Palisade.totalEdgeCount(puzzle.width, puzzle.height)).fill(0);
    let history = [];
    let elapsed = 0;
    let hintEdge = -1;
    let hintTimer = 0;
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.marks) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Palisade.generate(diff, raw.seed);
        const eCount = Palisade.totalEdgeCount(p.width, p.height);
        if (raw.marks.length !== eCount)
            return false;
        puzzle = p;
        marks = raw.marks.map(v => (v === 1 || v === 2 ? v : 0));
        history = [];
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintEdge = -1;
        return true;
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, marks, elapsed });
    }
    function layout(w, h) {
        const pad = 18;
        const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
        const bw = cell * puzzle.width;
        const bh = cell * puzzle.height;
        const ox = Math.floor((w - bw) / 2);
        const oy = Math.floor((h - bh) / 2);
        return { cell, bw, bh, ox, oy };
    }
    function edgeAt(x, y, w, h) {
        const { cell, ox, oy } = layout(w, h);
        const gx = (x - ox) / cell;
        const gy = (y - oy) / cell;
        if (gx < -0.2 || gx > puzzle.width + 0.2 || gy < -0.2 || gy > puzzle.height + 0.2)
            return -1;
        const thr = 0.28;
        const nr = Math.round(gy);
        const nc = Math.round(gx);
        const distH = Math.abs(gy - nr);
        const distV = Math.abs(gx - nc);
        if (distH < distV && distH < thr && nr >= 1 && nr <= puzzle.height - 1) {
            const c = Math.floor(gx);
            if (c >= 0 && c < puzzle.width)
                return Palisade.hEdgeIndex(puzzle.width, nr - 1, c);
        }
        else if (distV <= distH && distV < thr && nc >= 1 && nc <= puzzle.width - 1) {
            const r = Math.floor(gy);
            if (r >= 0 && r < puzzle.height)
                return Palisade.vEdgeIndex(puzzle.width, puzzle.height, r, nc - 1);
        }
        return -1;
    }
    const controller = {
        id: 'palisade',
        title: tx => tx.palisadeTitle,
        intro: tx => tx.palisadeIntro,
        rules: tx => [tx.palisadeRules1, tx.palisadeRules2, tx.palisadeRules3],
        modeLabels: tx => [tx.palisadeModeA, tx.palisadeModeB],
        preview: () => puzzleShell.svgPreview(`
      <rect x="10" y="10" width="100" height="100" rx="8" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.6"/>
      <g stroke="var(--line)" stroke-width="1.2">
        <line x1="35" y1="10" x2="35" y2="110"/><line x1="60" y1="10" x2="60" y2="110"/><line x1="85" y1="10" x2="85" y2="110"/>
        <line x1="10" y1="35" x2="110" y2="35"/><line x1="10" y1="60" x2="110" y2="60"/><line x1="10" y1="85" x2="110" y2="85"/>
      </g>
      <path d="M60 10V60H10 M60 60H110 M60 60V110" fill="none" stroke="var(--accent)" stroke-width="3.6" stroke-linecap="round"/>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="var(--ink)">
        <text x="22" y="28">2</text><text x="97" y="53">2</text>
        <text x="47" y="78">2</text><text x="72" y="103">2</text>
      </g>
    `),
        resumable: () => {
            if (loadSave())
                return true;
            puzzle = Palisade.generate('easy');
            marks = new Array(Palisade.totalEdgeCount(puzzle.width, puzzle.height)).fill(0);
            return false;
        },
        getInfo: tx => {
            const v = Palisade.validate(puzzle, marks);
            return {
                statLabel: tx.palisadeStat,
                statValue: `${v.validRegions}/${v.totalRegions}`,
                errorCount: v.errorCount,
                progressDone: v.validRegions,
                progressTotal: Math.max(1, v.totalRegions),
                title: v.solved ? tx.won : tx.palisadeReady.replace('{k}', String(puzzle.regionSize)),
                subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.palisadeSub,
                won: v.solved,
                canUndo: history.length > 0,
                difficulty: puzzle.difficulty,
                seed: puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            puzzle = Palisade.generate(diff, seed);
            marks = new Array(Palisade.totalEdgeCount(puzzle.width, puzzle.height)).fill(0);
            history = [];
            elapsed = 0;
            hintEdge = -1;
            persist();
        },
        reset: () => {
            if (marks.every(m => m === 0))
                return;
            history.push(marks.slice());
            marks = new Array(Palisade.totalEdgeCount(puzzle.width, puzzle.height)).fill(0);
            hintEdge = -1;
            persist();
        },
        undo: () => {
            const prev = history.pop();
            if (!prev)
                return false;
            marks = prev;
            hintEdge = -1;
            persist();
            return true;
        },
        hint: tx => {
            const h = Palisade.getHint(puzzle, marks);
            if (!h)
                return null;
            hintEdge = h.edge;
            hintTimer = performance.now() + 2600;
            return h.wall ? tx.palisadeHintAdd : tx.palisadeHintRemove;
        },
        onPointerDown: (x, y, button, altMode, w, h) => {
            const e = edgeAt(x, y, w, h);
            if (e < 0)
                return false;
            const isOpen = button === 2 || (button === 0 && altMode);
            const target = isOpen ? 2 : 1;
            history.push(marks.slice());
            if (history.length > 200)
                history.shift();
            marks[e] = marks[e] === target ? 0 : target;
            hintEdge = -1;
            persist();
            return true;
        },
        draw: (ctx, w, h, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(w, h);
            const v = Palisade.validate(puzzle, marks);
            const badClues = new Set(v.badClues);
            const okClues = new Set(v.okClues);
            const compCells = new Set(v.completeRegionCells);
            ctx.fillStyle = colors.surface;
            ctx.fillRect(ox, oy, bw, bh);
            // Highlight complete equal-size regions softly
            for (let i = 0; i < puzzle.width * puzzle.height; i++) {
                const r = Math.floor(i / puzzle.width);
                const c = i % puzzle.width;
                const x = ox + c * cell;
                const y = oy + r * cell;
                if (compCells.has(i)) {
                    ctx.fillStyle = colors.dark ? 'rgba(52,211,153,0.12)' : 'rgba(16,185,129,0.10)';
                    ctx.fillRect(x, y, cell, cell);
                }
                const clue = puzzle.clues[i];
                if (clue >= 0) {
                    ctx.fillStyle = badClues.has(i)
                        ? '#ef4444'
                        : okClues.has(i)
                            ? (colors.dark ? '#34d399' : '#15803d')
                            : colors.ink;
                    ctx.font = `700 ${Math.round(cell * 0.44)}px system-ui, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(String(clue), x + cell / 2, y + cell / 2 + 1);
                }
            }
            // Dashed faint interior grid
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            for (let r = 1; r < puzzle.height; r++) {
                ctx.beginPath();
                ctx.moveTo(ox, oy + r * cell);
                ctx.lineTo(ox + bw, oy + r * cell);
                ctx.stroke();
            }
            for (let c = 1; c < puzzle.width; c++) {
                ctx.beginPath();
                ctx.moveTo(ox + c * cell, oy);
                ctx.lineTo(ox + c * cell, oy + bh);
                ctx.stroke();
            }
            ctx.setLineDash([]);
            // Interior walls & open marks
            const hc = Palisade.hEdgeCount(puzzle.width, puzzle.height);
            const eCount = Palisade.totalEdgeCount(puzzle.width, puzzle.height);
            for (let e = 0; e < eCount; e++) {
                let x1, y1, x2, y2;
                if (e < hc) {
                    const r = Math.floor(e / puzzle.width);
                    const c = e % puzzle.width;
                    x1 = ox + c * cell;
                    y1 = oy + (r + 1) * cell;
                    x2 = ox + (c + 1) * cell;
                    y2 = y1;
                }
                else {
                    const ve = e - hc;
                    const r = Math.floor(ve / (puzzle.width - 1));
                    const c = ve % (puzzle.width - 1);
                    x1 = ox + (c + 1) * cell;
                    y1 = oy + r * cell;
                    x2 = x1;
                    y2 = oy + (r + 1) * cell;
                }
                if (marks[e] === 1) {
                    ctx.strokeStyle = colors.accent;
                    ctx.lineWidth = Math.max(3.5, cell * 0.08);
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
                else if (marks[e] === 2) {
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2;
                    const s = Math.max(3, cell * 0.08);
                    ctx.strokeStyle = colors.muted;
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.moveTo(mx - s, my - s);
                    ctx.lineTo(mx + s, my + s);
                    ctx.moveTo(mx + s, my - s);
                    ctx.lineTo(mx - s, my + s);
                    ctx.stroke();
                }
                if (e === hintEdge && now < hintTimer) {
                    ctx.strokeStyle = '#f59e0b';
                    ctx.lineWidth = 5;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
            }
            // Outer border wall
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 3;
            ctx.strokeRect(ox, oy, bw, bh);
        },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    };
    return puzzleShell.register(controller);
};
registerBundle('palisade', () => [palisadeGame()]);
