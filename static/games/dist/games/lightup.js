"use strict";
// --- src/lightup.ts ---
"use strict";
var LightUp;
(function (LightUp) {
    LightUp.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 7, h: 7, wallRatio: 0.24, clueKeep: 0.80 },
        medium: { w: 10, h: 10, wallRatio: 0.25, clueKeep: 0.68 },
        hard: { w: 12, h: 12, wallRatio: 0.26, clueKeep: 0.58 },
    };
    function buildLightMap(w, h, cells) {
        const n = w * h;
        const vis = Array.from({ length: n }, () => []);
        const whiteIds = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (cells[idx] !== -2)
                    continue;
                whiteIds.push(idx);
                const list = vis[idx];
                list.push(idx);
                for (const [dr, dc] of PuzzleCore.DIRS4) {
                    let nr = r + dr;
                    let nc = c + dc;
                    while (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                        const nidx = nr * w + nc;
                        if (cells[nidx] !== -2)
                            break;
                        list.push(nidx);
                        nr += dr;
                        nc += dc;
                    }
                }
            }
        }
        return { vis, whiteIds };
    }
    function countSolutions(w, h, cells, limit = 2, nodeLimit = 25000) {
        const n = w * h;
        const { vis, whiteIds } = buildLightMap(w, h, cells);
        // state: 0 = unknown, 1 = bulb, -1 = forbidden
        const state = new Int8Array(n);
        const litBy = new Int16Array(n);
        // Precompute numbered walls and their orthogonal white neighbors
        const walls = [];
        const cellWalls = Array.from({ length: n }, () => []);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                const def = cells[idx];
                if (def >= 0) {
                    const nbs = [];
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && cells[nr * w + nc] === -2) {
                            const nidx = nr * w + nc;
                            nbs.push(nidx);
                            cellWalls[nidx].push(walls.length);
                        }
                    }
                    walls.push({ idx, req: def, nbs });
                }
            }
        }
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        // Trail for fast backtracking
        const trailCell = [];
        const trailPrev = [];
        function assign(idx, val) {
            const cur = state[idx];
            if (cur === val)
                return true;
            if (cur !== 0)
                return false;
            trailCell.push(idx);
            trailPrev.push(cur);
            state[idx] = val;
            if (val === 1) {
                const seen = vis[idx];
                for (let i = 0; i < seen.length; i++) {
                    const t = seen[i];
                    litBy[t] = litBy[t] + 1;
                    if (t !== idx) {
                        if (state[t] === 1)
                            return false;
                        if (state[t] === 0) {
                            trailCell.push(t);
                            trailPrev.push(0);
                            state[t] = -1;
                        }
                    }
                }
            }
            return true;
        }
        function undo(mark) {
            while (trailCell.length > mark) {
                const idx = trailCell.pop();
                const prev = trailPrev.pop();
                const was = state[idx];
                state[idx] = prev;
                if (was === 1) {
                    const seen = vis[idx];
                    for (let i = 0; i < seen.length; i++) {
                        const t = seen[i];
                        litBy[t] = litBy[t] - 1;
                    }
                }
            }
        }
        function propagate() {
            let changed = true;
            while (changed) {
                changed = false;
                // 1. Check numbered walls
                for (let i = 0; i < walls.length; i++) {
                    const wall = walls[i];
                    let bulbs = 0;
                    let unk = 0;
                    for (let j = 0; j < wall.nbs.length; j++) {
                        const st = state[wall.nbs[j]];
                        if (st === 1)
                            bulbs++;
                        else if (st === 0)
                            unk++;
                    }
                    if (bulbs > wall.req || bulbs + unk < wall.req)
                        return false;
                    if (unk > 0 && bulbs === wall.req) {
                        for (let j = 0; j < wall.nbs.length; j++) {
                            const nb = wall.nbs[j];
                            if (state[nb] === 0) {
                                if (!assign(nb, -1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                    else if (unk > 0 && bulbs + unk === wall.req) {
                        for (let j = 0; j < wall.nbs.length; j++) {
                            const nb = wall.nbs[j];
                            if (state[nb] === 0) {
                                if (!assign(nb, 1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                }
                // 2. Check unlit white cells
                for (let i = 0; i < whiteIds.length; i++) {
                    const idx = whiteIds[i];
                    if (litBy[idx] > 0)
                        continue;
                    const seen = vis[idx];
                    let cand = -1;
                    let count = 0;
                    for (let j = 0; j < seen.length; j++) {
                        const t = seen[j];
                        if (state[t] === 0) {
                            cand = t;
                            count++;
                            if (count > 1)
                                break;
                        }
                    }
                    if (count === 0)
                        return false;
                    if (count === 1) {
                        if (!assign(cand, 1))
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
            // Pick best branching variable: prioritize tightest wall or unlit cell with fewest options
            let bestCell = -1;
            let bestScore = 1e9;
            for (let i = 0; i < walls.length; i++) {
                const wall = walls[i];
                let bulbs = 0;
                let firstUnk = -1;
                let unk = 0;
                for (let j = 0; j < wall.nbs.length; j++) {
                    const nb = wall.nbs[j];
                    if (state[nb] === 1)
                        bulbs++;
                    else if (state[nb] === 0) {
                        if (firstUnk < 0)
                            firstUnk = nb;
                        unk++;
                    }
                }
                if (unk > 0 && unk < bestScore) {
                    bestScore = unk;
                    bestCell = firstUnk;
                }
            }
            if (bestCell < 0) {
                let minCands = 1e9;
                for (let i = 0; i < whiteIds.length; i++) {
                    const idx = whiteIds[i];
                    if (litBy[idx] > 0)
                        continue;
                    const seen = vis[idx];
                    let count = 0;
                    let firstCand = -1;
                    for (let j = 0; j < seen.length; j++) {
                        const t = seen[j];
                        if (state[t] === 0) {
                            if (firstCand < 0)
                                firstCand = t;
                            count++;
                            if (count >= minCands)
                                break;
                        }
                    }
                    if (count < minCands && firstCand >= 0) {
                        minCands = count;
                        bestCell = firstCand;
                    }
                }
            }
            if (bestCell < 0) {
                // Verify all white cells are lit
                for (let i = 0; i < whiteIds.length; i++) {
                    if (litBy[whiteIds[i]] === 0) {
                        undo(mark);
                        return;
                    }
                }
                solutions++;
                if (!firstSol) {
                    firstSol = new Array(n).fill(false);
                    for (let i = 0; i < n; i++)
                        if (state[i] === 1)
                            firstSol[i] = true;
                }
                undo(mark);
                return;
            }
            // Try placing bulb first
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
    LightUp.countSolutions = countSolutions;
    function tryBuildCandidate(w, h, wallRatio, clueKeep, rng) {
        const n = w * h;
        const cells = new Array(n).fill(-2);
        // Place black walls with subtle rotational symmetry
        const targetWalls = Math.round(n * wallRatio);
        const halfOrder = [];
        for (let i = 0; i < Math.ceil(n / 2); i++)
            halfOrder.push(i);
        PuzzleCore.shuffle(halfOrder, rng);
        let wallCount = 0;
        for (const idx of halfOrder) {
            if (wallCount >= targetWalls)
                break;
            const mirror = n - 1 - idx;
            cells[idx] = -1;
            wallCount++;
            if (mirror !== idx && wallCount < targetWalls) {
                cells[mirror] = -1;
                wallCount++;
            }
        }
        // Build a valid full lighting solution
        const { vis, whiteIds } = buildLightMap(w, h, cells);
        if (whiteIds.length < Math.floor(n * 0.55))
            return null;
        const lit = new Uint8Array(n);
        const solution = new Array(n).fill(false);
        const order = PuzzleCore.shuffle(whiteIds.slice(), rng);
        for (const idx of order) {
            if (lit[idx])
                continue;
            solution[idx] = true;
            for (const t of vis[idx])
                lit[t] = 1;
        }
        // Assign all wall clues first
        const wallIndices = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (cells[idx] === -2)
                    continue;
                let adjBulbs = 0;
                let adjWhite = 0;
                for (const [dr, dc] of PuzzleCore.DIRS4) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < h && nc >= 0 && nc < w && cells[nr * w + nc] === -2) {
                        adjWhite++;
                        if (solution[nr * w + nc])
                            adjBulbs++;
                    }
                }
                if (adjWhite > 0) {
                    cells[idx] = adjBulbs;
                    wallIndices.push(idx);
                }
                else {
                    cells[idx] = -1;
                }
            }
        }
        // Check uniqueness with all clues present
        const fullCheck = countSolutions(w, h, cells, 2, 12000);
        if (fullCheck.count !== 1)
            return null;
        // Prune redundant wall numbers while preserving unique solution
        PuzzleCore.shuffle(wallIndices, rng);
        const minKeep = Math.max(2, Math.floor(wallIndices.length * clueKeep));
        let kept = wallIndices.length;
        for (const idx of wallIndices) {
            if (kept <= minKeep)
                break;
            const saved = cells[idx];
            cells[idx] = -1;
            const check = countSolutions(w, h, cells, 2, 8000);
            if (check.count === 1) {
                kept--;
            }
            else {
                cells[idx] = saved;
            }
        }
        return { cells, solution };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const rng = PuzzleCore.createRng(`lightup:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 90; attempt++) {
            const built = tryBuildCandidate(cfg.w, cfg.h, cfg.wallRatio, cfg.clueKeep, rng);
            if (built) {
                return {
                    width: cfg.w,
                    height: cfg.h,
                    difficulty,
                    seed,
                    cells: built.cells,
                    solution: built.solution,
                };
            }
        }
        // Deterministic fallback with slightly higher wall density (guaranteed fast convergence)
        for (let attempt = 0; attempt < 120; attempt++) {
            const built = tryBuildCandidate(cfg.w, cfg.h, cfg.wallRatio + 0.06, 0.9, rng);
            if (built) {
                return {
                    width: cfg.w,
                    height: cfg.h,
                    difficulty,
                    seed,
                    cells: built.cells,
                    solution: built.solution,
                };
            }
        }
        // Ultimate fallback: minimal valid grid
        const cells = new Array(cfg.w * cfg.h).fill(-2);
        const solution = new Array(cfg.w * cfg.h).fill(false);
        for (let r = 0; r < cfg.h; r++) {
            for (let c = 0; c < cfg.w; c++) {
                const idx = r * cfg.w + c;
                if ((r + c) % 2 === 1)
                    cells[idx] = -1;
                else
                    solution[idx] = true;
            }
        }
        return { width: cfg.w, height: cfg.h, difficulty, seed, cells, solution };
    }
    LightUp.generate = generate;
    function evaluate(puzzle, marks) {
        const { width: w, height: h, cells } = puzzle;
        const n = w * h;
        const lit = new Array(n).fill(false);
        const bulbConflict = new Array(n).fill(false);
        const wallState = new Array(n).fill(-1);
        let whiteCount = 0;
        let bulbCount = 0;
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                if (cells[idx] === -2) {
                    whiteCount++;
                    if (marks[idx] === 1) {
                        bulbCount++;
                        lit[idx] = true;
                        for (const [dr, dc] of PuzzleCore.DIRS4) {
                            let nr = r + dr;
                            let nc = c + dc;
                            while (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                                const nidx = nr * w + nc;
                                if (cells[nidx] !== -2)
                                    break;
                                lit[nidx] = true;
                                if (marks[nidx] === 1) {
                                    bulbConflict[idx] = true;
                                    bulbConflict[nidx] = true;
                                }
                                nr += dr;
                                nc += dc;
                            }
                        }
                    }
                }
            }
        }
        let litCount = 0;
        let errorCount = 0;
        for (let i = 0; i < n; i++) {
            if (cells[i] === -2 && lit[i])
                litCount++;
            if (bulbConflict[i])
                errorCount++;
        }
        let wallsSatisfied = true;
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const idx = r * w + c;
                const req = cells[idx];
                if (req >= 0) {
                    let adjBulbs = 0;
                    let adjPossible = 0;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w && cells[nr * w + nc] === -2) {
                            const nidx = nr * w + nc;
                            if (marks[nidx] === 1)
                                adjBulbs++;
                            else if (marks[nidx] === 0 && !lit[nidx])
                                adjPossible++;
                        }
                    }
                    if (adjBulbs > req) {
                        wallState[idx] = 2;
                        wallsSatisfied = false;
                        errorCount++;
                    }
                    else if (adjBulbs === req) {
                        wallState[idx] = 1;
                    }
                    else {
                        wallState[idx] = adjBulbs + adjPossible < req ? 2 : 0;
                        if (wallState[idx] === 2)
                            errorCount++;
                        wallsSatisfied = false;
                    }
                }
            }
        }
        const solved = litCount === whiteCount && errorCount === 0 && wallsSatisfied;
        return { lit, bulbConflict, wallState, litCount, whiteCount, bulbCount, errorCount, solved };
    }
    LightUp.evaluate = evaluate;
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
            if (this.puzzle.cells[index] !== -2)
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
        toggleBulb(index) {
            if (index < 0 || index >= this.marks.length || this.puzzle.cells[index] !== -2)
                return false;
            const cur = this.marks[index];
            return this.setMark(index, cur === 1 ? 0 : 1);
        }
        toggleCross(index) {
            if (index < 0 || index >= this.marks.length || this.puzzle.cells[index] !== -2)
                return false;
            const cur = this.marks[index];
            return this.setMark(index, cur === 2 ? 0 : 2);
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
            // 1. Remove any misplaced bulb first
            for (let i = 0; i < this.marks.length; i++) {
                if (this.puzzle.cells[i] === -2 && this.marks[i] === 1 && !sol[i]) {
                    return { index: i, action: 'remove' };
                }
            }
            // 2. Place a missing bulb (preferring one adjacent to an unsatisfied numbered wall)
            const st = this.status;
            for (let i = 0; i < this.marks.length; i++) {
                if (this.puzzle.cells[i] === -2 && sol[i] && this.marks[i] !== 1) {
                    const r = Math.floor(i / this.puzzle.width);
                    const c = i % this.puzzle.width;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < this.puzzle.height && nc >= 0 && nc < this.puzzle.width) {
                            const widx = nr * this.puzzle.width + nc;
                            if (this.puzzle.cells[widx] >= 0 && st.wallState[widx] !== 1) {
                                return { index: i, action: 'place' };
                            }
                        }
                    }
                }
            }
            for (let i = 0; i < this.marks.length; i++) {
                if (this.puzzle.cells[i] === -2 && sol[i] && this.marks[i] !== 1) {
                    return { index: i, action: 'place' };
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
                if (game.puzzle.cells[i] !== -2 && m !== 0)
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
    LightUp.Game = Game;
})(LightUp || (LightUp = {}));

// --- src/lightup-ui.ts ---
"use strict";
function lightupGame() {
    const storageKey = 'puzzle.lightup.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? LightUp.Game.restore(savedObj.game) : null;
    let game = restored ?? new LightUp.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverIdx = -1;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 12;
        const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
        const bw = cell * game.puzzle.width;
        const bh = cell * game.puzzle.height;
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bh) / 2);
        return { cell, bw, bh, ox, oy };
    }
    function hitCell(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return -1;
        return r * game.puzzle.width + c;
    }
    function drawBulb(ctx, cx, cy, r, conflict, dark) {
        ctx.save();
        // Glow halo
        const grad = ctx.createRadialGradient(cx, cy - r * 0.08, r * 0.1, cx, cy, r * 1.15);
        if (conflict) {
            grad.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
            grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        }
        else {
            grad.addColorStop(0, dark ? 'rgba(250, 204, 21, 0.45)' : 'rgba(245, 158, 11, 0.42)');
            grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
        ctx.fill();
        // Bulb glass
        ctx.fillStyle = conflict ? '#ef4444' : '#f5b82e';
        ctx.strokeStyle = conflict ? '#991b1b' : '#b45309';
        ctx.lineWidth = Math.max(1.5, r * 0.11);
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.1, r * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Highlight glint
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(cx - r * 0.18, cy - r * 0.28, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
        // Socket base
        ctx.fillStyle = dark ? '#94a3b8' : '#475569';
        const bw = r * 0.46;
        const bh = r * 0.22;
        ctx.beginPath();
        ctx.roundRect(cx - bw / 2, cy + r * 0.42, bw, bh, 2);
        ctx.fill();
        ctx.restore();
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="30" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="60" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="90" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="0" y="30" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="0" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="60" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="90" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="30" y="30" width="30" height="30" fill="#25323d"/>
      <rect x="90" y="90" width="30" height="30" fill="#25323d"/>
      <text x="45" y="51" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">2</text>
      <text x="105" y="111" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">1</text>
      <circle cx="15" cy="15" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
      <circle cx="75" cy="75" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.4"/>
    `);
    }
    return puzzleShell.register({
        id: 'lightup',
        title: tx => tx.lightupTitle,
        intro: tx => tx.lightupIntro,
        rules: tx => [tx.lightupRules1, tx.lightupRules2, tx.lightupRules3],
        modeLabels: tx => [tx.lightupModeA, tx.lightupModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.lightupStat,
                statValue: `${st.litCount}/${st.whiteCount}`,
                errorCount: st.errorCount,
                progressDone: st.litCount,
                progressTotal: st.whiteCount,
                title: tx.lightupReady,
                subtitle: tx.lightupSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new LightUp.Game(diff, seed);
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
                ? tx.lightupHintRemove
                : h.action === 'place'
                    ? tx.lightupHintPlace
                    : tx.lightupHintMark;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(width, height);
            const st = game.status;
            const { width: w, height: h, cells } = game.puzzle;
            // Board background
            ctx.fillStyle = colors.dark ? colors.key : colors.surface;
            ctx.beginPath();
            ctx.roundRect(ox, oy, bw, bh, 8);
            ctx.fill();
            const litFill = colors.dark ? 'rgba(250, 204, 21, 0.26)' : 'rgba(251, 191, 36, 0.30)';
            const wallFill = colors.dark ? '#0d131a' : '#26323d';
            const wallTextDefault = '#f8fafc';
            const wallTextOk = colors.dark ? 'rgba(134, 239, 172, 0.52)' : '#4ade80';
            const wallTextErr = '#f87171';
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const idx = r * w + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const def = cells[idx];
                    if (def !== -2) {
                        ctx.fillStyle = wallFill;
                        ctx.fillRect(x, y, cell, cell);
                        if (def >= 0) {
                            const ws = st.wallState[idx];
                            ctx.fillStyle = ws === 2 ? wallTextErr : ws === 1 ? wallTextOk : wallTextDefault;
                            ctx.font = `700 ${Math.round(cell * 0.52)}px system-ui, sans-serif`;
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            ctx.fillText(String(def), x + cell / 2, y + cell / 2 + 1);
                        }
                        continue;
                    }
                    if (st.lit[idx]) {
                        ctx.fillStyle = litFill;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (idx === hoverIdx && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    const mark = game.marks[idx];
                    if (mark === 1) {
                        drawBulb(ctx, x + cell / 2, y + cell / 2, cell * 0.38, st.bulbConflict[idx], colors.dark);
                    }
                    else if (mark === 2) {
                        ctx.fillStyle = colors.muted;
                        ctx.beginPath();
                        ctx.arc(x + cell / 2, y + cell / 2, Math.max(2.5, cell * 0.1), 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let r = 0; r <= h; r++) {
                const y = oy + r * cell + 0.5;
                ctx.moveTo(ox, y);
                ctx.lineTo(ox + bw, y);
            }
            for (let c = 0; c <= w; c++) {
                const x = ox + c * cell + 0.5;
                ctx.moveTo(x, oy);
                ctx.lineTo(x, oy + bh);
            }
            ctx.stroke();
            // Outer border
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2;
            ctx.strokeRect(ox, oy, bw, bh);
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / w);
                const hc = hintIdx % w;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 180);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 3 + pulse * 1.5;
                ctx.strokeRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4);
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const idx = hitCell(x, y, width, height);
            if (idx < 0 || game.puzzle.cells[idx] !== -2)
                return false;
            hintIdx = -1;
            const useCross = button === 2 || altMode;
            return useCross ? game.toggleCross(idx) : game.toggleBulb(idx);
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            hoverIdx = hitCell(x, y, width, height);
            return false;
        },
        onPointerLeave: () => { hoverIdx = -1; },
        clearTransient: () => { hoverIdx = -1; hintIdx = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('lightup', () => [lightupGame()]);
