"use strict";
// --- src/calcudoku.ts ---
"use strict";
var Calcudoku;
(function (Calcudoku) {
    Calcudoku.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 4, maxCage: 2 },
        medium: { n: 5, maxCage: 3 },
        hard: { n: 6, maxCage: 3 },
    };
    function cageLabel(cage) {
        if (cage.op === '=')
            return String(cage.target);
        const sym = cage.op === '*' ? '×' : cage.op === '/' ? '÷' : cage.op === '-' ? '−' : '+';
        return `${cage.target}${sym}`;
    }
    Calcudoku.cageLabel = cageLabel;
    function checkCageComplete(cage, vals) {
        const nums = cage.cells.map(i => vals[i]);
        if (nums.some(v => v <= 0))
            return false;
        if (cage.op === '=')
            return nums[0] === cage.target;
        if (cage.op === '+') {
            let s = 0;
            for (const v of nums)
                s += v;
            return s === cage.target;
        }
        if (cage.op === '*') {
            let p = 1;
            for (const v of nums)
                p *= v;
            return p === cage.target;
        }
        if (cage.op === '-' && nums.length === 2) {
            return Math.abs(nums[0] - nums[1]) === cage.target;
        }
        if (cage.op === '/' && nums.length === 2) {
            const a = Math.max(nums[0], nums[1]);
            const b = Math.min(nums[0], nums[1]);
            return b > 0 && a === b * cage.target;
        }
        return false;
    }
    Calcudoku.checkCageComplete = checkCageComplete;
    function countSolutions(n, cages, limit = 2, nodeLimit = 35000) {
        const total = n * n;
        const cellCage = new Int32Array(total);
        for (const cage of cages) {
            for (const idx of cage.cells)
                cellCage[idx] = cage.id;
        }
        const grid = new Int8Array(total);
        const rowMask = new Int32Array(n);
        const colMask = new Int32Array(n);
        const fullMask = ((1 << (n + 1)) - 2);
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function cageFeasible(cage) {
            let filled = 0;
            let sum = 0;
            let prod = 1;
            let firstVal = 0;
            let secondVal = 0;
            for (let i = 0; i < cage.cells.length; i++) {
                const v = grid[cage.cells[i]];
                if (v > 0) {
                    filled++;
                    sum += v;
                    prod *= v;
                    if (filled === 1)
                        firstVal = v;
                    else if (filled === 2)
                        secondVal = v;
                }
            }
            const rem = cage.cells.length - filled;
            if (rem === 0) {
                if (cage.op === '=')
                    return firstVal === cage.target;
                if (cage.op === '+')
                    return sum === cage.target;
                if (cage.op === '*')
                    return prod === cage.target;
                if (cage.op === '-')
                    return Math.abs(firstVal - secondVal) === cage.target;
                if (cage.op === '/') {
                    const hi = Math.max(firstVal, secondVal);
                    const lo = Math.min(firstVal, secondVal);
                    return lo > 0 && hi === lo * cage.target;
                }
                return false;
            }
            // Partial pruning
            if (cage.op === '+') {
                if (sum + rem > cage.target || sum + rem * n < cage.target)
                    return false;
            }
            else if (cage.op === '*') {
                if (cage.target % prod !== 0)
                    return false;
            }
            else if (cage.op === '-' && filled === 1) {
                const hi = firstVal + cage.target;
                const lo = firstVal - cage.target;
                if ((hi > n) && (lo < 1))
                    return false;
            }
            else if (cage.op === '/' && filled === 1) {
                const mul = firstVal * cage.target;
                const divOk = firstVal % cage.target === 0 && firstVal / cage.target >= 1;
                if (mul > n && !divOk)
                    return false;
            }
            return true;
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            let bestIdx = -1;
            let bestMask = 0;
            let bestScore = 1e9;
            for (let i = 0; i < total; i++) {
                if (grid[i] !== 0)
                    continue;
                const r = Math.floor(i / n);
                const c = i % n;
                const avail = fullMask & ~(rowMask[r] | colMask[c]);
                if (avail === 0)
                    return;
                const cage = cages[cellCage[i]];
                // For 1-cell cages, force exact value immediately
                if (cage.op === '=') {
                    const bit = 1 << cage.target;
                    if (!(avail & bit))
                        return;
                    bestIdx = i;
                    bestMask = bit;
                    break;
                }
                let pop = 0;
                for (let m = avail; m; m &= m - 1)
                    pop++;
                let remCage = 0;
                for (const ci of cage.cells)
                    if (grid[ci] === 0)
                        remCage++;
                const score = pop * 10 + remCage;
                if (score < bestScore) {
                    bestScore = score;
                    bestIdx = i;
                    bestMask = avail;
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
            const cage = cages[cellCage[bestIdx]];
            for (let d = 1; d <= n; d++) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const bit = 1 << d;
                if (!(bestMask & bit))
                    continue;
                grid[bestIdx] = d;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
                if (cageFeasible(cage))
                    search();
                grid[bestIdx] = 0;
                rowMask[r] = rowMask[r] ^ bit;
                colMask[c] = colMask[c] ^ bit;
            }
        }
        search();
        return { count: solutions, solution: firstSol };
    }
    Calcudoku.countSolutions = countSolutions;
    function partitionCages(n, maxCage, solution, rng) {
        const total = n * n;
        const assigned = new Uint8Array(total);
        const cages = [];
        const order = Array.from({ length: total }, (_, i) => i);
        PuzzleCore.shuffle(order, rng);
        for (const start of order) {
            if (assigned[start])
                continue;
            assigned[start] = 1;
            const cells = [start];
            const desired = rng() < 0.14 ? 1 : (maxCage >= 3 && rng() < 0.42 ? 3 : 2);
            while (cells.length < desired) {
                const frontier = [];
                for (const cur of cells) {
                    const r = Math.floor(cur / n);
                    const c = cur % n;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                            const ni = nr * n + nc;
                            if (!assigned[ni] && !frontier.includes(ni))
                                frontier.push(ni);
                        }
                    }
                }
                if (frontier.length === 0)
                    break;
                const next = frontier[Math.floor(rng() * frontier.length)];
                assigned[next] = 1;
                cells.push(next);
            }
            cells.sort((a, b) => a - b);
            const vals = cells.map(i => solution[i]);
            let op = '=';
            let target = vals[0];
            if (cells.length === 2) {
                const a = Math.max(vals[0], vals[1]);
                const b = Math.min(vals[0], vals[1]);
                const ops = ['+', '-', '*'];
                if (a % b === 0)
                    ops.push('/');
                op = ops[Math.floor(rng() * ops.length)];
                target = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a / b;
            }
            else if (cells.length >= 3) {
                const prod = vals.reduce((acc, v) => acc * v, 1);
                op = prod <= 90 && rng() < 0.5 ? '*' : '+';
                target = op === '*' ? prod : vals.reduce((acc, v) => acc + v, 0);
            }
            cages.push({ id: cages.length, cells, op, target });
        }
        return cages;
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const rng = PuzzleCore.createRng(`calcudoku:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 90; attempt++) {
            const solution = PuzzleCore.generateLatinSquare(n, rng);
            const cages = partitionCages(n, cfg.maxCage, solution, rng);
            const check = countSolutions(n, cages, 2, 18000);
            if (check.count === 1) {
                const cellCage = new Array(n * n).fill(0);
                for (const cage of cages)
                    for (const idx of cage.cells)
                        cellCage[idx] = cage.id;
                return { size: n, difficulty, seed, cages, cellCage, solution };
            }
        }
        // Fallback: 1-cell cages + guaranteed unique pairs
        const solution = PuzzleCore.generateLatinSquare(n, rng);
        const cages = solution.map((v, i) => ({ id: i, cells: [i], op: '=', target: v }));
        const cellCage = solution.map((_, i) => i);
        return { size: n, difficulty, seed, cages, cellCage, solution };
    }
    Calcudoku.generate = generate;
    function evaluate(puzzle, values) {
        const n = puzzle.size;
        const total = n * n;
        const cellError = new Array(total).fill(false);
        const cageState = new Array(puzzle.cages.length).fill(0);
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
        let cageErrors = 0;
        let allCagesOk = true;
        for (const cage of puzzle.cages) {
            const full = cage.cells.every(i => values[i] > 0);
            if (!full) {
                cageState[cage.id] = 0;
                allCagesOk = false;
            }
            else if (checkCageComplete(cage, values)) {
                cageState[cage.id] = 1;
            }
            else {
                cageState[cage.id] = 2;
                cageErrors++;
                allCagesOk = false;
            }
        }
        let cellErrCount = 0;
        for (let i = 0; i < total; i++)
            if (cellError[i])
                cellErrCount++;
        const errorCount = cellErrCount + cageErrors;
        const solved = filledCount === total && errorCount === 0 && allCagesOk;
        return { cellError, cageState, filledCount, totalCells: total, errorCount, solved };
    }
    Calcudoku.evaluate = evaluate;
    class Game {
        puzzle;
        values;
        notes;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.values = new Array(this.puzzle.size * this.puzzle.size).fill(0);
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
            if (index < 0 || index >= this.values.length || this.values[index] > 0)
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
            this.values.fill(0);
            this.notes.fill(0);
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
            game.started = game.history.length > 0 || game.values.some(v => v > 0) || game.notes.some(n => n !== 0);
            game.won = game.status.solved;
            return game;
        }
    }
    Calcudoku.Game = Game;
})(Calcudoku || (Calcudoku = {}));

// --- src/calcudoku-ui.ts ---
"use strict";
function calcudokuGame() {
    const storageKey = 'puzzle.calcudoku.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Calcudoku.Game.restore(savedObj.game) : null;
    let game = restored ?? new Calcudoku.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let selected = 0;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 14;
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
    function drawNotes(ctx, mask, n, x, y, cell, color) {
        if (mask === 0)
            return;
        const cols = n <= 4 ? 2 : 3;
        const rows = Math.ceil(n / cols);
        ctx.fillStyle = color;
        ctx.font = `600 ${Math.max(9, Math.round(cell * 0.2))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const topOff = cell * 0.26;
        const usableH = cell - topOff - 4;
        for (let d = 1; d <= n; d++) {
            if (!(mask & (1 << d)))
                continue;
            const idx = d - 1;
            const cr = Math.floor(idx / cols);
            const cc = idx % cols;
            ctx.fillText(String(d), x + ((cc + 0.5) / cols) * cell, y + topOff + ((cr + 0.5) / rows) * usableH);
        }
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="80" height="40" fill="var(--wash)" opacity="0.5"/>
      <rect x="80" y="0" width="40" height="80" fill="var(--match)" opacity="0.45"/>
      <rect x="0" y="40" width="40" height="80" fill="var(--match)" opacity="0.45"/>
      <rect x="40" y="80" width="80" height="40" fill="var(--wash)" opacity="0.5"/>
      <path d="M40 0v120M80 0v120M0 40h120M0 80h120" stroke="var(--line)" stroke-width="1"/>
      <path d="M80 0v80H40V40H0 M40 40v80 M40 80h80" fill="none" stroke="var(--ink)" stroke-width="2.8"/>
      <g font-size="11" font-weight="700" fill="var(--accent)" font-family="system-ui,sans-serif">
        <text x="6" y="14">5+</text><text x="86" y="14">6×</text><text x="6" y="54">1−</text><text x="46" y="54">2</text><text x="46" y="94">3+</text>
      </g>
      <g font-size="17" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="20" y="32">2</text><text x="60" y="32">3</text><text x="100" y="32">1</text>
        <text x="60" y="72">2</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'calcudoku',
        title: tx => tx.calcudokuTitle,
        intro: tx => tx.calcudokuIntro,
        rules: tx => [tx.calcudokuRules1, tx.calcudokuRules2, tx.calcudokuRules3],
        modeLabels: tx => [tx.calcudokuModeA, tx.calcudokuModeB],
        preview,
        resumable: () => !game.won && game.started,
        numberPad: () => game.puzzle.size,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.calcudokuStat,
                statValue: `${st.filledCount}/${st.totalCells}`,
                errorCount: st.errorCount,
                progressDone: st.filledCount,
                progressTotal: st.totalCells,
                title: tx.calcudokuReady,
                subtitle: tx.calcudokuSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Calcudoku.Game(diff, seed);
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
            return h.fix ? tx.calcudokuHintFix : tx.calcudokuHintPlace.replace('{n}', String(h.value));
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            const selR = Math.floor(selected / n);
            const selC = selected % n;
            const selVal = game.values[selected];
            ctx.fillStyle = colors.surface;
            ctx.fillRect(ox, oy, bw, bw);
            // Cell backgrounds & numbers
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const cageId = game.puzzle.cellCage[idx];
                    const cageErr = st.cageState[cageId] === 2;
                    const v = game.values[idx];
                    if (cageErr || st.cellError[idx]) {
                        ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if (idx === selected && !game.won) {
                        ctx.fillStyle = colors.wash;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if (selVal > 0 && v === selVal && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if ((r === selR || c === selC) && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (v > 0) {
                        ctx.fillStyle = st.cellError[idx] || cageErr ? '#ef4444' : colors.accent;
                        ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(String(v), x + cell / 2, y + cell * 0.58);
                    }
                    else {
                        drawNotes(ctx, game.notes[idx], n, x, y, cell, colors.muted);
                    }
                }
            }
            // Thin internal grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 1; i < n; i++) {
                ctx.moveTo(ox, oy + i * cell + 0.5);
                ctx.lineTo(ox + bw, oy + i * cell + 0.5);
                ctx.moveTo(ox + i * cell + 0.5, oy);
                ctx.lineTo(ox + i * cell + 0.5, oy + bw);
            }
            ctx.stroke();
            // Bold cage borders
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const id = game.puzzle.cellCage[r * n + c];
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    if (c + 1 < n && game.puzzle.cellCage[r * n + c + 1] !== id) {
                        ctx.moveTo(x + cell, y);
                        ctx.lineTo(x + cell, y + cell);
                    }
                    if (r + 1 < n && game.puzzle.cellCage[(r + 1) * n + c] !== id) {
                        ctx.moveTo(x, y + cell);
                        ctx.lineTo(x + cell, y + cell);
                    }
                }
            }
            ctx.stroke();
            ctx.strokeRect(ox, oy, bw, bw);
            // Cage target labels
            ctx.font = `700 ${Math.max(10, Math.round(cell * 0.22))}px system-ui, sans-serif`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            for (const cage of game.puzzle.cages) {
                const first = cage.cells[0];
                const r = Math.floor(first / n);
                const c = first % n;
                const cst = st.cageState[cage.id];
                ctx.fillStyle = cst === 2 ? '#ef4444' : cst === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = cst === 1 ? 0.5 : 1;
                ctx.fillText(Calcudoku.cageLabel(cage), ox + c * cell + 5, oy + r * cell + 4);
            }
            ctx.globalAlpha = 1;
            // Selected outline
            if (!game.won && selected >= 0) {
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 2.4;
                ctx.strokeRect(ox + selC * cell + 2, oy + selR * cell + 2, cell - 4, cell - 4);
            }
            // Hint pulse
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / n);
                const hc = hintIdx % n;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3 + pulse * 2;
                ctx.strokeRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4);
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
registerBundle('calcudoku', () => [calcudokuGame()]);
