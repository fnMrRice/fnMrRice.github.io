"use strict";
// --- src/signpost.ts ---
"use strict";
var Signpost;
(function (Signpost) {
    Signpost.DIFFICULTIES = PuzzleCore.DIFFICULTIES;
    const SIZES = {
        easy: { w: 4, h: 4, anchorKeep: 0.35 },
        medium: { w: 5, h: 5, anchorKeep: 0.34 },
        hard: { w: 5, h: 5, anchorKeep: 0.22 },
    };
    function rayTargets(w, h, idx, dir) {
        if (dir < 0)
            return [];
        const [dr, dc] = PuzzleCore.DIRS8[dir];
        const out = [];
        let r = Math.floor(idx / w) + dr;
        let c = (idx % w) + dc;
        while (r >= 0 && r < h && c >= 0 && c < w) {
            out.push(r * w + c);
            r += dr;
            c += dc;
        }
        return out;
    }
    Signpost.rayTargets = rayTargets;
    function isOnRay(w, _h, from, dir, to) {
        if (dir < 0 || from === to)
            return false;
        const [dr, dc] = PuzzleCore.DIRS8[dir];
        const fr = Math.floor(from / w);
        const fc = from % w;
        const tr = Math.floor(to / w);
        const tc = to % w;
        const diffR = tr - fr;
        const diffC = tc - fc;
        if (dr === 0 && diffR !== 0)
            return false;
        if (dc === 0 && diffC !== 0)
            return false;
        const kr = dr === 0 ? 0 : diffR / dr;
        const kc = dc === 0 ? 0 : diffC / dc;
        if (dr !== 0 && (kr <= 0 || !Number.isInteger(kr)))
            return false;
        if (dc !== 0 && (kc <= 0 || !Number.isInteger(kc)))
            return false;
        if (dr !== 0 && dc !== 0 && kr !== kc)
            return false;
        return true;
    }
    Signpost.isOnRay = isOnRay;
    function dirBetween(w, from, to) {
        const dr = Math.sign(Math.floor(to / w) - Math.floor(from / w));
        const dc = Math.sign((to % w) - (from % w));
        for (let d = 0; d < 8; d++) {
            if (PuzzleCore.DIRS8[d][0] === dr && PuzzleCore.DIRS8[d][1] === dc)
                return d;
        }
        return -1;
    }
    function randomHamiltonianChain(w, h, rng) {
        const n = w * h;
        // Precompute all cells visible along any of the 8 directions from each cell
        const adj = Array.from({ length: n }, (_, i) => {
            const list = [];
            for (let d = 0; d < 8; d++) {
                for (const t of rayTargets(w, h, i, d))
                    list.push(t);
            }
            return list;
        });
        const visited = new Uint8Array(n);
        const path = new Array(n);
        const start = Math.floor(rng() * n);
        visited[start] = 1;
        path[0] = start;
        let steps = 0;
        function dfs(depth) {
            if (depth === n)
                return true;
            if (++steps > 6000)
                return false;
            const cur = path[depth - 1];
            const cands = [];
            for (const nb of adj[cur]) {
                if (visited[nb])
                    continue;
                let deg = 0;
                for (const nb2 of adj[nb])
                    if (!visited[nb2])
                        deg++;
                cands.push({ id: nb, deg, rnd: rng() });
            }
            // Warnsdorff + randomness for lively paths
            cands.sort((a, b) => (a.deg - b.deg) || (a.rnd - b.rnd));
            for (const c of cands) {
                visited[c.id] = 1;
                path[depth] = c.id;
                if (dfs(depth + 1))
                    return true;
                visited[c.id] = 0;
            }
            return false;
        }
        return dfs(1) ? path : null;
    }
    function countSolutions(w, h, dirs, givens, limit = 2, nodeLimit = 22000, restrictions) {
        const n = w * h;
        const outTargets = Array.from({ length: n }, (_, i) => rayTargets(w, h, i, dirs[i]));
        // Filter before either branch of the search, including fixed-number steps.
        if (restrictions) {
            const { next, edge } = restrictions;
            for (let from = 0; from < n; from++) {
                const target = next[from];
                outTargets[from] = outTargets[from].filter(to => (target < 0 || to === target) && (edge?.from !== from || (to === edge.to) === edge.on));
            }
        }
        const fixedCellOfNum = new Int32Array(n + 1).fill(-1);
        for (let i = 0; i < n; i++) {
            const g = givens[i];
            if (g > 0) {
                if (fixedCellOfNum[g] !== -1)
                    return { count: 0, solution: null, truncated: false };
                fixedCellOfNum[g] = i;
            }
        }
        const startCell = fixedCellOfNum[1];
        if (startCell < 0)
            return { count: 0, solution: null, truncated: false };
        const goal = fixedCellOfNum[n];
        if (restrictions && goal >= 0 && (restrictions.next[goal] >= 0 ||
            (restrictions.edge?.from === goal && restrictions.edge.on))) {
            return { count: 0, solution: null, truncated: false };
        }
        const visited = new Uint8Array(n);
        const order = new Array(n);
        visited[startCell] = 1;
        order[0] = startCell;
        let solutions = 0;
        let firstSol = null;
        let nodes = 0;
        function search(step) {
            if (solutions >= limit || nodes >= nodeLimit)
                return;
            nodes++;
            if (step === n) {
                solutions++;
                if (!firstSol)
                    firstSol = order.slice();
                return;
            }
            const cur = order[step - 1];
            const nextNum = step + 1;
            const forced = fixedCellOfNum[nextNum];
            const targets = outTargets[cur];
            if (forced >= 0) {
                if (!visited[forced] && targets.includes(forced)) {
                    visited[forced] = 1;
                    order[step] = forced;
                    search(step + 1);
                    visited[forced] = 0;
                }
                return;
            }
            for (let i = 0; i < targets.length; i++) {
                if (solutions >= limit || nodes >= nodeLimit)
                    break;
                const nb = targets[i];
                if (visited[nb])
                    continue;
                if (givens[nb] > 0 && givens[nb] !== nextNum)
                    continue;
                visited[nb] = 1;
                order[step] = nb;
                search(step + 1);
                visited[nb] = 0;
            }
        }
        search(1);
        return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
    }
    Signpost.countSolutions = countSolutions;
    function generate(difficulty, rawSeed) {
        const seed = PuzzleCore.normalizeSeed(rawSeed);
        const cfg = SIZES[difficulty];
        const w = cfg.w;
        const h = cfg.h;
        const n = w * h;
        const rng = PuzzleCore.createRng(`signpost:${difficulty}:${seed}`);
        for (let attempt = 0; attempt < 50; attempt++) {
            const path = randomHamiltonianChain(w, h, rng);
            if (!path)
                continue;
            const dirs = new Array(n).fill(-1);
            const solutionNext = new Array(n).fill(-1);
            for (let step = 0; step < n - 1; step++) {
                const a = path[step];
                const b = path[step + 1];
                dirs[a] = dirBetween(w, a, b);
                solutionNext[a] = b;
            }
            // Start with all numbers given, then prune interior anchors while preserving unique solution
            const givens = new Array(n).fill(0);
            for (let step = 0; step < n; step++)
                givens[path[step]] = step + 1;
            const interiorSteps = Array.from({ length: n - 2 }, (_, i) => i + 1);
            PuzzleCore.shuffle(interiorSteps, rng);
            const minKeep = Math.max(2, Math.round(n * cfg.anchorKeep));
            let kept = n;
            for (const step of interiorSteps) {
                if (kept <= minKeep)
                    break;
                const cell = path[step];
                const saved = givens[cell];
                givens[cell] = 0;
                const res = countSolutions(w, h, dirs, givens, 2, 12000);
                if (res.count === 1 && !res.truncated) {
                    kept--;
                }
                else {
                    givens[cell] = saved;
                }
            }
            const finalCheck = countSolutions(w, h, dirs, givens, 2, 16000);
            if (finalCheck.count === 1 && !finalCheck.truncated) {
                return { width: w, height: h, difficulty, seed, dirs, givens, solutionOrder: path, solutionNext };
            }
        }
        // Guaranteed unique snake fallback
        const path = [];
        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++)
                path.push(r * w + (r % 2 === 0 ? c : w - 1 - c));
        }
        const dirs = new Array(n).fill(-1);
        const solutionNext = new Array(n).fill(-1);
        const givens = new Array(n).fill(0);
        for (let step = 0; step < n; step++) {
            givens[path[step]] = step + 1;
            if (step + 1 < n) {
                dirs[path[step]] = dirBetween(w, path[step], path[step + 1]);
                solutionNext[path[step]] = path[step + 1];
            }
        }
        return { width: w, height: h, difficulty, seed, dirs, givens, solutionOrder: path, solutionNext };
    }
    Signpost.generate = generate;
    function evaluate(puzzle, next) {
        const n = puzzle.width * puzzle.height;
        const prev = new Int32Array(n).fill(-1);
        let linkedCount = 0;
        let errorCount = 0;
        for (let i = 0; i < n; i++) {
            const to = next[i];
            if (to >= 0) {
                linkedCount++;
                if (prev[to] !== -1 || !isOnRay(puzzle.width, puzzle.height, i, puzzle.dirs[i], to)) {
                    errorCount++;
                }
                prev[to] = i;
            }
        }
        // Trace chains and infer numbers from any anchor in each chain
        const inferredNum = new Array(n).fill(0);
        const chainId = new Array(n).fill(-1);
        const visited = new Uint8Array(n);
        let nextCid = 0;
        for (let i = 0; i < n; i++) {
            if (prev[i] !== -1 || visited[i])
                continue;
            // Walk forward from chain head
            const chain = [];
            let cur = i;
            while (cur >= 0 && !visited[cur]) {
                visited[cur] = 1;
                chain.push(cur);
                cur = next[cur];
            }
            if (cur >= 0)
                errorCount++; // cycle!
            const cid = chain.length > 1 ? nextCid++ : -1;
            let baseOffset = null;
            let conflict = false;
            for (let pos = 0; pos < chain.length; pos++) {
                const cell = chain[pos];
                chainId[cell] = cid;
                const g = puzzle.givens[cell];
                if (g > 0) {
                    const offset = g - pos;
                    if (baseOffset === null)
                        baseOffset = offset;
                    else if (baseOffset !== offset)
                        conflict = true;
                }
            }
            if (conflict)
                errorCount++;
            if (baseOffset !== null && !conflict) {
                for (let pos = 0; pos < chain.length; pos++) {
                    const num = baseOffset + pos;
                    if (num < 1 || num > n) {
                        errorCount++;
                        break;
                    }
                    inferredNum[chain[pos]] = num;
                }
            }
        }
        // Any unvisited cells belong to pure cycles
        for (let i = 0; i < n; i++)
            if (!visited[i])
                errorCount++;
        const solved = linkedCount === n - 1 &&
            errorCount === 0 &&
            inferredNum.every((num, idx) => num >= 1 && num <= n && (puzzle.givens[idx] === 0 || puzzle.givens[idx] === num));
        return { inferredNum, chainId, linkedCount, targetLinks: n - 1, errorCount, solved };
    }
    Signpost.evaluate = evaluate;
    function explain(game) {
        if (game.won)
            return null;
        const { width: w, height: h, dirs, givens } = game.puzzle;
        const solve = (r) => countSolutions(w, h, dirs, givens, 1, 22000, r);
        const current = solve({ next: game.next });
        if (current.truncated)
            return null;
        // A compatible completion guides which edges to investigate. It cannot
        // establish necessity, which requires a rule or a failed opposite search.
        const order = current.solution ?? solve().solution;
        if (!order)
            return null;
        const next = new Array(w * h).fill(-1);
        for (let i = 1; i < order.length; i++)
            next[order[i - 1]] = order[i];
        const name = (i) => CountHints.cell(w, i);
        const t = hintText;
        const links = dirs.flatMap((dir, from) => rayTargets(w, h, from, dir).map(to => ({ from, to })));
        const names = links.map(({ from, to }) => name(from) + ' → ' + name(to));
        const m = new CountHints.Model(names, links.map(({ from, to }) => game.next[from] === to ? 1 : 0));
        links.forEach(({ from, to }, i) => {
            // The search above verified that all current links can coexist.
            if (current.count && game.next[from] === to) {
                m.add(names[i] + t(' 保留已有连线', ' 保留已有連線', ' keep existing link', ' 既存の線を保つ'), [i], 1);
            }
            const a = givens[from], b = givens[to];
            if (b === 1 || (a && b && b !== a + 1) || (a && !b && givens.includes(a + 1)) || (b && !a && givens.includes(b - 1))) {
                m.add(names[i] + ' (' + (a || '?') + ' → ' + (b || '?') + ')' + t(' 与已知编号顺序冲突，连线', ' 與已知編號順序衝突，連線', ' conflicts with consecutive givens, links', ' 既知の番号と連続しない、線'), [i], 0);
            }
        });
        const all = CountHints.ids(links.length);
        givens.forEach((v, i) => {
            if (v !== w * h)
                m.add(name(i) + t(' 箭头方向的后继', ' 箭頭方向的後繼', ' successor along arrow', ' 矢印上の次のマス'), all.filter(j => links[j].from === i), 1);
            if (v !== 1)
                m.add(name(i) + t(' 指向这里的前驱', ' 指向此處的前驅', ' incoming arrow', ' ここに向かう矢印'), all.filter(j => links[j].to === i), 1);
        });
        const step = current.count ? m.choose((_, on) => on) : null;
        if (step)
            return { ...step, ...links[step.index], action: 'link' };
        // When the board conflicts with the clues, test each suspect link on its
        // own. Otherwise test whether the chain can be completed without a link.
        const fixed = current.count ? game.next : new Array(w * h).fill(-1);
        const action = current.count ? 'link' : 'unlink';
        let example = null;
        for (const [index, { from, to }] of links.entries()) {
            const on = next[from] === to;
            if (on !== Boolean(current.count) || on === (game.next[from] === to))
                continue;
            const opposite = solve({ next: fixed, edge: { from, to, on: !on } });
            if (opposite.count || opposite.truncated) {
                if (!example) {
                    const pos = order.indexOf(from);
                    const segment = order.slice(Math.max(0, pos - 1), pos + 2).map(i => name(i) + '=' + (order.indexOf(i) + 1));
                    const intro = on
                        ? t('以下是可行编号的一段，尚未证明连线唯一。', '以下是可行編號的一段，尚未證明連線唯一。', 'A possible segment. This link is not proven necessary.', '可能な番号の一例です。この線が必須とは限りません。')
                        : t('已有连线无法共存。可按这段可行编号调整，修正方式未必唯一。', '已有連線無法共存。可按這段可行編號調整，修正方式未必唯一。', 'The links conflict. This segment shows one possible repair.', '現在の線は両立しません。修正できる番号の一例です。');
                    example = { index, from, to, on, action, kind: 'example', reason: intro + '\n' + segment.join(' → ') + '\n' + names[index] };
                }
                continue;
            }
            const assumption = on
                ? t('保留已有连线，假设不连', '保留已有連線，假設不連', 'Keep the current links and forbid', '既存の線を保ち、次の線を禁止')
                : t('忽略其他标记，假设连上', '忽略其他標記，假設連上', 'Ignore the other marks and require', '他の印を無視し、次の線を仮定');
            const targets = on ? rayTargets(w, h, from, dirs[from]).filter(i => i !== to) : [to];
            const alternatives = t('按此假设检查箭头所指的格子', '按此假設檢查箭頭所指的格子', 'Test the arrow targets under this assumption', '仮定のもとで矢印の行き先を確認') +
                ' · ' + name(from) + ' → ' + (targets.map(name).join(', ') || '∅');
            const rule = t('从 1 沿箭头依次编号，每格只走一次，且须满足所有已知编号。', '從 1 沿箭頭依序編號，每格只走一次，且須滿足所有已知編號。', 'Start at 1, follow arrows, visit every cell once and respect every given number.', '1 から矢印に従い、指定された番号を守って全マスを一度ずつ通ります。');
            const result = on
                ? t('可行路径为 0 条，所以必须连上。', '可行路徑為 0 條，所以必須連上。', 'No path survives. This link is required.', '経路は 0 通りなので、この線は必須です。')
                : t('可行路径为 0 条，所以必须断开。', '可行路徑為 0 條，所以必須斷開。', 'No path survives. Remove this link.', '経路は 0 通りなので、この線を外します。');
            return { index, from, to, on, action, kind: 'contradiction',
                reason: [assumption + ' ' + names[index], alternatives, rule, result].join('\n') };
        }
        return example;
    }
    Signpost.explain = explain;
    class Game {
        puzzle;
        next;
        history = [];
        started = false;
        won = false;
        constructor(difficulty = 'easy', seed, existing) {
            this.puzzle = existing ?? generate(difficulty, seed);
            this.next = new Array(this.puzzle.width * this.puzzle.height).fill(-1);
        }
        get status() {
            return evaluate(this.puzzle, this.next);
        }
        get canUndo() {
            return this.history.length > 0;
        }
        link(from, to) {
            const n = this.puzzle.width * this.puzzle.height;
            if (from < 0 || from >= n || to < 0 || to >= n || from === to)
                return false;
            if (!isOnRay(this.puzzle.width, this.puzzle.height, from, this.puzzle.dirs[from], to))
                return false;
            if (this.next[from] === to)
                return false;
            // Prevent creating an immediate cycle
            let cur = to;
            while (cur >= 0) {
                if (cur === from)
                    return false;
                cur = this.next[cur];
            }
            this.history.push(this.next.slice());
            // Remove any existing incoming edge into `to`
            for (let i = 0; i < n; i++)
                if (this.next[i] === to)
                    this.next[i] = -1;
            this.next[from] = to;
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        unlink(from) {
            if (from < 0 || from >= this.next.length || this.next[from] === -1)
                return false;
            this.history.push(this.next.slice());
            this.next[from] = -1;
            this.started = true;
            this.won = this.status.solved;
            return true;
        }
        undo() {
            const prev = this.history.pop();
            if (!prev)
                return false;
            this.next = prev;
            this.won = this.status.solved;
            return true;
        }
        reset() {
            this.next.fill(-1);
            this.history.length = 0;
            this.started = false;
            this.won = false;
        }
        hint() {
            return explain(this);
        }
        toJSON() {
            return {
                v: 1,
                difficulty: this.puzzle.difficulty,
                seed: this.puzzle.seed,
                next: this.next.slice(),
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
            if (!Array.isArray(obj.next))
                return null;
            const game = new Game(diff, obj.seed);
            const len = game.next.length;
            if (obj.next.length !== len)
                return null;
            for (let i = 0; i < len; i++) {
                const v = obj.next[i];
                if (typeof v !== 'number' || !Number.isInteger(v) || v < -1 || v >= len)
                    return null;
                game.next[i] = v;
            }
            game.started = game.next.some(v => v >= 0);
            game.won = game.status.solved;
            return game;
        }
    }
    Signpost.Game = Game;
})(Signpost || (Signpost = {}));

