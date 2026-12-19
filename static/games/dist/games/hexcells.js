"use strict";
// --- src/hexcells.ts ---
"use strict";
var Hexcells;
(function (Hexcells) {
    // Flat-top hex clockwise neighbor directions
    Hexcells.DIRS = [
        { q: 1, r: 0 },
        { q: 1, r: -1 },
        { q: 0, r: -1 },
        { q: -1, r: 0 },
        { q: -1, r: 1 },
        { q: 0, r: 1 },
    ];
    // Line clue ray directions
    Hexcells.LINE_DIRS = [
        { q: 0, r: 1 }, // 0: vertical down
        { q: 1, r: 0 }, // 1: diagonal down-right
        { q: -1, r: 1 }, // 2: diagonal down-left
    ];
    Hexcells.DIFFICULTIES = ['easy', 'medium', 'hard'];
    function coordKey(q, r) {
        return q + ',' + r;
    }
    Hexcells.coordKey = coordKey;
    function hexDist(a, b) {
        const dq = a.q - b.q;
        const dr = a.r - b.r;
        const ds = (-a.q - a.r) - (-b.q - b.r);
        return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
    }
    Hexcells.hexDist = hexDist;
    /** Flat-top axial to pixel center (unit radius R = 1). */
    function axialToPixel(q, r, radius = 1) {
        return {
            x: radius * 1.5 * q,
            y: radius * Math.sqrt(3) * (r + q / 2),
        };
    }
    Hexcells.axialToPixel = axialToPixel;
    function formatClue(count, kind) {
        if (kind === 'contiguous')
            return '{' + count + '}';
        if (kind === 'separated')
            return '-' + count + '-';
        return String(count);
    }
    Hexcells.formatClue = formatClue;
    /** Check whether a subset of 6-ring neighbor slots (0..5) forms a single contiguous arc. */
    function isRingContiguous(slots) {
        const n = slots.length;
        if (n <= 1 || n === 6)
            return true;
        let mask = 0;
        for (const s of slots)
            mask |= 1 << s;
        let adjPairs = 0;
        for (let i = 0; i < 6; i++) {
            if ((mask & (1 << i)) && (mask & (1 << ((i + 1) % 6))))
                adjPairs++;
        }
        return adjPairs === n - 1;
    }
    Hexcells.isRingContiguous = isRingContiguous;
    /** Check whether selected step indices along a line are strictly consecutive without any gap/hole. */
    function isLineContiguous(steps) {
        if (steps.length <= 1)
            return true;
        for (let i = 1; i < steps.length; i++) {
            if (steps[i] !== steps[i - 1] + 1)
                return false;
        }
        return true;
    }
    Hexcells.isLineContiguous = isLineContiguous;
    // Deterministic PRNG (Mulberry32 + FNV-1a string hash)
    function hashSeed(seed) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < seed.length; i++) {
            h ^= seed.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        return h || 0x9e3779b9;
    }
    function makeRng(seed) {
        let a = hashSeed(seed);
        return () => {
            a = (a + 0x6d2b79f5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function randomSeed() {
        const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
        let out = '';
        for (let i = 0; i < 6; i++) {
            out += chars[Math.floor(Math.random() * chars.length)];
        }
        return out;
    }
    Hexcells.randomSeed = randomSeed;
    function normalizeSeed(raw) {
        const cleaned = raw.trim().toUpperCase().replace(/[^0-9A-Z_-]/g, '').slice(0, 16);
        return cleaned || randomSeed();
    }
    Hexcells.normalizeSeed = normalizeSeed;
    function buildTopology(cells) {
        const byCoord = new Map();
        for (let i = 0; i < cells.length; i++) {
            byCoord.set(coordKey(cells[i].q, cells[i].r), i);
        }
        const neighbors = cells.map(c => {
            const list = [];
            for (let slot = 0; slot < 6; slot++) {
                const d = Hexcells.DIRS[slot];
                const id = byCoord.get(coordKey(c.q + d.q, c.r + d.r));
                if (id !== undefined)
                    list.push({ id, slot });
            }
            return list;
        });
        const flowers = cells.map((c, idx) => {
            const list = [];
            for (let j = 0; j < cells.length; j++) {
                if (j === idx)
                    continue;
                if (hexDist(c, cells[j]) <= 2)
                    list.push(j);
            }
            return list;
        });
        return { neighbors, flowers, byCoord };
    }
    Hexcells.buildTopology = buildTopology;
    function buildActiveConstraints(puzzle, topo, revealed) {
        const out = [];
        const { cells, lines } = puzzle;
        for (const cell of cells) {
            if (!revealed.has(cell.id))
                continue;
            if (!cell.isBlue && cell.neighborClue) {
                const nbs = topo.neighbors[cell.id];
                const unknown = [];
                let knownBlue = 0;
                const allCells = [];
                const positions = [];
                for (const nb of nbs) {
                    allCells.push(nb.id);
                    positions.push(nb.slot);
                    if (revealed.has(nb.id)) {
                        if (cells[nb.id].isBlue)
                            knownBlue++;
                    }
                    else {
                        unknown.push(nb.id);
                    }
                }
                if (unknown.length > 0) {
                    out.push({
                        source: 'neighbor',
                        sourceId: cell.id,
                        kind: cell.neighborClue.kind,
                        totalNeed: cell.neighborClue.count,
                        allCells,
                        positions,
                        isRing: true,
                        unknown,
                        need: cell.neighborClue.count - knownBlue,
                    });
                }
            }
            else if (cell.isBlue && cell.flowerClue !== null) {
                const fl = topo.flowers[cell.id];
                const unknown = [];
                let knownBlue = 0;
                for (const id of fl) {
                    if (revealed.has(id)) {
                        if (cells[id].isBlue)
                            knownBlue++;
                    }
                    else {
                        unknown.push(id);
                    }
                }
                if (unknown.length > 0) {
                    out.push({
                        source: 'flower',
                        sourceId: cell.id,
                        kind: 'plain',
                        totalNeed: cell.flowerClue,
                        allCells: fl,
                        positions: [],
                        isRing: false,
                        unknown,
                        need: cell.flowerClue - knownBlue,
                    });
                }
            }
        }
        for (const line of lines) {
            const unknown = [];
            let knownBlue = 0;
            for (const id of line.cells) {
                if (revealed.has(id)) {
                    if (cells[id].isBlue)
                        knownBlue++;
                }
                else {
                    unknown.push(id);
                }
            }
            if (unknown.length > 0) {
                out.push({
                    source: 'line',
                    sourceId: line.id,
                    kind: line.kind,
                    totalNeed: line.count,
                    allCells: line.cells,
                    positions: line.steps,
                    isRing: false,
                    unknown,
                    need: line.count - knownBlue,
                });
            }
        }
        return out;
    }
    /** Check whether a full assignment of a constraint's cells satisfies its kind (plain / contiguous / separated). */
    function constraintSatisfied(c, puzzle, revealed, assign) {
        let blueCount = 0;
        const bluePos = [];
        for (let i = 0; i < c.allCells.length; i++) {
            const id = c.allCells[i];
            const val = revealed.has(id) ? puzzle.cells[id].isBlue : assign.get(id);
            if (val) {
                blueCount++;
                if (c.kind !== 'plain')
                    bluePos.push(c.positions[i]);
            }
        }
        if (blueCount !== c.totalNeed)
            return false;
        if (c.kind === 'plain')
            return true;
        const contig = c.isRing ? isRingContiguous(bluePos) : isLineContiguous(bluePos);
        return c.kind === 'contiguous' ? contig : !contig;
    }
    function countOf(c) {
        return { source: c.source, total: c.totalNeed, known: c.totalNeed - c.need, hidden: c.unknown.length };
    }
    /** Return the first forced move and the evidence from this constraint alone. */
    function deduceSingle(c, puzzle, revealed) {
        const k = c.unknown.length;
        if (k === 0)
            return null;
        if (c.need === 0 || c.need === k) {
            return makeDeduction(c.unknown[0], c.need ? 'blue' : 'black', c);
        }
        if (c.kind === 'plain' || k > 12)
            return null;
        // Enumerate valid combinations of size c.need from k unknown cells
        const alwaysBlue = new Uint8Array(k);
        const alwaysBlack = new Uint8Array(k);
        alwaysBlue.fill(1);
        alwaysBlack.fill(1);
        let solutions = 0;
        const assign = new Map();
        function dfs(idx, chosen) {
            if (chosen > c.need || chosen + (k - idx) < c.need)
                return;
            if (idx === k) {
                if (!constraintSatisfied(c, puzzle, revealed, assign))
                    return;
                solutions++;
                for (let i = 0; i < k; i++) {
                    if (assign.get(c.unknown[i]))
                        alwaysBlack[i] = 0;
                    else
                        alwaysBlue[i] = 0;
                }
                return;
            }
            const id = c.unknown[idx];
            assign.set(id, true);
            dfs(idx + 1, chosen + 1);
            assign.set(id, false);
            dfs(idx + 1, chosen);
        }
        dfs(0, 0);
        if (solutions > 0) {
            for (let i = 0; i < k; i++) {
                if (alwaysBlue[i] || alwaysBlack[i]) {
                    return makeDeduction(c.unknown[i], alwaysBlue[i] ? 'blue' : 'black', c, solutions);
                }
            }
        }
        return null;
    }
    function makeDeduction(cellId, action, c, placements = 0) {
        const count = countOf(c);
        return {
            cellId,
            action,
            source: c.source,
            reason: placements ? { kind: 'pattern', count, rule: c.kind, placements } : { kind: 'count', count },
            sourceCells: c.source === 'line' ? [] : [c.sourceId],
            sourceLines: c.source === 'line' ? [c.sourceId] : [],
        };
    }
    /**
     * Find one logically forced move from the current revealed state.
     * Returns null if no logical deduction is available (or puzzle is already solved).
     */
    function findDeduction(puzzle, topo, revealed) {
        const unknownAll = [];
        let knownBlueTotal = 0;
        for (const c of puzzle.cells) {
            if (revealed.has(c.id)) {
                if (c.isBlue)
                    knownBlueTotal++;
            }
            else {
                unknownAll.push(c.id);
            }
        }
        if (unknownAll.length === 0)
            return null;
        const remainingBlue = puzzle.totalBlue - knownBlueTotal;
        // 0. Global remaining blue check
        if (remainingBlue === 0 || remainingBlue === unknownAll.length) {
            return {
                cellId: unknownAll[0], action: remainingBlue ? 'blue' : 'black',
                source: 'remaining', sourceCells: [], sourceLines: [],
                reason: { kind: 'count', count: {
                        source: 'remaining', total: puzzle.totalBlue, known: knownBlueTotal, hidden: unknownAll.length,
                    } },
            };
        }
        const constraints = buildActiveConstraints(puzzle, topo, revealed);
        // 1. Single-constraint deductions (prefer neighbor -> line -> flower for clearest player hints)
        const order = { neighbor: 0, line: 1, flower: 2 };
        constraints.sort((a, b) => order[a.source] - order[b.source] || a.unknown.length - b.unknown.length);
        for (const c of constraints) {
            const forced = deduceSingle(c, puzzle, revealed);
            if (forced)
                return forced;
        }
        // 2. Pairwise subset / overlap difference between any two constraints (fast, handles large flowers)
        for (let i = 0; i < constraints.length; i++) {
            const a = constraints[i];
            const setA = new Set(a.unknown);
            for (let j = i + 1; j < constraints.length; j++) {
                const b = constraints[j];
                let sharedCount = 0;
                const onlyB = [];
                for (const id of b.unknown) {
                    if (setA.has(id))
                        sharedCount++;
                    else
                        onlyB.push(id);
                }
                if (sharedCount === 0)
                    continue;
                const setB = new Set(b.unknown);
                const onlyA = a.unknown.filter(id => !setB.has(id));
                const minShared = Math.max(0, a.need - onlyA.length, b.need - onlyB.length);
                const maxShared = Math.min(sharedCount, a.need, b.need);
                const sourceCells = [];
                const sourceLines = [];
                for (const x of [a, b]) {
                    if (x.source === 'line')
                        sourceLines.push(x.sourceId);
                    else
                        sourceCells.push(x.sourceId);
                }
                for (const [target, other, exclusive] of [[a, b, onlyA], [b, a, onlyB]]) {
                    if (!exclusive.length)
                        continue;
                    // Subtract bounds on shared blues from the target's remaining requirement.
                    const allBlue = target.need - maxShared === exclusive.length;
                    const allBlack = target.need - minShared === 0;
                    if (!allBlue && !allBlack)
                        continue;
                    return {
                        cellId: exclusive[0], action: allBlue ? 'blue' : 'black',
                        source: 'coupled', sourceCells, sourceLines,
                        reason: { kind: 'difference', target: countOf(target), other: countOf(other), shared: sharedCount },
                    };
                }
            }
        }
        // 3. Coupled component CSP backtracking (includes contiguity + remaining blue bounds)
        const varToCons = new Map();
        for (const c of constraints) {
            for (const id of c.unknown) {
                let list = varToCons.get(id);
                if (!list) {
                    list = [];
                    varToCons.set(id, list);
                }
                list.push(c);
            }
        }
        const visitedVars = new Set();
        const MAX_NODES = 6000;
        for (const startVar of varToCons.keys()) {
            if (visitedVars.has(startVar))
                continue;
            // BFS connected component
            const compVars = [];
            const compConsSet = new Set();
            const queue = [startVar];
            visitedVars.add(startVar);
            while (queue.length > 0) {
                const v = queue.shift();
                compVars.push(v);
                for (const c of varToCons.get(v)) {
                    if (!compConsSet.has(c)) {
                        compConsSet.add(c);
                        for (const u of c.unknown) {
                            if (!visitedVars.has(u)) {
                                visitedVars.add(u);
                                queue.push(u);
                            }
                        }
                    }
                }
            }
            if (compVars.length > 18)
                continue;
            const compCons = [...compConsSet];
            const outsideUnknown = unknownAll.length - compVars.length;
            const minCompBlue = Math.max(0, remainingBlue - outsideUnknown);
            const maxCompBlue = Math.min(compVars.length, remainingBlue);
            // Order variables by highest constraint degree
            compVars.sort((a, b) => (varToCons.get(b)?.length ?? 0) - (varToCons.get(a)?.length ?? 0));
            // Precompute remaining counts per constraint as we assign
            const conRemUnknown = compCons.map(c => c.unknown.length);
            const conBlueSoFar = compCons.map(() => 0);
            const varConsIdx = compVars.map(id => {
                const list = [];
                for (let ci = 0; ci < compCons.length; ci++) {
                    if (compCons[ci].unknown.includes(id))
                        list.push(ci);
                }
                return list;
            });
            const alwaysBlue = new Uint8Array(compVars.length);
            const alwaysBlack = new Uint8Array(compVars.length);
            alwaysBlue.fill(1);
            alwaysBlack.fill(1);
            const assign = new Map();
            let nodes = 0;
            let aborted = false;
            let solutions = 0;
            function search(idx, compBlues) {
                if (aborted)
                    return;
                if (++nodes > MAX_NODES) {
                    aborted = true;
                    return;
                }
                if (compBlues > maxCompBlue || compBlues + (compVars.length - idx) < minCompBlue)
                    return;
                if (idx === compVars.length) {
                    solutions++;
                    for (let i = 0; i < compVars.length; i++) {
                        if (assign.get(compVars[i]))
                            alwaysBlack[i] = 0;
                        else
                            alwaysBlue[i] = 0;
                    }
                    return;
                }
                const id = compVars[idx];
                const cList = varConsIdx[idx];
                for (const val of [true, false]) {
                    let ok = true;
                    assign.set(id, val);
                    for (const ci of cList) {
                        conRemUnknown[ci]--;
                        if (val)
                            conBlueSoFar[ci]++;
                        const c = compCons[ci];
                        if (conBlueSoFar[ci] > c.need || conBlueSoFar[ci] + conRemUnknown[ci] < c.need) {
                            ok = false;
                        }
                        else if (conRemUnknown[ci] === 0 && c.kind !== 'plain') {
                            if (!constraintSatisfied(c, puzzle, revealed, assign))
                                ok = false;
                        }
                    }
                    if (ok)
                        search(idx + 1, compBlues + (val ? 1 : 0));
                    for (const ci of cList) {
                        conRemUnknown[ci]++;
                        if (val)
                            conBlueSoFar[ci]--;
                    }
                    assign.delete(id);
                    if (aborted)
                        return;
                }
            }
            search(0, 0);
            if (!aborted && solutions > 0) {
                const sourceCells = [];
                const sourceLines = [];
                for (const c of compCons) {
                    if (c.source === 'line')
                        sourceLines.push(c.sourceId);
                    else
                        sourceCells.push(c.sourceId);
                }
                for (let i = 0; i < compVars.length; i++) {
                    if (!alwaysBlue[i] && !alwaysBlack[i])
                        continue;
                    return {
                        cellId: compVars[i], action: alwaysBlue[i] ? 'blue' : 'black',
                        source: 'coupled', sourceCells, sourceLines,
                        reason: {
                            kind: 'component', constraints: compCons.length, hidden: compVars.length,
                            min: minCompBlue, max: maxCompBlue, placements: solutions,
                        },
                    };
                }
            }
        }
        return null;
    }
    Hexcells.findDeduction = findDeduction;
    /** Validate both the suggested action and the target before certifying a generated board. */
    function solveFromStart(puzzle, topo) {
        const revealed = new Set(puzzle.cells.filter(c => c.initial).map(c => c.id));
        let coupledSteps = 0;
        while (revealed.size < puzzle.cells.length) {
            const step = findDeduction(puzzle, topo, revealed);
            if (!step || revealed.has(step.cellId) || (step.action === 'blue') !== puzzle.cells[step.cellId]?.isBlue)
                break;
            if (step.source === 'coupled')
                coupledSteps++;
            revealed.add(step.cellId);
        }
        return { revealed, coupledSteps };
    }
    /** Run logical solver to completion from initial state. Returns whether 100% solved without guessing. */
    function solveLogical(puzzle, topo) {
        const { revealed, coupledSteps } = solveFromStart(puzzle, topo ?? buildTopology(puzzle.cells));
        return {
            solved: revealed.size === puzzle.cells.length,
            revealedCount: revealed.size,
            coupledSteps,
        };
    }
    Hexcells.solveLogical = solveLogical;
    // ---- Shape Templates & Puzzle Generator ----
    function hexGrid(radius, filter) {
        const out = [];
        for (let q = -radius; q <= radius; q++) {
            for (let r = -radius; r <= radius; r++) {
                const s = -q - r;
                if (Math.abs(s) > radius)
                    continue;
                if (!filter || filter(q, r, s))
                    out.push({ q, r });
            }
        }
        return out;
    }
    function pickShape(difficulty, rng) {
        if (difficulty === 'easy') {
            const variants = [
                // Classic radius-2 full hexagon (19 cells)
                () => hexGrid(2),
                // Radius-2 with center hole + 6 wings (24 cells)
                () => hexGrid(3, (q, r, s) => {
                    const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                    if (d === 0)
                        return false;
                    if (d <= 2)
                        return true;
                    return q === 0 || r === 0 || s === 0;
                }),
                // Compact diamond (21 cells)
                () => hexGrid(3, (q, r, s) => Math.abs(q) <= 2 && Math.abs(r) <= 2 && Math.abs(s) <= 3 && !(Math.abs(q) === 2 && Math.abs(r) === 2)),
            ];
            return variants[Math.floor(rng() * variants.length)]();
        }
        if (difficulty === 'medium') {
            const variants = [
                // Radius-3 full hexagon (37 cells)
                () => hexGrid(3),
                // Radius-3 ring with hollow center (30 cells)
                () => hexGrid(3, (q, r, s) => Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) >= 2 || (q === 0 && r === 0)),
                // Symmetric twin-petal / butterfly (33 cells)
                () => hexGrid(3, (q, r, s) => !(q === 0 && Math.abs(r) >= 2) && !(Math.abs(s) === 3 && Math.abs(q) === 3)),
                // 6-pointed star (37 cells)
                () => hexGrid(4, (q, r, s) => {
                    const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                    if (d <= 2)
                        return true;
                    return (Math.abs(q) <= 1 || Math.abs(r) <= 1 || Math.abs(s) <= 1) && d <= 3;
                }),
            ];
            return variants[Math.floor(rng() * variants.length)]();
        }
        // Hard: larger intricate shapes (46–61 cells)
        const variants = [
            // Radius-4 full hexagon (61 cells) with symmetric cutouts -> ~49 cells
            () => hexGrid(4, (q, r, s) => {
                const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                if (d === 4 && (Math.abs(q) === 4 || Math.abs(r) === 4 || Math.abs(s) === 4))
                    return false;
                if (d === 2 && (q === 0 || r === 0 || s === 0))
                    return false;
                return true;
            }),
            // Radius-4 grand ring + core (49 cells)
            () => hexGrid(4, (q, r, s) => {
                const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                return d !== 2 || (q === 0 || r === 0);
            }),
            // Wide honeycomb (53 cells)
            () => hexGrid(4, (q, r, s) => Math.abs(q) <= 3 && Math.abs(r) <= 3 && Math.abs(s) <= 4 && !(q === 0 && r === 0)),
        ];
        return variants[Math.floor(rng() * variants.length)]();
    }
    function extractCandidateLines(coords, topo) {
        const out = [];
        for (let dir = 0; dir <= 2; dir = (dir + 1)) {
            const dv = Hexcells.LINE_DIRS[dir];
            // Group cells by their line key
            const groups = new Map();
            for (let id = 0; id < coords.length; id++) {
                const c = coords[id];
                let lineKey;
                let t;
                if (dir === 0) {
                    lineKey = c.q;
                    t = c.r;
                }
                else if (dir === 1) {
                    lineKey = c.r;
                    t = c.q;
                }
                else {
                    lineKey = -c.q - c.r;
                    t = c.r;
                }
                let arr = groups.get(lineKey);
                if (!arr) {
                    arr = [];
                    groups.set(lineKey, arr);
                }
                arr.push({ id, t });
            }
            for (const arr of groups.values()) {
                if (arr.length < 3)
                    continue;
                arr.sort((a, b) => a.t - b.t);
                const first = coords[arr[0].id];
                const minT = arr[0].t;
                const anchorQ = first.q - dv.q;
                const anchorR = first.r - dv.r;
                // Skip if anchor collides with an existing cell (shouldn't happen since minT is smallest)
                if (topo.byCoord.has(coordKey(anchorQ, anchorR)))
                    continue;
                out.push({
                    dir,
                    q: anchorQ,
                    r: anchorR,
                    cells: arr.map(x => x.id),
                    steps: arr.map(x => x.t - minT),
                });
            }
        }
        return out;
    }
    function shuffle(arr, rng) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
        }
        return arr;
    }
    /**
     * Deterministically generate a 100% logically solvable (no-guess) Hexcells puzzle.
     */
    function generate(difficulty, rawSeed) {
        const seed = normalizeSeed(rawSeed ?? randomSeed());
        const rng = makeRng(difficulty + ':' + seed);
        const coords = pickShape(difficulty, rng);
        const topo = buildTopology(coords);
        const n = coords.length;
        // Assign blue cells (~44%–49% density)
        const density = difficulty === 'easy' ? 0.44 : difficulty === 'medium' ? 0.47 : 0.49;
        const targetBlue = Math.max(4, Math.min(n - 5, Math.round(n * density)));
        const order = shuffle(Array.from({ length: n }, (_, i) => i), rng);
        const isBlue = new Array(n).fill(false);
        for (let i = 0; i < targetBlue; i++)
            isBlue[order[i]] = true;
        // Precompute true neighbor counts & contiguity
        const nbCount = new Array(n).fill(0);
        const nbSpecial = new Array(n).fill('plain');
        for (let i = 0; i < n; i++) {
            const slots = [];
            for (const nb of topo.neighbors[i]) {
                if (isBlue[nb.id])
                    slots.push(nb.slot);
            }
            nbCount[i] = slots.length;
            if (slots.length >= 2 && slots.length <= 5) {
                nbSpecial[i] = isRingContiguous(slots) ? 'contiguous' : 'separated';
            }
        }
        // Precompute true flower counts
        const flCount = new Array(n).fill(0);
        for (let i = 0; i < n; i++) {
            let cnt = 0;
            for (const id of topo.flowers[i])
                if (isBlue[id])
                    cnt++;
            flCount[i] = cnt;
        }
        // Precompute candidate lines
        const allCandLines = extractCandidateLines(coords, topo);
        const candLineInfo = allCandLines.map((cl, idx) => {
            const blueSteps = [];
            for (let i = 0; i < cl.cells.length; i++) {
                if (isBlue[cl.cells[i]])
                    blueSteps.push(cl.steps[i]);
            }
            const count = blueSteps.length;
            let special = 'plain';
            if (count >= 2 && count < cl.cells.length) {
                special = isLineContiguous(blueSteps) ? 'contiguous' : 'separated';
            }
            return { ...cl, idx, count, special };
        });
        // Mutable clue configuration that we refine until logically solvable
        const showNbClue = new Array(n).fill(true);
        const nbKind = new Array(n).fill('plain');
        const showFlower = new Array(n).fill(false);
        const initial = new Array(n).fill(false);
        const activeLines = new Map();
        // Style by difficulty
        const useContigChance = difficulty === 'easy' ? 0.15 : difficulty === 'medium' ? 0.48 : 0.65;
        const hideBlackChance = difficulty === 'easy' ? 0.0 : difficulty === 'medium' ? 0.08 : 0.18;
        const flowerChance = difficulty === 'easy' ? 0.0 : difficulty === 'medium' ? 0.22 : 0.34;
        for (let i = 0; i < n; i++) {
            if (!isBlue[i]) {
                if (nbSpecial[i] !== 'plain' && rng() < useContigChance) {
                    nbKind[i] = nbSpecial[i];
                }
                if (nbCount[i] > 0 && rng() < hideBlackChance) {
                    showNbClue[i] = false;
                }
            }
            else {
                if (rng() < flowerChance)
                    showFlower[i] = true;
            }
        }
        // Initial revealed black cells (prefer 0-count or low-count black cells spread around)
        const blackIds = Array.from({ length: n }, (_, i) => i).filter(i => !isBlue[i]);
        const zeroBlacks = shuffle(blackIds.filter(i => nbCount[i] === 0), rng);
        const otherBlacks = shuffle(blackIds.filter(i => nbCount[i] > 0), rng);
        const startCount = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 3 : 4;
        const pickedStarts = [...zeroBlacks, ...otherBlacks].slice(0, startCount);
        for (const id of pickedStarts) {
            initial[id] = true;
            showNbClue[id] = true;
        }
        // Initial line clues (avoid overlapping anchors)
        const usedAnchors = new Set();
        const initialLineTarget = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 5 : 7;
        const shuffledLines = shuffle([...candLineInfo], rng);
        for (const cl of shuffledLines) {
            if (activeLines.size >= initialLineTarget)
                break;
            if (cl.count === 0)
                continue;
            const aKey = coordKey(cl.q, cl.r);
            if (usedAnchors.has(aKey))
                continue;
            usedAnchors.add(aKey);
            const kind = cl.special !== 'plain' && rng() < useContigChance ? cl.special : 'plain';
            activeLines.set(cl.idx, kind);
        }
        function buildPuzzle() {
            const cells = coords.map((c, id) => ({
                id,
                q: c.q,
                r: c.r,
                isBlue: isBlue[id],
                neighborClue: !isBlue[id] && showNbClue[id]
                    ? { count: nbCount[id], kind: nbKind[id] }
                    : null,
                flowerClue: isBlue[id] && showFlower[id] ? flCount[id] : null,
                initial: initial[id],
            }));
            const lines = [];
            let lineId = 0;
            for (const [idx, kind] of activeLines.entries()) {
                const cl = candLineInfo[idx];
                lines.push({
                    id: lineId++,
                    dir: cl.dir,
                    q: cl.q,
                    r: cl.r,
                    count: cl.count,
                    kind,
                    cells: cl.cells,
                    steps: cl.steps,
                });
            }
            return { difficulty, seed, cells, lines, totalBlue: targetBlue };
        }
        // Iteratively solve & patch any logical dead-end until 100% no-guess solvable
        for (let iter = 0; iter < n + 20; iter++) {
            const puzzle = buildPuzzle();
            const { revealed } = solveFromStart(puzzle, topo);
            if (revealed.size === n) {
                return puzzle;
            }
            // Stuck! Patch the frontier with the least intrusive clue upgrade:
            let patched = false;
            // (a) Restore a hidden black clue on an already-revealed frontier black cell
            for (const id of revealed) {
                if (!isBlue[id] && !showNbClue[id]) {
                    const hasHiddenNb = topo.neighbors[id].some(nb => !revealed.has(nb.id));
                    if (hasHiddenNb) {
                        showNbClue[id] = true;
                        patched = true;
                        break;
                    }
                }
            }
            if (patched)
                continue;
            // (b) Upgrade a frontier revealed black cell's clue to contiguous/separated
            if (difficulty !== 'easy') {
                for (const id of revealed) {
                    if (!isBlue[id] && showNbClue[id] && nbKind[id] === 'plain' && nbSpecial[id] !== 'plain') {
                        const hasHiddenNb = topo.neighbors[id].some(nb => !revealed.has(nb.id));
                        if (hasHiddenNb) {
                            nbKind[id] = nbSpecial[id];
                            patched = true;
                            break;
                        }
                    }
                }
                if (patched)
                    continue;
            }
            // (c) Enable a flower clue on a revealed blue cell touching hidden cells
            if (difficulty !== 'easy') {
                for (const id of revealed) {
                    if (isBlue[id] && !showFlower[id]) {
                        const hasHiddenFl = topo.flowers[id].some(fid => !revealed.has(fid));
                        if (hasHiddenFl) {
                            showFlower[id] = true;
                            patched = true;
                            break;
                        }
                    }
                }
                if (patched)
                    continue;
            }
            // (d) Add a new line clue intersecting remaining hidden cells
            for (const cl of shuffledLines) {
                if (activeLines.has(cl.idx))
                    continue;
                const aKey = coordKey(cl.q, cl.r);
                if (usedAnchors.has(aKey))
                    continue;
                const hiddenOnLine = cl.cells.filter(id => !revealed.has(id)).length;
                if (hiddenOnLine > 0 && hiddenOnLine <= 5) {
                    usedAnchors.add(aKey);
                    activeLines.set(cl.idx, cl.special !== 'plain' && difficulty !== 'easy' ? cl.special : 'plain');
                    patched = true;
                    break;
                }
            }
            if (patched)
                continue;
            // (e) Reveal one unrevealed black cell (or blue cell if only blues remain) as an initial clue
            const hiddenBlacks = Array.from({ length: n }, (_, i) => i).filter(i => !revealed.has(i) && !isBlue[i]);
            if (hiddenBlacks.length > 0) {
                const pick = hiddenBlacks[Math.floor(rng() * hiddenBlacks.length)];
                initial[pick] = true;
                showNbClue[pick] = true;
            }
            else {
                const hiddenBlues = Array.from({ length: n }, (_, i) => i).filter(i => !revealed.has(i));
                if (hiddenBlues.length > 0) {
                    const pick = hiddenBlues[0];
                    initial[pick] = true;
                }
            }
        }
        return buildPuzzle();
    }
    Hexcells.generate = generate;
    // ---- Interactive Game Session ----
    class Game {
        puzzle;
        topo;
        revealed;
        dimmedLines;
        dimmedCells;
        mistakes = 0;
        hintsUsed = 0;
        lastWrongCell = -1;
        constructor(difficulty = 'easy', seed) {
            this.puzzle = generate(difficulty, seed);
            this.topo = buildTopology(this.puzzle.cells);
            this.revealed = new Set();
            this.dimmedLines = new Set();
            this.dimmedCells = new Set();
            for (const c of this.puzzle.cells) {
                if (c.initial)
                    this.revealed.add(c.id);
            }
        }
        get remainingBlue() {
            let found = 0;
            for (const id of this.revealed) {
                if (this.puzzle.cells[id].isBlue)
                    found++;
            }
            return this.puzzle.totalBlue - found;
        }
        get remainingCells() {
            return this.puzzle.cells.length - this.revealed.size;
        }
        get progressCount() {
            let initialCount = 0;
            for (const c of this.puzzle.cells)
                if (c.initial)
                    initialCount++;
            return Math.max(0, this.revealed.size - initialCount);
        }
        get progressTotal() {
            let initialCount = 0;
            for (const c of this.puzzle.cells)
                if (c.initial)
                    initialCount++;
            return Math.max(1, this.puzzle.cells.length - initialCount);
        }
        get won() {
            return this.revealed.size === this.puzzle.cells.length;
        }
        get started() {
            let initialCount = 0;
            for (const c of this.puzzle.cells)
                if (c.initial)
                    initialCount++;
            return this.revealed.size > initialCount || this.mistakes > 0;
        }
        stateOf(id) {
            if (!this.revealed.has(id))
                return 'hidden';
            return this.puzzle.cells[id].isBlue ? 'blue' : 'black';
        }
        /**
         * Player acts on a hidden cell: mark as 'blue' or clear as 'black'.
         * Returns 'ok' | 'wrong' | 'noop'.
         */
        act(id, action) {
            if (this.won)
                return 'noop';
            const cell = this.puzzle.cells[id];
            if (!cell || this.revealed.has(id))
                return 'noop';
            const correct = action === 'blue' ? cell.isBlue : !cell.isBlue;
            if (correct) {
                this.revealed.add(id);
                this.lastWrongCell = -1;
                return 'ok';
            }
            this.mistakes++;
            this.lastWrongCell = id;
            return 'wrong';
        }
        /** Check whether a revealed black clue cell or blue flower cell has all its target cells revealed. */
        isCellClueComplete(id) {
            const cell = this.puzzle.cells[id];
            if (!cell || !this.revealed.has(id))
                return false;
            if (!cell.isBlue && cell.neighborClue) {
                return this.topo.neighbors[id].every(nb => this.revealed.has(nb.id));
            }
            if (cell.isBlue && cell.flowerClue !== null) {
                return this.topo.flowers[id].every(fid => this.revealed.has(fid));
            }
            return false;
        }
        isLineComplete(lineId) {
            const line = this.puzzle.lines[lineId];
            if (!line)
                return false;
            return line.cells.every(id => this.revealed.has(id));
        }
        /**
         * Cascade-reveal remaining unrevealed black cells belonging to any active clue
         * (revealed neighbor clue, revealed flower clue, line clue, or remaining blue total)
         * whose blue count has already been fully satisfied.
         * Returns newly revealed cell IDs in wave order.
         */
        autoRevealSatisfied() {
            const opened = [];
            const open = (id) => {
                if (this.revealed.has(id))
                    return;
                this.revealed.add(id);
                opened.push(id);
            };
            while (!this.won) {
                // Use just visible counts, as for a manual hint. Each wave may reveal new clues.
                if (this.remainingBlue === 0) {
                    for (const cell of this.puzzle.cells)
                        open(cell.id);
                    break;
                }
                const before = opened.length;
                for (const c of buildActiveConstraints(this.puzzle, this.topo, this.revealed)) {
                    if (c.need === 0)
                        c.unknown.forEach(open);
                }
                if (opened.length === before)
                    break;
            }
            return opened;
        }
        toggleDimLine(lineId) {
            if (this.dimmedLines.has(lineId))
                this.dimmedLines.delete(lineId);
            else
                this.dimmedLines.add(lineId);
        }
        toggleDimCell(cellId) {
            if (!this.revealed.has(cellId))
                return;
            if (this.dimmedCells.has(cellId))
                this.dimmedCells.delete(cellId);
            else
                this.dimmedCells.add(cellId);
        }
        hint() {
            if (this.won)
                return null;
            const d = findDeduction(this.puzzle, this.topo, this.revealed);
            if (d)
                this.hintsUsed++;
            return d;
        }
        reset() {
            this.revealed.clear();
            this.dimmedLines.clear();
            this.dimmedCells.clear();
            for (const c of this.puzzle.cells) {
                if (c.initial)
                    this.revealed.add(c.id);
            }
            this.mistakes = 0;
            this.hintsUsed = 0;
            this.lastWrongCell = -1;
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                revealed: [...this.revealed],
                dimmedLines: [...this.dimmedLines],
                dimmedCells: [...this.dimmedCells],
                mistakes: this.mistakes,
                hintsUsed: this.hintsUsed,
            };
        }
        static restore(raw) {
            if (!raw || typeof raw !== 'object')
                return null;
            const d = raw;
            if (d.v !== 1)
                return null;
            if (d.difficulty !== 'easy' && d.difficulty !== 'medium' && d.difficulty !== 'hard')
                return null;
            if (typeof d.seed !== 'string' || !d.seed)
                return null;
            if (!Array.isArray(d.revealed))
                return null;
            const game = new Game(d.difficulty, d.seed);
            const n = game.puzzle.cells.length;
            for (const id of d.revealed) {
                if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id >= n)
                    return null;
                game.revealed.add(id);
            }
            if (Array.isArray(d.dimmedLines)) {
                for (const id of d.dimmedLines) {
                    if (typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < game.puzzle.lines.length) {
                        game.dimmedLines.add(id);
                    }
                }
            }
            if (Array.isArray(d.dimmedCells)) {
                for (const id of d.dimmedCells) {
                    if (typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < n && game.revealed.has(id)) {
                        game.dimmedCells.add(id);
                    }
                }
            }
            if (typeof d.mistakes === 'number' && Number.isInteger(d.mistakes) && d.mistakes >= 0) {
                game.mistakes = d.mistakes;
            }
            if (typeof d.hintsUsed === 'number' && Number.isInteger(d.hintsUsed) && d.hintsUsed >= 0) {
                game.hintsUsed = d.hintsUsed;
            }
            return game;
        }
    }
    Hexcells.Game = Game;
})(Hexcells || (Hexcells = {}));

