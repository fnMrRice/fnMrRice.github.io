"use strict";
// --- src/net.ts ---
"use strict";
var Net;
(function (Net) {
    Net.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    /** Bitmask of pipe openings: 1=Up, 2=Right, 4=Down, 8=Left */
    Net.UP = 1;
    Net.RIGHT = 2;
    Net.DOWN = 4;
    Net.LEFT = 8;
    const SIZES = {
        easy: { n: 5 },
        medium: { n: 7 },
        hard: { n: 9 },
    };
    function rotateCW(mask, times = 1) {
        let m = mask & 15;
        const t = ((times % 4) + 4) % 4;
        for (let i = 0; i < t; i++) {
            m = ((m << 1) & 15) | ((m & 8) ? 1 : 0);
        }
        return m;
    }
    Net.rotateCW = rotateCW;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const n = SIZES[difficulty].n;
        const total = n * n;
        const root = Math.floor(n / 2) * n + Math.floor(n / 2);
        const rng = PuzzleCore.createRng(`net:${difficulty}:${seed}`);
        // Randomized spanning tree from root (avoiding 4-way crosses when possible)
        const visited = new Uint8Array(total);
        const masks = new Array(total).fill(0);
        const deg = new Int8Array(total);
        visited[root] = 1;
        const frontier = [root];
        const dirs = [
            [-1, 0, Net.UP, Net.DOWN],
            [0, 1, Net.RIGHT, Net.LEFT],
            [1, 0, Net.DOWN, Net.UP],
            [0, -1, Net.LEFT, Net.RIGHT],
        ];
        let count = 1;
        while (count < total && frontier.length > 0) {
            // Pick mostly recent frontier for interesting winding branches
            const pickPos = rng() < 0.65
                ? Math.max(0, frontier.length - 1 - Math.floor(rng() * Math.min(3, frontier.length)))
                : Math.floor(rng() * frontier.length);
            const cur = frontier[pickPos];
            const r = Math.floor(cur / n);
            const c = cur % n;
            const cands = [];
            for (const [dr, dc, bitA, bitB] of dirs) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                    const ni = nr * n + nc;
                    if (!visited[ni])
                        cands.push({ ni, bitA, bitB });
                }
            }
            // Avoid degree 4 unless forced
            if (cands.length === 0 || (deg[cur] >= 3 && frontier.length > 1)) {
                frontier.splice(pickPos, 1);
                continue;
            }
            const pick = cands[Math.floor(rng() * cands.length)];
            visited[pick.ni] = 1;
            masks[cur] = masks[cur] | pick.bitA;
            masks[pick.ni] = masks[pick.ni] | pick.bitB;
            deg[cur] = deg[cur] + 1;
            deg[pick.ni] = deg[pick.ni] + 1;
            frontier.push(pick.ni);
            count++;
        }
        // If any cells remain unvisited due to degree-3 cap, connect them freely
        while (count < total) {
            for (let i = 0; i < total; i++) {
                if (visited[i])
                    continue;
                const r = Math.floor(i / n);
                const c = i % n;
                for (const [dr, dc, bitA, bitB] of dirs) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < n && nc >= 0 && nc < n && visited[nr * n + nc]) {
                        const nb = nr * n + nc;
                        visited[i] = 1;
                        masks[i] = masks[i] | bitA;
                        masks[nb] = masks[nb] | bitB;
                        count++;
                        break;
                    }
                }
            }
        }
        // Scramble rotations
        const initialMasks = masks.map(m => {
            const rot = PuzzleCore.randInt(rng, 0, 3);
            return rotateCW(m, rot);
        });
        // Guarantee at least root is scrambled if all landed aligned
        if (initialMasks.every((m, i) => m === masks[i])) {
            initialMasks[root] = rotateCW(masks[root], 1);
        }
        return { size: n, difficulty, seed, root, solutionMasks: masks, initialMasks };
    }
    Net.generate = generate;
    function evaluate(puzzle, masks) {
        const n = puzzle.size;
        const total = n * n;
        const powered = new Array(total).fill(false);
        // BFS from root along mutually connected pipes & count edges in powered component
        const q = [puzzle.root];
        powered[puzzle.root] = true;
        let poweredEdges2 = 0;
        const dirs = [
            [-1, 0, Net.UP, Net.DOWN],
            [0, 1, Net.RIGHT, Net.LEFT],
            [1, 0, Net.DOWN, Net.UP],
            [0, -1, Net.LEFT, Net.RIGHT],
        ];
        for (let qi = 0; qi < q.length; qi++) {
            const cur = q[qi];
            const m = masks[cur];
            const r = Math.floor(cur / n);
            const c = cur % n;
            for (const [dr, dc, bitA, bitB] of dirs) {
                if (!(m & bitA))
                    continue;
                const nr = r + dr;
                const nc = c + dc;
                if (nr < 0 || nr >= n || nc < 0 || nc >= n)
                    continue;
                const ni = nr * n + nc;
                if (masks[ni] & bitB) {
                    poweredEdges2++;
                    if (!powered[ni]) {
                        powered[ni] = true;
                        q.push(ni);
                    }
                }
            }
        }
        const poweredCount = q.length;
        const poweredEdges = poweredEdges2 / 2;
        const hasLoop = poweredEdges >= poweredCount;
        const solved = poweredCount === total && !hasLoop;
        return { powered, poweredCount, totalCells: total, hasLoop, solved };
    }
    Net.evaluate = evaluate;
    class Game {
        puzzle;
        masks;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.masks = this.puzzle.initialMasks.slice();
        }
        get status() {
            return evaluate(this.puzzle, this.masks);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        rotate(index, delta = 1) {
            if (index < 0 || index >= this.masks.length)
                return false;
            this.masks[index] = rotateCW(this.masks[index], delta);
            this.history.push({ index, delta });
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            this.masks[step.index] = rotateCW(this.masks[step.index], -step.delta);
            this.won = this.status.solved;
            return true;
        }
        reset() {
            for (let i = 0; i < this.masks.length; i++)
                this.masks[i] = this.puzzle.initialMasks[i];
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            for (let i = 0; i < this.masks.length; i++) {
                if (this.masks[i] !== this.puzzle.solutionMasks[i]) {
                    for (let t = 1; t <= 3; t++) {
                        if (rotateCW(this.masks[i], t) === this.puzzle.solutionMasks[i]) {
                            return { index: i, turns: t };
                        }
                    }
                }
            }
            return null;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                masks: this.masks.slice(),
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
            if (!Array.isArray(obj.masks))
                return null;
            const game = new Game(diff, obj.seed);
            if (obj.masks.length !== game.masks.length)
                return null;
            for (let i = 0; i < obj.masks.length; i++) {
                const m = obj.masks[i];
                if (typeof m !== 'number' || !Number.isInteger(m) || m < 1 || m > 15)
                    return null;
                game.masks[i] = m;
            }
            game.started = game.masks.some((m, i) => m !== game.puzzle.initialMasks[i]);
            game.won = game.status.solved;
            return game;
        }
    }
    Net.Game = Game;
})(Net || (Net = {}));

