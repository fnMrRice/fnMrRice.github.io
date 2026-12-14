"use strict";
// --- src/tents.ts ---
"use strict";
var Tents;
(function (Tents) {
    Tents.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 6, h: 6, targetRatio: 0.22 },
        medium: { w: 8, h: 8, targetRatio: 0.21 },
        hard: { w: 10, h: 10, targetRatio: 0.20 },
    };
    function hasPerfectMatching(w, h, treeIds, tentIds) {
        if (treeIds.length !== tentIds.length)
            return false;
        const tentIndex = new Map();
        for (let i = 0; i < tentIds.length; i++)
            tentIndex.set(tentIds[i], i);
        const adj = treeIds.map(tid => {
            const r = Math.floor(tid / w);
            const c = tid % w;
            const list = [];
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                    const ti = tentIndex.get(nr * w + nc);
                    if (ti !== undefined)
                        list.push(ti);
                }
            }
            return list;
        });
        const matchTent = new Int32Array(tentIds.length).fill(-1);
        const seen = new Uint8Array(tentIds.length);
        function dfs(u) {
            const nbs = adj[u];
            for (let i = 0; i < nbs.length; i++) {
                const v = nbs[i];
                if (seen[v])
                    continue;
                seen[v] = 1;
                if (matchTent[v] === -1 || dfs(matchTent[v])) {
                    matchTent[v] = u;
                    return true;
                }
            }
            return false;
        }
        for (let u = 0; u < treeIds.length; u++) {
            seen.fill(0);
            if (!dfs(u))
                return false;
        }
        return true;
    }
    function countSolutions(w, h, trees, rowClues, colClues, limit = 2, nodeLimit = 30000) {
        const n = w * h;
        // state: 0 = unknown, 1 = tent, -1 = grass/tree
        const state = new Int8Array(n);
        const treeIds = [];
        const treeAdj = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (trees[idx]) {
                    state[idx] = -1;
                    treeIds.push(idx);
                    const nbs = [];
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && !trees[nr * w + nc]) {
                            nbs.push(nr * w + nc);
                        }
                    }
                    treeAdj.push(nbs);
                }
                else {
                    // A cell with no orthogonal tree can never hold a tent
                    let hasTree = false;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && trees[nr * w + nc]) {
                            hasTree = true;
                            break;
                        }
                    }
                    if (!hasTree)
                        state[idx] = -1;
                }
            }
        }
        const trailCell = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function assign(idx, val) {
            const cur = state[idx];
            if (cur === val)
                return true;
            if (cur !== 0)
                return false;
            trailCell.push(idx);
            state[idx] = val;
            if (val === 1) {
                const r = Math.floor(idx / w);
                const c = idx % w;
                for (const [dr, dc] of PuzzleCore.DIRS8) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                        const nidx = nr * w + nc;
                        if (state[nidx] === 1)
                            return false;
                        if (state[nidx] === 0) {
                            trailCell.push(nidx);
                            state[nidx] = -1;
                        }
                    }
                }
            }
            return true;
        }
        function undo(mark) {
            while (trailCell.length > mark) {
                state[trailCell.pop()] = 0;
            }
        }
        function propagate() {
            let changed = true;
            while (changed) {
                changed = false;
                // Row constraints
                for (let r = 0; r < h; r++) {
                    let tents = 0;
                    let unk = 0;
                    for (let c = 0; c < w; c++) {
                        const st = state[r * w + c];
                        if (st === 1)
                            tents++;
                        else if (st === 0)
                            unk++;
                    }
                    const req = rowClues[r];
                    if (tents > req || tents + unk < req)
                        return false;
                    if (unk > 0 && tents === req) {
                        for (let c = 0; c < w; c++) {
                            const idx = r * w + c;
                            if (state[idx] === 0) {
                                if (!assign(idx, -1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                    else if (unk > 0 && tents + unk === req) {
                        for (let c = 0; c < w; c++) {
                            const idx = r * w + c;
                            if (state[idx] === 0) {
                                if (!assign(idx, 1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                }
                // Column constraints
                for (let c = 0; c < w; c++) {
                    let tents = 0;
                    let unk = 0;
                    for (let r = 0; r < h; r++) {
                        const st = state[r * w + c];
                        if (st === 1)
                            tents++;
                        else if (st === 0)
                            unk++;
                    }
                    const req = colClues[c];
                    if (tents > req || tents + unk < req)
                        return false;
                    if (unk > 0 && tents === req) {
                        for (let r = 0; r < h; r++) {
                            const idx = r * w + c;
                            if (state[idx] === 0) {
                                if (!assign(idx, -1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                    else if (unk > 0 && tents + unk === req) {
                        for (let r = 0; r < h; r++) {
                            const idx = r * w + c;
                            if (state[idx] === 0) {
                                if (!assign(idx, 1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                }
                // Tree adjacency constraints (every tree needs at least 1 available/placed tent neighbor)
                for (let i = 0; i < treeAdj.length; i++) {
                    const nbs = treeAdj[i];
                    let hasTent = false;
                    let unkCount = 0;
                    let lastUnk = -1;
                    for (let j = 0; j < nbs.length; j++) {
                        const nb = nbs[j];
                        const st = state[nb];
                        if (st === 1)
                            hasTent = true;
                        else if (st === 0) {
                            unkCount++;
                            lastUnk = nb;
                        }
                    }
                    if (!hasTent && unkCount === 0)
                        return false;
                    if (!hasTent && unkCount === 1) {
                        if (!assign(lastUnk, 1))
                            return false;
                        changed = true;
                    }
                }
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            const mark = trailCell.length;
            if (!propagate()) {
                undo(mark);
                return;
            }
            // Pick unknown cell in tightest row/col
            let bestCell = -1;
            let bestScore = 1e9;
            for (let r = 0; r < h; r++) {
                let unk = 0;
                let firstUnk = -1;
                for (let c = 0; c < w; c++) {
                    const idx = r * w + c;
                    if (state[idx] === 0) {
                        if (firstUnk < 0)
                            firstUnk = idx;
                        unk++;
                    }
                }
                if (unk > 0 && unk < bestScore) {
                    bestScore = unk;
                    bestCell = firstUnk;
                }
            }
            if (bestCell < 0) {
                const tentIds = [];
                for (let i = 0; i < n; i++)
                    if (state[i] === 1)
                        tentIds.push(i);
                if (hasPerfectMatching(w, h, treeIds, tentIds)) {
                    solutions++;
                    if (!firstSol) {
                        firstSol = new Array(n).fill(false);
                        for (const tid of tentIds)
                            firstSol[tid] = true;
                    }
                }
                undo(mark);
                return;
            }
            const m1 = trailCell.length;
            if (assign(bestCell, 1))
                search();
            undo(m1);
            if (solutions < limit && nodes < nodeLimit) {
                const m2 = trailCell.length;
                if (assign(bestCell, -1))
                    search();
                undo(m2);
            }
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Tents.countSolutions = countSolutions;
    function tryBuildCandidate(w, h, targetTents, rng) {
        const n = w * h;
        const solution = new Array(n).fill(false);
        const trees = new Array(n).fill(false);
        const order = [];
        for (let i = 0; i < n; i++)
            order.push(i);
        PuzzleCore.shuffle(order, rng);
        let placed = 0;
        for (const idx of order) {
            if (placed >= targetTents)
                break;
            if (trees[idx] || solution[idx])
                continue;
            const r = Math.floor(idx / w);
            const c = idx % w;
            // Check no 8-neighbor tent
            let conflict = false;
            for (const [dr, dc] of PuzzleCore.DIRS8) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w && solution[nr * w + nc]) {
                    conflict = true;
                    break;
                }
            }
            if (conflict)
                continue;
            // Find an empty orthogonal neighbor for its paired tree
            const treeCands = [];
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                    const nidx = nr * w + nc;
                    if (!trees[nidx] && !solution[nidx])
                        treeCands.push(nidx);
                }
            }
            if (treeCands.length === 0)
                continue;
            const treeIdx = treeCands[Math.floor(rng() * treeCands.length)];
            solution[idx] = true;
            trees[treeIdx] = true;
            placed++;
        }
        if (placed < Math.max(4, Math.floor(targetTents * 0.72)))
            return null;
        const rowClues = new Array(h).fill(0);
        const colClues = new Array(w).fill(0);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                if (solution[r * w + c]) {
                    rowClues[r] = rowClues[r] + 1;
                    colClues[c] = colClues[c] + 1;
                }
            }
        }
        const check = countSolutions(w, h, trees, rowClues, colClues, 2, 18000);
        if (check.count !== 1)
            return null;
        return { trees, rowClues, colClues, solution };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const target = Math.round(cfg.w * cfg.h * cfg.targetRatio);
        const rng = PuzzleCore.createRng(`tents:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 220; attempt++) {
            const built = tryBuildCandidate(cfg.w, cfg.h, target, rng);
            if (built) {
                return {
                    width: cfg.w,
                    height: cfg.h,
                    difficulty,
                    seed,
                    trees: built.trees,
                    rowClues: built.rowClues,
                    colClues: built.colClues,
                    solution: built.solution,
                };
            }
        }
        // Fallback: simple guaranteed unique pattern
        const w = cfg.w;
        const h = cfg.h;
        const trees = new Array(w * h).fill(false);
        const solution = new Array(w * h).fill(false);
        const rowClues = new Array(h).fill(0);
        const colClues = new Array(w).fill(0);
        for (let r = 0; r < h; r += 2) {
            for (let c = 0; c + 1 < w; c += 2) {
                solution[r * w + c] = true;
                trees[r * w + c + 1] = true;
                rowClues[r] = rowClues[r] + 1;
                colClues[c] = colClues[c] + 1;
            }
        }
        return { width: w, height: h, difficulty, seed, trees, rowClues, colClues, solution };
    }
    Tents.generate = generate;
    function evaluate(puzzle, marks) {
        const { width: w, height: h, trees, rowClues, colClues } = puzzle;
        const n = w * h;
        const rowState = new Array(h).fill(0);
        const colState = new Array(w).fill(0);
        const tentConflict = new Array(n).fill(false);
        const treeIds = [];
        const tentIds = [];
        for (let i = 0; i < n; i++) {
            if (trees[i])
                treeIds.push(i);
            else if (marks[i] === 1)
                tentIds.push(i);
        }
        let errorCount = 0;
        for (const idx of tentIds) {
            const r = Math.floor(idx / w);
            const c = idx % w;
            let hasTree = false;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w && trees[nr * w + nc]) {
                    hasTree = true;
                    break;
                }
            }
            if (!hasTree)
                tentConflict[idx] = true;
            for (const [dr, dc] of PuzzleCore.DIRS8) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w && marks[nr * w + nc] === 1) {
                    tentConflict[idx] = true;
                    tentConflict[nr * w + nc] = true;
                }
            }
        }
        for (let i = 0; i < n; i++)
            if (tentConflict[i])
                errorCount++;
        let rowsOk = true;
        for (let r = 0; r < h; r++) {
            let tents = 0;
            let open = 0;
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (trees[idx])
                    continue;
                if (marks[idx] === 1)
                    tents++;
                else if (marks[idx] === 0)
                    open++;
            }
            const req = rowClues[r];
            if (tents > req || tents + open < req) {
                rowState[r] = 2;
                rowsOk = false;
                errorCount++;
            }
            else if (tents === req) {
                rowState[r] = 1;
            }
            else {
                rowState[r] = 0;
                rowsOk = false;
            }
        }
        let colsOk = true;
        for (let c = 0; c < w; c++) {
            let tents = 0;
            let open = 0;
            for (let r = 0; r < h; r++) {
                const idx = r * w + c;
                if (trees[idx])
                    continue;
                if (marks[idx] === 1)
                    tents++;
                else if (marks[idx] === 0)
                    open++;
            }
            const req = colClues[c];
            if (tents > req || tents + open < req) {
                colState[c] = 2;
                colsOk = false;
                errorCount++;
            }
            else if (tents === req) {
                colState[c] = 1;
            }
            else {
                colState[c] = 0;
                colsOk = false;
            }
        }
        const solved = errorCount === 0 &&
            rowsOk &&
            colsOk &&
            tentIds.length === treeIds.length &&
            hasPerfectMatching(w, h, treeIds, tentIds);
        return {
            rowState,
            colState,
            tentConflict,
            tentCount: tentIds.length,
            treeCount: treeIds.length,
            errorCount,
            solved,
        };
    }
    Tents.evaluate = evaluate;
    class Game {
        puzzle;
        marks;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.marks = new Array(this.puzzle.width * this.puzzle.height).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.marks);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setMark(index, next) {
            if (index < 0 || index >= this.marks.length)
                return false;
            if (this.puzzle.trees[index])
                return false;
            const prev = this.marks[index];
            if (prev === next)
                return false;
            this.marks[index] = next;
            this.history.push({ index, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleTent(index) {
            if (index < 0 || index >= this.marks.length || this.puzzle.trees[index])
                return false;
            return this.setMark(index, this.marks[index] === 1 ? 0 : 1);
        }
        toggleGrass(index) {
            if (index < 0 || index >= this.marks.length || this.puzzle.trees[index])
                return false;
            return this.setMark(index, this.marks[index] === 2 ? 0 : 2);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.marks[step.index] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.marks.fill(0);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            for (let i = 0; i < this.marks.length; i++) {
                if (!this.puzzle.trees[i] && this.marks[i] === 1 && !sol[i]) {
                    return { index: i, action: 'remove' };
                }
            }
            for (let i = 0; i < this.marks.length; i++) {
                if (!this.puzzle.trees[i] && sol[i] && this.marks[i] !== 1) {
                    return { index: i, action: 'tent' };
                }
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                marks: this.marks.slice(),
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
            if (!Array.isArray(obj.marks))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.marks.length !== game.marks.length)
                return null;
            for (let i = 0; i < obj.marks.length; i++) {
                const m = obj.marks[i];
                if (m !== 0 && m !== 1 && m !== 2)
                    return null;
                if (game.puzzle.trees[i] && m !== 0)
                    return null;
                game.marks[i] = m;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.index === 'number' && h.index >= 0 && h.index < game.marks.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ index: h.index, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.marks.some(m => m !== 0) || game.history.length > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    Tents.Game = Game;
})(Tents || (Tents = {}));

// --- src/tents-ui.ts ---
"use strict";
function tentsGame() {
    const storageKey = 'puzzle.tents.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Tents.Game.restore(savedObj.game) : null;
    let game = restored ?? new Tents.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverIdx = -1;
    let hintIdx = -1;
    let hintAt = 0;
    let dragMark = null;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 10;
        const cols = game.puzzle.width + 1;
        const rows = game.puzzle.height + 1;
        const cell = Math.floor(Math.min((width - pad * 2) / cols, (height - pad * 2) / rows));
        const totalW = cell * cols;
        const totalH = cell * rows;
        const ox = Math.floor((width - totalW) / 2);
        const oy = Math.floor((height - totalH) / 2);
        return { cell, ox, oy, gx: ox + cell, gy: oy + cell, gw: cell * game.puzzle.width, gh: cell * game.puzzle.height };
    }
    function hitCell(x, y, width, height) {
        const { cell, gx, gy } = layout(width, height);
        const c = Math.floor((x - gx) / cell);
        const r = Math.floor((y - gy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return -1;
        return r * game.puzzle.width + c;
    }
    function drawTree(ctx, cx, cy, s) {
        ctx.save();
        // Trunk
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(cx - s * 0.1, cy + s * 0.16, s * 0.2, s * 0.24);
        // Canopy layers
        ctx.fillStyle = '#2e8b57';
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.4);
        ctx.lineTo(cx + s * 0.34, cy + s * 0.22);
        ctx.lineTo(cx - s * 0.34, cy + s * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3ca36b';
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.42);
        ctx.lineTo(cx + s * 0.26, cy + s * 0.02);
        ctx.lineTo(cx - s * 0.26, cy + s * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function drawTent(ctx, cx, cy, s, conflict) {
        ctx.save();
        ctx.fillStyle = conflict ? '#ef4444' : '#e06d3b';
        ctx.strokeStyle = conflict ? '#991b1b' : '#9a3412';
        ctx.lineWidth = Math.max(1.4, s * 0.05);
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.34);
        ctx.lineTo(cx + s * 0.36, cy + s * 0.3);
        ctx.lineTo(cx - s * 0.36, cy + s * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Door flap
        ctx.fillStyle = conflict ? '#7f1d1d' : '#5c2410';
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.02);
        ctx.lineTo(cx + s * 0.12, cy + s * 0.3);
        ctx.lineTo(cx - s * 0.12, cy + s * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <text x="43" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <text x="69" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
      <text x="95" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <text x="19" y="45" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <text x="19" y="71" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
      <text x="19" y="97" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
      <rect x="30" y="28" width="78" height="78" rx="6" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
      <rect x="30" y="54" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
      <rect x="56" y="28" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
      <path d="M56 28v78M82 28v78M30 54h78M30 80h78" stroke="var(--line)" stroke-width="1.2"/>
      <polygon points="43,33 52,49 34,49" fill="#e06d3b"/>
      <polygon points="69,59 78,74 60,74" fill="#2e8b57"/>
      <polygon points="95,85 104,101 86,101" fill="#e06d3b"/>
      <polygon points="69,85 78,100 60,100" fill="#2e8b57"/>
    `);
    }
    return puzzleShell.register({
        id: 'tents',
        title: tx => tx.tentsTitle,
        intro: tx => tx.tentsIntro,
        rules: tx => [tx.tentsRules1, tx.tentsRules2, tx.tentsRules3],
        modeLabels: tx => [tx.tentsModeA, tx.tentsModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.tentsStat,
                statValue: `${st.tentCount}/${st.treeCount}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.tentCount, st.treeCount),
                progressTotal: st.treeCount,
                title: tx.tentsReady,
                subtitle: tx.tentsSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Tents.Game(diff, seed);
            hintIdx = -1;
        },
        reset: () => {
            game.reset();
            hintIdx = -1;
        },
        undo: () => {
            hintIdx = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintIdx = h.index;
            hintAt = performance.now();
            return h.action === 'remove'
                ? tx.tentsHintRemove
                : h.action === 'tent'
                    ? tx.tentsHintTent
                    : tx.tentsHintGrass;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, ox, oy, gx, gy, gw, gh } = layout(width, height);
            const st = game.status;
            const { width: w, height: h, trees, rowClues, colClues } = game.puzzle;
            // Clues along left and top
            ctx.font = `700 ${Math.round(cell * 0.44)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let r = 0; r < h; r++) {
                const rs = st.rowState[r];
                ctx.fillStyle = rs === 2 ? '#ef4444' : rs === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = rs === 1 ? 0.4 : 1;
                ctx.fillText(String(rowClues[r]), ox + cell * 0.5, gy + (r + 0.5) * cell);
            }
            for (let c = 0; c < w; c++) {
                const cs = st.colState[c];
                ctx.fillStyle = cs === 2 ? '#ef4444' : cs === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = cs === 1 ? 0.4 : 1;
                ctx.fillText(String(colClues[c]), gx + (c + 0.5) * cell, oy + cell * 0.5);
            }
            ctx.globalAlpha = 1;
            // Grid background
            ctx.fillStyle = colors.dark ? colors.key : colors.surface;
            ctx.beginPath();
            ctx.roundRect(gx, gy, gw, gh, 8);
            ctx.fill();
            const grassFill = colors.dark ? 'rgba(52, 211, 153, 0.22)' : 'rgba(16, 185, 129, 0.20)';
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const idx = r * w + c;
                    const x = gx + c * cell;
                    const y = gy + r * cell;
                    if (game.marks[idx] === 2) {
                        ctx.fillStyle = grassFill;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (idx === hoverIdx && !trees[idx] && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (trees[idx]) {
                        drawTree(ctx, x + cell / 2, y + cell / 2, cell);
                    }
                    else if (game.marks[idx] === 1) {
                        if (st.tentConflict[idx]) {
                            ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
                            ctx.fillRect(x, y, cell, cell);
                        }
                        drawTent(ctx, x + cell / 2, y + cell / 2, cell, st.tentConflict[idx]);
                    }
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let r = 0; r <= h; r++) {
                const y = gy + r * cell + 0.5;
                ctx.moveTo(gx, y);
                ctx.lineTo(gx + gw, y);
            }
            for (let c = 0; c <= w; c++) {
                const x = gx + c * cell + 0.5;
                ctx.moveTo(x, gy);
                ctx.lineTo(x, gy + gh);
            }
            ctx.stroke();
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2;
            ctx.strokeRect(gx, gy, gw, gh);
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / w);
                const hc = hintIdx % w;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 180);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 3 + pulse * 1.5;
                ctx.strokeRect(gx + hc * cell + 2, gy + hr * cell + 2, cell - 4, cell - 4);
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const idx = hitCell(x, y, width, height);
            if (idx < 0 || game.puzzle.trees[idx])
                return false;
            hintIdx = -1;
            const useGrass = button === 2 || altMode;
            if (useGrass) {
                const next = game.marks[idx] === 2 ? 0 : 2;
                dragMark = next;
                return game.setMark(idx, next);
            }
            dragMark = null;
            return game.toggleTent(idx);
        },
        onPointerMove: (x, y, buttons, _altMode, width, height) => {
            const idx = hitCell(x, y, width, height);
            hoverIdx = idx;
            if (dragMark !== null && buttons !== 0 && !game.won && idx >= 0 && !game.puzzle.trees[idx]) {
                return game.setMark(idx, dragMark);
            }
            return false;
        },
        onPointerUp: () => {
            dragMark = null;
            return false;
        },
        onPointerLeave: () => {
            hoverIdx = -1;
            dragMark = null;
        },
        clearTransient: () => { hoverIdx = -1; hintIdx = -1; dragMark = null; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('tents', () => [tentsGame()]);
