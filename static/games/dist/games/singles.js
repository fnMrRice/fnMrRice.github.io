"use strict";
// --- src/singles.ts ---
"use strict";
var Singles;
(function (Singles) {
    Singles.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 5, shadeRatio: 0.24 },
        medium: { n: 6, shadeRatio: 0.25 },
        hard: { n: 7, shadeRatio: 0.26 },
    };
    function isWhiteConnected(n, shaded) {
        const total = n * n;
        let whites = 0;
        let start = -1;
        for (let i = 0; i < total; i++) {
            if (!shaded[i]) {
                whites++;
                if (start < 0)
                    start = i;
            }
        }
        if (whites === 0)
            return false;
        const vis = new Uint8Array(total);
        const q = [start];
        vis[start] = 1;
        for (let qi = 0; qi < q.length; qi++) {
            const cur = q[qi];
            const r = Math.floor(cur / n);
            const c = cur % n;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                    const ni = nr * n + nc;
                    if (!shaded[ni] && !vis[ni]) {
                        vis[ni] = 1;
                        q.push(ni);
                    }
                }
            }
        }
        return q.length === whites;
    }
    function countSolutions(n, numbers, limit = 2, nodeLimit = 22000) {
        const total = n * n;
        // Precompute peers with same number in same row or column
        const samePeers = Array.from({ length: total }, () => []);
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const i = r * n + c;
                const v = numbers[i];
                for (let c2 = 0; c2 < n; c2++)
                    if (c2 !== c && numbers[r * n + c2] === v)
                        samePeers[i].push(r * n + c2);
                for (let r2 = 0; r2 < n; r2++)
                    if (r2 !== r && numbers[r2 * n + c] === v)
                        samePeers[i].push(r2 * n + c);
            }
        }
        // state: 0 unk, 1 shaded, -1 white
        const state = new Int8Array(total);
        const trail = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function assign(idx, val) {
            const cur = state[idx];
            if (cur === val)
                return true;
            if (cur !== 0)
                return false;
            trail.push(idx);
            state[idx] = val;
            if (val === 1) {
                // Orthogonal neighbors of shaded cell must be white
                const r = Math.floor(idx / n);
                const c = idx % n;
                for (const [dr, dc] of PuzzleCore.DIRS4) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                        if (!assign(nr * n + nc, -1))
                            return false;
                    }
                }
            }
            else {
                // Same-number peers in same row/col must be shaded
                for (const peer of samePeers[idx]) {
                    if (!assign(peer, 1))
                        return false;
                }
            }
            return true;
        }
        function undo(mark) {
            while (trail.length > mark)
                state[trail.pop()] = 0;
        }
        // Cells with no duplicate in row or col are always white
        for (let i = 0; i < total; i++) {
            if (samePeers[i].length === 0) {
                if (!assign(i, -1))
                    return { count: 0, solution: null, truncated: false };
            }
        }
        function whiteConnectedUpperBound() {
            const shadedMask = Array.from(state, v => v === 1);
            return isWhiteConnected(n, shadedMask);
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (!whiteConnectedUpperBound())
                return;
            // Pick unknown cell with most same-number peers
            let pick = -1;
            let bestPeers = -1;
            for (let i = 0; i < total; i++) {
                if (state[i] === 0 && samePeers[i].length > bestPeers) {
                    bestPeers = samePeers[i].length;
                    pick = i;
                }
            }
            if (pick < 0) {
                const sol = Array.from(state, v => v === 1);
                if (isWhiteConnected(n, sol)) {
                    solutions++;
                    if (!firstSol)
                        firstSol = sol;
                }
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
        }
        search();
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Singles.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const total = n * n;
        const rng = PuzzleCore.createRng(`singles:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 120; attempt++) {
            const latin = PuzzleCore.generateLatinSquare(n, rng);
            const shaded = new Array(total).fill(false);
            const order = Array.from({ length: total }, (_, i) => i);
            PuzzleCore.shuffle(order, rng);
            const target = Math.max(3, Math.round(total * cfg.shadeRatio));
            let count = 0;
            for (const idx of order) {
                if (count >= target)
                    break;
                const r = Math.floor(idx / n);
                const c = idx % n;
                let adj = false;
                for (const [dr, dc] of PuzzleCore.DIRS4) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < n && nc >= 0 && nc < n && shaded[nr * n + nc]) {
                        adj = true;
                        break;
                    }
                }
                if (adj)
                    continue;
                shaded[idx] = true;
                if (isWhiteConnected(n, shaded)) {
                    count++;
                }
                else {
                    shaded[idx] = false;
                }
            }
            if (count < 3)
                continue;
            // Replace shaded cells with duplicate values from their own row or column
            const numbers = latin.slice();
            let ok = true;
            for (let i = 0; i < total; i++) {
                if (!shaded[i])
                    continue;
                const r = Math.floor(i / n);
                const c = i % n;
                const cands = [];
                for (let c2 = 0; c2 < n; c2++)
                    if (c2 !== c && !shaded[r * n + c2])
                        cands.push(numbers[r * n + c2]);
                for (let r2 = 0; r2 < n; r2++)
                    if (r2 !== r && !shaded[r2 * n + c])
                        cands.push(numbers[r2 * n + c]);
                if (cands.length === 0) {
                    ok = false;
                    break;
                }
                numbers[i] = cands[Math.floor(rng() * cands.length)];
            }
            if (!ok)
                continue;
            const check = countSolutions(n, numbers, 2, 12000);
            if (check.count === 1 && !check.truncated) {
                return { size: n, difficulty, seed, numbers, solution: shaded };
            }
        }
        // Fallback: simple Latin square with 2 guaranteed unique duplicates
        const latin = PuzzleCore.generateLatinSquare(n, rng);
        const shaded = new Array(total).fill(false);
        const numbers = latin.slice();
        shaded[0] = true;
        numbers[0] = numbers[1];
        return { size: n, difficulty, seed, numbers, solution: shaded };
    }
    Singles.generate = generate;
    function evaluate(puzzle, marks) {
        const n = puzzle.size;
        const total = n * n;
        const shaded = Array.from({ length: total }, (_, i) => marks[i] === 1);
        const dupError = new Array(total).fill(false);
        const adjError = new Array(total).fill(false);
        let shadedCount = 0;
        let targetShaded = 0;
        for (let i = 0; i < total; i++) {
            if (shaded[i])
                shadedCount++;
            if (puzzle.solution[i])
                targetShaded++;
        }
        // Check orthogonal adjacent shaded cells
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const i = r * n + c;
                if (!shaded[i])
                    continue;
                if (c + 1 < n && shaded[i + 1]) {
                    adjError[i] = true;
                    adjError[i + 1] = true;
                }
                if (r + 1 < n && shaded[i + n]) {
                    adjError[i] = true;
                    adjError[i + n] = true;
                }
            }
        }
        // Check duplicate unshaded numbers per row and column
        for (let r = 0; r < n; r++) {
            const seen = new Map();
            for (let c = 0; c < n; c++) {
                const i = r * n + c;
                if (shaded[i])
                    continue;
                const v = puzzle.numbers[i];
                const arr = seen.get(v) ?? [];
                arr.push(i);
                seen.set(v, arr);
            }
            for (const arr of seen.values())
                if (arr.length > 1)
                    for (const idx of arr)
                        dupError[idx] = true;
        }
        for (let c = 0; c < n; c++) {
            const seen = new Map();
            for (let r = 0; r < n; r++) {
                const i = r * n + c;
                if (shaded[i])
                    continue;
                const v = puzzle.numbers[i];
                const arr = seen.get(v) ?? [];
                arr.push(i);
                seen.set(v, arr);
            }
            for (const arr of seen.values())
                if (arr.length > 1)
                    for (const idx of arr)
                        dupError[idx] = true;
        }
        let dupCount = 0;
        let adjCount = 0;
        for (let i = 0; i < total; i++) {
            if (dupError[i])
                dupCount++;
            if (adjError[i])
                adjCount++;
        }
        const whiteConnected = isWhiteConnected(n, shaded);
        const errorCount = adjCount; // duplicates are pending until solved, adjacent shades are hard errors
        const solved = dupCount === 0 && adjCount === 0 && whiteConnected;
        return { dupError, adjError, shadedCount, targetShaded, whiteConnected, errorCount, solved };
    }
    Singles.evaluate = evaluate;
    class Game {
        puzzle;
        marks;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.marks = new Array(this.puzzle.size * this.puzzle.size).fill(0);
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
            const prev = this.marks[index];
            if (prev === next)
                return false;
            this.marks[index] = next;
            this.history.push({ index, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleShade(index) {
            if (index < 0 || index >= this.marks.length)
                return false;
            return this.setMark(index, this.marks[index] === 1 ? 0 : 1);
        }
        toggleCircle(index) {
            if (index < 0 || index >= this.marks.length)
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
                if (this.marks[i] === 1 && !sol[i])
                    return { index: i, action: 'keep' };
            }
            for (let i = 0; i < this.marks.length; i++) {
                if (sol[i] && this.marks[i] !== 1)
                    return { index: i, action: 'shade' };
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
    Singles.Game = Game;
})(Singles || (Singles = {}));

// --- src/singles-ui.ts ---
"use strict";
function singlesGame() {
    const storageKey = 'puzzle.singles.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Singles.Game.restore(savedObj.game) : null;
    let game = restored ?? new Singles.Game('easy');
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
      <rect x="0" y="0" width="30" height="30" fill="#25323d"/><rect x="60" y="30" width="30" height="30" fill="#25323d"/>
      <rect x="30" y="90" width="30" height="30" fill="#25323d"/><rect x="90" y="60" width="30" height="30" fill="#25323d"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.2"/>
      <circle cx="45" cy="15" r="10" fill="none" stroke="var(--accent)" stroke-width="2"/>
      <circle cx="15" cy="45" r="10" fill="none" stroke="var(--accent)" stroke-width="2"/>
      <g font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="45" y="21">2</text><text x="75" y="21">3</text><text x="105" y="21">1</text>
        <text x="15" y="51">3</text><text x="45" y="51">1</text><text x="105" y="51">4</text>
        <text x="15" y="81">1</text><text x="45" y="81">4</text><text x="75" y="81">2</text>
        <text x="15" y="111">4</text><text x="75" y="111">1</text><text x="105" y="111">2</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'singles',
        title: tx => tx.singlesTitle,
        intro: tx => tx.singlesIntro,
        rules: tx => [tx.singlesRules1, tx.singlesRules2, tx.singlesRules3],
        modeLabels: tx => [tx.singlesModeA, tx.singlesModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            const noDups = st.dupError.every(v => !v);
            const subtitle = noDups && st.errorCount === 0 && !st.whiteConnected
                ? tx.singlesDisconnected
                : tx.singlesSub;
            return {
                statLabel: tx.singlesStat,
                statValue: `${st.shadedCount}/${st.targetShaded}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.shadedCount, st.targetShaded),
                progressTotal: st.targetShaded,
                title: tx.singlesReady,
                subtitle,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Singles.Game(diff, seed);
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
            return h.action === 'shade' ? tx.singlesHintShade : tx.singlesHintKeep;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            ctx.fillStyle = colors.dark ? colors.key : colors.surface;
            ctx.fillRect(ox, oy, bw, bw);
            const shadeFill = colors.dark ? '#0d131a' : '#25323d';
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const m = game.marks[idx];
                    const num = game.puzzle.numbers[idx];
                    if (m === 1) {
                        ctx.fillStyle = st.adjError[idx] ? '#991b1b' : shadeFill;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if (idx === hoverIdx && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (m === 2) {
                        ctx.strokeStyle = colors.accent;
                        ctx.lineWidth = 2.2;
                        ctx.beginPath();
                        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.36, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                    ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    if (m === 1) {
                        ctx.fillStyle = st.adjError[idx] ? '#fecaca' : 'rgba(248,250,252,0.28)';
                    }
                    else {
                        ctx.fillStyle = st.dupError[idx] ? colors.ink : colors.accent;
                    }
                    ctx.fillText(String(num), x + cell / 2, y + cell / 2 + 1);
                }
            }
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 0; i <= n; i++) {
                ctx.moveTo(ox, oy + i * cell + 0.5);
                ctx.lineTo(ox + bw, oy + i * cell + 0.5);
                ctx.moveTo(ox + i * cell + 0.5, oy);
                ctx.lineTo(ox + i * cell + 0.5, oy + bw);
            }
            ctx.stroke();
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.2;
            ctx.strokeRect(ox, oy, bw, bw);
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
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const idx = hitCell(x, y, width, height);
            if (idx < 0)
                return false;
            hintIdx = -1;
            const useCircle = button === 2 || altMode;
            return useCircle ? game.toggleCircle(idx) : game.toggleShade(idx);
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
registerBundle('singles', () => [singlesGame()]);
