"use strict";
// --- src/galaxies.ts ---
"use strict";
var Galaxies;
(function (Galaxies) {
    Galaxies.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 5, h: 5 },
        medium: { w: 6, h: 6 },
        hard: { w: 7, h: 7 },
    };
    /** Internal vertical walls between (r,c) and (r,c+1): count = h * (w - 1) */
    function vWallCount(w, h) {
        return h * (w - 1);
    }
    Galaxies.vWallCount = vWallCount;
    function totalWallCount(w, h) {
        return h * (w - 1) + (h - 1) * w;
    }
    Galaxies.totalWallCount = totalWallCount;
    function vWallId(w, r, c) {
        return r * (w - 1) + c;
    }
    Galaxies.vWallId = vWallId;
    function hWallId(w, h, r, c) {
        return h * (w - 1) + r * w + c;
    }
    Galaxies.hWallId = hWallId;
    function dotSeedCells(w, h, dx, dy) {
        const cells = [];
        const rs = dy % 2 === 1 ? [(dy - 1) / 2] : [dy / 2 - 1, dy / 2];
        const cs = dx % 2 === 1 ? [(dx - 1) / 2] : [dx / 2 - 1, dx / 2];
        for (const r of rs) {
            for (const c of cs) {
                if (r >= 0 && r < h && c >= 0 && c < w)
                    cells.push(r * w + c);
            }
        }
        return cells;
    }
    function edgesFromOwners(w, h, owner) {
        const edges = new Array(totalWallCount(w, h)).fill(false);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w - 1; c++) {
                if (owner[r * w + c] !== owner[r * w + c + 1])
                    edges[vWallId(w, r, c)] = true;
            }
        }
        for (let r = 0; r < h - 1; r++) {
            for (let c = 0; c < w; c++) {
                if (owner[r * w + c] !== owner[(r + 1) * w + c])
                    edges[hWallId(w, h, r, c)] = true;
            }
        }
        return edges;
    }
    function countSolutions(w, h, dots, limit = 2, nodeLimit = 22000) {
        const n = w * h;
        const owner = new Int32Array(n).fill(-1);
        const trail = [];
        function assign(idx, dotId) {
            const cur = owner[idx];
            if (cur === dotId)
                return true;
            if (cur !== -1)
                return false;
            const dot = dots[dotId];
            const r = Math.floor(idx / w);
            const c = idx % w;
            const mr = dot.dy - r - 1;
            const mc = dot.dx - c - 1;
            if (mr < 0 || mr >= h || mc < 0 || mc >= w)
                return false;
            const midx = mr * w + mc;
            if (owner[midx] !== -1 && owner[midx] !== dotId)
                return false;
            trail.push(idx);
            owner[idx] = dotId;
            if (midx !== idx) {
                trail.push(midx);
                owner[midx] = dotId;
            }
            return true;
        }
        function undo(mark) {
            while (trail.length > mark)
                owner[trail.pop()] = -1;
        }
        // Lock seed cells for each dot
        for (const dot of dots) {
            for (const idx of dotSeedCells(w, h, dot.dx, dot.dy)) {
                if (!assign(idx, dot.id))
                    return { count: 0, solution: null, truncated: false };
            }
        }
        // Precompute valid candidate dots for each cell
        const cellCands = Array.from({ length: n }, (_, idx) => {
            const r = Math.floor(idx / w);
            const c = idx % w;
            const list = [];
            for (const dot of dots) {
                const mr = dot.dy - r - 1;
                const mc = dot.dx - c - 1;
                if (mr < 0 || mr >= h || mc < 0 || mc >= w)
                    continue;
                const midx = mr * w + mc;
                if (owner[midx] !== -1 && owner[midx] !== dot.id)
                    continue;
                list.push(dot.id);
            }
            return list;
        });
        function allGalaxiesConnected() {
            for (const dot of dots) {
                const seeds = dotSeedCells(w, h, dot.dx, dot.dy);
                if (seeds.length === 0)
                    return false;
                let total = 0;
                for (let i = 0; i < n; i++)
                    if (owner[i] === dot.id)
                        total++;
                const vis = new Uint8Array(n);
                const q = [seeds[0]];
                vis[seeds[0]] = 1;
                for (let qi = 0; qi < q.length; qi++) {
                    const cur = q[qi];
                    const r = Math.floor(cur / w);
                    const c = cur % w;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
                            const ni = nr * w + nc;
                            if (owner[ni] === dot.id && !vis[ni]) {
                                vis[ni] = 1;
                                q.push(ni);
                            }
                        }
                    }
                }
                if (q.length !== total)
                    return false;
            }
            return true;
        }
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function propagate() {
            let prevLen = -1;
            while (trail.length !== prevLen) {
                prevLen = trail.length;
                for (let i = 0; i < n; i++) {
                    if (owner[i] !== -1)
                        continue;
                    const r = Math.floor(i / w);
                    const c = i % w;
                    let validCnt = 0;
                    let lastDot = -1;
                    for (const did of cellCands[i]) {
                        const dot = dots[did];
                        const mr = dot.dy - r - 1;
                        const mc = dot.dx - c - 1;
                        const midx = mr * w + mc;
                        if (owner[midx] !== -1 && owner[midx] !== did)
                            continue;
                        validCnt++;
                        lastDot = did;
                        if (validCnt > 1)
                            break;
                    }
                    if (validCnt === 0)
                        return false;
                    if (validCnt === 1) {
                        if (!assign(i, lastDot))
                            return false;
                    }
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
            // Pick unassigned cell with fewest valid candidate dots
            let pick = -1;
            let bestOpts = null;
            let bestCnt = 1e9;
            for (let i = 0; i < n; i++) {
                if (owner[i] !== -1)
                    continue;
                const r = Math.floor(i / w);
                const c = i % w;
                const opts = [];
                for (const did of cellCands[i]) {
                    const dot = dots[did];
                    const midx = (dot.dy - r - 1) * w + (dot.dx - c - 1);
                    if (owner[midx] === -1 || owner[midx] === did)
                        opts.push(did);
                }
                if (opts.length === 0) {
                    undo(mark);
                    return;
                }
                if (opts.length < bestCnt) {
                    bestCnt = opts.length;
                    pick = i;
                    bestOpts = opts;
                    if (bestCnt === 2)
                        break;
                }
            }
            if (pick < 0) {
                if (allGalaxiesConnected()) {
                    solutions++;
                    if (!firstSol)
                        firstSol = Array.from(owner);
                }
                undo(mark);
                return;
            }
            for (const did of bestOpts) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const m = trail.length;
                if (assign(pick, did))
                    search();
                undo(m);
            }
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Galaxies.countSolutions = countSolutions;
    function tryBuildCandidate(w, h, rng) {
        const n = w * h;
        const owner = new Array(n).fill(-1);
        const dots = [];
        const galaxyCells = [];
        // Generate candidate dot centers
        const allPos = [];
        for (let dy = 1; dy <= 2 * h - 1; dy++) {
            for (let dx = 1; dx <= 2 * w - 1; dx++)
                allPos.push({ dx, dy });
        }
        PuzzleCore.shuffle(allPos, rng);
        // Place initial galaxy seeds
        const targetDots = Math.max(4, Math.floor(n / 4.2));
        for (const pos of allPos) {
            if (dots.length >= targetDots)
                break;
            const seeds = dotSeedCells(w, h, pos.dx, pos.dy);
            if (seeds.some(i => owner[i] !== -1))
                continue;
            const id = dots.length;
            dots.push({ id, dx: pos.dx, dy: pos.dy });
            galaxyCells.push(seeds.slice());
            for (const i of seeds)
                owner[i] = id;
        }
        // Symmetrically expand existing galaxies
        let grew = true;
        while (grew) {
            grew = false;
            const order = dots.map(d => d.id);
            PuzzleCore.shuffle(order, rng);
            for (const did of order) {
                const dot = dots[did];
                const cells = galaxyCells[did];
                if (cells.length >= 8)
                    continue;
                const cands = [];
                for (const cur of cells) {
                    const r = Math.floor(cur / w);
                    const c = cur % w;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                            continue;
                        const ni = nr * w + nc;
                        if (owner[ni] !== -1)
                            continue;
                        const mr = dot.dy - nr - 1;
                        const mc = dot.dx - nc - 1;
                        if (mr < 0 || mr >= h || mc < 0 || mc >= w)
                            continue;
                        const mi = mr * w + mc;
                        if (owner[mi] !== -1)
                            continue;
                        if (!cands.includes(ni))
                            cands.push(ni);
                    }
                }
                if (cands.length > 0) {
                    const pick = cands[Math.floor(rng() * cands.length)];
                    const pr = Math.floor(pick / w);
                    const pc = pick % w;
                    const mi = (dot.dy - pr - 1) * w + (dot.dx - pc - 1);
                    owner[pick] = did;
                    cells.push(pick);
                    if (mi !== pick) {
                        owner[mi] = did;
                        cells.push(mi);
                    }
                    grew = true;
                }
            }
        }
        // Fill any remaining unassigned cells with 1x1 or 1x2 dots
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const i = r * w + c;
                if (owner[i] !== -1)
                    continue;
                const id = dots.length;
                if (c + 1 < w && owner[i + 1] === -1 && rng() < 0.5) {
                    dots.push({ id, dx: 2 * c + 2, dy: 2 * r + 1 });
                    owner[i] = id;
                    owner[i + 1] = id;
                }
                else if (r + 1 < h && owner[i + w] === -1 && rng() < 0.5) {
                    dots.push({ id, dx: 2 * c + 1, dy: 2 * r + 2 });
                    owner[i] = id;
                    owner[i + w] = id;
                }
                else {
                    dots.push({ id, dx: 2 * c + 1, dy: 2 * r + 1 });
                    owner[i] = id;
                }
            }
        }
        const check = countSolutions(w, h, dots, 2, 16000);
        if (check.count !== 1 || check.truncated)
            return null;
        return { dots, owner };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const rng = PuzzleCore.createRng(`galaxies:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 90; attempt++) {
            const built = tryBuildCandidate(cfg.w, cfg.h, rng);
            if (built) {
                return {
                    width: cfg.w,
                    height: cfg.h,
                    difficulty,
                    seed,
                    dots: built.dots,
                    solutionOwner: built.owner,
                    solutionEdges: edgesFromOwners(cfg.w, cfg.h, built.owner),
                };
            }
        }
        // Fallback: 1-cell galaxies
        const dots = [];
        const owner = [];
        for (let r = 0; r < cfg.h; r++) {
            for (let c = 0; c < cfg.w; c++) {
                const id = r * cfg.w + c;
                dots.push({ id, dx: 2 * c + 1, dy: 2 * r + 1 });
                owner.push(id);
            }
        }
        return {
            width: cfg.w,
            height: cfg.h,
            difficulty,
            seed,
            dots,
            solutionOwner: owner,
            solutionEdges: edgesFromOwners(cfg.w, cfg.h, owner),
        };
    }
    Galaxies.generate = generate;
    function evaluate(puzzle, edges) {
        const { width: w, height: h, dots } = puzzle;
        const n = w * h;
        const cellValid = new Array(n).fill(false);
        const vis = new Uint8Array(n);
        let validGalaxies = 0;
        let errorCount = 0;
        for (let i = 0; i < n; i++) {
            if (vis[i])
                continue;
            // BFS connected region bounded by current walls
            const q = [i];
            vis[i] = 1;
            const cellSet = new Set([i]);
            for (let qi = 0; qi < q.length; qi++) {
                const cur = q[qi];
                const r = Math.floor(cur / w);
                const c = cur % w;
                if (c + 1 < w && !edges[vWallId(w, r, c)] && !vis[cur + 1]) {
                    vis[cur + 1] = 1;
                    q.push(cur + 1);
                    cellSet.add(cur + 1);
                }
                if (c > 0 && !edges[vWallId(w, r, c - 1)] && !vis[cur - 1]) {
                    vis[cur - 1] = 1;
                    q.push(cur - 1);
                    cellSet.add(cur - 1);
                }
                if (r + 1 < h && !edges[hWallId(w, h, r, c)] && !vis[cur + w]) {
                    vis[cur + w] = 1;
                    q.push(cur + w);
                    cellSet.add(cur + w);
                }
                if (r > 0 && !edges[hWallId(w, h, r - 1, c)] && !vis[cur - w]) {
                    vis[cur - w] = 1;
                    q.push(cur - w);
                    cellSet.add(cur - w);
                }
            }
            // Find dots strictly inside this region (all of a dot's seed cells belong to this region)
            const inDots = [];
            for (const dot of dots) {
                const seeds = dotSeedCells(w, h, dot.dx, dot.dy);
                if (seeds.every(s => cellSet.has(s)))
                    inDots.push(dot);
            }
            if (inDots.length === 1) {
                const dot = inDots[0];
                let sym = true;
                for (const ci of q) {
                    const r = Math.floor(ci / w);
                    const c = ci % w;
                    const mr = dot.dy - r - 1;
                    const mc = dot.dx - c - 1;
                    if (mr < 0 || mr >= h || mc < 0 || mc >= w || !cellSet.has(mr * w + mc)) {
                        sym = false;
                        break;
                    }
                }
                if (sym) {
                    validGalaxies++;
                    for (const ci of q)
                        cellValid[ci] = true;
                }
            }
            else if (inDots.length === 0) {
                errorCount++;
            }
        }
        // Also check no wall splits a dot's own seed cells
        for (const dot of dots) {
            const seeds = dotSeedCells(w, h, dot.dx, dot.dy);
            if (seeds.length >= 2) {
                for (let a = 0; a < seeds.length; a++) {
                    for (let b = a + 1; b < seeds.length; b++) {
                        const i1 = seeds[a];
                        const i2 = seeds[b];
                        const r1 = Math.floor(i1 / w), c1 = i1 % w;
                        const r2 = Math.floor(i2 / w), c2 = i2 % w;
                        if (r1 === r2 && Math.abs(c1 - c2) === 1 && edges[vWallId(w, r1, Math.min(c1, c2))])
                            errorCount++;
                        if (c1 === c2 && Math.abs(r1 - r2) === 1 && edges[hWallId(w, h, Math.min(r1, r2), c1)])
                            errorCount++;
                    }
                }
            }
        }
        const solved = validGalaxies === dots.length && errorCount === 0 && cellValid.every(Boolean);
        return { cellValid, validGalaxies, totalGalaxies: dots.length, errorCount, solved };
    }
    Galaxies.evaluate = evaluate;
    class Game {
        puzzle;
        edges;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.edges = new Array(totalWallCount(this.puzzle.width, this.puzzle.height)).fill(false);
        }
        get status() {
            return evaluate(this.puzzle, this.edges);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setEdge(edge, next) {
            if (edge < 0 || edge >= this.edges.length)
                return false;
            const prev = this.edges[edge];
            if (prev === next)
                return false;
            this.edges[edge] = next;
            this.history.push({ edge, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        toggleEdge(edge) {
            if (edge < 0 || edge >= this.edges.length)
                return false;
            return this.setEdge(edge, !this.edges[edge]);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.edges[step.edge] = step.prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.edges.fill(false);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solutionEdges;
            for (let e = 0; e < this.edges.length; e++) {
                if (this.edges[e] && !sol[e])
                    return { edge: e, action: 'remove' };
            }
            for (let e = 0; e < this.edges.length; e++) {
                if (sol[e] && !this.edges[e])
                    return { edge: e, action: 'add' };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                edges: this.edges.slice(),
                history: this.history.slice(-250),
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
            if (!Array.isArray(obj.edges))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.edges.length !== game.edges.length)
                return null;
            for (let i = 0; i < obj.edges.length; i++) {
                if (typeof obj.edges[i] !== 'boolean')
                    return null;
                game.edges[i] = obj.edges[i];
            }
            game.started = game.edges.some(Boolean);
            game.won = game.status.solved;
            return game;
        }
    }
    Galaxies.Game = Game;
})(Galaxies || (Galaxies = {}));

// --- src/galaxies-ui.ts ---
"use strict";
function galaxiesGame() {
    const storageKey = 'puzzle.galaxies.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Galaxies.Game.restore(savedObj.game) : null;
    let game = restored ?? new Galaxies.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverEdge = -1;
    let hintEdge = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 14;
        const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
        const bw = cell * game.puzzle.width;
        const bh = cell * game.puzzle.height;
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bh) / 2);
        return { cell, bw, bh, ox, oy };
    }
    function edgeSegment(edge, cell, ox, oy) {
        const { width: w, height: h } = game.puzzle;
        const vc = Galaxies.vWallCount(w, h);
        if (edge < vc) {
            const r = Math.floor(edge / (w - 1));
            const c = edge % (w - 1);
            const x = ox + (c + 1) * cell;
            return [x, oy + r * cell, x, oy + (r + 1) * cell];
        }
        const idx = edge - vc;
        const r = Math.floor(idx / w);
        const c = idx % w;
        const y = oy + (r + 1) * cell;
        return [ox + c * cell, y, ox + (c + 1) * cell, y];
    }
    function hitEdge(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const total = Galaxies.totalWallCount(game.puzzle.width, game.puzzle.height);
        const maxD = Math.max(12, cell * 0.32);
        let best = -1;
        let bestD = maxD;
        for (let e = 0; e < total; e++) {
            const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len2 = dx * dx + dy * dy;
            const t = Math.max(0.14, Math.min(0.86, ((x - x1) * dx + (y - y1) * dy) / len2));
            const d = Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
            if (d < bestD) {
                bestD = d;
                best = e;
            }
        }
        return best;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="60" height="60" fill="var(--wash)" opacity="0.7"/>
      <rect x="60" y="60" width="60" height="60" fill="var(--wash)" opacity="0.7"/>
      <rect x="60" y="0" width="60" height="60" fill="var(--match)" opacity="0.5"/>
      <rect x="0" y="60" width="60" height="60" fill="var(--match)" opacity="0.5"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1"/>
      <path d="M60 0v120M0 60h120" stroke="var(--ink)" stroke-width="3"/>
      <circle cx="30" cy="30" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
      <circle cx="90" cy="30" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
      <circle cx="30" cy="90" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
      <circle cx="90" cy="90" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
    `);
    }
    return puzzleShell.register({
        id: 'galaxies',
        title: tx => tx.galaxiesTitle,
        intro: tx => tx.galaxiesIntro,
        rules: tx => [tx.galaxiesRules1, tx.galaxiesRules2, tx.galaxiesRules3],
        modeLabels: tx => [tx.galaxiesModeA, tx.galaxiesModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.galaxiesStat,
                statValue: `${st.validGalaxies}/${st.totalGalaxies}`,
                errorCount: st.errorCount,
                progressDone: st.validGalaxies,
                progressTotal: st.totalGalaxies,
                title: tx.galaxiesReady,
                subtitle: tx.galaxiesSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Galaxies.Game(diff, seed);
            hoverEdge = hintEdge = -1;
        },
        reset: () => {
            game.reset();
            hoverEdge = hintEdge = -1;
        },
        undo: () => {
            hintEdge = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintEdge = h.edge;
            hintAt = performance.now();
            return h.action === 'remove' ? tx.galaxiesHintRemove : tx.galaxiesHintAdd;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(width, height);
            const { width: w, height: h, dots } = game.puzzle;
            const st = game.status;
            const total = Galaxies.totalWallCount(w, h);
            ctx.fillStyle = colors.dark ? colors.key : colors.surface;
            ctx.fillRect(ox, oy, bw, bh);
            // Highlight cells belonging to valid symmetric galaxies
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    if (!st.cellValid[r * w + c])
                        continue;
                    ctx.fillStyle = game.won
                        ? (colors.dark ? 'rgba(16, 185, 129, 0.24)' : 'rgba(16, 185, 129, 0.18)')
                        : colors.wash;
                    ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
                }
            }
            // Thin base grid
            ctx.strokeStyle = colors.line;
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
            // Hover edge preview
            if (hoverEdge >= 0 && !game.won) {
                const [x1, y1, x2, y2] = edgeSegment(hoverEdge, cell, ox, oy);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.4;
                ctx.lineWidth = 6;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Drawn galaxy walls
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let e = 0; e < total; e++) {
                if (!game.edges[e])
                    continue;
                const [x1, y1, x2, y2] = edgeSegment(e, cell, ox, oy);
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
            }
            ctx.stroke();
            // Outer border
            ctx.lineWidth = 2.6;
            ctx.strokeRect(ox, oy, bw, bh);
            // Hint pulse edge
            if (hintEdge >= 0 && now - hintAt < 6000) {
                const [x1, y1, x2, y2] = edgeSegment(hintEdge, cell, ox, oy);
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 4.5 + pulse * 2.5;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Galaxy center dots
            const dr = Math.max(5.5, cell * 0.14);
            for (const dot of dots) {
                const cx = ox + (dot.dx / 2) * cell;
                const cy = oy + (dot.dy / 2) * cell;
                ctx.fillStyle = colors.surface;
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.arc(cx, cy, dr, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const e = hitEdge(x, y, width, height);
            if (e < 0)
                return false;
            hintEdge = -1;
            if (button === 2 || altMode)
                return game.setEdge(e, false);
            return game.toggleEdge(e);
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            hoverEdge = hitEdge(x, y, width, height);
            return false;
        },
        onPointerLeave: () => { hoverEdge = -1; },
        clearTransient: () => { hoverEdge = -1; hintEdge = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('galaxies', () => [galaxiesGame()]);
