"use strict";
// --- src/flood.ts ---
"use strict";
// Flood: flood-fill the grid from top-left into a single uniform color within the move limit.
var Flood;
(function (Flood) {
    const DIRS = [
        [-1, 0], [1, 0], [0, -1], [0, 1],
    ];
    const CONFIG = {
        easy: { size: 8, numColors: 5, margin: 2 },
        medium: { size: 10, numColors: 6, margin: 1 },
        hard: { size: 12, numColors: 6, margin: 0 },
    };
    function getFloodRegion(w, h, grid) {
        const n = w * h;
        const region = new Uint8Array(n);
        const startColor = grid[0];
        const q = [0];
        region[0] = 1;
        let head = 0;
        while (head < q.length) {
            const u = q[head++];
            const r = Math.floor(u / w);
            const c = u % w;
            for (const [dr, dc] of DIRS) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                    continue;
                const ni = nr * w + nc;
                if (!region[ni] && grid[ni] === startColor) {
                    region[ni] = 1;
                    q.push(ni);
                }
            }
        }
        return region;
    }
    Flood.getFloodRegion = getFloodRegion;
    function applyFlood(w, h, grid, newColor) {
        if (grid[0] === newColor)
            return grid.slice();
        const region = getFloodRegion(w, h, grid);
        const next = grid.slice();
        for (let i = 0; i < next.length; i++) {
            if (region[i])
                next[i] = newColor;
        }
        return next;
    }
    Flood.applyFlood = applyFlood;
    function regionSize(w, h, grid) {
        const reg = getFloodRegion(w, h, grid);
        let cnt = 0;
        for (let i = 0; i < reg.length; i++)
            if (reg[i])
                cnt++;
        return cnt;
    }
    Flood.regionSize = regionSize;
    function isSolved(grid) {
        const c0 = grid[0];
        for (let i = 1; i < grid.length; i++) {
            if (grid[i] !== c0)
                return false;
        }
        return true;
    }
    Flood.isSolved = isSolved;
    // 2-ply greedy lookahead hint
    function bestColor(w, h, numColors, grid) {
        const curColor = grid[0];
        const curSize = regionSize(w, h, grid);
        let bestC = -1;
        let bestScore = -1;
        for (let c1 = 1; c1 <= numColors; c1++) {
            if (c1 === curColor)
                continue;
            const g1 = applyFlood(w, h, grid, c1);
            const s1 = regionSize(w, h, g1);
            if (s1 === w * h)
                return c1;
            if (s1 <= curSize)
                continue;
            let s2Max = s1;
            for (let c2 = 1; c2 <= numColors; c2++) {
                if (c2 === c1)
                    continue;
                const g2 = applyFlood(w, h, g1, c2);
                const s2 = regionSize(w, h, g2);
                if (s2 > s2Max)
                    s2Max = s2;
            }
            const score = s2Max * 100 + s1;
            if (score > bestScore) {
                bestScore = score;
                bestC = c1;
            }
        }
        if (bestC < 0) {
            for (let c = 1; c <= numColors; c++)
                if (c !== curColor)
                    return c;
        }
        return bestC;
    }
    Flood.bestColor = bestColor;
    function solveGreedy(w, h, numColors, initial) {
        let g = initial.slice();
        const moves = [];
        let guard = 0;
        while (!isSolved(g) && guard < 100) {
            guard++;
            const c = bestColor(w, h, numColors, g);
            moves.push(c);
            g = applyFlood(w, h, g, c);
        }
        return moves;
    }
    Flood.solveGreedy = solveGreedy;
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`flood:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const { size, numColors, margin } = cfg;
        const n = size * size;
        const initial = new Array(n);
        for (let i = 0; i < n; i++) {
            initial[i] = 1 + Math.floor(rng() * numColors);
        }
        // Ensure not already uniform
        if (isSolved(initial))
            initial[n - 1] = (initial[0] % numColors) + 1;
        const par = solveGreedy(size, size, numColors, initial).length;
        const moveLimit = par + margin;
        return { width: size, height: size, numColors, moveLimit, difficulty, seed: actualSeed, initial };
    }
    Flood.generate = generate;
})(Flood || (Flood = {}));

// --- src/flood-ui.ts ---
"use strict";
const floodGame = () => {
    const SAVE_KEY = 'puzzle.flood.v1';
    const PALETTE = ['', '#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];
    let puzzle = Flood.generate('easy');
    let grid = puzzle.initial.slice();
    let history = [];
    let elapsed = 0;
    let hintColor = -1;
    let hintTimer = 0;
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.grid) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Flood.generate(diff, raw.seed);
        if (raw.grid.length !== p.width * p.height)
            return false;
        puzzle = p;
        grid = raw.grid.map(v => (typeof v === 'number' && v >= 1 && v <= p.numColors ? v : 1));
        history = Array.isArray(raw.history)
            ? raw.history.filter(h => Array.isArray(h) && h.length === p.width * p.height)
            : [];
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintColor = -1;
        return true;
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, grid, history, elapsed });
    }
    function pickColor(color) {
        if (color < 1 || color > puzzle.numColors)
            return false;
        if (Flood.isSolved(grid))
            return false;
        if (history.length >= puzzle.moveLimit)
            return false;
        if (grid[0] === color)
            return false;
        history.push(grid.slice());
        grid = Flood.applyFlood(puzzle.width, puzzle.height, grid, color);
        hintColor = -1;
        persist();
        return true;
    }
    const controller = {
        id: 'flood',
        title: tx => tx.floodTitle,
        intro: tx => tx.floodIntro,
        rules: tx => [tx.floodRules1, tx.floodRules2, tx.floodRules3],
        modeLabels: tx => [tx.floodModeA, tx.floodModeB],
        numberPad: () => puzzle.numColors,
        preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="52" height="52" rx="4" fill="#3b82f6"/>
      <rect x="60" y="8" width="26" height="26" fill="#3b82f6"/>
      <rect x="86" y="8" width="26" height="26" fill="#ef4444"/>
      <rect x="60" y="34" width="26" height="26" fill="#f59e0b"/>
      <rect x="86" y="34" width="26" height="26" fill="#10b981"/>
      <rect x="8" y="60" width="26" height="26" fill="#3b82f6"/>
      <rect x="34" y="60" width="26" height="26" fill="#10b981"/>
      <rect x="60" y="60" width="26" height="26" fill="#8b5cf6"/>
      <rect x="86" y="60" width="26" height="26" fill="#f59e0b"/>
      <rect x="8" y="86" width="26" height="26" fill="#ef4444"/>
      <rect x="34" y="86" width="26" height="26" fill="#8b5cf6"/>
      <rect x="60" y="86" width="26" height="26" fill="#ec4899"/>
      <rect x="86" y="86" width="26" height="26" fill="#ef4444"/>
      <rect x="8" y="8" width="104" height="104" rx="8" fill="none" stroke="var(--ink)" stroke-width="2.4"/>
    `),
        resumable: () => {
            if (loadSave())
                return true;
            puzzle = Flood.generate('easy');
            grid = puzzle.initial.slice();
            return false;
        },
        getInfo: tx => {
            const solved = Flood.isSolved(grid);
            const moves = history.length;
            const out = !solved && moves >= puzzle.moveLimit;
            const done = Flood.regionSize(puzzle.width, puzzle.height, grid);
            return {
                statLabel: tx.floodStat,
                statValue: `${moves}/${puzzle.moveLimit}`,
                errorCount: out ? 1 : 0,
                progressDone: done,
                progressTotal: puzzle.width * puzzle.height,
                title: solved ? tx.won : out ? tx.floodOutOfMoves : tx.floodReady,
                subtitle: solved ? tx.wonSub.replace('{time}', '') : tx.floodSub,
                won: solved,
                canUndo: history.length > 0,
                difficulty: puzzle.difficulty,
                seed: puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            puzzle = Flood.generate(diff, seed);
            grid = puzzle.initial.slice();
            history = [];
            elapsed = 0;
            hintColor = -1;
            persist();
        },
        reset: () => {
            if (history.length === 0)
                return;
            grid = puzzle.initial.slice();
            history = [];
            hintColor = -1;
            persist();
        },
        undo: () => {
            const prev = history.pop();
            if (!prev)
                return false;
            grid = prev;
            hintColor = -1;
            persist();
            return true;
        },
        hint: tx => {
            if (Flood.isSolved(grid))
                return null;
            const c = Flood.bestColor(puzzle.width, puzzle.height, puzzle.numColors, grid);
            hintColor = c;
            hintTimer = performance.now() + 2600;
            return tx.floodHintPick.replace('{n}', String(c));
        },
        onPointerDown: (x, y, button, _altMode, w, h) => {
            if (button !== 0)
                return false;
            const pad = 16;
            const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
            const ox = Math.floor((w - cell * puzzle.width) / 2);
            const oy = Math.floor((h - cell * puzzle.height) / 2);
            const c = Math.floor((x - ox) / cell);
            const r = Math.floor((y - oy) / cell);
            if (r < 0 || r >= puzzle.height || c < 0 || c >= puzzle.width)
                return false;
            return pickColor(grid[r * puzzle.width + c]);
        },
        onDigit: (digit) => pickColor(digit),
        draw: (ctx, w, h, colors, now) => {
            const pad = 16;
            const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
            const bw = cell * puzzle.width;
            const bh = cell * puzzle.height;
            const ox = Math.floor((w - bw) / 2);
            const oy = Math.floor((h - bh) / 2);
            const reg = Flood.getFloodRegion(puzzle.width, puzzle.height, grid);
            for (let r = 0; r < puzzle.height; r++) {
                for (let c = 0; c < puzzle.width; c++) {
                    const idx = r * puzzle.width + c;
                    const col = grid[idx];
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    ctx.fillStyle = PALETTE[col];
                    ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
                    if (hintColor === col && !reg[idx] && now < hintTimer) {
                        ctx.strokeStyle = '#ffffff';
                        ctx.lineWidth = 2.5;
                        ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
                    }
                }
            }
            // Draw crisp white outline around current flooded territory
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 2.5;
            for (let r = 0; r < puzzle.height; r++) {
                for (let c = 0; c < puzzle.width; c++) {
                    const idx = r * puzzle.width + c;
                    if (!reg[idx])
                        continue;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    if (c + 1 < puzzle.width && !reg[idx + 1]) {
                        ctx.beginPath();
                        ctx.moveTo(x + cell, y);
                        ctx.lineTo(x + cell, y + cell);
                        ctx.stroke();
                    }
                    if (r + 1 < puzzle.height && !reg[idx + puzzle.width]) {
                        ctx.beginPath();
                        ctx.moveTo(x, y + cell);
                        ctx.lineTo(x + cell, y + cell);
                        ctx.stroke();
                    }
                    if (c > 0 && !reg[idx - 1]) {
                        ctx.beginPath();
                        ctx.moveTo(x, y);
                        ctx.lineTo(x, y + cell);
                        ctx.stroke();
                    }
                    if (r > 0 && !reg[idx - puzzle.width]) {
                        ctx.beginPath();
                        ctx.moveTo(x, y);
                        ctx.lineTo(x + cell, y);
                        ctx.stroke();
                    }
                }
            }
            // Subtle color index numbers on first occurrence of each color for accessibility
            ctx.font = `700 ${Math.max(10, Math.round(cell * 0.36))}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            for (let r = 0; r < puzzle.height; r++) {
                for (let c = 0; c < puzzle.width; c++) {
                    const idx = r * puzzle.width + c;
                    if (reg[idx])
                        continue;
                    ctx.fillText(String(grid[idx]), ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1);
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
registerBundle('flood', () => [floodGame()]);
