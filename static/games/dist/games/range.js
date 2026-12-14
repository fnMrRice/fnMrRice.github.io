"use strict";
// --- src/range.ts ---
"use strict";
// Range (Kuromasu): shade non-adjacent black walls so white cells stay connected
// and each numbered white cell sees exactly that many white cells orthogonally (including itself).
var RangePuzzle;
(function (RangePuzzle) {
    const DIRS = [
        [-1, 0], [1, 0], [0, -1], [0, 1],
    ];
    const CONFIG = {
        easy: { width: 5, height: 5, wallRatio: 0.28, minClueRatio: 0.28 },
        medium: { width: 6, height: 6, wallRatio: 0.29, minClueRatio: 0.24 },
        hard: { width: 7, height: 7, wallRatio: 0.30, minClueRatio: 0.20 },
    };
    function isWhiteConnected(w, h, isWall) {
        const n = w * h;
        let first = -1;
        let totalWhite = 0;
        for (let i = 0; i < n; i++) {
            if (!isWall(i)) {
                if (first < 0)
                    first = i;
                totalWhite++;
            }
        }
        if (totalWhite === 0)
            return false;
        const seen = new Uint8Array(n);
        const q = [first];
        seen[first] = 1;
        let head = 0;
        while (head < q.length) {
            const cur = q[head++];
            const r = Math.floor(cur / w);
            const c = cur % w;
            for (const [dr, dc] of DIRS) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                    continue;
                const ni = nr * w + nc;
                if (seen[ni] || isWall(ni))
                    continue;
                seen[ni] = 1;
                q.push(ni);
            }
        }
        return q.length === totalWhite;
    }
    function countVisible(w, h, idx, isWall) {
        if (isWall(idx))
            return 0;
        const r0 = Math.floor(idx / w);
        const c0 = idx % w;
        let vis = 1;
        for (const [dr, dc] of DIRS) {
            let r = r0 + dr;
            let c = c0 + dc;
            while (r >= 0 && r < h && c >= 0 && c < w) {
                if (isWall(r * w + c))
                    break;
                vis++;
                r += dr;
                c += dc;
            }
        }
        return vis;
    }
    RangePuzzle.countVisible = countVisible;
    function countSolutions(w, h, clues, limit = 2, nodeLimit = 35000) {
        const n = w * h;
        // -1 = unknown, 0 = white, 1 = black
        const state = new Int8Array(n).fill(-1);
        const clueIdx = [];
        for (let i = 0; i < n; i++) {
            if (clues[i] > 0) {
                state[i] = 0;
                clueIdx.push(i);
            }
        }
        let solutions = 0;
        let sample = null;
        let nodes = 0;
        function assign(st, idx, val, queue) {
            const cur = st[idx];
            if (cur === val)
                return true;
            if (cur !== -1)
                return false;
            st[idx] = val;
            queue.push(idx);
            return true;
        }
        function checkWhiteConn(st) {
            let first = -1;
            let defWhite = 0;
            for (let i = 0; i < n; i++) {
                if (st[i] === 0) {
                    if (first < 0)
                        first = i;
                    defWhite++;
                }
            }
            if (defWhite <= 1)
                return true;
            const seen = new Uint8Array(n);
            const q = [first];
            seen[first] = 1;
            let reached = 0;
            let head = 0;
            while (head < q.length) {
                const cur = q[head++];
                if (st[cur] === 0)
                    reached++;
                const r = Math.floor(cur / w);
                const c = cur % w;
                for (const [dr, dc] of DIRS) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                        continue;
                    const ni = nr * w + nc;
                    if (seen[ni] || st[ni] === 1)
                        continue;
                    seen[ni] = 1;
                    q.push(ni);
                }
            }
            return reached === defWhite;
        }
        function propagate(st) {
            const queue = [];
            for (let i = 0; i < n; i++) {
                if (st[i] === 1)
                    queue.push(i);
            }
            let changed = true;
            while (changed) {
                changed = false;
                while (queue.length > 0) {
                    const cur = queue.pop();
                    if (st[cur] === 1) {
                        const r = Math.floor(cur / w);
                        const c = cur % w;
                        for (const [dr, dc] of DIRS) {
                            const nr = r + dr;
                            const nc = c + dc;
                            if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                                continue;
                            const ni = nr * w + nc;
                            if (st[ni] === 1)
                                return false;
                            if (st[ni] === -1) {
                                if (!assign(st, ni, 0, queue))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                }
                for (let ci = 0; ci < clueIdx.length; ci++) {
                    const idx = clueIdx[ci];
                    const target = clues[idx];
                    const r0 = Math.floor(idx / w);
                    const c0 = idx % w;
                    let minSum = 1;
                    let maxSum = 1;
                    const dirMin = [0, 0, 0, 0];
                    const dirMax = [0, 0, 0, 0];
                    const stopUnk = [-1, -1, -1, -1];
                    for (let d = 0; d < 4; d++) {
                        const dr = DIRS[d][0];
                        const dc = DIRS[d][1];
                        let r = r0 + dr;
                        let c = c0 + dc;
                        let hitUnk = false;
                        while (r >= 0 && r < h && c >= 0 && c < w) {
                            const ni = r * w + c;
                            const v = st[ni];
                            if (v === 1)
                                break;
                            dirMax[d]++;
                            if (!hitUnk) {
                                if (v === 0) {
                                    dirMin[d]++;
                                }
                                else {
                                    hitUnk = true;
                                    stopUnk[d] = ni;
                                }
                            }
                            r += dr;
                            c += dc;
                        }
                        minSum += dirMin[d];
                        maxSum += dirMax[d];
                    }
                    if (minSum > target || maxSum < target)
                        return false;
                    // If minSum == target, every first-unknown cell on each ray must be black
                    if (minSum === target) {
                        for (let d = 0; d < 4; d++) {
                            const u = stopUnk[d];
                            if (u >= 0 && st[u] === -1) {
                                if (!assign(st, u, 1, queue))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                    // For each direction, check minimum required extension
                    for (let d = 0; d < 4; d++) {
                        const otherMax = maxSum - dirMax[d];
                        const mustReach = target - otherMax;
                        if (mustReach > dirMin[d]) {
                            const dr = DIRS[d][0];
                            const dc = DIRS[d][1];
                            for (let step = 1; step <= mustReach; step++) {
                                const ni = (r0 + dr * step) * w + (c0 + dc * step);
                                if (st[ni] === 1)
                                    return false;
                                if (st[ni] === -1) {
                                    if (!assign(st, ni, 0, queue))
                                        return false;
                                    changed = true;
                                }
                            }
                        }
                    }
                }
            }
            return checkWhiteConn(st);
        }
        function pickBranch(st) {
            // Prefer unknown cell directly blocking a clue ray with smallest slack
            let best = -1;
            let bestScore = 1e9;
            for (let ci = 0; ci < clueIdx.length; ci++) {
                const idx = clueIdx[ci];
                const target = clues[idx];
                const r0 = Math.floor(idx / w);
                const c0 = idx % w;
                let minSum = 1;
                let maxSum = 1;
                let firstUnk = -1;
                for (let d = 0; d < 4; d++) {
                    const dr = DIRS[d][0];
                    const dc = DIRS[d][1];
                    let r = r0 + dr;
                    let c = c0 + dc;
                    let hitUnk = false;
                    while (r >= 0 && r < h && c >= 0 && c < w) {
                        const ni = r * w + c;
                        const v = st[ni];
                        if (v === 1)
                            break;
                        maxSum++;
                        if (!hitUnk) {
                            if (v === 0)
                                minSum++;
                            else {
                                hitUnk = true;
                                if (firstUnk < 0)
                                    firstUnk = ni;
                            }
                        }
                        r += dr;
                        c += dc;
                    }
                }
                if (firstUnk >= 0) {
                    const slack = maxSum - target;
                    if (slack < bestScore) {
                        bestScore = slack;
                        best = firstUnk;
                    }
                }
            }
            if (best >= 0)
                return best;
            for (let i = 0; i < n; i++) {
                if (st[i] === -1)
                    return i;
            }
            return -1;
        }
        function dfs(st) {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (!propagate(st))
                return;
            const pick = pickBranch(st);
            if (pick < 0) {
                if (isWhiteConnected(w, h, i => st[i] === 1)) {
                    solutions++;
                    if (!sample)
                        sample = Array.from(st, v => (v === 1 ? 1 : 0));
                }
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
        dfs(state);
        return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
    }
    RangePuzzle.countSolutions = countSolutions;
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`range:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const { width: w, height: h } = cfg;
        const n = w * h;
        const targetWalls = Math.max(3, Math.round(n * cfg.wallRatio));
        for (let attempt = 0; attempt < 250; attempt++) {
            const sol = new Array(n).fill(0);
            const order = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
            let placed = 0;
            for (const idx of order) {
                if (placed >= targetWalls)
                    break;
                const r = Math.floor(idx / w);
                const c = idx % w;
                let adjWall = false;
                for (const [dr, dc] of DIRS) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < h && nc >= 0 && nc < w && sol[nr * w + nc] === 1) {
                        adjWall = true;
                        break;
                    }
                }
                if (adjWall)
                    continue;
                sol[idx] = 1;
                if (!isWhiteConnected(w, h, i => sol[i] === 1)) {
                    sol[idx] = 0;
                }
                else {
                    placed++;
                }
            }
            if (placed < Math.max(2, targetWalls - 2))
                continue;
            const clues = new Array(n).fill(0);
            const whiteIdx = [];
            for (let i = 0; i < n; i++) {
                if (sol[i] === 0) {
                    clues[i] = countVisible(w, h, i, k => sol[k] === 1);
                    whiteIdx.push(i);
                }
            }
            const init = countSolutions(w, h, clues, 2, 12000);
            if (init.count !== 1 || init.truncated)
                continue;
            const minClues = Math.max(4, Math.round(n * cfg.minClueRatio));
            let remaining = whiteIdx.length;
            const pruneOrder = PuzzleCore.shuffle(whiteIdx, rng);
            for (const idx of pruneOrder) {
                if (remaining <= minClues)
                    break;
                const saved = clues[idx];
                clues[idx] = 0;
                const res = countSolutions(w, h, clues, 2, 12000);
                if (res.count === 1 && !res.truncated) {
                    remaining--;
                }
                else {
                    clues[idx] = saved;
                }
            }
            const finalCheck = countSolutions(w, h, clues, 2, 30000);
            if (finalCheck.count === 1 && !finalCheck.truncated) {
                return { width: w, height: h, difficulty, seed: actualSeed, clues, solution: sol };
            }
        }
        // Deterministic fallback
        const sol = new Array(n).fill(0);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                if ((r + c) % 2 === 1 && r % 2 === 0 && c % 2 === 1)
                    sol[r * w + c] = 1;
            }
        }
        const clues = new Array(n).fill(0);
        for (let i = 0; i < n; i++) {
            if (sol[i] === 0)
                clues[i] = countVisible(w, h, i, k => sol[k] === 1);
        }
        return { width: w, height: h, difficulty, seed: actualSeed, clues, solution: sol };
    }
    RangePuzzle.generate = generate;
    function validate(puzzle, marks) {
        const { width: w, height: h, clues } = puzzle;
        const n = w * h;
        const badWalls = [];
        const badClues = [];
        const satisfiedClues = [];
        let totalClues = 0;
        for (let i = 0; i < n; i++) {
            if (marks[i] === 1) {
                const r = Math.floor(i / w);
                const c = i % w;
                let adj = false;
                for (const [dr, dc] of DIRS) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < h && nc >= 0 && nc < w && marks[nr * w + nc] === 1) {
                        adj = true;
                        break;
                    }
                }
                if (adj)
                    badWalls.push(i);
            }
        }
        const isWall = (i) => marks[i] === 1;
        for (let i = 0; i < n; i++) {
            const target = clues[i];
            if (target <= 0)
                continue;
            totalClues++;
            const vis = countVisible(w, h, i, isWall);
            if (vis === target) {
                satisfiedClues.push(i);
            }
            else if (vis < target) {
                // Already blocked too tightly
                badClues.push(i);
            }
        }
        const connected = isWhiteConnected(w, h, isWall);
        const allCluesOk = satisfiedClues.length === totalClues;
        const disconnected = !connected;
        const solved = allCluesOk && badWalls.length === 0 && connected;
        const errorCount = badWalls.length + badClues.length + (disconnected ? 1 : 0);
        return { solved, errorCount, disconnected, badClues, badWalls, satisfiedClues, totalClues };
    }
    RangePuzzle.validate = validate;
    function getHint(puzzle, marks) {
        const n = puzzle.width * puzzle.height;
        // Fix wrongly placed walls first
        for (let i = 0; i < n; i++) {
            if (marks[i] === 1 && puzzle.solution[i] === 0) {
                return { index: i, value: 2 };
            }
        }
        // Suggest a missing wall
        for (let i = 0; i < n; i++) {
            if (puzzle.solution[i] === 1 && marks[i] !== 1) {
                return { index: i, value: 1 };
            }
        }
        return null;
    }
    RangePuzzle.getHint = getHint;
})(RangePuzzle || (RangePuzzle = {}));

// --- src/range-ui.ts ---
"use strict";
const rangeGame = () => {
    const SAVE_KEY = 'puzzle.range.v1';
    let puzzle = RangePuzzle.generate('easy');
    let marks = new Array(puzzle.width * puzzle.height).fill(0);
    let history = [];
    let elapsed = 0;
    let hintCell = -1;
    let hintTimer = 0;
    let dragMode = null;
    let dragChanged = false;
    let preDragSnap = null;
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.marks) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = RangePuzzle.generate(diff, raw.seed);
        if (raw.marks.length !== p.width * p.height)
            return false;
        puzzle = p;
        marks = raw.marks.map((v, i) => (p.clues[i] > 0 ? 0 : (v === 1 || v === 2 ? v : 0)));
        history = [];
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintCell = -1;
        return true;
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, marks, elapsed });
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
        id: 'range',
        title: tx => tx.rangeTitle,
        intro: tx => tx.rangeIntro,
        rules: tx => [tx.rangeRules1, tx.rangeRules2, tx.rangeRules3],
        modeLabels: tx => [tx.rangeModeA, tx.rangeModeB],
        preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)"/>
      <g stroke="var(--line)" stroke-width="1.5">
        <line x1="34" y1="8" x2="34" y2="112"/><line x1="60" y1="8" x2="60" y2="112"/><line x1="86" y1="8" x2="86" y2="112"/>
        <line x1="8" y1="34" x2="112" y2="34"/><line x1="8" y1="60" x2="112" y2="60"/><line x1="8" y1="86" x2="112" y2="86"/>
      </g>
      <rect x="35" y="9" width="24" height="24" rx="3" fill="#25323d"/>
      <rect x="87" y="35" width="24" height="24" rx="3" fill="#25323d"/>
      <rect x="9" y="61" width="24" height="24" rx="3" fill="#25323d"/>
      <rect x="61" y="87" width="24" height="24" rx="3" fill="#25323d"/>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="var(--ink)">
        <text x="21" y="26">2</text>
        <text x="73" y="52">4</text>
        <text x="47" y="78">5</text>
        <text x="99" y="104">2</text>
      </g>
    `),
        resumable: () => {
            if (loadSave())
                return true;
            puzzle = RangePuzzle.generate('easy');
            marks = new Array(puzzle.width * puzzle.height).fill(0);
            return false;
        },
        getInfo: tx => {
            const v = RangePuzzle.validate(puzzle, marks);
            return {
                statLabel: tx.rangeStat,
                statValue: `${v.satisfiedClues.length}/${v.totalClues}`,
                errorCount: v.errorCount,
                progressDone: v.satisfiedClues.length,
                progressTotal: Math.max(1, v.totalClues),
                title: v.solved ? tx.won : tx.rangeReady,
                subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.rangeSub,
                won: v.solved,
                canUndo: history.length > 0,
                difficulty: puzzle.difficulty,
                seed: puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            puzzle = RangePuzzle.generate(diff, seed);
            marks = new Array(puzzle.width * puzzle.height).fill(0);
            history = [];
            elapsed = 0;
            hintCell = -1;
            persist();
        },
        reset: () => {
            if (marks.every(m => m === 0))
                return;
            history.push(marks.slice());
            marks = new Array(puzzle.width * puzzle.height).fill(0);
            hintCell = -1;
            persist();
        },
        undo: () => {
            const prev = history.pop();
            if (!prev)
                return false;
            marks = prev;
            hintCell = -1;
            persist();
            return true;
        },
        hint: tx => {
            const h = RangePuzzle.getHint(puzzle, marks);
            if (!h)
                return null;
            hintCell = h.index;
            hintTimer = performance.now() + 2600;
            return h.value === 1 ? tx.rangeHintWall : tx.rangeHintWhite;
        },
        onPointerDown: (x, y, button, altMode, w, h) => {
            const idx = cellAt(x, y, w, h);
            if (idx < 0 || puzzle.clues[idx] > 0)
                return false;
            const isWhiteMode = button === 2 || (button === 0 && altMode);
            const target = isWhiteMode ? 2 : 1;
            const nextVal = marks[idx] === target ? 0 : target;
            preDragSnap = marks.slice();
            dragMode = nextVal;
            dragChanged = true;
            marks[idx] = nextVal;
            hintCell = -1;
            return true;
        },
        onPointerMove: (x, y, buttons, _altMode, w, h) => {
            if (dragMode === null || buttons === 0)
                return false;
            const idx = cellAt(x, y, w, h);
            if (idx < 0 || puzzle.clues[idx] > 0)
                return false;
            if (marks[idx] === dragMode)
                return false;
            marks[idx] = dragMode;
            dragChanged = true;
            return true;
        },
        onPointerUp: () => {
            if (dragChanged && preDragSnap) {
                history.push(preDragSnap);
                if (history.length > 200)
                    history.shift();
                persist();
            }
            dragMode = null;
            dragChanged = false;
            preDragSnap = null;
            return false;
        },
        onPointerLeave: () => {
            if (dragChanged && preDragSnap) {
                history.push(preDragSnap);
                persist();
            }
            dragMode = null;
            dragChanged = false;
            preDragSnap = null;
        },
        draw: (ctx, w, h, colors, now) => {
            const pad = 16;
            const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
            const bw = cell * puzzle.width;
            const bh = cell * puzzle.height;
            const ox = Math.floor((w - bw) / 2);
            const oy = Math.floor((h - bh) / 2);
            const v = RangePuzzle.validate(puzzle, marks);
            const badWallSet = new Set(v.badWalls);
            const badClueSet = new Set(v.badClues);
            const satClueSet = new Set(v.satisfiedClues);
            ctx.fillStyle = colors.surface;
            ctx.fillRect(ox, oy, bw, bh);
            for (let i = 0; i < puzzle.width * puzzle.height; i++) {
                const r = Math.floor(i / puzzle.width);
                const c = i % puzzle.width;
                const x = ox + c * cell;
                const y = oy + r * cell;
                const m = marks[i];
                const clue = puzzle.clues[i];
                if (m === 1) {
                    ctx.fillStyle = badWallSet.has(i) ? '#dc2626' : (colors.dark ? '#0f172a' : '#25323d');
                    ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
                }
                else if (m === 2) {
                    ctx.fillStyle = colors.dark ? 'rgba(96,165,250,0.12)' : 'rgba(37,99,235,0.08)';
                    ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
                    ctx.fillStyle = colors.muted;
                    ctx.beginPath();
                    ctx.arc(x + cell / 2, y + cell / 2, Math.max(2.5, cell * 0.08), 0, Math.PI * 2);
                    ctx.fill();
                }
                if (clue > 0) {
                    if (satClueSet.has(i)) {
                        ctx.fillStyle = colors.dark ? 'rgba(52,211,153,0.14)' : 'rgba(22,163,74,0.10)';
                        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
                    }
                    else if (badClueSet.has(i)) {
                        ctx.fillStyle = colors.dark ? 'rgba(239,68,68,0.2)' : 'rgba(220,38,38,0.12)';
                        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
                    }
                    ctx.fillStyle = badClueSet.has(i)
                        ? '#ef4444'
                        : satClueSet.has(i)
                            ? (colors.dark ? '#34d399' : '#15803d')
                            : colors.ink;
                    ctx.font = `700 ${Math.round(cell * 0.44)}px system-ui, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(String(clue), x + cell / 2, y + cell / 2 + 1);
                }
                if (i === hintCell && now < hintTimer) {
                    ctx.strokeStyle = '#f59e0b';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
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
registerBundle('range', () => [rangeGame()]);
