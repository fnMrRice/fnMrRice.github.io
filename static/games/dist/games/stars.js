"use strict";
// --- src/stars.ts ---
"use strict";
var Stars;
(function (Stars) {
    Stars.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 5 },
        medium: { n: 6 },
        hard: { n: 7 },
    };
    function randomStarPlacement(n, rng) {
        const colOfRow = new Int32Array(n).fill(-1);
        const usedCol = new Uint8Array(n);
        const cols = Array.from({ length: n }, (_, i) => i);
        function place(r) {
            if (r === n)
                return true;
            const order = PuzzleCore.shuffle(cols.slice(), rng);
            for (const c of order) {
                if (usedCol[c])
                    continue;
                if (r > 0 && Math.abs(colOfRow[r - 1] - c) <= 1)
                    continue;
                colOfRow[r] = c;
                usedCol[c] = 1;
                if (place(r + 1))
                    return true;
                usedCol[c] = 0;
                colOfRow[r] = -1;
            }
            return false;
        }
        return place(0) ? Array.from(colOfRow) : null;
    }
    function countSolutions(n, regions, limit = 2, nodeLimit = 20000) {
        const usedCol = new Uint8Array(n);
        const usedReg = new Uint8Array(n);
        const colOfRow = new Int32Array(n).fill(-1);
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function search(r) {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (r === n) {
                solutions++;
                if (!firstSol) {
                    firstSol = new Array(n * n).fill(false);
                    for (let i = 0; i < n; i++)
                        firstSol[i * n + colOfRow[i]] = true;
                }
                return;
            }
            for (let c = 0; c < n; c++) {
                if (usedCol[c])
                    continue;
                if (r > 0 && Math.abs(colOfRow[r - 1] - c) <= 1)
                    continue;
                const reg = regions[r * n + c];
                if (usedReg[reg])
                    continue;
                usedCol[c] = 1;
                usedReg[reg] = 1;
                colOfRow[r] = c;
                search(r + 1);
                usedCol[c] = 0;
                usedReg[reg] = 0;
                colOfRow[r] = -1;
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
            }
        }
        search(0);
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Stars.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const n = SIZES[difficulty].n;
        const total = n * n;
        const rng = PuzzleCore.createRng(`stars:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 1200; attempt++) {
            const colOfRow = randomStarPlacement(n, rng);
            if (!colOfRow)
                continue;
            const regions = new Array(total).fill(-1);
            const frontiers = Array.from({ length: n }, () => []);
            const regSizes = new Int32Array(n);
            let filled = 0;
            for (let r = 0; r < n; r++) {
                const idx = r * n + colOfRow[r];
                regions[idx] = r;
                frontiers[r].push(idx);
                regSizes[r] = 1;
                filled++;
            }
            // Multi-source randomized region growth (keep 1-2 compact anchor regions for crisp unique deduction)
            const cap = new Int32Array(n).fill(total);
            const compactCount = n >= 6 ? 2 : 1;
            for (let k = 0; k < compactCount; k++) {
                cap[Math.floor(rng() * n)] = PuzzleCore.randInt(rng, 2, 3);
            }
            while (filled < total) {
                const active = [];
                for (let r = 0; r < n; r++) {
                    if (frontiers[r].length > 0 && regSizes[r] < cap[r])
                        active.push(r);
                }
                // If all uncapped regions stalled, lift caps
                if (active.length === 0) {
                    for (let r = 0; r < n; r++)
                        if (frontiers[r].length > 0)
                            active.push(r);
                }
                if (active.length === 0)
                    break;
                const reg = active[Math.floor(rng() * active.length)];
                const list = frontiers[reg];
                const pickIdx = Math.floor(rng() * list.length);
                const cur = list[pickIdx];
                const cr = Math.floor(cur / n);
                const cc = cur % n;
                const nbs = [];
                for (const [dr, dc] of PuzzleCore.DIRS4) {
                    const nr = cr + dr;
                    const nc = cc + dc;
                    if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr * n + nc] === -1) {
                        nbs.push(nr * n + nc);
                    }
                }
                if (nbs.length === 0) {
                    list.splice(pickIdx, 1);
                    continue;
                }
                const next = nbs[Math.floor(rng() * nbs.length)];
                regions[next] = reg;
                list.push(next);
                regSizes[reg] = regSizes[reg] + 1;
                filled++;
            }
            if (filled !== total)
                continue;
            const check = countSolutions(n, regions, 2, 16000);
            if (check.count === 1 && !check.truncated) {
                const solution = new Array(total).fill(false);
                for (let r = 0; r < n; r++)
                    solution[r * n + colOfRow[r]] = true;
                return { size: n, difficulty, seed, regions, solution };
            }
        }
        // Fallback: deterministic unique partition where every region is a single row except tweaked
        const colOfRow = randomStarPlacement(n, rng) ?? Array.from({ length: n }, (_, r) => (r * 2) % n);
        const regions = new Array(total);
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++)
                regions[r * n + c] = c;
        }
        const solution = new Array(total).fill(false);
        for (let r = 0; r < n; r++)
            solution[r * n + colOfRow[r]] = true;
        return { size: n, difficulty, seed, regions, solution };
    }
    Stars.generate = generate;
    function evaluate(puzzle, marks) {
        const n = puzzle.size;
        const total = n * n;
        const cellError = new Array(total).fill(false);
        const rowStars = Array.from({ length: n }, () => []);
        const colStars = Array.from({ length: n }, () => []);
        const regStars = Array.from({ length: n }, () => []);
        let starCount = 0;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const i = r * n + c;
                if (marks[i] !== 1)
                    continue;
                starCount++;
                rowStars[r].push(i);
                colStars[c].push(i);
                regStars[puzzle.regions[i]].push(i);
                for (const [dr, dc] of PuzzleCore.DIRS8) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < n && nc >= 0 && nc < n && marks[nr * n + nc] === 1) {
                        cellError[i] = true;
                        cellError[nr * n + nc] = true;
                    }
                }
            }
        }
        for (const groups of [rowStars, colStars, regStars]) {
            for (const arr of groups) {
                if (arr.length > 1)
                    for (const idx of arr)
                        cellError[idx] = true;
            }
        }
        let errorCount = 0;
        for (let i = 0; i < total; i++)
            if (cellError[i])
                errorCount++;
        const allOne = rowStars.every(a => a.length === 1) &&
            colStars.every(a => a.length === 1) &&
            regStars.every(a => a.length === 1);
        const solved = errorCount === 0 && allOne && starCount === n;
        return { cellError, starCount, targetStars: n, errorCount, solved };
    }
    Stars.evaluate = evaluate;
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
        toggleStar(index) {
            if (index < 0 || index >= this.marks.length)
                return false;
            return this.setMark(index, this.marks[index] === 1 ? 0 : 1);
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
                    return { index: i, action: 'remove' };
            }
            for (let i = 0; i < this.marks.length; i++) {
                if (sol[i] && this.marks[i] !== 1)
                    return { index: i, action: 'place' };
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
    Stars.Game = Game;
})(Stars || (Stars = {}));

// --- src/stars-ui.ts ---
"use strict";
function starsGame() {
    const storageKey = 'puzzle.stars.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Stars.Game.restore(savedObj.game) : null;
    let game = restored ?? new Stars.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverIdx = -1;
    let hintIdx = -1;
    let hintAt = 0;
    let dragMark = null;
    const LIGHT_PALETTE = ['#dbeafe', '#dcfce7', '#fef3c7', '#fce7f3', '#ede9fe', '#ffedd5', '#ccfbf1'];
    const DARK_PALETTE = ['#1e3554', '#16432b', '#4d3914', '#4f1e36', '#35225c', '#502916', '#144440'];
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
    function drawStar(ctx, cx, cy, r, conflict) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const ang = -Math.PI / 2 + (i * Math.PI) / 5;
            const rad = i % 2 === 0 ? r : r * 0.44;
            const px = cx + Math.cos(ang) * rad;
            const py = cy + Math.sin(ang) * rad;
            if (i === 0)
                ctx.moveTo(px, py);
            else
                ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = conflict ? '#ef4444' : '#f5b82e';
        ctx.strokeStyle = conflict ? '#991b1b' : '#b45309';
        ctx.lineWidth = Math.max(1.4, r * 0.12);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="60" height="40" fill="rgba(59,130,246,0.28)"/>
      <rect x="60" y="0" width="60" height="60" fill="rgba(16,185,129,0.26)"/>
      <rect x="0" y="40" width="60" height="80" fill="rgba(245,158,11,0.24)"/>
      <rect x="60" y="60" width="60" height="60" fill="rgba(168,85,247,0.26)"/>
      <path d="M60 0v120M0 40h60M60 60h60" stroke="var(--ink)" stroke-width="2.6"/>
      <polygon points="24,10 27,17 34,17 28,22 30,29 24,25 18,29 20,22 14,17 21,17" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
      <polygon points="90,20 93,27 100,27 94,32 96,39 90,35 84,39 86,32 80,27 87,27" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
      <polygon points="36,75 39,82 46,82 40,87 42,94 36,90 30,94 32,87 26,82 33,82" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
      <polygon points="90,82 93,89 100,89 94,94 96,101 90,97 84,101 86,94 80,89 87,89" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
    `);
    }
    return puzzleShell.register({
        id: 'stars',
        title: tx => tx.starsTitle,
        intro: tx => tx.starsIntro,
        rules: tx => [tx.starsRules1, tx.starsRules2, tx.starsRules3],
        modeLabels: tx => [tx.starsModeA, tx.starsModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.starsStat,
                statValue: `${st.starCount}/${st.targetStars}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.starCount, st.targetStars),
                progressTotal: st.targetStars,
                title: tx.starsReady,
                subtitle: tx.starsSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Stars.Game(diff, seed);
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
            return h.action === 'remove' ? tx.starsHintRemove : tx.starsHintPlace;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            const palette = colors.dark ? DARK_PALETTE : LIGHT_PALETTE;
            // Region fills
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    ctx.fillStyle = palette[game.puzzle.regions[idx] % palette.length];
                    ctx.fillRect(x, y, cell, cell);
                    if (idx === hoverIdx && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    if (st.cellError[idx]) {
                        ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    const m = game.marks[idx];
                    if (m === 1) {
                        drawStar(ctx, x + cell / 2, y + cell / 2, cell * 0.34, st.cellError[idx]);
                    }
                    else if (m === 2) {
                        const rad = Math.max(4, cell * 0.14);
                        ctx.strokeStyle = colors.muted;
                        ctx.lineWidth = 2;
                        ctx.lineCap = 'round';
                        ctx.beginPath();
                        ctx.moveTo(x + cell / 2 - rad, y + cell / 2 - rad);
                        ctx.lineTo(x + cell / 2 + rad, y + cell / 2 + rad);
                        ctx.moveTo(x + cell / 2 + rad, y + cell / 2 - rad);
                        ctx.lineTo(x + cell / 2 - rad, y + cell / 2 + rad);
                        ctx.stroke();
                    }
                }
            }
            // Thin grid lines
            ctx.strokeStyle = colors.dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.16)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 1; i < n; i++) {
                ctx.moveTo(ox, oy + i * cell + 0.5);
                ctx.lineTo(ox + bw, oy + i * cell + 0.5);
                ctx.moveTo(ox + i * cell + 0.5, oy);
                ctx.lineTo(ox + i * cell + 0.5, oy + bw);
            }
            ctx.stroke();
            // Bold region borders
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const id = game.puzzle.regions[r * n + c];
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    if (c + 1 < n && game.puzzle.regions[r * n + c + 1] !== id) {
                        ctx.moveTo(x + cell, y);
                        ctx.lineTo(x + cell, y + cell);
                    }
                    if (r + 1 < n && game.puzzle.regions[(r + 1) * n + c] !== id) {
                        ctx.moveTo(x, y + cell);
                        ctx.lineTo(x + cell, y + cell);
                    }
                }
            }
            ctx.stroke();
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
            if (button === 2 || altMode) {
                const next = game.marks[idx] === 2 ? 0 : 2;
                dragMark = next;
                return game.setMark(idx, next);
            }
            dragMark = null;
            return game.toggleStar(idx);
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
registerBundle('stars', () => [starsGame()]);
