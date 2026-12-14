"use strict";
// --- src/flip.ts ---
"use strict";
var Flip;
(function (Flip) {
    Flip.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { n: 4, taps: 5 },
        medium: { n: 5, taps: 8 },
        hard: { n: 6, taps: 11 },
    };
    function applyTap(n, board, index) {
        const r = Math.floor(index / n);
        const c = index % n;
        board[index] = !board[index];
        for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                const ni = nr * n + nc;
                board[ni] = !board[ni];
            }
        }
    }
    Flip.applyTap = applyTap;
    /** Solve over GF(2) to find a valid sequence of taps turning all dark cells lit. */
    function solveGF2(n, board) {
        const total = n * n;
        // Build augmented matrix [A | b] where A[i][j] = 1 iff tapping j flips i, b[i] = 1 iff board[i] is dark
        const rows = [];
        for (let i = 0; i < total; i++) {
            const row = new Uint8Array(total + 1);
            const r = Math.floor(i / n);
            const c = i % n;
            row[i] = 1;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < n && nc >= 0 && nc < n)
                    row[nr * n + nc] = 1;
            }
            row[total] = board[i] ? 0 : 1;
            rows.push(row);
        }
        const pivotCol = new Int32Array(total).fill(-1);
        let r = 0;
        for (let c = 0; c < total && r < total; c++) {
            let piv = -1;
            for (let i = r; i < total; i++) {
                if (rows[i][c] === 1) {
                    piv = i;
                    break;
                }
            }
            if (piv < 0)
                continue;
            if (piv !== r) {
                const tmp = rows[r];
                rows[r] = rows[piv];
                rows[piv] = tmp;
            }
            pivotCol[r] = c;
            for (let i = 0; i < total; i++) {
                if (i !== r && rows[i][c] === 1) {
                    const target = rows[i];
                    const src = rows[r];
                    for (let j = c; j <= total; j++)
                        target[j] = target[j] ^ src[j];
                }
            }
            r++;
        }
        // Check consistency
        for (let i = r; i < total; i++) {
            if (rows[i][total] === 1)
                return null;
        }
        // Extract particular solution (setting free variables to 0)
        const taps = [];
        for (let i = 0; i < r; i++) {
            const col = pivotCol[i];
            if (col >= 0 && rows[i][total] === 1)
                taps.push(col);
        }
        return taps;
    }
    Flip.solveGF2 = solveGF2;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const n = cfg.n;
        const total = n * n;
        const rng = PuzzleCore.createRng(`flip:${difficulty}:${seed}`);
        const board = new Array(total).fill(true);
        const order = Array.from({ length: total }, (_, i) => i);
        PuzzleCore.shuffle(order, rng);
        for (let i = 0; i < cfg.taps; i++)
            applyTap(n, board, order[i]);
        // Ensure board is not trivially already solved
        if (board.every(Boolean))
            applyTap(n, board, order[0]);
        const sol = solveGF2(n, board);
        return { size: n, difficulty, seed, initial: board, par: sol ? sol.length : cfg.taps };
    }
    Flip.generate = generate;
    class Game {
        puzzle;
        board;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.board = this.puzzle.initial.slice();
        }
        get status() {
            let litCount = 0;
            for (const b of this.board)
                if (b)
                    litCount++;
            return {
                litCount,
                totalCells: this.board.length,
                moves: this.history.length,
                solved: litCount === this.board.length,
            };
        }
        get canUndo() {
            return this.history.length > 0;
        }
        tap(index) {
            if (index < 0 || index >= this.board.length)
                return false;
            applyTap(this.puzzle.size, this.board, index);
            this.history.push(index);
            this.started = true;
            this.won = this.board.every(Boolean);
            return true;
        }
        undo() {
            const idx = this.history.pop();
            if (idx === undefined)
                return false;
            applyTap(this.puzzle.size, this.board, idx);
            this.won = this.board.every(Boolean);
            return true;
        }
        reset() {
            for (let i = 0; i < this.board.length; i++)
                this.board[i] = this.puzzle.initial[i];
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = solveGF2(this.puzzle.size, this.board);
            if (!sol || sol.length === 0)
                return null;
            return { index: sol[0] };
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                board: this.board.slice(),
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
            if (!Array.isArray(obj.board))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.board.length !== game.board.length)
                return null;
            for (let i = 0; i < obj.board.length; i++) {
                if (typeof obj.board[i] !== 'boolean')
                    return null;
                game.board[i] = obj.board[i];
            }
            if (Array.isArray(obj.history)) {
                for (const h of obj.history) {
                    if (typeof h === 'number' && Number.isInteger(h) && h >= 0 && h < game.board.length) {
                        game.history.push(h);
                    }
                }
            }
            game.started = game.history.length > 0 || game.board.some((b, i) => b !== game.puzzle.initial[i]);
            game.won = game.board.every(Boolean);
            return game;
        }
    }
    Flip.Game = Game;
})(Flip || (Flip = {}));

