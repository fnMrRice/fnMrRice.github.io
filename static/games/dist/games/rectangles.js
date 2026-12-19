"use strict";
// --- src/rectangles.ts ---
"use strict";
var Rectangles;
(function (Rectangles) {
    Rectangles.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 6, h: 6, maxArea: 6 },
        medium: { w: 8, h: 8, maxArea: 8 },
        hard: { w: 10, h: 10, maxArea: 9 },
    };
    function rectArea(r) {
        return (r.r2 - r.r1 + 1) * (r.c2 - r.c1 + 1);
    }
    Rectangles.rectArea = rectArea;
    function rectsOverlap(a, b) {
        return !(a.r2 < b.r1 || b.r2 < a.r1 || a.c2 < b.c1 || b.c2 < a.c1);
    }
    Rectangles.rectsOverlap = rectsOverlap;
    function rectsEqual(a, b) {
        return a.r1 === b.r1 && a.c1 === b.c1 && a.r2 === b.r2 && a.c2 === b.c2;
    }
    Rectangles.rectsEqual = rectsEqual;
    function partitionGrid(w, h, maxArea, rng) {
        const out = [];
        function split(r1, c1, r2, c2) {
            const rw = c2 - c1 + 1;
            const rh = r2 - r1 + 1;
            const area = rw * rh;
            if (area <= maxArea && (area <= 3 || rng() < 0.42)) {
                out.push({ r1, c1, r2, c2 });
                return;
            }
            const canH = rh >= 2;
            const canV = rw >= 2;
            if (!canH && !canV) {
                out.push({ r1, c1, r2, c2 });
                return;
            }
            let horiz = canH && (!canV || (rh > rw ? rng() < 0.72 : rw > rh ? rng() < 0.28 : rng() < 0.5));
            if (horiz) {
                const cut = PuzzleCore.randInt(rng, r1, r2 - 1);
                split(r1, c1, cut, c2);
                split(cut + 1, c1, r2, c2);
            }
            else {
                const cut = PuzzleCore.randInt(rng, c1, c2 - 1);
                split(r1, c1, r2, cut);
                split(r1, cut + 1, r2, c2);
            }
        }
        split(0, 0, h - 1, w - 1);
        return out;
    }
    function candidates(w, h, clues) {
        const clueList = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const a = clues[r * w + c];
                if (a > 0)
                    clueList.push({ r, c, area: a });
            }
        }
        // Precompute candidate rectangles for each clue (containing no other clue)
        const cands = clueList.map((cl, idx) => {
            const list = [];
            for (let rh = 1; rh <= cl.area; rh++) {
                if (cl.area % rh !== 0)
                    continue;
                const rw = cl.area / rh;
                if (rh > h || rw > w)
                    continue;
                for (let r1 = Math.max(0, cl.r - rh + 1); r1 <= Math.min(cl.r, h - rh); r1++) {
                    const r2 = r1 + rh - 1;
                    for (let c1 = Math.max(0, cl.c - rw + 1); c1 <= Math.min(cl.c, w - rw); c1++) {
                        const c2 = c1 + rw - 1;
                        let other = false;
                        for (let oi = 0; oi < clueList.length; oi++) {
                            if (oi === idx)
                                continue;
                            const o = clueList[oi];
                            if (o.r >= r1 && o.r <= r2 && o.c >= c1 && o.c <= c2) {
                                other = true;
                                break;
                            }
                        }
                        if (!other)
                            list.push({ r1, c1, r2, c2 });
                    }
                }
            }
            return list;
        });
        return { clueList, cands };
    }
    Rectangles.candidates = candidates;
    function countSolutions(w, h, clues, limit = 2, nodeLimit = 25000, assumption) {
        const { clueList, cands } = candidates(w, h, clues);
        const used = new Uint8Array(w * h);
        const placed = new Uint8Array(clueList.length);
        const chosen = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function fits(rect) {
            for (let r = rect.r1; r <= rect.r2; r++) {
                for (let c = rect.c1; c <= rect.c2; c++) {
                    if (used[r * w + c])
                        return false;
                }
            }
            return true;
        }
        function markRect(rect, v) {
            for (let r = rect.r1; r <= rect.r2; r++) {
                for (let c = rect.c1; c <= rect.c2; c++)
                    used[r * w + c] = v;
            }
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            // Pick unplaced clue with fewest valid candidates (MRV)
            let bestClue = -1;
            let bestOpts = null;
            let bestCount = 1e9;
            for (let i = 0; i < clueList.length; i++) {
                if (placed[i])
                    continue;
                const opts = [];
                for (const rect of cands[i]) {
                    if (assumption) {
                        const same = rectsEqual(rect, assumption.rect);
                        if (assumption.on ? !same && rectsOverlap(rect, assumption.rect) : same)
                            continue;
                    }
                    if (fits(rect))
                        opts.push(rect);
                }
                if (opts.length === 0)
                    return;
                if (opts.length < bestCount) {
                    bestCount = opts.length;
                    bestClue = i;
                    bestOpts = opts;
                    if (bestCount === 1)
                        break;
                }
            }
            if (bestClue < 0) {
                // Confirm full board coverage
                for (let i = 0; i < w * h; i++)
                    if (!used[i])
                        return;
                solutions++;
                if (!firstSol)
                    firstSol = chosen.slice();
                return;
            }
            placed[bestClue] = 1;
            for (const rect of bestOpts) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                markRect(rect, 1);
                chosen.push(rect);
                search();
                chosen.pop();
                markRect(rect, 0);
            }
            placed[bestClue] = 0;
        }
        search();
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Rectangles.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const rng = PuzzleCore.createRng(`rectangles:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 90; attempt++) {
            const rects = partitionGrid(cfg.w, cfg.h, cfg.maxArea, rng);
            // Avoid too many 1x1 rectangles
            const ones = rects.filter(r => rectArea(r) === 1).length;
            if (ones > Math.floor(rects.length * 0.25))
                continue;
            const clues = new Array(cfg.w * cfg.h).fill(0);
            for (const rect of rects) {
                const rr = PuzzleCore.randInt(rng, rect.r1, rect.r2);
                const cc = PuzzleCore.randInt(rng, rect.c1, rect.c2);
                clues[rr * cfg.w + cc] = rectArea(rect);
            }
            const check = countSolutions(cfg.w, cfg.h, clues, 2, 16000);
            if (check.count === 1 && !check.truncated) {
                return { width: cfg.w, height: cfg.h, difficulty, seed, clues, solution: rects };
            }
        }
        // Fallback: deterministic unique rows of 2-cell rectangles
        const rects = [];
        const clues = new Array(cfg.w * cfg.h).fill(0);
        for (let r = 0; r < cfg.h; r++) {
            for (let c = 0; c < cfg.w; c += 2) {
                const rect = { r1: r, c1: c, r2: r, c2: Math.min(cfg.w - 1, c + 1) };
                rects.push(rect);
                clues[r * cfg.w + c] = rectArea(rect);
            }
        }
        return { width: cfg.w, height: cfg.h, difficulty, seed, clues, solution: rects };
    }
    Rectangles.generate = generate;
    function evaluate(puzzle, rects) {
        const { width: w, height: h, clues } = puzzle;
        const totalCells = w * h;
        const covered = new Uint8Array(totalCells);
        const rectValid = new Array(rects.length).fill(false);
        let errorCount = 0;
        for (let i = 0; i < rects.length; i++) {
            const rect = rects[i];
            let clueCount = 0;
            let clueVal = 0;
            let overlap = false;
            for (let r = rect.r1; r <= rect.r2; r++) {
                for (let c = rect.c1; c <= rect.c2; c++) {
                    const idx = r * w + c;
                    if (covered[idx])
                        overlap = true;
                    covered[idx] = 1;
                    if (clues[idx] > 0) {
                        clueCount++;
                        clueVal = clues[idx];
                    }
                }
            }
            const ok = !overlap && clueCount === 1 && clueVal === rectArea(rect);
            rectValid[i] = ok;
            if (!ok)
                errorCount++;
        }
        let coveredCells = 0;
        for (let i = 0; i < totalCells; i++)
            if (covered[i])
                coveredCells++;
        const solved = coveredCells === totalCells && errorCount === 0;
        return { rectValid, coveredCells, totalCells, errorCount, solved };
    }
    Rectangles.evaluate = evaluate;
    class Game {
        puzzle;
        rects = [];
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
        }
        get status() {
            return evaluate(this.puzzle, this.rects);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        addRect(raw) {
            const rect = {
                r1: Math.max(0, Math.min(raw.r1, raw.r2)),
                c1: Math.max(0, Math.min(raw.c1, raw.c2)),
                r2: Math.min(this.puzzle.height - 1, Math.max(raw.r1, raw.r2)),
                c2: Math.min(this.puzzle.width - 1, Math.max(raw.c1, raw.c2)),
            };
            // If identical rect already exists, no-op
            if (this.rects.some(r => rectsEqual(r, rect)))
                return false;
            this.history.push(this.rects.slice());
            this.rects = this.rects.filter(r => !rectsOverlap(r, rect));
            this.rects.push(rect);
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        removeAt(r, c) {
            const idx = this.rects.findIndex(rect => r >= rect.r1 && r <= rect.r2 && c >= rect.c1 && c <= rect.c2);
            if (idx < 0)
                return false;
            this.history.push(this.rects.slice());
            this.rects.splice(idx, 1);
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        undo() {
            const prev = this.history.pop();
            if (!prev)
                return false;
            this.rects = prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.rects = [];
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            return GridHints.rectangles(this);
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                rects: this.rects.slice(),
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
            if (!Array.isArray(obj.rects))
                return null;
            const game = new Game(diff, obj.seed);
            const validRect = (r) => {
                if (!r || typeof r !== 'object')
                    return false;
                const o = r;
                return typeof o.r1 === 'number' && typeof o.c1 === 'number' &&
                    typeof o.r2 === 'number' && typeof o.c2 === 'number' &&
                    o.r1 >= 0 && o.c1 >= 0 && o.r2 < game.puzzle.height && o.c2 < game.puzzle.width &&
                    o.r1 <= o.r2 && o.c1 <= o.c2;
            };
            for (const item of obj.rects) {
                if (!validRect(item))
                    return null;
                game.rects.push({ r1: item.r1, c1: item.c1, r2: item.r2, c2: item.c2 });
            }
            if (Array.isArray(obj.history)) {
                for (const snap of obj.history) {
                    if (Array.isArray(snap) && snap.every(validRect)) {
                        game.history.push(snap.map(r => ({ r1: r.r1, c1: r.c1, r2: r.r2, c2: r.c2 })));
                    }
                }
            }
            game.started = game.rects.length > 0 || game.history.length > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    Rectangles.Game = Game;
})(Rectangles || (Rectangles = {}));

// --- src/rectangles-ui.ts ---
"use strict";
function rectanglesGame() {
    const storageKey = 'puzzle.rectangles.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Rectangles.Game.restore(savedObj.game) : null;
    let game = restored ?? new Rectangles.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let dragStart = null;
    let dragCur = null;
    let hintRect = null;
    let hintAt = 0;
    const LIGHT_FILLS = ['#dbeafe', '#dcfce7', '#fef3c7', '#fce7f3', '#ede9fe', '#ffedd5', '#ccfbf1'];
    const DARK_FILLS = ['#1e3a5f', '#14532d', '#5c4314', '#5b1f3b', '#3b2467', '#5c2d16', '#134e4a'];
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
    function hitRC(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return null;
        return { r, c };
    }
    function preview() {
        return svgPreviewById('rectangles');
    }
    return puzzleShell.register({
        id: 'rectangles',
        title: tx => tx.rectanglesTitle,
        intro: tx => tx.rectanglesIntro,
        rules: tx => [tx.rectanglesRules1, tx.rectanglesRules2, tx.rectanglesRules3],
        modeLabels: tx => [tx.rectanglesModeA, tx.rectanglesModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.rectanglesStat,
                statValue: `${st.coveredCells}/${st.totalCells}`,
                errorCount: st.errorCount,
                progressDone: st.coveredCells,
                progressTotal: st.totalCells,
                title: tx.rectanglesReady,
                subtitle: tx.rectanglesSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Rectangles.Game(diff, seed);
            dragStart = dragCur = null;
            hintRect = null;
        },
        reset: () => {
            game.reset();
            dragStart = dragCur = null;
            hintRect = null;
        },
        undo: () => {
            hintRect = null;
            return game.undo();
        },
        hint: tx => {
            const h = GridHints.rectangles(game);
            if (!h)
                return null;
            const intro = hintText('先把数字拆成几组长和宽。每个矩形只能含一个数字，再看哪些画法能让每格恰好被覆盖一次。', '先把數字拆成幾組長和寬。每個矩形只能含一個數字，再看哪些畫法能讓每格恰好被覆蓋一次。', 'Try each pair of side lengths whose product is the clue. Keep rectangles with just one clue and check how each cell can be covered exactly once.', '数字を縦と横の長さの積に分けます。数字を一つだけ含む長方形のうち、各マスを重ならずに覆える組み合わせを考えましょう。');
            const action = tx.rectanglesHint.replace('{n}', String(h.area));
            return puzzleShell.countHint(h, intro, action, visible => {
                hintRect = visible ? h.rect : null;
                if (visible)
                    hintAt = performance.now();
            }, () => game.addRect(h.rect));
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(width, height);
            const { width: w, height: h, clues } = game.puzzle;
            const st = game.status;
            ctx.fillStyle = colors.surface;
            ctx.fillRect(ox, oy, bw, bh);
            // Draw placed rectangles
            const palette = colors.dark ? DARK_FILLS : LIGHT_FILLS;
            for (let i = 0; i < game.rects.length; i++) {
                const rect = game.rects[i];
                const ok = st.rectValid[i];
                const x = ox + rect.c1 * cell;
                const y = oy + rect.r1 * cell;
                const rw = (rect.c2 - rect.c1 + 1) * cell;
                const rh = (rect.r2 - rect.r1 + 1) * cell;
                ctx.fillStyle = ok ? palette[(rect.r1 * 5 + rect.c1 * 3 + i) % palette.length] : 'rgba(239, 68, 68, 0.24)';
                ctx.fillRect(x, y, rw, rh);
            }
            // Base thin grid lines
            ctx.strokeStyle = colors.line;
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
            // Placed rectangle bold borders
            for (let i = 0; i < game.rects.length; i++) {
                const rect = game.rects[i];
                const ok = st.rectValid[i];
                const x = ox + rect.c1 * cell;
                const y = oy + rect.r1 * cell;
                const rw = (rect.c2 - rect.c1 + 1) * cell;
                const rh = (rect.r2 - rect.r1 + 1) * cell;
                ctx.strokeStyle = ok ? colors.ink : '#ef4444';
                ctx.lineWidth = 2.6;
                ctx.strokeRect(x + 1, y + 1, rw - 2, rh - 2);
            }
            // Active drag rubber-band
            if (dragStart && dragCur && !game.won) {
                const r1 = Math.min(dragStart.r, dragCur.r);
                const c1 = Math.min(dragStart.c, dragCur.c);
                const r2 = Math.max(dragStart.r, dragCur.r);
                const c2 = Math.max(dragStart.c, dragCur.c);
                const x = ox + c1 * cell;
                const y = oy + r1 * cell;
                const rw = (c2 - c1 + 1) * cell;
                const rh = (r2 - r1 + 1) * cell;
                ctx.save();
                ctx.fillStyle = colors.wash;
                ctx.globalAlpha = 0.45;
                ctx.fillRect(x, y, rw, rh);
                ctx.globalAlpha = 1;
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 2.8;
                ctx.setLineDash([6, 4]);
                ctx.strokeRect(x + 1.5, y + 1.5, rw - 3, rh - 3);
                ctx.restore();
            }
            // Hint pulse rect
            if (hintRect && now - hintAt < 6000) {
                const x = ox + hintRect.c1 * cell;
                const y = oy + hintRect.r1 * cell;
                const rw = (hintRect.c2 - hintRect.c1 + 1) * cell;
                const rh = (hintRect.r2 - hintRect.r1 + 1) * cell;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3 + pulse * 2;
                ctx.strokeRect(x + 2, y + 2, rw - 4, rh - 4);
                ctx.restore();
            }
            // Clues
            ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = colors.ink;
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const v = clues[r * w + c];
                    if (v > 0)
                        ctx.fillText(String(v), ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1);
                }
            }
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.2;
            ctx.strokeRect(ox, oy, bw, bh);
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const rc = hitRC(x, y, width, height);
            if (!rc)
                return false;
            hintRect = null;
            if (button === 2 || altMode) {
                dragStart = dragCur = null;
                return game.removeAt(rc.r, rc.c);
            }
            dragStart = rc;
            dragCur = rc;
            return false;
        },
        onPointerMove: (x, y, buttons, _altMode, width, height) => {
            if (!dragStart || buttons === 0)
                return false;
            const rc = hitRC(x, y, width, height);
            if (rc)
                dragCur = rc;
            return false;
        },
        onPointerUp: () => {
            if (!dragStart || !dragCur) {
                dragStart = dragCur = null;
                return false;
            }
            const rect = {
                r1: Math.min(dragStart.r, dragCur.r),
                c1: Math.min(dragStart.c, dragCur.c),
                r2: Math.max(dragStart.r, dragCur.r),
                c2: Math.max(dragStart.c, dragCur.c),
            };
            dragStart = dragCur = null;
            return game.addRect(rect);
        },
        onPointerLeave: () => { dragStart = dragCur = null; },
        clearTransient: () => { dragStart = dragCur = null; hintRect = null; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('rectangles', () => [rectanglesGame()]);
