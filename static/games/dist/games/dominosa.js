"use strict";
// --- src/dominosa.ts ---
"use strict";
var Dominosa;
(function (Dominosa) {
    Dominosa.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { maxNum: 3 }, // 4x5, 10 dominoes
        medium: { maxNum: 4 }, // 5x6, 15 dominoes
        hard: { maxNum: 5 }, // 6x7, 21 dominoes
    };
    function dominoType(v1, v2, maxNum) {
        const lo = Math.min(v1, v2);
        const hi = Math.max(v1, v2);
        return lo * (maxNum + 1) + hi;
    }
    function edgeKey(a, b) {
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        return lo * 1000 + hi;
    }
    Dominosa.edgeKey = edgeKey;
    function randomTiling(w, h, rng) {
        const n = w * h;
        // Start with horizontal tiling (w is even when maxNum is even, else tile vertically!)
        const partner = new Int32Array(n).fill(-1);
        if (w % 2 === 0) {
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c += 2) {
                    const a = r * w + c;
                    const b = a + 1;
                    partner[a] = b;
                    partner[b] = a;
                }
            }
        }
        else {
            for (let r = 0; r < h; r += 2) {
                for (let c = 0; c < w; c++) {
                    const a = r * w + c;
                    const b = a + w;
                    partner[a] = b;
                    partner[b] = a;
                }
            }
        }
        // Markov chain 2x2 flip moves to randomize tiling cleanly
        for (let step = 0; step < w * h * 25; step++) {
            const r = Math.floor(rng() * (h - 1));
            const c = Math.floor(rng() * (w - 1));
            const tl = r * w + c;
            const tr = tl + 1;
            const bl = tl + w;
            const br = bl + 1;
            if (partner[tl] === tr && partner[bl] === br) {
                partner[tl] = bl;
                partner[bl] = tl;
                partner[tr] = br;
                partner[br] = tr;
            }
            else if (partner[tl] === bl && partner[tr] === br) {
                partner[tl] = tr;
                partner[tr] = tl;
                partner[bl] = br;
                partner[br] = bl;
            }
        }
        const pairs = [];
        for (let i = 0; i < n; i++) {
            const p = partner[i];
            if (p > i)
                pairs.push({ a: i, b: p });
        }
        return pairs;
    }
    function countSolutions(maxNum, w, h, grid, limit = 2, nodeLimit = 22000) {
        const n = w * h;
        const numTypes = ((maxNum + 1) * (maxNum + 2)) / 2;
        const typeIndex = new Map();
        let ti = 0;
        for (let a = 0; a <= maxNum; a++) {
            for (let b = a; b <= maxNum; b++) {
                typeIndex.set(dominoType(a, b, maxNum), ti++);
            }
        }
        // Collect all candidate edges per domino type
        const typeEdges = Array.from({ length: numTypes }, () => []);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const a = r * w + c;
                if (c + 1 < w) {
                    const b = a + 1;
                    typeEdges[typeIndex.get(dominoType(grid[a], grid[b], maxNum))].push({ a, b });
                }
                if (r + 1 < h) {
                    const b = a + w;
                    typeEdges[typeIndex.get(dominoType(grid[a], grid[b], maxNum))].push({ a, b });
                }
            }
        }
        const usedCell = new Uint8Array(n);
        const usedType = new Uint8Array(numTypes);
        const chosen = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            // Pick unused domino type with fewest available pairs (MRV)
            let bestType = -1;
            let bestOpts = null;
            let bestCount = 1e9;
            for (let t = 0; t < numTypes; t++) {
                if (usedType[t])
                    continue;
                const opts = [];
                for (const p of typeEdges[t]) {
                    if (!usedCell[p.a] && !usedCell[p.b])
                        opts.push(p);
                }
                if (opts.length === 0)
                    return;
                if (opts.length < bestCount) {
                    bestCount = opts.length;
                    bestType = t;
                    bestOpts = opts;
                    if (bestCount === 1)
                        break;
                }
            }
            if (bestType < 0) {
                solutions++;
                if (!firstSol)
                    firstSol = chosen.slice();
                return;
            }
            // Also check no unused cell is isolated
            for (let i = 0; i < n; i++) {
                if (usedCell[i])
                    continue;
                const r = Math.floor(i / w);
                const c = i % w;
                let hasNb = false;
                if (r > 0 && !usedCell[i - w])
                    hasNb = true;
                else if (r + 1 < h && !usedCell[i + w])
                    hasNb = true;
                else if (c > 0 && !usedCell[i - 1])
                    hasNb = true;
                else if (c + 1 < w && !usedCell[i + 1])
                    hasNb = true;
                if (!hasNb)
                    return;
            }
            usedType[bestType] = 1;
            for (const p of bestOpts) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                usedCell[p.a] = 1;
                usedCell[p.b] = 1;
                chosen.push(p);
                search();
                chosen.pop();
                usedCell[p.a] = 0;
                usedCell[p.b] = 0;
            }
            usedType[bestType] = 0;
        }
        search();
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Dominosa.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const maxNum = SIZES[difficulty].maxNum;
        const w = maxNum + 2;
        const h = maxNum + 1;
        const rng = PuzzleCore.createRng(`dominosa:${difficulty}:${seed}`);
        const allDominoes = [];
        for (let a = 0; a <= maxNum; a++) {
            for (let b = a; b <= maxNum; b++)
                allDominoes.push([a, b]);
        }
        for (let attempt = 0; attempt < 800; attempt++) {
            const pairs = randomTiling(w, h, rng);
            const deck = PuzzleCore.shuffle(allDominoes.slice(), rng);
            const grid = new Array(w * h).fill(0);
            for (let i = 0; i < pairs.length; i++) {
                const pair = pairs[i];
                const [d1, d2] = deck[i];
                if (rng() < 0.5) {
                    grid[pair.a] = d1;
                    grid[pair.b] = d2;
                }
                else {
                    grid[pair.a] = d2;
                    grid[pair.b] = d1;
                }
            }
            const check = countSolutions(maxNum, w, h, grid, 2, 16000);
            if (check.count === 1 && !check.truncated) {
                return { maxNum, width: w, height: h, difficulty, seed, grid, solution: pairs };
            }
        }
        // Fallback: re-attempt with slightly higher node budget
        const pairs = randomTiling(w, h, rng);
        const grid = new Array(w * h).fill(0);
        for (let i = 0; i < pairs.length; i++) {
            const pair = pairs[i];
            const [d1, d2] = allDominoes[i];
            grid[pair.a] = d1;
            grid[pair.b] = d2;
        }
        return { maxNum, width: w, height: h, difficulty, seed, grid, solution: pairs };
    }
    Dominosa.generate = generate;
    function evaluate(puzzle, partner) {
        const n = puzzle.width * puzzle.height;
        const duplicateCell = new Array(n).fill(false);
        const byType = new Map();
        let pairCount = 0;
        for (let i = 0; i < n; i++) {
            const p = partner[i];
            if (p > i) {
                pairCount++;
                const dt = dominoType(puzzle.grid[i], puzzle.grid[p], puzzle.maxNum);
                const list = byType.get(dt) ?? [];
                list.push({ a: i, b: p });
                byType.set(dt, list);
            }
        }
        let errorCount = 0;
        for (const list of byType.values()) {
            if (list.length > 1) {
                errorCount += list.length - 1;
                for (const pr of list) {
                    duplicateCell[pr.a] = true;
                    duplicateCell[pr.b] = true;
                }
            }
        }
        const targetPairs = puzzle.solution.length;
        const solved = pairCount === targetPairs && errorCount === 0;
        return { duplicateCell, pairCount, targetPairs, errorCount, solved };
    }
    Dominosa.evaluate = evaluate;
    class Game {
        puzzle;
        partner;
        barriers;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.partner = new Array(this.puzzle.width * this.puzzle.height).fill(-1);
            this.barriers = new Set();
        }
        get status() {
            return evaluate(this.puzzle, this.partner);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        pushHistory() {
            this.history.push({ partner: this.partner.slice(), barriers: Array.from(this.barriers) });
        }
        togglePair(a, b) {
            const n = this.puzzle.width * this.puzzle.height;
            if (a < 0 || a >= n || b < 0 || b >= n || a === b)
                return false;
            this.pushHistory();
            if (this.partner[a] === b) {
                this.partner[a] = -1;
                this.partner[b] = -1;
            }
            else {
                const oldA = this.partner[a];
                if (oldA >= 0)
                    this.partner[oldA] = -1;
                const oldB = this.partner[b];
                if (oldB >= 0)
                    this.partner[oldB] = -1;
                this.partner[a] = b;
                this.partner[b] = a;
                this.barriers.delete(edgeKey(a, b));
            }
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleBarrier(a, b) {
            const key = edgeKey(a, b);
            this.pushHistory();
            if (this.barriers.has(key)) {
                this.barriers.delete(key);
            }
            else {
                if (this.partner[a] === b) {
                    this.partner[a] = -1;
                    this.partner[b] = -1;
                }
                this.barriers.add(key);
            }
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        undo() {
            const prev = this.history.pop();
            if (!prev)
                return false;
            this.partner = prev.partner;
            this.barriers = new Set(prev.barriers);
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.partner.fill(-1);
            this.barriers.clear();
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const solSet = new Set(this.puzzle.solution.map(p => edgeKey(p.a, p.b)));
            for (let i = 0; i < this.partner.length; i++) {
                const p = this.partner[i];
                if (p > i && !solSet.has(edgeKey(i, p)))
                    return { a: i, b: p, action: 'split' };
            }
            for (const pr of this.puzzle.solution) {
                if (this.partner[pr.a] !== pr.b)
                    return { a: pr.a, b: pr.b, action: 'pair' };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                partner: this.partner.slice(),
                barriers: Array.from(this.barriers),
                history: this.history.slice(-100),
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
            if (!Array.isArray(obj.partner) || !Array.isArray(obj.barriers))
                return null;
            const game = new Game(diff, obj.seed);
            const len = game.partner.length;
            if (obj.partner.length !== len)
                return null;
            for (let i = 0; i < len; i++) {
                const v = obj.partner[i];
                if (typeof v !== 'number' || !Number.isInteger(v) || v < -1 || v >= len)
                    return null;
                game.partner[i] = v;
            }
            for (const b of obj.barriers) {
                if (typeof b === 'number' && Number.isInteger(b))
                    game.barriers.add(b);
            }
            game.started = game.partner.some(p => p >= 0) || game.barriers.size > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    Dominosa.Game = Game;
})(Dominosa || (Dominosa = {}));

// --- src/dominosa-ui.ts ---
"use strict";
function dominosaGame() {
    const storageKey = 'puzzle.dominosa.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Dominosa.Game.restore(savedObj.game) : null;
    let game = restored ?? new Dominosa.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverEdge = null;
    let hintEdge = null;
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
    function hitSeam(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const { width: w, height: h } = game.puzzle;
        const maxD = Math.max(12, cell * 0.42);
        let best = null;
        let bestD = maxD;
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const a = r * w + c;
                if (c + 1 < w) {
                    const sx = ox + (c + 1) * cell;
                    const sy = oy + (r + 0.5) * cell;
                    const d = Math.hypot(x - sx, y - sy);
                    if (d < bestD) {
                        bestD = d;
                        best = { a, b: a + 1 };
                    }
                }
                if (r + 1 < h) {
                    const sx = ox + (c + 0.5) * cell;
                    const sy = oy + (r + 1) * cell;
                    const d = Math.hypot(x - sx, y - sy);
                    if (d < bestD) {
                        bestD = d;
                        best = { a, b: a + w };
                    }
                }
            }
        }
        return best;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="6" y="10" width="50" height="28" rx="6" fill="var(--wash)" stroke="var(--accent)" stroke-width="2.2"/>
      <rect x="64" y="10" width="50" height="28" rx="6" fill="var(--wash)" stroke="var(--accent)" stroke-width="2.2"/>
      <rect x="6" y="46" width="28" height="64" rx="6" fill="var(--match)" stroke="var(--ink)" stroke-width="2"/>
      <rect x="42" y="46" width="72" height="28" rx="6" fill="var(--wash)" stroke="var(--accent)" stroke-width="2.2"/>
      <rect x="42" y="82" width="72" height="28" rx="6" fill="var(--match)" stroke="var(--ink)" stroke-width="2"/>
      <g font-size="14" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="19" y="29">0</text><text x="43" y="29">1</text><text x="77" y="29">2</text><text x="101" y="29">2</text>
        <text x="20" y="65">1</text><text x="20" y="99">3</text>
        <text x="60" y="65">0</text><text x="96" y="65">3</text>
        <text x="60" y="101">2</text><text x="96" y="101">1</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'dominosa',
        title: tx => tx.dominosaTitle,
        intro: tx => tx.dominosaIntro,
        rules: tx => [tx.dominosaRules1, tx.dominosaRules2, tx.dominosaRules3],
        modeLabels: tx => [tx.dominosaModeA, tx.dominosaModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.dominosaStat,
                statValue: `${st.pairCount}/${st.targetPairs}`,
                errorCount: st.errorCount,
                progressDone: st.pairCount,
                progressTotal: st.targetPairs,
                title: tx.dominosaReady,
                subtitle: tx.dominosaSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Dominosa.Game(diff, seed);
            hoverEdge = hintEdge = null;
        },
        reset: () => {
            game.reset();
            hoverEdge = hintEdge = null;
        },
        undo: () => {
            hintEdge = null;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintEdge = { a: h.a, b: h.b };
            hintAt = performance.now();
            return h.action === 'split' ? tx.dominosaHintSplit : tx.dominosaHintPair;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(width, height);
            const { width: w, height: h, grid } = game.puzzle;
            const st = game.status;
            ctx.fillStyle = colors.dark ? colors.key : colors.surface;
            ctx.beginPath();
            ctx.roundRect(ox, oy, bw, bh, 8);
            ctx.fill();
            // Subtle grid lines
            ctx.strokeStyle = colors.line;
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let r = 1; r < h; r++) {
                ctx.moveTo(ox, oy + r * cell + 0.5);
                ctx.lineTo(ox + bw, oy + r * cell + 0.5);
            }
            for (let c = 1; c < w; c++) {
                ctx.moveTo(ox + c * cell + 0.5, oy);
                ctx.lineTo(ox + c * cell + 0.5, oy + bh);
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
            // Hover preview domino
            if (hoverEdge && !game.won) {
                const ra = Math.floor(hoverEdge.a / w);
                const ca = hoverEdge.a % w;
                const rb = Math.floor(hoverEdge.b / w);
                const cb = hoverEdge.b % w;
                const x = ox + Math.min(ca, cb) * cell + 3;
                const y = oy + Math.min(ra, rb) * cell + 3;
                const dw = (Math.abs(ca - cb) + 1) * cell - 6;
                const dh = (Math.abs(ra - rb) + 1) * cell - 6;
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.45;
                ctx.lineWidth = 2.5;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.roundRect(x, y, dw, dh, 8);
                ctx.stroke();
                ctx.restore();
            }
            // Draw paired domino tiles
            const pad = Math.max(3, Math.round(cell * 0.08));
            for (let i = 0; i < w * h; i++) {
                const p = game.partner[i];
                if (p <= i)
                    continue;
                const ra = Math.floor(i / w);
                const ca = i % w;
                const rb = Math.floor(p / w);
                const cb = p % w;
                const x = ox + Math.min(ca, cb) * cell + pad;
                const y = oy + Math.min(ra, rb) * cell + pad;
                const dw = (Math.abs(ca - cb) + 1) * cell - pad * 2;
                const dh = (Math.abs(ra - rb) + 1) * cell - pad * 2;
                const dup = st.duplicateCell[i];
                ctx.fillStyle = dup
                    ? 'rgba(239, 68, 68, 0.24)'
                    : game.won
                        ? (colors.dark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.20)')
                        : colors.wash;
                ctx.strokeStyle = dup ? '#ef4444' : game.won ? '#10b981' : colors.accent;
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.roundRect(x, y, dw, dh, 8);
                ctx.fill();
                ctx.stroke();
            }
            // Draw barrier lines
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            for (const key of game.barriers) {
                const a = Math.floor(key / 1000);
                const b = key % 1000;
                const ra = Math.floor(a / w);
                const ca = a % w;
                const rb = Math.floor(b / w);
                const cb = b % w;
                ctx.beginPath();
                if (ra === rb) {
                    const sx = ox + Math.max(ca, cb) * cell;
                    ctx.moveTo(sx, oy + ra * cell + 6);
                    ctx.lineTo(sx, oy + (ra + 1) * cell - 6);
                }
                else {
                    const sy = oy + Math.max(ra, rb) * cell;
                    ctx.moveTo(ox + ca * cell + 6, sy);
                    ctx.lineTo(ox + (ca + 1) * cell - 6, sy);
                }
                ctx.stroke();
            }
            // Hint pulse
            if (hintEdge && now - hintAt < 6000) {
                const ra = Math.floor(hintEdge.a / w);
                const ca = hintEdge.a % w;
                const rb = Math.floor(hintEdge.b / w);
                const cb = hintEdge.b % w;
                const x = ox + Math.min(ca, cb) * cell + 2;
                const y = oy + Math.min(ra, rb) * cell + 2;
                const dw = (Math.abs(ca - cb) + 1) * cell - 4;
                const dh = (Math.abs(ra - rb) + 1) * cell - 4;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3 + pulse * 2;
                ctx.beginPath();
                ctx.roundRect(x, y, dw, dh, 8);
                ctx.stroke();
                ctx.restore();
            }
            // Numbers
            ctx.font = `700 ${Math.round(cell * 0.46)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const i = r * w + c;
                    ctx.fillStyle = st.duplicateCell[i] ? '#ef4444' : colors.ink;
                    ctx.fillText(String(grid[i]), ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1);
                }
            }
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2;
            ctx.strokeRect(ox, oy, bw, bh);
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const seam = hitSeam(x, y, width, height);
            if (!seam)
                return false;
            hintEdge = null;
            const useBarrier = button === 2 || altMode;
            return useBarrier ? game.toggleBarrier(seam.a, seam.b) : game.togglePair(seam.a, seam.b);
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            hoverEdge = hitSeam(x, y, width, height);
            return false;
        },
        onPointerLeave: () => { hoverEdge = null; },
        clearTransient: () => { hoverEdge = null; hintEdge = null; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('dominosa', () => [dominosaGame()]);