// --- src/flip-ui.ts ---
"use strict";
function flipGame() {
    const storageKey = 'puzzle.flip.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Flip.Game.restore(savedObj.game) : null;
    let game = restored ?? new Flip.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverIdx = -1;
    let hintIdx = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 14;
        const n = game.puzzle.size;
        const gap = Math.max(6, Math.round(Math.min(width, height) * 0.02));
        const cell = Math.floor((Math.min(width, height) - pad * 2 - gap * (n - 1)) / n);
        const bw = cell * n + gap * (n - 1);
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bw) / 2);
        return { cell, gap, step: cell + gap, ox, oy };
    }
    function hitCell(x, y, width, height) {
        const { cell, step, ox, oy } = layout(width, height);
        const n = game.puzzle.size;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const cx = ox + c * step;
                const cy = oy + r * step;
                if (x >= cx && x <= cx + cell && y >= cy && y <= cy + cell)
                    return r * n + c;
            }
        }
        return -1;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <rect x="8" y="8" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="45" y="8" width="30" height="30" rx="6" fill="#25323d"/><rect x="82" y="8" width="30" height="30" rx="6" fill="#f5b82e"/>
      <rect x="8" y="45" width="30" height="30" rx="6" fill="#25323d"/><rect x="45" y="45" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="82" y="45" width="30" height="30" rx="6" fill="#25323d"/>
      <rect x="8" y="82" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="45" y="82" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="82" y="82" width="30" height="30" rx="6" fill="#25323d"/>
    `);
    }
    return puzzleShell.register({
        id: 'flip',
        title: tx => tx.flipTitle,
        intro: tx => tx.flipIntro,
        rules: tx => [tx.flipRules1, tx.flipRules2, tx.flipRules3],
        modeLabels: tx => [tx.flipModeA, tx.flipModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.flipStat,
                statValue: `${st.litCount}/${st.totalCells}`,
                errorCount: 0,
                progressDone: st.litCount,
                progressTotal: st.totalCells,
                title: tx.flipReady,
                subtitle: tx.flipSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Flip.Game(diff, seed);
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
            return tx.flipHintTap;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, step, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const hr = hoverIdx >= 0 ? Math.floor(hoverIdx / n) : -1;
            const hc = hoverIdx >= 0 ? hoverIdx % n : -1;
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const idx = r * n + c;
                    const x = ox + c * step;
                    const y = oy + r * step;
                    const lit = game.board[idx];
                    const rad = Math.max(6, Math.round(cell * 0.16));
                    ctx.fillStyle = lit
                        ? (game.won ? '#10b981' : '#f5b82e')
                        : (colors.dark ? '#111923' : '#2c3a47');
                    ctx.beginPath();
                    ctx.roundRect(x, y, cell, cell, rad);
                    ctx.fill();
                    if (lit) {
                        // Subtle top highlight sheen
                        ctx.fillStyle = 'rgba(255,255,255,0.22)';
                        ctx.beginPath();
                        ctx.roundRect(x + 4, y + 4, cell - 8, cell * 0.35, rad * 0.7);
                        ctx.fill();
                    }
                    // Cross-hover preview showing which tiles will flip
                    if (hoverIdx >= 0 && !game.won && (Math.abs(r - hr) + Math.abs(c - hc) <= 1)) {
                        ctx.strokeStyle = colors.accent;
                        ctx.lineWidth = idx === hoverIdx ? 3 : 1.8;
                        ctx.beginPath();
                        ctx.roundRect(x + 1.5, y + 1.5, cell - 3, cell - 3, rad);
                        ctx.stroke();
                    }
                }
            }
            if (hintIdx >= 0 && now - hintAt < 6000) {
                const r = Math.floor(hintIdx / n);
                const c = hintIdx % n;
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 3.5 + pulse * 2;
                ctx.beginPath();
                ctx.roundRect(ox + c * step + 2, oy + r * step + 2, cell - 4, cell - 4, Math.max(6, Math.round(cell * 0.16)));
                ctx.stroke();
                ctx.restore();
            }
        },
        onPointerDown: (x, y, _button, _altMode, width, height) => {
            if (game.won)
                return false;
            const idx = hitCell(x, y, width, height);
            if (idx < 0)
                return false;
            hintIdx = -1;
            return game.tap(idx);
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
registerBundle('flip', () => [flipGame()]);
