"use strict";
// --- src/undead.ts ---
"use strict";
// Undead: place Ghosts (G), Vampires (V), and Zombies (Z) in a grid with 45-degree mirrors
// so every perimeter sightline sees the exact number of visible monsters.
// Direct (unreflected): V & Z visible; Reflected: G & Z visible.
var Undead;
(function (Undead) {
    // 0=N, 1=E, 2=S, 3=W
    const DR = [-1, 0, 1, 0];
    const DC = [0, 1, 0, -1];
    const REFLECT_SLASH = [1, 0, 3, 2]; // '/'
    const REFLECT_BACK = [3, 2, 1, 0]; // '\'
    const CONFIG = {
        easy: { width: 4, height: 4, mirrorRatio: 0.36 },
        medium: { width: 4, height: 4, mirrorRatio: 0.28 },
        hard: { width: 5, height: 5, mirrorRatio: 0.34 },
    };
    function traceRay(w, h, mirrors, startR, startC, startDir) {
        const obs = [];
        let r = startR;
        let c = startC;
        let d = startDir;
        let reflected = false;
        let guard = 0;
        while (r >= 0 && r < h && c >= 0 && c < w && guard < w * h * 4 + 4) {
            guard++;
            const idx = r * w + c;
            const m = mirrors[idx];
            if (m === 1) {
                d = REFLECT_SLASH[d];
                reflected = true;
            }
            else if (m === 2) {
                d = REFLECT_BACK[d];
                reflected = true;
            }
            else {
                obs.push({ cell: idx, reflected });
            }
            r += DR[d];
            c += DC[d];
        }
        return obs;
    }
    Undead.traceRay = traceRay;
    function isVisible(monster, reflected) {
        if (monster === 3)
            return true;
        if (monster === 1)
            return reflected;
        if (monster === 2)
            return !reflected;
        return false;
    }
    function buildAllRays(w, h, mirrors) {
        const rays = [];
        for (let c = 0; c < w; c++)
            rays.push(traceRay(w, h, mirrors, 0, c, 2)); // top -> S
        for (let r = 0; r < h; r++)
            rays.push(traceRay(w, h, mirrors, r, w - 1, 3)); // right -> W
        for (let c = 0; c < w; c++)
            rays.push(traceRay(w, h, mirrors, h - 1, c, 0)); // bottom -> N
        for (let r = 0; r < h; r++)
            rays.push(traceRay(w, h, mirrors, r, 0, 1)); // left -> E
        return rays;
    }
    function countSolutions(w, h, mirrors, top, right, bottom, left, totals, limit = 2, nodeLimit = 30000) {
        const n = w * h;
        const rays = buildAllRays(w, h, mirrors);
        const targets = [...top, ...right, ...bottom, ...left];
        const slots = [];
        const slotRays = Array.from({ length: n }, () => []);
        for (let i = 0; i < n; i++) {
            if (mirrors[i] === 0)
                slots.push(i);
        }
        for (let ri = 0; ri < rays.length; ri++) {
            const seenInRay = new Set();
            for (const ob of rays[ri]) {
                if (!seenInRay.has(ob.cell)) {
                    seenInRay.add(ob.cell);
                    slotRays[ob.cell].push(ri);
                }
            }
        }
        const state = new Uint8Array(n); // 0 unassigned, 1/2/3 monster
        const rem = [totals[0], totals[1], totals[2]];
        let solutions = 0;
        let sample = null;
        let nodes = 0;
        function rayFeasible(ri) {
            const ray = rays[ri];
            const target = targets[ri];
            let minV = 0;
            let maxV = 0;
            for (let k = 0; k < ray.length; k++) {
                const ob = ray[k];
                const v = state[ob.cell];
                if (v !== 0) {
                    if (isVisible(v, ob.reflected)) {
                        minV++;
                        maxV++;
                    }
                }
                else {
                    // Can this cell be visible?
                    const canVis = rem[2] > 0 || (ob.reflected ? rem[0] > 0 : rem[1] > 0);
                    const canHide = ob.reflected ? rem[1] > 0 : rem[0] > 0;
                    if (canVis)
                        maxV++;
                    if (!canHide)
                        minV++;
                }
            }
            return minV <= target && maxV >= target;
        }
        // Check all rays initially
        for (let ri = 0; ri < rays.length; ri++) {
            if (!rayFeasible(ri))
                return { count: 0, sample: null, truncated: false };
        }
        function dfs(assignedCount) {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (assignedCount === slots.length) {
                if (rem[0] === 0 && rem[1] === 0 && rem[2] === 0) {
                    solutions++;
                    if (!sample)
                        sample = Array.from(state);
                }
                return;
            }
            // Pick unassigned slot with most constrained rays (MRV)
            let bestCell = -1;
            let bestScore = 1e9;
            for (let si = 0; si < slots.length; si++) {
                const idx = slots[si];
                if (state[idx] !== 0)
                    continue;
                // Count how many monster types are locally feasible
                let validTypes = 0;
                for (let m = 1; m <= 3; m++) {
                    if (rem[m - 1] <= 0)
                        continue;
                    state[idx] = m;
                    rem[m - 1]--;
                    let ok = true;
                    const rList = slotRays[idx];
                    for (let k = 0; k < rList.length; k++) {
                        if (!rayFeasible(rList[k])) {
                            ok = false;
                            break;
                        }
                    }
                    rem[m - 1]++;
                    state[idx] = 0;
                    if (ok)
                        validTypes++;
                }
                if (validTypes === 0)
                    return;
                const score = validTypes * 100 - slotRays[idx].length;
                if (score < bestScore) {
                    bestScore = score;
                    bestCell = idx;
                    if (validTypes === 1)
                        break;
                }
            }
            if (bestCell < 0)
                return;
            for (let m = 1; m <= 3; m++) {
                if (solutions >= limit || nodes >= nodeLimit)
                    return;
                if (rem[m - 1] <= 0)
                    continue;
                state[bestCell] = m;
                rem[m - 1]--;
                let ok = true;
                const rList = slotRays[bestCell];
                for (let k = 0; k < rList.length; k++) {
                    if (!rayFeasible(rList[k])) {
                        ok = false;
                        break;
                    }
                }
                if (ok)
                    dfs(assignedCount + 1);
                rem[m - 1]++;
                state[bestCell] = 0;
            }
        }
        dfs(0);
        return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Undead.countSolutions = countSolutions;
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`undead:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const { width: w, height: h } = cfg;
        const n = w * h;
        const targetMirrors = Math.max(3, Math.round(n * cfg.mirrorRatio));
        for (let attempt = 0; attempt < 400; attempt++) {
            const mirrors = new Array(n).fill(0);
            const order = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
            for (let k = 0; k < targetMirrors; k++) {
                mirrors[order[k]] = rng() < 0.5 ? 1 : 2;
            }
            const solution = new Array(n).fill(0);
            const totals = [0, 0, 0];
            for (let i = 0; i < n; i++) {
                if (mirrors[i] !== 0)
                    continue;
                const m = (1 + Math.floor(rng() * 3));
                solution[i] = m;
                totals[m - 1]++;
            }
            if (totals[0] === 0 || totals[1] === 0 || totals[2] === 0)
                continue;
            const rays = buildAllRays(w, h, mirrors);
            const counts = rays.map(ray => {
                let vis = 0;
                for (const ob of ray) {
                    if (isVisible(solution[ob.cell], ob.reflected))
                        vis++;
                }
                return vis;
            });
            const top = counts.slice(0, w);
            const right = counts.slice(w, w + h);
            const bottom = counts.slice(w + h, 2 * w + h);
            const left = counts.slice(2 * w + h, 2 * w + 2 * h);
            const res = countSolutions(w, h, mirrors, top, right, bottom, left, totals, 2, 20000);
            if (res.count === 1 && !res.truncated) {
                return { width: w, height: h, difficulty, seed: actualSeed, mirrors, top, right, bottom, left, totals, solution };
            }
        }
        // Deterministic unique fallback
        const mirrors = new Array(n).fill(0);
        for (let i = 0; i < n; i++) {
            const r = Math.floor(i / w);
            const c = i % w;
            if ((r + c) % 3 === 1)
                mirrors[i] = (r % 2 === 0) ? 1 : 2;
        }
        const solution = new Array(n).fill(0);
        const totals = [0, 0, 0];
        let seq = 0;
        for (let i = 0; i < n; i++) {
            if (mirrors[i] !== 0)
                continue;
            const m = ((seq++ % 3) + 1);
            solution[i] = m;
            totals[m - 1]++;
        }
        const rays = buildAllRays(w, h, mirrors);
        const counts = rays.map(ray => ray.filter(ob => isVisible(solution[ob.cell], ob.reflected)).length);
        return {
            width: w,
            height: h,
            difficulty,
            seed: actualSeed,
            mirrors,
            top: counts.slice(0, w),
            right: counts.slice(w, w + h),
            bottom: counts.slice(w + h, 2 * w + h),
            left: counts.slice(2 * w + h, 2 * w + 2 * h),
            totals,
            solution,
        };
    }
    Undead.generate = generate;
    function validate(puzzle, values) {
        const { width: w, height: h, mirrors, top, right, bottom, left, totals } = puzzle;
        const n = w * h;
        let placedCount = 0;
        let totalSlots = 0;
        const counts = [0, 0, 0];
        for (let i = 0; i < n; i++) {
            if (mirrors[i] !== 0)
                continue;
            totalSlots++;
            const v = values[i];
            if (v >= 1 && v <= 3) {
                placedCount++;
                counts[v - 1]++;
            }
        }
        const rays = buildAllRays(w, h, mirrors);
        const targets = [...top, ...right, ...bottom, ...left];
        const badTop = [];
        const badRight = [];
        const badBottom = [];
        const badLeft = [];
        const okTop = [];
        const okRight = [];
        const okBottom = [];
        const okLeft = [];
        let allRaysOk = true;
        for (let ri = 0; ri < rays.length; ri++) {
            const ray = rays[ri];
            const target = targets[ri];
            let seen = 0;
            let unknowns = 0;
            for (const ob of ray) {
                const v = values[ob.cell];
                if (v === 0)
                    unknowns++;
                else if (isVisible(v, ob.reflected))
                    seen++;
            }
            const isBad = seen > target || (unknowns === 0 && seen !== target);
            const isOk = unknowns === 0 && seen === target;
            if (!isOk)
                allRaysOk = false;
            if (ri < w) {
                if (isBad)
                    badTop.push(ri);
                else if (isOk)
                    okTop.push(ri);
            }
            else if (ri < w + h) {
                const idx = ri - w;
                if (isBad)
                    badRight.push(idx);
                else if (isOk)
                    okRight.push(idx);
            }
            else if (ri < 2 * w + h) {
                const idx = ri - (w + h);
                if (isBad)
                    badBottom.push(idx);
                else if (isOk)
                    okBottom.push(idx);
            }
            else {
                const idx = ri - (2 * w + h);
                if (isBad)
                    badLeft.push(idx);
                else if (isOk)
                    okLeft.push(idx);
            }
        }
        const countsOver = (counts[0] > totals[0] ? 1 : 0)
            + (counts[1] > totals[1] ? 1 : 0)
            + (counts[2] > totals[2] ? 1 : 0);
        const countsExact = counts[0] === totals[0] && counts[1] === totals[1] && counts[2] === totals[2];
        const errorCount = badTop.length + badRight.length + badBottom.length + badLeft.length + countsOver;
        const solved = placedCount === totalSlots && countsExact && allRaysOk && errorCount === 0;
        return {
            solved,
            errorCount,
            placedCount,
            totalSlots,
            counts,
            badTop,
            badRight,
            badBottom,
            badLeft,
            okTop,
            okRight,
            okBottom,
            okLeft,
        };
    }
    Undead.validate = validate;
    function sumRule(cells, weights, target, label) {
        return {
            cells, label,
            supports(masks) {
                const terms = cells.map((i, k) => NumberHints.digits(masks[i]).map(d => weights[k][d - 1]));
                const mins = terms.map(row => Math.min(...row));
                const maxes = terms.map(row => Math.max(...row));
                const min = mins.reduce((a, b) => a + b, 0);
                const max = maxes.reduce((a, b) => a + b, 0);
                const allowed = weights.map((row, k) => row.reduce((mask, contribution, j) => min - mins[k] + contribution <= target && target <= max - maxes[k] + contribution
                    ? mask | NumberHints.bit(j + 1) : mask, 0));
                return {
                    allowed,
                    detail(k) {
                        const lo = Math.max(0, target - (max - maxes[k]));
                        const hi = Math.min(target - (min - mins[k]), Math.max(...weights[k]));
                        return `G/V/Z = ${weights[k].join('/')} · ` + hintText('需', '需', 'need ', '必要 ') +
                            (lo === hi ? String(lo) : `${lo}–${hi}`);
                    },
                };
            },
        };
    }
    function getHint(puzzle, values) {
        const { width: w, height: h, mirrors, top, right, bottom, left, totals } = puzzle;
        const symbol = (d) => ['', 'G', 'V', 'Z'][d];
        const targets = [...top, ...right, ...bottom, ...left];
        const labels = [top, right, bottom, left].flatMap((edge, side) => edge.map((_, k) => (side % 2 ? 'R' : 'C') + (k + 1) + '↓←↑→'[side]));
        const rules = buildAllRays(w, h, mirrors).map((ray, k) => {
            // A reflected path can revisit a cell. Count all visits with the same
            // monster, never as independent choices.
            const cells = [...new Set(ray.map(ob => ob.cell))];
            const weights = cells.map(i => [1, 2, 3].map(d => ray.filter(ob => ob.cell === i && isVisible(d, ob.reflected)).length));
            return sumRule(cells, weights, targets[k], `${labels[k]} = ${targets[k]}`);
        });
        const slots = mirrors.flatMap((mirror, i) => mirror ? [] : [i]);
        totals.forEach((target, k) => {
            const weights = slots.map(() => [0, 1, 2].map(j => j === k ? 1 : 0));
            rules.push(sumRule(slots, weights, target, `Σ ${symbol(k + 1)} = ${target}`));
        });
        const principle = hintText('直视可见 V、Z，反射后可见 G、Z。扣除沿途其他格的可见数。', '直視可見 V、Z，反射後可見 G、Z。扣除沿途其他格的可見數。', 'Direct views count V and Z. Reflections count G and Z. Subtract the contributions of other cells.', '直視では V と Z、反射後は G と Z を数え、ほかのマスの分を引きます。');
        const move = NumberHints.explain(w, 3, values, rules, principle, [], symbol);
        return move && { index: move.index, value: move.value, reason: move.reason, kind: move.kind };
    }
    Undead.getHint = getHint;
})(Undead || (Undead = {}));

// --- src/undead-ui.ts ---
"use strict";
const undeadGame = () => {
    const SAVE_KEY = 'puzzle.undead.v1';
    let puzzle = Undead.generate('easy');
    let values = new Array(puzzle.width * puzzle.height).fill(0);
    let history = [];
    let selected = -1;
    let elapsed = 0;
    let hintCell = -1;
    let hintTimer = 0;
    function firstSlot(p) {
        return p.mirrors.findIndex(m => m === 0);
    }
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.values) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Undead.generate(diff, raw.seed);
        if (raw.values.length !== p.width * p.height)
            return false;
        puzzle = p;
        values = raw.values.map((v, i) => (p.mirrors[i] !== 0 ? 0 : (v === 1 || v === 2 || v === 3 ? v : 0)));
        history = [];
        selected = firstSlot(p);
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintCell = -1;
        return true;
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, values, elapsed });
    }
    if (!loadSave())
        selected = firstSlot(puzzle);
    function layout(w, h) {
        const headerH = 30;
        const availW = w - 16;
        const availH = h - headerH - 12;
        const cell = Math.floor(Math.min(availW / (puzzle.width + 1.6), availH / (puzzle.height + 1.6)));
        const bw = cell * puzzle.width;
        const bh = cell * puzzle.height;
        const ox = Math.floor((w - bw) / 2);
        const oy = Math.floor(headerH + (availH - bh) / 2);
        return { cell, bw, bh, ox, oy, headerH };
    }
    function cellAt(x, y, w, h) {
        const { cell, ox, oy } = layout(w, h);
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= puzzle.height || c < 0 || c >= puzzle.width)
            return -1;
        return r * puzzle.width + c;
    }
    const MONSTER_LABELS = ['', 'G', 'V', 'Z'];
    const controller = {
        id: 'undead',
        title: tx => tx.undeadTitle,
        intro: tx => tx.undeadIntro,
        rules: tx => [tx.undeadRules1, tx.undeadRules2, tx.undeadRules3],
        modeLabels: tx => [tx.undeadModeA, tx.undeadModeB],
        numberPad: () => 3,
        preview: () => svgPreviewById('undead'),
        resumable: () => !Undead.validate(puzzle, values).solved && values.some(v => v !== 0),
        getInfo: tx => {
            const v = Undead.validate(puzzle, values);
            return {
                statLabel: tx.undeadStat,
                statValue: `${v.placedCount}/${v.totalSlots}`,
                errorCount: v.errorCount,
                progressDone: v.placedCount,
                progressTotal: Math.max(1, v.totalSlots),
                title: v.solved ? tx.won : tx.undeadReady,
                subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.undeadSub,
                won: v.solved,
                canUndo: history.length > 0,
                difficulty: puzzle.difficulty,
                seed: puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            puzzle = Undead.generate(diff, seed);
            values = new Array(puzzle.width * puzzle.height).fill(0);
            history = [];
            selected = firstSlot(puzzle);
            elapsed = 0;
            hintCell = -1;
            persist();
        },
        reset: () => {
            if (values.every(v => v === 0))
                return;
            history.push(values.slice());
            values = new Array(puzzle.width * puzzle.height).fill(0);
            hintCell = -1;
            persist();
        },
        undo: () => {
            const prev = history.pop();
            if (!prev)
                return false;
            values = prev;
            hintCell = -1;
            persist();
            return true;
        },
        hint: () => {
            const h = Undead.getHint(puzzle, values);
            if (!h)
                return null;
            selected = h.index;
            hintCell = h.index;
            hintTimer = performance.now() + 2600;
            return h.reason;
        },
        onPointerDown: (x, y, button, altMode, w, h) => {
            const idx = cellAt(x, y, w, h);
            if (idx < 0 || puzzle.mirrors[idx] !== 0)
                return false;
            selected = idx;
            const isClear = button === 2 || (button === 0 && altMode);
            const next = isClear ? 0 : ((values[idx] + 1) % 4);
            if (next === values[idx])
                return true;
            history.push(values.slice());
            if (history.length > 200)
                history.shift();
            values[idx] = next;
            hintCell = -1;
            persist();
            return true;
        },
        onDigit: (digit, _altMode) => {
            if (selected < 0 || puzzle.mirrors[selected] !== 0)
                return false;
            if (digit < 0 || digit > 3)
                return false;
            const next = digit === 0 ? 0 : (values[selected] === digit ? 0 : digit);
            history.push(values.slice());
            if (history.length > 200)
                history.shift();
            values[selected] = next;
            hintCell = -1;
            persist();
            return true;
        },
        onArrow: (dr, dc) => {
            if (selected < 0) {
                selected = firstSlot(puzzle);
                return true;
            }
            let r = Math.floor(selected / puzzle.width);
            let c = selected % puzzle.width;
            for (let step = 0; step < puzzle.width * puzzle.height; step++) {
                r = (r + dr + puzzle.height) % puzzle.height;
                c = (c + dc + puzzle.width) % puzzle.width;
                const ni = r * puzzle.width + c;
                if (puzzle.mirrors[ni] === 0) {
                    selected = ni;
                    return true;
                }
            }
            return false;
        },
        draw: (ctx, w, h, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(w, h);
            const v = Undead.validate(puzzle, values);
            const mColors = colors.dark
                ? ['', '#c084fc', '#fb7185', '#34d399']
                : ['', '#7c3aed', '#e11d48', '#059669'];
            const mBg = colors.dark
                ? ['', 'rgba(192,132,252,0.16)', 'rgba(251,113,133,0.16)', 'rgba(52,211,153,0.16)']
                : ['', 'rgba(124,58,237,0.10)', 'rgba(225,29,72,0.10)', 'rgba(5,150,105,0.10)'];
            // Top totals legend: G / V / Z
            ctx.font = '700 13px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const items = [
                { label: 'G', cur: v.counts[0], tot: puzzle.totals[0], col: mColors[1] },
                { label: 'V', cur: v.counts[1], tot: puzzle.totals[1], col: mColors[2] },
                { label: 'Z', cur: v.counts[2], tot: puzzle.totals[2], col: mColors[3] },
            ];
            items.forEach((it, k) => {
                const cx = w / 2 + (k - 1) * 92;
                const over = it.cur > it.tot;
                const done = it.cur === it.tot;
                ctx.fillStyle = over ? '#ef4444' : done ? (colors.dark ? '#34d399' : '#15803d') : it.col;
                ctx.fillText(`${it.label}: ${it.cur}/${it.tot}`, cx, 16);
            });
            // Board background
            ctx.fillStyle = colors.surface;
            ctx.fillRect(ox, oy, bw, bh);
            for (let i = 0; i < puzzle.width * puzzle.height; i++) {
                const r = Math.floor(i / puzzle.width);
                const c = i % puzzle.width;
                const x = ox + c * cell;
                const y = oy + r * cell;
                const mir = puzzle.mirrors[i];
                if (mir !== 0) {
                    ctx.fillStyle = colors.dark ? 'rgba(56,189,248,0.08)' : 'rgba(14,165,233,0.07)';
                    ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
                    ctx.strokeStyle = colors.dark ? '#38bdf8' : '#0284c7';
                    ctx.lineWidth = Math.max(3, cell * 0.08);
                    ctx.lineCap = 'round';
                    const m = cell * 0.2;
                    ctx.beginPath();
                    if (mir === 1) {
                        ctx.moveTo(x + m, y + cell - m);
                        ctx.lineTo(x + cell - m, y + m);
                    }
                    else {
                        ctx.moveTo(x + m, y + m);
                        ctx.lineTo(x + cell - m, y + cell - m);
                    }
                    ctx.stroke();
                }
                else {
                    const mon = values[i];
                    if (mon > 0) {
                        ctx.fillStyle = mBg[mon];
                        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
                        ctx.fillStyle = mColors[mon];
                        ctx.font = `800 ${Math.round(cell * 0.46)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(MONSTER_LABELS[mon], x + cell / 2, y + cell / 2 + 1);
                    }
                    if (i === selected) {
                        ctx.strokeStyle = colors.accent;
                        ctx.lineWidth = 2.5;
                        ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
                    }
                }
                if (i === hintCell && now < hintTimer) {
                    ctx.strokeStyle = '#f59e0b';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
                }
            }
            // Grid lines
            ctx.strokeStyle = colors.line;
            ctx.lineWidth = 1;
            for (let r = 0; r <= puzzle.height; r++) {
                ctx.beginPath();
                ctx.moveTo(ox, oy + r * cell + 0.5);
                ctx.lineTo(ox + bw, oy + r * cell + 0.5);
                ctx.stroke();
            }
            for (let c = 0; c <= puzzle.width; c++) {
                ctx.beginPath();
                ctx.moveTo(ox + c * cell + 0.5, oy);
                ctx.lineTo(ox + c * cell + 0.5, oy + bh);
                ctx.stroke();
            }
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2;
            ctx.strokeRect(ox, oy, bw, bh);
            // Sightline perimeter numbers
            const drawClue = (val, cx, cy, bad, ok) => {
                ctx.fillStyle = bad
                    ? '#ef4444'
                    : ok
                        ? (colors.dark ? '#34d399' : '#15803d')
                        : colors.ink;
                ctx.font = `700 ${Math.max(12, Math.round(cell * 0.34))}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(val), cx, cy);
            };
            const offset = Math.max(15, cell * 0.42);
            const badTop = new Set(v.badTop);
            const okTop = new Set(v.okTop);
            const badRight = new Set(v.badRight);
            const okRight = new Set(v.okRight);
            const badBottom = new Set(v.badBottom);
            const okBottom = new Set(v.okBottom);
            const badLeft = new Set(v.badLeft);
            const okLeft = new Set(v.okLeft);
            for (let c = 0; c < puzzle.width; c++) {
                drawClue(puzzle.top[c], ox + (c + 0.5) * cell, oy - offset, badTop.has(c), okTop.has(c));
                drawClue(puzzle.bottom[c], ox + (c + 0.5) * cell, oy + bh + offset, badBottom.has(c), okBottom.has(c));
            }
            for (let r = 0; r < puzzle.height; r++) {
                drawClue(puzzle.left[r], ox - offset, oy + (r + 0.5) * cell, badLeft.has(r), okLeft.has(r));
                drawClue(puzzle.right[r], ox + bw + offset, oy + (r + 0.5) * cell, badRight.has(r), okRight.has(r));
            }
        },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    };
    return puzzleShell.register(controller);
};
registerBundle('undead', () => [undeadGame()]);
