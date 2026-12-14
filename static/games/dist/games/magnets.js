"use strict";
// --- src/magnets.ts ---
"use strict";
var Magnets;
(function (Magnets) {
    Magnets.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 4, h: 4 },
        medium: { w: 6, h: 5 },
        hard: { w: 6, h: 6 },
    };
    function randomSlots(w, h, rng) {
        const n = w * h;
        const partner = new Int32Array(n).fill(-1);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c += 2) {
                const a = r * w + c;
                partner[a] = a + 1;
                partner[a + 1] = a;
            }
        }
        for (let step = 0; step < n * 25; step++) {
            const r = Math.floor(rng() * (h - 1));
            const c = Math.floor(rng() * (w - 1));
            const tl = r * w + c, tr = tl + 1, bl = tl + w, br = bl + 1;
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
        const slots = [];
        for (let i = 0; i < n; i++) {
            if (partner[i] > i)
                slots.push({ id: slots.length, a: i, b: partner[i] });
        }
        return slots;
    }
    function poleAt(slot, mark, cell) {
        if (mark === 0 || mark === 3)
            return 0;
        if (cell === slot.a)
            return mark === 1 ? 1 : -1;
        return mark === 1 ? -1 : 1;
    }
    Magnets.poleAt = poleAt;
    function countSolutions(w, h, slots, rowPos, rowNeg, colPos, colNeg, limit = 2, nodeLimit = 22000) {
        const n = w * h;
        const cellVal = new Int8Array(n); // 0 neutral/unk, 1 = +, -1 = -
        const slotMark = new Int8Array(slots.length);
        const rP = new Int8Array(h), rN = new Int8Array(h);
        const cP = new Int8Array(w), cN = new Int8Array(w);
        const rRem = new Int8Array(h).fill(w);
        const cRem = new Int8Array(w).fill(h);
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function poleConflict(idx, val) {
            const r = Math.floor(idx / w);
            const c = idx % w;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < h && nc >= 0 && nc < w && cellVal[nr * w + nc] === val)
                    return true;
            }
            return false;
        }
        function search(si) {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (si === slots.length) {
                for (let r = 0; r < h; r++)
                    if (rP[r] !== rowPos[r] || rN[r] !== rowNeg[r])
                        return;
                for (let c = 0; c < w; c++)
                    if (cP[c] !== colPos[c] || cN[c] !== colNeg[c])
                        return;
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(slotMark);
                return;
            }
            const sl = slots[si];
            const ra = Math.floor(sl.a / w), ca = sl.a % w;
            const rb = Math.floor(sl.b / w), cb = sl.b % w;
            rRem[ra] = rRem[ra] - 1;
            rRem[rb] = rRem[rb] - 1;
            cRem[ca] = cRem[ca] - 1;
            cRem[cb] = cRem[cb] - 1;
            const tryState = (mark, va, vb) => {
                if (solutions >= limit || nodes >= nodeLimit)
                    return;
                if (va !== 0 && poleConflict(sl.a, va))
                    return;
                if (vb !== 0 && poleConflict(sl.b, vb))
                    return;
                if (va === 1) {
                    rP[ra] = rP[ra] + 1;
                    cP[ca] = cP[ca] + 1;
                }
                else if (va === -1) {
                    rN[ra] = rN[ra] + 1;
                    cN[ca] = cN[ca] + 1;
                }
                if (vb === 1) {
                    rP[rb] = rP[rb] + 1;
                    cP[cb] = cP[cb] + 1;
                }
                else if (vb === -1) {
                    rN[rb] = rN[rb] + 1;
                    cN[cb] = cN[cb] + 1;
                }
                const feasible = rP[ra] <= rowPos[ra] && rN[ra] <= rowNeg[ra] &&
                    rP[rb] <= rowPos[rb] && rN[rb] <= rowNeg[rb] &&
                    cP[ca] <= colPos[ca] && cN[ca] <= colNeg[ca] &&
                    cP[cb] <= colPos[cb] && cN[cb] <= colNeg[cb] &&
                    rP[ra] + rRem[ra] >= rowPos[ra] && rN[ra] + rRem[ra] >= rowNeg[ra] &&
                    rP[rb] + rRem[rb] >= rowPos[rb] && rN[rb] + rRem[rb] >= rowNeg[rb] &&
                    cP[ca] + cRem[ca] >= colPos[ca] && cN[ca] + cRem[ca] >= colNeg[ca] &&
                    cP[cb] + cRem[cb] >= colPos[cb] && cN[cb] + cRem[cb] >= colNeg[cb];
                if (feasible) {
                    cellVal[sl.a] = va;
                    cellVal[sl.b] = vb;
                    slotMark[si] = mark;
                    search(si + 1);
                    cellVal[sl.a] = 0;
                    cellVal[sl.b] = 0;
                    slotMark[si] = 0;
                }
                if (va === 1) {
                    rP[ra] = rP[ra] - 1;
                    cP[ca] = cP[ca] - 1;
                }
                else if (va === -1) {
                    rN[ra] = rN[ra] - 1;
                    cN[ca] = cN[ca] - 1;
                }
                if (vb === 1) {
                    rP[rb] = rP[rb] - 1;
                    cP[cb] = cP[cb] - 1;
                }
                else if (vb === -1) {
                    rN[rb] = rN[rb] - 1;
                    cN[cb] = cN[cb] - 1;
                }
            };
            tryState(1, 1, -1);
            tryState(2, -1, 1);
            tryState(3, 0, 0);
            rRem[ra] = rRem[ra] + 1;
            rRem[rb] = rRem[rb] + 1;
            cRem[ca] = cRem[ca] + 1;
            cRem[cb] = cRem[cb] + 1;
        }
        search(0);
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Magnets.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const { w, h } = SIZES[difficulty];
        const n = w * h;
        const rng = PuzzleCore.createRng(`magnets:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 200; attempt++) {
            const slots = randomSlots(w, h, rng);
            const cellVal = new Int8Array(n);
            const sol = new Array(slots.length).fill(3);
            const order = slots.map(s => s.id);
            PuzzleCore.shuffle(order, rng);
            let magnets = 0;
            for (const sid of order) {
                const sl = slots[sid];
                if (rng() < 0.25)
                    continue; // leave neutral
                const opts = rng() < 0.5 ? [1, 2] : [2, 1];
                for (const m of opts) {
                    const va = m === 1 ? 1 : -1;
                    const vb = m === 1 ? -1 : 1;
                    let clash = false;
                    for (const [cell, v] of [[sl.a, va], [sl.b, vb]]) {
                        const r = Math.floor(cell / w), c = cell % w;
                        for (const [dr, dc] of PuzzleCore.DIRS4) {
                            const nr = r + dr, nc = c + dc;
                            if (nr >= 0 && nr < h && nc >= 0 && nc < w && cellVal[nr * w + nc] === v) {
                                clash = true;
                                break;
                            }
                        }
                        if (clash)
                            break;
                    }
                    if (!clash) {
                        cellVal[sl.a] = va;
                        cellVal[sl.b] = vb;
                        sol[sid] = m;
                        magnets++;
                        break;
                    }
                }
            }
            if (magnets < Math.floor(slots.length * 0.45))
                continue;
            const rowPos = new Array(h).fill(0);
            const rowNeg = new Array(h).fill(0);
            const colPos = new Array(w).fill(0);
            const colNeg = new Array(w).fill(0);
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const v = cellVal[r * w + c];
                    if (v === 1) {
                        rowPos[r] = rowPos[r] + 1;
                        colPos[c] = colPos[c] + 1;
                    }
                    else if (v === -1) {
                        rowNeg[r] = rowNeg[r] + 1;
                        colNeg[c] = colNeg[c] + 1;
                    }
                }
            }
            const check = countSolutions(w, h, slots, rowPos, rowNeg, colPos, colNeg, 2, 16000);
            if (check.count === 1 && !check.truncated) {
                const cellSlot = new Array(n).fill(0);
                for (const sl of slots) {
                    cellSlot[sl.a] = sl.id;
                    cellSlot[sl.b] = sl.id;
                }
                return { width: w, height: h, difficulty, seed, slots, cellSlot, rowPos, rowNeg, colPos, colNeg, solution: sol };
            }
        }
        // Fallback: alternating guaranteed unique horizontal magnets
        const slots = [];
        const cellSlot = new Array(n).fill(0);
        const sol = [];
        const rowPos = new Array(h).fill(w / 2);
        const rowNeg = new Array(h).fill(w / 2);
        const colPos = new Array(w).fill(0);
        const colNeg = new Array(w).fill(0);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c += 2) {
                const id = slots.length;
                slots.push({ id, a: r * w + c, b: r * w + c + 1 });
                cellSlot[r * w + c] = id;
                cellSlot[r * w + c + 1] = id;
                const m = (r % 2 === 0) ? 1 : 2;
                sol.push(m);
                if (m === 1) {
                    colPos[c] = colPos[c] + 1;
                    colNeg[c + 1] = colNeg[c + 1] + 1;
                }
                else {
                    colNeg[c] = colNeg[c] + 1;
                    colPos[c + 1] = colPos[c + 1] + 1;
                }
            }
        }
        return { width: w, height: h, difficulty, seed, slots, cellSlot, rowPos, rowNeg, colPos, colNeg, solution: sol };
    }
    Magnets.generate = generate;
    function evaluate(puzzle, marks) {
        const { width: w, height: h, slots, rowPos, rowNeg, colPos, colNeg, solution } = puzzle;
        const n = w * h;
        const poles = new Int8Array(n);
        const cellError = new Array(n).fill(false);
        let magnetCount = 0;
        let targetMagnets = 0;
        for (let i = 0; i < slots.length; i++) {
            if (solution[i] !== 3)
                targetMagnets++;
            const m = marks[i];
            if (m === 1 || m === 2) {
                magnetCount++;
                const sl = slots[i];
                poles[sl.a] = m === 1 ? 1 : -1;
                poles[sl.b] = m === 1 ? -1 : 1;
            }
        }
        let errorCount = 0;
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const i = r * w + c;
                const v = poles[i];
                if (v === 0)
                    continue;
                if (c + 1 < w && poles[i + 1] === v) {
                    cellError[i] = true;
                    cellError[i + 1] = true;
                }
                if (r + 1 < h && poles[i + w] === v) {
                    cellError[i] = true;
                    cellError[i + w] = true;
                }
            }
        }
        for (let i = 0; i < n; i++)
            if (cellError[i])
                errorCount++;
        const rowPosState = new Array(h).fill(0);
        const rowNegState = new Array(h).fill(0);
        const colPosState = new Array(w).fill(0);
        const colNegState = new Array(w).fill(0);
        let cluesOk = true;
        for (let r = 0; r < h; r++) {
            let p = 0, ng = 0;
            for (let c = 0; c < w; c++) {
                if (poles[r * w + c] === 1)
                    p++;
                else if (poles[r * w + c] === -1)
                    ng++;
            }
            if (p > rowPos[r]) {
                rowPosState[r] = 2;
                errorCount++;
                cluesOk = false;
            }
            else if (p === rowPos[r])
                rowPosState[r] = 1;
            else
                cluesOk = false;
            if (ng > rowNeg[r]) {
                rowNegState[r] = 2;
                errorCount++;
                cluesOk = false;
            }
            else if (ng === rowNeg[r])
                rowNegState[r] = 1;
            else
                cluesOk = false;
        }
        for (let c = 0; c < w; c++) {
            let p = 0, ng = 0;
            for (let r = 0; r < h; r++) {
                if (poles[r * w + c] === 1)
                    p++;
                else if (poles[r * w + c] === -1)
                    ng++;
            }
            if (p > colPos[c]) {
                colPosState[c] = 2;
                errorCount++;
                cluesOk = false;
            }
            else if (p === colPos[c])
                colPosState[c] = 1;
            else
                cluesOk = false;
            if (ng > colNeg[c]) {
                colNegState[c] = 2;
                errorCount++;
                cluesOk = false;
            }
            else if (ng === colNeg[c])
                colNegState[c] = 1;
            else
                cluesOk = false;
        }
        const solved = errorCount === 0 && cluesOk;
        return { cellError, rowPosState, rowNegState, colPosState, colNegState, magnetCount, targetMagnets, errorCount, solved };
    }
    Magnets.evaluate = evaluate;
    class Game {
        puzzle;
        marks;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.marks = new Array(this.puzzle.slots.length).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.marks);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setSlot(slotId, next) {
            if (slotId < 0 || slotId >= this.marks.length)
                return false;
            const prev = this.marks[slotId];
            if (prev === next)
                return false;
            this.marks[slotId] = next;
            this.history.push({ slotId, prev, next });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        cycleSlot(slotId) {
            if (slotId < 0 || slotId >= this.marks.length)
                return false;
            const cur = this.marks[slotId];
            const next = cur === 0 ? 1 : cur === 1 ? 2 : 0;
            return this.setSlot(slotId, next);
        }
        toggleNeutral(slotId) {
            if (slotId < 0 || slotId >= this.marks.length)
                return false;
            return this.setSlot(slotId, this.marks[slotId] === 3 ? 0 : 3);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.marks[step.slotId] = step.prev;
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
            for (let i = 0; i < this.marks.length; i++) {
                const want = this.puzzle.solution[i];
                if ((this.marks[i] === 1 || this.marks[i] === 2) && this.marks[i] !== want) {
                    return { slotId: i, target: want };
                }
            }
            for (let i = 0; i < this.marks.length; i++) {
                const want = this.puzzle.solution[i];
                if (want !== 3 && this.marks[i] !== want)
                    return { slotId: i, target: want };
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
                if (m !== 0 && m !== 1 && m !== 2 && m !== 3)
                    return null;
                game.marks[i] = m;
            }
            game.started = game.marks.some(m => m !== 0);
            game.won = game.status.solved;
            return game;
        }
    }
    Magnets.Game = Game;
})(Magnets || (Magnets = {}));

// --- src/magnets-ui.ts ---
"use strict";
function magnetsGame() {
    const storageKey = 'puzzle.magnets.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Magnets.Game.restore(savedObj.game) : null;
    let game = restored ?? new Magnets.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverSlot = -1;
    let hintSlot = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 10;
        const cols = game.puzzle.width + 2;
        const rows = game.puzzle.height + 2;
        const cell = Math.floor(Math.min((width - pad * 2) / cols, (height - pad * 2) / rows));
        const totalW = cell * cols;
        const totalH = cell * rows;
        const ox = Math.floor((width - totalW) / 2);
        const oy = Math.floor((height - totalH) / 2);
        return { cell, ox, oy, gx: ox + cell, gy: oy + cell, gw: cell * game.puzzle.width, gh: cell * game.puzzle.height };
    }
    function hitSlot(x, y, width, height) {
        const { cell, gx, gy } = layout(width, height);
        const c = Math.floor((x - gx) / cell);
        const r = Math.floor((y - gy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return -1;
        return game.puzzle.cellSlot[r * game.puzzle.width + c];
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="8" y="16" width="50" height="26" rx="5" fill="#ef4444"/><rect x="33" y="16" width="25" height="26" rx="3" fill="#3b82f6"/>
      <rect x="64" y="16" width="48" height="26" rx="5" fill="var(--key)" stroke="var(--line)" stroke-width="1.5"/>
      <rect x="8" y="48" width="26" height="56" rx="5" fill="#3b82f6"/><rect x="8" y="76" width="26" height="28" rx="3" fill="#ef4444"/>
      <rect x="40" y="48" width="72" height="26" rx="5" fill="#ef4444"/><rect x="76" y="48" width="36" height="26" rx="3" fill="#3b82f6"/>
      <rect x="40" y="80" width="72" height="24" rx="5" fill="#3b82f6"/><rect x="76" y="80" width="36" height="24" rx="3" fill="#ef4444"/>
      <g font-size="14" font-weight="800" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif">
        <text x="20" y="34">+</text><text x="45" y="34">−</text>
        <text x="21" y="66">−</text><text x="21" y="95">+</text>
        <text x="58" y="66">+</text><text x="94" y="66">−</text>
        <text x="58" y="97">−</text><text x="94" y="97">+</text>
      </g>
    `);
    }
    return puzzleShell.register({
        id: 'magnets',
        title: tx => tx.magnetsTitle,
        intro: tx => tx.magnetsIntro,
        rules: tx => [tx.magnetsRules1, tx.magnetsRules2, tx.magnetsRules3],
        modeLabels: tx => [tx.magnetsModeA, tx.magnetsModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.magnetsStat,
                statValue: `${st.magnetCount}/${st.targetMagnets}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.magnetCount, st.targetMagnets),
                progressTotal: st.targetMagnets,
                title: tx.magnetsReady,
                subtitle: tx.magnetsSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Magnets.Game(diff, seed);
            hoverSlot = hintSlot = -1;
        },
        reset: () => {
            game.reset();
            hoverSlot = hintSlot = -1;
        },
        undo: () => {
            hintSlot = -1;
            return game.undo();
        },
        hint: tx => {
            const h = game.hint();
            if (!h)
                return null;
            hintSlot = h.slotId;
            hintAt = performance.now();
            return tx.magnetsHintSet;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, ox, oy, gx, gy, gw, gh } = layout(width, height);
            const { width: w, height: h, slots, rowPos, rowNeg, colPos, colNeg } = game.puzzle;
            const st = game.status;
            // Perimeter + / - counts
            ctx.font = `700 ${Math.round(cell * 0.36)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const drawClue = (txt, state, cx, cy, pos) => {
                ctx.fillStyle = state === 2 ? '#ef4444' : state === 1 ? colors.muted : (pos ? '#e05252' : '#3b82f6');
                ctx.globalAlpha = state === 1 ? 0.42 : 1;
                ctx.fillText(txt, cx, cy);
            };
            for (let c = 0; c < w; c++) {
                drawClue(`+${colPos[c]}`, st.colPosState[c], gx + (c + 0.5) * cell, oy + cell * 0.52, true);
                drawClue(`−${colNeg[c]}`, st.colNegState[c], gx + (c + 0.5) * cell, gy + gh + cell * 0.48, false);
            }
            for (let r = 0; r < h; r++) {
                drawClue(`+${rowPos[r]}`, st.rowPosState[r], ox + cell * 0.5, gy + (r + 0.5) * cell, true);
                drawClue(`−${rowNeg[r]}`, st.rowNegState[r], gx + gw + cell * 0.5, gy + (r + 0.5) * cell, false);
            }
            ctx.globalAlpha = 1;
            ctx.fillStyle = colors.dark ? colors.key : colors.surface;
            ctx.fillRect(gx, gy, gw, gh);
            // Draw slots
            for (const sl of slots) {
                const m = game.marks[sl.id];
                const ra = Math.floor(sl.a / w), ca = sl.a % w;
                const rb = Math.floor(sl.b / w), cb = sl.b % w;
                const x = gx + Math.min(ca, cb) * cell;
                const y = gy + Math.min(ra, rb) * cell;
                const sw = (Math.abs(ca - cb) + 1) * cell;
                const sh = (Math.abs(ra - rb) + 1) * cell;
                if (m === 1 || m === 2) {
                    for (const cellIdx of [sl.a, sl.b]) {
                        const cr = Math.floor(cellIdx / w), cc = cellIdx % w;
                        const p = Magnets.poleAt(sl, m, cellIdx);
                        const cx = gx + cc * cell;
                        const cy = gy + cr * cell;
                        ctx.fillStyle = p === 1
                            ? (colors.dark ? '#992b2b' : '#ef4444')
                            : (colors.dark ? '#1d4ed8' : '#3b82f6');
                        ctx.fillRect(cx + 2, cy + 2, cell - 4, cell - 4);
                        ctx.fillStyle = '#ffffff';
                        ctx.font = `800 ${Math.round(cell * 0.52)}px system-ui, sans-serif`;
                        ctx.fillText(p === 1 ? '+' : '−', cx + cell / 2, cy + cell / 2 + 1);
                        if (st.cellError[cellIdx]) {
                            ctx.strokeStyle = '#fbbf24';
                            ctx.lineWidth = 3;
                            ctx.strokeRect(cx + 3, cy + 3, cell - 6, cell - 6);
                        }
                    }
                }
                else if (m === 3) {
                    ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
                    ctx.fillRect(x + 2, y + 2, sw - 4, sh - 4);
                    ctx.fillStyle = colors.muted;
                    ctx.font = `700 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
                    ctx.fillText('×', x + sw / 2, y + sh / 2 + 1);
                }
                else if (sl.id === hoverSlot && !game.won) {
                    ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.045)';
                    ctx.fillRect(x + 2, y + 2, sw - 4, sh - 4);
                }
                // Bold slot outline
                ctx.strokeStyle = sl.id === hoverSlot && !game.won ? colors.accent : colors.ink;
                ctx.lineWidth = sl.id === hoverSlot && !game.won ? 2.6 : 2;
                ctx.strokeRect(x + 1, y + 1, sw - 2, sh - 2);
            }
            // Hint pulse
            if (hintSlot >= 0 && now - hintAt < 6000) {
                const sl = slots[hintSlot];
                const ra = Math.floor(sl.a / w), ca = sl.a % w;
                const rb = Math.floor(sl.b / w), cb = sl.b % w;
                const x = gx + Math.min(ca, cb) * cell;
                const y = gy + Math.min(ra, rb) * cell;
                const sw = (Math.abs(ca - cb) + 1) * cell;
                const sh = (Math.abs(ra - rb) + 1) * cell;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3.2 + pulse * 2;
                ctx.strokeRect(x + 2, y + 2, sw - 4, sh - 4);
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const sid = hitSlot(x, y, width, height);
            if (sid < 0)
                return false;
            hintSlot = -1;
            const useNeutral = button === 2 || altMode;
            return useNeutral ? game.toggleNeutral(sid) : game.cycleSlot(sid);
        },
        onPointerMove: (x, y, _buttons, _altMode, width, height) => {
            hoverSlot = hitSlot(x, y, width, height);
            return false;
        },
        onPointerLeave: () => { hoverSlot = -1; },
        clearTransient: () => { hoverSlot = -1; hintSlot = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('magnets', () => [magnetsGame()]);
