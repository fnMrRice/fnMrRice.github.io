"use strict";
// --- src/tracks.ts ---
"use strict";
var Tracks;
(function (Tracks) {
    Tracks.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 5, h: 5 },
        medium: { w: 6, h: 6 },
        hard: { w: 7, h: 7 },
    };
    function hEdgeCount(w, h) {
        return h * (w - 1);
    }
    Tracks.hEdgeCount = hEdgeCount;
    function totalEdgeCount(w, h) {
        return h * (w - 1) + (h - 1) * w;
    }
    Tracks.totalEdgeCount = totalEdgeCount;
    function hEdgeId(w, r, c) {
        return r * (w - 1) + c;
    }
    Tracks.hEdgeId = hEdgeId;
    function vEdgeId(w, h, r, c) {
        return h * (w - 1) + r * w + c;
    }
    Tracks.vEdgeId = vEdgeId;
    function edgeEndpoints(w, h, edge) {
        const hc = hEdgeCount(w, h);
        if (edge < hc) {
            const r = Math.floor(edge / (w - 1));
            const c = edge % (w - 1);
            return [r * w + c, r * w + c + 1];
        }
        const idx = edge - hc;
        const r = Math.floor(idx / w);
        const c = idx % w;
        return [r * w + c, (r + 1) * w + c];
    }
    Tracks.edgeEndpoints = edgeEndpoints;
    function edgeBetween(w, h, a, b) {
        const ra = Math.floor(a / w), ca = a % w;
        const rb = Math.floor(b / w), cb = b % w;
        if (ra === rb && Math.abs(ca - cb) === 1)
            return hEdgeId(w, ra, Math.min(ca, cb));
        if (ca === cb && Math.abs(ra - rb) === 1)
            return vEdgeId(w, h, Math.min(ra, rb), ca);
        return -1;
    }
    Tracks.edgeBetween = edgeBetween;
    function countSolutions(w, h, start, end, rowClues, colClues, lockedEdges, limit = 2, nodeLimit = 22000) {
        const n = w * h;
        const edgeCount = totalEdgeCount(w, h);
        const totalTargetCells = rowClues.reduce((a, b) => a + b, 0);
        const lockedList = [];
        for (let e = 0; e < edgeCount; e++)
            if (lockedEdges[e])
                lockedList.push(e);
        const visited = new Uint8Array(n);
        const usedEdge = new Uint8Array(edgeCount);
        const rowUsed = new Int8Array(h);
        const colUsed = new Int8Array(w);
        visited[start] = 1;
        rowUsed[Math.floor(start / w)] = 1;
        colUsed[start % w] = 1;
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function search(cur, depth) {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (cur === end) {
                if (depth !== totalTargetCells)
                    return;
                for (let r = 0; r < h; r++)
                    if (rowUsed[r] !== rowClues[r])
                        return;
                for (let c = 0; c < w; c++)
                    if (colUsed[c] !== colClues[c])
                        return;
                for (const le of lockedList)
                    if (!usedEdge[le])
                        return;
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(usedEdge, v => v === 1);
                return;
            }
            const rem = totalTargetCells - depth;
            const dist = Math.abs(Math.floor(cur / w) - Math.floor(end / w)) + Math.abs((cur % w) - (end % w));
            if (dist > rem)
                return;
            const r = Math.floor(cur / w);
            const c = cur % w;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const nr = r + dr;
                const nc = c + dc;
                if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                    continue;
                const ni = nr * w + nc;
                if (visited[ni])
                    continue;
                if (rowUsed[nr] + 1 > rowClues[nr] || colUsed[nc] + 1 > colClues[nc])
                    continue;
                const e = edgeBetween(w, h, cur, ni);
                visited[ni] = 1;
                usedEdge[e] = 1;
                rowUsed[nr] = rowUsed[nr] + 1;
                colUsed[nc] = colUsed[nc] + 1;
                search(ni, depth + 1);
                visited[ni] = 0;
                usedEdge[e] = 0;
                rowUsed[nr] = rowUsed[nr] - 1;
                colUsed[nc] = colUsed[nc] - 1;
            }
        }
        search(start, 1);
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Tracks.countSolutions = countSolutions;
    function randomSelfAvoidingPath(w, h, start, end, minLen, maxLen, rng) {
        const n = w * h;
        const vis = new Uint8Array(n);
        const path = [start];
        vis[start] = 1;
        let steps = 0;
        function dfs(cur) {
            if (++steps > 4000)
                return false;
            if (cur === end)
                return path.length >= minLen;
            if (path.length >= maxLen)
                return false;
            const r = Math.floor(cur / w);
            const c = cur % w;
            const dirs = PuzzleCore.shuffle(PuzzleCore.DIRS4.slice(), rng);
            for (const [dr, dc] of dirs) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr < 0 || nr >= h || nc < 0 || nc >= w)
                    continue;
                const ni = nr * w + nc;
                if (vis[ni])
                    continue;
                if (ni === end && path.length + 1 < minLen)
                    continue;
                vis[ni] = 1;
                path.push(ni);
                if (dfs(ni))
                    return true;
                path.pop();
                vis[ni] = 0;
            }
            return false;
        }
        return dfs(start) ? path : null;
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const w = cfg.w;
        const h = cfg.h;
        const edgeCount = totalEdgeCount(w, h);
        const rng = PuzzleCore.createRng(`tracks:${difficulty}:${seed}`);
        const minLen = Math.floor(w * h * 0.48);
        const maxLen = Math.floor(w * h * 0.72);
        for (let attempt = 0; attempt < 90; attempt++) {
            const startRow = PuzzleCore.randInt(rng, 0, h - 2);
            const endCol = PuzzleCore.randInt(rng, 1, w - 1);
            const start = startRow * w;
            const end = (h - 1) * w + endCol;
            const path = randomSelfAvoidingPath(w, h, start, end, minLen, maxLen, rng);
            if (!path)
                continue;
            const rowClues = new Array(h).fill(0);
            const colClues = new Array(w).fill(0);
            for (const cell of path) {
                rowClues[Math.floor(cell / w)] = rowClues[Math.floor(cell / w)] + 1;
                colClues[cell % w] = colClues[cell % w] + 1;
            }
            const solution = new Array(edgeCount).fill(false);
            const pathEdges = [];
            for (let i = 0; i < path.length - 1; i++) {
                const e = edgeBetween(w, h, path[i], path[i + 1]);
                solution[e] = true;
                pathEdges.push(e);
            }
            const lockedEdges = new Array(edgeCount).fill(false);
            let check = countSolutions(w, h, start, end, rowClues, colClues, lockedEdges, 2, 12000);
            // Lock up to 3 track segments if needed to guarantee uniqueness
            const candLocks = PuzzleCore.shuffle(pathEdges.slice(), rng);
            for (let k = 0; k < 3 && (check.count !== 1 || check.truncated) && k < candLocks.length; k++) {
                lockedEdges[candLocks[k]] = true;
                check = countSolutions(w, h, start, end, rowClues, colClues, lockedEdges, 2, 12000);
            }
            if (check.count === 1 && !check.truncated) {
                return { width: w, height: h, difficulty, seed, start, end, rowClues, colClues, lockedEdges, solution };
            }
        }
        // Guaranteed unique L-shaped fallback
        const start = 0;
        const end = (h - 1) * w + (w - 1);
        const path = [];
        for (let c = 0; c < w; c++)
            path.push(c);
        for (let r = 1; r < h; r++)
            path.push(r * w + (w - 1));
        const rowClues = new Array(h).fill(0);
        const colClues = new Array(w).fill(0);
        for (const cell of path) {
            rowClues[Math.floor(cell / w)] = rowClues[Math.floor(cell / w)] + 1;
            colClues[cell % w] = colClues[cell % w] + 1;
        }
        const solution = new Array(edgeCount).fill(false);
        for (let i = 0; i < path.length - 1; i++)
            solution[edgeBetween(w, h, path[i], path[i + 1])] = true;
        const lockedEdges = new Array(edgeCount).fill(false);
        return { width: w, height: h, difficulty, seed, start, end, rowClues, colClues, lockedEdges, solution };
    }
    Tracks.generate = generate;
    function evaluate(puzzle, edges) {
        const { width: w, height: h, start, end, rowClues, colClues, solution } = puzzle;
        const n = w * h;
        const edgeCount = totalEdgeCount(w, h);
        const deg = new Int8Array(n);
        const adj = Array.from({ length: n }, () => []);
        let trackCount = 0;
        let targetTracks = 0;
        for (let e = 0; e < edgeCount; e++) {
            if (solution[e])
                targetTracks++;
            if (edges[e] === 1) {
                trackCount++;
                const [a, b] = edgeEndpoints(w, h, e);
                deg[a] = deg[a] + 1;
                deg[b] = deg[b] + 1;
                adj[a].push(b);
                adj[b].push(a);
            }
        }
        const cellError = new Array(n).fill(false);
        let errorCount = 0;
        for (let i = 0; i < n; i++) {
            const maxDeg = i === start || i === end ? 1 : 2;
            if (deg[i] > maxDeg) {
                cellError[i] = true;
                errorCount++;
            }
        }
        const hasTrack = (i) => i === start || i === end || deg[i] > 0;
        const rowState = new Array(h).fill(0);
        const colState = new Array(w).fill(0);
        let cluesOk = true;
        for (let r = 0; r < h; r++) {
            let cnt = 0;
            for (let c = 0; c < w; c++)
                if (hasTrack(r * w + c))
                    cnt++;
            if (cnt > rowClues[r]) {
                rowState[r] = 2;
                errorCount++;
                cluesOk = false;
            }
            else if (cnt === rowClues[r])
                rowState[r] = 1;
            else
                cluesOk = false;
        }
        for (let c = 0; c < w; c++) {
            let cnt = 0;
            for (let r = 0; r < h; r++)
                if (hasTrack(r * w + c))
                    cnt++;
            if (cnt > colClues[c]) {
                colState[c] = 2;
                errorCount++;
                cluesOk = false;
            }
            else if (cnt === colClues[c])
                colState[c] = 1;
            else
                cluesOk = false;
        }
        // Verify single simple path from start to end using all drawn edges
        let singlePath = false;
        if (errorCount === 0 && cluesOk && deg[start] === 1 && deg[end] === 1) {
            const vis = new Uint8Array(n);
            let cur = start;
            let prev = -1;
            let steps = 0;
            while (cur >= 0) {
                vis[cur] = 1;
                if (cur === end)
                    break;
                const nexts = adj[cur].filter(nb => nb !== prev);
                if (nexts.length !== 1)
                    break;
                prev = cur;
                cur = nexts[0];
                if (vis[cur])
                    break;
                steps++;
            }
            singlePath = cur === end && steps === trackCount;
        }
        const solved = singlePath && cluesOk && errorCount === 0;
        return { rowState, colState, cellError, trackCount, targetTracks, errorCount, solved };
    }
    Tracks.evaluate = evaluate;
    class Game {
        puzzle;
        edges;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.edges = this.puzzle.lockedEdges.map(b => (b ? 1 : 0));
        }
        get status() {
            return evaluate(this.puzzle, this.edges);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        setEdge(edge, next) {
            if (edge < 0 || edge >= this.edges.length || this.puzzle.lockedEdges[edge])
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
        toggleTrack(edge) {
            if (edge < 0 || edge >= this.edges.length || this.puzzle.lockedEdges[edge])
                return false;
            return this.setEdge(edge, this.edges[edge] === 1 ? 0 : 1);
        }
        toggleCross(edge) {
            if (edge < 0 || edge >= this.edges.length || this.puzzle.lockedEdges[edge])
                return false;
            return this.setEdge(edge, this.edges[edge] === 2 ? 0 : 2);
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
            for (let i = 0; i < this.edges.length; i++)
                this.edges[i] = this.puzzle.lockedEdges[i] ? 1 : 0;
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            if (this.won)
                return null;
            const sol = this.puzzle.solution;
            for (let e = 0; e < this.edges.length; e++) {
                if (this.edges[e] === 1 && !sol[e])
                    return { edge: e, action: 'remove' };
            }
            for (let e = 0; e < this.edges.length; e++) {
                if (sol[e] && this.edges[e] !== 1)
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
                const m = obj.edges[i];
                if (m !== 0 && m !== 1 && m !== 2)
                    return null;
                if (game.puzzle.lockedEdges[i] && m !== 1)
                    return null;
                game.edges[i] = m;
            }
            game.started = game.edges.some((m, i) => m !== (game.puzzle.lockedEdges[i] ? 1 : 0));
            game.won = game.status.solved;
            return game;
        }
    }
    Tracks.Game = Game;
})(Tracks || (Tracks = {}));

