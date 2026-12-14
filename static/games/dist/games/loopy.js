"use strict";
// --- src/loopy.ts ---
"use strict";
var Loopy;
(function (Loopy) {
    Loopy.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 5, h: 5, keepRatio: 0.56 },
        medium: { w: 7, h: 7, keepRatio: 0.48 },
        hard: { w: 9, h: 9, keepRatio: 0.44 },
    };
    function hEdgeCount(w, h) {
        return w * (h + 1);
    }
    Loopy.hEdgeCount = hEdgeCount;
    function vEdgeCount(w, h) {
        return (w + 1) * h;
    }
    Loopy.vEdgeCount = vEdgeCount;
    function totalEdgeCount(w, h) {
        return hEdgeCount(w, h) + vEdgeCount(w, h);
    }
    Loopy.totalEdgeCount = totalEdgeCount;
    function hEdgeId(w, r, c) {
        return r * w + c;
    }
    Loopy.hEdgeId = hEdgeId;
    function vEdgeId(w, h, r, c) {
        return w * (h + 1) + r * (w + 1) + c;
    }
    Loopy.vEdgeId = vEdgeId;
    function cellEdges(w, h, r, c) {
        return [
            hEdgeId(w, r, c), // top
            hEdgeId(w, r + 1, c), // bottom
            vEdgeId(w, h, r, c), // left
            vEdgeId(w, h, r, c + 1), // right
        ];
    }
    Loopy.cellEdges = cellEdges;
    function edgeEndpoints(w, h, edge) {
        const hc = hEdgeCount(w, h);
        const vw = w + 1;
        if (edge < hc) {
            const r = Math.floor(edge / w);
            const c = edge % w;
            return [r * vw + c, r * vw + c + 1];
        }
        const idx = edge - hc;
        const r = Math.floor(idx / vw);
        const c = idx % vw;
        return [r * vw + c, (r + 1) * vw + c];
    }
    Loopy.edgeEndpoints = edgeEndpoints;
    function buildTopology(w, h) {
        const edgeCount = totalEdgeCount(w, h);
        const vw = w + 1;
        const vh = h + 1;
        const vertexCount = vw * vh;
        const vertexEdges = Array.from({ length: vertexCount }, () => []);
        const endpoints = new Array(edgeCount);
        for (let e = 0; e < edgeCount; e++) {
            const [u, v] = edgeEndpoints(w, h, e);
            endpoints[e] = [u, v];
            vertexEdges[u].push(e);
            vertexEdges[v].push(e);
        }
        const cellEdgeList = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                cellEdgeList.push(cellEdges(w, h, r, c));
            }
        }
        return { edgeCount, vertexCount, vertexEdges, cellEdgeList, endpoints };
    }
    function isSingleClosedLoop(w, h, onEdges) {
        const topo = buildTopology(w, h);
        const deg = new Int8Array(topo.vertexCount);
        let edgeTotal = 0;
        let startV = -1;
        for (let e = 0; e < topo.edgeCount; e++) {
            if (!onEdges[e])
                continue;
            edgeTotal++;
            const [u, v] = topo.endpoints[e];
            deg[u] = deg[u] + 1;
            deg[v] = deg[v] + 1;
            if (startV < 0)
                startV = u;
        }
        if (edgeTotal < 4)
            return false;
        let activeVertices = 0;
        for (let v = 0; v < topo.vertexCount; v++) {
            if (deg[v] !== 0 && deg[v] !== 2)
                return false;
            if (deg[v] === 2)
                activeVertices++;
        }
        // Traverse from startV and confirm all active vertices are visited
        const visited = new Uint8Array(topo.vertexCount);
        const stack = [startV];
        visited[startV] = 1;
        let count = 0;
        while (stack.length > 0) {
            const cur = stack.pop();
            count++;
            for (const e of topo.vertexEdges[cur]) {
                if (!onEdges[e])
                    continue;
                const [u, v] = topo.endpoints[e];
                const next = u === cur ? v : u;
                if (!visited[next]) {
                    visited[next] = 1;
                    stack.push(next);
                }
            }
        }
        return count === activeVertices;
    }
    Loopy.isSingleClosedLoop = isSingleClosedLoop;
    function countSolutions(w, h, clues, limit = 2, nodeLimit = 22000) {
        const topo = buildTopology(w, h);
        const state = new Int8Array(topo.edgeCount); // 0 unknown, 1 on, -1 off
        const trail = [];
        const clueCells = [];
        for (let i = 0; i < clues.length; i++)
            if (clues[i] !== -1)
                clueCells.push(i);
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function assign(e, val) {
            const cur = state[e];
            if (cur === val)
                return true;
            if (cur !== 0)
                return false;
            trail.push(e);
            state[e] = val;
            return true;
        }
        function undo(mark) {
            while (trail.length > mark)
                state[trail.pop()] = 0;
        }
        function checkSubLoops() {
            const visited = new Uint8Array(topo.vertexCount);
            let loopCount = 0;
            let totalOn = 0;
            let loopOn = 0;
            for (let e = 0; e < topo.edgeCount; e++)
                if (state[e] === 1)
                    totalOn++;
            if (totalOn === 0)
                return 'ok';
            for (let v = 0; v < topo.vertexCount; v++) {
                if (visited[v])
                    continue;
                let deg = 0;
                for (const e of topo.vertexEdges[v])
                    if (state[e] === 1)
                        deg++;
                if (deg === 0)
                    continue;
                // BFS component of ON edges
                const queue = [v];
                visited[v] = 1;
                let allDeg2 = true;
                let compEdges2 = 0;
                for (let qi = 0; qi < queue.length; qi++) {
                    const cur = queue[qi];
                    let d = 0;
                    for (const e of topo.vertexEdges[cur]) {
                        if (state[e] !== 1)
                            continue;
                        d++;
                        const [a, b] = topo.endpoints[e];
                        const next = a === cur ? b : a;
                        if (!visited[next]) {
                            visited[next] = 1;
                            queue.push(next);
                        }
                    }
                    compEdges2 += d;
                    if (d !== 2)
                        allDeg2 = false;
                }
                if (allDeg2) {
                    loopCount++;
                    loopOn += compEdges2 / 2;
                }
            }
            if (loopCount === 0)
                return 'ok';
            if (loopCount > 1)
                return 'bad';
            if (loopOn < totalOn)
                return 'bad';
            // Single closed loop covers all currently ON edges. Check if every clue is already satisfied!
            for (let i = 0; i < clueCells.length; i++) {
                const ci = clueCells[i];
                let on = 0;
                for (const e of topo.cellEdgeList[ci])
                    if (state[e] === 1)
                        on++;
                if (on !== clues[ci])
                    return 'bad';
            }
            return 'complete';
        }
        function propagate() {
            let changed = true;
            while (changed) {
                changed = false;
                // Cell clues
                for (let i = 0; i < clueCells.length; i++) {
                    const ci = clueCells[i];
                    const req = clues[ci];
                    const edges = topo.cellEdgeList[ci];
                    let on = 0;
                    let unk = 0;
                    for (let j = 0; j < 4; j++) {
                        const st = state[edges[j]];
                        if (st === 1)
                            on++;
                        else if (st === 0)
                            unk++;
                    }
                    if (on > req || on + unk < req)
                        return 'bad';
                    if (unk > 0 && on === req) {
                        for (let j = 0; j < 4; j++) {
                            if (state[edges[j]] === 0) {
                                if (!assign(edges[j], -1))
                                    return 'bad';
                                changed = true;
                            }
                        }
                    }
                    else if (unk > 0 && on + unk === req) {
                        for (let j = 0; j < 4; j++) {
                            if (state[edges[j]] === 0) {
                                if (!assign(edges[j], 1))
                                    return 'bad';
                                changed = true;
                            }
                        }
                    }
                }
                // Vertex degree constraints
                for (let v = 0; v < topo.vertexCount; v++) {
                    const edges = topo.vertexEdges[v];
                    let on = 0;
                    let unk = 0;
                    let lastUnk = -1;
                    for (let j = 0; j < edges.length; j++) {
                        const e = edges[j];
                        const st = state[e];
                        if (st === 1)
                            on++;
                        else if (st === 0) {
                            unk++;
                            lastUnk = e;
                        }
                    }
                    if (on > 2)
                        return 'bad';
                    if (on === 1 && unk === 0)
                        return 'bad';
                    if (on === 2 && unk > 0) {
                        for (let j = 0; j < edges.length; j++) {
                            const e = edges[j];
                            if (state[e] === 0) {
                                if (!assign(e, -1))
                                    return 'bad';
                                changed = true;
                            }
                        }
                    }
                    else if (on === 1 && unk === 1) {
                        if (!assign(lastUnk, 1))
                            return 'bad';
                        changed = true;
                    }
                    else if (on === 0 && unk === 1) {
                        if (!assign(lastUnk, -1))
                            return 'bad';
                        changed = true;
                    }
                }
            }
            return checkSubLoops();
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            const mark = trail.length;
            const status = propagate();
            if (status === 'bad') {
                undo(mark);
                return;
            }
            if (status === 'complete') {
                solutions++;
                if (!firstSol) {
                    firstSol = new Array(topo.edgeCount).fill(false);
                    for (let e = 0; e < topo.edgeCount; e++)
                        if (state[e] === 1)
                            firstSol[e] = true;
                }
                undo(mark);
                return;
            }
            // Choose an unknown edge touching an active vertex or tight clue cell
            let pick = -1;
            for (let v = 0; v < topo.vertexCount; v++) {
                const edges = topo.vertexEdges[v];
                let on = 0;
                let firstUnk = -1;
                for (let j = 0; j < edges.length; j++) {
                    const e = edges[j];
                    if (state[e] === 1)
                        on++;
                    else if (state[e] === 0 && firstUnk < 0)
                        firstUnk = e;
                }
                if (on === 1 && firstUnk >= 0) {
                    pick = firstUnk;
                    break;
                }
            }
            if (pick < 0) {
                let bestUnk = 5;
                for (let i = 0; i < clueCells.length; i++) {
                    const ci = clueCells[i];
                    const edges = topo.cellEdgeList[ci];
                    let unk = 0;
                    let firstUnk = -1;
                    for (let j = 0; j < 4; j++) {
                        if (state[edges[j]] === 0) {
                            if (firstUnk < 0)
                                firstUnk = edges[j];
                            unk++;
                        }
                    }
                    if (unk > 0 && unk < bestUnk) {
                        bestUnk = unk;
                        pick = firstUnk;
                    }
                }
            }
            if (pick < 0) {
                for (let e = 0; e < topo.edgeCount; e++) {
                    if (state[e] === 0) {
                        pick = e;
                        break;
                    }
                }
            }
            if (pick < 0) {
                undo(mark);
                return;
            }
            const m1 = trail.length;
            if (assign(pick, 1))
                search();
            undo(m1);
            if (solutions < limit && nodes < nodeLimit) {
                const m2 = trail.length;
                if (assign(pick, -1))
                    search();
                undo(m2);
            }
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Loopy.countSolutions = countSolutions;
    function isSimplyConnected(w, h, inside) {
        const n = w * h;
        let inCount = 0;
        let startIn = -1;
        for (let i = 0; i < n; i++) {
            if (inside[i]) {
                inCount++;
                if (startIn < 0)
                    startIn = i;
            }
        }
        if (inCount < 2)
            return false;
        // 1. Inside 4-connected
        const visIn = new Uint8Array(n);
        const qIn = [startIn];
        visIn[startIn] = 1;
        for (let qi = 0; qi < qIn.length; qi++) {
            const cur = qIn[qi];
            const r = Math.floor(cur / w);
            const c = cur % w;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                    const ni = nr * w + nc;
                    if (inside[ni] && !visIn[ni]) {
                        visIn[ni] = 1;
                        qIn.push(ni);
                    }
                }
            }
        }
        if (qIn.length !== inCount)
            return false;
        // 2. Outside (with 1-cell border padding) 4-connected
        const pw = w + 2;
        const ph = h + 2;
        const visOut = new Uint8Array(pw * ph);
        const qOut = [0];
        visOut[0] = 1;
        for (let qi = 0; qi < qOut.length; qi++) {
            const cur = qOut[qi];
            const r = Math.floor(cur / pw);
            const c = cur % pw;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < ph && nc >= 0 && nc < pw) {
                    const pi = nr * pw + nc;
                    if (visOut[pi])
                        continue;
                    const isIn = nr >= 1 && nr <= h && nc >= 1 && nc <= w && inside[(nr - 1) * w + (nc - 1)];
                    if (!isIn) {
                        visOut[pi] = 1;
                        qOut.push(pi);
                    }
                }
            }
        }
        if (qOut.length !== pw * ph - inCount)
            return false;
        // 3. No checkerboard pinch (2x2 diagonal touch)
        for (let r = 0; r < h - 1; r++) {
            for (let c = 0; c < w - 1; c++) {
                const a = inside[r * w + c];
                const b = inside[r * w + c + 1];
                const d = inside[(r + 1) * w + c];
                const e = inside[(r + 1) * w + c + 1];
                if ((a && e && !b && !d) || (!a && !e && b && d))
                    return false;
            }
        }
        return true;
    }
    function boundaryFromInside(w, h, inside) {
        const edges = new Array(totalEdgeCount(w, h)).fill(false);
        // Horizontal edges
        for (let r = 0; r <= h; r++) {
            for (let c = 0; c < w; c++) {
                const above = r > 0 ? inside[(r - 1) * w + c] : false;
                const below = r < h ? inside[r * w + c] : false;
                if (above !== below)
                    edges[hEdgeId(w, r, c)] = true;
            }
        }
        // Vertical edges
        for (let r = 0; r < h; r++) {
            for (let c = 0; c <= w; c++) {
                const left = c > 0 ? inside[r * w + (c - 1)] : false;
                const right = c < w ? inside[r * w + c] : false;
                if (left !== right)
                    edges[vEdgeId(w, h, r, c)] = true;
            }
        }
        return edges;
    }
    function buildLoopCandidate(w, h, keepRatio, rng) {
        const n = w * h;
        const inside = new Array(n).fill(false);
        const startR = PuzzleCore.randInt(rng, 1, Math.max(1, h - 2));
        const startC = PuzzleCore.randInt(rng, 1, Math.max(1, w - 2));
        inside[startR * w + startC] = true;
        const targetCells = Math.floor(n * (0.42 + rng() * 0.22));
        const steps = n * 4;
        let count = 1;
        for (let s = 0; s < steps && count < targetCells; s++) {
            // Gather candidate frontier cells
            const cands = [];
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const idx = r * w + c;
                    if (inside[idx])
                        continue;
                    let adj = false;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && inside[nr * w + nc]) {
                            adj = true;
                            break;
                        }
                    }
                    if (adj)
                        cands.push(idx);
                }
            }
            if (cands.length === 0)
                break;
            PuzzleCore.shuffle(cands, rng);
            let added = false;
            for (const idx of cands) {
                inside[idx] = true;
                if (isSimplyConnected(w, h, inside)) {
                    count++;
                    added = true;
                    break;
                }
                inside[idx] = false;
            }
            if (!added)
                break;
        }
        const solution = boundaryFromInside(w, h, inside);
        if (!isSingleClosedLoop(w, h, solution))
            return null;
        const clues = new Array(n).fill(-1);
        const order = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                const es = cellEdges(w, h, r, c);
                let cnt = 0;
                for (const e of es)
                    if (solution[e])
                        cnt++;
                clues[idx] = cnt;
                order.push(idx);
            }
        }
        // Verify full clue board is unique
        if (countSolutions(w, h, clues, 2, 12000).count !== 1)
            return null;
        // Prune clues while maintaining uniqueness
        PuzzleCore.shuffle(order, rng);
        const minKeep = Math.max(4, Math.floor(n * keepRatio));
        let kept = n;
        for (const idx of order) {
            if (kept <= minKeep)
                break;
            const saved = clues[idx];
            clues[idx] = -1;
            const res = countSolutions(w, h, clues, 2, 7000);
            if (res.count === 1) {
                kept--;
            }
            else {
                clues[idx] = saved;
            }
        }
        return { clues, solution };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const rng = PuzzleCore.createRng(`loopy:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 40; attempt++) {
            const built = buildLoopCandidate(cfg.w, cfg.h, cfg.keepRatio, rng);
            if (built) {
                return {
                    width: cfg.w,
                    height: cfg.h,
                    difficulty,
                    seed,
                    clues: built.clues,
                    solution: built.solution,
                };
            }
        }
        // Fallback: deterministic simple rectangle loop
        const inside = new Array(cfg.w * cfg.h).fill(false);
        for (let r = 1; r < cfg.h - 1; r++) {
            for (let c = 1; c < cfg.w - 1; c++)
                inside[r * cfg.w + c] = true;
        }
        const solution = boundaryFromInside(cfg.w, cfg.h, inside);
        const clues = new Array(cfg.w * cfg.h).fill(-1);
        for (let r = 0; r < cfg.h; r++) {
            for (let c = 0; c < cfg.w; c++) {
                let cnt = 0;
                for (const e of cellEdges(cfg.w, cfg.h, r, c))
                    if (solution[e])
                        cnt++;
                clues[r * cfg.w + c] = cnt;
            }
        }
        return { width: cfg.w, height: cfg.h, difficulty, seed, clues, solution };
    }
    Loopy.generate = generate;
    function evaluate(puzzle, edges) {
        const { width: w, height: h, clues, solution } = puzzle;
        const topo = buildTopology(w, h);
        const clueState = new Array(w * h).fill(-1);
        const vertexError = new Array(topo.vertexCount).fill(false);
        let lineCount = 0;
        let targetLines = 0;
        const onMask = new Array(topo.edgeCount).fill(false);
        for (let e = 0; e < topo.edgeCount; e++) {
            if (edges[e] === 1) {
                lineCount++;
                onMask[e] = true;
            }
            if (solution[e])
                targetLines++;
        }
        let errorCount = 0;
        for (let v = 0; v < topo.vertexCount; v++) {
            let deg = 0;
            let unk = 0;
            for (const e of topo.vertexEdges[v]) {
                if (edges[e] === 1)
                    deg++;
                else if (edges[e] === 0)
                    unk++;
            }
            if (deg > 2 || (deg === 1 && unk === 0)) {
                vertexError[v] = true;
                errorCount++;
            }
        }
        let cluesOk = true;
        for (let i = 0; i < clues.length; i++) {
            const req = clues[i];
            if (req === -1)
                continue;
            let on = 0;
            let unk = 0;
            for (const e of topo.cellEdgeList[i]) {
                if (edges[e] === 1)
                    on++;
                else if (edges[e] === 0)
                    unk++;
            }
            if (on > req || on + unk < req) {
                clueState[i] = 2;
                cluesOk = false;
                errorCount++;
            }
            else if (on === req) {
                clueState[i] = 1;
            }
            else {
                clueState[i] = 0;
                cluesOk = false;
            }
        }
        const singleLoop = errorCount === 0 && isSingleClosedLoop(w, h, onMask);
        const solved = singleLoop && cluesOk;
        return { clueState, vertexError, lineCount, targetLines, errorCount, singleLoop, solved };
    }
    Loopy.evaluate = evaluate;
    class Game {
        puzzle;
        edges;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.edges = new Array(totalEdgeCount(this.puzzle.width, this.puzzle.height)).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.edges);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setEdge(edge, next) {
            if (edge < 0 || edge >= this.edges.length)
                return false;
            const prev = this.edges[edge];
            if (prev === next)
                return false;
            this.edges[edge] = next;
            this.history.push({ edge, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleLine(edge) {
            if (edge < 0 || edge >= this.edges.length)
                return false;
            return this.setEdge(edge, this.edges[edge] === 1 ? 0 : 1);
        }
        toggleCross(edge) {
            if (edge < 0 || edge >= this.edges.length)
                return false;
            return this.setEdge(edge, this.edges[edge] === 2 ? 0 : 2);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.edges[step.edge] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.edges.fill(0);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            // 1. Remove wrong line
            for (let e = 0; e < this.edges.length; e++) {
                if (this.edges[e] === 1 && !sol[e])
                    return { edge: e, action: 'remove' };
            }
            // 2. Add missing line (prefer near unsatisfied clue)
            const st = this.status;
            for (let r = 0; r < this.puzzle.height; r++) {
                for (let c = 0; c < this.puzzle.width; c++) {
                    const ci = r * this.puzzle.width + c;
                    if (this.puzzle.clues[ci] >= 0 && st.clueState[ci] !== 1) {
                        for (const e of cellEdges(this.puzzle.width, this.puzzle.height, r, c)) {
                            if (sol[e] && this.edges[e] !== 1)
                                return { edge: e, action: 'line' };
                        }
                    }
                }
            }
            for (let e = 0; e < this.edges.length; e++) {
                if (sol[e] && this.edges[e] !== 1)
                    return { edge: e, action: 'line' };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                edges: this.edges.slice(),
                history: this.history.slice(-250),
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
            if (!Array.isArray(obj.edges))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.edges.length !== game.edges.length)
                return null;
            for (let i = 0; i < obj.edges.length; i++) {
                const m = obj.edges[i];
                if (m !== 0 && m !== 1 && m !== 2)
                    return null;
                game.edges[i] = m;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.edge === 'number' && h.edge >= 0 && h.edge < game.edges.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ edge: h.edge, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.edges.some(m => m !== 0) || game.history.length > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    Loopy.Game = Game;
})(Loopy || (Loopy = {}));

// --- src/loopy-ui.ts ---
"use strict";
function loopyGame() {
    const storageKey = 'puzzle.loopy.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Loopy.Game.restore(savedObj.game) : null;
    let game = restored ?? new Loopy.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverEdge = -1;
    let hintEdge = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 22;
        const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
        const bw = cell * game.puzzle.width;
        const bh = cell * game.puzzle.height;
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bh) / 2);
        return { cell, bw, bh, ox, oy };
    }
    function edgeSegment(edge, cell, ox, oy) {
        const { width: w, height: h } = game.puzzle;
        const hc = Loopy.hEdgeCount(w, h);
        if (edge < hc) {
            const r = Math.floor(edge / w);
            const c = edge % w;
            return [ox + c * cell, oy + r * cell, ox + (c + 1) * cell, oy + r * cell];
        }
        const idx = edge - hc;
        const vw = w + 1;
        const r = Math.floor(idx / vw);
        const c = idx % vw;
        return [ox + c * cell, oy + r * cell, ox + c * cell, oy + (r + 1) * cell];
    }
    function hitEdge(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const { width: w, height: h } = game.puzzle;
        const total = Loopy.totalEdgeCount(w, h);
        const maxDist = Math.max(12, cell * 0.34);
        let best = -1;
        let bestD = maxDist;
        for (let e = 0; e < total; e++) {
            const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
            // Distance to segment interior (avoid picking corner ambiguity)
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len2 = dx * dx + dy * dy;
            const t = Math.max(0.12, Math.min(0.88, ((x - x1) * dx + (y - y1) * dy) / len2));
            const px = x1 + t * dx;
            const py = y1 + t * dy;
            const d = Math.hypot(x - px, y - py);
            if (d < bestD) {
                bestD = d;
                best = e;
            }
        }
        return best;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <path d="M20 20h80v80H20z M46.7 20v80 M73.3 20v80 M20 46.7h80 M20 73.3h80" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="2 3" fill="none"/>
      <path d="M20 20 L73.3 20 L73.3 46.7 L100 46.7 L100 100 L46.7 100 L46.7 73.3 L20 73.3 Z" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
      <text x="33.3" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="60" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="86.7" y="66" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="60" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
      <text x="86.7" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--muted)">1</text>
      <g fill="var(--ink)">
        <circle cx="20" cy="20" r="3"/><circle cx="46.7" cy="20" r="3"/><circle cx="73.3" cy="20" r="3"/><circle cx="100" cy="20" r="3"/>
        <circle cx="20" cy="46.7" r="3"/><circle cx="46.7" cy="46.7" r="3"/><circle cx="73.3" cy="46.7" r="3"/><circle cx="100" cy="46.7" r="3"/>
        <circle cx="20" cy="73.3" r="3"/><circle cx="46.7" cy="73.3" r="3"/><circle cx="73.3" cy="73.3" r="3"/><circle cx="100" cy="73.3" r="3"/>
        <circle cx="20" cy="100" r="3"/><circle cx="46.7" cy="100" r="3"/><circle cx="73.3" cy="100" r="3"/><circle cx="100" cy="100" r="3"/>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'loopy',
        title: tx => tx.loopyTitle,
        intro: tx => tx.loopyIntro,
        rules: tx => [tx.loopyRules1, tx.loopyRules2, tx.loopyRules3],
        modeLabels: tx => [tx.loopyModeA, tx.loopyModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.loopyStat,
                statValue: `${st.lineCount}/${st.targetLines}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.lineCount, st.targetLines),
                progressTotal: st.targetLines,
                title: tx.loopyReady,
                subtitle: tx.loopySub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Loopy.Game(diff, seed);
            hintEdge = -1;
        },
        reset: () => {
            game.reset();
            hintEdge = -1;
        },
        undo: () => {
            hintEdge = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintEdge = h.edge;
            hintAt = performance.now();
            return h.action === 'remove'
                ? tx.loopyHintRemove
                : h.action === 'line'
                    ? tx.loopyHintLine
                    : tx.loopyHintCross;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, ox, oy } = layout(width, height);
            const { width: w, height: h, clues } = game.puzzle;
            const st = game.status;
            const total = Loopy.totalEdgeCount(w, h);
            // Subtle dashed base grid
            ctx.save();
            ctx.strokeStyle = colors.line;
            ctx.globalAlpha = colors.dark ? 0.38 : 0.55;
            ctx.lineWidth = 1.2;
            ctx.setLineDash([3, 4]);
            ctx.beginPath();
            for (let e = 0; e < total; e++) {
                if (game.edges[e] !== 0)
                    continue;
                const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
            }
            ctx.stroke();
            ctx.restore();
            // Hovered edge preview
            if (hoverEdge >= 0 && !game.won) {
                const [x1, y1, x2, y2] = edgeSegment(hoverEdge, cell, ox, oy);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.35;
                ctx.lineWidth = Math.max(6, cell * 0.16);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Drawn loop lines & crosses
            ctx.lineCap = 'round';
            for (let e = 0; e < total; e++) {
                const mark = game.edges[e];
                if (mark === 0)
                    continue;
                const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
                if (mark === 1) {
                    ctx.strokeStyle = game.won ? '#10b981' : colors.accent;
                    ctx.lineWidth = Math.max(3.6, cell * 0.11);
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
                else if (mark === 2) {
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2;
                    const r = Math.max(3.2, cell * 0.1);
                    ctx.strokeStyle = colors.muted;
                    ctx.globalAlpha = 0.7;
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.moveTo(mx - r, my - r);
                    ctx.lineTo(mx + r, my + r);
                    ctx.moveTo(mx + r, my - r);
                    ctx.lineTo(mx - r, my + r);
                    ctx.stroke();
                    ctx.globalAlpha = 1;
                }
            }
            // Hint pulse edge
            if (hintEdge >= 0 && now - hintAt < 6000) {
                const [x1, y1, x2, y2] = edgeSegment(hintEdge, cell, ox, oy);
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = Math.max(5, cell * 0.14) + pulse * 3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Cell clues: bright by default, dimmed once satisfied, red on error
            ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const ci = r * w + c;
                    const clue = clues[ci];
                    if (clue === -1)
                        continue;
                    const cs = st.clueState[ci];
                    ctx.fillStyle = cs === 2 ? '#ef4444' : cs === 1 ? colors.muted : colors.ink;
                    ctx.globalAlpha = cs === 1 ? 0.36 : 1;
                    ctx.fillText(String(clue), ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1);
                }
            }
            ctx.globalAlpha = 1;
            // Grid dots (vertices)
            const vw = w + 1;
            const dotR = Math.max(2.8, cell * 0.08);
            for (let r = 0; r <= h; r++) {
                for (let c = 0; c <= w; c++) {
                    const vi = r * vw + c;
                    const err = st.vertexError[vi];
                    ctx.fillStyle = err ? '#ef4444' : colors.ink;
                    ctx.beginPath();
                    ctx.arc(ox + c * cell, oy + r * cell, err ? dotR * 1.45 : dotR, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const e = hitEdge(x, y, width, height);
            if (e < 0)
                return false;
            hintEdge = -1;
            const useCross = button === 2 || altMode;
            return useCross ? game.toggleCross(e) : game.toggleLine(e);
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            hoverEdge = hitEdge(x, y, width, height);
            return false;
        },
        onPointerLeave: () => { hoverEdge = -1; },
        clearTransient: () => { hoverEdge = -1; hintEdge = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('loopy', () => [loopyGame()]);
