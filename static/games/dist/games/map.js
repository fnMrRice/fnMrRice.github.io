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
        if (fixed.length !== regionCount || fixed.some((c, r) => !Number.isInteger(c) || c < 0 || c > 4 || (c > 0 && adj[r].some(i => fixed[i] === c))))
            return null;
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
        const { regionCount: n, centers, adj, givens } = puzzle;
        const palette = hintText('红 黄 绿 蓝', '紅 黃 綠 藍', 'red yellow green blue', '赤 黄 緑 青').split(' ');
        const paint = (c) => `${c}·${palette[c - 1]}`;
        const location = (r) => `R${centers[r][0] + 1}C${centers[r][1] + 1}`;
        const used = (r) => [...new Set(adj[r].map(i => colors[i]).filter(Boolean))];
        const clear = (r, why, kind = 'choice') => ({
            region: r, color: 0, kind,
            reason: `${why}\n${hintText('先清除', '先清除', 'Clear', '先に消す')} ${location(r)} (${paint(colors[r])})`,
        });
        const conflict = validate(puzzle, colors).badRegions.find(r => !givens[r]);
        if (conflict !== undefined) {
            const other = adj[conflict].find(i => colors[i] === colors[conflict]);
            const pair = `${location(conflict)} + ${location(other)} = ${paint(colors[conflict])}`;
            return clear(conflict, pair + hintText('，共边不能同色。', '，共邊不能同色。', '. These regions share an edge and must differ.', '。辺を共有する領域は同色にできません。'), givens[other] ? 'rule' : 'choice');
        }
        const completion = solve4Color(n, adj, colors);
        if (!completion) {
            // A locally valid partial coloring can still trap an uncolored region.
            // Prefer undoing a single move that has a verified completion.
            const painted = colors.flatMap((c, r) => c && !givens[r] ? [r] : []);
            for (const r of painted) {
                const trial = colors.slice();
                trial[r] = 0;
                const alternative = solve4Color(n, adj, trial);
                if (!alternative || alternative[r] === colors[r])
                    continue;
                const choice = `${location(r)} → ${paint(alternative[r])}`;
                return clear(r, hintText('当前未找到完整着色。保留其他区域时可改为 ', '目前未找到完整著色。保留其他區域時可改為 ', 'No completion found. Keeping the other regions, one working change is ', 'この状態では解が見つかりません。他の領域を保てる変更例 ') + choice);
            }
            const rebuilt = solve4Color(n, adj, givens);
            const r = painted.find(i => rebuilt && colors[i] !== rebuilt[i]);
            if (!rebuilt || r === undefined)
                return null;
            const alternative = location(r) + ' → ' + paint(rebuilt[r]);
            return clear(r, hintText('当前未找到完整着色。从预设颜色推得的可行示例为 ', '目前未找到完整著色。從預設顏色推得的可行範例為 ', 'No completion found. One possible coloring from the givens uses ', '解が見つかりません。指定色から塗り直した一例は ') + alternative);
        }
        const blanks = colors.flatMap((c, r) => c ? [] : [r]);
        const r = blanks.sort((a, b) => used(b).length - used(a).length)[0];
        if (r === undefined)
            return null;
        const excluded = used(r);
        const options = [1, 2, 3, 4].filter(c => !excluded.includes(c));
        const neighbors = excluded.map(paint).join(', ') || '∅';
        const why = hintText('共边区域已用的颜色不能再选', '共邊區域已用的顏色不能再選', 'Exclude colors across shared edges', '辺を共有する領域の色を除外');
        const result = options.length === 1
            ? hintText('只剩', '只剩', 'Only possibility', '残る候補')
            : hintText('一种可完成的选择', '一種可完成的選擇', 'One choice with a full completion', '最後まで塗れる一例');
        const reason = `${why} {${neighbors}} → {${options.map(paint).join(', ')}}\n${result} → ${location(r)} = ${paint(completion[r])}`;
        return { region: r, color: completion[r], reason, kind: options.length === 1 ? 'rule' : 'choice' };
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
    if (!loadSave())
        selected = regionColors.findIndex(c => c === 0);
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
        preview: () => svgPreviewById('map'),
        resumable: () => !MapPuzzle.validate(puzzle, regionColors).solved && regionColors.some((c, i) => c !== puzzle.givens[i]),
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
        hint: () => {
            const h = MapPuzzle.getHint(puzzle, regionColors);
            if (!h)
                return null;
            selected = h.region;
            hintRegion = h.region;
            hintTimer = performance.now() + 2600;
            return h.reason;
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
