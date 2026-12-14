"use strict";
// --- src/pearl.ts ---
"use strict";
var Pearl;
(function (Pearl) {
    Pearl.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 5, h: 5, keepRatio: 0.52 },
        medium: { w: 6, h: 6, keepRatio: 0.44 },
        hard: { w: 6, h: 6, keepRatio: 0.26 },
    };
    function hEdgeCount(w, h) {
        return h * (w - 1);
    }
    Pearl.hEdgeCount = hEdgeCount;
    function totalEdgeCount(w, h) {
        return h * (w - 1) + (h - 1) * w;
    }
    Pearl.totalEdgeCount = totalEdgeCount;
    function hEdgeId(w, r, c) {
        return r * (w - 1) + c;
    }
    Pearl.hEdgeId = hEdgeId;
    function vEdgeId(w, h, r, c) {
        return h * (w - 1) + r * w + c;
    }
    Pearl.vEdgeId = vEdgeId;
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
    Pearl.edgeEndpoints = edgeEndpoints;
    /** Edge going from (r,c) in direction d: 0=up, 1=down, 2=left, 3=right (-1 if out of bounds) */
    function dirEdge(w, h, r, c, d) {
        if (d === 0)
            return r > 0 ? vEdgeId(w, h, r - 1, c) : -1;
        if (d === 1)
            return r + 1 < h ? vEdgeId(w, h, r, c) : -1;
        if (d === 2)
            return c > 0 ? hEdgeId(w, r, c - 1) : -1;
        return c + 1 < w ? hEdgeId(w, r, c) : -1;
    }
    function cellDirEdges(w, h, idx) {
        const r = Math.floor(idx / w);
        const c = idx % w;
        return [
            dirEdge(w, h, r, c, 0),
            dirEdge(w, h, r, c, 1),
            dirEdge(w, h, r, c, 2),
            dirEdge(w, h, r, c, 3),
        ];
    }
    function isStraightAt(w, h, idx, on) {
        const [u, d, l, r] = cellDirEdges(w, h, idx);
        const ou = u >= 0 && on[u];
        const od = d >= 0 && on[d];
        const ol = l >= 0 && on[l];
        const or = r >= 0 && on[r];
        return (ou && od && !ol && !or) || (ol && or && !ou && !od);
    }
    function isTurnAt(w, h, idx, on) {
        const [u, d, l, r] = cellDirEdges(w, h, idx);
        const vCnt = (u >= 0 && on[u] ? 1 : 0) + (d >= 0 && on[d] ? 1 : 0);
        const hCnt = (l >= 0 && on[l] ? 1 : 0) + (r >= 0 && on[r] ? 1 : 0);
        return vCnt === 1 && hCnt === 1;
    }
    function checkPearlSatisfied(w, h, idx, kind, on) {
        if (kind === 0)
            return true;
        const r = Math.floor(idx / w);
        const c = idx % w;
        const [u, d, l, ri] = cellDirEdges(w, h, idx);
        if (kind === 1) {
            // White pearl: straight through, at least one neighbor along the loop turns
            if (!isStraightAt(w, h, idx, on))
                return false;
            if (u >= 0 && on[u] && d >= 0 && on[d]) {
                return isTurnAt(w, h, (r - 1) * w + c, on) || isTurnAt(w, h, (r + 1) * w + c, on);
            }
            if (l >= 0 && on[l] && ri >= 0 && on[ri]) {
                return isTurnAt(w, h, r * w + (c - 1), on) || isTurnAt(w, h, r * w + (c + 1), on);
            }
            return false;
        }
        // Black pearl: turn at pearl, both legs straight for at least 2 steps
        if (!isTurnAt(w, h, idx, on))
            return false;
        const dirs = [
            [-1, 0, 0], [1, 0, 1], [0, -1, 2], [0, 1, 3],
        ];
        for (const [dr, dc, dir] of dirs) {
            const e1 = dirEdge(w, h, r, c, dir);
            if (e1 < 0 || !on[e1])
                continue;
            const e2 = dirEdge(w, h, r + dr, c + dc, dir);
            if (e2 < 0 || !on[e2])
                return false;
        }
        return true;
    }
    function isSingleClosedLoop(w, h, on) {
        const n = w * h;
        const edgeCount = totalEdgeCount(w, h);
        const deg = new Int8Array(n);
        const adj = Array.from({ length: n }, () => []);
        let totalOn = 0;
        let start = -1;
        for (let e = 0; e < edgeCount; e++) {
            if (!on[e])
                continue;
            totalOn++;
            const [a, b] = edgeEndpoints(w, h, e);
            deg[a] = deg[a] + 1;
            deg[b] = deg[b] + 1;
            adj[a].push(b);
            adj[b].push(a);
            if (start < 0)
                start = a;
        }
        if (totalOn < 4)
            return false;
        let active = 0;
        for (let i = 0; i < n; i++) {
            if (deg[i] !== 0 && deg[i] !== 2)
                return false;
            if (deg[i] === 2)
                active++;
        }
        const vis = new Uint8Array(n);
        const stack = [start];
        vis[start] = 1;
        let cnt = 0;
        while (stack.length > 0) {
            const cur = stack.pop();
            cnt++;
            for (const nb of adj[cur]) {
                if (!vis[nb]) {
                    vis[nb] = 1;
                    stack.push(nb);
                }
            }
        }
        return cnt === active;
    }
    Pearl.isSingleClosedLoop = isSingleClosedLoop;
    function countSolutions(w, h, pearls, limit = 2, nodeLimit = 22000) {
        const n = w * h;
        const edgeCount = totalEdgeCount(w, h);
        const endpoints = Array.from({ length: edgeCount }, (_, e) => edgeEndpoints(w, h, e));
        const cellEdges = Array.from({ length: n }, () => []);
        for (let e = 0; e < edgeCount; e++) {
            const [a, b] = endpoints[e];
            cellEdges[a].push(e);
            cellEdges[b].push(e);
        }
        const pearlIds = [];
        for (let i = 0; i < n; i++)
            if (pearls[i] > 0)
                pearlIds.push(i);
        const state = new Int8Array(edgeCount); // 0 unk, 1 on, -1 off
        const trail = [];
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function assign(e, val) {
            const cur = state[e];
            if (cur === val)
                return true;
            if (cur !== 0)
                return false;
            trail.push(e);
            state[e] = val;
            return true;
        }
        function undo(mark) {
            while (trail.length > mark)
                state[trail.pop()] = 0;
        }
        function checkLoops() {
            let totalOn = 0;
            for (let e = 0; e < edgeCount; e++)
                if (state[e] === 1)
                    totalOn++;
            if (totalOn === 0)
                return 'ok';
            const vis = new Uint8Array(n);
            let loopCount = 0;
            let loopOn = 0;
            for (let i = 0; i < n; i++) {
                if (vis[i])
                    continue;
                let deg = 0;
                for (const e of cellEdges[i])
                    if (state[e] === 1)
                        deg++;
                if (deg === 0)
                    continue;
                const q = [i];
                vis[i] = 1;
                let allDeg2 = true;
                let degSum = 0;
                for (let qi = 0; qi < q.length; qi++) {
                    const cur = q[qi];
                    let d = 0;
                    for (const e of cellEdges[cur]) {
                        if (state[e] !== 1)
                            continue;
                        d++;
                        const [a, b] = endpoints[e];
                        const next = a === cur ? b : a;
                        if (!vis[next]) {
                            vis[next] = 1;
                            q.push(next);
                        }
                    }
                    degSum += d;
                    if (d !== 2)
                        allDeg2 = false;
                }
                if (allDeg2) {
                    loopCount++;
                    loopOn += degSum / 2;
                }
            }
            if (loopCount === 0)
                return 'ok';
            if (loopCount > 1 || loopOn < totalOn)
                return 'bad';
            // Single closed loop covering all ON edges: verify all pearls are satisfied
            const onMask = Array.from(state, v => v === 1);
            for (const pid of pearlIds) {
                if (!checkPearlSatisfied(w, h, pid, pearls[pid], onMask))
                    return 'bad';
            }
            return 'complete';
        }
        function propagate() {
            let prevLen = -1;
            while (trail.length !== prevLen) {
                prevLen = trail.length;
                // 1. Vertex degree constraints
                for (let i = 0; i < n; i++) {
                    const es = cellEdges[i];
                    let on = 0;
                    let unk = 0;
                    let lastUnk = -1;
                    for (let j = 0; j < es.length; j++) {
                        const e = es[j];
                        if (state[e] === 1)
                            on++;
                        else if (state[e] === 0) {
                            unk++;
                            lastUnk = e;
                        }
                    }
                    if (on > 2)
                        return 'bad';
                    if (pearls[i] > 0 && on + unk < 2)
                        return 'bad';
                    if (on === 1 && unk === 0)
                        return 'bad';
                    if (on === 2 && unk > 0) {
                        for (const e of es)
                            if (state[e] === 0 && !assign(e, -1))
                                return 'bad';
                    }
                    else if (on === 1 && unk === 1) {
                        if (!assign(lastUnk, 1))
                            return 'bad';
                    }
                    else if (on === 0 && unk === 1) {
                        if (pearls[i] > 0)
                            return 'bad';
                        if (!assign(lastUnk, -1))
                            return 'bad';
                    }
                    else if (pearls[i] > 0 && on + unk === 2 && unk > 0) {
                        for (const e of es)
                            if (state[e] === 0 && !assign(e, 1))
                                return 'bad';
                    }
                }
                // 2. Pearl local constraints
                for (const pid of pearlIds) {
                    const r = Math.floor(pid / w);
                    const c = pid % w;
                    const [u, d, l, ri] = cellDirEdges(w, h, pid);
                    const kind = pearls[pid];
                    if (kind === 1) {
                        // White pearl: must be vertical (u & d) OR horizontal (l & ri)
                        const vPossible = u >= 0 && d >= 0 && state[u] !== -1 && state[d] !== -1;
                        const hPossible = l >= 0 && ri >= 0 && state[l] !== -1 && state[ri] !== -1;
                        if (!vPossible && !hPossible)
                            return 'bad';
                        if (vPossible && !hPossible) {
                            if (!assign(u, 1) || !assign(d, 1))
                                return 'bad';
                            if (l >= 0 && !assign(l, -1))
                                return 'bad';
                            if (ri >= 0 && !assign(ri, -1))
                                return 'bad';
                        }
                        else if (hPossible && !vPossible) {
                            if (!assign(l, 1) || !assign(ri, 1))
                                return 'bad';
                            if (u >= 0 && !assign(u, -1))
                                return 'bad';
                            if (d >= 0 && !assign(d, -1))
                                return 'bad';
                        }
                        else {
                            if ((u >= 0 && state[u] === 1) || (d >= 0 && state[d] === 1)) {
                                if (!assign(u, 1) || !assign(d, 1))
                                    return 'bad';
                                if (l >= 0 && !assign(l, -1))
                                    return 'bad';
                                if (ri >= 0 && !assign(ri, -1))
                                    return 'bad';
                            }
                            else if ((l >= 0 && state[l] === 1) || (ri >= 0 && state[ri] === 1)) {
                                if (!assign(l, 1) || !assign(ri, 1))
                                    return 'bad';
                                if (u >= 0 && !assign(u, -1))
                                    return 'bad';
                                if (d >= 0 && !assign(d, -1))
                                    return 'bad';
                            }
                        }
                        // If straight edges are both ON, forbid both next straight extensions simultaneously
                        if (u >= 0 && d >= 0 && state[u] === 1 && state[d] === 1) {
                            const u2 = dirEdge(w, h, r - 1, c, 0);
                            const d2 = dirEdge(w, h, r + 1, c, 1);
                            if (u2 >= 0 && d2 >= 0 && state[u2] === 1 && state[d2] === 1)
                                return 'bad';
                            if (u2 >= 0 && d2 >= 0 && state[u2] === 1 && state[d2] === 0) {
                                if (!assign(d2, -1))
                                    return 'bad';
                            }
                            if (u2 >= 0 && d2 >= 0 && state[d2] === 1 && state[u2] === 0) {
                                if (!assign(u2, -1))
                                    return 'bad';
                            }
                        }
                        if (l >= 0 && ri >= 0 && state[l] === 1 && state[ri] === 1) {
                            const l2 = dirEdge(w, h, r, c - 1, 2);
                            const r2 = dirEdge(w, h, r, c + 1, 3);
                            if (l2 >= 0 && r2 >= 0 && state[l2] === 1 && state[r2] === 1)
                                return 'bad';
                            if (l2 >= 0 && r2 >= 0 && state[l2] === 1 && state[r2] === 0) {
                                if (!assign(r2, -1))
                                    return 'bad';
                            }
                            if (l2 >= 0 && r2 >= 0 && state[r2] === 1 && state[l2] === 0) {
                                if (!assign(l2, -1))
                                    return 'bad';
                            }
                        }
                    }
                    else if (kind === 2) {
                        // Black pearl: each arm must have length >= 2, and exactly 1 vertical + 1 horizontal arm
                        const armPairs = [
                            [u, u >= 0 ? dirEdge(w, h, r - 1, c, 0) : -1],
                            [d, d >= 0 ? dirEdge(w, h, r + 1, c, 1) : -1],
                            [l, l >= 0 ? dirEdge(w, h, r, c - 1, 2) : -1],
                            [ri, ri >= 0 ? dirEdge(w, h, r, c + 1, 3) : -1],
                        ];
                        for (const [e1, e2] of armPairs) {
                            if (e1 < 0)
                                continue;
                            if (e2 < 0 || state[e2] === -1) {
                                if (!assign(e1, -1))
                                    return 'bad';
                            }
                            else if (state[e1] === 1) {
                                if (!assign(e2, 1))
                                    return 'bad';
                            }
                        }
                        // Exactly 1 of (u, d) and 1 of (l, ri)
                        const uOk = u >= 0 && state[u] !== -1;
                        const dOk = d >= 0 && state[d] !== -1;
                        const lOk = l >= 0 && state[l] !== -1;
                        const rOk = ri >= 0 && state[ri] !== -1;
                        if ((!uOk && !dOk) || (!lOk && !rOk))
                            return 'bad';
                        if (uOk && !dOk && !assign(u, 1))
                            return 'bad';
                        if (dOk && !uOk && !assign(d, 1))
                            return 'bad';
                        if (lOk && !rOk && !assign(l, 1))
                            return 'bad';
                        if (rOk && !lOk && !assign(ri, 1))
                            return 'bad';
                        if (u >= 0 && state[u] === 1 && d >= 0 && !assign(d, -1))
                            return 'bad';
                        if (d >= 0 && state[d] === 1 && u >= 0 && !assign(u, -1))
                            return 'bad';
                        if (l >= 0 && state[l] === 1 && ri >= 0 && !assign(ri, -1))
                            return 'bad';
                        if (ri >= 0 && state[ri] === 1 && l >= 0 && !assign(l, -1))
                            return 'bad';
                    }
                }
            }
            return checkLoops();
        }
        function search() {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            const mark = trail.length;
            const status = propagate();
            if (status === 'bad') {
                undo(mark);
                return;
            }
            if (status === 'complete') {
                solutions++;
                if (!firstSol)
                    firstSol = Array.from(state, v => v === 1);
                undo(mark);
                return;
            }
            // Pick unknown edge adjacent to a pearl or degree-1 active vertex
            let pick = -1;
            for (const pid of pearlIds) {
                for (const e of cellEdges[pid]) {
                    if (state[e] === 0) {
                        pick = e;
                        break;
                    }
                }
                if (pick >= 0)
                    break;
            }
            if (pick < 0) {
                for (let i = 0; i < n; i++) {
                    let on = 0;
                    let unk = -1;
                    for (const e of cellEdges[i]) {
                        if (state[e] === 1)
                            on++;
                        else if (state[e] === 0 && unk < 0)
                            unk = e;
                    }
                    if (on === 1 && unk >= 0) {
                        pick = unk;
                        break;
                    }
                }
            }
            if (pick < 0) {
                for (let e = 0; e < edgeCount; e++)
                    if (state[e] === 0) {
                        pick = e;
                        break;
                    }
            }
            if (pick < 0) {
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
    Pearl.countSolutions = countSolutions;
    function isSimplyConnectedDual(dw, dh, inside) {
        const n = dw * dh;
        let inCount = 0;
        let startIn = -1;
        for (let i = 0; i < n; i++) {
            if (inside[i]) {
                inCount++;
                if (startIn < 0)
                    startIn = i;
            }
        }
        if (inCount < 2)
            return false;
        const visIn = new Uint8Array(n);
        const qIn = [startIn];
        visIn[startIn] = 1;
        for (let qi = 0; qi < qIn.length; qi++) {
            const cur = qIn[qi];
            const r = Math.floor(cur / dw);
            const c = cur % dw;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < dh && nc >= 0 && nc < dw) {
                    const ni = nr * dw + nc;
                    if (inside[ni] && !visIn[ni]) {
                        visIn[ni] = 1;
                        qIn.push(ni);
                    }
                }
            }
        }
        if (qIn.length !== inCount)
            return false;
        const pw = dw + 2;
        const ph = dh + 2;
        const visOut = new Uint8Array(pw * ph);
        const qOut = [0];
        visOut[0] = 1;
        for (let qi = 0; qi < qOut.length; qi++) {
            const cur = qOut[qi];
            const r = Math.floor(cur / pw);
            const c = cur % pw;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < ph && nc >= 0 && nc < pw) {
                    const pi = nr * pw + nc;
                    if (visOut[pi])
                        continue;
                    const isIn = nr >= 1 && nr <= dh && nc >= 1 && nc <= dw && inside[(nr - 1) * dw + (nc - 1)];
                    if (!isIn) {
                        visOut[pi] = 1;
                        qOut.push(pi);
                    }
                }
            }
        }
        if (qOut.length !== pw * ph - inCount)
            return false;
        for (let r = 0; r < dh - 1; r++) {
            for (let c = 0; c < dw - 1; c++) {
                const a = inside[r * dw + c];
                const b = inside[r * dw + c + 1];
                const d = inside[(r + 1) * dw + c];
                const e = inside[(r + 1) * dw + c + 1];
                if ((a && e && !b && !d) || (!a && !e && b && d))
                    return false;
            }
        }
        return true;
    }
    function buildCandidate(w, h, keepRatio, rng) {
        const dw = w - 1;
        const dh = h - 1;
        const inside = new Array(dw * dh).fill(false);
        inside[Math.floor(dh / 2) * dw + Math.floor(dw / 2)] = true;
        const target = Math.floor(dw * dh * (0.42 + rng() * 0.22));
        let count = 1;
        for (let step = 0; step < dw * dh * 4 && count < target; step++) {
            const cands1 = [];
            const candsMore = [];
            for (let r = 0; r < dh; r++) {
                for (let c = 0; c < dw; c++) {
                    const idx = r * dw + c;
                    if (inside[idx])
                        continue;
                    let adj = 0;
                    for (const [dr, dc] of PuzzleCore.DIRS4) {
                        const nr = r + dr;
                        const nc = c + dc;
                        if (nr >= 0 && nr < dh && nc >= 0 && nc < dw && inside[nr * dw + nc])
                            adj++;
                    }
                    if (adj === 1)
                        cands1.push(idx);
                    else if (adj > 1)
                        candsMore.push(idx);
                }
            }
            if (cands1.length === 0 && candsMore.length === 0)
                break;
            PuzzleCore.shuffle(cands1, rng);
            PuzzleCore.shuffle(candsMore, rng);
            // Prefer branching/winding shapes (adj === 1) so pearls span the interior
            const cands = rng() < 0.78 ? [...cands1, ...candsMore] : [...candsMore, ...cands1];
            let added = false;
            for (const idx of cands) {
                inside[idx] = true;
                if (isSimplyConnectedDual(dw, dh, inside)) {
                    count++;
                    added = true;
                    break;
                }
                inside[idx] = false;
            }
            if (!added)
                break;
        }
        // Boundary of dual region is a single closed loop on W x H cells!
        const solution = new Array(totalEdgeCount(w, h)).fill(false);
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w - 1; c++) {
                const above = r > 0 ? inside[(r - 1) * dw + c] : false;
                const below = r < dh ? inside[r * dw + c] : false;
                if (above !== below)
                    solution[hEdgeId(w, r, c)] = true;
            }
        }
        for (let r = 0; r < h - 1; r++) {
            for (let c = 0; c < w; c++) {
                const left = c > 0 ? inside[r * dw + (c - 1)] : false;
                const right = c < dw ? inside[r * dw + c] : false;
                if (left !== right)
                    solution[vEdgeId(w, h, r, c)] = true;
            }
        }
        if (!isSingleClosedLoop(w, h, solution))
            return null;
        // Collect all valid pearls on this loop
        const pearls = new Array(w * h).fill(0);
        const pearlIds = [];
        for (let i = 0; i < w * h; i++) {
            if (checkPearlSatisfied(w, h, i, 2, solution)) {
                pearls[i] = 2;
                pearlIds.push(i);
            }
            else if (checkPearlSatisfied(w, h, i, 1, solution)) {
                pearls[i] = 1;
                pearlIds.push(i);
            }
        }
        if (pearlIds.length < 4)
            return null;
        const full = countSolutions(w, h, pearls, 2, 16000);
        if (full.count !== 1 || full.truncated)
            return null;
        // Prune redundant pearls while preserving strict uniqueness
        PuzzleCore.shuffle(pearlIds, rng);
        const minKeep = Math.max(4, Math.floor(pearlIds.length * keepRatio));
        let kept = pearlIds.length;
        for (const pid of pearlIds) {
            if (kept <= minKeep)
                break;
            const saved = pearls[pid];
            pearls[pid] = 0;
            const res = countSolutions(w, h, pearls, 2, 10000);
            if (res.count === 1 && !res.truncated) {
                kept--;
            }
            else {
                pearls[pid] = saved;
            }
        }
        return { pearls, solution };
    }
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const rng = PuzzleCore.createRng(`pearl:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 120; attempt++) {
            const built = buildCandidate(cfg.w, cfg.h, cfg.keepRatio, rng);
            if (built) {
                return { width: cfg.w, height: cfg.h, difficulty, seed, pearls: built.pearls, solution: built.solution };
            }
        }
        // Fallback: full perimeter rectangle loop with corner black pearls & adjacent white pearls
        const w = cfg.w;
        const h = cfg.h;
        const solution = new Array(totalEdgeCount(w, h)).fill(false);
        for (let c = 0; c < w - 1; c++) {
            solution[hEdgeId(w, 0, c)] = true;
            solution[hEdgeId(w, h - 1, c)] = true;
        }
        for (let r = 0; r < h - 1; r++) {
            solution[vEdgeId(w, h, r, 0)] = true;
            solution[vEdgeId(w, h, r, w - 1)] = true;
        }
        const pearls = new Array(w * h).fill(0);
        for (let i = 0; i < w * h; i++) {
            if (checkPearlSatisfied(w, h, i, 2, solution))
                pearls[i] = 2;
            else if (checkPearlSatisfied(w, h, i, 1, solution))
                pearls[i] = 1;
        }
        return { width: w, height: h, difficulty, seed, pearls, solution };
    }
    Pearl.generate = generate;
    function evaluate(puzzle, edges) {
        const { width: w, height: h, pearls, solution } = puzzle;
        const n = w * h;
        const edgeCount = totalEdgeCount(w, h);
        const onMask = Array.from({ length: edgeCount }, (_, e) => edges[e] === 1);
        const cellError = new Array(n).fill(false);
        let lineCount = 0;
        let targetLines = 0;
        for (let e = 0; e < edgeCount; e++) {
            if (edges[e] === 1)
                lineCount++;
            if (solution[e])
                targetLines++;
        }
        const deg = new Int8Array(n);
        for (let e = 0; e < edgeCount; e++) {
            if (!onMask[e])
                continue;
            const [a, b] = edgeEndpoints(w, h, e);
            deg[a] = deg[a] + 1;
            deg[b] = deg[b] + 1;
        }
        let errorCount = 0;
        let pearlsOk = true;
        for (let i = 0; i < n; i++) {
            if (deg[i] > 2) {
                cellError[i] = true;
                errorCount++;
            }
            if (pearls[i] > 0) {
                const sat = checkPearlSatisfied(w, h, i, pearls[i], onMask);
                if (!sat) {
                    pearlsOk = false;
                    if (deg[i] === 2) {
                        cellError[i] = true;
                        errorCount++;
                    }
                }
            }
        }
        const singleLoop = errorCount === 0 && isSingleClosedLoop(w, h, onMask);
        const solved = singleLoop && pearlsOk;
        return { cellError, lineCount, targetLines, errorCount, singleLoop, solved };
    }
    Pearl.evaluate = evaluate;
    class Game {
        puzzle;
        edges;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.edges = new Array(totalEdgeCount(this.puzzle.width, this.puzzle.height)).fill(0);
        }
        get status() {
            return evaluate(this.puzzle, this.edges);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        edgeBetween(a, b) {
            const w = this.puzzle.width;
            const h = this.puzzle.height;
            const ra = Math.floor(a / w);
            const ca = a % w;
            const rb = Math.floor(b / w);
            const cb = b % w;
            if (ra === rb && Math.abs(ca - cb) === 1)
                return hEdgeId(w, ra, Math.min(ca, cb));
            if (ca === cb && Math.abs(ra - rb) === 1)
                return vEdgeId(w, h, Math.min(ra, rb), ca);
            return -1;
        }
        setEdge(edge, next) {
            if (edge < 0 || edge >= this.edges.length)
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
        toggleLine(edge) {
            if (edge < 0 || edge >= this.edges.length)
                return false;
            return this.setEdge(edge, this.edges[edge] === 1 ? 0 : 1);
        }
        toggleCross(edge) {
            if (edge < 0 || edge >= this.edges.length)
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
            this.edges.fill(0);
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
                    return { edge: e, action: 'line' };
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
                game.edges[i] = m;
            }
            if (Array.isArray(obj.history)) {
                for (const item of obj.history) {
                    if (!item || typeof item !== 'object')
                        continue;
                    const h = item;
                    if (typeof h.edge === 'number' && h.edge >= 0 && h.edge < game.edges.length &&
                        (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
                        (h.next === 0 || h.next === 1 || h.next === 2)) {
                        game.history.push({ edge: h.edge, prev: h.prev, next: h.next });
                    }
                }
            }
            game.started = game.edges.some(m => m !== 0) || game.history.length > 0;
            game.won = game.status.solved;
            return game;
        }
    }
    Pearl.Game = Game;
})(Pearl || (Pearl = {}));

// --- src/pearl-ui.ts ---
"use strict";
function pearlGame() {
    const storageKey = 'puzzle.pearl.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Pearl.Game.restore(savedObj.game) : null;
    let game = restored ?? new Pearl.Game('easy');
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
        const pad = 14;
        const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
        const bw = cell * game.puzzle.width;
        const bh = cell * game.puzzle.height;
        const ox = Math.floor((width - bw) / 2);
        const oy = Math.floor((height - bh) / 2);
        return { cell, bw, bh, ox, oy };
    }
    function cellCenter(idx, cell, ox, oy) {
        const r = Math.floor(idx / game.puzzle.width);
        const c = idx % game.puzzle.width;
        return [ox + (c + 0.5) * cell, oy + (r + 0.5) * cell];
    }
    function hitCell(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return -1;
        return r * game.puzzle.width + c;
    }
    function hitEdge(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const { width: w, height: h } = game.puzzle;
        const total = Pearl.totalEdgeCount(w, h);
        const maxD = Math.max(12, cell * 0.34);
        let best = -1;
        let bestD = maxD;
        for (let e = 0; e < total; e++) {
            const [a, b] = Pearl.edgeEndpoints(w, h, e);
            const [x1, y1] = cellCenter(a, cell, ox, oy);
            const [x2, y2] = cellCenter(b, cell, ox, oy);
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const d = Math.hypot(x - mx, y - my);
            if (d < bestD) {
                bestD = d;
                best = e;
            }
        }
        return best;
    }
    function preview() {
        return puzzleShell.svgPreview(`
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1"/>
      <path d="M15 15 L105 15 L105 105 L45 105 L45 75 L15 75 Z" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linejoin="round"/>
      <circle cx="15" cy="15" r="8.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <circle cx="105" cy="105" r="8.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <circle cx="60" cy="15" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2.2"/>
      <circle cx="105" cy="60" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2.2"/>
      <circle cx="15" cy="45" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2.2"/>
    `);
    }
    return puzzleShell.register({
        id: 'pearl',
        title: tx => tx.pearlTitle,
        intro: tx => tx.pearlIntro,
        rules: tx => [tx.pearlRules1, tx.pearlRules2, tx.pearlRules3],
        modeLabels: tx => [tx.pearlModeA, tx.pearlModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.pearlStat,
                statValue: `${st.lineCount}/${st.targetLines}`,
                errorCount: st.errorCount,
                progressDone: Math.min(st.lineCount, st.targetLines),
                progressTotal: st.targetLines,
                title: tx.pearlReady,
                subtitle: tx.pearlSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Pearl.Game(diff, seed);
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
            return h.action === 'remove' ? tx.pearlHintRemove : tx.pearlHintLine;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(width, height);
            const { width: w, height: h, pearls } = game.puzzle;
            const st = game.status;
            const total = Pearl.totalEdgeCount(w, h);
            ctx.fillStyle = colors.surface;
            ctx.fillRect(ox, oy, bw, bh);
            // Grid lines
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
            // Error cell highlights
            for (let i = 0; i < w * h; i++) {
                if (!st.cellError[i])
                    continue;
                const r = Math.floor(i / w);
                const c = i % w;
                ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
                ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
            }
            // Hover edge preview
            if (hoverEdge >= 0 && !game.won) {
                const [a, b] = Pearl.edgeEndpoints(w, h, hoverEdge);
                const [x1, y1] = cellCenter(a, cell, ox, oy);
                const [x2, y2] = cellCenter(b, cell, ox, oy);
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.globalAlpha = 0.28;
                ctx.lineWidth = Math.max(6, cell * 0.16);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Drawn loop segments & crosses
            ctx.lineCap = 'round';
            for (let e = 0; e < total; e++) {
                const m = game.edges[e];
                if (m === 0)
                    continue;
                const [a, b] = Pearl.edgeEndpoints(w, h, e);
                const [x1, y1] = cellCenter(a, cell, ox, oy);
                const [x2, y2] = cellCenter(b, cell, ox, oy);
                if (m === 1) {
                    ctx.strokeStyle = game.won ? '#10b981' : colors.accent;
                    ctx.lineWidth = Math.max(3.8, cell * 0.11);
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
            // Hint pulse edge
            if (hintEdge >= 0 && now - hintAt < 6000) {
                const [a, b] = Pearl.edgeEndpoints(w, h, hintEdge);
                const [x1, y1] = cellCenter(a, cell, ox, oy);
                const [x2, y2] = cellCenter(b, cell, ox, oy);
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = Math.max(5, cell * 0.14) + pulse * 3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
                ctx.restore();
            }
            // Pearls drawn on top of loop
            const pr = Math.max(7, cell * 0.27);
            for (let i = 0; i < w * h; i++) {
                const kind = pearls[i];
                if (kind === 0)
                    continue;
                const [cx, cy] = cellCenter(i, cell, ox, oy);
                ctx.beginPath();
                ctx.arc(cx, cy, pr, 0, Math.PI * 2);
                if (kind === 1) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fill();
                    ctx.strokeStyle = st.cellError[i] ? '#ef4444' : '#1e293b';
                    ctx.lineWidth = Math.max(2.2, cell * 0.06);
                    ctx.stroke();
                }
                else {
                    ctx.fillStyle = '#1e293b';
                    ctx.fill();
                    ctx.strokeStyle = st.cellError[i] ? '#ef4444' : (colors.dark ? '#94a3b8' : '#0f172a');
                    ctx.lineWidth = Math.max(2, cell * 0.05);
                    ctx.stroke();
                    // Subtle sheen on black pearl
                    ctx.fillStyle = 'rgba(255,255,255,0.28)';
                    ctx.beginPath();
                    ctx.arc(cx - pr * 0.28, cy - pr * 0.28, pr * 0.22, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.2;
            ctx.strokeRect(ox, oy, bw, bh);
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
                return useCross ? game.toggleCross(e) : game.toggleLine(e);
            }
            if (!useCross && cellIdx >= 0) {
                dragCell = cellIdx;
            }
            return false;
        },
        onPointerMove: (x, y, buttons, altMode, width, height) => {
            if (dragCell >= 0 && buttons !== 0 && !altMode && !game.won) {
                const cur = hitCell(x, y, width, height);
                if (cur >= 0 && cur !== dragCell) {
                    const e = game.edgeBetween(dragCell, cur);
                    if (e >= 0) {
                        dragCell = cur;
                        return game.toggleLine(e);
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
registerBundle('pearl', () => [pearlGame()]);
