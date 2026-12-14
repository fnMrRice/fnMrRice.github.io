"use strict";
// --- src/unruly.ts ---
"use strict";
var Unruly;
(function (Unruly) {
    Unruly.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 6, keepRatio: 0.34 },
        medium: { n: 8, keepRatio: 0.30 },
        hard: { n: 10, keepRatio: 0.28 },
    };
    function generateSolvedBoard(n, rng) {
        const half = n / 2;
        const grid = new Int8Array(n * n);
        const rowC1 = new Int8Array(n);
        const rowC2 = new Int8Array(n);
        const colC1 = new Int8Array(n);
        const colC2 = new Int8Array(n);
        function canPlace(r, c, v) {
            if (v === 1 && (rowC1[r] >= half || colC1[c] >= half))
                return false;
            if (v === 2 && (rowC2[r] >= half || colC2[c] >= half))
                return false;
            if (c >= 2 && grid[r * n + c - 1] === v && grid[r * n + c - 2] === v)
                return false;
            if (r >= 2 && grid[(r - 1) * n + c] === v && grid[(r - 2) * n + c] === v)
                return false;
            return true;
        }
        function fill(idx) {
            if (idx === n * n)
                return true;
            const r = Math.floor(idx / n);
            const c = idx % n;
            const first = rng() < 0.5 ? 1 : 2;
            const second = first === 1 ? 2 : 1;
            for (const v of [first, second]) {
                if (!canPlace(r, c, v))
                    continue;
                grid[idx] = v;
                if (v === 1) {
                    rowC1[r] = rowC1[r] + 1;
                    colC1[c] = colC1[c] + 1;
                }
                else {
                    rowC2[r] = rowC2[r] + 1;
                    colC2[c] = colC2[c] + 1;
                }
                if (fill(idx + 1))
                    return true;
                grid[idx] = 0;
                if (v === 1) {
                    rowC1[r] = rowC1[r] - 1;
                    colC1[c] = colC1[c] - 1;
                }
                else {
                    rowC2[r] = rowC2[r] - 1;
                    colC2[c] = colC2[c] - 1;
                }
            }
            return false;
        }
        fill(0);
        return Array.from(grid);
    }
    function countSolutions(n, givens, limit = 2, nodeLimit = 24000) {
        const half = n / 2;
        const total = n * n;
        const grid = new Int8Array(total);
        const trail = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function assign(idx, v) {
            const cur = grid[idx];
            if (cur === v)
                return true;
            if (cur !== 0)
                return false;
            trail.push(idx);
            grid[idx] = v;
            return true;
        }
        function undo(mark) {
            while (trail.length > mark)
                grid[trail.pop()] = 0;
        }
        for (let i = 0; i < total; i++) {
            if (givens[i] === 1 || givens[i] === 2) {
                if (!assign(i, givens[i]))
                    return { count: 0, solution: null };
            }
        }
        function propagateLine(indices) {
            let c1 = 0;
            let c2 = 0;
            for (let i = 0; i < n; i++) {
                const v = grid[indices[i]];
                if (v === 1)
                    c1++;
                else if (v === 2)
                    c2++;
            }
            if (c1 > half || c2 > half)
                return false;
            // Triple avoidance & forced opposites
            for (let i = 0; i < n - 2; i++) {
                const i0 = indices[i];
                const i1 = indices[i + 1];
                const i2 = indices[i + 2];
                const v0 = grid[i0];
                const v1 = grid[i1];
                const v2 = grid[i2];
                if (v0 !== 0 && v0 === v1 && v1 === v2)
                    return false;
                if (v0 !== 0 && v0 === v1 && v2 === 0) {
                    if (!assign(i2, v0 === 1 ? 2 : 1))
                        return false;
                }
                else if (v1 !== 0 && v1 === v2 && v0 === 0) {
                    if (!assign(i0, v1 === 1 ? 2 : 1))
                        return false;
                }
                else if (v0 !== 0 && v0 === v2 && v1 === 0) {
                    if (!assign(i1, v0 === 1 ? 2 : 1))
                        return false;
                }
            }
            // Quota completion
            c1 = 0;
            c2 = 0;
            for (let i = 0; i < n; i++) {
                const v = grid[indices[i]];
                if (v === 1)
                    c1++;
                else if (v === 2)
                    c2++;
            }
            if (c1 > half || c2 > half)
                return false;
            if (c1 === half && c2 < half) {
                for (let i = 0; i < n; i++) {
                    if (grid[indices[i]] === 0 && !assign(indices[i], 2))
                        return false;
                }
            }
            else if (c2 === half && c1 < half) {
                for (let i = 0; i < n; i++) {
                    if (grid[indices[i]] === 0 && !assign(indices[i], 1))
                        return false;
                }
            }
            return true;
        }
        const lines = [];
        for (let r = 0; r < n; r++)
            lines.push(Array.from({ length: n }, (_, c) => r * n + c));
        for (let c = 0; c < n; c++)
            lines.push(Array.from({ length: n }, (_, r) => r * n + c));
        function propagate() {
            let prevLen = -1;
            while (trail.length !== prevLen) {
                prevLen = trail.length;
                for (let i = 0; i < lines.length; i++) {
                    if (!propagateLine(lines[i]))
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
            // Pick first empty cell in tightest line
            let pick = -1;
            let bestUnk = n + 1;
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                let unk = 0;
                let first = -1;
                for (let j = 0; j < n; j++) {
                    if (grid[line[j]] === 0) {
                        if (first < 0)
                            first = line[j];
                        unk++;
                    }
                }
                if (unk > 0 && unk < bestUnk) {
                    bestUnk = unk;
                    pick = first;
                }
            }
            if (pick < 0) {
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(grid);
                undo(mark);
                return;
            }
            const m1 = trail.length;
            if (assign(pick, 1))
                search();
            undo(m1);
            if (solutions < limit && nodes < nodeLimit) {
                const m2 = trail.length;
                if (assign(pick, 2))
                    search();
                undo(m2);
            }
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Unruly.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const rng = PuzzleCore.createRng(`unruly:${difficulty}:${seed}`);
        const solution = generateSolvedBoard(n, rng);
        const givens = solution.slice();
        const order = Array.from({ length: n * n }, (_, i) => i);
        PuzzleCore.shuffle(order, rng);
        const minKeep = Math.max(n, Math.floor(n * n * cfg.keepRatio));
        let kept = n * n;
        for (const idx of order) {
            if (kept <= minKeep)
                break;
            const saved = givens[idx];
            givens[idx] = 0;
            const check = countSolutions(n, givens, 2, 6000);
            if (check.count === 1) {
                kept--;
            }
            else {
                givens[idx] = saved;
            }
        }
        return { size: n, difficulty, seed, givens, solution };
    }
    Unruly.generate = generate;
    function evaluate(puzzle, tiles) {
        const n = puzzle.size;
        const half = n / 2;
        const total = n * n;
        const cellError = new Array(total).fill(false);
        let filledCount = 0;
        for (let i = 0; i < total; i++)
            if (tiles[i] > 0)
                filledCount++;
        // Triple violations
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n - 2; c++) {
                const v = tiles[r * n + c];
                if (v > 0 && tiles[r * n + c + 1] === v && tiles[r * n + c + 2] === v) {
                    cellError[r * n + c] = true;
                    cellError[r * n + c + 1] = true;
                    cellError[r * n + c + 2] = true;
                }
            }
        }
        for (let c = 0; c < n; c++) {
            for (let r = 0; r < n - 2; r++) {
                const v = tiles[r * n + c];
                if (v > 0 && tiles[(r + 1) * n + c] === v && tiles[(r + 2) * n + c] === v) {
                    cellError[r * n + c] = true;
                    cellError[(r + 1) * n + c] = true;
                    cellError[(r + 2) * n + c] = true;
                }
            }
        }
        // Row/col over-quota violations
        for (let r = 0; r < n; r++) {
            let c1 = 0;
            let c2 = 0;
            for (let c = 0; c < n; c++) {
                if (tiles[r * n + c] === 1)
                    c1++;
                else if (tiles[r * n + c] === 2)
                    c2++;
            }
            if (c1 > half)
                for (let c = 0; c < n; c++)
                    if (tiles[r * n + c] === 1)
                        cellError[r * n + c] = true;
            if (c2 > half)
                for (let c = 0; c < n; c++)
                    if (tiles[r * n + c] === 2)
                        cellError[r * n + c] = true;
        }
        for (let c = 0; c < n; c++) {
            let c1 = 0;
            let c2 = 0;
            for (let r = 0; r < n; r++) {
                if (tiles[r * n + c] === 1)
                    c1++;
                else if (tiles[r * n + c] === 2)
                    c2++;
            }
            if (c1 > half)
                for (let r = 0; r < n; r++)
                    if (tiles[r * n + c] === 1)
                        cellError[r * n + c] = true;
            if (c2 > half)
                for (let r = 0; r < n; r++)
                    if (tiles[r * n + c] === 2)
                        cellError[r * n + c] = true;
        }
        let errorCount = 0;
        for (let i = 0; i < total; i++)
            if (cellError[i])
                errorCount++;
        const solved = filledCount === total && errorCount === 0;
        return { cellError, filledCount, totalCells: total, errorCount, solved };
    }
    Unruly.evaluate = evaluate;
    class Game {
        puzzle;
        tiles;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.tiles = this.puzzle.givens.slice();
        }
        get status() {
            return evaluate(this.puzzle, this.tiles);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setTile(index, next) {
            if (index < 0 || index >= this.tiles.length)
                return false;
            if (this.puzzle.givens[index] > 0)
                return false;
            const prev = this.tiles[index];
            if (prev === next)
                return false;
            this.tiles[index] = next;
            this.history.push({ index, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleTile(index, target) {
            if (index < 0 || index >= this.tiles.length || this.puzzle.givens[index] > 0)
                return false;
            return this.setTile(index, this.tiles[index] === target ? 0 : target);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.tiles[step.index] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            for (let i = 0; i < this.tiles.length; i++)
                this.tiles[i] = this.puzzle.givens[i];
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            for (let i = 0; i < this.tiles.length; i++) {
                if (this.tiles[i] > 0 && this.tiles[i] !== sol[i])
                    return { index: i, tile: sol[i] };
            }
            for (let i = 0; i < this.tiles.length; i++) {
                if (this.tiles[i] === 0)
                    return { index: i, tile: sol[i] };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                tiles: this.tiles.slice(),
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
            if (!Array.isArray(obj.tiles))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.tiles.length !== game.tiles.length)
                return null;
            for (let i = 0; i < obj.tiles.length; i++) {
                const v = obj.tiles[i];
                if (v !== 0 && v !== 1 && v !== 2)
                    return null;
                if (game.puzzle.givens[i] > 0 && v !== game.puzzle.givens[i])
                    return null;
                game.tiles[i] = v;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.index === 'number' && h.index >= 0 && h.index < game.tiles.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ index: h.index, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.history.length > 0 || game.tiles.some((v, i) => v !== game.puzzle.givens[i]);
            game.won = game.status.solved;
            return game;
        }
    }
    Unruly.Game = Game;
})(Unruly || (Unruly = {}));

// --- src/unruly-ui.ts ---
"use strict";
function unrulyGame() {
    const storageKey = 'puzzle.unruly.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Unruly.Game.restore(savedObj.game) : null;
    let game = restored ?? new Unruly.Game('easy');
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
        const n = game.puzzle.size;
        const cell = Math.floor((Math.min(width, height) - pad * 2) / n);
        const bw = cell * n;
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bw) / 2);
        return { cell, bw, ox, oy };
    }
    function hitCell(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const n = game.puzzle.size;
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= n || c < 0 || c >= n)
            return -1;
        return r * n + c;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="4" y="4" width="26" height="26" rx="5" fill="#25323d"/><rect x="34" y="4" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="64" y="4" width="26" height="26" rx="5" fill="#25323d"/><rect x="94" y="4" width="22" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="4" y="34" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="34" y="34" width="26" height="26" rx="5" fill="#25323d"/>
      <rect x="64" y="34" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="94" y="34" width="22" height="26" rx="5" fill="#25323d"/>
      <rect x="4" y="64" width="26" height="26" rx="5" fill="#25323d"/><rect x="34" y="64" width="26" height="26" rx="5" fill="#25323d"/>
      <rect x="64" y="64" width="26" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="94" y="64" width="22" height="26" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="4" y="94" width="26" height="22" rx="5" fill="#f3efe4" stroke="var(--line)"/><rect x="34" y="94" width="26" height="22" rx="5" fill="#f3efe4" stroke="var(--line)"/>
      <rect x="64" y="94" width="26" height="22" rx="5" fill="#25323d"/><rect x="94" y="94" width="22" height="22" rx="5" fill="#25323d"/>
      <circle cx="17" cy="17" r="3" fill="rgba(255,255,255,0.65)"/><circle cx="47" cy="47" r="3" fill="rgba(255,255,255,0.65)"/>
      <circle cx="77" cy="47" r="3" fill="rgba(37,50,61,0.5)"/>
    `);
    }
    return puzzleShell.register({
        id: 'unruly',
        title: tx => tx.unrulyTitle,
        intro: tx => tx.unrulyIntro,
        rules: tx => [tx.unrulyRules1, tx.unrulyRules2, tx.unrulyRules3],
        modeLabels: tx => [tx.unrulyModeA, tx.unrulyModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.unrulyStat,
                statValue: `${st.filledCount}/${st.totalCells}`,
                errorCount: st.errorCount,
                progressDone: st.filledCount,
                progressTotal: st.totalCells,
                title: tx.unrulyReady,
                subtitle: tx.unrulySub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Unruly.Game(diff, seed);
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
            return h.tile === 1 ? tx.unrulyHintDark : tx.unrulyHintLight;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            ctx.fillStyle = colors.dark ? '#17202a' : '#e5eaf0';
            ctx.beginPath();
            ctx.roundRect(ox - 2, oy - 2, bw + 4, bw + 4, 10);
            ctx.fill();
            const darkTile = colors.dark ? '#0f172a' : '#25323d';
            const lightTile = colors.dark ? '#e2e8f0' : '#ffffff';
            const pad = Math.max(2, Math.round(cell * 0.07));
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const tile = game.tiles[idx];
                    const locked = game.puzzle.givens[idx] > 0;
                    const err = st.cellError[idx];
                    const tx = x + pad;
                    const ty = y + pad;
                    const ts = cell - pad * 2;
                    const rad = Math.max(4, Math.round(cell * 0.14));
                    if (tile === 0) {
                        ctx.fillStyle = idx === hoverIdx && !game.won
                            ? (colors.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)')
                            : (colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.55)');
                        ctx.beginPath();
                        ctx.roundRect(tx, ty, ts, ts, rad);
                        ctx.fill();
                        ctx.strokeStyle = colors.line;
                        ctx.lineWidth = 1;
                        ctx.stroke();
                    }
                    else {
                        ctx.fillStyle = tile === 1 ? darkTile : lightTile;
                        ctx.beginPath();
                        ctx.roundRect(tx, ty, ts, ts, rad);
                        ctx.fill();
                        ctx.strokeStyle = err ? '#ef4444' : (tile === 1 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.22)');
                        ctx.lineWidth = err ? 2.6 : 1.2;
                        ctx.stroke();
                        if (locked) {
                            ctx.fillStyle = tile === 1 ? 'rgba(255,255,255,0.55)' : 'rgba(37,50,61,0.45)';
                            ctx.beginPath();
                            ctx.arc(x + cell / 2, y + cell / 2, Math.max(2.5, cell * 0.09), 0, Math.PI * 2);
                            ctx.fill();
                        }
                    }
                }
            }
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / n);
                const hc = hintIdx % n;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3 + pulse * 2;
                ctx.beginPath();
                ctx.roundRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4, 6);
                ctx.stroke();
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const idx = hitCell(x, y, width, height);
            if (idx < 0 || game.puzzle.givens[idx] > 0)
                return false;
            hintIdx = -1;
            const useLight = button === 2 || altMode;
            return game.toggleTile(idx, useLight ? 2 : 1);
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
registerBundle('unruly', () => [unrulyGame()]);
