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
    // The order must depend only on pipe shape, even while the player rotates a piece.
    function rotations(mask) {
        return [...new Set([0, 1, 2, 3].map(k => rotateCW(mask, k)))].sort((a, b) => a - b);
    }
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
    const arrows = ['↑', '→', '↓', '←'];
    const show = (mask) => arrows.filter((_, d) => mask & (1 << d)).join('');
    const facing = (d) => 1 << ((d + 2) % 4);
    /**
     * A piece may face only a neighbor that can reciprocate. Reject a cycle of
     * mandatory edges or a cut with no possible edge back to the hub.
     */
    function propagate(domains, neighbors, root, onFixed) {
        let changed = true;
        while (changed) {
            changed = false;
            for (const [i, domain] of domains.entries()) {
                const kept = domain.filter(mask => neighbors[i].every((j, d) => {
                    const open = !!(mask & (1 << d));
                    return j < 0 ? !open : domains[j].some(other => !!(other & facing(d)) === open);
                }));
                if (!kept.length)
                    return { type: 'empty', index: i };
                if (kept.length === domain.length)
                    continue;
                domains[i] = kept;
                if (kept.length === 1)
                    onFixed?.(i, domain);
                changed = true;
            }
        }
        const parent = domains.map((_, i) => i);
        function find(i) {
            while (parent[i] !== i)
                i = parent[i];
            return i;
        }
        const reachable = new Set([root]);
        for (const i of reachable) {
            for (const [d, j] of neighbors[i].entries()) {
                if (j < 0 || !domains[i].some(mask => mask & (1 << d)))
                    continue;
                reachable.add(j);
                if (i > j || !domains[i].every(mask => mask & (1 << d)))
                    continue;
                const a = find(i), b = find(j);
                if (a === b)
                    return { type: 'loop', index: i, neighbor: j };
                parent[a] = b;
            }
        }
        return reachable.size === domains.length ? null :
            { type: 'disconnected', index: domains.findIndex((_, i) => !reachable.has(i)) };
    }
    /** Derive every hint from the rotatable shapes, board boundary and hub. */
    function explain(game) {
        if (game.won || game.status.solved)
            return null;
        const { size: n, root } = game.puzzle;
        const current = game.masks;
        const domains = current.map(rotations);
        const neighbors = current.map((_, i) => [
            i >= n ? i - n : -1, i % n < n - 1 ? i + 1 : -1,
            i + n < n * n ? i + n : -1, i % n ? i - 1 : -1,
        ]);
        const cell = (i) => `R${Math.floor(i / n) + 1}C${i % n + 1}`;
        const step = (index, target, kind, why) => {
            const turns = [1, 2, 3].find(k => rotateCW(current[index], k) === target);
            const rotation = `${cell(index)}  ${show(current[index])} ↻ ×${turns} = ${show(target)}`;
            return { index, turns, kind, reason: why + '\n' + rotation };
        };
        let direct = null;
        const conflict = propagate(domains, neighbors, root, (i, before) => {
            const target = domains[i][0];
            if (direct || target === current[i])
                return;
            // Record the neighbors' options at the time of deduction, before using this result.
            const evidence = neighbors[i].flatMap((j, d) => {
                if (j < 0)
                    return [arrows[d] + ' ×'];
                const options = domains[j];
                const open = options.every(m => m & facing(d));
                if (!open && options.some(m => m & facing(d)))
                    return [];
                return [`${arrows[d]} ${cell(j)} [${options.map(show).join('/')}] ${open ? '✓' : '×'}`];
            });
            direct = step(i, target, 'rule', hintText('管口不能朝外，相邻两格的接口必须匹配。逐格排除后，✓ 必须接通，× 必须封闭。', '管口不能朝外，相鄰兩格的介面必須匹配。逐格排除後，✓ 必須接通，× 必須封閉。', 'No pipe can face outside. Match neighboring ends. After eliminating incompatible rotations, ✓ must connect and × must close.', '外向きは禁止です。隣のマスと合わない向きを順に除くと、✓ は接続、× は閉じる必要があります。') + '\n' + evidence.join('   ') + '\n' + cell(i) + ' [' + before.map(show).join('/') + '] ⇒ ' + show(target));
        });
        if (conflict)
            return null;
        if (direct)
            return direct;
        // Enumerate complete matching, connected, loop-free layouts. A cutoff never proves uniqueness.
        const completions = [];
        let budget = 2000;
        let truncated = false;
        function search(state) {
            let next = -1;
            for (const [i, domain] of state.entries()) {
                if (domain.length > 1 && (next < 0 || domain.length < state[next].length))
                    next = i;
            }
            if (next < 0) {
                completions.push(state.map(options => options[0]));
                return;
            }
            for (const mask of state[next]) {
                if (--budget < 0 || completions.length >= 64) {
                    truncated = true;
                    return;
                }
                // Propagation replaces entire domains, so other branches can share unchanged arrays.
                const branch = state.slice();
                branch[next] = [mask];
                if (!propagate(branch, neighbors, root))
                    search(branch);
                if (truncated)
                    return;
            }
        }
        search(domains);
        if (!completions.length)
            return null;
        if (!truncated) {
            const forced = current.findIndex((mask, i) => mask !== completions[0][i]
                && completions.every(plan => plan[i] === completions[0][i]));
            if (forced >= 0) {
                const target = completions[0][forced];
                const count = completions.length;
                const rejected = domains[forced].filter(m => m !== target).map(mask => {
                    const trial = domains.slice();
                    trial[forced] = [mask];
                    const fail = propagate(trial, neighbors, root);
                    const assumption = `${cell(forced)} ${show(mask)} ⇒ `;
                    if (!fail)
                        return assumption + hintText('继续尝试其余格的全部方向，完整接法为 0。', '繼續嘗試其餘格的全部方向，完整接法為 0。', 'No completion after testing all remaining rotations.', '残りの向きをすべて試しても完成形は 0 通りです。');
                    const at = cell(fail.index);
                    if (fail.type === 'loop')
                        return assumption + at + '–' + cell(fail.neighbor) + hintText(' 必须接通，但两格已有通路，会成环。', ' 必須接通，但兩格已有通路，會成環。', ' must connect, closing a loop on an existing path.', ' は接続が必要ですが、既存の経路とループになります。');
                    return assumption + at + (fail.type === 'empty' ? hintText(' 没有能匹配邻格的方向。', ' 沒有能匹配鄰格的方向。', ' has no rotation matching its neighbors.', ' は隣に合う向きがありません。') : hintText(' 已无通往电源的路径。', ' 已無通往電源的路徑。', ' cannot reach the hub.', ' から電源に届きません。'));
                });
                return step(forced, target, 'contradiction', hintText(`检查所有剩余方向，接口相配、全盘连通且无环的接法共 ${count} 种。排除其他方向的依据如下。`, `檢查所有剩餘方向，介面相配、全盤連通且無環的接法共 ${count} 種。排除其他方向的依據如下。`, `Testing all rotations gives ${count} connected, loop-free layouts with matching ends. Other directions fail as follows.`, `全方向を試すと、接続が一致して全マスがループなしで通電する配置は ${count} 通りです。他の向きは次の理由で除外できます。`) + '\n' + rejected.join('\n'));
            }
        }
        // Keep the longest viable row-major prefix. Even if only one of several suggested
        // quarter turns is applied, the prefix never shrinks and the selected branch stays stable.
        let viable = completions;
        const premises = [];
        for (const [i, mask] of current.entries()) {
            const matching = viable.filter(plan => plan[i] === mask);
            if (matching.length) {
                // Only orientations that excluded at least one layout are assumptions.
                if (matching.length < viable.length) {
                    premises.push(`${cell(i)} ${show(mask)} (${viable.length} → ${matching.length})`);
                }
                viable = matching;
                continue;
            }
            const plan = viable[0];
            const target = plan[i];
            const count = completions.length;
            const left = viable.length;
            const options = new Set(viable.map(layout => layout[i]));
            if (!truncated && premises.length && options.size === 1) {
                const keep = premises.join(' · ');
                const required = `${cell(i)} ${show(target)}`;
                return step(i, target, 'conditional', hintText(`全盘连通、接口匹配且无环的完整接法有 ${count} 种。若保留以下方向，接法会依次减少。\n${keep}\n剩下的 ${left} 种都要求 ${required}。改变前提时，这一格还有其他可行方向。`, `全盤連通、介面匹配且無環的完整接法有 ${count} 種。若保留以下方向，接法會依次減少。\n${keep}\n剩下的 ${left} 種都要求 ${required}。改變前提時，這一格還有其他可行方向。`, `There are ${count} connected, loop-free layouts with matching ends. Keeping these rotations narrows them down.\n${keep}\nAll remaining layouts (${left}) require ${required}. Other directions work if earlier rotations change.`, `接続が一致し、ループなしで全マスが通電する配置は ${count} 通りです。次の向きを保つと候補が順に減ります。\n${keep}\n残る ${left} 通りでは必ず ${required} になります。前提を変えれば別の向きも可能です。`));
            }
            const links = neighbors[i].flatMap((j, d) => target & (1 << d)
                ? [`${arrows[d]} ${cell(j)} [${show(plan[j])}]`] : []);
            const choices = `${cell(i)} [${[...options].map(show).join('/')}]`;
            const why = truncated ? hintText(`已找到 ${count} 种完整接法，搜索到达上限。这是可行选择，未证明唯一。`, `已找到 ${count} 種完整接法，搜尋達到上限。這是可行選擇，未證明唯一。`, `Search stopped at its limit after finding ${count} layouts. This choice works, but is not proven necessary.`, `${count} 通りの完成形を見つけて探索上限に達しました。これは一例で、唯一とは限りません。`) : hintText(`有 ${count} 种完整接法。按行保留前面已兼容的方向后，还剩 ${left} 种。${choices} 中的方向都可行，以下选其中一种。`, `有 ${count} 種完整接法。按行保留前面已相容的方向後，還剩 ${left} 種。${choices} 中的方向都可行，以下選其中一種。`, `There are ${count} layouts. Keeping compatible earlier tiles in row order leaves ${left}. Any direction in ${choices} works. Here is one option.`, `完成形は ${count} 通りです。行ごとに先頭から合う向きを保つと ${left} 通り残ります。${choices} のどの向きでも完成できるため、ここでは一例を選びます。`);
            return step(i, target, 'choice', why + '\n' + hintText('这条无环接法能让全盘通电，目标格对接', '這條無環接法能讓全盤通電，目標格對接', 'This loop-free layout powers all tiles. Connect to', '全マスがループなしで通電するこの配置での接続先') + ' ' + links.join('   '));
        }
        return null;
    }
    Net.explain = explain;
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
            return explain(this);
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
                if (typeof m !== 'number' || !rotations(game.puzzle.initialMasks[i]).includes(m))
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
        return svgPreviewById('net');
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
            const action = tx.netHintRotate;
            return h.reason + '\n' + action;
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
