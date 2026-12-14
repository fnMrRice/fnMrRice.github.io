"use strict";
// --- src/filling.ts ---
"use strict";
// Filling (Fillomino): fill every cell with a digit so each orthogonal component
// of identical digits has area equal to that digit, and no two same-digit regions touch.
var Filling;
(function (Filling) {
    const DIRS = [
        [-1, 0], [1, 0], [0, -1], [0, 1],
    ];
    const CONFIG = {
        easy: { width: 5, height: 5, maxDigit: 5, minGivenRatio: 0.38 },
        medium: { width: 6, height: 6, maxDigit: 6, minGivenRatio: 0.34 },
        hard: { width: 7, height: 7, maxDigit: 7, minGivenRatio: 0.30 },
    };
    function generatePartition(w, h, maxDigit, rng) {
        const n = w * h;
        const reg = new Int32Array(n).fill(-1);
        const sizes = [];
        let regId = 0;
        for (let start = 0; start < n; start++) {
            if (reg[start] !== -1)
                continue;
            const r = rng();
            let target = 1;
            if (r < 0.14)
                target = 1;
            else if (r < 0.38)
                target = 2;
            else if (r < 0.64)
                target = 3;
            else if (r < 0.85)
                target = Math.min(4, maxDigit);
            else
                target = Math.min(maxDigit, 4 + Math.floor(rng() * (maxDigit - 3)));
            const cells = [start];
            reg[start] = regId;
            const forbiddenSizes = () => {
                const bad = new Set();
                for (const u of cells) {
                    const ur = Math.floor(u / w);
                    const uc = u % w;
                    for (const [dr, dc] of DIRS) {
                        const nr = ur + dr;
                        const nc = uc + dc;
                        if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                            continue;
                        const nreg = reg[nr * w + nc];
                        if (nreg !== -1 && nreg !== regId)
                            bad.add(sizes[nreg]);
                    }
                }
                return bad;
            };
            while (cells.length < maxDigit) {
                const bad = forbiddenSizes();
                if (cells.length >= target && !bad.has(cells.length))
                    break;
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
                if (frontier.length === 0)
                    break;
                const pick = frontier[Math.floor(rng() * frontier.length)];
                reg[pick] = regId;
                cells.push(pick);
            }
            sizes.push(cells.length);
            regId++;
        }
        // Verify no two adjacent regions have the same size
        for (let i = 0; i < n; i++) {
            const r = Math.floor(i / w);
            const c = i % w;
            const ri = reg[i];
            const si = sizes[ri];
            if (si < 1 || si > maxDigit)
                return null;
            if (c + 1 < w) {
                const rj = reg[i + 1];
                if (rj !== ri && sizes[rj] === si)
                    return null;
            }
            if (r + 1 < h) {
                const rj = reg[i + w];
                if (rj !== ri && sizes[rj] === si)
                    return null;
            }
        }
        const sol = new Array(n);
        for (let i = 0; i < n; i++)
            sol[i] = sizes[reg[i]];
        return sol;
    }
    function countSolutions(w, h, givens, maxDigit, limit = 2, nodeLimit = 30000) {
        const n = w * h;
        const init = Int8Array.from(givens);
        let solutions = 0;
        let sample = null;
        let nodes = 0;
        const compId = new Int32Array(n);
        const compSize = new Int32Array(n);
        const seen = new Uint8Array(n);
        const q = new Int32Array(n);
        function computeComponents(g) {
            compId.fill(-1);
            let cid = 0;
            for (let i = 0; i < n; i++) {
                const d = g[i];
                if (d === 0 || compId[i] !== -1)
                    continue;
                let head = 0;
                let tail = 0;
                q[tail++] = i;
                compId[i] = cid;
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
                        if (compId[ni] === -1 && g[ni] === d) {
                            compId[ni] = cid;
                            q[tail++] = ni;
                        }
                    }
                }
                compSize[cid] = tail;
                cid++;
            }
            return cid;
        }
        function canPlace(g, idx, d) {
            const r = Math.floor(idx / w);
            const c = idx % w;
            let total = 1;
            const seenCids = [];
            for (const [dr, dc] of DIRS) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                    continue;
                const ni = nr * w + nc;
                if (g[ni] === d) {
                    const cid = compId[ni];
                    if (!seenCids.includes(cid)) {
                        seenCids.push(cid);
                        total += compSize[cid];
                    }
                }
            }
            return total <= d;
        }
        function propagate(g) {
            let changed = true;
            while (changed) {
                changed = false;
                const numC = computeComponents(g);
                // Check component sizes and forced expansions
                const checkedComp = new Uint8Array(numC);
                for (let i = 0; i < n; i++) {
                    const d = g[i];
                    if (d === 0)
                        continue;
                    const cid = compId[i];
                    if (checkedComp[cid])
                        continue;
                    checkedComp[cid] = 1;
                    const sz = compSize[cid];
                    if (sz > d)
                        return false;
                    if (sz === d)
                        continue;
                    // BFS reachable cells for this incomplete component
                    seen.fill(0);
                    let head = 0;
                    let tail = 0;
                    // Seed with all cells in this component
                    for (let k = 0; k < n; k++) {
                        if (compId[k] === cid) {
                            seen[k] = 1;
                            q[tail++] = k;
                        }
                    }
                    const emptyFound = [];
                    while (head < tail && tail <= d + 1) {
                        const u = q[head++];
                        const ur = Math.floor(u / w);
                        const uc = u % w;
                        for (const [dr, dc] of DIRS) {
                            const nr = ur + dr;
                            const nc = uc + dc;
                            if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                                continue;
                            const ni = nr * w + nc;
                            if (seen[ni])
                                continue;
                            const nv = g[ni];
                            if (nv === d) {
                                const ncid = compId[ni];
                                if (compSize[ncid] + sz <= d) {
                                    seen[ni] = 1;
                                    q[tail++] = ni;
                                }
                            }
                            else if (nv === 0 && canPlace(g, ni, d)) {
                                seen[ni] = 1;
                                q[tail++] = ni;
                                emptyFound.push(ni);
                            }
                        }
                    }
                    if (tail < d)
                        return false;
                    if (tail === d && emptyFound.length > 0) {
                        for (const ei of emptyFound)
                            g[ei] = d;
                        changed = true;
                        break;
                    }
                }
                if (changed)
                    continue;
                // Check single-candidate empty cells
                for (let i = 0; i < n; i++) {
                    if (g[i] !== 0)
                        continue;
                    let only = 0;
                    let cnt = 0;
                    for (let d = 1; d <= maxDigit; d++) {
                        if (canPlace(g, i, d)) {
                            only = d;
                            cnt++;
                            if (cnt > 1)
                                break;
                        }
                    }
                    if (cnt === 0)
                        return false;
                    if (cnt === 1) {
                        g[i] = only;
                        changed = true;
                        break;
                    }
                }
            }
            return true;
        }
        function dfs(g) {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (!propagate(g))
                return;
            // Pick MRV empty cell, preferring cells adjacent to incomplete components
            computeComponents(g);
            let bestIdx = -1;
            let bestScore = 1e9;
            let bestCands = [];
            for (let i = 0; i < n; i++) {
                if (g[i] !== 0)
                    continue;
                const r = Math.floor(i / w);
                const c = i % w;
                const cands = [];
                const preferred = [];
                let minSlack = 99;
                for (const [dr, dc] of DIRS) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                        continue;
                    const ni = nr * w + nc;
                    const nd = g[ni];
                    if (nd > 0) {
                        const slack = nd - compSize[compId[ni]];
                        if (slack > 0 && slack < minSlack)
                            minSlack = slack;
                        if (slack > 0 && !preferred.includes(nd))
                            preferred.push(nd);
                    }
                }
                for (let d = 1; d <= maxDigit; d++) {
                    if (canPlace(g, i, d))
                        cands.push(d);
                }
                if (cands.length === 0)
                    return;
                // Order preferred digits first
                const ordered = [
                    ...preferred.filter(d => cands.includes(d)),
                    ...cands.filter(d => !preferred.includes(d)),
                ];
                const score = (minSlack < 99 ? minSlack * 10 : 500) + cands.length;
                if (score < bestScore) {
                    bestScore = score;
                    bestIdx = i;
                    bestCands = ordered;
                }
            }
            if (bestIdx < 0) {
                // Verify all components match their digit
                for (let i = 0; i < n; i++) {
                    if (compSize[compId[i]] !== g[i])
                        return;
                }
                solutions++;
                if (!sample)
                    sample = Array.from(g);
                return;
            }
            for (const d of bestCands) {
                if (solutions >= limit || nodes >= nodeLimit)
                    return;
                const next = g.slice();
                next[bestIdx] = d;
                dfs(next);
            }
        }
        dfs(init);
        return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Filling.countSolutions = countSolutions;
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`filling:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const { width: w, height: h, maxDigit } = cfg;
        const n = w * h;
        const minGivens = Math.max(6, Math.round(n * cfg.minGivenRatio));
        for (let attempt = 0; attempt < 500; attempt++) {
            const sol = generatePartition(w, h, maxDigit, rng);
            if (!sol)
                continue;
            const givens = sol.slice();
            let remaining = n;
            const order = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
            for (const idx of order) {
                if (remaining <= minGivens)
                    break;
                const saved = givens[idx];
                givens[idx] = 0;
                const res = countSolutions(w, h, givens, maxDigit, 2, 8000);
                if (res.count === 1 && !res.truncated) {
                    remaining--;
                }
                else {
                    givens[idx] = saved;
                }
            }
            const finalCheck = countSolutions(w, h, givens, maxDigit, 2, 25000);
            if (finalCheck.count === 1 && !finalCheck.truncated) {
                return { width: w, height: h, maxDigit, difficulty, seed: actualSeed, givens, solution: sol };
            }
        }
        // Fallback: deterministic checkerboard of 1s and 2s
        const sol = new Array(n).fill(1);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c += 2) {
                if (c + 1 < w && r % 2 === 0) {
                    sol[r * w + c] = 2;
                    sol[r * w + c + 1] = 2;
                }
            }
        }
        return { width: w, height: h, maxDigit, difficulty, seed: actualSeed, givens: sol.slice(), solution: sol };
    }
    Filling.generate = generate;
    function validate(puzzle, values) {
        const { width: w, height: h } = puzzle;
        const n = w * h;
        const seen = new Uint8Array(n);
        const badSet = new Set();
        const completeSet = new Set();
        let filledCount = 0;
        for (let i = 0; i < n; i++) {
            if (values[i] > 0)
                filledCount++;
        }
        for (let i = 0; i < n; i++) {
            const d = values[i];
            if (d === 0 || seen[i])
                continue;
            const comp = [i];
            seen[i] = 1;
            let head = 0;
            let touchesEmpty = false;
            while (head < comp.length) {
                const u = comp[head++];
                const r = Math.floor(u / w);
                const c = u % w;
                for (const [dr, dc] of DIRS) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                        continue;
                    const ni = nr * w + nc;
                    if (values[ni] === 0)
                        touchesEmpty = true;
                    else if (!seen[ni] && values[ni] === d) {
                        seen[ni] = 1;
                        comp.push(ni);
                    }
                }
            }
            if (comp.length > d || (comp.length < d && !touchesEmpty)) {
                for (const u of comp)
                    badSet.add(u);
            }
            else if (comp.length === d) {
                for (const u of comp)
                    completeSet.add(u);
            }
        }
        const solved = filledCount === n && badSet.size === 0 && completeSet.size === n;
        return {
            solved,
            errorCount: badSet.size,
            filledCount,
            totalCells: n,
            badCells: Array.from(badSet),
            completeCells: Array.from(completeSet),
        };
    }
    Filling.validate = validate;
    function getHint(puzzle, values) {
        const n = puzzle.width * puzzle.height;
        for (let i = 0; i < n; i++) {
            if (values[i] > 0 && values[i] !== puzzle.solution[i]) {
                return { index: i, value: puzzle.solution[i], fix: true };
            }
        }
        for (let i = 0; i < n; i++) {
            if (values[i] === 0) {
                return { index: i, value: puzzle.solution[i], fix: false };
            }
        }
        return null;
    }
    Filling.getHint = getHint;
})(Filling || (Filling = {}));

// --- src/filling-ui.ts ---
"use strict";
const fillingGame = () => {
    const SAVE_KEY = 'puzzle.filling.v1';
    const LIGHT_TINTS = [
        'transparent',
        'rgba(239,68,68,0.12)',
        'rgba(245,158,11,0.14)',
        'rgba(16,185,129,0.13)',
        'rgba(59,130,246,0.13)',
        'rgba(139,92,246,0.13)',
        'rgba(236,72,153,0.13)',
        'rgba(20,184,166,0.13)',
    ];
    const DARK_TINTS = [
        'transparent',
        'rgba(248,113,113,0.16)',
        'rgba(251,191,36,0.16)',
        'rgba(52,211,153,0.16)',
        'rgba(96,165,250,0.16)',
        'rgba(167,139,250,0.16)',
        'rgba(244,114,182,0.16)',
        'rgba(45,212,191,0.16)',
    ];
    let puzzle = Filling.generate('easy');
    let values = puzzle.givens.slice();
    let notes = new Array(puzzle.width * puzzle.height).fill(0);
    let history = [];
    let selected = -1;
    let elapsed = 0;
    let hintCell = -1;
    let hintTimer = 0;
    function initState() {
        values = puzzle.givens.slice();
        notes = new Array(puzzle.width * puzzle.height).fill(0);
        history = [];
        selected = values.findIndex(v => v === 0);
        hintCell = -1;
    }
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.values) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Filling.generate(diff, raw.seed);
        if (raw.values.length !== p.width * p.height)
            return false;
        puzzle = p;
        values = raw.values.map((v, i) => (p.givens[i] > 0 ? p.givens[i] : (typeof v === 'number' && v >= 0 && v <= p.maxDigit ? v : 0)));
        notes = Array.isArray(raw.notes) && raw.notes.length === p.width * p.height
            ? raw.notes.map(v => Number(v) || 0)
            : new Array(p.width * p.height).fill(0);
        history = [];
        selected = values.findIndex(v => v === 0);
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
        id: 'filling',
        title: tx => tx.fillingTitle,
        intro: tx => tx.fillingIntro,
        rules: tx => [tx.fillingRules1, tx.fillingRules2, tx.fillingRules3],
        modeLabels: tx => [tx.fillingModeA, tx.fillingModeB],
        numberPad: () => puzzle.maxDigit,
        preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)"/>
      <rect x="9" y="9" width="50" height="50" fill="rgba(59,130,246,0.18)"/>
      <rect x="61" y="9" width="50" height="24" fill="rgba(245,158,11,0.2)"/>
      <rect x="61" y="35" width="50" height="50" fill="rgba(16,185,129,0.18)"/>
      <rect x="9" y="61" width="50" height="50" fill="rgba(139,92,246,0.18)"/>
      <g stroke="var(--line)" stroke-width="1.2">
        <line x1="34" y1="8" x2="34" y2="112"/><line x1="86" y1="8" x2="86" y2="112"/>
        <line x1="8" y1="34" x2="112" y2="34"/><line x1="8" y1="86" x2="112" y2="86"/>
      </g>
      <g stroke="var(--ink)" stroke-width="2.4" fill="none">
        <line x1="60" y1="8" x2="60" y2="112"/>
        <line x1="8" y1="60" x2="60" y2="60"/>
        <line x1="60" y1="34" x2="112" y2="34"/>
        <line x1="60" y1="86" x2="112" y2="86"/>
      </g>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="var(--ink)">
        <text x="21" y="26">4</text><text x="47" y="52">4</text>
        <text x="73" y="26">2</text><text x="99" y="26">2</text>
        <text x="21" y="104">4</text><text x="73" y="78">4</text>
        <text x="73" y="104">2</text>
      </g>
    `),
        resumable: () => {
            if (loadSave())
                return true;
            puzzle = Filling.generate('easy');
            initState();
            return false;
        },
        getInfo: tx => {
            const v = Filling.validate(puzzle, values);
            return {
                statLabel: tx.fillingStat,
                statValue: `${v.filledCount}/${v.totalCells}`,
                errorCount: v.errorCount,
                progressDone: v.filledCount,
                progressTotal: v.totalCells,
                title: v.solved ? tx.won : tx.fillingReady,
                subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.fillingSub,
                won: v.solved,
                canUndo: history.length > 0,
                difficulty: puzzle.difficulty,
                seed: puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            puzzle = Filling.generate(diff, seed);
            initState();
            elapsed = 0;
            persist();
        },
        reset: () => {
            history.push({ values: values.slice(), notes: notes.slice() });
            values = puzzle.givens.slice();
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
            const h = Filling.getHint(puzzle, values);
            if (!h)
                return null;
            selected = h.index;
            hintCell = h.index;
            hintTimer = performance.now() + 2600;
            return h.fix ? tx.fillingHintFix : tx.fillingHintPlace.replace('{n}', String(h.value));
        },
        onPointerDown: (x, y, button, _altMode, w, h) => {
            const idx = cellAt(x, y, w, h);
            if (idx < 0)
                return false;
            selected = idx;
            if (button === 2 && puzzle.givens[idx] === 0) {
                if (values[idx] !== 0 || notes[idx] !== 0) {
                    history.push({ values: values.slice(), notes: notes.slice() });
                    values[idx] = 0;
                    notes[idx] = 0;
                    persist();
                }
            }
            hintCell = -1;
            return true;
        },
        onDigit: (digit, altMode) => {
            if (selected < 0 || puzzle.givens[selected] > 0)
                return false;
            if (digit > puzzle.maxDigit)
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
                selected = 0;
                return true;
            }
            const r = (Math.floor(selected / puzzle.width) + dr + puzzle.height) % puzzle.height;
            const c = (selected % puzzle.width + dc + puzzle.width) % puzzle.width;
            selected = r * puzzle.width + c;
            return true;
        },
        draw: (ctx, w, h, colors, now) => {
            const pad = 16;
            const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
            const bw = cell * puzzle.width;
            const bh = cell * puzzle.height;
            const ox = Math.floor((w - bw) / 2);
            const oy = Math.floor((h - bh) / 2);
            const v = Filling.validate(puzzle, values);
            const badSet = new Set(v.badCells);
            const compSet = new Set(v.completeCells);
            const tints = colors.dark ? DARK_TINTS : LIGHT_TINTS;
            ctx.fillStyle = colors.surface;
            ctx.fillRect(ox, oy, bw, bh);
            for (let i = 0; i < puzzle.width * puzzle.height; i++) {
                const r = Math.floor(i / puzzle.width);
                const c = i % puzzle.width;
                const x = ox + c * cell;
                const y = oy + r * cell;
                const val = values[i];
                if (badSet.has(i)) {
                    ctx.fillStyle = colors.dark ? 'rgba(239,68,68,0.28)' : 'rgba(239,68,68,0.16)';
                    ctx.fillRect(x, y, cell, cell);
                }
                else if (compSet.has(i) && val > 0) {
                    ctx.fillStyle = tints[val % tints.length];
                    ctx.fillRect(x, y, cell, cell);
                }
                if (i === selected) {
                    ctx.fillStyle = colors.dark ? 'rgba(96,165,250,0.22)' : 'rgba(37,99,235,0.14)';
                    ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
                }
                if (val > 0) {
                    const isGiven = puzzle.givens[i] > 0;
                    ctx.fillStyle = badSet.has(i)
                        ? '#ef4444'
                        : isGiven
                            ? colors.ink
                            : colors.accent;
                    ctx.font = `${isGiven ? 800 : 600} ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(String(val), x + cell / 2, y + cell / 2 + 1);
                }
                else if (notes[i] > 0) {
                    ctx.fillStyle = colors.muted;
                    ctx.font = `600 ${Math.max(9, Math.round(cell * 0.22))}px system-ui, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    for (let d = 1; d <= puzzle.maxDigit; d++) {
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
            // Thin grid lines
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
            // Bold borders between different filled digits
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.4;
            for (let r = 0; r < puzzle.height; r++) {
                for (let c = 0; c < puzzle.width; c++) {
                    const i = r * puzzle.width + c;
                    const a = values[i];
                    if (c + 1 < puzzle.width) {
                        const b = values[i + 1];
                        if (a > 0 && b > 0 && a !== b) {
                            ctx.beginPath();
                            ctx.moveTo(ox + (c + 1) * cell, oy + r * cell);
                            ctx.lineTo(ox + (c + 1) * cell, oy + (r + 1) * cell);
                            ctx.stroke();
                        }
                    }
                    if (r + 1 < puzzle.height) {
                        const b = values[i + puzzle.width];
                        if (a > 0 && b > 0 && a !== b) {
                            ctx.beginPath();
                            ctx.moveTo(ox + c * cell, oy + (r + 1) * cell);
                            ctx.lineTo(ox + (c + 1) * cell, oy + (r + 1) * cell);
                            ctx.stroke();
                        }
                    }
                }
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
registerBundle('filling', () => [fillingGame()]);