// --- src/hexcells-i18n.ts ---
"use strict";
const hexcellsText = {
    'zh-CN': {
        title: '六角扫雷',
        intro: '在六边形蜂巢中结合邻格、连续标记、花朵范围与整列线索，靠纯逻辑找出全部蓝色格。',
        blue: '标蓝',
        black: '清除',
        remaining: '剩余蓝格',
        mistakes: '失误',
        progress: '已完成',
        ready: '点击任意未翻开格开始推理',
        playing: '找出所有蓝色格',
        win: '完美通关！',
        winWithMistakes: '通关完成！（失误 {n} 次）',
        wrongMove: '判断有误，请重新核对周围线索',
        setup: '难度与种子',
        seed: '种子 Seed',
        randomSeed: '随机',
        zoom: '放大棋盘',
        fit: '显示全盘',
        settings: '六角扫雷设置',
        tapAction: '点击行为',
        tapHelp: '当前模式：左键{l}，右键{r}',
        autoReveal: '自动翻开已完成线索的剩余格',
        autoRevealHelp: '当某条线索范围内的蓝格全部找齐时，自动将其余未翻开的安全格翻开为黑色。',
        autoDim: '自动淡化已完成线索',
        autoDimHelp: '当某数字或整列线索范围内的所有格子都已揭晓时，自动淡化该线索。',
        animations: '动画效果',
        animHelp: '翻开、标蓝、失误提示与通关时播放过渡动画。',
        hint: '提示',
        reset: '重置本题',
        hintScopes: { neighbor: '相邻六格', flower: '花朵范围', line: '高亮直线', remaining: '全盘' },
        hintCount: '{scope}需要 {total} 个蓝格，已找到 {known} 个，还差 {math} 个。剩余 {hidden} 格{all}，所以目标格为{action}。',
        hintAllBlue: '必须全蓝才能凑齐',
        hintAllBlack: '都不能再有蓝格',
        hintPattern: '{scope}还需 {math} 个蓝格。蓝格必须{rule}，所以在 {hidden} 个未翻格中只剩 {placements} 种排法，每种都让目标格为{action}。',
        hintJoined: '连成一段',
        hintSplit: '分成至少两段',
        hintPair: '目标所在的{scope}还需 {math} 个蓝格，另一条线索还需 {other} 个。两者共有 {shared} 个未翻格。',
        hintUpper: '重叠处至多有 {bound} 个蓝格，余下 {exclusive} 格必须全蓝，所以目标格为{action}。',
        hintLower: '另一条线索独有 {outside} 格，因此重叠处至少有 {bound} 个蓝格，已满足前者，所以目标格为{action}。',
        hintComponent: '{constraints} 条高亮线索涉及 {hidden} 个未翻格。按全盘剩余数，其中可有 {range} 个蓝格。排除违反数量和连续性要求的排法后，剩下 {placements} 种，目标格均为{action}。',
        hintAuto: '相关线索或全盘所需蓝格已找齐，自动翻开了 {n} 个黑格。',
        actionBlue: '蓝色',
        actionBlack: '黑色（清除）',
        gameplayTitle: '规则与线索',
        controlsTitle: '操作方式',
        rules: '每个未翻开的橙色六边形要么是蓝色，要么是黑色。每局均可纯逻辑推理通关，无需猜测。',
        clueTypes: '普通数字 n 表示蓝色数量；{n} 表示这 n 个蓝格彼此连续相邻（中间无黑格或空洞）；-n- 表示它们不连续。蓝色格上的数字表示周围 2 格“花朵”范围内（不含自身）的蓝格数；边缘箭头数字表示整条直线（跨越空洞）上的蓝格数。',
        controls: '左键标蓝、右键清除（可在设置中切换点击行为）；按下后移出格子松开可取消。点击数字或整列线索可高亮范围，右键线索可手动淡化标记。滚轮缩放，同时按住左右键拖动棋盘；移动端支持双指捏合缩放。',
        keyControls: 'WASD 或方向键平移棋盘/切换焦点，E 放大、Q 缩小，H 提示，Enter 执行主操作，F 执行副操作，M 静音。',
        summary: '{cells} 格 · {blue} 个蓝格 · {lines} 条直线线索',
        board: '六角扫雷棋盘',
        hiddenCell: '未翻开格',
        blueCell: '蓝色格',
        blackCell: '黑色格',
        lineClue: '直线线索 {clue}',
        flowerClue: '花朵线索 {n}',
        tipNeighborPlain: '周围 6 格共有 {n} 个蓝格（已找到 {found}/{n}）· 点击高亮',
        tipNeighborContig: '周围 6 格共有 {n} 个蓝格，且彼此连续相邻（已找到 {found}/{n}）· 点击高亮',
        tipNeighborSep: '周围 6 格共有 {n} 个蓝格，且不连续（被黑格或空洞隔开，已找到 {found}/{n}）· 点击高亮',
        tipNeighborBlank: '无邻格数量线索（仅确认此格为黑色）',
        tipFlower: '2 格“花朵”范围内（不含自身）共有 {n} 个蓝格（已找到 {found}/{n}）· 点击高亮范围',
        tipLinePlain: '整条直线（含空洞）共有 {n} 个蓝格（已找到 {found}/{n}）· 点击高亮整列',
        tipLineContig: '整条直线共有 {n} 个蓝格，且彼此连续相邻、中间无空洞（已找到 {found}/{n}）· 点击高亮',
        tipLineSep: '整条直线共有 {n} 个蓝格，且不连续、至少被黑格或空洞隔开（已找到 {found}/{n}）· 点击高亮',
    },
    'zh-TW': {
        title: '六角踩地雷',
        intro: '在六邊形蜂巢中結合鄰格、連續標記、花朵範圍與整列線索，靠純邏輯找出全部藍色格。',
        blue: '標藍',
        black: '清除',
        remaining: '剩餘藍格',
        mistakes: '失誤',
        progress: '已完成',
        ready: '點擊任意未翻開格開始推理',
        playing: '找出所有藍色格',
        win: '完美通關！',
        winWithMistakes: '通關完成！（失誤 {n} 次）',
        wrongMove: '判斷有誤，請重新核對周圍線索',
        setup: '難度與種子',
        seed: '種子 Seed',
        randomSeed: '隨機',
        zoom: '放大棋盤',
        fit: '顯示全盤',
        settings: '六角踩地雷設定',
        tapAction: '點擊行為',
        tapHelp: '目前模式：左鍵{l}，右鍵{r}',
        autoReveal: '自動翻開已完成線索的剩餘格',
        autoRevealHelp: '當某條線索範圍內的藍格全部找齊時，自動將其餘未翻開的安全格翻開為黑色。',
        autoDim: '自動淡化已完成線索',
        autoDimHelp: '當某數字或整列線索範圍內的所有格子都已揭曉時，自動淡化該線索。',
        animations: '動畫效果',
        animHelp: '翻開、標藍、失誤提示與通關時播放過渡動畫。',
        hint: '提示',
        reset: '重置本題',
        hintScopes: { neighbor: '相鄰六格', flower: '花朵範圍', line: '高亮直線', remaining: '全盤' },
        hintCount: '{scope}需要 {total} 個藍格，已找到 {known} 個，還差 {math} 個。剩餘 {hidden} 格{all}，所以目標格為{action}。',
        hintAllBlue: '必須全藍才能湊齊',
        hintAllBlack: '都不能再有藍格',
        hintPattern: '{scope}還需 {math} 個藍格。藍格必須{rule}，所以在 {hidden} 個未翻格中只剩 {placements} 種排法，每種都讓目標格為{action}。',
        hintJoined: '連成一段',
        hintSplit: '分成至少兩段',
        hintPair: '目標所在的{scope}還需 {math} 個藍格，另一條線索還需 {other} 個。兩者共有 {shared} 個未翻格。',
        hintUpper: '重疊處至多有 {bound} 個藍格，餘下 {exclusive} 格必須全藍，所以目標格為{action}。',
        hintLower: '另一條線索獨有 {outside} 格，因此重疊處至少有 {bound} 個藍格，已滿足前者，所以目標格為{action}。',
        hintComponent: '{constraints} 條高亮線索涉及 {hidden} 個未翻格。按全盤剩餘數，其中可有 {range} 個藍格。排除違反數量和連續性要求的排法後，剩下 {placements} 種，目標格均為{action}。',
        hintAuto: '相關線索或全盤所需藍格已找齊，自動翻開了 {n} 個黑格。',
        actionBlue: '藍色',
        actionBlack: '黑色（清除）',
        gameplayTitle: '規則與線索',
        controlsTitle: '操作方式',
        rules: '每個未翻開的橙色六邊形要麼是藍色，要麼是黑色。每局均可純邏輯推理通關，無需猜測。',
        clueTypes: '普通數字 n 代表藍色數量；{n} 代表這 n 個藍格彼此連續相鄰（中間無黑格或空洞）；-n- 代表它們不連續。藍色格上的數字代表周圍 2 格「花朵」範圍內（不含自身）的藍格數；邊緣箭頭數字代表整條直線（跨越空洞）上的藍格數。',
        controls: '左鍵標藍、右鍵清除（可在設定中切換點擊行為）；按下後移出格子放開可取消。點擊數字或整列線索可高亮範圍，右鍵線索可手動淡化標記。滾輪縮放，同時按住左右鍵拖動棋盤；行動裝置支援雙指捏合縮放。',
        keyControls: 'WASD 或方向鍵平移棋盤／切換焦點，E 放大、Q 縮小，H 提示，Enter 執行主操作，F 執行副操作，M 靜音。',
        summary: '{cells} 格 · {blue} 個藍格 · {lines} 條直線線索',
        board: '六角踩地雷棋盤',
        hiddenCell: '未翻開格',
        blueCell: '藍色格',
        blackCell: '黑色格',
        lineClue: '直線線索 {clue}',
        flowerClue: '花朵線索 {n}',
        tipNeighborPlain: '周圍 6 格共有 {n} 個藍格（已找到 {found}/{n}）· 點擊高亮',
        tipNeighborContig: '周圍 6 格共有 {n} 個藍格，且彼此連續相鄰（已找到 {found}/{n}）· 點擊高亮',
        tipNeighborSep: '周圍 6 格共有 {n} 個藍格，且不連續（被黑格或空洞隔開，已找到 {found}/{n}）· 點擊高亮',
        tipNeighborBlank: '無鄰格數量線索（僅確認此格為黑色）',
        tipFlower: '2 格「花朵」範圍內（不含自身）共有 {n} 個藍格（已找到 {found}/{n}）· 點擊高亮範圍',
        tipLinePlain: '整條直線（含空洞）共有 {n} 個藍格（已找到 {found}/{n}）· 點擊高亮整列',
        tipLineContig: '整條直線共有 {n} 個藍格，且彼此連續相鄰、中間無空洞（已找到 {found}/{n}）· 點擊高亮',
        tipLineSep: '整條直線共有 {n} 個藍格，且不連續、至少被黑格或空洞隔開（已找到 {found}/{n}）· 點擊高亮',
    },
    en: {
        title: 'Hexcells',
        intro: 'Deduce every blue hexagon using neighbor counts, contiguity clues, flower areas and line totals. Pure logic, no guessing.',
        blue: 'Blue',
        black: 'Clear',
        remaining: 'Blue left',
        mistakes: 'Mistakes',
        progress: 'Solved',
        ready: 'Click any orange hex to start',
        playing: 'Find all blue hexes',
        win: 'Flawless clear!',
        winWithMistakes: 'Puzzle cleared! ({n} mistakes)',
        wrongMove: 'Incorrect move — double-check nearby clues',
        setup: 'Difficulty & seed',
        seed: 'Seed',
        randomSeed: 'Shuffle',
        zoom: 'Zoom in',
        fit: 'Fit board',
        settings: 'Hexcells settings',
        tapAction: 'Click / tap action',
        tapHelp: 'Current mode: left-click {l}, right-click {r}',
        autoReveal: 'Auto-clear satisfied clues',
        autoRevealHelp: 'Automatically clear remaining covered hexes once all blue hexes in a clue have been found.',
        autoDim: 'Auto-dim completed clues',
        autoDimHelp: 'Automatically fade a clue once every hex in its region or line has been revealed.',
        animations: 'Animations',
        animHelp: 'Play transitions when revealing hexes, making mistakes, or completing a board.',
        hint: 'Hint',
        reset: 'Reset',
        hintScopes: { neighbor: 'neighbor clue', flower: 'flower', line: 'line', remaining: 'board' },
        hintCount: 'The {scope} needs {total} blues and {known} are visible. That leaves {math} blues for {hidden} covered hexes. {all} The target is {action}.',
        hintAllBlue: 'Every one is needed.',
        hintAllBlack: 'No more blues can fit.',
        hintPattern: 'The {scope} still needs {math} blues among {hidden} covered hexes. Blues must {rule}. Of the {placements} valid arrangements, all make the target {action}.',
        hintJoined: 'form one unbroken group',
        hintSplit: 'form at least two separate groups',
        hintPair: 'The {scope} containing the target needs {math} more blues. The other clue needs {other}. They share {shared} covered hexes. ',
        hintUpper: 'At most {bound} blues fit in the overlap. All {exclusive} hexes outside it in the first clue must be blue, so the target is {action}.',
        hintLower: 'The other clue has just {outside} hexes outside the overlap, so at least {bound} blues must be shared. That satisfies the first clue, leaving the target {action}.',
        hintComponent: 'The {constraints} highlighted clues cover {hidden} hidden hexes. The board total allows {range} blues here. Checking counts and grouping leaves {placements} valid arrangements, all with the target {action}.',
        hintAuto: 'All required blues were found locally or across the board. Black hexes cleared automatically: {n}.',
        actionBlue: 'Blue',
        actionBlack: 'Black (Clear)',
        gameplayTitle: 'Rules & Clues',
        controlsTitle: 'Controls',
        rules: 'Each orange hexagon is either Blue or Black. Every puzzle is 100% solvable by pure deduction without guessing.',
        clueTypes: 'A number n counts blue hexes; {n} means those n blue hexes are contiguous (no black hexes or gaps between them); -n- means they are not contiguous. Numbers on blue hexes count blue hexes within 2 steps ("flower", excluding itself). Edge clues count blue hexes along the entire line across gaps.',
        controls: 'Left-click marks Blue, right-click Clears (customizable in Settings). Moving off a hex before releasing cancels the click. Click any clue to highlight its region; right-click clues to dim them. Scroll wheel zooms, hold left + right buttons to drag; pinch to zoom on touch screens.',
        keyControls: 'WASD or arrows pan / move focus, E zooms in, Q zooms out, H hint, Enter primary action, F alternate action, M mute.',
        summary: '{cells} hexes · {blue} blue · {lines} line clues',
        board: 'Hexcells board',
        hiddenCell: 'Hidden hex',
        blueCell: 'Blue hex',
        blackCell: 'Black hex',
        lineClue: 'Line clue {clue}',
        flowerClue: 'Flower clue {n}',
        tipNeighborPlain: '{n} blue hexes among adjacent neighbors ({found}/{n} found) · Click to highlight',
        tipNeighborContig: '{n} contiguous blue neighbors with no gaps between them ({found}/{n} found) · Click to highlight',
        tipNeighborSep: '{n} non-contiguous blue neighbors separated by black/empty space ({found}/{n} found) · Click to highlight',
        tipNeighborBlank: 'No neighbor count clue (confirmed black hex)',
        tipFlower: '{n} blue hexes within 2-step flower radius (excluding itself; {found}/{n} found) · Click to highlight',
        tipLinePlain: '{n} blue hexes along this line across gaps ({found}/{n} found) · Click to highlight',
        tipLineContig: '{n} contiguous blue hexes along this line with no gaps ({found}/{n} found) · Click to highlight',
        tipLineSep: '{n} non-contiguous blue hexes along this line ({found}/{n} found) · Click to highlight',
    },
    ja: {
        title: 'ヘックスセルズ',
        intro: '六角形の盤面で隣接数・連続記号・花範囲・列ヒントを組み合わせて、推理だけで青いマスをすべて見つけよう。',
        blue: '青にする',
        black: '消す',
        remaining: '残りの青',
        mistakes: 'ミス',
        progress: '進捗',
        ready: 'オレンジのマスをクリックして開始',
        playing: '青いマスをすべて探そう',
        win: 'パーフェクトクリア！',
        winWithMistakes: 'クリア！（ミス {n} 回）',
        wrongMove: '間違いです。周囲のヒントを確認してください',
        setup: '難易度とシード',
        seed: 'シード値',
        randomSeed: 'ランダム',
        zoom: '拡大する',
        fit: '全体を表示',
        settings: 'ヘックスセルズ設定',
        tapAction: 'クリック・タップ操作',
        tapHelp: '現在のモード：左クリックで{l}、右クリックで{r}',
        autoReveal: '完了したヒントの残りマスを自動で開く',
        autoRevealHelp: 'ヒント内の青マスがすべて見つかったとき、残りの未開放マスを自動で黒（安全）として開きます。',
        autoDim: '完了したヒントを自動で薄くする',
        autoDimHelp: '範囲内や列上のマスがすべて開いたヒントを自動的に薄く表示します。',
        animations: 'アニメーション',
        animHelp: '開放・ミス・クリア時にアニメーションを再生します。',
        hint: 'ヒント',
        reset: 'リセット',
        hintScopes: { neighbor: '隣接範囲', flower: '花の範囲', line: '強調した列', remaining: '盤面全体' },
        hintCount: '{scope}に必要な青 {total} 個のうち {known} 個が判明し、残りは {math} 個です。未開放の {hidden} マスは{all}。したがって対象は{action}です。',
        hintAllBlue: 'すべて青でなければ足りません',
        hintAllBlack: 'どれも青にできません',
        hintPattern: '{scope}の未開放 {hidden} マスにあと {math} 個の青が必要です。青は{rule}ので、条件を満たす並べ方は {placements} 通りで、対象は必ず{action}です。',
        hintJoined: 'ひと続きになる',
        hintSplit: '二つ以上に分かれる',
        hintPair: '対象を含む{scope}にはあと {math} 個、もう一方にはあと {other} 個の青が必要です。共通の未開放マスは {shared} 個です。',
        hintUpper: '重なる部分の青は最大 {bound} 個です。それ以外の {exclusive} マスはすべて青が必要なので、対象は{action}です。',
        hintLower: 'もう一方で重ならないマスは {outside} 個なので、共通部分に少なくとも {bound} 個の青が必要です。これで前者は足りるため、対象は{action}です。',
        hintComponent: '強調した {constraints} 個のヒントには未開放マスが {hidden} 個あります。全体の残数から青は {range} 個の範囲です。個数と連続性を満たす {placements} 通りの並べ方では、対象は必ず{action}です。',
        hintAuto: '該当するヒントか盤面全体に必要な青が揃ったので、黒を {n} マス自動で開きました。',
        actionBlue: '青',
        actionBlack: '黒（消す）',
        gameplayTitle: 'ルールとヒント',
        controlsTitle: '操作方法',
        rules: 'オレンジの六角形は青または黒です。どの盤面も運に頼らず純粋な論理だけでクリアできます。',
        clueTypes: '通常の数字 n は青の数、{n} はその青マスが隙間なく連続していること、-n- は連続していないことを示します。青マスの数字は周囲 2 マス（花範囲・自身を除く）内の青の数、外側の数字は空白を挟んだ列全体の青の数です。',
        controls: '左クリックで青、右クリックで消します（設定で変更可能）。押したまま別のマスへ動かして離すとキャンセルされます。ヒントをクリックすると範囲を強調表示、右クリックで薄くマークできます。ホイールで拡大縮小、左右同時ドラッグで移動、モバイルはピンチ対応です。',
        keyControls: 'WASD または矢印キーで移動、E で拡大、Q で縮小、H でヒント、Enter で主操作、F で副操作、M で消音します。',
        summary: '{cells} マス · 青 {blue} 個 · 列ヒント {lines} 本',
        board: 'ヘックスセルズ盤面',
        hiddenCell: '未開放マス',
        blueCell: '青マス',
        blackCell: '黒マス',
        lineClue: '列ヒント {clue}',
        flowerClue: '花ヒント {n}',
        tipNeighborPlain: '周囲 6 マスに青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipNeighborContig: '周囲 6 マスに連続する青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipNeighborSep: '周囲 6 マスに不連続な青が {n} 個（隙間あり・発見済み {found}/{n}）· クリックで強調',
        tipNeighborBlank: '隣接数のヒントなし（黒マス確定）',
        tipFlower: '周囲 2 マス（花範囲・自身を除く）に青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipLinePlain: 'この列全体（空白を含む）に青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipLineContig: 'この列に隙間なく連続する青が {n} 個（発見済み {found}/{n}）· クリックで強調',
        tipLineSep: 'この列に不連続な青が {n} 個（黒または空白で分断・発見済み {found}/{n}）· クリックで強調',
    },
};
function explainHexcellsHint(d, locale) {
    const h = hexcellsText[locale];
    const r = d.reason;
    const action = d.action === 'blue' ? h.actionBlue : h.actionBlack;
    const format = (template, data) => template.replace(/\{(\w+)\}/g, (_, key) => key === 'action' ? action : String(data[key]));
    const math = (c) => `${c.total} − ${c.known} = ${c.total - c.known}`;
    if (r.kind === 'component') {
        const range = r.min === r.max ? String(r.min) : `${r.min}–${r.max}`;
        return format(h.hintComponent, { ...r, range });
    }
    if (r.kind === 'difference') {
        const a = r.target;
        const b = r.other;
        const outside = b.hidden - r.shared;
        const otherNeed = b.total - b.known;
        const prefix = format(h.hintPair, {
            scope: h.hintScopes[a.source], math: math(a), other: math(b), shared: r.shared,
        });
        return prefix + (d.action === 'blue'
            ? format(h.hintUpper, { bound: Math.min(r.shared, otherNeed), exclusive: a.hidden - r.shared })
            : format(h.hintLower, { outside, bound: otherNeed - outside }));
    }
    const info = { ...r.count, scope: h.hintScopes[r.count.source], math: math(r.count) };
    if (r.kind === 'pattern') {
        const rule = r.rule === 'contiguous' ? h.hintJoined : h.hintSplit;
        return format(h.hintPattern, { ...info, rule, placements: r.placements });
    }
    return format(h.hintCount, { ...info, all: d.action === 'blue' ? h.hintAllBlue : h.hintAllBlack });
}