// --- src/tracks-ui.ts ---
"use strict";
function tracksGame() {
    const storageKey = 'puzzle.tracks.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Tracks.Game.restore(savedObj.game) : null;
    let game = restored ?? new Tracks.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let hoverEdge = -1;
    let dragCell = -1;
    let hintEdge = -1;
    let hintAt = 0;
    function persist() {
        save(storageKey, { game: game.toJSON(), elapsed });
    }
    function layout(width, height) {
        const pad = 10;
        const cols = game.puzzle.width + 1;
        const rows = game.puzzle.height + 1;
        const cell = Math.floor(Math.min((width - pad * 2) / cols, (height - pad * 2) / rows));
        const totalW = cell * cols;
        const totalH = cell * rows;
        const ox = Math.floor((width - totalW) / 2);
        const oy = Math.floor((height - totalH) / 2);
        return { cell, ox, oy, gx: ox + cell, gy: oy + cell, gw: cell * game.puzzle.width, gh: cell * game.puzzle.height };
    }
    function cellCenter(idx, cell, gx, gy) {
        const r = Math.floor(idx / game.puzzle.width);
        const c = idx % game.puzzle.width;
        return [gx + (c + 0.5) * cell, gy + (r + 0.5) * cell];
    }
    function hitCell(x, y, width, height) {
        const { cell, gx, gy } = layout(width, height);
        const c = Math.floor((x - gx) / cell);
        const r = Math.floor((y - gy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return -1;
        return r * game.puzzle.width + c;
    }
    function hitEdge(x, y, width, height) {
        const { cell, gx, gy } = layout(width, height);
        const { width: w, height: h } = game.puzzle;
        const total = Tracks.totalEdgeCount(w, h);
        const maxD = Math.max(12, cell * 0.34);
        let best = -1;
        let bestD = maxD;
        for (let e = 0; e < total; e++) {
            const [a, b] = Tracks.edgeEndpoints(w, h, e);
            const [x1, y1] = cellCenter(a, cell, gx, gy);
            const [x2, y2] = cellCenter(b, cell, gx, gy);
            const d = Math.hypot(x - (x1 + x2) / 2, y - (y1 + y2) / 2);
            if (d < bestD) {
                bestD = d;
                best = e;
            }
        }
        return best;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <g font-size="11" font-weight="700" text-anchor="middle" fill="var(--muted)" font-family="system-ui,sans-serif">
        <text x="43" y="20">2</text><text x="69" y="20">3</text><text x="95" y="20">2</text>
        <text x="19" y="45">3</text><text x="19" y="71">2</text><text x="19" y="97">2</text>
      </g>
      <rect x="30" y="28" width="78" height="78" rx="6" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
      <path d="M56 28v78M82 28v78M30 54h78M30 80h78" stroke="var(--line)" stroke-width="1"/>
      <path d="M30 41 H95 V67 H69 V106" fill="none" stroke="var(--accent)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="43" cy="41" r="6" fill="#10b981"/><circle cx="69" cy="93" r="6" fill="#ef4444"/>
    `);
    }
    return puzzleShell.register({
        id: 'tracks',
        title: tx => tx.tracksTitle,
        intro: tx => tx.tracksIntro,
        rules: tx => [tx.tracksRules1, tx.tracksRules2, tx.tracksRules3],
        modeLabels: tx => [tx.tracksModeA, tx.tracksModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.tracksStat,
                statValue: `${st.trackCount}/${st.targetTracks}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.trackCount, st.targetTracks),
                progressTotal: st.targetTracks,
                title: tx.tracksReady,
                subtitle: tx.tracksSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Tracks.Game(diff, seed);
            hoverEdge = dragCell = hintEdge = -1;
        },
        reset: () => {
            game.reset();
            hoverEdge = dragCell = hintEdge = -1;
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
            return h.action === 'remove' ? tx.tracksHintRemove : tx.tracksHintAdd;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, ox, oy, gx, gy, gw, gh } = layout(width, height);
            const { width: w, height: h, start, end, rowClues, colClues, lockedEdges } = game.puzzle;
            const st = game.status;
            const total = Tracks.totalEdgeCount(w, h);
            // Edge row/col clues
            ctx.font = `700 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let r = 0; r < h; r++) {
                const rs = st.rowState[r];
                ctx.fillStyle = rs === 2 ? '#ef4444' : rs === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = rs === 1 ? 0.4 : 1;
                ctx.fillText(String(rowClues[r]), ox + cell * 0.5, gy + (r + 0.5) * cell);
            }
            for (let c = 0; c < w; c++) {
                const cs = st.colState[c];
                ctx.fillStyle = cs === 2 ? '#ef4444' : cs === 1 ? colors.muted : colors.ink;
                ctx.globalAlpha = cs === 1 ? 0.4 : 1;
                ctx.fillText(String(colClues[c]), gx + (c + 0.5) * cell, oy + cell * 0.5);
            }
            ctx.globalAlpha = 1;
            ctx.fillStyle = colors.dark ? colors.key : colors.surface;
            ctx.fillRect(gx, gy, gw, gh);
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let r = 0; r <= h; r++) {
                ctx.moveTo(gx, gy + r * cell + 0.5);
                ctx.lineTo(gx + gw, gy + r * cell + 0.5);
            }
            for (let c = 0; c <= w; c++) {
                ctx.moveTo(gx + c * cell + 0.5, gy);
                ctx.lineTo(gx + c * cell + 0.5, gy + gh);
            }
            ctx.stroke();
            // Error cells
            for (let i = 0; i < w * h; i++) {
                if (!st.cellError[i])
                    continue;
                ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
                ctx.fillRect(gx + (i % w) * cell, gy + Math.floor(i / w) * cell, cell, cell);
            }
            // Hover preview
            if (hoverEdge >= 0 && !game.won && !lockedEdges[hoverEdge]) {
                const [a, b] = Tracks.edgeEndpoints(w, h, hoverEdge);
                const [x1, y1] = cellCenter(a, cell, gx, gy);
                const [x2, y2] = cellCenter(b, cell, gx, gy);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.28;
                ctx.lineWidth = Math.max(7, cell * 0.18);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Drawn railway tracks & crosses
            ctx.lineCap = 'round';
            for (let e = 0; e < total; e++) {
                const m = game.edges[e];
                if (m === 0)
                    continue;
                const [a, b] = Tracks.edgeEndpoints(w, h, e);
                const [x1, y1] = cellCenter(a, cell, gx, gy);
                const [x2, y2] = cellCenter(b, cell, gx, gy);
                if (m === 1) {
                    ctx.strokeStyle = game.won ? '#10b981' : lockedEdges[e] ? colors.ink : colors.accent;
                    ctx.lineWidth = Math.max(4.2, cell * 0.14);
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
                else {
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2;
                    const r = Math.max(3.2, cell * 0.09);
                    ctx.strokeStyle = colors.muted;
                    ctx.globalAlpha = 0.72;
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.moveTo(mx - r, my - r);
                    ctx.lineTo(mx + r, my + r);
                    ctx.moveTo(mx + r, my - r);
                    ctx.lineTo(mx - r, my + r);
                    ctx.stroke();
                    ctx.globalAlpha = 1;
                }
            }
            // Start A and End B badges
            const drawStation = (idx, labelChar, fill) => {
                const [cx, cy] = cellCenter(idx, cell, gx, gy);
                const rad = Math.max(8, cell * 0.28);
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.arc(cx, cy, rad, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.font = `800 ${Math.round(rad * 1.15)}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(labelChar, cx, cy + 1);
            };
            drawStation(start, 'A', '#10b981');
            drawStation(end, 'B', '#ef4444');
            // Hint pulse
            if (hintEdge >= 0 && now - hintAt < 6000) {
                const [a, b] = Tracks.edgeEndpoints(w, h, hintEdge);
                const [x1, y1] = cellCenter(a, cell, gx, gy);
                const [x2, y2] = cellCenter(b, cell, gx, gy);
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = Math.max(5, cell * 0.16) + pulse * 3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.2;
            ctx.strokeRect(gx, gy, gw, gh);
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            hintEdge = -1;
            const e = hitEdge(x, y, width, height);
            const cellIdx = hitCell(x, y, width, height);
            const useCross = button === 2 || altMode;
            if (e >= 0) {
                dragCell = -1;
                return useCross ? game.toggleCross(e) : game.toggleTrack(e);
            }
            if (!useCross && cellIdx >= 0)
                dragCell = cellIdx;
            return false;
        },
        onPointerMove: (x, y, buttons, altMode, width, height) => {
            if (dragCell >= 0 && buttons !== 0 && !altMode && !game.won) {
                const cur = hitCell(x, y, width, height);
                if (cur >= 0 && cur !== dragCell) {
                    const e = Tracks.edgeBetween(game.puzzle.width, game.puzzle.height, dragCell, cur);
                    if (e >= 0) {
                        dragCell = cur;
                        return game.toggleTrack(e);
                    }
                }
                return false;
            }
            hoverEdge = hitEdge(x, y, width, height);
            return false;
        },
        onPointerUp: () => { dragCell = -1; return false; },
        onPointerLeave: () => { hoverEdge = -1; dragCell = -1; },
        clearTransient: () => { hoverEdge = -1; dragCell = -1; hintEdge = -1; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('tracks', () => [tracksGame()]);
