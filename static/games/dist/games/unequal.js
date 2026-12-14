"use strict";
// --- src/unequal.ts ---
"use strict";
var Unequal;
(function (Unequal) {
    Unequal.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 4, signKeep: 0.42, givenKeep: 3 },
        medium: { n: 5, signKeep: 0.36, givenKeep: 3 },
        hard: { n: 6, signKeep: 0.32, givenKeep: 4 },
    };
    function countSolutions(n, givens, hSigns, vSigns, limit = 2, nodeLimit = 30000) {
        const total = n * n;
        const grid = new Int8Array(total);
        const rowMask = new Int32Array(n);
        const colMask = new Int32Array(n);
        // Precompute adjacency constraints: each cell -> list of { other, lt } (true if cell < other)
        const adj = Array.from({ length: total }, () => []);
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n - 1; c++) {
                const s = hSigns[r * (n - 1) + c];
                if (s === 0)
                    continue;
                const a = r * n + c;
                const b = r * n + c + 1;
                adj[a].push({ other: b, lt: s === -1 });
                adj[b].push({ other: a, lt: s === 1 });
            }
        }
        for (let r = 0; r < n - 1; r++) {
            for (let c = 0; c < n; c++) {
                const s = vSigns[r * n + c];
                if (s === 0)
                    continue;
                const a = r * n + c;
                const b = (r + 1) * n + c;
                adj[a].push({ other: b, lt: s === -1 });
                adj[b].push({ other: a, lt: s === 1 });
            }
        }
        for (let i = 0; i < total; i++) {
            const g = givens[i];
            if (g > 0) {
                const r = Math.floor(i / n);
                const c = i % n;
                const bit = 1 << g;
                if ((rowMask[r] & bit) || (colMask[c] & bit))
                    return { count: 0, solution: null };
                grid[i] = g;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
            }
        }
        // Verify initial givens respect inequalities
        for (let i = 0; i < total; i++) {
            if (grid[i] === 0)
                continue;
            for (const rel of adj[i]) {
                const ov = grid[rel.other];
                if (ov === 0)
                    continue;
                if (rel.lt ? !(grid[i] < ov) : !(grid[i] > ov))
                    return { count: 0, solution: null };
            }
        }
        const fullMask = ((1 << (n + 1)) - 2);
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function allowedMask(idx) {
            const r = Math.floor(idx / n);
            const c = idx % n;
            let mask = fullMask & ~(rowMask[r] | colMask[c]);
            let lo = 1;
            let hi = n;
            for (const rel of adj[idx]) {
                const ov = grid[rel.other];
                if (ov > 0) {
                    if (rel.lt)
                        hi = Math.min(hi, ov - 1);
                    else
                        lo = Math.max(lo, ov + 1);
                }
                else {
                    // Even if neighbor is unknown, a < b means a <= n-1 and b >= 2
                    if (rel.lt)
                        hi = Math.min(hi, n - 1);
                    else
                        lo = Math.max(lo, 2);
                }
            }
            if (lo > hi)
                return 0;
            const rangeMask = ((1 << (hi + 1)) - 1) ^ ((1 << lo) - 1);
            mask &= rangeMask;
            return mask;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            let bestIdx = -1;
            let bestMask = 0;
            let bestPop = n + 1;
            for (let i = 0; i < total; i++) {
                if (grid[i] !== 0)
                    continue;
                const avail = allowedMask(i);
                if (avail === 0)
                    return;
                let pop = 0;
                for (let m = avail; m; m &= m - 1)
                    pop++;
                if (pop < bestPop) {
                    bestPop = pop;
                    bestIdx = i;
                    bestMask = avail;
                    if (pop === 1)
                        break;
                }
            }
            if (bestIdx < 0) {
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(grid);
                return;
            }
            const r = Math.floor(bestIdx / n);
            const c = bestIdx % n;
            for (let d = 1; d <= n; d++) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const bit = 1 << d;
                if (!(bestMask & bit))
                    continue;
                grid[bestIdx] = d;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
                search();
                grid[bestIdx] = 0;
                rowMask[r] = rowMask[r] ^ bit;
                colMask[c] = colMask[c] ^ bit;
            }
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Unequal.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const rng = PuzzleCore.createRng(`unequal:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 30; attempt++) {
            const solution = PuzzleCore.generateLatinSquare(n, rng);
            const givens = new Array(n * n).fill(0);
            const hSigns = new Array(n * (n - 1)).fill(0);
            const vSigns = new Array((n - 1) * n).fill(0);
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n - 1; c++) {
                    hSigns[r * (n - 1) + c] = solution[r * n + c] < solution[r * n + c + 1] ? -1 : 1;
                }
            }
            for (let r = 0; r < n - 1; r++) {
                for (let c = 0; c < n; c++) {
                    vSigns[r * n + c] = solution[r * n + c] < solution[(r + 1) * n + c] ? -1 : 1;
                }
            }
            // Seed a few givens first
            const cellOrder = Array.from({ length: n * n }, (_, i) => i);
            PuzzleCore.shuffle(cellOrder, rng);
            for (let i = 0; i < cfg.givenKeep; i++) {
                const idx = cellOrder[i];
                givens[idx] = solution[idx];
            }
            if (countSolutions(n, givens, hSigns, vSigns, 2, 16000).count !== 1)
                continue;
            // Prune signs while keeping unique solution
            const signRefs = [];
            for (let i = 0; i < hSigns.length; i++)
                signRefs.push({ arr: hSigns, i });
            for (let i = 0; i < vSigns.length; i++)
                signRefs.push({ arr: vSigns, i });
            PuzzleCore.shuffle(signRefs, rng);
            const minSigns = Math.max(n, Math.floor(signRefs.length * cfg.signKeep));
            let kept = signRefs.length;
            for (const ref of signRefs) {
                if (kept <= minSigns)
                    break;
                const saved = ref.arr[ref.i];
                ref.arr[ref.i] = 0;
                if (countSolutions(n, givens, hSigns, vSigns, 2, 8000).count === 1) {
                    kept--;
                }
                else {
                    ref.arr[ref.i] = saved;
                }
            }
            return { size: n, difficulty, seed, givens, hSigns, vSigns, solution };
        }
        // Fallback
        const solution = PuzzleCore.generateLatinSquare(n, rng);
        const hSigns = [];
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n - 1; c++)
                hSigns.push(solution[r * n + c] < solution[r * n + c + 1] ? -1 : 1);
        }
        const vSigns = [];
        for (let r = 0; r < n - 1; r++) {
            for (let c = 0; c < n; c++)
                vSigns.push(solution[r * n + c] < solution[(r + 1) * n + c] ? -1 : 1);
        }
        const givens = solution.map((v, i) => (i < n ? v : 0));
        return { size: n, difficulty, seed, givens, hSigns, vSigns, solution };
    }
    Unequal.generate = generate;
    function evaluate(puzzle, values) {
        const n = puzzle.size;
        const total = n * n;
        const cellError = new Array(total).fill(false);
        const hError = new Array(puzzle.hSigns.length).fill(false);
        const vError = new Array(puzzle.vSigns.length).fill(false);
        let filledCount = 0;
        for (let i = 0; i < total; i++)
            if (values[i] > 0)
                filledCount++;
        // Row & col duplicates
        for (let r = 0; r < n; r++) {
            const seen = new Map();
            for (let c = 0; c < n; c++) {
                const v = values[r * n + c];
                if (v === 0)
                    continue;
                const arr = seen.get(v) ?? [];
                arr.push(r * n + c);
                seen.set(v, arr);
            }
            for (const arr of seen.values())
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
        }
        for (let c = 0; c < n; c++) {
            const seen = new Map();
            for (let r = 0; r < n; r++) {
                const v = values[r * n + c];
                if (v === 0)
                    continue;
                const arr = seen.get(v) ?? [];
                arr.push(r * n + c);
                seen.set(v, arr);
            }
            for (const arr of seen.values())
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
        }
        let signErrors = 0;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n - 1; c++) {
                const idx = r * (n - 1) + c;
                const s = puzzle.hSigns[idx];
                if (s === 0)
                    continue;
                const a = values[r * n + c];
                const b = values[r * n + c + 1];
                if (a > 0 && b > 0 && (s === -1 ? !(a < b) : !(a > b))) {
                    hError[idx] = true;
                    signErrors++;
                }
            }
        }
        for (let r = 0; r < n - 1; r++) {
            for (let c = 0; c < n; c++) {
                const idx = r * n + c;
                const s = puzzle.vSigns[idx];
                if (s === 0)
                    continue;
                const a = values[r * n + c];
                const b = values[(r + 1) * n + c];
                if (a > 0 && b > 0 && (s === -1 ? !(a < b) : !(a > b))) {
                    vError[idx] = true;
                    signErrors++;
                }
            }
        }
        let cellErrCount = 0;
        for (let i = 0; i < total; i++)
            if (cellError[i])
                cellErrCount++;
        const errorCount = cellErrCount + signErrors;
        const solved = filledCount === total && errorCount === 0;
        return { cellError, hError, vError, filledCount, totalCells: total, errorCount, solved };
    }
    Unequal.evaluate = evaluate;
    class Game {
        puzzle;
        values;
        notes;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.values = this.puzzle.givens.slice();
            this.notes = new Array(this.puzzle.size * this.puzzle.size).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.values);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setValue(index, val) {
            if (index < 0 || index >= this.values.length)
                return false;
            if (this.puzzle.givens[index] > 0)
                return false;
            if (val < 0 || val > this.puzzle.size)
                return false;
            const prevVal = this.values[index];
            const prevNote = this.notes[index];
            const nextNote = val > 0 ? 0 : prevNote;
            if (prevVal === val && prevNote === nextNote)
                return false;
            this.values[index] = val;
            this.notes[index] = nextNote;
            this.history.push({ index, prevVal, prevNote, nextVal: val, nextNote });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleNote(index, digit) {
            if (index < 0 || index >= this.values.length)
                return false;
            if (this.puzzle.givens[index] > 0 || this.values[index] > 0)
                return false;
            if (digit < 1 || digit > this.puzzle.size)
                return false;
            const prevNote = this.notes[index];
            const nextNote = prevNote ^ (1 << digit);
            this.notes[index] = nextNote;
            this.history.push({ index, prevVal: 0, prevNote, nextVal: 0, nextNote });
            this.started = true;
            return true;
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.values[step.index] = step.prevVal;
            this.notes[step.index] = step.prevNote;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            for (let i = 0; i < this.values.length; i++) {
                this.values[i] = this.puzzle.givens[i];
                this.notes[i] = 0;
            }
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            for (let i = 0; i < this.values.length; i++) {
                if (this.values[i] > 0 && this.values[i] !== sol[i])
                    return { index: i, value: sol[i], fix: true };
            }
            for (let i = 0; i < this.values.length; i++) {
                if (this.values[i] === 0)
                    return { index: i, value: sol[i], fix: false };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                values: this.values.slice(),
                notes: this.notes.slice(),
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
            if (!Array.isArray(obj.values) || !Array.isArray(obj.notes))
                return null;
            const game = new Game(diff, obj.seed);
            const len = game.values.length;
            if (obj.values.length !== len || obj.notes.length !== len)
                return null;
            for (let i = 0; i < len; i++) {
                const v = obj.values[i];
                const nt = obj.notes[i];
                if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > game.puzzle.size)
                    return null;
                if (typeof nt !== 'number' || !Number.isInteger(nt) || nt < 0)
                    return null;
                if (game.puzzle.givens[i] > 0 && v !== game.puzzle.givens[i])
                    return null;
                game.values[i] = v;
                game.notes[i] = nt;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.index === 'number' && h.index >= 0 && h.index < len &&
                        typeof h.prevVal === 'number' && typeof h.prevNote === 'number' &&
                        typeof h.nextVal === 'number' && typeof h.nextNote === 'number') {
                        game.history.push({ index: h.index, prevVal: h.prevVal, prevNote: h.prevNote, nextVal: h.nextVal, nextNote: h.nextNote });
                    }
                }
            }
            game.started = game.history.length > 0 || game.values.some((v, i) => v !== game.puzzle.givens[i]) || game.notes.some(n => n !== 0);
            game.won = game.status.solved;
            return game;
        }
    }
    Unequal.Game = Game;
})(Unequal || (Unequal = {}));

// --- src/unequal-ui.ts ---
"use strict";
function unequalGame() {
    const storageKey = 'puzzle.unequal.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Unequal.Game.restore(savedObj.game) : null;
    let game = restored ?? new Unequal.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let selected = 0;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const n = game.puzzle.size;
        const pad = 16;
        const avail = Math.min(width, height) - pad * 2;
        const gap = Math.max(12, Math.floor(avail / (n * 4.2)));
        const cell = Math.floor((avail - gap * (n - 1)) / n);
        const total = cell * n + gap * (n - 1);
        const ox = Math.floor((width - total) / 2);
        const oy = Math.floor((height - total) / 2);
        return { cell, gap, step: cell + gap, ox, oy };
    }
    function hitCell(x, y, width, height) {
        const { cell, step, ox, oy } = layout(width, height);
        const n = game.puzzle.size;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const cx = ox + c * step;
                const cy = oy + r * step;
                if (x >= cx && x <= cx + cell && y >= cy && y <= cy + cell)
                    return r * n + c;
            }
        }
        return -1;
    }
    function drawChevron(ctx, cx, cy, r, dir, color) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2.2, r * 0.36);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (dir === 'left') { // '<'
            ctx.moveTo(cx + r * 0.6, cy - r * 0.8);
            ctx.lineTo(cx - r * 0.6, cy);
            ctx.lineTo(cx + r * 0.6, cy + r * 0.8);
        }
        else if (dir === 'right') { // '>'
            ctx.moveTo(cx - r * 0.6, cy - r * 0.8);
            ctx.lineTo(cx + r * 0.6, cy);
            ctx.lineTo(cx - r * 0.6, cy + r * 0.8);
        }
        else if (dir === 'up') { // '^'
            ctx.moveTo(cx - r * 0.8, cy + r * 0.6);
            ctx.lineTo(cx, cy - r * 0.6);
            ctx.lineTo(cx + r * 0.8, cy + r * 0.6);
        }
        else { // 'v'
            ctx.moveTo(cx - r * 0.8, cy - r * 0.6);
            ctx.lineTo(cx, cy + r * 0.6);
            ctx.lineTo(cx + r * 0.8, cy - r * 0.6);
        }
        ctx.stroke();
        ctx.restore();
    }
    function drawNotes(ctx, mask, n, x, y, cell, color) {
        if (mask === 0)
            return;
        const cols = n <= 4 ? 2 : 3;
        const rows = Math.ceil(n / cols);
        ctx.fillStyle = color;
        ctx.font = `600 ${Math.max(9, Math.round(cell * 0.25))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let d = 1; d <= n; d++) {
            if (!(mask & (1 << d)))
                continue;
            const idx = d - 1;
            const cr = Math.floor(idx / cols);
            const cc = idx % cols;
            ctx.fillText(String(d), x + ((cc + 0.5) / cols) * cell, y + ((cr + 0.5) / rows) * cell);
        }
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <g fill="var(--surface)" stroke="var(--line)" stroke-width="1.8">
        <rect x="12" y="12" width="26" height="26" rx="5"/><rect x="47" y="12" width="26" height="26" rx="5"/><rect x="82" y="12" width="26" height="26" rx="5"/>
        <rect x="12" y="47" width="26" height="26" rx="5"/><rect x="47" y="47" width="26" height="26" rx="5"/><rect x="82" y="47" width="26" height="26" rx="5"/>
        <rect x="12" y="82" width="26" height="26" rx="5"/><rect x="47" y="82" width="26" height="26" rx="5"/><rect x="82" y="82" width="26" height="26" rx="5"/>
      </g>
      <g fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M40 21l4 4-4 4"/><path d="M79 21l-4 4 4 4"/><path d="M21 41l4 4 4-4"/><path d="M56 79l4-4 4 4"/>
      </g>
      <g font-size="14" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="25" y="30">3</text><text x="60" y="30" fill="var(--accent)">1</text><text x="95" y="30">2</text>
        <text x="60" y="65">3</text><text x="95" y="100">1</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'unequal',
        title: tx => tx.unequalTitle,
        intro: tx => tx.unequalIntro,
        rules: tx => [tx.unequalRules1, tx.unequalRules2, tx.unequalRules3],
        modeLabels: tx => [tx.unequalModeA, tx.unequalModeB],
        preview,
        resumable: () => !game.won && game.started,
        numberPad: () => game.puzzle.size,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.unequalStat,
                statValue: `${st.filledCount}/${st.totalCells}`,
                errorCount: st.errorCount,
                progressDone: st.filledCount,
                progressTotal: st.totalCells,
                title: tx.unequalReady,
                subtitle: tx.unequalSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Unequal.Game(diff, seed);
            selected = 0;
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
            selected = h.index;
            hintIdx = h.index;
            hintAt = performance.now();
            return h.fix ? tx.unequalHintFix : tx.unequalHintPlace.replace('{n}', String(h.value));
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, gap, step, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            const selR = Math.floor(selected / n);
            const selC = selected % n;
            const selVal = game.values[selected];
            // Cells
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = ox + c * step;
                    const y = oy + r * step;
                    const v = game.values[idx];
                    const isGiven = game.puzzle.givens[idx] > 0;
                    ctx.fillStyle = st.cellError[idx]
                        ? 'rgba(239, 68, 68, 0.22)'
                        : idx === selected && !game.won
                            ? colors.wash
                            : selVal > 0 && v === selVal && !game.won
                                ? (colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)')
                                : (r === selR || c === selC) && !game.won
                                    ? (colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)')
                                    : colors.surface;
                    ctx.beginPath();
                    ctx.roundRect(x, y, cell, cell, 7);
                    ctx.fill();
                    ctx.strokeStyle = idx === selected && !game.won
                        ? colors.accent
                        : st.cellError[idx]
                            ? '#ef4444'
                            : colors.line;
                    ctx.lineWidth = idx === selected && !game.won ? 2.5 : 1.5;
                    ctx.stroke();
                    if (v > 0) {
                        ctx.fillStyle = st.cellError[idx] ? '#ef4444' : isGiven ? colors.ink : colors.accent;
                        ctx.font = `${isGiven ? 800 : 600} ${Math.round(cell * 0.54)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(String(v), x + cell / 2, y + cell / 2 + 1);
                    }
                    else {
                        drawNotes(ctx, game.notes[idx], n, x, y, cell, colors.muted);
                    }
                }
            }
            // Inequality signs
            const signR = Math.max(4.5, gap * 0.34);
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n - 1; c++) {
                    const i = r * (n - 1) + c;
                    const s = game.puzzle.hSigns[i];
                    if (s === 0)
                        continue;
                    const a = game.values[r * n + c];
                    const b = game.values[r * n + c + 1];
                    const err = st.hError[i];
                    const sat = a > 0 && b > 0 && !err;
                    const col = err ? '#ef4444' : sat ? colors.muted : colors.ink;
                    drawChevron(ctx, ox + c * step + cell + gap / 2, oy + r * step + cell / 2, signR, s === -1 ? 'left' : 'right', col);
                }
            }
            for (let r = 0; r < n - 1; r++) {
                for (let c = 0; c < n; c++) {
                    const i = r * n + c;
                    const s = game.puzzle.vSigns[i];
                    if (s === 0)
                        continue;
                    const a = game.values[r * n + c];
                    const b = game.values[(r + 1) * n + c];
                    const err = st.vError[i];
                    const sat = a > 0 && b > 0 && !err;
                    const col = err ? '#ef4444' : sat ? colors.muted : colors.ink;
                    drawChevron(ctx, ox + c * step + cell / 2, oy + r * step + cell + gap / 2, signR, s === -1 ? 'up' : 'down', col);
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
                ctx.roundRect(ox + hc * step + 1, oy + hr * step + 1, cell - 2, cell - 2, 7);
                ctx.stroke();
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, _altMode, width, height) => {
            const idx = hitCell(x, y, width, height);
            if (idx < 0)
                return false;
            selected = idx;
            hintIdx = -1;
            if (button === 2 && !game.won)
                return game.setValue(idx, 0);
            return false;
        },
        onDigit: (digit, altMode) => {
            if (game.won || selected < 0)
                return false;
            hintIdx = -1;
            if (digit === 0)
                return game.setValue(selected, 0);
            return altMode ? game.toggleNote(selected, digit) : game.setValue(selected, digit);
        },
        onArrow: (dr, dc) => {
            const n = game.puzzle.size;
            const r = (Math.floor(selected / n) + dr + n) % n;
            const c = (selected % n + dc + n) % n;
            selected = r * n + c;
            return true;
        },
        clearTransient: () => { hintIdx = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('unequal', () => [unequalGame()]);
