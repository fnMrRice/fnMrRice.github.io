"use strict";
// --- src/crosssums.ts ---
"use strict";
// Cross Sums (Kakuro): fill white cells with 1–9 without repeating in any run
// so each horizontal and vertical run sums to its diagonal clue.
var CrossSums;
(function (CrossSums) {
    const CONFIG = {
        easy: { width: 5, height: 5, extraBlocks: 2 },
        medium: { width: 6, height: 6, extraBlocks: 5 },
        hard: { width: 7, height: 7, extraBlocks: 9 },
    };
    // Precompute all 512 subsets of {1..9} indexed by (count, sum) -> array of bitmasks
    const SUBSETS = new Map();
    for (let mask = 1; mask < 512; mask++) {
        let cnt = 0;
        let sum = 0;
        for (let d = 1; d <= 9; d++) {
            if (mask & (1 << (d - 1))) {
                cnt++;
                sum += d;
            }
        }
        const key = `${cnt}:${sum}`;
        let arr = SUBSETS.get(key);
        if (!arr) {
            arr = [];
            SUBSETS.set(key, arr);
        }
        arr.push(mask);
    }
    function allowedDigitsMask(remCount, remSum, usedMask) {
        if (remCount === 0)
            return remSum === 0 ? 1 : 0; // special non-zero indicator
        if (remSum <= 0)
            return 0;
        const list = SUBSETS.get(`${remCount}:${remSum}`);
        if (!list)
            return 0;
        let union = 0;
        for (let i = 0; i < list.length; i++) {
            const m = list[i];
            if ((m & usedMask) === 0)
                union |= m;
        }
        return union;
    }
    function extractRuns(w, h, solid) {
        const across = [];
        const down = [];
        for (let r = 0; r < h; r++) {
            let c = 0;
            while (c < w) {
                if (!solid[r * w + c]) {
                    const start = c;
                    const cells = [];
                    while (c < w && !solid[r * w + c]) {
                        cells.push(r * w + c);
                        c++;
                    }
                    across.push({ clueCell: r * w + (start - 1), cells });
                }
                else {
                    c++;
                }
            }
        }
        for (let c = 0; c < w; c++) {
            let r = 0;
            while (r < h) {
                if (!solid[r * w + c]) {
                    const start = r;
                    const cells = [];
                    while (r < h && !solid[r * w + c]) {
                        cells.push(r * w + c);
                        r++;
                    }
                    down.push({ clueCell: (start - 1) * w + c, cells });
                }
                else {
                    r++;
                }
            }
        }
        return { across, down };
    }
    function validLayout(w, h, solid) {
        const { across, down } = extractRuns(w, h, solid);
        if (across.length === 0 || down.length === 0)
            return false;
        for (const run of across) {
            if (run.cells.length < 2 || run.cells.length > 5)
                return false;
            if (run.clueCell < 0 || !solid[run.clueCell])
                return false;
        }
        for (const run of down) {
            if (run.cells.length < 2 || run.cells.length > 5)
                return false;
            if (run.clueCell < 0 || !solid[run.clueCell])
                return false;
        }
        // Check all white cells are 4-connected
        const n = w * h;
        let first = -1;
        let totalWhite = 0;
        for (let i = 0; i < n; i++) {
            if (!solid[i]) {
                if (first < 0)
                    first = i;
                totalWhite++;
            }
        }
        if (totalWhite < 6)
            return false;
        const seen = new Uint8Array(n);
        const q = [first];
        seen[first] = 1;
        let head = 0;
        while (head < q.length) {
            const u = q[head++];
            const r = Math.floor(u / w);
            const c = u % w;
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                    continue;
                const ni = nr * w + nc;
                if (!solid[ni] && !seen[ni]) {
                    seen[ni] = 1;
                    q.push(ni);
                }
            }
        }
        return q.length === totalWhite;
    }
    function countSolutions(w, h, solid, runs, limit = 2, nodeLimit = 25000) {
        const n = w * h;
        const whiteCells = [];
        const cellH = new Int32Array(n).fill(-1);
        const cellV = new Int32Array(n).fill(-1);
        for (let i = 0; i < n; i++) {
            if (!solid[i])
                whiteCells.push(i);
        }
        for (let ri = 0; ri < runs.length; ri++) {
            const run = runs[ri];
            for (const ci of run.cells) {
                if (run.dir === 'across')
                    cellH[ci] = ri;
                else
                    cellV[ci] = ri;
            }
        }
        const vals = new Uint8Array(n);
        const runUsed = new Int32Array(runs.length);
        const runSum = new Int32Array(runs.length);
        const runRem = new Int32Array(runs.length);
        for (let ri = 0; ri < runs.length; ri++)
            runRem[ri] = runs[ri].cells.length;
        let solutions = 0;
        let sample = null;
        let nodes = 0;
        function dfs(filled) {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (filled === whiteCells.length) {
                solutions++;
                if (!sample)
                    sample = Array.from(vals);
                return;
            }
            // MRV: pick unfilled white cell with fewest valid digits
            let bestCell = -1;
            let bestMask = 0;
            let bestCnt = 10;
            for (let wi = 0; wi < whiteCells.length; wi++) {
                const idx = whiteCells[wi];
                if (vals[idx] !== 0)
                    continue;
                const hi = cellH[idx];
                const vi = cellV[idx];
                const hMask = allowedDigitsMask(runRem[hi], runs[hi].target - runSum[hi], runUsed[hi]);
                if (hMask === 0)
                    return;
                const vMask = allowedDigitsMask(runRem[vi], runs[vi].target - runSum[vi], runUsed[vi]);
                if (vMask === 0)
                    return;
                const mask = hMask & vMask;
                if (mask === 0)
                    return;
                // Popcount
                let cnt = 0;
                let m = mask;
                while (m) {
                    m &= m - 1;
                    cnt++;
                }
                if (cnt < bestCnt) {
                    bestCnt = cnt;
                    bestCell = idx;
                    bestMask = mask;
                    if (cnt === 1)
                        break;
                }
            }
            if (bestCell < 0)
                return;
            const hi = cellH[bestCell];
            const vi = cellV[bestCell];
            for (let d = 1; d <= 9; d++) {
                const bit = 1 << (d - 1);
                if ((bestMask & bit) === 0)
                    continue;
                if (solutions >= limit || nodes >= nodeLimit)
                    return;
                vals[bestCell] = d;
                runUsed[hi] |= bit;
                runUsed[vi] |= bit;
                runSum[hi] += d;
                runSum[vi] += d;
                runRem[hi]--;
                runRem[vi]--;
                dfs(filled + 1);
                runRem[hi]++;
                runRem[vi]++;
                runSum[hi] -= d;
                runSum[vi] -= d;
                runUsed[hi] ^= bit;
                runUsed[vi] ^= bit;
                vals[bestCell] = 0;
            }
        }
        dfs(0);
        return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
    }
    CrossSums.countSolutions = countSolutions;
    function fillRandomDigits(w, h, solid, rng) {
        const { across, down } = extractRuns(w, h, solid);
        const n = w * h;
        const whiteCells = [];
        const cellH = new Int32Array(n).fill(-1);
        const cellV = new Int32Array(n).fill(-1);
        for (let i = 0; i < n; i++)
            if (!solid[i])
                whiteCells.push(i);
        across.forEach((r, ri) => r.cells.forEach(c => { cellH[c] = ri; }));
        down.forEach((r, ri) => r.cells.forEach(c => { cellV[c] = ri; }));
        const vals = new Array(n).fill(0);
        const hUsed = new Int32Array(across.length);
        const vUsed = new Int32Array(down.length);
        const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        let steps = 0;
        function bt(pos) {
            if (steps++ > 4000)
                return false;
            if (pos === whiteCells.length)
                return true;
            const idx = whiteCells[pos];
            const hi = cellH[idx];
            const vi = cellV[idx];
            const used = hUsed[hi] | vUsed[vi];
            const order = PuzzleCore.shuffle(digits.slice(), rng);
            for (const d of order) {
                const bit = 1 << (d - 1);
                if (used & bit)
                    continue;
                vals[idx] = d;
                hUsed[hi] |= bit;
                vUsed[vi] |= bit;
                if (bt(pos + 1))
                    return true;
                hUsed[hi] ^= bit;
                vUsed[vi] ^= bit;
                vals[idx] = 0;
            }
            return false;
        }
        return bt(0) ? vals : null;
    }
    function buildPuzzleFrom(w, h, difficulty, seed, solid, solution) {
        const n = w * h;
        const { across, down } = extractRuns(w, h, solid);
        const acrossClues = new Array(n).fill(0);
        const downClues = new Array(n).fill(0);
        const runs = [];
        for (const r of across) {
            const target = r.cells.reduce((acc, idx) => acc + solution[idx], 0);
            acrossClues[r.clueCell] = target;
            runs.push({ clueCell: r.clueCell, dir: 'across', cells: r.cells, target });
        }
        for (const r of down) {
            const target = r.cells.reduce((acc, idx) => acc + solution[idx], 0);
            downClues[r.clueCell] = target;
            runs.push({ clueCell: r.clueCell, dir: 'down', cells: r.cells, target });
        }
        return { width: w, height: h, difficulty, seed, solid, acrossClues, downClues, runs, solution };
    }
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`crosssums:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const { width: w, height: h, extraBlocks } = cfg;
        const n = w * h;
        for (let attempt = 0; attempt < 350; attempt++) {
            const solid = new Array(n).fill(false);
            for (let c = 0; c < w; c++)
                solid[c] = true;
            for (let r = 0; r < h; r++)
                solid[r * w] = true;
            // Place random interior blocks
            const interior = [];
            for (let r = 1; r < h; r++) {
                for (let c = 1; c < w; c++)
                    interior.push(r * w + c);
            }
            PuzzleCore.shuffle(interior, rng);
            let placed = 0;
            for (const idx of interior) {
                if (placed >= extraBlocks)
                    break;
                solid[idx] = true;
                if (validLayout(w, h, solid)) {
                    placed++;
                }
                else {
                    solid[idx] = false;
                }
            }
            if (!validLayout(w, h, solid))
                continue;
            // Try several digit fillings on this valid layout
            for (let fillTry = 0; fillTry < 6; fillTry++) {
                const sol = fillRandomDigits(w, h, solid, rng);
                if (!sol)
                    continue;
                const p = buildPuzzleFrom(w, h, difficulty, actualSeed, solid, sol);
                const res = countSolutions(w, h, solid, p.runs, 2, 18000);
                if (res.count === 1 && !res.truncated)
                    return p;
            }
        }
        // Guaranteed unique 4x4 fallback (2x2 interior with unique clues 3, 4 / 3, 4? No, 1+2=3, 3+4=7, 1+3=4, 2+4=6 -> unique!)
        const solid = new Array(n).fill(true);
        const sol = new Array(n).fill(0);
        solid[1 * w + 1] = false;
        sol[1 * w + 1] = 1;
        solid[1 * w + 2] = false;
        sol[1 * w + 2] = 2;
        solid[2 * w + 1] = false;
        sol[2 * w + 1] = 3;
        solid[2 * w + 2] = false;
        sol[2 * w + 2] = 4;
        return buildPuzzleFrom(w, h, difficulty, actualSeed, solid, sol);
    }
    CrossSums.generate = generate;
    function validate(puzzle, values) {
        const n = puzzle.width * puzzle.height;
        let filledCount = 0;
        let totalWhite = 0;
        for (let i = 0; i < n; i++) {
            if (puzzle.solid[i])
                continue;
            totalWhite++;
            if (values[i] > 0)
                filledCount++;
        }
        const badCellSet = new Set();
        const badAcross = [];
        const badDown = [];
        const okAcross = [];
        const okDown = [];
        for (const run of puzzle.runs) {
            let sum = 0;
            let filled = 0;
            const seen = new Map();
            for (const idx of run.cells) {
                const v = values[idx];
                if (v > 0) {
                    sum += v;
                    filled++;
                    const arr = seen.get(v) ?? [];
                    arr.push(idx);
                    seen.set(v, arr);
                }
            }
            let hasDup = false;
            for (const arr of seen.values()) {
                if (arr.length > 1) {
                    hasDup = true;
                    for (const idx of arr)
                        badCellSet.add(idx);
                }
            }
            const full = filled === run.cells.length;
            const badSum = sum > run.target || (full && sum !== run.target);
            const isBad = hasDup || badSum;
            const isOk = full && !hasDup && sum === run.target;
            if (badSum) {
                for (const idx of run.cells)
                    if (values[idx] > 0)
                        badCellSet.add(idx);
            }
            if (run.dir === 'across') {
                if (isBad)
                    badAcross.push(run.clueCell);
                else if (isOk)
                    okAcross.push(run.clueCell);
            }
            else {
                if (isBad)
                    badDown.push(run.clueCell);
                else if (isOk)
                    okDown.push(run.clueCell);
            }
        }
        const errorCount = badAcross.length + badDown.length;
        const solved = filledCount === totalWhite
            && errorCount === 0
            && okAcross.length + okDown.length === puzzle.runs.length;
        return {
            solved,
            errorCount,
            filledCount,
            totalWhite,
            badCells: Array.from(badCellSet),
            badAcross,
            badDown,
            okAcross,
            okDown,
        };
    }
    CrossSums.validate = validate;
    function getHint(puzzle, values) {
        const n = puzzle.width * puzzle.height;
        for (let i = 0; i < n; i++) {
            if (puzzle.solid[i])
                continue;
            if (values[i] > 0 && values[i] !== puzzle.solution[i]) {
                return { index: i, value: puzzle.solution[i], fix: true };
            }
        }
        for (let i = 0; i < n; i++) {
            if (puzzle.solid[i])
                continue;
            if (values[i] === 0) {
                return { index: i, value: puzzle.solution[i], fix: false };
            }
        }
        return null;
    }
    CrossSums.getHint = getHint;
})(CrossSums || (CrossSums = {}));

// --- src/crosssums-ui.ts ---
"use strict";
const crosssumsGame = () => {
    const SAVE_KEY = 'puzzle.crosssums.v1';
    let puzzle = CrossSums.generate('easy');
    let values = new Array(puzzle.width * puzzle.height).fill(0);
    let notes = new Array(puzzle.width * puzzle.height).fill(0);
    let history = [];
    let selected = -1;
    let elapsed = 0;
    let hintCell = -1;
    let hintTimer = 0;
    function firstWhite(p) {
        return p.solid.findIndex(s => !s);
    }
    function initState() {
        values = new Array(puzzle.width * puzzle.height).fill(0);
        notes = new Array(puzzle.width * puzzle.height).fill(0);
        history = [];
        selected = firstWhite(puzzle);
        hintCell = -1;
    }
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.values) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = CrossSums.generate(diff, raw.seed);
        if (raw.values.length !== p.width * p.height)
            return false;
        puzzle = p;
        values = raw.values.map((v, i) => (p.solid[i] ? 0 : (typeof v === 'number' && v >= 0 && v <= 9 ? v : 0)));
        notes = Array.isArray(raw.notes) && raw.notes.length === p.width * p.height
            ? raw.notes.map(v => Number(v) || 0)
            : new Array(p.width * p.height).fill(0);
        history = [];
        selected = firstWhite(p);
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintCell = -1;
        return true;
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, values, notes, elapsed });
    }
    function cellAt(x, y, w, h) {
        const pad = 16;
        const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
        const ox = Math.floor((w - cell * puzzle.width) / 2);
        const oy = Math.floor((h - cell * puzzle.height) / 2);
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= puzzle.height || c < 0 || c >= puzzle.width)
            return -1;
        return r * puzzle.width + c;
    }
    const controller = {
        id: 'crosssums',
        title: tx => tx.crosssumsTitle,
        intro: tx => tx.crosssumsIntro,
        rules: tx => [tx.crosssumsRules1, tx.crosssumsRules2, tx.crosssumsRules3],
        modeLabels: tx => [tx.crosssumsModeA, tx.crosssumsModeB],
        numberPad: () => 9,
        preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="104" height="104" rx="8" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
      <rect x="8" y="8" width="104" height="35" fill="#25323d"/>
      <rect x="8" y="8" width="35" height="104" fill="#25323d"/>
      <g stroke="var(--line)" stroke-width="1.2">
        <line x1="43" y1="8" x2="43" y2="112"/><line x1="77" y1="8" x2="77" y2="112"/>
        <line x1="8" y1="43" x2="112" y2="43"/><line x1="8" y1="77" x2="112" y2="77"/>
      </g>
      <g stroke="rgba(255,255,255,0.4)" stroke-width="1">
        <line x1="43" y1="8" x2="77" y2="43"/><line x1="77" y1="8" x2="112" y2="43"/>
        <line x1="8" y1="43" x2="43" y2="77"/><line x1="8" y1="77" x2="43" y2="112"/>
      </g>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="11" fill="#f8fafc" text-anchor="middle">
        <text x="54" y="36">4</text><text x="88" y="36">6</text>
        <text x="33" y="56">3</text><text x="33" y="90">7</text>
      </g>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="18" fill="var(--ink)" text-anchor="middle">
        <text x="60" y="66">1</text><text x="95" y="66" fill="var(--accent)">2</text>
        <text x="60" y="100">3</text><text x="95" y="100">4</text>
      </g>
    `),
        resumable: () => {
            if (loadSave())
                return true;
            puzzle = CrossSums.generate('easy');
            initState();
            return false;
        },
        getInfo: tx => {
            const v = CrossSums.validate(puzzle, values);
            return {
                statLabel: tx.crosssumsStat,
                statValue: `${v.filledCount}/${v.totalWhite}`,
                errorCount: v.errorCount,
                progressDone: v.filledCount,
                progressTotal: Math.max(1, v.totalWhite),
                title: v.solved ? tx.won : tx.crosssumsReady,
                subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.crosssumsSub,
                won: v.solved,
                canUndo: history.length > 0,
                difficulty: puzzle.difficulty,
                seed: puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            puzzle = CrossSums.generate(diff, seed);
            initState();
            elapsed = 0;
            persist();
        },
        reset: () => {
            history.push({ values: values.slice(), notes: notes.slice() });
            values = new Array(puzzle.width * puzzle.height).fill(0);
            notes = new Array(puzzle.width * puzzle.height).fill(0);
            hintCell = -1;
            persist();
        },
        undo: () => {
            const prev = history.pop();
            if (!prev)
                return false;
            values = prev.values;
            notes = prev.notes;
            hintCell = -1;
            persist();
            return true;
        },
        hint: tx => {
            const h = CrossSums.getHint(puzzle, values);
            if (!h)
                return null;
            selected = h.index;
            hintCell = h.index;
            hintTimer = performance.now() + 2600;
            return h.fix ? tx.crosssumsHintFix : tx.crosssumsHintPlace.replace('{n}', String(h.value));
        },
        onPointerDown: (x, y, button, _altMode, w, h) => {
            const idx = cellAt(x, y, w, h);
            if (idx < 0 || puzzle.solid[idx])
                return false;
            selected = idx;
            if (button === 2 && (values[idx] !== 0 || notes[idx] !== 0)) {
                history.push({ values: values.slice(), notes: notes.slice() });
                values[idx] = 0;
                notes[idx] = 0;
                persist();
            }
            hintCell = -1;
            return true;
        },
        onDigit: (digit, altMode) => {
            if (selected < 0 || puzzle.solid[selected])
                return false;
            if (digit < 0 || digit > 9)
                return false;
            history.push({ values: values.slice(), notes: notes.slice() });
            if (history.length > 200)
                history.shift();
            if (digit === 0) {
                values[selected] = 0;
                notes[selected] = 0;
            }
            else if (altMode) {
                values[selected] = 0;
                notes[selected] = notes[selected] ^ (1 << digit);
            }
            else {
                values[selected] = values[selected] === digit ? 0 : digit;
                notes[selected] = 0;
            }
            hintCell = -1;
            persist();
            return true;
        },
        onArrow: (dr, dc) => {
            if (selected < 0) {
                selected = firstWhite(puzzle);
                return true;
            }
            let r = Math.floor(selected / puzzle.width);
            let c = selected % puzzle.width;
            for (let step = 0; step < puzzle.width * puzzle.height; step++) {
                r = (r + dr + puzzle.height) % puzzle.height;
                c = (c + dc + puzzle.width) % puzzle.width;
                const ni = r * puzzle.width + c;
                if (!puzzle.solid[ni]) {
                    selected = ni;
                    return true;
                }
            }
            return false;
        },
        draw: (ctx, w, h, colors, now) => {
            const pad = 16;
            const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
            const bw = cell * puzzle.width;
            const bh = cell * puzzle.height;
            const ox = Math.floor((w - bw) / 2);
            const oy = Math.floor((h - bh) / 2);
            const v = CrossSums.validate(puzzle, values);
            const badCells = new Set(v.badCells);
            const badAcross = new Set(v.badAcross);
            const badDown = new Set(v.badDown);
            const okAcross = new Set(v.okAcross);
            const okDown = new Set(v.okDown);
            ctx.fillStyle = colors.surface;
            ctx.fillRect(ox, oy, bw, bh);
            for (let i = 0; i < puzzle.width * puzzle.height; i++) {
                const r = Math.floor(i / puzzle.width);
                const c = i % puzzle.width;
                const x = ox + c * cell;
                const y = oy + r * cell;
                if (puzzle.solid[i]) {
                    ctx.fillStyle = colors.dark ? '#111827' : '#25323d';
                    ctx.fillRect(x, y, cell, cell);
                    const ac = puzzle.acrossClues[i];
                    const dc = puzzle.downClues[i];
                    if (ac > 0 || dc > 0) {
                        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(x, y);
                        ctx.lineTo(x + cell, y + cell);
                        ctx.stroke();
                        ctx.font = `700 ${Math.max(10, Math.round(cell * 0.28))}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        if (ac > 0) {
                            ctx.fillStyle = badAcross.has(i) ? '#f87171' : okAcross.has(i) ? '#34d399' : '#f8fafc';
                            ctx.fillText(String(ac), x + cell * 0.72, y + cell * 0.28);
                        }
                        if (dc > 0) {
                            ctx.fillStyle = badDown.has(i) ? '#f87171' : okDown.has(i) ? '#34d399' : '#f8fafc';
                            ctx.fillText(String(dc), x + cell * 0.28, y + cell * 0.74);
                        }
                    }
                }
                else {
                    if (badCells.has(i)) {
                        ctx.fillStyle = colors.dark ? 'rgba(239,68,68,0.28)' : 'rgba(239,68,68,0.16)';
                        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
                    }
                    if (i === selected) {
                        ctx.fillStyle = colors.dark ? 'rgba(96,165,250,0.22)' : 'rgba(37,99,235,0.14)';
                        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
                    }
                    const val = values[i];
                    if (val > 0) {
                        ctx.fillStyle = badCells.has(i) ? '#ef4444' : colors.ink;
                        ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(String(val), x + cell / 2, y + cell / 2 + 1);
                    }
                    else if (notes[i] > 0) {
                        ctx.fillStyle = colors.muted;
                        ctx.font = `600 ${Math.max(9, Math.round(cell * 0.22))}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        for (let d = 1; d <= 9; d++) {
                            if ((notes[i] & (1 << d)) === 0)
                                continue;
                            const gr = Math.floor((d - 1) / 3);
                            const gc = (d - 1) % 3;
                            ctx.fillText(String(d), x + cell * (0.22 + gc * 0.28), y + cell * (0.24 + gr * 0.26));
                        }
                    }
                    if (i === hintCell && now < hintTimer) {
                        ctx.strokeStyle = '#f59e0b';
                        ctx.lineWidth = 3;
                        ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
                    }
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            for (let r = 0; r <= puzzle.height; r++) {
                ctx.beginPath();
                ctx.moveTo(ox, oy + r * cell + 0.5);
                ctx.lineTo(ox + bw, oy + r * cell + 0.5);
                ctx.stroke();
            }
            for (let c = 0; c <= puzzle.width; c++) {
                ctx.beginPath();
                ctx.moveTo(ox + c * cell + 0.5, oy);
                ctx.lineTo(ox + c * cell + 0.5, oy + bh);
                ctx.stroke();
            }
            if (selected >= 0) {
                const sr = Math.floor(selected / puzzle.width);
                const sc = selected % puzzle.width;
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 2.5;
                ctx.strokeRect(ox + sc * cell + 1.5, oy + sr * cell + 1.5, cell - 3, cell - 3);
            }
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2;
            ctx.strokeRect(ox, oy, bw, bh);
        },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    };
    return puzzleShell.register(controller);
};
registerBundle('crosssums', () => [crosssumsGame()]);
