"use strict";
// --- src/untangle.ts ---
"use strict";
// Untangle (Planarity): drag vertices of a planar graph until zero edges cross.
var Untangle;
(function (Untangle) {
    const CONFIG = {
        easy: { nodes: 8, minDist: 0.22 },
        medium: { nodes: 12, minDist: 0.18 },
        hard: { nodes: 16, minDist: 0.15 },
    };
    function cross2(ax, ay, bx, by, cx, cy) {
        return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    }
    function onSeg(ax, ay, bx, by, px, py) {
        const eps = 1e-9;
        return px >= Math.min(ax, bx) - eps && px <= Math.max(ax, bx) + eps
            && py >= Math.min(ay, by) - eps && py <= Math.max(ay, by) + eps;
    }
    function segmentsIntersect(a, b, c, d) {
        const d1 = cross2(c.x, c.y, d.x, d.y, a.x, a.y);
        const d2 = cross2(c.x, c.y, d.x, d.y, b.x, b.y);
        const d3 = cross2(a.x, a.y, b.x, b.y, c.x, c.y);
        const d4 = cross2(a.x, a.y, b.x, b.y, d.x, d.y);
        const eps = 1e-9;
        if (((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps))
            && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))) {
            return true;
        }
        if (Math.abs(d1) <= eps && onSeg(c.x, c.y, d.x, d.y, a.x, a.y))
            return true;
        if (Math.abs(d2) <= eps && onSeg(c.x, c.y, d.x, d.y, b.x, b.y))
            return true;
        if (Math.abs(d3) <= eps && onSeg(a.x, a.y, b.x, b.y, c.x, c.y))
            return true;
        if (Math.abs(d4) <= eps && onSeg(a.x, a.y, b.x, b.y, d.x, d.y))
            return true;
        return false;
    }
    Untangle.segmentsIntersect = segmentsIntersect;
    function pointToSegDist(p, a, b) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len2 = dx * dx + dy * dy;
        if (len2 < 1e-12)
            return Math.hypot(p.x - a.x, p.y - a.y);
        let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    }
    function evaluate(edges, pts) {
        const m = edges.length;
        const crossingEdges = new Array(m).fill(false);
        let totalCrossings = 0;
        for (let i = 0; i < m; i++) {
            const [u1, v1] = edges[i];
            const p1 = pts[u1];
            const q1 = pts[v1];
            for (let j = i + 1; j < m; j++) {
                const [u2, v2] = edges[j];
                if (u1 === u2 || u1 === v2 || v1 === u2 || v1 === v2)
                    continue;
                const p2 = pts[u2];
                const q2 = pts[v2];
                if (segmentsIntersect(p1, q1, p2, q2)) {
                    totalCrossings++;
                    crossingEdges[i] = true;
                    crossingEdges[j] = true;
                }
            }
        }
        return { totalCrossings, crossingEdges, solved: totalCrossings === 0 };
    }
    Untangle.evaluate = evaluate;
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`untangle:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const n = cfg.nodes;
        // Sample well-spaced planar points
        const solution = [];
        let minDist = cfg.minDist;
        for (let guard = 0; guard < 5000 && solution.length < n; guard++) {
            if (guard > 0 && guard % 500 === 0)
                minDist *= 0.9;
            const x = 0.1 + rng() * 0.8;
            const y = 0.1 + rng() * 0.8;
            let ok = true;
            for (const p of solution) {
                if (Math.hypot(p.x - x, p.y - y) < minDist) {
                    ok = false;
                    break;
                }
            }
            if (ok)
                solution.push({ x, y });
        }
        while (solution.length < n) {
            const ang = (solution.length / n) * Math.PI * 2;
            solution.push({ x: 0.5 + 0.35 * Math.cos(ang), y: 0.5 + 0.35 * Math.sin(ang) });
        }
        // Candidate edges sorted by length with tiny random jitter
        const cands = [];
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                const d = Math.hypot(solution[i].x - solution[j].x, solution[i].y - solution[j].y);
                cands.push({ u: i, v: j, score: d * (0.92 + rng() * 0.16) });
            }
        }
        cands.sort((a, b) => a.score - b.score);
        const edges = [];
        for (const c of cands) {
            const a = solution[c.u];
            const b = solution[c.v];
            // Avoid edges passing almost directly over a third vertex
            let nearVertex = false;
            for (let k = 0; k < n; k++) {
                if (k === c.u || k === c.v)
                    continue;
                if (pointToSegDist(solution[k], a, b) < 0.03) {
                    nearVertex = true;
                    break;
                }
            }
            if (nearVertex)
                continue;
            let crosses = false;
            for (const [eu, ev] of edges) {
                if (eu === c.u || eu === c.v || ev === c.u || ev === c.v)
                    continue;
                if (segmentsIntersect(a, b, solution[eu], solution[ev])) {
                    crosses = true;
                    break;
                }
            }
            if (!crosses)
                edges.push([c.u, c.v]);
        }
        // Trim a few redundant edges while keeping degree >= 3 for visual clarity
        const deg = new Int32Array(n);
        for (const [u, v] of edges) {
            deg[u]++;
            deg[v]++;
        }
        const targetDrop = Math.floor(edges.length * 0.12);
        let dropped = 0;
        for (let i = edges.length - 1; i >= 0 && dropped < targetDrop; i--) {
            const [u, v] = edges[i];
            if (deg[u] > 3 && deg[v] > 3) {
                edges.splice(i, 1);
                deg[u]--;
                deg[v]--;
                dropped++;
            }
        }
        // Scramble onto circle perimeter, guaranteeing >0 crossings
        let initial = [];
        for (let attempt = 0; attempt < 40; attempt++) {
            const perm = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
            const pts = new Array(n);
            for (let i = 0; i < n; i++) {
                const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
                pts[perm[i]] = {
                    x: 0.5 + 0.39 * Math.cos(ang),
                    y: 0.5 + 0.39 * Math.sin(ang),
                };
            }
            initial = pts;
            if (evaluate(edges, initial).totalCrossings >= Math.max(2, Math.floor(n / 2)))
                break;
        }
        return { nodeCount: n, difficulty, seed: actualSeed, edges, initial, solution };
    }
    Untangle.generate = generate;
    function getHintNode(puzzle, pts) {
        return analyzeMove(puzzle, pts)?.index ?? -1;
    }
    Untangle.getHintNode = getHintNode;
    function analyzeMove(puzzle, pts) {
        const info = evaluate(puzzle.edges, pts);
        if (info.solved)
            return null;
        const score = new Int32Array(puzzle.nodeCount);
        for (let i = 0; i < puzzle.edges.length; i++) {
            if (!info.crossingEdges[i])
                continue;
            const [u, v] = puzzle.edges[i];
            score[u]++;
            score[v]++;
        }
        let best = null;
        for (let i = 0; i < puzzle.nodeCount; i++) {
            const target = puzzle.solution[i];
            if (Math.hypot(target.x - pts[i].x, target.y - pts[i].y) < 1e-6)
                continue;
            const preview = pts.slice();
            preview[i] = target;
            const after = evaluate(puzzle.edges, preview).totalCrossings;
            if (!best || after < best.after || (after === best.after && score[i] > best.incident)) {
                best = { index: i, before: info.totalCrossings, after, incident: score[i] };
            }
        }
        return best;
    }
    Untangle.analyzeMove = analyzeMove;
})(Untangle || (Untangle = {}));

// --- src/untangle-ui.ts ---
"use strict";
const untangleGame = () => {
    const SAVE_KEY = 'puzzle.untangle.v1';
    let puzzle = Untangle.generate('easy');
    let points = puzzle.initial.map(p => ({ x: p.x, y: p.y }));
    let history = [];
    let dragging = -1;
    let preDragSnap = null;
    let movedDuringDrag = false;
    let elapsed = 0;
    let hintNode = -1;
    let hintTimer = 0;
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.points) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Untangle.generate(diff, raw.seed);
        if (raw.points.length !== p.nodeCount)
            return false;
        const parsed = [];
        for (const item of raw.points) {
            if (!isObject(item) || typeof item.x !== 'number' || typeof item.y !== 'number')
                return false;
            parsed.push({
                x: Math.max(0.05, Math.min(0.95, item.x)),
                y: Math.max(0.05, Math.min(0.95, item.y)),
            });
        }
        puzzle = p;
        points = parsed;
        history = [];
        dragging = -1;
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintNode = -1;
        return true;
    }
    function resumable() {
        return points.some((p, i) => p.x !== puzzle.initial[i].x || p.y !== puzzle.initial[i].y)
            && !Untangle.evaluate(puzzle.edges, points).solved;
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, points, elapsed, resumable: resumable() });
    }
    loadSave();
    function toCanvas(p, w, h) {
        const pad = 16;
        const side = Math.min(w, h) - pad * 2;
        const ox = (w - side) / 2;
        const oy = (h - side) / 2;
        return [ox + p.x * side, oy + p.y * side];
    }
    function fromCanvas(x, y, w, h) {
        const pad = 16;
        const side = Math.min(w, h) - pad * 2;
        const ox = (w - side) / 2;
        const oy = (h - side) / 2;
        return {
            x: Math.max(0.05, Math.min(0.95, (x - ox) / side)),
            y: Math.max(0.05, Math.min(0.95, (y - oy) / side)),
        };
    }
    const controller = {
        id: 'untangle',
        title: tx => tx.untangleTitle,
        intro: tx => tx.untangleIntro,
        rules: tx => [tx.untangleRules1, tx.untangleRules2, tx.untangleRules3],
        modeLabels: tx => [tx.untangleModeA, tx.untangleModeB],
        preview: () => svgPreviewById('untangle'),
        resumable,
        getInfo: tx => {
            const info = Untangle.evaluate(puzzle.edges, points);
            const clearEdges = info.crossingEdges.filter(c => !c).length;
            return {
                statLabel: tx.untangleStat,
                statValue: String(info.totalCrossings),
                errorCount: info.totalCrossings,
                progressDone: clearEdges,
                progressTotal: Math.max(1, puzzle.edges.length),
                title: info.solved ? tx.won : tx.untangleReady,
                subtitle: info.solved ? tx.wonSub.replace('{time}', '') : tx.untangleSub,
                won: info.solved,
                canUndo: history.length > 0,
                difficulty: puzzle.difficulty,
                seed: puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            puzzle = Untangle.generate(diff, seed);
            points = puzzle.initial.map(p => ({ x: p.x, y: p.y }));
            history = [];
            dragging = -1;
            elapsed = 0;
            hintNode = -1;
            persist();
        },
        reset: () => {
            history.push(points.map(p => ({ x: p.x, y: p.y })));
            points = puzzle.initial.map(p => ({ x: p.x, y: p.y }));
            dragging = -1;
            hintNode = -1;
            persist();
        },
        undo: () => {
            const prev = history.pop();
            if (!prev)
                return false;
            points = prev;
            dragging = -1;
            hintNode = -1;
            persist();
            return true;
        },
        hint: tx => {
            const plan = Untangle.analyzeMove(puzzle, points);
            if (!plan)
                return null;
            hintNode = plan.index;
            hintTimer = performance.now() + 3600;
            const why = hintText('逐个试移到参考位置，选择交叉最少的方案。交叉数', '逐個試移到參考位置，選擇交叉最少的方案。交叉數', 'Test each node at its reference position and minimize crossings. Crossings', '各点を参考位置に動かして交差が最少になる手を選択。交差数');
            const note = plan.after < plan.before ? '' : hintText('这步先调整布局，交叉不会立即减少。', '這步先調整佈局，交叉不會立即減少。', 'This setup move does not reduce crossings yet.', '準備の手なので、まだ交差は減りません。');
            return [why + ' ' + plan.before + ' → ' + plan.after, note, tx.untangleHintMove].filter(Boolean).join('\n');
        },
        onPointerDown: (x, y, button, _altMode, w, h) => {
            if (button !== 0)
                return false;
            let best = -1;
            let bestD = 24;
            for (let i = 0; i < points.length; i++) {
                const [cx, cy] = toCanvas(points[i], w, h);
                const d = Math.hypot(x - cx, y - cy);
                if (d < bestD) {
                    bestD = d;
                    best = i;
                }
            }
            if (best < 0)
                return false;
            dragging = best;
            preDragSnap = points.map(p => ({ x: p.x, y: p.y }));
            movedDuringDrag = false;
            return true;
        },
        onPointerMove: (x, y, buttons, _altMode, w, h) => {
            if (dragging < 0 || buttons === 0)
                return false;
            points[dragging] = fromCanvas(x, y, w, h);
            movedDuringDrag = true;
            return true;
        },
        onPointerUp: () => {
            if (dragging >= 0 && movedDuringDrag && preDragSnap) {
                history.push(preDragSnap);
                if (history.length > 200)
                    history.shift();
                persist();
            }
            dragging = -1;
            preDragSnap = null;
            movedDuringDrag = false;
            return false;
        },
        onPointerLeave: () => {
            if (dragging >= 0 && movedDuringDrag && preDragSnap) {
                history.push(preDragSnap);
                persist();
            }
            dragging = -1;
            preDragSnap = null;
            movedDuringDrag = false;
        },
        draw: (ctx, w, h, colors, now) => {
            const info = Untangle.evaluate(puzzle.edges, points);
            // Subtle arena circle
            ctx.fillStyle = colors.surface;
            ctx.fillRect(0, 0, w, h);
            // Draw clear edges first, then crossing edges on top
            for (let pass = 0; pass < 2; pass++) {
                const drawCross = pass === 1;
                for (let i = 0; i < puzzle.edges.length; i++) {
                    const isCross = info.crossingEdges[i];
                    if (isCross !== drawCross)
                        continue;
                    const [u, v] = puzzle.edges[i];
                    const [x1, y1] = toCanvas(points[u], w, h);
                    const [x2, y2] = toCanvas(points[v], w, h);
                    ctx.strokeStyle = isCross
                        ? (colors.dark ? 'rgba(248,113,113,0.78)' : 'rgba(220,38,38,0.68)')
                        : info.solved
                            ? (colors.dark ? '#34d399' : '#16a34a')
                            : (colors.dark ? 'rgba(96,165,250,0.72)' : 'rgba(37,99,235,0.62)');
                    ctx.lineWidth = isCross ? 2.4 : 2.2;
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
            }
            // Hint target ring
            if (hintNode >= 0 && now < hintTimer) {
                const [hx, hy] = toCanvas(points[hintNode], w, h);
                const [txp, typ] = toCanvas(puzzle.solution[hintNode], w, h);
                ctx.save();
                ctx.setLineDash([5, 5]);
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(hx, hy);
                ctx.lineTo(txp, typ);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(txp, typ, 13, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
            // Draw nodes
            const r = puzzle.nodeCount > 12 ? 9 : 11;
            for (let i = 0; i < points.length; i++) {
                const [cx, cy] = toCanvas(points[i], w, h);
                const isDrag = i === dragging;
                const isHint = i === hintNode && now < hintTimer;
                ctx.fillStyle = isDrag
                    ? colors.accent
                    : isHint
                        ? '#f59e0b'
                        : info.solved
                            ? (colors.dark ? '#34d399' : '#16a34a')
                            : colors.surface;
                ctx.strokeStyle = isDrag ? colors.ink : isHint ? '#d97706' : colors.ink;
                ctx.lineWidth = isDrag ? 3 : 2.2;
                ctx.beginPath();
                ctx.arc(cx, cy, isDrag ? r + 2 : r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
        },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    };
    return puzzleShell.register(controller);
};
registerBundle('untangle', () => [untangleGame()]);