// --- src/hexcells-ui.ts ---
"use strict";
function hexcellsGame() {
    const key = 'hexcells.v1';
    const prefsKey = 'hexcells.prefs.v1';
    const BASE_R = 24;
    const DRAW_R = 22.0;
    const MARGIN = 14;
    const SQRT3 = Math.sqrt(3);
    const root = get('#hexcells');
    const board = get('#hexBoard');
    const viewport = get('#hexWindow');
    const canvas = get('#hexCanvas');
    const ctx = canvas.getContext('2d');
    const timer = get('#hexcells time');
    const text = () => hexcellsText[document.documentElement.lang];
    const saved = read(key);
    const savedPrefs = read(prefsKey);
    let tapBlack = isObject(savedPrefs) && typeof savedPrefs.tapBlack === 'boolean'
        ? savedPrefs.tapBlack : (isObject(savedPrefs) && savedPrefs.swapButtons === true);
    let autoReveal = !isObject(savedPrefs) || savedPrefs.autoReveal !== false;
    let autoDim = !isObject(savedPrefs) || savedPrefs.autoDim !== false;
    let animations = !isObject(savedPrefs) || savedPrefs.animations !== false;
    const savePrefs = () => save(prefsKey, { tapBlack, autoReveal, autoDim, animations });
    const isMobileUI = () => window.matchMedia('(pointer: coarse), (max-width: 860px)').matches;
    const isDesktopLayout = () => window.matchMedia('(min-width: 861px)').matches;
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Hexcells.Game.restore(savedObj.game) : null;
    let game = restored ?? new Hexcells.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let last = performance.now();
    let modeBlack = tapBlack;
    let zoom = 1;
    let paused = false;
    const overlay = get('#hexOverlay');
    const outcomeEl = get('#hexOutcome');
    const tooltip = get('#hexTooltip');
    const paper = get('#hexcells .paper');
    // Interactive highlight, hover & animation state
    let activeNeighborCell = -1;
    let activeFlowerCell = -1;
    let activeLineId = -1;
    let activeHint = null;
    let autoOpened = 0;
    let hoverKind = '';
    let hoverId = -1;
    let focusCell = 0;
    let wrongFlashCell = -1;
    let wrongFlashStart = 0;
    const revealAnims = new Map();
    let introAnimStart = 0;
    let winAnimStart = 0;
    let winOrigin = 0;
    let highlightAnimStart = 0;
    let entered = false;
    let rafId = 0;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const animEnabled = () => animations && !reducedMotion?.matches;
    // Mouse & touch gesture state (mirrors mines-ui.ts)
    let suppressClickUntil = 0;
    let suppressMouseUntil = 0;
    let downKind = '';
    let downId = -1;
    let downButton = -1;
    let leftDown = false;
    let rightDown = false;
    let bothDragging = false;
    let dragX = 0;
    let dragY = 0;
    let geomKey = '';
    let cellCenters = [];
    let lineGeoms = [];
    let bounds = { minX: 0, minY: 0, width: 320, height: 320 };
    let currentScale = 1;
    const resumable = () => !game.won && game.started;
    function persist() {
        save(key, { game: game.toJSON(), elapsed, resumable: resumable() });
    }
    function showTime() {
        const seconds = Math.floor(elapsed / 1000);
        timer.textContent = [Math.floor(seconds / 60), seconds % 60]
            .map(n => String(n).padStart(2, '0')).join(':');
    }
    function tick() {
        const now = performance.now();
        if (game.started && !game.won && !paused && !root.hidden && !document.hidden && !dialog.open) {
            elapsed += now - last;
            showTime();
        }
        last = now;
    }
    window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', () => {
        last = performance.now();
        if (!root.hidden)
            persist();
    });
    window.addEventListener('pagehide', () => { if (!root.hidden)
        persist(); });
    // ---- Geometry & Coordinate Mapping ----
    function ensureGeometry() {
        const puzzle = game.puzzle;
        const pKey = puzzle.difficulty + ':' + puzzle.seed;
        if (geomKey === pKey)
            return;
        geomKey = pKey;
        cellCenters = [];
        lineGeoms = [];
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const c of puzzle.cells) {
            const p = Hexcells.axialToPixel(c.q, c.r, BASE_R);
            cellCenters.push(p);
            if (p.x - BASE_R < minX)
                minX = p.x - BASE_R;
            if (p.x + BASE_R > maxX)
                maxX = p.x + BASE_R;
            if (p.y - BASE_R < minY)
                minY = p.y - BASE_R;
            if (p.y + BASE_R > maxY)
                maxY = p.y + BASE_R;
        }
        for (const line of puzzle.lines) {
            const p = Hexcells.axialToPixel(line.q, line.r, BASE_R);
            const first = cellCenters[line.cells[0]];
            const lx = first.x + (p.x - first.x) * 0.84;
            const ly = first.y + (p.y - first.y) * 0.84;
            const angle = Math.atan2(first.y - ly, first.x - lx);
            lineGeoms.push({ id: line.id, x: lx, y: ly, angle });
            const pad = 20;
            if (lx - pad < minX)
                minX = lx - pad;
            if (lx + pad > maxX)
                maxX = lx + pad;
            if (ly - pad < minY)
                minY = ly - pad;
            if (ly + pad > maxY)
                maxY = ly + pad;
        }
        bounds = {
            minX: minX - MARGIN,
            minY: minY - MARGIN,
            width: Math.max(120, maxX - minX + MARGIN * 2),
            height: Math.max(120, maxY - minY + MARGIN * 2),
        };
    }
    function computeScale() {
        ensureGeometry();
        if (isDesktopLayout()) {
            return zoom;
        }
        const vw = viewport.clientWidth || 320;
        const vh = viewport.clientHeight || 320;
        const fit = Math.min(1, vw / bounds.width, vh / bounds.height);
        return fit * zoom;
    }
    function syncCanvasSize() {
        ensureGeometry();
        currentScale = computeScale();
        const cssW = Math.max(1, Math.round(bounds.width * currentScale));
        const cssH = Math.max(1, Math.round(bounds.height * currentScale));
        board.style.width = cssW + 'px';
        board.style.height = cssH + 'px';
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        const pxW = Math.max(1, Math.round(cssW * dpr));
        const pxH = Math.max(1, Math.round(cssH * dpr));
        if (canvas.width !== pxW || canvas.height !== pxH) {
            canvas.width = pxW;
            canvas.height = pxH;
        }
    }
    function hitTestClient(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0)
            return { kind: '', id: -1 };
        const wx = ((clientX - rect.left) / rect.width) * bounds.width + bounds.minX;
        const wy = ((clientY - rect.top) / rect.height) * bounds.height + bounds.minY;
        // 1. Check line clues first (small circular hit targets outside cells)
        for (const lg of lineGeoms) {
            const dx = wx - lg.x;
            const dy = wy - lg.y;
            if (dx * dx + dy * dy <= 18 * 18) {
                return { kind: 'line', id: lg.id };
            }
        }
        // 2. Exact flat-top hexagon hit test
        const halfH = (SQRT3 / 2) * DRAW_R;
        for (let i = 0; i < cellCenters.length; i++) {
            const c = cellCenters[i];
            const dx = Math.abs(wx - c.x);
            const dy = Math.abs(wy - c.y);
            if (dy <= halfH && dx <= DRAW_R && dx + dy / SQRT3 <= DRAW_R) {
                return { kind: 'cell', id: i };
            }
        }
        return { kind: '', id: -1 };
    }
    // ---- High-DPI Canvas Renderer ----
    function hexPath(cx, cy, r) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i;
            const x = cx + r * Math.cos(a);
            const y = cy + r * Math.sin(a);
            if (i === 0)
                ctx.moveTo(x, y);
            else
                ctx.lineTo(x, y);
        }
        ctx.closePath();
    }
    function scheduleDraw() {
        if (rafId)
            return;
        rafId = requestAnimationFrame(now => {
            rafId = 0;
            draw(now);
        });
    }
    function draw(now = performance.now()) {
        if (root.hidden)
            return;
        syncCanvasSize();
        const dpr = canvas.width / Math.max(1, board.offsetWidth || bounds.width * currentScale);
        const s = dpr * currentScale;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(s, 0, 0, s, -bounds.minX * s, -bounds.minY * s);
        const cs = getComputedStyle(root);
        const bodyCs = getComputedStyle(document.body);
        const colOrange = cs.getPropertyValue('--hex-orange').trim() || '#f0a524';
        const colOrangeHover = cs.getPropertyValue('--hex-orange-hover').trim() || '#f7b944';
        const colOrangeStroke = cs.getPropertyValue('--hex-orange-stroke').trim() || '#c78110';
        const colBlue = cs.getPropertyValue('--hex-blue').trim() || '#189ee6';
        const colBlueStroke = cs.getPropertyValue('--hex-blue-stroke').trim() || '#0d7bb8';
        const colBlack = cs.getPropertyValue('--hex-black').trim() || '#34434b';
        const colBlackStroke = cs.getPropertyValue('--hex-black-stroke').trim() || '#243036';
        const colInk = bodyCs.getPropertyValue('--ink').trim() || '#1b2c28';
        const colMuted = bodyCs.getPropertyValue('--muted').trim() || '#5c706a';
        const colAccent = bodyCs.getPropertyValue('--accent').trim() || '#18765f';
        const colRed = bodyCs.getPropertyValue('--red').trim() || '#d14343';
        const puzzle = game.puzzle;
        const useAnim = animEnabled();
        let needsMoreFrames = false;
        // Expire wrong flash after 600ms
        const wrongAge = wrongFlashCell >= 0 ? now - wrongFlashStart : Infinity;
        if (wrongFlashCell >= 0 && wrongAge >= 600) {
            wrongFlashCell = -1;
            updateMessage();
        }
        else if (wrongFlashCell >= 0) {
            needsMoreFrames = true;
        }
        // Subtle whole-board recoil on mistake
        let boardShakeX = 0;
        if (useAnim && wrongFlashCell >= 0 && wrongAge < 220) {
            const decay = 1 - wrongAge / 220;
            boardShakeX = Math.sin((wrongAge / 220) * Math.PI * 3) * 2.2 * decay;
            needsMoreFrames = true;
        }
        if (boardShakeX) {
            ctx.translate(boardShakeX, 0);
        }
        // Highlight sets
        const regionSet = new Set();
        if (activeNeighborCell >= 0) {
            for (const nb of game.topo.neighbors[activeNeighborCell])
                regionSet.add(nb.id);
        }
        if (activeFlowerCell >= 0) {
            for (const id of game.topo.flowers[activeFlowerCell])
                regionSet.add(id);
        }
        if (activeLineId >= 0) {
            const line = puzzle.lines[activeLineId];
            if (line)
                for (const id of line.cells)
                    regionSet.add(id);
        }
        const hintSourceCells = new Set(activeHint?.sourceCells ?? []);
        const hintSourceLines = new Set(activeHint?.sourceLines ?? []);
        // Highlight fade-in factor
        let hlAlpha = 1;
        if (useAnim && (activeNeighborCell >= 0 || activeFlowerCell >= 0 || activeLineId >= 0) && highlightAnimStart > 0) {
            const dt = now - highlightAnimStart;
            if (dt < 180) {
                hlAlpha = dt / 180;
                needsMoreFrames = true;
            }
        }
        // 1. Line guide rays behind cells
        const guideLines = [];
        if (activeLineId >= 0)
            guideLines.push(activeLineId);
        for (const lid of hintSourceLines) {
            if (!guideLines.includes(lid))
                guideLines.push(lid);
        }
        if (guideLines.length > 0) {
            ctx.save();
            ctx.strokeStyle = colBlue;
            ctx.globalAlpha = 0.24 * hlAlpha;
            ctx.lineWidth = 12;
            ctx.lineCap = 'round';
            for (const lid of guideLines) {
                const line = puzzle.lines[lid];
                if (!line || line.cells.length === 0)
                    continue;
                const p0 = cellCenters[line.cells[0]];
                const p1 = cellCenters[line.cells[line.cells.length - 1]];
                const px = p0.x + (p1.x - p0.x) * (0.25 + 0.75 * hlAlpha);
                const py = p0.y + (p1.y - p0.y) * (0.25 + 0.75 * hlAlpha);
                ctx.beginPath();
                ctx.moveTo(p0.x, p0.y);
                ctx.lineTo(px, py);
                ctx.stroke();
            }
            ctx.restore();
        }
        // Collect post-cell ripple effects so they render cleanly above neighbors
        const ripples = [];
        // 2. Draw hex cells
        ctx.lineJoin = 'round';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const winOriginCell = puzzle.cells[winOrigin] ?? puzzle.cells[0];
        let introActive = false;
        let winActive = false;
        for (const c of puzzle.cells) {
            const p = cellCenters[c.id];
            const state = game.stateOf(c.id);
            const isDimmed = game.dimmedCells.has(c.id) || (autoDim && game.isCellClueComplete(c.id));
            const isHovered = hoverKind === 'cell' && hoverId === c.id;
            const isWrong = wrongFlashCell === c.id;
            let scaleCell = 1;
            let cellAlpha = 1;
            let offsetX = 0;
            let flashAlpha = 0;
            // Board intro wave
            if (useAnim && introAnimStart > 0) {
                const dist = Hexcells.hexDist(c, { q: 0, r: 0 });
                const delay = dist * 34 + (c.id % 5) * 8;
                const dt = now - introAnimStart - delay;
                if (dt < 0) {
                    scaleCell = 0.01;
                    cellAlpha = 0;
                    introActive = true;
                    needsMoreFrames = true;
                }
                else if (dt < 240) {
                    const k = dt / 240;
                    // Ease-out back
                    const inv = 1 - k;
                    scaleCell = 1 - inv * inv * inv * 0.42 + Math.sin(k * Math.PI) * 0.05;
                    cellAlpha = Math.min(1, k * 1.4);
                    introActive = true;
                    needsMoreFrames = true;
                }
            }
            // Per-cell reveal pop + ripple + subtle white sheen
            const rev = revealAnims.get(c.id);
            if (rev) {
                const dt = now - rev.start;
                if (!useAnim || dt >= 340) {
                    revealAnims.delete(c.id);
                }
                else if (dt < 0) {
                    needsMoreFrames = true;
                }
                else {
                    if (dt < 220) {
                        const k = dt / 220;
                        scaleCell *= k < 0.55
                            ? 0.78 + (k / 0.55) * 0.29
                            : 1.07 - ((k - 0.55) / 0.45) * 0.07;
                        flashAlpha = (1 - k) * (rev.kind === 'blue' ? 0.36 : 0.18);
                    }
                    ripples.push({
                        x: p.x,
                        y: p.y,
                        progress: dt / 340,
                        color: rev.kind === 'blue' ? colBlue : colBlackStroke,
                        maxGrow: rev.kind === 'blue' ? 11 : 7,
                    });
                    needsMoreFrames = true;
                }
            }
            // Wrong cell damped shake
            if (useAnim && isWrong && wrongAge < 300) {
                const decay = 1 - wrongAge / 300;
                offsetX = Math.sin((wrongAge / 300) * Math.PI * 5) * 4.5 * decay;
            }
            // Win cascade wave radiating from final clicked cell
            if (useAnim && winAnimStart > 0 && winOriginCell) {
                const dist = Hexcells.hexDist(c, winOriginCell);
                const delay = dist * 55;
                const dt = now - winAnimStart - delay;
                if (dt < 0) {
                    winActive = true;
                    needsMoreFrames = true;
                }
                else if (dt < 440) {
                    const k = dt / 440;
                    scaleCell *= 1 + Math.sin(k * Math.PI) * (c.isBlue ? 0.13 : 0.06);
                    if (c.isBlue) {
                        flashAlpha = Math.max(flashAlpha, Math.sin(k * Math.PI) * 0.35);
                        if (dt < 380) {
                            ripples.push({
                                x: p.x,
                                y: p.y,
                                progress: dt / 380,
                                color: colBlue,
                                maxGrow: 10,
                            });
                        }
                    }
                    winActive = true;
                    needsMoreFrames = true;
                }
            }
            let fill = colOrange;
            let stroke = colOrangeStroke;
            const lineW = 1.9;
            if (state === 'hidden') {
                fill = isHovered ? colOrangeHover : colOrange;
                stroke = colOrangeStroke;
            }
            else if (state === 'blue') {
                fill = colBlue;
                stroke = colBlueStroke;
            }
            else {
                fill = colBlack;
                stroke = colBlackStroke;
            }
            ctx.save();
            ctx.globalAlpha = cellAlpha;
            ctx.translate(p.x + offsetX, p.y);
            if (scaleCell !== 1)
                ctx.scale(scaleCell, scaleCell);
            hexPath(0, 0, DRAW_R);
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.lineWidth = lineW;
            ctx.strokeStyle = stroke;
            ctx.stroke();
            // Smooth red overlay on mistake (fades out gracefully)
            if (isWrong) {
                const redAlpha = Math.max(0, 1 - wrongAge / 600);
                ctx.save();
                ctx.globalAlpha = cellAlpha * redAlpha;
                hexPath(0, 0, DRAW_R);
                ctx.fillStyle = colRed;
                ctx.fill();
                ctx.lineWidth = 2.4;
                ctx.strokeStyle = '#a7281e';
                ctx.stroke();
                ctx.restore();
            }
            // Brief specular sheen on reveal / win
            if (flashAlpha > 0.01) {
                ctx.save();
                ctx.globalAlpha = cellAlpha * flashAlpha;
                hexPath(0, 0, DRAW_R - 0.5);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.restore();
            }
            // Highlight overlays
            if (isHovered && state !== 'hidden' && ((state === 'black' && c.neighborClue) || (state === 'blue' && c.flowerClue !== null))) {
                ctx.save();
                ctx.globalAlpha = cellAlpha * 0.65;
                hexPath(0, 0, DRAW_R - 1);
                ctx.lineWidth = 2.4;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
                ctx.restore();
            }
            if (regionSet.has(c.id)) {
                ctx.save();
                ctx.globalAlpha = cellAlpha * hlAlpha;
                hexPath(0, 0, DRAW_R - 1.2);
                ctx.lineWidth = 2.6;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
                ctx.restore();
            }
            if (activeFlowerCell === c.id || activeNeighborCell === c.id) {
                hexPath(0, 0, DRAW_R - 1);
                ctx.lineWidth = 3;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
            }
            if (hintSourceCells.has(c.id)) {
                hexPath(0, 0, DRAW_R - 1);
                ctx.lineWidth = 3.2;
                ctx.strokeStyle = colAccent;
                ctx.stroke();
            }
            if (activeHint && activeHint.cellId === c.id) {
                const pulse = useAnim ? 0.5 + 0.5 * Math.sin(now * 0.0065) : 1;
                if (useAnim)
                    needsMoreFrames = true;
                hexPath(0, 0, DRAW_R - 0.8);
                ctx.lineWidth = 3.2 + pulse * 1.1;
                ctx.strokeStyle = activeHint.action === 'blue' ? colBlue : colInk;
                ctx.stroke();
                // Outer breathing pulse ring
                if (useAnim) {
                    ctx.save();
                    ctx.globalAlpha = (1 - pulse) * 0.55;
                    hexPath(0, 0, DRAW_R + 1.5 + pulse * 5.5);
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = activeHint.action === 'blue' ? colBlue : colAccent;
                    ctx.stroke();
                    ctx.restore();
                }
            }
            // Flower ring & cell clue text
            if (state === 'blue' && c.flowerClue !== null) {
                ctx.save();
                ctx.globalAlpha = isDimmed ? 0.28 : 0.55;
                ctx.setLineDash([3, 2.5]);
                hexPath(0, 0, DRAW_R - 4.4);
                ctx.lineWidth = 1.4;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
                ctx.restore();
                ctx.save();
                ctx.globalAlpha = isDimmed ? 0.34 : 1;
                ctx.fillStyle = '#ffffff';
                ctx.font = '700 14.5px "Segoe UI", system-ui, sans-serif';
                ctx.fillText(String(c.flowerClue), 0, 0.5);
                ctx.restore();
            }
            else if (state === 'black') {
                ctx.save();
                if (c.neighborClue) {
                    const labelTxt = Hexcells.formatClue(c.neighborClue.count, c.neighborClue.kind);
                    ctx.globalAlpha = isDimmed ? 0.32 : 1;
                    ctx.fillStyle = '#ffffff';
                    ctx.font = (c.neighborClue.kind !== 'plain' ? '700 12.5px' : '700 14.5px') + ' "Segoe UI", system-ui, sans-serif';
                    ctx.fillText(labelTxt, 0, 0.5);
                }
                else {
                    ctx.globalAlpha = 0.28;
                    ctx.fillStyle = '#ffffff';
                    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
                    ctx.fillText('?', 0, 0.5);
                }
                ctx.restore();
            }
            ctx.restore();
        }
        // 3. Draw expanding hex ripples on top of cells
        if (ripples.length > 0) {
            ctx.save();
            for (const rp of ripples) {
                const ease = 1 - Math.pow(1 - rp.progress, 2);
                ctx.globalAlpha = (1 - rp.progress) * 0.65;
                ctx.lineWidth = Math.max(0.8, 2.6 * (1 - rp.progress));
                ctx.strokeStyle = rp.color;
                hexPath(rp.x, rp.y, DRAW_R + ease * rp.maxGrow);
                ctx.stroke();
            }
            ctx.restore();
        }
        // 4. Draw edge line clues
        for (let i = 0; i < puzzle.lines.length; i++) {
            const line = puzzle.lines[i];
            const lg = lineGeoms[i];
            const isDimmed = game.dimmedLines.has(line.id) || (autoDim && game.isLineComplete(line.id));
            const isActive = activeLineId === line.id || hintSourceLines.has(line.id);
            const isHovered = hoverKind === 'line' && hoverId === line.id;
            ctx.save();
            ctx.globalAlpha = isDimmed ? 0.28 : 1;
            const clueColor = isActive ? colBlue : isHovered ? colAccent : colInk;
            const arrowColor = isActive ? colBlue : isHovered ? colAccent : colMuted;
            // Direction arrow
            const ax = lg.x + Math.cos(lg.angle) * 13.5;
            const ay = lg.y + Math.sin(lg.angle) * 13.5;
            const tipX = ax + Math.cos(lg.angle) * 4.2;
            const tipY = ay + Math.sin(lg.angle) * 4.2;
            const baseX = ax - Math.cos(lg.angle) * 2.4;
            const baseY = ay - Math.sin(lg.angle) * 2.4;
            const px = -Math.sin(lg.angle) * 3.6;
            const py = Math.cos(lg.angle) * 3.6;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(baseX + px, baseY + py);
            ctx.lineTo(baseX - px, baseY - py);
            ctx.closePath();
            ctx.fillStyle = arrowColor;
            ctx.fill();
            // Line clue text
            ctx.fillStyle = clueColor;
            ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
            ctx.fillText(Hexcells.formatClue(line.count, line.kind), lg.x, lg.y + 0.5);
            ctx.restore();
        }
        if (introAnimStart > 0 && !introActive)
            introAnimStart = 0;
        if (winAnimStart > 0 && !winActive)
            winAnimStart = 0;
        if (needsMoreFrames)
            scheduleDraw();
    }
    // ---- Hover Tooltip for Clues ----
    function hideTooltip() {
        tooltip.hidden = true;
    }
    function clueTooltipText(kind, id) {
        if (id < 0 || !kind)
            return '';
        const h = text();
        const fill = (tpl, n, found) => tpl.replace(/\{n\}/g, String(n)).replace(/\{found\}/g, String(found));
        if (kind === 'line') {
            const line = game.puzzle.lines[id];
            if (!line)
                return '';
            let found = 0;
            for (const cid of line.cells) {
                if (game.revealed.has(cid) && game.puzzle.cells[cid].isBlue)
                    found++;
            }
            const tpl = line.kind === 'contiguous' ? h.tipLineContig
                : line.kind === 'separated' ? h.tipLineSep
                    : h.tipLinePlain;
            return fill(tpl, line.count, found);
        }
        const cell = game.puzzle.cells[id];
        if (!cell || !game.revealed.has(id))
            return '';
        if (cell.isBlue) {
            if (cell.flowerClue === null)
                return '';
            let found = 0;
            for (const fid of game.topo.flowers[id]) {
                if (game.revealed.has(fid) && game.puzzle.cells[fid].isBlue)
                    found++;
            }
            return fill(h.tipFlower, cell.flowerClue, found);
        }
        if (!cell.neighborClue)
            return h.tipNeighborBlank;
        let found = 0;
        for (const nb of game.topo.neighbors[id]) {
            if (game.revealed.has(nb.id) && game.puzzle.cells[nb.id].isBlue)
                found++;
        }
        const tpl = cell.neighborClue.kind === 'contiguous' ? h.tipNeighborContig
            : cell.neighborClue.kind === 'separated' ? h.tipNeighborSep
                : h.tipNeighborPlain;
        return fill(tpl, cell.neighborClue.count, found);
    }
    function updateTooltip(clientX, clientY) {
        if (root.hidden || dialog.open || paused || bothDragging || isMobileUI()) {
            hideTooltip();
            return;
        }
        const msg = clueTooltipText(hoverKind, hoverId);
        if (!msg) {
            hideTooltip();
            return;
        }
        tooltip.textContent = msg;
        tooltip.hidden = false;
        const pRect = paper.getBoundingClientRect();
        const rawX = clientX - pRect.left;
        const rawY = clientY - pRect.top;
        const tipW = tooltip.offsetWidth || 220;
        const tipH = tooltip.offsetHeight || 40;
        const pad = 12;
        const clampedX = Math.max(tipW / 2 + pad, Math.min(pRect.width - tipW / 2 - pad, rawX));
        const placeBelow = rawY - tipH - 18 < 6;
        tooltip.classList.toggle('below', placeBelow);
        tooltip.style.left = clampedX.toFixed(1) + 'px';
        tooltip.style.top = (placeBelow ? rawY + 18 : rawY - 14).toFixed(1) + 'px';
    }
    // ---- Player Actions ----
    function clearFeedback() {
        activeHint = null;
        autoOpened = 0;
        wrongFlashCell = -1;
    }
    function actOnCell(id, asBlack) {
        if (paused) {
            setPaused(false);
            return;
        }
        if (game.won || dialog.open)
            return;
        tick();
        focusCell = id;
        const cell = game.puzzle.cells[id];
        if (!cell)
            return;
        if (game.revealed.has(id)) {
            if (asBlack) {
                if ((!cell.isBlue && cell.neighborClue) || (cell.isBlue && cell.flowerClue !== null)) {
                    game.toggleDimCell(id);
                    tone(320);
                    scheduleDraw();
                    persist();
                }
            }
            else if (cell.isBlue && cell.flowerClue !== null) {
                activeNeighborCell = -1;
                activeLineId = -1;
                activeFlowerCell = activeFlowerCell === id ? -1 : id;
                highlightAnimStart = performance.now();
                tone(440);
                scheduleDraw();
            }
            else if (!cell.isBlue && cell.neighborClue) {
                activeFlowerCell = -1;
                activeLineId = -1;
                activeNeighborCell = activeNeighborCell === id ? -1 : id;
                highlightAnimStart = performance.now();
                tone(440);
                scheduleDraw();
            }
            return;
        }
        clearFeedback();
        const prevWon = game.won;
        const res = game.act(id, asBlack ? 'black' : 'blue');
        if (res === 'ok') {
            const now = performance.now();
            const extraOpened = autoReveal ? game.autoRevealSatisfied() : [];
            autoOpened = extraOpened.length;
            if (animEnabled()) {
                revealAnims.set(id, { start: now, kind: asBlack ? 'black' : 'blue' });
                for (let i = 0; i < extraOpened.length; i++) {
                    revealAnims.set(extraOpened[i], { start: now + (i + 1) * 28, kind: 'black' });
                }
                if (!prevWon && game.won) {
                    winAnimStart = now;
                    winOrigin = id;
                }
            }
            if (game.won) {
                activeNeighborCell = -1;
                activeFlowerCell = -1;
                activeLineId = -1;
                tone(660);
                tone(880, 0.13);
            }
            else {
                tone(asBlack ? 420 : 560);
            }
        }
        else if (res === 'wrong') {
            wrongFlashCell = id;
            wrongFlashStart = performance.now();
            tone(160);
        }
        render();
        persist();
    }
    function actOnLine(lineId, secondary) {
        if (paused) {
            setPaused(false);
            return;
        }
        if (dialog.open)
            return;
        const line = game.puzzle.lines[lineId];
        if (!line)
            return;
        if (secondary) {
            game.toggleDimLine(lineId);
            tone(320);
            scheduleDraw();
            persist();
        }
        else {
            activeNeighborCell = -1;
            activeFlowerCell = -1;
            activeLineId = activeLineId === lineId ? -1 : lineId;
            highlightAnimStart = performance.now();
            tone(440);
            scheduleDraw();
        }
    }
    // ---- Mouse & Touch Controls (mirrors mines-ui.ts) ----
    let panX = 0;
    let panY = 0;
    function applyPanTransform() {
        board.style.transform = panX || panY ? `translate(${panX}px, ${panY}px)` : '';
    }
    function clampBoardPan() {
        const vpW = viewport.clientWidth;
        const vpH = viewport.clientHeight;
        const bW = board.offsetWidth;
        const bH = board.offsetHeight;
        if (!vpW || !vpH || !bW || !bH)
            return;
        const keepX = Math.min(72, Math.min(bW, vpW) * 0.25);
        const keepY = Math.min(72, Math.min(bH, vpH) * 0.25);
        const baseLeft = board.offsetLeft - viewport.scrollLeft;
        const baseTop = board.offsetTop - viewport.scrollTop;
        const minPanX = keepX - bW - baseLeft;
        const maxPanX = vpW - keepX - baseLeft;
        const minPanY = keepY - bH - baseTop;
        const maxPanY = vpH - keepY - baseTop;
        panX = Math.max(minPanX, Math.min(maxPanX, panX));
        panY = Math.max(minPanY, Math.min(maxPanY, panY));
        applyPanTransform();
    }
    function panBy(dx, dy) {
        const prevSL = viewport.scrollLeft;
        const prevST = viewport.scrollTop;
        if (dx !== 0 && panX === 0)
            viewport.scrollLeft = prevSL - dx;
        if (dy !== 0 && panY === 0)
            viewport.scrollTop = prevST - dy;
        const consumedX = prevSL - viewport.scrollLeft;
        const consumedY = prevST - viewport.scrollTop;
        const remX = dx - consumedX;
        const remY = dy - consumedY;
        if (remX !== 0 || remY !== 0) {
            panX += remX;
            panY += remY;
            clampBoardPan();
        }
        scheduleDraw();
    }
    function resetMouseState() {
        leftDown = rightDown = bothDragging = false;
        downKind = '';
        downId = downButton = -1;
        viewport.classList.remove('dragging');
    }
    root.oncontextmenu = event => event.preventDefault();
    viewport.addEventListener('mousedown', event => {
        if (paused) {
            event.preventDefault();
            setPaused(false);
            suppressClickUntil = performance.now() + 200;
            return;
        }
        if (performance.now() < suppressMouseUntil)
            return;
        if (event.button === 0)
            leftDown = true;
        else if (event.button === 2)
            rightDown = true;
        else if (event.button === 1) {
            bothDragging = true;
            downKind = '';
            downId = downButton = -1;
            dragX = event.clientX;
            dragY = event.clientY;
            viewport.classList.add('dragging');
            event.preventDefault();
            return;
        }
        else
            return;
        if (leftDown && rightDown) {
            bothDragging = true;
            downKind = '';
            downId = downButton = -1;
            dragX = event.clientX;
            dragY = event.clientY;
            viewport.classList.add('dragging');
            event.preventDefault();
            return;
        }
        if (!bothDragging) {
            const hit = hitTestClient(event.clientX, event.clientY);
            downKind = hit.kind;
            downId = hit.id;
            downButton = event.button;
        }
    });
    window.addEventListener('mousemove', event => {
        if (bothDragging) {
            hideTooltip();
            if ((event.buttons & 3) !== 3 && (event.buttons & 4) === 0) {
                bothDragging = false;
                viewport.classList.remove('dragging');
                return;
            }
            panBy(event.clientX - dragX, event.clientY - dragY);
            dragX = event.clientX;
            dragY = event.clientY;
            return;
        }
        if (root.hidden || dialog.open)
            return;
        const hit = event.target === canvas ? hitTestClient(event.clientX, event.clientY) : { kind: '', id: -1 };
        if (hit.kind !== hoverKind || hit.id !== hoverId) {
            hoverKind = hit.kind;
            hoverId = hit.id;
            const clickable = hit.kind === 'line' || (hit.kind === 'cell' && (!game.revealed.has(hit.id) ||
                (game.puzzle.cells[hit.id].isBlue && game.puzzle.cells[hit.id].flowerClue !== null) ||
                (!game.puzzle.cells[hit.id].isBlue && game.puzzle.cells[hit.id].neighborClue !== null)));
            canvas.style.cursor = clickable ? 'pointer' : 'default';
            scheduleDraw();
        }
        updateTooltip(event.clientX, event.clientY);
    });
    canvas.addEventListener('mouseleave', () => {
        hideTooltip();
        if (hoverId >= 0) {
            hoverKind = '';
            hoverId = -1;
            canvas.style.cursor = 'default';
            scheduleDraw();
        }
    });
    window.addEventListener('mouseup', event => {
        if (performance.now() < suppressMouseUntil)
            return;
        if (event.button !== 0 && event.button !== 2)
            return;
        const wasDragging = bothDragging;
        const pressedKind = downKind;
        const pressedId = downId;
        const pressedButton = downButton;
        if (event.button === 0)
            leftDown = false;
        else
            rightDown = false;
        downKind = '';
        downId = downButton = -1;
        viewport.classList.remove('dragging');
        if (wasDragging) {
            suppressClickUntil = performance.now() + 120;
            if (!leftDown && !rightDown)
                bothDragging = false;
            return;
        }
        if (pressedId >= 0 && pressedButton === event.button) {
            suppressClickUntil = performance.now() + 120;
            const nowHit = hitTestClient(event.clientX, event.clientY);
            if (nowHit.kind === pressedKind && nowHit.id === pressedId) {
                if (pressedKind === 'cell') {
                    const isRight = pressedButton === 2;
                    const cell = game.puzzle.cells[pressedId];
                    if (cell && game.revealed.has(pressedId)) {
                        actOnCell(pressedId, isRight);
                    }
                    else {
                        const asBlack = isRight ? !tapBlack : modeBlack;
                        actOnCell(pressedId, asBlack);
                    }
                }
                else if (pressedKind === 'line') {
                    actOnLine(pressedId, pressedButton === 2);
                }
            }
        }
        else if (pressedId < 0 && event.target === canvas && (activeNeighborCell >= 0 || activeFlowerCell >= 0 || activeLineId >= 0)) {
            activeNeighborCell = -1;
            activeFlowerCell = -1;
            activeLineId = -1;
            scheduleDraw();
        }
    });
    // Tap/click fallback for touch screens
    canvas.addEventListener('click', event => {
        if (performance.now() < suppressClickUntil)
            return;
        const hit = hitTestClient(event.clientX, event.clientY);
        if (hit.kind === 'cell') {
            const cell = game.puzzle.cells[hit.id];
            if (cell && game.revealed.has(hit.id))
                actOnCell(hit.id, false);
            else
                actOnCell(hit.id, modeBlack);
        }
        else if (hit.kind === 'line') {
            actOnLine(hit.id, false);
        }
        else if (activeNeighborCell >= 0 || activeFlowerCell >= 0 || activeLineId >= 0) {
            activeNeighborCell = -1;
            activeFlowerCell = -1;
            activeLineId = -1;
            scheduleDraw();
        }
    });
    // ---- Keyboard Pan & Controls (mirrors mines-ui.ts) ----
    const heldDirs = new Set();
    let panFrame = 0;
    let panLast = 0;
    function stopPan() {
        heldDirs.clear();
        if (panFrame) {
            cancelAnimationFrame(panFrame);
            panFrame = 0;
        }
    }
    function stepPan(now) {
        if (!heldDirs.size || root.hidden || dialog.open) {
            stopPan();
            return;
        }
        const dt = Math.min(0.05, (now - panLast) / 1000);
        panLast = now;
        const dx = (heldDirs.has('right') ? 1 : 0) - (heldDirs.has('left') ? 1 : 0);
        const dy = (heldDirs.has('down') ? 1 : 0) - (heldDirs.has('up') ? 1 : 0);
        const speed = 560;
        if (dx || dy)
            panBy(-dx * speed * dt, -dy * speed * dt);
        panFrame = requestAnimationFrame(stepPan);
    }
    function moveFocus(dir) {
        if (!cellCenters.length)
            return;
        const cur = cellCenters[focusCell] ?? cellCenters[0];
        const vx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
        const vy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
        let best = -1;
        let bestScore = Infinity;
        for (let i = 0; i < cellCenters.length; i++) {
            if (i === focusCell)
                continue;
            const p = cellCenters[i];
            const dx = p.x - cur.x;
            const dy = p.y - cur.y;
            const proj = dx * vx + dy * vy;
            if (proj <= 4)
                continue;
            const perp = Math.abs(dx * vy - dy * vx);
            const score = proj + perp * 2.2;
            if (score < bestScore) {
                bestScore = score;
                best = i;
            }
        }
        if (best >= 0) {
            focusCell = best;
            hoverKind = 'cell';
            hoverId = best;
            scheduleDraw();
        }
    }
    const keyToDir = {
        w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
        a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
    };
    document.addEventListener('keydown', event => {
        if (root.hidden || dialog.open || event.altKey || event.metaKey || event.ctrlKey || event.isComposing)
            return;
        if (event.target instanceof HTMLElement &&
            (event.target.isContentEditable || event.target.matches('input, textarea, select')))
            return;
        const k = event.key.toLowerCase();
        if (k === 'q') {
            event.preventDefault();
            applyZoom(zoom / 1.2);
            return;
        }
        if (k === 'e') {
            event.preventDefault();
            applyZoom(zoom * 1.2);
            return;
        }
        if (k === 'h') {
            event.preventDefault();
            triggerHint();
            return;
        }
        if (k === 'enter' && focusCell >= 0) {
            event.preventDefault();
            actOnCell(focusCell, modeBlack);
            return;
        }
        if (k === 'f' && focusCell >= 0) {
            event.preventDefault();
            actOnCell(focusCell, !modeBlack);
            return;
        }
        const dir = keyToDir[k];
        if (!dir)
            return;
        event.preventDefault();
        const canScroll = viewport.scrollWidth > viewport.clientWidth + 1 ||
            viewport.scrollHeight > viewport.clientHeight + 1;
        if (canScroll) {
            heldDirs.add(dir);
            if (!panFrame) {
                panLast = performance.now();
                panFrame = requestAnimationFrame(stepPan);
            }
        }
        else {
            moveFocus(dir);
        }
    });
    document.addEventListener('keyup', event => {
        const dir = keyToDir[event.key.toLowerCase()];
        if (dir)
            heldDirs.delete(dir);
    });
    window.addEventListener('blur', () => { resetMouseState(); stopPan(); });
    new ResizeObserver(() => { if (!root.hidden)
        scheduleDraw(); }).observe(viewport);
    // ---- Zoom & Pinch (mirrors mines-ui.ts) ----
    function minZoom() {
        if (!isDesktopLayout())
            return 1;
        ensureGeometry();
        const fit = Math.min((viewport.clientWidth || 320) / bounds.width, (viewport.clientHeight || 320) / bounds.height);
        return Math.min(1, Math.max(0.45, fit));
    }
    function maxZoom() {
        return isDesktopLayout() ? 3 : 3.5;
    }
    function applyZoom(next, clientX, clientY) {
        const clamped = Math.min(maxZoom(), Math.max(minZoom(), next));
        const target = Math.abs(clamped - 1) < 0.02 ? 1 : clamped;
        if (Math.abs(target - zoom) < 0.001 && (target === 1) === (zoom === 1))
            return;
        const vRect = viewport.getBoundingClientRect();
        const bRect = board.getBoundingClientRect();
        const cx = vRect.left + viewport.clientWidth / 2;
        const cy = vRect.top + viewport.clientHeight / 2;
        const onBoard = clientX !== undefined && clientY !== undefined &&
            clientX >= bRect.left && clientX <= bRect.right &&
            clientY >= bRect.top && clientY <= bRect.bottom;
        const px = onBoard ? clientX : cx;
        const py = onBoard ? clientY : cy;
        const rx = bRect.width > 0 ? (px - bRect.left) / bRect.width : 0.5;
        const ry = bRect.height > 0 ? (py - bRect.top) / bRect.height : 0.5;
        zoom = target;
        syncCanvasSize();
        // Return to the default view from either layout so the board is centered again.
        if (zoom === 1) {
            viewport.scrollLeft = 0;
            viewport.scrollTop = 0;
            panX = 0;
            panY = 0;
            applyPanTransform();
            scheduleDraw();
            return;
        }
        // The flex-centered board cannot always be repositioned through scrollLeft,
        // so measure its untransformed layout first and move it with pan instead.
        viewport.scrollLeft = 0;
        viewport.scrollTop = 0;
        panX = 0;
        panY = 0;
        applyPanTransform();
        const baseRect = board.getBoundingClientRect();
        panX = px - (baseRect.left + rx * baseRect.width);
        panY = py - (baseRect.top + ry * baseRect.height);
        clampBoardPan();
        // The transform can introduce scrollbars and re-center the flex layout
        // after the measurement above; correct that shift once so the cursor
        // keeps pointing at the same cell.
        const settled = board.getBoundingClientRect();
        const fixX = px - (settled.left + rx * settled.width);
        const fixY = py - (settled.top + ry * settled.height);
        if (Math.abs(fixX) > 0.5 || Math.abs(fixY) > 0.5) {
            panX += fixX;
            panY += fixY;
            clampBoardPan();
        }
        scheduleDraw();
    }
    viewport.addEventListener('wheel', event => {
        if (dialog.open)
            return;
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
        const delta = event.deltaY * unit;
        if (!delta)
            return;
        const factor = Math.min(1.35, Math.max(0.74, Math.exp(-delta * 0.002)));
        applyZoom(zoom * factor, event.clientX, event.clientY);
    }, { passive: false });
    let pinchDist = 0;
    let pinchZoom = 1;
    const touchDist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    onBoardHold(viewport, (x, y) => {
        const hit = hitTestClient(x, y);
        if (hit.kind === 'cell')
            actOnCell(hit.id, game.revealed.has(hit.id) || !modeBlack);
        if (hit.kind === 'line')
            actOnLine(hit.id, true);
    });
    viewport.addEventListener('touchstart', event => {
        suppressMouseUntil = performance.now() + 600;
        if (event.touches.length === 2) {
            pinchDist = touchDist(event.touches[0], event.touches[1]);
            pinchZoom = zoom;
        }
    }, { passive: true });
    viewport.addEventListener('touchmove', event => {
        if (event.touches.length === 2 && pinchDist > 0) {
            event.preventDefault();
            const t0 = event.touches[0], t1 = event.touches[1];
            const dist = touchDist(t0, t1);
            applyZoom(pinchZoom * (dist / pinchDist), (t0.clientX + t1.clientX) / 2, (t0.clientY + t1.clientY) / 2);
            suppressClickUntil = performance.now() + 300;
        }
    }, { passive: false });
    viewport.addEventListener('touchend', event => {
        if (pinchDist > 0 && event.touches.length < 2) {
            pinchDist = 0;
            suppressClickUntil = performance.now() + 300;
        }
    }, { passive: true });
    viewport.addEventListener('touchcancel', () => { pinchDist = 0; }, { passive: true });
    function setPaused(next) {
        if (next && game.won)
            return;
        tick();
        paused = next;
        root.classList.toggle('paused', paused);
        label('hexPause', paused ? t.resume : t.pause);
        button('hexPause').setAttribute('aria-pressed', String(paused));
    }
    // ---- Hint, Setup, Settings & Help Dialogs ----
    function triggerHint() {
        if (paused)
            setPaused(false);
        if (game.won || dialog.open)
            return;
        tick();
        const d = game.hint();
        if (!d)
            return;
        clearFeedback();
        activeHint = d;
        activeNeighborCell = -1;
        activeFlowerCell = -1;
        activeLineId = -1;
        focusCell = d.cellId;
        tone(620);
        render();
        // The explanation reserves its own space. Keep a zoomed target in view after resizing.
        syncCanvasSize();
        const p = cellCenters[d.cellId];
        const x = (p.x - bounds.minX) * currentScale;
        const y = (p.y - bounds.minY) * currentScale;
        const pad = BASE_R * currentScale;
        if (x - pad < viewport.scrollLeft || x + pad > viewport.scrollLeft + viewport.clientWidth)
            viewport.scrollLeft = x - viewport.clientWidth / 2;
        if (y - pad < viewport.scrollTop || y + pad > viewport.scrollTop + viewport.clientHeight)
            viewport.scrollTop = y - viewport.clientHeight / 2;
        persist();
    }
    function startNew(difficulty, seed) {
        closeModal();
        setPaused(false);
        clearFeedback();
        activeNeighborCell = -1;
        activeFlowerCell = -1;
        activeLineId = -1;
        revealAnims.clear();
        winAnimStart = 0;
        introAnimStart = animEnabled() ? performance.now() : 0;
        hoverKind = '';
        hoverId = -1;
        game = new Hexcells.Game(difficulty, seed);
        elapsed = 0;
        focusCell = 0;
        modeBlack = tapBlack;
        zoom = 1;
        viewport.scrollTo(0, 0);
        persist();
        render();
    }
    function configure() {
        const h = text();
        let chosenDiff = game.puzzle.difficulty;
        let chosenSeed = Hexcells.randomSeed();
        modal(h.setup);
        const group = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = t.difficulty;
        group.className = 'mine-options';
        group.append(legend);
        content.append(group);
        const diffBtns = Hexcells.DIFFICULTIES.map(d => {
            const el = document.createElement('button');
            el.textContent = t[d];
            el.onclick = () => { chosenDiff = d; sync(); };
            group.append(el);
            return el;
        });
        const seedLabel = document.createElement('div');
        seedLabel.className = 'mine-pref-title';
        seedLabel.textContent = h.seed;
        const seedRow = document.createElement('div');
        seedRow.className = 'hex-seed-row';
        const seedInput = document.createElement('input');
        seedInput.type = 'text';
        seedInput.maxLength = 16;
        seedInput.value = chosenSeed;
        seedInput.setAttribute('aria-label', h.seed);
        seedInput.oninput = () => { chosenSeed = seedInput.value; };
        const shuffleBtn = document.createElement('button');
        shuffleBtn.type = 'button';
        shuffleBtn.textContent = h.randomSeed;
        shuffleBtn.onclick = () => {
            chosenSeed = Hexcells.randomSeed();
            seedInput.value = chosenSeed;
        };
        seedRow.append(seedInput, shuffleBtn);
        content.append(seedLabel, seedRow);
        const summary = document.createElement('p');
        summary.className = 'mine-summary';
        summary.textContent = h.summary
            .replace('{cells}', String(game.puzzle.cells.length))
            .replace('{blue}', String(game.puzzle.totalBlue))
            .replace('{lines}', String(game.puzzle.lines.length));
        content.append(summary);
        function sync() {
            diffBtns.forEach((el, idx) => {
                el.setAttribute('aria-pressed', String(Hexcells.DIFFICULTIES[idx] === chosenDiff));
            });
        }
        sync();
        if (resumable())
            paragraph(t.confirm);
        action(t.start, () => startNew(chosenDiff, chosenSeed));
        if (game.started) {
            action(h.reset, () => {
                closeModal();
                clearFeedback();
                activeFlowerCell = -1;
                activeLineId = -1;
                game.reset();
                elapsed = 0;
                persist();
                render();
            }, false);
        }
    }
    function renderSettings(container) {
        const h = text();
        const box = document.createElement('div');
        box.className = 'mine-pref';
        const heading = document.createElement('div');
        heading.className = 'mine-pref-title';
        heading.textContent = h.tapAction;
        const group = document.createElement('div');
        group.className = 'record-filter';
        const blueBtn = document.createElement('button');
        const blackBtn = document.createElement('button');
        blueBtn.textContent = h.blue;
        blackBtn.textContent = h.black;
        function syncTap() {
            blueBtn.setAttribute('aria-pressed', String(!tapBlack));
            blackBtn.setAttribute('aria-pressed', String(tapBlack));
            tapHelp.textContent = window.matchMedia('(pointer: coarse)').matches
                ? touchActions(tapBlack ? h.black : h.blue, tapBlack ? h.blue : h.black)
                : h.tapHelp
                    .replace('{l}', tapBlack ? h.black : h.blue)
                    .replace('{r}', tapBlack ? h.blue : h.black);
        }
        blueBtn.onclick = () => { tapBlack = false; modeBlack = false; savePrefs(); syncTap(); render(); };
        blackBtn.onclick = () => { tapBlack = true; modeBlack = true; savePrefs(); syncTap(); render(); };
        group.append(blueBtn, blackBtn);
        const tapHelp = document.createElement('small');
        syncTap();
        box.append(heading, group, tapHelp);
        const revealDivider = document.createElement('hr');
        revealDivider.className = 'settings-divider';
        const revealToggle = document.createElement('label');
        const revealInput = document.createElement('input');
        revealInput.type = 'checkbox';
        revealInput.checked = autoReveal;
        revealInput.onchange = () => {
            autoReveal = revealInput.checked;
            savePrefs();
            if (autoReveal && !game.won) {
                const prevWon = game.won;
                const opened = game.autoRevealSatisfied();
                if (opened.length > 0) {
                    clearFeedback();
                    autoOpened = opened.length;
                    const now = performance.now();
                    if (animEnabled()) {
                        for (let i = 0; i < opened.length; i++) {
                            revealAnims.set(opened[i], { start: now + i * 28, kind: 'black' });
                        }
                        if (!prevWon && game.won) {
                            winAnimStart = now;
                            winOrigin = opened[opened.length - 1];
                        }
                    }
                    if (game.won) {
                        tone(660);
                        tone(880, 0.13);
                    }
                    else
                        tone(420);
                    persist();
                    render();
                }
            }
        };
        revealToggle.append(h.autoReveal, revealInput);
        const revealHelp = document.createElement('small');
        revealHelp.textContent = h.autoRevealHelp;
        box.append(revealDivider, revealToggle, revealHelp);
        const dimDivider = document.createElement('hr');
        dimDivider.className = 'settings-divider';
        const dimToggle = document.createElement('label');
        const dimInput = document.createElement('input');
        dimInput.type = 'checkbox';
        dimInput.checked = autoDim;
        dimInput.onchange = () => {
            autoDim = dimInput.checked;
            savePrefs();
            scheduleDraw();
        };
        dimToggle.append(h.autoDim, dimInput);
        const dimHelp = document.createElement('small');
        dimHelp.textContent = h.autoDimHelp;
        box.append(dimDivider, dimToggle, dimHelp);
        const animDivider = document.createElement('hr');
        animDivider.className = 'settings-divider';
        const animToggle = document.createElement('label');
        const animInput = document.createElement('input');
        animInput.type = 'checkbox';
        animInput.checked = animations;
        animInput.onchange = () => {
            animations = animInput.checked;
            savePrefs();
            render();
        };
        animToggle.append(h.animations, animInput);
        const animHelp = document.createElement('small');
        animHelp.textContent = h.animHelp;
        box.append(animDivider, animToggle, animHelp);
        container.append(box);
    }
    function resetCurrent() {
        if (!game.started)
            return;
        closeModal();
        setPaused(false);
        clearFeedback();
        activeNeighborCell = -1;
        activeFlowerCell = -1;
        activeLineId = -1;
        revealAnims.clear();
        winAnimStart = 0;
        introAnimStart = animEnabled() ? performance.now() : 0;
        game.reset();
        elapsed = 0;
        persist();
        render();
    }
    button('hexInfo').onclick = () => {
        const h = text();
        const { difficulty, totalBlue, seed } = game.puzzle;
        showBoardDetails([
            [t.difficulty, t[difficulty]], [h.remaining, game.remainingBlue + ' / ' + totalBlue],
            [h.mistakes, game.mistakes], [h.progress, game.progressCount + ' / ' + game.progressTotal],
        ], seed, modeBlack ? h.black : h.blue, modeBlack ? h.blue : h.black, button('hexRestart'));
        if (portrait.matches)
            action(t.newGame, configure);
    };
    button('hexSetup').onclick = () => {
        if (portrait.matches)
            button('hexInfo').click();
        else
            configure();
    };
    button('hexNew').onclick = button('hexFloatNew').onclick = configure;
    button('hexHint').onclick = triggerHint;
    button('hexRestart').onclick = resetCurrent;
    button('hexOptions').onclick = () => {
        modal(text().settings);
        renderSettings(content);
    };
    button('hexBlue').onclick = () => { modeBlack = false; render(); };
    button('hexBlack').onclick = () => { modeBlack = true; render(); };
    button('hexPause').onclick = () => setPaused(!paused);
    function updateMessage() {
        const h = text();
        overlay.hidden = !game.won && !activeHint && !autoOpened && wrongFlashCell < 0;
        overlay.classList.toggle('hint-only', !game.won);
        overlay.classList.toggle('err', wrongFlashCell >= 0);
        const auto = autoOpened ? h.hintAuto.replace('{n}', String(autoOpened)) : '';
        if (game.won) {
            outcomeEl.textContent = game.mistakes === 0
                ? h.win
                : h.winWithMistakes.replace('{n}', String(game.mistakes));
            if (auto)
                outcomeEl.textContent += ' ' + auto;
        }
        else if (wrongFlashCell >= 0) {
            outcomeEl.textContent = h.wrongMove;
        }
        else if (activeHint) {
            outcomeEl.textContent = explainHexcellsHint(activeHint, document.documentElement.lang);
        }
        else {
            outcomeEl.textContent = auto;
        }
    }
    function render() {
        const h = text();
        canvas.setAttribute('aria-label', h.board);
        root.classList.toggle('no-anim', !animations);
        root.classList.toggle('paused', paused);
        setDifficultyLabel(get('#hexSetup span'), t[game.puzzle.difficulty], t[game.puzzle.difficulty] + ' · ' + game.puzzle.seed);
        label('hexSetup', h.setup);
        label('hexInfo', t.boardInfo);
        label('hexHint', h.hint + ' (H)');
        button('hexHint').disabled = game.won;
        label('hexRestart', h.reset);
        button('hexRestart').disabled = !game.started;
        label('hexOptions', h.settings);
        get('#hexRemaining').textContent = String(game.remainingBlue);
        get('#hexRemainingLabel').textContent = h.remaining;
        const errEl = get('#hexMistakes');
        errEl.textContent = String(game.mistakes);
        errEl.classList.toggle('has-err', game.mistakes > 0);
        get('#hexMistakesLabel').textContent = h.mistakes;
        get('#hexBlue span:last-child').textContent = h.blue;
        get('#hexBlack span:last-child').textContent = h.black;
        button('hexBlue').setAttribute('aria-pressed', String(!modeBlack));
        button('hexBlack').setAttribute('aria-pressed', String(modeBlack));
        label('hexNew', t.newGame);
        get('#hexNew span').textContent = t.newGame;
        get('#hexFloatNew span').textContent = t.newGame;
        label('hexPause', paused ? t.resume : t.pause);
        button('hexPause').disabled = game.won;
        updateMessage();
        showTime();
        scheduleDraw();
    }
    function preview() {
        const wrap = document.createElement('div');
        wrap.className = 'preview hex-preview';
        wrap.setAttribute('aria-hidden', 'true');
        const c = document.createElement('canvas');
        c.width = 240;
        c.height = 220;
        const pctx = c.getContext('2d');
        if (pctx) {
            pctx.translate(120, 110);
            pctx.lineJoin = 'round';
            pctx.textAlign = 'center';
            pctx.textBaseline = 'middle';
            const items = [
                { q: 0, r: 0, fill: '#34434b', stroke: '#243036', text: '{3}' },
                { q: 1, r: -1, fill: '#189ee6', stroke: '#0d7bb8' },
                { q: 1, r: 0, fill: '#189ee6', stroke: '#0d7bb8', text: '2' },
                { q: 0, r: 1, fill: '#189ee6', stroke: '#0d7bb8' },
                { q: -1, r: 1, fill: '#f0a524', stroke: '#c78110' },
                { q: -1, r: 0, fill: '#34434b', stroke: '#243036', text: '1' },
                { q: 0, r: -1, fill: '#f0a524', stroke: '#c78110' },
            ];
            for (const item of items) {
                const pt = Hexcells.axialToPixel(item.q, item.r, 34);
                pctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = (Math.PI / 3) * i;
                    const x = pt.x + 30.5 * Math.cos(a);
                    const y = pt.y + 30.5 * Math.sin(a);
                    if (i === 0)
                        pctx.moveTo(x, y);
                    else
                        pctx.lineTo(x, y);
                }
                pctx.closePath();
                pctx.fillStyle = item.fill;
                pctx.fill();
                pctx.lineWidth = 2.6;
                pctx.strokeStyle = item.stroke;
                pctx.stroke();
                if (item.text) {
                    pctx.fillStyle = '#ffffff';
                    pctx.font = (item.text.length > 1 ? '700 17px' : '700 20px') + ' "Segoe UI", system-ui, sans-serif';
                    pctx.fillText(item.text, pt.x, pt.y + 1);
                }
            }
        }
        wrap.append(c);
        return wrap;
    }
    return {
        id: 'hexcells',
        title: () => text().title,
        category: () => t.category,
        description: () => text().intro,
        preview,
        resumable,
        render() {
            last = performance.now();
            if (!entered) {
                entered = true;
                if (animEnabled())
                    introAnimStart = performance.now();
            }
            render();
        },
        leave() {
            entered = false;
            hideTooltip();
            tick();
            resetMouseState();
            stopPan();
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
            persist();
        },
        help() {
            const h = text();
            modal(t.help);
            const sec1 = document.createElement('section');
            sec1.className = 'mine-help-section';
            const h1 = document.createElement('h3');
            h1.textContent = h.gameplayTitle;
            const p1 = document.createElement('p');
            p1.textContent = h.rules;
            const p2 = document.createElement('p');
            p2.textContent = h.clueTypes;
            sec1.append(h1, p1, p2);
            const sec2 = document.createElement('section');
            sec2.className = 'mine-help-section';
            const h2 = document.createElement('h3');
            h2.textContent = h.controlsTitle;
            const p3 = document.createElement('p');
            p3.textContent = h.controls;
            const p4 = document.createElement('p');
            p4.textContent = h.keyControls;
            sec2.append(h2, p3, p4);
            content.append(sec1, sec2);
        },
        newGame: configure,
        settings: renderSettings,
    };
}
registerBundle('hexcells', () => [hexcellsGame()]);
