"use strict";
// --- src/towers.ts ---
"use strict";
var Towers;
(function (Towers) {
    Towers.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 4, clueKeep: 0.75, givens: 1 },
        medium: { n: 5, clueKeep: 0.65, givens: 1 },
        hard: { n: 6, clueKeep: 0.65, givens: 3 },
    };
    function countVisible(seq) {
        let maxH = 0;
        let vis = 0;
        for (let i = 0; i < seq.length; i++) {
            const v = seq[i];
            if (v > maxH) {
                maxH = v;
                vis++;
            }
        }
        return vis;
    }
    Towers.countVisible = countVisible;
    function checkLineClues(line, frontClue, backClue) {
        if (frontClue > 0 && countVisible(line) !== frontClue)
            return false;
        if (backClue > 0) {
            let maxH = 0;
            let vis = 0;
            for (let i = line.length - 1; i >= 0; i--) {
                const v = line[i];
                if (v > maxH) {
                    maxH = v;
                    vis++;
                }
            }
            if (vis !== backClue)
                return false;
        }
        return true;
    }
    function countSolutions(n, top, bottom, left, right, givens, limit = 2, nodeLimit = 40000) {
        const grid = new Int8Array(n * n);
        const rowMask = new Int32Array(n);
        const colMask = new Int32Array(n);
        const rowCount = new Int8Array(n);
        const colCount = new Int8Array(n);
        for (let i = 0; i < n * n; i++) {
            const g = givens[i];
            if (g > 0) {
                const r = Math.floor(i / n);
                const c = i % n;
                const bit = 1 << g;
                if ((rowMask[r] & bit) || (colMask[c] & bit))
                    return { count: 0, solution: null, truncated: false };
                grid[i] = g;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
                rowCount[r] = rowCount[r] + 1;
                colCount[c] = colCount[c] + 1;
            }
        }
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        const fullMask = ((1 << (n + 1)) - 2);
        const lineBuf = new Array(n);
        function checkPartialPrefix(arr, clue) {
            if (clue <= 0)
                return true;
            let maxH = 0;
            let vis = 0;
            for (let i = 0; i < n; i++) {
                const v = arr[i];
                if (v === 0) {
                    // Remaining max possible increases is at most n - maxH
                    return vis <= clue && vis + (n - maxH) >= clue;
                }
                if (v > maxH) {
                    maxH = v;
                    vis++;
                    if (vis > clue)
                        return false;
                }
            }
            return vis === clue;
        }
        function rowValid(r) {
            for (let c = 0; c < n; c++)
                lineBuf[c] = grid[r * n + c];
            if (rowCount[r] === n)
                return checkLineClues(lineBuf, left[r], right[r]);
            if (!checkPartialPrefix(lineBuf, left[r]))
                return false;
            if (right[r] > 0) {
                lineBuf.reverse();
                const ok = checkPartialPrefix(lineBuf, right[r]);
                if (!ok)
                    return false;
            }
            return true;
        }
        function colValid(c) {
            for (let r = 0; r < n; r++)
                lineBuf[r] = grid[r * n + c];
            if (colCount[c] === n)
                return checkLineClues(lineBuf, top[c], bottom[c]);
            if (!checkPartialPrefix(lineBuf, top[c]))
                return false;
            if (bottom[c] > 0) {
                lineBuf.reverse();
                const ok = checkPartialPrefix(lineBuf, bottom[c]);
                if (!ok)
                    return false;
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            // Pick unfilled cell with fewest candidates (MRV)
            let bestIdx = -1;
            let bestMask = 0;
            let bestPop = n + 1;
            for (let i = 0; i < n * n; i++) {
                if (grid[i] !== 0)
                    continue;
                const r = Math.floor(i / n);
                const c = i % n;
                const avail = fullMask & ~(rowMask[r] | colMask[c]);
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
                rowCount[r] = rowCount[r] + 1;
                colCount[c] = colCount[c] + 1;
                if (rowValid(r) && colValid(c))
                    search();
                grid[bestIdx] = 0;
                rowMask[r] = rowMask[r] ^ bit;
                colMask[c] = colMask[c] ^ bit;
                rowCount[r] = rowCount[r] - 1;
                colCount[c] = colCount[c] - 1;
            }
        }
        for (let r = 0; r < n; r++)
            if (!rowValid(r))
                return { count: 0, solution: null, truncated: false };
        for (let c = 0; c < n; c++)
            if (!colValid(c))
                return { count: 0, solution: null, truncated: false };
        search();
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Towers.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const rng = PuzzleCore.createRng(`towers:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 40; attempt++) {
            const solution = PuzzleCore.generateLatinSquare(n, rng);
            const top = new Array(n);
            const bottom = new Array(n);
            const left = new Array(n);
            const right = new Array(n);
            const givens = new Array(n * n).fill(0);
            for (let r = 0; r < n; r++) {
                const row = [];
                for (let c = 0; c < n; c++)
                    row.push(solution[r * n + c]);
                left[r] = countVisible(row);
                right[r] = countVisible(row.slice().reverse());
            }
            for (let c = 0; c < n; c++) {
                const col = [];
                for (let r = 0; r < n; r++)
                    col.push(solution[r * n + c]);
                top[c] = countVisible(col);
                bottom[c] = countVisible(col.slice().reverse());
            }
            // Add a small number of givens on larger grids for snappy uniqueness
            const cellOrder = Array.from({ length: n * n }, (_, i) => i);
            PuzzleCore.shuffle(cellOrder, rng);
            for (let i = 0; i < cfg.givens; i++) {
                const idx = cellOrder[i];
                givens[idx] = solution[idx];
            }
            const initial = countSolutions(n, top, bottom, left, right, givens, 2, 25000);
            if (initial.count !== 1 || initial.truncated)
                continue;
            // Prune redundant edge clues while preserving unique solution
            const clueRefs = [];
            for (let i = 0; i < n; i++) {
                clueRefs.push({ arr: top, i }, { arr: bottom, i }, { arr: left, i }, { arr: right, i });
            }
            PuzzleCore.shuffle(clueRefs, rng);
            const minKeep = Math.max(n * 2, Math.floor(clueRefs.length * cfg.clueKeep));
            let kept = clueRefs.length;
            for (const ref of clueRefs) {
                if (kept <= minKeep)
                    break;
                const saved = ref.arr[ref.i];
                ref.arr[ref.i] = 0;
                const res = countSolutions(n, top, bottom, left, right, givens, 2, 16000);
                if (res.count === 1 && !res.truncated) {
                    kept--;
                }
                else {
                    ref.arr[ref.i] = saved;
                }
            }
            return { size: n, difficulty, seed, top, bottom, left, right, givens, solution };
        }
        // Fallback: full clues + Latin square
        const solution = PuzzleCore.generateLatinSquare(n, rng);
        const top = new Array(n);
        const bottom = new Array(n);
        const left = new Array(n);
        const right = new Array(n);
        const givens = solution.map((v, i) => (i < n ? v : 0));
        for (let r = 0; r < n; r++) {
            const row = Array.from({ length: n }, (_, c) => solution[r * n + c]);
            left[r] = countVisible(row);
            right[r] = countVisible(row.slice().reverse());
        }
        for (let c = 0; c < n; c++) {
            const col = Array.from({ length: n }, (_, r) => solution[r * n + c]);
            top[c] = countVisible(col);
            bottom[c] = countVisible(col.slice().reverse());
        }
        return { size: n, difficulty, seed, top, bottom, left, right, givens, solution };
    }
    Towers.generate = generate;
    function evaluate(puzzle, values) {
        const n = puzzle.size;
        const cellError = new Array(n * n).fill(false);
        const topState = new Array(n).fill(-1);
        const bottomState = new Array(n).fill(-1);
        const leftState = new Array(n).fill(-1);
        const rightState = new Array(n).fill(-1);
        let filledCount = 0;
        for (let i = 0; i < n * n; i++)
            if (values[i] > 0)
                filledCount++;
        // Duplicate checks in rows and cols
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
            for (const arr of seen.values()) {
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
            }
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
            for (const arr of seen.values()) {
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
            }
        }
        let clueErrors = 0;
        let allCluesOk = true;
        const evalClue = (line, req) => {
            if (req <= 0)
                return -1;
            if (line.every(v => v > 0)) {
                const ok = countVisible(line) === req;
                if (!ok) {
                    clueErrors++;
                    allCluesOk = false;
                    return 2;
                }
                return 1;
            }
            allCluesOk = false;
            return 0;
        };
        for (let r = 0; r < n; r++) {
            const row = Array.from({ length: n }, (_, c) => values[r * n + c]);
            leftState[r] = evalClue(row, puzzle.left[r]);
            rightState[r] = evalClue(row.slice().reverse(), puzzle.right[r]);
        }
        for (let c = 0; c < n; c++) {
            const col = Array.from({ length: n }, (_, r) => values[r * n + c]);
            topState[c] = evalClue(col, puzzle.top[c]);
            bottomState[c] = evalClue(col.slice().reverse(), puzzle.bottom[c]);
        }
        let cellErrCount = 0;
        for (let i = 0; i < n * n; i++)
            if (cellError[i])
                cellErrCount++;
        const errorCount = cellErrCount + clueErrors;
        const solved = filledCount === n * n && errorCount === 0 && allCluesOk;
        return { cellError, topState, bottomState, leftState, rightState, filledCount, totalCells: n * n, errorCount, solved };
    }
    Towers.evaluate = evaluate;
    class Game {
        puzzle;
        values;
        notes; // bitmask (1 << d)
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
                if (this.values[i] > 0 && this.values[i] !== sol[i]) {
                    return { index: i, value: sol[i], fix: true };
                }
            }
            for (let i = 0; i < this.values.length; i++) {
                if (this.values[i] === 0) {
                    return { index: i, value: sol[i], fix: false };
                }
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
    Towers.Game = Game;
})(Towers || (Towers = {}));

// --- src/towers-ui.ts ---
"use strict";
function towersGame() {
    const storageKey = 'puzzle.towers.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Towers.Game.restore(savedObj.game) : null;
    let game = restored ?? new Towers.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let selected = 0;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 10;
        const total = game.puzzle.size + 2;
        const cell = Math.floor(Math.min((width - pad * 2) / total, (height - pad * 2) / total));
        const full = cell * total;
        const ox = Math.floor((width - full) / 2);
        const oy = Math.floor((height - full) / 2);
        return { cell, ox, oy, gx: ox + cell, gy: oy + cell, gw: cell * game.puzzle.size };
    }
    function hitCell(x, y, width, height) {
        const { cell, gx, gy } = layout(width, height);
        const c = Math.floor((x - gx) / cell);
        const r = Math.floor((y - gy) / cell);
        if (r < 0 || r >= game.puzzle.size || c < 0 || c >= game.puzzle.size)
            return -1;
        return r * game.puzzle.size + c;
    }
    function drawNotes(ctx, mask, n, x, y, cell, color) {
        if (mask === 0)
            return;
        const cols = n <= 4 ? 2 : 3;
        const rows = Math.ceil(n / cols);
        ctx.fillStyle = color;
        ctx.font = `600 ${Math.max(9, Math.round(cell * 0.24))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let d = 1; d <= n; d++) {
            if (!(mask & (1 << d)))
                continue;
            const idx = d - 1;
            const cr = Math.floor(idx / cols);
            const cc = idx % cols;
            const cx = x + ((cc + 0.5) / cols) * cell;
            const cy = y + ((cr + 0.5) / rows) * cell;
            ctx.fillText(String(d), cx, cy);
        }
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <g font-size="11" font-weight="700" text-anchor="middle" fill="var(--muted)" font-family="system-ui,sans-serif">
        <text x="40" y="18">2</text><text x="60" y="18">1</text><text x="80" y="18">3</text>
        <text x="18" y="44">2</text><text x="18" y="64">3</text><text x="18" y="84">1</text>
        <text x="102" y="44">2</text><text x="102" y="84">2</text>
      </g>
      <rect x="28" y="26" width="64" height="64" rx="5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
      <path d="M49.3 26v64M70.7 26v64M28 47.3h64M28 68.7h64" stroke="var(--line)" stroke-width="1.2"/>
      <g font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="38.7" y="42">2</text><text x="60" y="42" fill="var(--accent)">3</text><text x="81.3" y="42">1</text>
        <text x="38.7" y="63">1</text><text x="60" y="63">2</text><text x="81.3" y="63">3</text>
        <text x="38.7" y="85">3</text><text x="60" y="85">1</text><text x="81.3" y="85">2</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'towers',
        title: tx => tx.towersTitle,
        intro: tx => tx.towersIntro,
        rules: tx => [tx.towersRules1, tx.towersRules2, tx.towersRules3],
        modeLabels: tx => [tx.towersModeA, tx.towersModeB],
        preview,
        resumable: () => !game.won && game.started,
        numberPad: () => game.puzzle.size,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.towersStat,
                statValue: `${st.filledCount}/${st.totalCells}`,
                errorCount: st.errorCount,
                progressDone: st.filledCount,
                progressTotal: st.totalCells,
                title: tx.towersReady,
                subtitle: tx.towersSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Towers.Game(diff, seed);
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
            return h.fix ? tx.towersHintFix : tx.towersHintPlace.replace('{n}', String(h.value));
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, ox, oy, gx, gy, gw } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            // Perimeter clues
            ctx.font = `700 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const drawEdgeClue = (val, state, cx, cy) => {
                if (val <= 0)
                    return;
                ctx.fillStyle = state === 2 ? '#ef4444' : state === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = state === 1 ? 0.45 : 1;
                ctx.fillText(String(val), cx, cy);
            };
            for (let i = 0; i < n; i++) {
                drawEdgeClue(game.puzzle.top[i], st.topState[i], gx + (i + 0.5) * cell, oy + cell * 0.52);
                drawEdgeClue(game.puzzle.bottom[i], st.bottomState[i], gx + (i + 0.5) * cell, gy + gw + cell * 0.48);
                drawEdgeClue(game.puzzle.left[i], st.leftState[i], ox + cell * 0.52, gy + (i + 0.5) * cell);
                drawEdgeClue(game.puzzle.right[i], st.rightState[i], gx + gw + cell * 0.48, gy + (i + 0.5) * cell);
            }
            ctx.globalAlpha = 1;
            // Grid background
            ctx.fillStyle = colors.surface;
            ctx.fillRect(gx, gy, gw, gw);
            const selR = Math.floor(selected / n);
            const selC = selected % n;
            const selVal = game.values[selected];
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = gx + c * cell;
                    const y = gy + r * cell;
                    const v = game.values[idx];
                    const isGiven = game.puzzle.givens[idx] > 0;
                    if (idx === selected && !game.won) {
                        ctx.fillStyle = colors.wash;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if ((r === selR || c === selC) && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if (selVal > 0 && v === selVal && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (st.cellError[idx]) {
                        ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (v > 0) {
                        ctx.fillStyle = st.cellError[idx] ? '#ef4444' : isGiven ? colors.ink : colors.accent;
                        ctx.font = `${isGiven ? 800 : 600} ${Math.round(cell * 0.52)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(String(v), x + cell / 2, y + cell / 2 + 1);
                    }
                    else {
                        drawNotes(ctx, game.notes[idx], n, x, y, cell, colors.muted);
                    }
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            for (let i = 1; i < n; i++) {
                ctx.moveTo(gx, gy + i * cell + 0.5);
                ctx.lineTo(gx + gw, gy + i * cell + 0.5);
                ctx.moveTo(gx + i * cell + 0.5, gy);
                ctx.lineTo(gx + i * cell + 0.5, gy + gw);
            }
            ctx.stroke();
            // Selected outline
            if (!game.won && selected >= 0) {
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 2.5;
                ctx.strokeRect(gx + selC * cell + 1.5, gy + selR * cell + 1.5, cell - 3, cell - 3);
            }
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.2;
            ctx.strokeRect(gx, gy, gw, gw);
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / n);
                const hc = hintIdx % n;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3 + pulse * 2;
                ctx.strokeRect(gx + hc * cell + 2, gy + hr * cell + 2, cell - 4, cell - 4);
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, _altMode, width, height) => {
            const idx = hitCell(x, y, width, height);
            if (idx < 0)
                return false;
            selected = idx;
            hintIdx = -1;
            if (button === 2 && !game.won) {
                return game.setValue(idx, 0);
            }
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
registerBundle('towers', () => [towersGame()]);