// --- src/signpost-ui.ts ---
"use strict";
function signpostGame() {
    const storageKey = 'puzzle.signpost.v1';
    const saved = read(storageKey);
    const savedObj = isObject(saved) ? saved : null;
    const restored = savedObj ? Signpost.Game.restore(savedObj.game) : null;
    let game = restored ?? new Signpost.Game('easy');
    let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
        ? Math.max(0, savedObj.elapsed) : 0;
    let dragFrom = -1;
    let dragX = 0;
    let dragY = 0;
    let hintPair = null;
    let hintAt = 0;
    const CHAIN_LIGHT = ['#dbeafe', '#dcfce7', '#fef3c7', '#fce7f3', '#ede9fe', '#ffedd5'];
    const CHAIN_DARK = ['#1e3554', '#16432b', '#4d3914', '#4f1e36', '#35225c', '#502916'];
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
    function hitCell(x, y, width, height) {
        const { cell, ox, oy } = layout(width, height);
        const c = Math.floor((x - ox) / cell);
        const r = Math.floor((y - oy) / cell);
        if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width)
            return -1;
        return r * game.puzzle.width + c;
    }
    function drawArrow(ctx, cx, cy, r, dir, color) {
        if (dir < 0)
            return;
        const [dr, dc] = PuzzleCore.DIRS8[dir];
        const ang = Math.atan2(dr, dc);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = Math.max(1.8, r * 0.24);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.75, 0);
        ctx.lineTo(r * 0.55, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.85, 0);
        ctx.lineTo(r * 0.15, -r * 0.52);
        ctx.lineTo(r * 0.15, r * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function preview() {
        return svgPreviewById('signpost');
    }
    return puzzleShell.register({
        id: 'signpost',
        title: tx => tx.signpostTitle,
        intro: tx => tx.signpostIntro,
        rules: tx => [tx.signpostRules1, tx.signpostRules2, tx.signpostRules3],
        modeLabels: tx => [tx.signpostModeA, tx.signpostModeB],
        preview,
        resumable: () => !game.won && game.started,
        getInfo: tx => {
            const st = game.status;
            return {
                statLabel: tx.signpostStat,
                statValue: `${st.linkedCount}/${st.targetLinks}`,
                errorCount: st.errorCount,
                progressDone: st.linkedCount,
                progressTotal: st.targetLinks,
                title: tx.signpostReady,
                subtitle: tx.signpostSub,
                won: game.won,
                canUndo: game.canUndo,
                difficulty: game.puzzle.difficulty,
                seed: game.puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            game = new Signpost.Game(diff, seed);
            dragFrom = -1;
            hintPair = null;
        },
        reset: () => {
            game.reset();
            dragFrom = -1;
            hintPair = null;
        },
        undo: () => {
            hintPair = null;
            return game.undo();
        },
        hint: tx => {
            const h = PathHints.signpost(game);
            if (!h)
                return null;
            hintPair = { from: h.from, to: h.to };
            hintAt = performance.now();
            if (h.kind === 'example')
                return h.reason + '\n' + (h.on
                    ? hintText('此方案连接这两格。', '此方案連接這兩格。', 'This option links these cells.', 'この案では両マスをつなぎます。')
                    : hintText('此方案断开这条连线。', '此方案斷開這條連線。', 'This option removes that link.', 'この案では線を外します。'));
            const action = h.on ? tx.signpostHintLink : tx.signpostHintUnlink;
            return h.reason + '\n' + action;
        },
        draw: (ctx, width, height, colors, now) => {
            const { cell, bw, bh, ox, oy } = layout(width, height);
            const { width: w, height: h, dirs, givens } = game.puzzle;
            const st = game.status;
            const palette = colors.dark ? CHAIN_DARK : CHAIN_LIGHT;
            const raySet = dragFrom >= 0 ? new Set(Signpost.rayTargets(w, h, dragFrom, dirs[dragFrom])) : null;
            ctx.fillStyle = colors.dark ? colors.key : colors.surface;
            ctx.fillRect(ox, oy, bw, bh);
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const i = r * w + c;
                    const x = ox + c * cell;
                    const y = oy + r * cell;
                    const cid = st.chainId[i];
                    if (i === dragFrom) {
                        ctx.fillStyle = colors.wash;
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if (raySet && raySet.has(i)) {
                        ctx.fillStyle = colors.dark ? 'rgba(96, 165, 250, 0.22)' : 'rgba(37, 99, 235, 0.14)';
                        ctx.fillRect(x, y, cell, cell);
                    }
                    else if (cid >= 0) {
                        ctx.fillStyle = palette[cid % palette.length];
                        ctx.fillRect(x, y, cell, cell);
                    }
                    // Number (given or inferred)
                    const num = givens[i] > 0 ? givens[i] : st.inferredNum[i];
                    if (num > 0) {
                        const isGiven = givens[i] > 0;
                        ctx.fillStyle = isGiven ? colors.ink : colors.accent;
                        ctx.font = `${isGiven ? 800 : 700} ${Math.round(cell * 0.34)}px system-ui, sans-serif`;
                        ctx.textAlign = 'left';
                        ctx.textBaseline = 'top';
                        ctx.fillText(String(num), x + 6, y + 5);
                    }
                    // Direction arrow or goal star
                    if (dirs[i] >= 0) {
                        const linked = game.next[i] >= 0;
                        drawArrow(ctx, x + cell * 0.62, y + cell * 0.64, cell * 0.2, dirs[i], linked ? colors.accent : colors.muted);
                    }
                    else {
                        // Goal star
                        ctx.fillStyle = '#f5b82e';
                        ctx.font = `700 ${Math.round(cell * 0.38)}px system-ui, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText('★', x + cell * 0.62, y + cell * 0.64);
                    }
                }
            }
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
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = 2.2;
            ctx.strokeRect(ox, oy, bw, bh);
            // Active drag rubber-band
            if (dragFrom >= 0 && !game.won) {
                const fx = ox + ((dragFrom % w) + 0.5) * cell;
                const fy = oy + (Math.floor(dragFrom / w) + 0.5) * cell;
                ctx.save();
                ctx.strokeStyle = colors.accent;
                ctx.lineWidth = 3;
                ctx.setLineDash([5, 4]);
                ctx.beginPath();
                ctx.moveTo(fx, fy);
                ctx.lineTo(dragX, dragY);
                ctx.stroke();
                ctx.restore();
            }
            // Hint highlight
            if (hintPair && now - hintAt < 6000) {
                const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
                const fx = ox + ((hintPair.from % w) + 0.5) * cell;
                const fy = oy + (Math.floor(hintPair.from / w) + 0.5) * cell;
                const tx = ox + ((hintPair.to % w) + 0.5) * cell;
                const ty = oy + (Math.floor(hintPair.to / w) + 0.5) * cell;
                ctx.save();
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 3.5 + pulse * 2;
                ctx.strokeRect(ox + (hintPair.from % w) * cell + 2, oy + Math.floor(hintPair.from / w) * cell + 2, cell - 4, cell - 4);
                ctx.beginPath();
                ctx.moveTo(fx, fy);
                ctx.lineTo(tx, ty);
                ctx.stroke();
                ctx.restore();
            }
        },
        onPointerDown: (x, y, button, altMode, width, height) => {
            if (game.won)
                return false;
            const idx = hitCell(x, y, width, height);
            if (idx < 0)
                return false;
            hintPair = null;
            if (button === 2 || altMode) {
                dragFrom = -1;
                return game.unlink(idx);
            }
            if (game.puzzle.dirs[idx] >= 0) {
                dragFrom = idx;
                dragX = x;
                dragY = y;
            }
            return false;
        },
        onPointerMove: (x, y, _buttons, _altMode, _width, _height) => {
            if (dragFrom >= 0) {
                dragX = x;
                dragY = y;
            }
            return false;
        },
        onPointerUp: (x, y, _button, _altMode, width, height) => {
            if (dragFrom < 0)
                return false;
            const from = dragFrom;
            dragFrom = -1;
            const to = hitCell(x, y, width, height);
            if (to < 0 || to === from)
                return false;
            return game.link(from, to);
        },
        onPointerLeave: () => { dragFrom = -1; },
        clearTransient: () => { dragFrom = -1; hintPair = null; },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    });
}
registerBundle('signpost', () => [signpostGame()]);