// --- src/net-ui.ts ---
"use strict";
function netGame() {
    const storageKey = 'puzzle.net.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Net.Game.restore(savedObj.game) : null;
    let game = restored ?? new Net.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverIdx = -1;
    let hintIdx = -1;
    let hintAt = 0;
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
    function preview() {
        return puzzleShell.svgPreview(`
      <path d="M40 0v120M80 0v120M0 40h120M0 80h120" stroke="var(--line)" stroke-width="1"/>
      <g stroke="var(--accent)" stroke-width="6" stroke-linecap="round" fill="none">
        <path d="M60 20v80M20 60h80M20 20v40M100 60v40"/>
      </g>
      <circle cx="60" cy="60" r="10" fill="#f5b82e" stroke="#b45309" stroke-width="2"/>
      <circle cx="20" cy="20" r="6" fill="var(--accent)"/>
      <circle cx="60" cy="20" r="6" fill="var(--accent)"/>
      <circle cx="60" cy="100" r="6" fill="var(--accent)"/>
      <circle cx="100" cy="100" r="6" fill="var(--accent)"/>
    `);
    }
    return puzzleShell.register({
        id: 'net',
        title: tx => tx.netTitle,
        intro: tx => tx.netIntro,
        rules: tx => [tx.netRules1, tx.netRules2, tx.netRules3],
        modeLabels: tx => [tx.netModeA, tx.netModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.netStat,
                statValue: `${st.poweredCount}/${st.totalCells}`,
                errorCount: st.hasLoop ? 1 : 0,
                progressDone: st.poweredCount,
                progressTotal: st.totalCells,
                title: tx.netReady,
                subtitle: tx.netSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Net.Game(diff, seed);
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
            return tx.netHintRotate;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, ox, oy } = layout(width, height);
            const n = game.puzzle.size;
            const st = game.status;
            ctx.fillStyle = colors.dark ? colors.key : colors.surface;
            ctx.fillRect(ox, oy, bw, bw);
            const pipeW = Math.max(4, Math.round(cell * 0.16));
            const litColor = game.won ? '#10b981' : st.hasLoop ? '#f59e0b' : colors.accent;
            const offColor = colors.dark ? '#526375' : '#94a3b8';
            for (let r = 0; r < n; r++) {
                for (let c = 0; c < n; c++) {
                    const i = r * n + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const cx = x + cell / 2;
                    const cy = y + cell / 2;
                    const m = game.masks[i];
                    const lit = st.powered[i];
                    if (i === hoverIdx && !game.won) {
                        ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.045)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    // Pipes
                    ctx.strokeStyle = lit ? litColor : offColor;
                    ctx.lineWidth = pipeW;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    if (m & Net.UP) {
                        ctx.moveTo(cx, cy);
                        ctx.lineTo(cx, y);
                    }
                    if (m & Net.RIGHT) {
                        ctx.moveTo(cx, cy);
                        ctx.lineTo(x + cell, cy);
                    }
                    if (m & Net.DOWN) {
                        ctx.moveTo(cx, cy);
                        ctx.lineTo(cx, y + cell);
                    }
                    if (m & Net.LEFT) {
                        ctx.moveTo(cx, cy);
                        ctx.lineTo(x, cy);
                    }
                    ctx.stroke();
                    // Hub or terminal node
                    const bits = ((m & 1) ? 1 : 0) + ((m & 2) ? 1 : 0) + ((m & 4) ? 1 : 0) + ((m & 8) ? 1 : 0);
                    if (i === game.puzzle.root) {
                        ctx.fillStyle = '#f5b82e';
                        ctx.strokeStyle = '#b45309';
                        ctx.lineWidth = 2.2;
                        ctx.beginPath();
                        ctx.arc(cx, cy, Math.max(6, cell * 0.22), 0, Math.PI * 2);
                        ctx.fill();
                        ctx.stroke();
                    }
                    else if (bits === 1) {
                        ctx.fillStyle = lit ? litColor : colors.surface;
                        ctx.strokeStyle = lit ? litColor : offColor;
                        ctx.lineWidth = 2.2;
                        ctx.beginPath();
                        ctx.arc(cx, cy, Math.max(4.5, cell * 0.16), 0, Math.PI * 2);
                        ctx.fill();
                        ctx.stroke();
                    }
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 1; i < n; i++) {
                ctx.moveTo(ox, oy + i * cell + 0.5);
                ctx.lineTo(ox + bw, oy + i * cell + 0.5);
                ctx.moveTo(ox + i * cell + 0.5, oy);
                ctx.lineTo(ox + i * cell + 0.5, oy + bw);
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.2;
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
            const ccw = button === 2 || altMode;
            return game.rotate(idx, ccw ? -1 : 1);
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
registerBundle('net', () => [netGame()]);
