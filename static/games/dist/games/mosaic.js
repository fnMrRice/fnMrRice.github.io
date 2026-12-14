"use strict";
// --- src/mosaic.ts ---
"use strict";
var Mosaic;
(function (Mosaic) {
    Mosaic.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 6, h: 6, keepRatio: 0.62 },
        medium: { w: 8, h: 8, keepRatio: 0.56 },
        hard: { w: 10, h: 10, keepRatio: 0.54 },
    };
    function buildNeighborhoods(w, h) {
        const nbs = Array.from({ length: w * h }, () => []);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const list = nbs[r * w + c];
                for (let dr = -1; dr <= 1; dr++) {
                    for (let dc = -1; dc <= 1; dc++) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < h && nc >= 0 && nc < w)
                            list.push(nr * w + nc);
                    }
                }
            }
        }
        return nbs;
    }
    function countSolutions(w, h, clues, limit = 2, nodeLimit = 22000) {
        const n = w * h;
        const nbs = buildNeighborhoods(w, h);
        const clueIds = [];
        for (let i = 0; i < n; i++)
            if (clues[i] >= 0)
                clueIds.push(i);
        const state = new Int8Array(n); // 0 unk, 1 dark, -1 light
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
            return true;
        }
        function undo(mark) {
            while (trail.length > mark)
                state[trail.pop()] = 0;
        }
        function propagate() {
            let changed = true;
            while (changed) {
                changed = false;
                for (let i = 0; i < clueIds.length; i++) {
                    const ci = clueIds[i];
                    const req = clues[ci];
                    const cells = nbs[ci];
                    let dark = 0;
                    let unk = 0;
                    for (let j = 0; j < cells.length; j++) {
                        const st = state[cells[j]];
                        if (st === 1)
                            dark++;
                        else if (st === 0)
                            unk++;
                    }
                    if (dark > req || dark + unk < req)
                        return false;
                    if (unk > 0 && dark === req) {
                        for (let j = 0; j < cells.length; j++) {
                            if (state[cells[j]] === 0) {
                                if (!assign(cells[j], -1))
                                    return false;
                                changed = true;
                            }
                        }
                    }
                    else if (unk > 0 && dark + unk === req) {
                        for (let j = 0; j < cells.length; j++) {
                            if (state[cells[j]] === 0) {
                                if (!assign(cells[j], 1))
                                    return false;
                                changed = true;
                            }
                        }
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
            // Pick unknown cell in tightest clue
            let pick = -1;
            let bestUnk = 10;
            for (let i = 0; i < clueIds.length; i++) {
                const ci = clueIds[i];
                const cells = nbs[ci];
                let unk = 0;
                let firstUnk = -1;
                for (let j = 0; j < cells.length; j++) {
                    if (state[cells[j]] === 0) {
                        if (firstUnk < 0)
                            firstUnk = cells[j];
                        unk++;
                    }
                }
                if (unk > 0 && unk < bestUnk) {
                    bestUnk = unk;
                    pick = firstUnk;
                    if (unk === 2)
                        break;
                }
            }
            if (pick < 0) {
                for (let i = 0; i < n; i++)
                    if (state[i] === 0) {
                        pick = i;
                        break;
                    }
            }
            if (pick < 0) {
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(state, v => v === 1);
                undo(mark);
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
            undo(mark);
        }
        search();
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Mosaic.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const w = cfg.w;
        const h = cfg.h;
        const n = w * h;
        const rng = PuzzleCore.createRng(`mosaic:${difficulty}:${seed}`);
        const nbs = buildNeighborhoods(w, h);
        for (let attempt = 0; attempt < 40; attempt++) {
            // Build random dark/light image (roughly 50% density)
            const solution = new Array(n);
            for (let i = 0; i < n; i++)
                solution[i] = rng() < 0.5;
            const clues = new Array(n);
            for (let i = 0; i < n; i++) {
                let cnt = 0;
                for (const nb of nbs[i])
                    if (solution[nb])
                        cnt++;
                clues[i] = cnt;
            }
            const init = countSolutions(w, h, clues, 2, 10000);
            if (init.count !== 1 || init.truncated)
                continue;
            // Prune clues while preserving strict unique solution
            const order = Array.from({ length: n }, (_, i) => i);
            PuzzleCore.shuffle(order, rng);
            const minKeep = Math.max(6, Math.floor(n * cfg.keepRatio));
            let kept = n;
            for (const idx of order) {
                if (kept <= minKeep)
                    break;
                const saved = clues[idx];
                clues[idx] = -1;
                const res = countSolutions(w, h, clues, 2, 8000);
                if (res.count === 1 && !res.truncated) {
                    kept--;
                }
                else {
                    clues[idx] = saved;
                }
            }
            return { width: w, height: h, difficulty, seed, clues, solution };
        }
        // Guaranteed unique fallback: all dark
        const solution = new Array(n).fill(true);
        const clues = nbs.map(list => list.length);
        return { width: w, height: h, difficulty, seed, clues, solution };
    }
    Mosaic.generate = generate;
    function evaluate(puzzle, marks) {
        const { width: w, height: h, clues } = puzzle;
        const n = w * h;
        const nbs = buildNeighborhoods(w, h);
        const clueState = new Array(n).fill(-1);
        let totalClues = 0;
        let satisfiedClues = 0;
        let errorCount = 0;
        let allFilled = true;
        for (let i = 0; i < n; i++) {
            if (marks[i] === 0)
                allFilled = false;
            const req = clues[i];
            if (req < 0)
                continue;
            totalClues++;
            let dark = 0;
            let unk = 0;
            for (const nb of nbs[i]) {
                if (marks[nb] === 1)
                    dark++;
                else if (marks[nb] === 0)
                    unk++;
            }
            if (dark > req || dark + unk < req) {
                clueState[i] = 2;
                errorCount++;
            }
            else if (dark === req && unk === 0) {
                clueState[i] = 1;
                satisfiedClues++;
            }
            else {
                clueState[i] = 0;
            }
        }
        const solved = allFilled && errorCount === 0 && satisfiedClues === totalClues;
        return { clueState, satisfiedClues, totalClues, errorCount, solved };
    }
    Mosaic.evaluate = evaluate;
    class Game {
        puzzle;
        marks;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.marks = new Array(this.puzzle.width * this.puzzle.height).fill(0);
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
                const want = sol[i] ? 1 : 2;
                if (this.marks[i] > 0 && this.marks[i] !== want)
                    return { index: i, mark: want };
            }
            for (let i = 0; i < this.marks.length; i++) {
                if (this.marks[i] === 0)
                    return { index: i, mark: sol[i] ? 1 : 2 };
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                marks: this.marks.slice(),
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
    Mosaic.Game = Game;
})(Mosaic || (Mosaic = {}));

// --- src/mosaic-ui.ts ---
"use strict";
function mosaicGame() {
    const storageKey = 'puzzle.mosaic.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Mosaic.Game.restore(savedObj.game) : null;
    let game = restored ?? new Mosaic.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverIdx = -1;
    let hintIdx = -1;
    let hintAt = 0;
    let dragMark = null;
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
    function hitCell(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return -1;
        return r * game.puzzle.width + c;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="30" height="30" fill="#25323d"/><rect x="30" y="0" width="30" height="30" fill="#25323d"/>
      <rect x="0" y="30" width="30" height="30" fill="#25323d"/><rect x="60" y="30" width="30" height="30" fill="#25323d"/>
      <rect x="30" y="60" width="30" height="30" fill="#25323d"/><rect x="60" y="60" width="30" height="30" fill="#25323d"/>
      <rect x="90" y="60" width="30" height="30" fill="#25323d"/><rect x="60" y="90" width="30" height="30" fill="#25323d"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.2"/>
      <g font-size="16" font-weight="700" text-anchor="middle" font-family="system-ui,sans-serif">
        <text x="15" y="21" fill="#f8fafc">3</text><text x="45" y="51" fill="var(--ink)">5</text>
        <text x="75" y="81" fill="#f8fafc">5</text><text x="105" y="21" fill="var(--ink)">1</text>
        <text x="15" y="111" fill="var(--ink)">1</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'mosaic',
        title: tx => tx.mosaicTitle,
        intro: tx => tx.mosaicIntro,
        rules: tx => [tx.mosaicRules1, tx.mosaicRules2, tx.mosaicRules3],
        modeLabels: tx => [tx.mosaicModeA, tx.mosaicModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.mosaicStat,
                statValue: `${st.satisfiedClues}/${st.totalClues}`,
                errorCount: st.errorCount,
                progressDone: st.satisfiedClues,
                progressTotal: st.totalClues,
                title: tx.mosaicReady,
                subtitle: tx.mosaicSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Mosaic.Game(diff, seed);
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
            return h.mark === 1 ? tx.mosaicHintDark : tx.mosaicHintLight;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(width, height);
            const { width: w, height: h, clues } = game.puzzle;
            const st = game.status;
            const unkFill = colors.dark ? '#334155' : '#cfd8e3';
            const darkFill = colors.dark ? '#0f172a' : '#25323d';
            const lightFill = colors.dark ? '#e2e8f0' : '#ffffff';
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const idx = r * w + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const m = game.marks[idx];
                    ctx.fillStyle = m === 1 ? darkFill : m === 2 ? lightFill : unkFill;
                    ctx.fillRect(x, y, cell, cell);
                    if (idx === hoverIdx && !game.won) {
                        ctx.fillStyle = 'rgba(255,255,255,0.14)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    const clue = clues[idx];
                    if (clue >= 0) {
                        const cs = st.clueState[idx];
                        ctx.fillStyle = cs === 2
                            ? '#ef4444'
                            : m === 1
                                ? (cs === 1 ? 'rgba(248,250,252,0.42)' : '#f8fafc')
                                : (cs === 1 ? 'rgba(30,41,59,0.4)' : '#1e293b');
                        ctx.font = `700 ${Math.round(cell * 0.5)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(String(clue), x + cell / 2, y + cell / 2 + 1);
                    }
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.22)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let r = 0; r <= h; r++) {
                ctx.moveTo(ox, oy + r * cell + 0.5);
                ctx.lineTo(ox + bw, oy + r * cell + 0.5);
            }
            for (let c = 0; c <= w; c++) {
                ctx.moveTo(ox + c * cell + 0.5, oy);
                ctx.lineTo(ox + c * cell + 0.5, oy + bh);
            }
            ctx.stroke();
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2;
            ctx.strokeRect(ox, oy, bw, bh);
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const hr = Math.floor(hintIdx / w);
                const hc = hintIdx % w;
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
            const target = button === 2 || altMode ? 2 : 1;
            const next = game.marks[idx] === target ? 0 : target;
            dragMark = next;
            return game.setMark(idx, next);
        },
        onPointerMove: (x, y, buttons, _altMode, width, height) => {
            const idx = hitCell(x, y, width, height);
            hoverIdx = idx;
            if (dragMark !== null && buttons !== 0 && !game.won && idx >= 0) {
                return game.setMark(idx, dragMark);
            }
            return false;
        },
        onPointerUp: () => { dragMark = null; return false; },
        onPointerLeave: () => { hoverIdx = -1; dragMark = null; },
        clearTransient: () => { hoverIdx = -1; hintIdx = -1; dragMark = null; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('mosaic', () => [mosaicGame()]);
