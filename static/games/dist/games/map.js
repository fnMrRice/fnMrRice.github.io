"use strict";
// --- src/map.ts ---
"use strict";
// Map (Four Color): color every irregular region on a planar map with 4 colors
// so no two regions sharing an edge have the same color.
var MapPuzzle;
(function (MapPuzzle) {
    const DIRS = [
        [-1, 0], [1, 0], [0, -1], [0, 1],
    ];
    const CONFIG = {
        easy: { width: 10, height: 10, regions: 10, givenCount: 3 },
        medium: { width: 12, height: 12, regions: 16, givenCount: 4 },
        hard: { width: 14, height: 14, regions: 22, givenCount: 5 },
    };
    function solve4Color(regionCount, adj, fixed, rng) {
        const col = fixed.slice();
        let steps = 0;
        function bt(colored) {
            if (steps++ > 30000)
                return false;
            if (colored === regionCount)
                return true;
            // Pick uncolored region with fewest available colors (DSATUR / MRV)
            let bestR = -1;
            let bestAvail = 5;
            let bestMask = 0;
            for (let r = 0; r < regionCount; r++) {
                if (col[r] !== 0)
                    continue;
                let used = 0;
                for (const nb of adj[r]) {
                    const nc = col[nb];
                    if (nc > 0)
                        used |= 1 << (nc - 1);
                }
                const availMask = 15 & ~used;
                if (availMask === 0)
                    return false;
                let cnt = 0;
                for (let c = 0; c < 4; c++)
                    if (availMask & (1 << c))
                        cnt++;
                if (cnt < bestAvail) {
                    bestAvail = cnt;
                    bestR = r;
                    bestMask = availMask;
                    if (cnt === 1)
                        break;
                }
            }
            if (bestR < 0)
                return false;
            const order = [1, 2, 3, 4];
            if (rng)
                PuzzleCore.shuffle(order, rng);
            for (const c of order) {
                if ((bestMask & (1 << (c - 1))) === 0)
                    continue;
                col[bestR] = c;
                if (bt(colored + 1))
                    return true;
                col[bestR] = 0;
            }
            return false;
        }
        const initColored = col.filter(c => c > 0).length;
        return bt(initColored) ? col : null;
    }
    MapPuzzle.solve4Color = solve4Color;
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`map:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const { width: w, height: h, regions: R, givenCount } = cfg;
        const n = w * h;
        // Pick R random seed cells well-distributed across the grid
        const cellRegion = new Array(n).fill(-1);
        const frontier = Array.from({ length: R }, () => []);
        const allCells = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
        for (let rid = 0; rid < R; rid++) {
            const start = allCells[rid];
            cellRegion[start] = rid;
            frontier[rid].push(start);
        }
        // Randomized multi-source growth until every cell belongs to a region
        let unassigned = n - R;
        while (unassigned > 0) {
            let progressed = false;
            const order = PuzzleCore.shuffle(Array.from({ length: R }, (_, i) => i), rng);
            for (const rid of order) {
                const list = frontier[rid];
                while (list.length > 0) {
                    const pickIdx = Math.floor(rng() * list.length);
                    const u = list[pickIdx];
                    const ur = Math.floor(u / w);
                    const uc = u % w;
                    const openNbs = [];
                    for (const [dr, dc] of DIRS) {
                        const nr = ur + dr;
                        const nc = uc + dc;
                        if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                            continue;
                        const ni = nr * w + nc;
                        if (cellRegion[ni] === -1)
                            openNbs.push(ni);
                    }
                    if (openNbs.length === 0) {
                        list.splice(pickIdx, 1);
                        continue;
                    }
                    const target = openNbs[Math.floor(rng() * openNbs.length)];
                    cellRegion[target] = rid;
                    list.push(target);
                    unassigned--;
                    progressed = true;
                    break;
                }
            }
            if (!progressed)
                break;
        }
        // Build adjacency list
        const adjSets = Array.from({ length: R }, () => new Set());
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const a = cellRegion[r * w + c];
                if (c + 1 < w) {
                    const b = cellRegion[r * w + c + 1];
                    if (a !== b) {
                        adjSets[a].add(b);
                        adjSets[b].add(a);
                    }
                }
                if (r + 1 < h) {
                    const b = cellRegion[(r + 1) * w + c];
                    if (a !== b) {
                        adjSets[a].add(b);
                        adjSets[b].add(a);
                    }
                }
            }
        }
        const adj = adjSets.map(s => Array.from(s));
        // Compute representative interior cell for each region (closest to centroid)
        const centers = [];
        for (let rid = 0; rid < R; rid++) {
            let sr = 0;
            let sc = 0;
            const cells = [];
            for (let i = 0; i < n; i++) {
                if (cellRegion[i] === rid) {
                    sr += Math.floor(i / w);
                    sc += i % w;
                    cells.push(i);
                }
            }
            const cr = sr / Math.max(1, cells.length);
            const cc = sc / Math.max(1, cells.length);
            let best = cells[0];
            let bestD = 1e9;
            for (const idx of cells) {
                const d = Math.hypot(Math.floor(idx / w) - cr, (idx % w) - cc);
                if (d < bestD) {
                    bestD = d;
                    best = idx;
                }
            }
            centers.push([Math.floor(best / w), best % w]);
        }
        const empty = new Array(R).fill(0);
        const solution = solve4Color(R, adj, empty, rng) ?? new Array(R).fill(1);
        // Pick anchor givens
        const givens = new Array(R).fill(0);
        const pickOrder = PuzzleCore.shuffle(Array.from({ length: R }, (_, i) => i), rng);
        for (let k = 0; k < Math.min(givenCount, R); k++) {
            const rid = pickOrder[k];
            givens[rid] = solution[rid];
        }
        return {
            width: w,
            height: h,
            regionCount: R,
            difficulty,
            seed: actualSeed,
            cellRegion,
            adj,
            centers,
            givens,
            solution,
        };
    }
    MapPuzzle.generate = generate;
    function validate(puzzle, colors) {
        const R = puzzle.regionCount;
        const badSet = new Set();
        let coloredCount = 0;
        for (let r = 0; r < R; r++) {
            const c = colors[r];
            if (c > 0) {
                coloredCount++;
                for (const nb of puzzle.adj[r]) {
                    if (colors[nb] === c) {
                        badSet.add(r);
                        badSet.add(nb);
                    }
                }
            }
        }
        const solved = coloredCount === R && badSet.size === 0;
        return {
            solved,
            errorCount: badSet.size,
            coloredCount,
            totalRegions: R,
            badRegions: Array.from(badSet),
        };
    }
    MapPuzzle.validate = validate;
    function getHint(puzzle, colors) {
        const v = validate(puzzle, colors);
        // Fix a conflicting non-given region first
        if (v.badRegions.length > 0) {
            for (const r of v.badRegions) {
                if (puzzle.givens[r] === 0) {
                    return { region: r, color: puzzle.solution[r] };
                }
            }
        }
        // Try completing from player's current coloring
        const completion = solve4Color(puzzle.regionCount, puzzle.adj, colors) ?? puzzle.solution;
        for (let r = 0; r < puzzle.regionCount; r++) {
            if (colors[r] === 0)
                return { region: r, color: completion[r] };
        }
        return null;
    }
    MapPuzzle.getHint = getHint;
})(MapPuzzle || (MapPuzzle = {}));

// --- src/map-ui.ts ---
"use strict";
const mapGame = () => {
    const SAVE_KEY = 'puzzle.map.v1';
    const PALETTE_LIGHT = ['', '#ef4444', '#f59e0b', '#10b981', '#3b82f6'];
    const PALETTE_DARK = ['', '#dc2626', '#d97706', '#059669', '#2563eb'];
    let puzzle = MapPuzzle.generate('easy');
    let regionColors = puzzle.givens.slice();
    let history = [];
    let selected = -1;
    let elapsed = 0;
    let hintRegion = -1;
    let hintTimer = 0;
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.colors) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = MapPuzzle.generate(diff, raw.seed);
        if (raw.colors.length !== p.regionCount)
            return false;
        puzzle = p;
        regionColors = raw.colors.map((v, i) => (p.givens[i] > 0 ? p.givens[i] : (typeof v === 'number' && v >= 0 && v <= 4 ? v : 0)));
        history = [];
        selected = regionColors.findIndex(c => c === 0);
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintRegion = -1;
        return true;
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, colors: regionColors, elapsed });
    }
    function regionAt(x, y, w, h) {
        const pad = 16;
        const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
        const ox = Math.floor((w - cell * puzzle.width) / 2);
        const oy = Math.floor((h - cell * puzzle.height) / 2);
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= puzzle.height || c < 0 || c >= puzzle.width)
            return -1;
        return puzzle.cellRegion[r * puzzle.width + c];
    }
    const controller = {
        id: 'map',
        title: tx => tx.mapTitle,
        intro: tx => tx.mapIntro,
        rules: tx => [tx.mapRules1, tx.mapRules2, tx.mapRules3],
        modeLabels: tx => [tx.mapModeA, tx.mapModeB],
        numberPad: () => 4,
        preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="52" height="44" rx="4" fill="#ef4444" opacity="0.82"/>
      <rect x="60" y="8" width="52" height="60" rx="4" fill="#3b82f6" opacity="0.82"/>
      <rect x="8" y="52" width="52" height="60" rx="4" fill="#10b981" opacity="0.82"/>
      <rect x="60" y="68" width="52" height="44" rx="4" fill="#f59e0b" opacity="0.85"/>
      <path d="M60 8v104M8 52h52M60 68h52" stroke="var(--ink)" stroke-width="2.6"/>
      <rect x="8" y="8" width="104" height="104" rx="6" fill="none" stroke="var(--ink)" stroke-width="2.6"/>
      <circle cx="34" cy="30" r="4" fill="#ffffff"/>
      <circle cx="86" cy="90" r="4" fill="#ffffff"/>
    `),
        resumable: () => {
            if (loadSave())
                return true;
            puzzle = MapPuzzle.generate('easy');
            regionColors = puzzle.givens.slice();
            selected = regionColors.findIndex(c => c === 0);
            return false;
        },
        getInfo: tx => {
            const v = MapPuzzle.validate(puzzle, regionColors);
            return {
                statLabel: tx.mapStat,
                statValue: `${v.coloredCount}/${v.totalRegions}`,
                errorCount: v.errorCount,
                progressDone: v.coloredCount,
                progressTotal: v.totalRegions,
                title: v.solved ? tx.won : tx.mapReady,
                subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.mapSub,
                won: v.solved,
                canUndo: history.length > 0,
                difficulty: puzzle.difficulty,
                seed: puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            puzzle = MapPuzzle.generate(diff, seed);
            regionColors = puzzle.givens.slice();
            history = [];
            selected = regionColors.findIndex(c => c === 0);
            elapsed = 0;
            hintRegion = -1;
            persist();
        },
        reset: () => {
            history.push(regionColors.slice());
            regionColors = puzzle.givens.slice();
            hintRegion = -1;
            persist();
        },
        undo: () => {
            const prev = history.pop();
            if (!prev)
                return false;
            regionColors = prev;
            hintRegion = -1;
            persist();
            return true;
        },
        hint: tx => {
            const h = MapPuzzle.getHint(puzzle, regionColors);
            if (!h)
                return null;
            selected = h.region;
            hintRegion = h.region;
            hintTimer = performance.now() + 2600;
            return tx.mapHintPaint.replace('{n}', String(h.color));
        },
        onPointerDown: (x, y, button, altMode, w, h) => {
            const rid = regionAt(x, y, w, h);
            if (rid < 0)
                return false;
            selected = rid;
            if (puzzle.givens[rid] > 0)
                return true;
            const isClear = button === 2 || (button === 0 && altMode);
            const next = isClear ? 0 : ((regionColors[rid] + 1) % 5);
            if (next === regionColors[rid])
                return true;
            history.push(regionColors.slice());
            if (history.length > 200)
                history.shift();
            regionColors[rid] = next;
            hintRegion = -1;
            persist();
            return true;
        },
        onDigit: (digit, _altMode) => {
            if (selected < 0 || puzzle.givens[selected] > 0)
                return false;
            if (digit < 0 || digit > 4)
                return false;
            const next = digit === 0 ? 0 : (regionColors[selected] === digit ? 0 : digit);
            history.push(regionColors.slice());
            if (history.length > 200)
                history.shift();
            regionColors[selected] = next;
            hintRegion = -1;
            persist();
            return true;
        },
        draw: (ctx, w, h, colors, now) => {
            const pad = 16;
            const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
            const bw = cell * puzzle.width;
            const bh = cell * puzzle.height;
            const ox = Math.floor((w - bw) / 2);
            const oy = Math.floor((h - bh) / 2);
            const v = MapPuzzle.validate(puzzle, regionColors);
            const badSet = new Set(v.badRegions);
            const pal = colors.dark ? PALETTE_DARK : PALETTE_LIGHT;
            for (let r = 0; r < puzzle.height; r++) {
                for (let c = 0; c < puzzle.width; c++) {
                    const rid = puzzle.cellRegion[r * puzzle.width + c];
                    const colIdx = regionColors[rid];
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    ctx.fillStyle = colIdx > 0 ? pal[colIdx] : colors.surface;
                    ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
                    if (rid === selected) {
                        ctx.fillStyle = 'rgba(255,255,255,0.18)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (rid === hintRegion && now < hintTimer) {
                        ctx.fillStyle = 'rgba(245,158,11,0.38)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                }
            }
            // Draw bold region borders
            ctx.strokeStyle = colors.dark ? '#0f172a' : '#1e293b';
            ctx.lineWidth = 2.4;
            for (let r = 0; r < puzzle.height; r++) {
                for (let c = 0; c < puzzle.width; c++) {
                    const a = puzzle.cellRegion[r * puzzle.width + c];
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    if (c + 1 < puzzle.width && puzzle.cellRegion[r * puzzle.width + c + 1] !== a) {
                        ctx.beginPath();
                        ctx.moveTo(x + cell, y);
                        ctx.lineTo(x + cell, y + cell);
                        ctx.stroke();
                    }
                    if (r + 1 < puzzle.height && puzzle.cellRegion[(r + 1) * puzzle.width + c] !== a) {
                        ctx.beginPath();
                        ctx.moveTo(x, y + cell);
                        ctx.lineTo(x + cell, y + cell);
                        ctx.stroke();
                    }
                }
            }
            // Pins for fixed givens & conflict badges
            for (let rid = 0; rid < puzzle.regionCount; rid++) {
                const [cr, cc] = puzzle.centers[rid];
                const cx = ox + (cc + 0.5) * cell;
                const cy = oy + (cr + 0.5) * cell;
                if (badSet.has(rid)) {
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(cx, cy, Math.max(7, cell * 0.28), 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#dc2626';
                    ctx.font = `800 ${Math.max(11, Math.round(cell * 0.36))}px system-ui, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('!', cx, cy + 1);
                }
                else if (puzzle.givens[rid] > 0) {
                    ctx.fillStyle = '#ffffff';
                    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.arc(cx, cy, Math.max(4, cell * 0.16), 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
            }
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(ox, oy, bw, bh);
        },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    };
    return puzzleShell.register(controller);
};
registerBundle('map', () => [mapGame()]);
