"use strict";
// --- src/puzzle-core.ts ---
"use strict";
function hintText(zhCN, zhTW, en, ja) {
    const lang = typeof document === 'undefined' ? 'en' : document.documentElement?.lang;
    switch (lang) {
        case 'zh-CN': return zhCN;
        case 'zh-TW': return zhTW;
        case 'ja': return ja;
        default: return en;
    }
}
var PuzzleCore;
(function (PuzzleCore) {
    PuzzleCore.DIFFICULTIES = ['easy', 'medium', 'hard'];
    function hashSeed(seed) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < seed.length; i++) {
            h ^= seed.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        return h || 1;
    }
    PuzzleCore.hashSeed = hashSeed;
    function createRng(seed) {
        let s = hashSeed(seed);
        return () => {
            s = (s + 0x6d2b79f5) >>> 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    PuzzleCore.createRng = createRng;
    const SEED_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    function randomSeed(length = 6) {
        let out = '';
        for (let i = 0; i < length; i++) {
            out += SEED_CHARS[Math.floor(Math.random() * SEED_CHARS.length)];
        }
        return out;
    }
    PuzzleCore.randomSeed = randomSeed;
    function normalizeSeed(raw) {
        if (!raw)
            return randomSeed();
        const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
        return cleaned || randomSeed();
    }
    PuzzleCore.normalizeSeed = normalizeSeed;
    function shuffle(items, rng) {
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = items[i];
            items[i] = items[j];
            items[j] = tmp;
        }
        return items;
    }
    PuzzleCore.shuffle = shuffle;
    function randInt(rng, min, max) {
        return min + Math.floor(rng() * (max - min + 1));
    }
    PuzzleCore.randInt = randInt;
    // Given an impossible assumption, keep just the rules needed to refute it.
    // This is inclusion-minimal, not necessarily the shortest proof.
    function minimalConflict(rules, possible) {
        const proof = rules.slice();
        for (let i = proof.length - 1; i >= 0; i--) {
            const others = proof.filter((_, j) => i !== j);
            if (!possible(others))
                proof.splice(i, 1);
        }
        return proof;
    }
    PuzzleCore.minimalConflict = minimalConflict;
    function traceContradiction(worlds, rules, allows) {
        const proof = minimalConflict(rules, subset => worlds.some(world => subset.every(rule => allows(rule, world))));
        let active = worlds;
        return proof.map(rule => {
            const eliminated = [];
            active = active.filter(world => {
                if (allows(rule, world))
                    return true;
                eliminated.push(world);
                return false;
            });
            return { rule, remaining: active.length, eliminated };
        });
    }
    PuzzleCore.traceContradiction = traceContradiction;
    function generateLatinSquare(n, rng) {
        const grid = new Array(n * n).fill(0);
        const rowMask = new Int32Array(n);
        const colMask = new Int32Array(n);
        const digits = [];
        for (let d = 1; d <= n; d++)
            digits.push(d);
        function fill(idx) {
            if (idx === n * n)
                return true;
            const r = Math.floor(idx / n);
            const c = idx % n;
            const used = rowMask[r] | colMask[c];
            const order = shuffle(digits.slice(), rng);
            for (const d of order) {
                const bit = 1 << d;
                if (used & bit)
                    continue;
                grid[idx] = d;
                rowMask[r] = rowMask[r] | bit;
                colMask[c] = colMask[c] | bit;
                if (fill(idx + 1))
                    return true;
                rowMask[r] = rowMask[r] ^ bit;
                colMask[c] = colMask[c] ^ bit;
            }
            grid[idx] = 0;
            return false;
        }
        fill(0);
        return grid;
    }
    PuzzleCore.generateLatinSquare = generateLatinSquare;
    PuzzleCore.DIRS4 = [
        [-1, 0], [1, 0], [0, -1], [0, 1],
    ];
    PuzzleCore.DIRS8 = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1], [0, 1],
        [1, -1], [1, 0], [1, 1],
    ];
    class UnionFind {
        parent;
        rank;
        components;
        constructor(size) {
            this.parent = new Int32Array(size);
            this.rank = new Uint8Array(size);
            this.components = size;
            for (let i = 0; i < size; i++)
                this.parent[i] = i;
        }
        find(x) {
            let r = x;
            while (this.parent[r] !== r)
                r = this.parent[r];
            let cur = x;
            while (cur !== r) {
                const next = this.parent[cur];
                this.parent[cur] = r;
                cur = next;
            }
            return r;
        }
        union(a, b) {
            const ra = this.find(a);
            const rb = this.find(b);
            if (ra === rb)
                return false;
            const rka = this.rank[ra];
            const rkb = this.rank[rb];
            if (rka < rkb)
                this.parent[ra] = rb;
            else if (rka > rkb)
                this.parent[rb] = ra;
            else {
                this.parent[rb] = ra;
                this.rank[ra] = rka + 1;
            }
            this.components--;
            return true;
        }
    }
    PuzzleCore.UnionFind = UnionFind;
})(PuzzleCore || (PuzzleCore = {}));

// --- src/number-hints.ts ---
"use strict";
// Small finite-domain puzzles. Each clue returns the values it can still
// support at each cell, in cell order. Bit (d - 1) represents digit d.
var NumberHints;
(function (NumberHints) {
    function coord(i, w) {
        return `R${Math.floor(i / w) + 1}C${i % w + 1}`;
    }
    NumberHints.coord = coord;
    function bit(d) { return 1 << (d - 1); }
    NumberHints.bit = bit;
    function digits(mask) {
        const result = [];
        for (let d = 1; mask; d++, mask >>>= 1)
            if (mask & 1)
                result.push(d);
        return result;
    }
    NumberHints.digits = digits;
    function tuples(length, mask, distinct) {
        const rows = [];
        const row = [];
        function visit(left) {
            if (row.length === length) {
                rows.push(row.slice());
                return;
            }
            for (const d of digits(left)) {
                row.push(d);
                visit(distinct ? left ^ bit(d) : left);
                row.pop();
            }
        }
        visit(mask);
        return rows;
    }
    NumberHints.tuples = tuples;
    function table(cells, label, choices, symbol = String) {
        return {
            cells, label,
            supports(masks) {
                const allowed = cells.map(() => 0);
                let count = 0;
                const examples = [];
                outer: for (const row of choices) {
                    for (let k = 0; k < cells.length; k++) {
                        if (!(bit(row[k]) & masks[cells[k]]))
                            continue outer;
                    }
                    for (let k = 0; k < cells.length; k++)
                        allowed[k] |= bit(row[k]);
                    if (++count <= 2)
                        examples.push(row.map(symbol).join(''));
                }
                if (count <= 2)
                    return { allowed, example: examples.join(' / ') };
                const common = allowed.map(mask => mask & (mask - 1) ? '□' : symbol(digits(mask)[0]));
                const fixed = common.some(d => d !== '□') ? ' ' + common.join('') : '';
                const countLabel = hintText(`${count} 种排列`, `${count} 種排列`, `${count} arrangements`, `${count} 通り`);
                return { allowed, example: countLabel + fixed };
            },
        };
    }
    NumberHints.table = table;
    function lines(n, make) {
        const result = [];
        for (const row of [true, false]) {
            for (let k = 0; k < n; k++) {
                const cells = Array.from({ length: n }, (_, j) => row ? k * n + j : j * n + k);
                result.push(make(cells, (row ? 'R' : 'C') + (k + 1), row, k));
            }
        }
        return result;
    }
    NumberHints.lines = lines;
    function distinct(n) {
        return hintText(`1–${n} 不重复`, `1–${n} 不重複`, `1–${n}, no repeats`, `1–${n} は重複不可`);
    }
    NumberHints.distinct = distinct;
    function conclude(index, w, previous, value, evidence, forced, symbol = String, contradiction = false) {
        const cell = coord(index, w);
        const change = previous ? `${symbol(previous)} → ${symbol(value)}` : symbol(value);
        const title = forced
            ? previous ? hintText('修正', '修正', 'Correction', '修正') : hintText('只剩', '只剩', 'Only possibility', '残る候補')
            : hintText('可行示例，未证明唯一', '可行範例，未證明唯一', 'One completion, uniqueness unproven', '解の一例（一意性は未確認）');
        const kind = !forced ? 'choice' : contradiction ? 'contradiction' : 'rule';
        return { index, value, fix: previous !== 0, kind, reason: `${evidence}\n${title} → ${cell} = ${change}` };
    }
    NumberHints.conclude = conclude;
    function explainStep(step) {
        const lines = new Set();
        const seen = new Set();
        function visit(s) {
            if (seen.has(s))
                return;
            seen.add(s);
            s.parents.forEach(visit);
            lines.add(s.text);
        }
        if (step)
            visit(step);
        return [...lines];
    }
    // A line may contain several previously narrowed cells. Relax their masks
    // one at a time to omit any premises that are unnecessary for this step.
    function reduction(trace, rule, earlier, previous, k, before, after) {
        const { w, all, display } = trace;
        const i = rule.cells[k];
        const inputs = previous.slice();
        inputs[i] = all;
        const parents = [];
        for (const j of rule.cells) {
            const parent = earlier[j];
            if (!parent || i === j)
                continue;
            inputs[j] = all;
            if ((rule.supports(inputs).allowed[k] & before) !== after) {
                inputs[j] = previous[j];
                parents.push(parent);
            }
        }
        const { allowed, example, detail } = rule.supports(inputs);
        const note = detail?.(k) ?? example;
        const clue = rule.label + (note ? ` (${note})` : '');
        let candidates = display(after);
        const prior = trace.steps[i];
        if (allowed[k] !== after && prior) {
            parents.push(prior);
            candidates = `${display(before)} ∩ ${display(allowed[k])} = ${display(after)}`;
        }
        return { text: `${clue} → ${coord(i, w)} ∈ ${candidates}`, parents };
    }
    // In explanation mode read all rules from one snapshot per round, so that
    // independent clues can be shown before deductions that depend on them.
    // Search can instead apply reductions immediately.
    function narrow(rules, masks, trace) {
        let changed;
        do {
            changed = false;
            const previous = trace ? masks.slice() : masks;
            const earlier = trace?.steps.slice();
            for (const rule of rules) {
                const { allowed } = rule.supports(previous);
                for (let k = 0; k < rule.cells.length; k++) {
                    const i = rule.cells[k];
                    const before = masks[i];
                    const after = before & allowed[k];
                    if (!after)
                        return rule.label;
                    if (before === after)
                        continue;
                    if (trace && earlier)
                        trace.steps[i] = reduction(trace, rule, earlier, previous, k, before, after);
                    masks[i] = after;
                    changed = true;
                }
            }
        } while (changed);
        return null;
    }
    function smallest(masks) {
        let index = -1;
        let best = Infinity;
        for (let i = 0; i < masks.length; i++) {
            const mask = masks[i];
            if (!(mask & (mask - 1)))
                continue;
            const count = digits(mask).length;
            if (count < best) {
                best = count;
                index = i;
            }
        }
        return index;
    }
    function explain(w, maxDigit, values, rules, principle, givens = [], symbol = String) {
        const all = (1 << maxDigit) - 1;
        const display = (mask) => `{${digits(mask).map(symbol).join(',')}}`;
        // Membership in a clue identifies playable cells even when the puzzle
        // contains no answers, e.g. dark squares in Cross Sums or mirrors.
        const active = new Set(rules.flatMap(rule => rule.cells));
        const start = values.map((v, i) => !active.has(i) ? 0 : v ? bit(v) : all);
        let fix = -1;
        // Bounded lookahead. A cutoff never counts as a contradiction. If a board
        // has another valid solution, respect it rather than "correcting" the player.
        let nodes = 400;
        function search(masks, depth = 0) {
            if (--nodes < 0)
                return null;
            const conflict = narrow(rules, masks);
            if (conflict)
                return conflict;
            const i = smallest(masks);
            if (i < 0)
                return masks.map(m => m ? digits(m)[0] : 0);
            const failures = [];
            for (const d of digits(masks[i])) {
                const next = masks.slice();
                next[i] = bit(d);
                const result = search(next, depth + 1);
                if (typeof result !== 'string')
                    return result;
                if (depth === 0)
                    failures.push(`${symbol(d)} × ${result}`);
            }
            if (depth === 0)
                return `${coord(i, w)} [${failures.join(', ')}]`;
            return hintText('所有分支均矛盾', '所有分支均矛盾', 'all branches conflict', '全分岐で矛盾');
        }
        // First establish that the player's entries are jointly extendable.
        // Rebuild from visible givens only after an actual contradiction.
        const current = search(start.slice());
        if (current === null)
            return null;
        let witness;
        if (typeof current === 'string') {
            const base = start.map((mask, i) => !mask ? 0 : givens[i] ? bit(givens[i]) : all);
            const rebuilt = search(base);
            if (!Array.isArray(rebuilt))
                return null;
            witness = rebuilt;
            fix = values.findIndex((v, i) => active.has(i) && v && v !== witness[i]);
            if (fix < 0)
                return null;
            values.forEach((v, i) => { if (active.has(i) && v !== witness[i])
                start[i] = all; });
        }
        else
            witness = current;
        if (fix < 0 && !start.includes(all))
            return null;
        const masks = start.slice();
        const steps = [];
        if (narrow(rules, masks, { w, all, steps, display }))
            return null;
        // Prefer the shortest proof, usually a single local clue. An incorrect
        // player entry still takes priority over filling another blank.
        let index = fix;
        let best = Infinity;
        if (fix < 0) {
            masks.forEach((mask, i) => {
                if (start[i] !== all || (mask & (mask - 1)))
                    return;
                const length = explainStep(steps[i]).join('\n').length;
                if (length < best) {
                    best = length;
                    index = i;
                }
            });
        }
        if (index < 0)
            index = smallest(masks);
        if (index < 0)
            return null;
        const candidates = digits(masks[index]);
        const value = candidates.length === 1 ? candidates[0] : witness[index];
        const lines = [principle];
        if (typeof current === 'string')
            lines.unshift(hintText('现有填写矛盾。从题目线索重新推导。', '現有填寫矛盾。從題目線索重新推導。', 'The entries conflict. Rebuild from the clues.', '記入に矛盾があります。手掛かりから再計算します。') + ' × ' + current);
        if (steps[index])
            lines.push(...explainStep(steps[index]));
        else {
            const rule = rules.find(r => r.cells.includes(index));
            lines.push(`${rule.label} → ${coord(index, w)} ∈ ${display(masks[index])}`);
        }
        let forced = true;
        for (const d of digits(masks[index] & ~bit(value))) {
            const trial = masks.slice();
            trial[index] = bit(d);
            const result = search(trial);
            if (typeof result !== 'string') {
                forced = false;
                break;
            }
            lines.push(`${coord(index, w)} = ${symbol(d)} → × ${result}`);
        }
        return conclude(index, w, values[index], value, lines.join('\n'), forced, symbol, candidates.length > 1);
    }
    NumberHints.explain = explain;
})(NumberHints || (NumberHints = {}));

// --- src/count-hints.ts ---
"use strict";
/** A rule counts selected candidates. Marks are 0 undecided, 1 in, 2 out.
 * Non-contiguous counts matter at loop vertices, where degree one is illegal. */
var CountHints;
(function (CountHints) {
    // Only memoize the outcome of individual assumption checks on immutable clues.
    // Never cache a completed board, player marks or a localized explanation.
    const checked = new WeakMap();
    function forcedValue(search, index) {
        let facts = checked.get(search.source);
        if (!facts) {
            facts = new Map();
            checked.set(search.source, facts);
        }
        if (!facts.has(index)) {
            const yes = search.check({ index, on: true });
            const no = search.check({ index, on: false });
            const forced = yes.count && !no.count && !no.truncated ? true
                : no.count && !yes.count && !yes.truncated ? false : null;
            facts.set(index, forced);
        }
        return facts.get(index) ?? null;
    }
    CountHints.cell = (w, i) => `R${Math.floor(i / w) + 1}C${i % w + 1}`;
    CountHints.ids = (n) => Array.from({ length: n }, (_, i) => i);
    CountHints.cells = (w, h) => CountHints.ids(w * h).map(i => CountHints.cell(w, i));
    const choice = (on) => on ? hintText('选中', '選取', 'select', '選択') : hintText('排除', '排除', 'exclude', '除外');
    function amounts(rule) {
        const a = rule.allowed;
        if (a.length < 2 || !a.every((v, i) => v === a[0] + i))
            return a.join('/');
        if (a[0] === 0)
            return '≤' + a[a.length - 1];
        if (a[a.length - 1] === rule.ids.length)
            return '≥' + a[0];
        return a[0] + '–' + a[a.length - 1];
    }
    function counts(rule, yes, left) {
        const need = amounts(rule);
        return rule.label.trimEnd() + hintText(`需选 ${need}，已选 ${yes}，未定 ${left}`, `需選 ${need}，已選 ${yes}，未定 ${left}`, ` needs ${need}, with ${yes} selected and ${left} open`, `は必要数 ${need}、選択済み ${yes}、未定 ${left}`);
    }
    function explain(steps, names, showTargets = false) {
        let first = '';
        const lines = new Set();
        const seen = new Set();
        function visit(step) {
            if (seen.has(step))
                return;
            seen.add(step);
            step.parents.forEach(visit);
            const result = step.on ? hintText('剩余全选', '剩餘全選', 'select all remaining', '残りをすべて選択')
                : hintText('剩余全排除', '剩餘全排除', 'exclude all remaining', '残りをすべて除外');
            const where = step.free.length <= 3 && (showTargets || !steps.includes(step)) ? ' (' + step.free.map(i => names[i]).join(', ') + ')' : '';
            const premise = counts(step.rule, step.yes, step.free.length);
            if (!first)
                first = premise;
            lines.add(step.rule.describe?.(step.free) ?? (premise + ' → ' + result + where));
        }
        steps.forEach(visit);
        return { first, lines: Array.from(lines) };
    }
    class Model {
        names;
        marks;
        placementsOnly;
        rules = [];
        constructor(names, marks, placementsOnly = false) {
            this.names = names;
            this.marks = marks;
            this.placementsOnly = placementsOnly;
        }
        add(label, group, allowed, describe) {
            const rule = { label, ids: group, allowed: typeof allowed === 'number' ? [allowed] : allowed };
            if (describe)
                rule.describe = describe;
            this.rules.push(rule);
        }
        // The propagation engine never reads the reference solution.
        propagate(state) {
            const proofs = new Map();
            for (let changed = true; changed;) {
                changed = false;
                for (const rule of this.rules) {
                    const free = rule.ids.filter(i => state[i] === 0);
                    const yes = rule.ids.filter(i => state[i] === 1).length;
                    const possible = rule.allowed.filter(n => n >= yes && n <= yes + free.length);
                    if (possible.length > 1)
                        continue;
                    const parents = [...new Set(rule.ids.flatMap(i => proofs.get(i) ?? []))];
                    if (!possible.length)
                        return { proofs, conflict: { rule, yes, free, parents } };
                    if (!free.length || (possible[0] !== yes && possible[0] !== yes + free.length))
                        continue;
                    const step = { rule, yes, free, parents, on: possible[0] !== yes };
                    for (const i of free) {
                        state[i] = step.on ? 1 : 2;
                        proofs.set(i, step);
                    }
                    changed = true;
                }
            }
            return { proofs, conflict: null };
        }
        /** Only report facts implied by the rules. A player mark may be a hypothesis,
         * never a reason to select a particular branch in the search. */
        choose(eligible, search) {
            const valid = (i, on) => this.marks[i] !== (on ? 1 : 2) && eligible(i, on) && (!this.placementsOnly || on || this.marks[i] === 1);
            const options = CountHints.ids(this.names.length).filter(i => eligible(i, true) || eligible(i, false));
            const filled = options.filter(i => this.marks[i] !== 0);
            const unmarked = options.filter(i => this.marks[i] === 0);
            const blank = this.names.map(() => 0);
            const given = this.propagate([...blank]);
            if (given.conflict)
                return null;
            const hint = (index, on, reset, focus, deductions, result, assumption) => {
                const reminder = reset ? hintText('从题面重新推导，忽略未经证实的标记。', '從題面重新推導，忽略未經證實的標記。', 'Start from the clues alone, ignoring player marks unless proven.', '未確認の印を使わず、問題の条件だけで考えます。') : '';
                const conclusion = result + '\n' + this.names[index] + ' → ' + choice(on);
                const reason = [reminder, assumption, ...deductions, conclusion].filter(Boolean).join('\n');
                const move = { index, on, reason, kind: assumption ? 'contradiction' : 'rule' };
                // A short local deduction is already readable in a single hint.
                if (deductions.length >= 2 || (assumption && deductions.length)) {
                    move.proof = { focus: [reminder, focus].filter(Boolean).join('\n'), assumption, deductions, conclusion };
                }
                return move;
            };
            const startingClue = (i, base) => {
                const rule = this.rules.find(r => r.ids.includes(i));
                return rule ? counts(rule, rule.ids.filter(j => base[j] === 1).length, rule.ids.filter(j => !base[j]).length) : '';
            };
            const direct = (keys, proofs, reset) => {
                const forced = keys.filter(i => proofs.has(i) && valid(i, proofs.get(i).on));
                if (!forced.length)
                    return null;
                const i = forced.find(j => !proofs.get(j).parents.length) ?? forced[0];
                const step = proofs.get(i);
                const { first, lines } = explain([step], this.names);
                const result = lines.pop();
                return hint(i, step.on, reset, first, lines, result);
            };
            const fix = direct(filled, given.proofs, true);
            if (fix)
                return fix;
            const assume = (i, on) => hintText('假设', '假設', 'Suppose we ', '仮に') + choice(on) + ' ' + this.names[i];
            const refute = (i, base, reset) => {
                for (const on of [true, false]) {
                    if (!valid(i, !on))
                        continue;
                    const state = [...base];
                    state[i] = on ? 1 : 2;
                    const fail = this.propagate(state).conflict;
                    if (!fail)
                        continue;
                    const conflict = counts(fail.rule, fail.yes, fail.free.length) +
                        hintText('，无法满足。', '，無法滿足。', ', impossible.', 'で矛盾。');
                    return hint(i, !on, reset, startingClue(i, base), explain(fail.parents, this.names).lines, conflict, assume(i, on));
                }
                return null;
            };
            const complete = (i, base, reset) => {
                if (!search)
                    return null;
                const on = forcedValue(search, i);
                if (on === null || !valid(i, on))
                    return null;
                // Show concrete consequences of the rejected assumption before the global check.
                const state = [...base];
                state[i] = on ? 2 : 1;
                const before = [...state];
                const trial = this.propagate(state);
                const nearby = Array.from(new Set(trial.proofs.values()))
                    .filter(step => step.rule.ids.includes(i) && step.parents.length === 0).slice(0, 2);
                const evidence = nearby.length ? explain(nearby, this.names, true).lines :
                    this.rules.filter(rule => rule.ids.includes(i)).slice(0, 2).map(rule => counts(rule, rule.ids.filter(j => before[j] === 1).length, rule.ids.filter(j => !before[j]).length));
                return hint(i, on, reset, startingClue(i, base), [...evidence, search.rules], hintText('逐一排查后，此假设下的完整解有 0 个，反过来则能完成棋盘。', '逐一排查後，此假設下的完整解有 0 個，反過來則能完成棋盤。', 'Exhaustive search rules this out. The opposite admits a complete board.', '仮定に合う完成形は0通りで、逆の場合は完成できます。'), assume(i, !on));
            };
            // A player can make several mutually consistent yet impossible marks.
            // Use only facts proved from clues. Unverified marks cannot be premises.
            const trusted = [...blank];
            let ignored = false;
            for (const i of filled) {
                const forced = given.proofs.get(i)?.on ?? (search ? forcedValue(search, i) : null);
                if (forced !== null && this.marks[i] === (forced ? 1 : 2)) {
                    trusted[i] = this.marks[i];
                }
                else {
                    ignored = true;
                    if (forced === null || !valid(i, forced))
                        continue;
                    const correction = refute(i, blank, true) ?? complete(i, blank, true);
                    if (correction)
                        return correction;
                }
            }
            const live = filled.length ? this.propagate([...trusted]) : given;
            if (live.conflict)
                return null;
            const obvious = direct(unmarked, live.proofs, ignored);
            if (obvious)
                return obvious;
            const unresolved = unmarked.filter(i => !live.proofs.has(i));
            for (const i of unresolved.slice(0, 24)) {
                const proof = refute(i, trusted, ignored);
                if (proof)
                    return proof;
            }
            // A placement-only client cannot consume exclusions. The first several
            // cells/edges may all be forbidden, so keep looking for a required one.
            for (const i of unresolved) {
                const proof = complete(i, trusted, ignored);
                if (proof)
                    return proof;
            }
            return null;
        }
    }
    CountHints.Model = Model;
})(CountHints || (CountHints = {}));

// --- src/grid-hints.ts ---
"use strict";
var GridHints;
(function (GridHints) {
    const { cell, cells, ids, Model } = CountHints;
    const t = hintText;
    function neighbors(w, h, i, diag = false) {
        return (diag ? PuzzleCore.DIRS8 : PuzzleCore.DIRS4).flatMap(([dr, dc]) => {
            const r = Math.floor(i / w) + dr, c = i % w + dc;
            return r >= 0 && r < h && c >= 0 && c < w ? [r * w + c] : [];
        });
    }
    function lines(w, h, add) {
        for (let r = 0; r < h; r++)
            add('R' + (r + 1), ids(w).map(c => r * w + c), true, r);
        for (let c = 0; c < w; c++)
            add('C' + (c + 1), ids(h).map(r => r * w + c), false, c);
    }
    function atLeastOne(group) { return ids(group.length).map(n => n + 1); }
    function noTouch(m, w, h, diag, what) {
        m.names.forEach((name, i) => {
            for (const j of neighbors(w, h, i, diag)) {
                if (i < j)
                    m.add(what + ' ' + name + ' + ' + m.names[j] + ' ', [i, j], [0, 1]);
            }
        });
    }
    function lightup(game, placementsOnly = false) {
        const { width: w, height: h, cells: board } = game.puzzle;
        const m = new Model(cells(w, h), game.marks, placementsOnly);
        const white = (i) => board[i] === -2;
        board.forEach((v, i) => {
            if (v >= 0)
                m.add(m.names[i] + t(' 邻接灯泡', ' 相鄰燈泡', ' adjacent bulbs', ' の隣の電球'), neighbors(w, h, i).filter(white), v);
        });
        board.forEach((v, i) => {
            if (v !== -2)
                return;
            const visible = [i];
            for (const [dr, dc] of PuzzleCore.DIRS4) {
                const ray = [i];
                for (let r = Math.floor(i / w) + dr, c = i % w + dc; r >= 0 && r < h && c >= 0 && c < w; r += dr, c += dc) {
                    if (!white(r * w + c))
                        break;
                    visible.push(r * w + c);
                    ray.push(r * w + c);
                }
                if (ray.length > 1 && dr + dc > 0)
                    m.add(t('直线上互见的灯泡 ', '直線上互見的燈泡 ', 'Mutually visible bulbs ', '見通せる電球 ') +
                        m.names[i] + '–' + m.names[ray[ray.length - 1]] + ' ', ray, [0, 1]);
            }
            m.add(t('能照亮 ', '能照亮 ', 'Bulbs lighting ', '照らす電球 ') + m.names[i] + ' ', visible, atLeastOne(visible));
        });
        return m.choose(white, {
            source: game.puzzle,
            rules: t('每个白格必须被照亮，灯泡不能互相照射，数字墙的相邻灯数必须恰好达标。', '每個白格必須被照亮，燈泡不能互相照射，數字牆的相鄰燈數必須恰好達標。', 'All white squares need light, bulbs cannot see each other and numbered walls must have exactly the indicated number of bulbs.', '全ての白マスを照らし、電球同士が向き合わず、壁の数字に一致する配置を調べます。'),
            check: a => LightUp.countSolutions(w, h, board, 1, 25000, a),
        });
    }
    GridHints.lightup = lightup;
    function tents(game, placementsOnly = false) {
        const { width: w, height: h, trees, rowClues, colClues } = game.puzzle;
        const m = new Model(cells(w, h), game.marks, placementsOnly);
        lines(w, h, (label, line, row, n) => m.add(label + t(' 帐篷', ' 帳篷', ' tents', ' テント'), line.filter(i => !trees[i]), (row ? rowClues : colClues)[n]));
        trees.forEach((tree, i) => {
            const near = neighbors(w, h, i);
            if (tree) {
                const sites = near.filter(j => !trees[j]);
                m.add(m.names[i] + t(' 树旁帐篷', ' 樹旁帳篷', ' tents beside tree', ' 木の隣のテント'), sites, atLeastOne(sites));
            }
            else if (!near.some(j => trees[j])) {
                m.add(m.names[i] + t(' 四邻无树，帐篷', ' 四鄰無樹，帳篷', ' has no adjacent tree, tents', ' 隣に木がないのでテント'), [i], 0);
            }
        });
        noTouch(m, w, h, true, t('相邻帐篷', '相鄰帳篷', 'Touching tents', '隣接するテント'));
        return m.choose(i => !trees[i], {
            source: game.puzzle,
            rules: t('按行列数量摆放互不接触的帐篷，每棵树都要配到一个不同的相邻帐篷。', '按行列數量擺放互不接觸的帳篷，每棵樹都要配到一個不同的相鄰帳篷。', 'Respect the row and column counts, keep tents apart and match every tree to a distinct adjacent tent.', '行列の数とテントの隣接禁止を守り、各木に別々の隣接テントを割り当てます。'),
            check: a => Tents.countSolutions(w, h, trees, rowClues, colClues, 1, 30000, a),
        });
    }
    GridHints.tents = tents;
    function mosaic(game) {
        const { width: w, height: h, clues } = game.puzzle;
        const m = new Model(cells(w, h), game.marks);
        clues.forEach((n, i) => {
            if (n >= 0)
                m.add(m.names[i] + t(' 及周围的黑格', ' 及周圍的黑格', ' black cells in its 3×3 area', ' を含む周囲の黒マス'), [i, ...neighbors(w, h, i, true)], n);
        });
        return m.choose(() => true, {
            source: game.puzzle,
            rules: t('每个数字都要等于自身及周围八格的黑格总数。', '每個數字都要等於自身及周圍八格的黑格總數。', 'Every 3×3 dark count must match its center clue, including the center.', '数字は自身を含む周囲の黒マス数と一致する必要があります。'),
            check: a => Mosaic.countSolutions(w, h, clues, 1, 5000, a),
        });
    }
    GridHints.mosaic = mosaic;
    function islands(game) {
        const { width: w, height: h, clues } = game.puzzle;
        const m = new Model(cells(w, h), game.marks);
        const islands = ids(w * h).filter(i => clues[i] > 0);
        clues.forEach((n, i) => {
            const near = neighbors(w, h, i).filter(j => clues[j] > 0);
            const distance = (j) => Math.abs(Math.floor(j / w) - Math.floor(i / w)) + Math.abs(j % w - i % w);
            if (n > 0)
                m.add(m.names[i] + t(' 数字格不能是海，黑格', ' 數字格不能是海，黑格', ' clue cannot be sea, black cells', ' 数字は島なので黒マス'), [i], 0);
            else if (near.length > 1 || near.some(j => clues[j] === 1)) {
                const label = near.map(j => m.names[j] + '=' + clues[j]).join(', ');
                m.add(label + t(' 不能连岛或扩展单格岛，黑格', ' 不能連島或擴展單格島，黑格', ' cannot join clues or extend a size-1 island, black cells', ' 島の連結・大きさ1の拡張は禁止、黒マス'), [i], 1);
            }
            else if (islands.every(j => distance(j) >= clues[j])) {
                m.add(m.names[i] + t(' 到每个数字的距离都不小于岛面积，黑格', ' 到每個數字的距離都不小於島面積，黑格', ' is too far from every clue (distance ≥ area), black cells', ' 全ての島までの距離が面積以上、黒マス'), [i], 1);
            }
            if (i % w < w - 1 && i + w < w * h)
                m.add(m.names[i] + t(' 起的 2×2 黑格', ' 起的 2×2 黑格', ' black cells in 2×2', ' 起点の2×2の黒マス'), [i, i + 1, i + w, i + w + 1], [0, 1, 2, 3]);
        });
        return m.choose(i => !clues[i], {
            source: game.puzzle,
            rules: t('每岛只能含一个面积相符的数字，海必须连通且不能出现 2×2 的海。', '每島只能含一個面積相符的數字，海必須連通且不能出現 2×2 的海。', 'Each island must contain one matching size clue. The sea must be connected with no 2×2 sea block.', '各島に面積と一致する数字が1つ。海は連結し、2×2の海は禁止です。'),
            check: a => Islands.countSolutions(w, h, clues, 1, 5000, a),
        });
    }
    GridHints.islands = islands;
    function singles(game, placementsOnly = false) {
        const { size: n, numbers } = game.puzzle;
        const m = new Model(cells(n, n), game.marks, placementsOnly);
        lines(n, n, (label, line) => {
            for (const v of new Set(line.map(i => numbers[i]))) {
                const group = line.filter(i => numbers[i] === v);
                if (group.length > 1)
                    m.add(label + t(' 重复数字中涂黑的 ', ' 重複數字中塗黑的 ', ' shaded copies of ', ' 同じ数字の黒マス ') + v + ' ', group, [group.length - 1, group.length]);
            }
        });
        noTouch(m, n, n, false, t('相邻黑格', '相鄰黑格', 'Touching black cells', '隣接する黒マス'));
        const step = m.choose(() => true, {
            source: game.puzzle,
            rules: t('每行每列的白格不能重数，黑格不能相邻，所有白格必须上下左右连通。', '每行每列的白格不能重數，黑格不能相鄰，所有白格必須上下左右連通。', 'White digits cannot repeat in a row or column. Shaded squares cannot touch and all white squares must stay connected.', '行列の白マスは重複不可。黒マスは隣接せず、白マスは全て連結します。'),
            check: a => Singles.countSolutions(n, numbers, 1, 22000, a),
        });
        if (step && game.marks[step.index])
            return step;
        // Either shade may be valid on its own. Resolve their conflict without
        // claiming the puzzle forces one particular choice.
        for (const [i, mark] of game.marks.entries()) {
            if (mark !== 1)
                continue;
            for (const j of neighbors(n, n, i)) {
                if (j <= i || game.marks[j] !== 1)
                    continue;
                if (![i, j].every(index => Singles.countSolutions(n, numbers, 1, 22000, { index, on: true }).count))
                    continue;
                const a = cell(n, i), b = cell(n, j);
                return { index: j, on: false, kind: 'conditional', reason: t(`${a} 和 ${b} 分别涂黑都有解，但相邻格不能同时涂黑。若保留 ${a} 的黑格，${b} 就必须留白。`, `${a} 和 ${b} 分別塗黑都有解，但相鄰格不能同時塗黑。若保留 ${a} 的黑格，${b} 就必須留白。`, `Either ${a} or ${b} can be shaded in a solution, but adjacent cells cannot both be shaded. Keeping ${a} shaded forces ${b} white.`, `${a} と ${b} はそれぞれ黒にできる解がありますが、隣接するため同時に黒にはできません。${a} を黒のままにするなら ${b} は白です。`) };
            }
        }
        return step;
    }
    GridHints.singles = singles;
    function stars(game, placementsOnly = false) {
        const { size: n, regions } = game.puzzle;
        const m = new Model(cells(n, n), game.marks, placementsOnly);
        lines(n, n, (label, line) => m.add(label + ' ★ ', line, 1));
        for (const region of new Set(regions)) {
            const group = ids(n * n).filter(i => regions[i] === region);
            m.add(m.names[group[0]] + t(' 所在区域 ★ ', ' 所在區域 ★ ', ' region ★ ', ' の領域 ★ '), group, 1);
        }
        noTouch(m, n, n, true, t('相邻星星', '相鄰星星', 'Touching stars', '隣接する星'));
        return m.choose(() => true, {
            source: game.puzzle,
            rules: t('逐行放置一颗星，排除同列、同区或相邻的位置。', '逐行放置一顆星，排除同列、同區或相鄰的位置。', 'Place one star per row, excluding occupied columns, occupied regions and touching positions.', '各行に星を1つ置き、同じ列・領域と隣接する位置を除きます。'),
            check: a => Stars.countSolutions(n, regions, 1, 20000, a),
        });
    }
    GridHints.stars = stars;
    function rectangles(game) {
        const { width: w, height: h, clues } = game.puzzle;
        const rects = Rectangles.candidates(w, h, clues).cands.flat();
        const names = rects.map(r => cell(w, r.r1 * w + r.c1) + '–' + cell(w, r.r2 * w + r.c2));
        const m = new Model(names, rects.map(r => game.rects.some(s => Rectangles.rectsEqual(r, s)) ? 1 : 0));
        for (let i = 0; i < w * h; i++) {
            const group = ids(rects.length).filter(j => {
                const r = rects[j];
                return r.r1 <= Math.floor(i / w) && r.r2 >= Math.floor(i / w) && r.c1 <= i % w && r.c2 >= i % w;
            });
            m.add(cell(w, i) + t(' 由面积相符、只含一个数字的矩形覆盖，矩形', ' 由面積相符、只含一個數字的矩形覆蓋，矩形', ' covered by a rectangle with one matching area clue, rectangles', ' 数字1つと面積が一致する長方形で覆う、長方形'), group, 1);
        }
        const step = m.choose((_, on) => on, {
            source: game.puzzle,
            rules: t('每个数字对应一个等面积矩形，矩形之间不重叠且铺满棋盘。', '每個數字對應一個等面積矩形，矩形之間不重疊且鋪滿棋盤。', 'Use one matching rectangle per clue and cover the board without overlaps.', '各数字と面積が一致する長方形で盤を重なりなく覆います。'),
            check: a => Rectangles.countSolutions(w, h, clues, 1, 25000, { rect: rects[a.index], on: a.on }),
        });
        if (!step)
            return null;
        const rect = rects[step.index];
        return { ...step, rect, area: Rectangles.rectArea(rect) };
    }
    GridHints.rectangles = rectangles;
    function dominosa(game) {
        const { width: w, height: h, grid } = game.puzzle;
        const pairs = grid.flatMap((_, a) => neighbors(w, h, a).filter(b => b > a).map(b => ({ a, b })));
        const key = (a, b) => [grid[a], grid[b]].sort().join('·');
        const m = new Model(pairs.map(({ a, b }) => cell(w, a) + '–' + cell(w, b) + ' (' + key(a, b) + ')'), pairs.map(({ a, b }) => game.partner[a] === b ? 1 : game.barriers.has(Dominosa.edgeKey(a, b)) ? 2 : 0));
        const all = ids(pairs.length);
        const types = pairs.map(({ a, b }) => key(a, b));
        for (const type of new Set(types))
            m.add(type + t(' 骨牌', ' 骨牌', ' domino', ' ドミノ'), all.filter(j => types[j] === type), 1);
        grid.forEach((_, i) => m.add(cell(w, i) + t(' 所属骨牌', ' 所屬骨牌', ' covering domino', ' を覆うドミノ'), all.filter(j => pairs[j].a === i || pairs[j].b === i), 1));
        const step = m.choose((i, on) => on || m.marks[i] === 1, {
            source: game.puzzle,
            rules: t('每种点数组合恰用一次，每格恰好配对一次。', '每種點數組合恰用一次，每格恰好配對一次。', 'Use each domino type and cover each cell exactly once.', '各種類のドミノを1回ずつ使い、全マスを覆います。'),
            check: a => Dominosa.countSolutions(game.puzzle.maxNum, w, h, grid, 1, 22000, { pair: pairs[a.index], on: a.on }),
        });
        return step && { ...step, ...pairs[step.index] };
    }
    GridHints.dominosa = dominosa;
    function magnets(game) {
        const { width: w, height: h, slots, cellSlot, rowPos, rowNeg, colPos, colNeg } = game.puzzle;
        const variants = slots.flatMap(s => [1, 2, 3].map(v => ({ s, v })));
        const name = (s) => cell(w, s.a) + '–' + cell(w, s.b);
        const m = new Model(variants.map(({ s, v }) => name(s) + ' ' + ['', '+−', '−+', '××'][v]), variants.map(({ s, v }) => !game.marks[s.id] ? 0 : game.marks[s.id] === v ? 1 : 2));
        for (const s of slots)
            m.add(name(s) + t(' 的三种状态', ' 的三種狀態', ' of three states', ' の3状態'), [0, 1, 2].map(j => 3 * s.id + j), 1);
        for (const sign of [1, -1]) {
            const pole = (i) => {
                const s = slots[cellSlot[i]];
                return 3 * s.id + (Magnets.poleAt(s, 1, i) === sign ? 0 : 1);
            };
            const symbol = sign === 1 ? ' + ' : ' − ';
            lines(w, h, (label, line, row, n) => {
                const need = (row ? (sign === 1 ? rowPos : rowNeg) : (sign === 1 ? colPos : colNeg))[n];
                if (need >= 0)
                    m.add(label + symbol, line.map(pole), need);
            });
            cellSlot.forEach((s, i) => {
                for (const j of neighbors(w, h, i))
                    if (j > i && cellSlot[j] !== s) {
                        m.add(cell(w, i) + '–' + cell(w, j) + t(' 不能同极', ' 不能同極', ' no equal poles', ' 同極禁止') + symbol, [pole(i), pole(j)], [0, 1]);
                    }
            });
        }
        const step = m.choose((_, on) => on, {
            source: game.puzzle,
            rules: t('逐槽检查 +−、−+ 和中性三种状态，每行每列的正负极数要达标，且相邻两格不能同极。', '逐槽檢查 +−、−+ 和中性三種狀態，每行每列的正負極數要達標，且相鄰兩格不能同極。', 'Test +−, −+ and neutral per slot, enforcing each line’s pole totals and excluding touching like poles.', '各枠の +−、−+、中性を調べ、行列の極数と同極の隣接禁止を守ります。'),
            check: a => Magnets.countSolutions(w, h, slots, rowPos, rowNeg, colPos, colNeg, 1, 22000, a),
        });
        if (!step)
            return null;
        const { s, v } = variants[step.index];
        return { ...step, slotId: s.id, target: v };
    }
    GridHints.magnets = magnets;
    function range(p, marks, placementsOnly = false) {
        const { width: w, height: h, clues } = p;
        const m = new Model(cells(w, h), marks, placementsOnly);
        noTouch(m, w, h, false, t('相邻黑格', '相鄰黑格', 'Touching walls', '隣接する黒マス'));
        clues.forEach((n, i) => {
            if (n <= 0)
                return;
            m.add(cell(w, i) + t(' 数字为白，黑格', ' 數字為白，黑格', ' white clue, walls', ' 数字は白、黒マス'), [i], 0);
            clues.forEach((v, j) => {
                if (v > 0 || (j % w !== i % w && Math.floor(j / w) !== Math.floor(i / w)))
                    return;
                const max = RangePuzzle.countVisible(w, h, i, k => k === j);
                const min = RangePuzzle.countVisible(w, h, i, k => !clues[k] && k !== j);
                const label = cell(w, i) + '=' + n + ', ' + cell(w, j);
                if (max < n)
                    m.add(label + t(' 若为黑，最多可见 ', ' 若為黑，最多可見 ', ' as wall leaves at most ', ' が黒なら見えるのは最大 ') +
                        max + ' < ' + n + t('，黑格', '，黑格', ', walls', '、黒マス'), [j], 0);
                if (min > n)
                    m.add(label + t(' 若为白，至少可见 ', ' 若為白，至少可見 ', ' as white shows at least ', ' が白なら最低でも ') +
                        min + ' > ' + n + t('，黑格', '，黑格', ', walls', '、黒マス'), [j], 1);
            });
        });
        return m.choose(i => !clues[i], {
            source: p,
            rules: t('黑格不能相邻，白格必须连通，每条视线在第一面墙处截止。', '黑格不能相鄰，白格必須連通，每條視線在第一面牆處截止。', 'Walls cannot touch. White cells must connect, and the first wall stops each sight line.', '黒マスは隣接禁止。白マスは連結し、視線は最初の壁までです。'),
            check: a => RangePuzzle.countSolutions(w, h, clues, 1, 5000, a),
        });
    }
    GridHints.range = range;
    function flip(game) {
        const { size: n } = game.puzzle;
        const taps = Flip.solveGF2(n, game.board);
        if (!taps?.length)
            return null;
        const list = taps.map(i => cell(n, i)).join(', ');
        const reason = t('每次翻转自身和上下左右。暗格要翻奇数次，亮格要翻偶数次。比较所有满足奇偶条件的组合，最少点击 ', '每次翻轉自身和上下左右。暗格要翻奇數次，亮格要翻偶數次。比較所有符合奇偶條件的組合，最少點擊 ', 'A tap flips itself and its four neighbors. Dark cells need odd flips, lit cells even. Comparing all parity solutions, minimum taps = ', '押すと自身と上下左右が反転。暗いマスは奇数回、明るいマスは偶数回の反転が必要です。全解を比較した最少回数は ') + taps.length + '\n' + list;
        return { index: taps[0], reason };
    }
    GridHints.flip = flip;
})(GridHints || (GridHints = {}));

// --- src/path-hints.ts ---
"use strict";
var PathHints;
(function (PathHints) {
    const { cell, ids, Model } = CountHints;
    const t = hintText;
    const line = () => t(' 连线', ' 連線', ' lines', ' 線');
    function endpoints(w, count, pair) {
        return ids(count).map(e => pair(e).map(i => cell(w, i)).join('–'));
    }
    function incident(n, size, pair) {
        const groups = ids(n).map(() => []);
        for (let e = 0; e < size; e++)
            for (const v of pair(e))
                groups[v].push(e);
        return groups;
    }
    function loopy(game, placementsOnly = false) {
        const { width: w, height: h, clues } = game.puzzle;
        const pair = (e) => Loopy.edgeEndpoints(w, h, e);
        const m = new Model(endpoints(w + 1, game.edges.length, pair), game.edges, placementsOnly);
        clues.forEach((n, i) => {
            if (n >= 0)
                m.add(cell(w, i) + t(' 四边', ' 四邊', ' surrounding', ' 周囲の') + line(), Loopy.cellEdges(w, h, Math.floor(i / w), i % w), n);
        });
        incident((w + 1) * (h + 1), game.edges.length, pair).forEach((edges, i) => {
            m.add(t('顶点 ', '頂點 ', 'Vertex ', '頂点 ') + cell(w + 1, i) + line(), edges, [0, 2]);
        });
        return m.choose(() => true, {
            source: game.puzzle,
            rules: t('满足数字和顶点度数后，所有线段还必须连成唯一一个闭环。', '滿足數字和頂點度數後，所有線段還必須連成唯一一個閉環。', 'Match clue counts and vertex degrees, then check that all lines belong to one closed loop.', '各数字と頂点の線数を満たし、全ての線が1つのループになるか調べます。'),
            check: a => Loopy.countSolutions(w, h, clues, 1, 22000, a),
        });
    }
    PathHints.loopy = loopy;
    function palisade(p, marks, placementsOnly = false) {
        const { width: w, height: h, clues } = p;
        const m = new Model(endpoints(w, marks.length, e => Palisade.edgeCells(w, h, e)), marks, placementsOnly);
        clues.forEach((n, i) => {
            if (n < 0)
                return;
            const { borderWalls, edges } = Palisade.cellEdges(w, h, i);
            m.add(cell(w, i) + ' ' + n + ' − ' + borderWalls + t(' 条外墙，内墙', ' 條外牆，內牆', ' border walls, inner walls', ' 外壁、内壁'), edges, n - borderWalls);
        });
        return m.choose(() => true, {
            source: p,
            rules: t('每个区域要连通，内部不能有墙，所有数字都要满足。区域面积为 ', '每個區域要連通，內部不能有牆，所有數字都要滿足。區域面積為 ', 'Check wall counts, connectivity and no internal walls. Each region has area ', '壁の数、連結、内部の壁なしを満たし、各領域の面積は ') + p.regionSize,
            check: a => Palisade.countSolutions(w, h, p.regionSize, clues, 1, 5000, { edge: a.index, wall: a.on }),
        });
    }
    PathHints.palisade = palisade;
    function pearl(game, placementsOnly = false) {
        const { width: w, height: h, pearls } = game.puzzle;
        const pair = (e) => Pearl.edgeEndpoints(w, h, e);
        const m = new Model(endpoints(w, game.edges.length, pair), game.edges, placementsOnly);
        const groups = incident(w * h, game.edges.length, pair);
        groups.forEach((edges, i) => {
            const color = pearls[i];
            const label = cell(w, i);
            m.add(label + line(), edges, color ? 2 : [0, 2]);
            if (!color)
                return;
            for (const horizontal of [true, false]) {
                const axis = edges.filter(e => (e < Pearl.hEdgeCount(w, h)) === horizontal);
                const dir = horizontal ? ' ↔ ' : ' ↕ ';
                if (color === 1) {
                    m.add(label + t(' 白珠直行', ' 白珠直行', ' white goes straight', ' 白は直進') + dir, axis, [0, 2]);
                }
                else {
                    m.add(label + t(' 黑珠转弯', ' 黑珠轉彎', ' black turns', ' 黒は曲がる') + dir, axis, 1);
                    for (const e of axis) {
                        const j = pair(e).find(k => k !== i);
                        if (pearls[j] === 2 || !groups[j].some(f => f !== e && (f < Pearl.hEdgeCount(w, h)) === horizontal)) {
                            m.add(label + ' → ' + cell(w, j) + t(' 黑珠后不能再直行一格，连线', ' 黑珠後不能再直行一格，連線', ' cannot continue straight after black, lines', ' 黒の隣で直進不可、線'), [e], 0);
                        }
                    }
                }
            }
        });
        return m.choose(() => true, {
            source: game.puzzle,
            rules: t('单环过黑珠时转弯且两侧直行，过白珠时直行且至少一侧转弯。', '單環過黑珠時轉彎且兩側直行，過白珠時直行且至少一側轉彎。', 'One loop must turn at black and go straight on both sides, and go straight at white with a turn next to it.', '単一ループで黒は曲がり両隣は直進。白は直進し隣の少なくとも一方で曲がります。'),
            check: a => Pearl.countSolutions(w, h, pearls, 1, 5000, a),
        });
    }
    PathHints.pearl = pearl;
    function tracks(game, placementsOnly = false) {
        const { width: w, height: h, start, end, rowClues, colClues, lockedEdges } = game.puzzle;
        const pair = (e) => Tracks.edgeEndpoints(w, h, e);
        const groups = incident(w * h, game.edges.length, pair);
        const empty = (i) => game.edges.length + i;
        const gaps = t(' 空格', ' 空格', ' empty cells', ' 空きマス');
        const m = new Model([...endpoints(w, game.edges.length, pair), ...CountHints.cells(w, h).map(c => c + gaps)], [...game.edges, ...groups.map(() => 0)], placementsOnly);
        rowClues.forEach((n, r) => m.add('R' + (r + 1) + ' (' + w + '−' + n + ')' + gaps, ids(w).map(c => empty(r * w + c)), w - n));
        colClues.forEach((n, c) => m.add('C' + (c + 1) + ' (' + h + '−' + n + ')' + gaps, ids(h).map(r => empty(r * w + c)), h - n));
        groups.forEach((edges, i) => {
            const r = rowClues[Math.floor(i / w)], c = colClues[i % w];
            const count = i === start || i === end ? 1 : !r || !c ? 0 : r === w || c === h ? 2 : [0, 2];
            m.add(cell(w, i) + ' (R=' + r + ', C=' + c + ')' + t(' 进出轨道', ' 進出軌道', ' incident tracks', ' 出入りする線路'), edges, count);
            // Empty excludes every incident edge. Otherwise at least one edge is required.
            for (const e of edges) {
                const at = cell(w, i), edge = m.names[e];
                m.add(m.names[empty(i)] + ' / ' + edge + ' ', [empty(i), e], [0, 1], free => free[0] === empty(i)
                    ? t(`${edge} 经过 ${at}，所以 ${at} 不能留空。`, `${edge} 經過 ${at}，所以 ${at} 不能留空。`, `${edge} passes through ${at}, so ${at} cannot be empty.`, `${edge} は ${at} を通るため、${at} は空きマスにできません。`)
                    : t(`${at} 必须留空，所以不能铺设 ${edge}。`, `${at} 必須留空，所以不能鋪設 ${edge}。`, `${at} must be empty, ruling out ${edge}.`, `${at} は空きマスなので、${edge} は引けません。`));
            }
            m.add(cell(w, i) + t(' 空格标记或进出轨道', ' 空格標記或進出軌道', ' empty marker or incident tracks', ' 空き印または線路'), [empty(i), ...edges], [1, 2]);
        });
        lockedEdges.forEach((locked, i) => { if (locked)
            m.add(m.names[i] + t(' 固定轨道', ' 固定軌道', ' fixed track', ' 固定線路'), [i], 1); });
        return m.choose(i => i < game.edges.length && !lockedEdges[i], {
            source: game.puzzle,
            rules: cell(w, start) + ' → ' + cell(w, end) + '  R [' + rowClues.join(',') + '] C [' + colClues.join(',') + ']\n' +
                t('检查所有不重复经过格子的路径，沿途要满足固定轨道和行列数。', '檢查所有不重複經過格子的路徑，沿途要滿足固定軌道和行列數。', 'Check simple paths against all fixed tracks and row and column counts.', '同じマスを通らず固定線路と行列の数を満たす経路を調べます。'),
            check: a => {
                const locks = lockedEdges.slice();
                if (a.on)
                    locks[a.index] = true;
                return Tracks.countSolutions(w, h, start, end, rowClues, colClues, locks, 1, 22000, a.on ? -1 : a.index);
            },
        });
    }
    PathHints.tracks = tracks;
    // These games use different domains, but share the same hint entry points.
    function signpost(game) { return Signpost.explain(game); }
    PathHints.signpost = signpost;
    function bridges(game) { return Bridges.explain(game); }
    PathHints.bridges = bridges;
    function galaxies(game) { return Galaxies.explain(game); }
    PathHints.galaxies = galaxies;
    function net(game) { return Net.explain(game); }
    PathHints.net = net;
})(PathHints || (PathHints = {}));

// --- src/puzzles-i18n.ts ---
"use strict";
const puzzlesEnglish = {
    // Shared labels
    category: 'Logic puzzle',
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
    seed: 'Seed',
    seedPlaceholder: 'e.g. NEON42',
    shuffle: 'Random',
    start: 'Start puzzle',
    setupTitle: 'Difficulty & Seed',
    undo: 'Undo',
    hint: 'Hint',
    reset: 'Reset',
    newGame: 'New puzzle',
    pause: 'Pause',
    paused: 'Game paused',
    resume: 'Tap board to resume',
    progress: 'Progress',
    won: 'Puzzle solved!',
    wonSub: 'Every constraint satisfied in {time}.',
    errors: '{n} conflict',
    errorsPlural: '{n} conflicts',
    keys: 'Z undo · H hint · R reset · Space pause',
    // Light Up
    lightupTitle: 'Light Up',
    lightupIntro: 'Place bulbs to illuminate every white square without bulbs shining on each other.',
    lightupRules1: 'Click a white cell to place or remove a light bulb. Right-click (or use Mark mode) to place a dot showing a cell cannot hold a bulb.',
    lightupRules2: 'Every bulb illuminates its row and column until blocked by a black wall. Every white square must be lit, and no two bulbs may see each other.',
    lightupRules3: 'A numbered black wall (0–4) indicates the exact number of bulbs orthogonally adjacent to it.',
    lightupModeA: 'Bulb',
    lightupModeB: 'Mark',
    lightupStat: 'Lit',
    lightupReady: 'Illuminate the whole board',
    lightupSub: 'Left-click places a bulb; right-click marks an empty cell.',
    lightupHintPlace: 'Place a bulb on the highlighted square.',
    lightupHintRemove: 'Remove the conflicting bulb on the highlighted square.',
    lightupHintMark: 'Mark the highlighted square as empty.',
    // Tents
    tentsTitle: 'Tents',
    tentsIntro: 'Pitch one tent next to each tree so no two tents touch, matching every row and column count.',
    tentsRules1: 'Click an empty cell to pitch or remove a tent. Right-click (or use Grass mode) to mark safe grass cells.',
    tentsRules2: 'Each tree must be orthogonally paired one-to-one with a tent. Tents may never touch each other, not even diagonally.',
    tentsRules3: 'Numbers along the top and left show how many tents belong in each column and row.',
    tentsModeA: 'Tent',
    tentsModeB: 'Grass',
    tentsStat: 'Tents',
    tentsReady: 'Pair every tree with a tent',
    tentsSub: 'Left-click pitches a tent; right-click marks grass.',
    tentsHintTent: 'Pitch a tent on the highlighted square.',
    tentsHintRemove: 'Remove the misplaced tent on the highlighted square.',
    tentsHintGrass: 'Mark the highlighted square as grass.',
    // Loopy
    loopyTitle: 'Loopy',
    loopyIntro: 'Draw one single closed loop along grid edges matching every numbered cell.',
    loopyRules1: 'Click an edge between dots to draw or erase a loop segment. Right-click (or use Cross mode) to mark edges that cannot be part of the loop.',
    loopyRules2: 'The drawn segments must form a single continuous closed loop with no branches or crossings.',
    loopyRules3: 'Each number (0–3) indicates how many of its four surrounding edges belong to the loop.',
    loopyModeA: 'Line',
    loopyModeB: 'Cross',
    loopyStat: 'Edges',
    loopyReady: 'Connect one closed loop',
    loopySub: 'Left-click draws an edge; right-click crosses an edge out.',
    loopyHintLine: 'Draw the highlighted loop edge.',
    loopyHintRemove: 'Erase the incorrect highlighted edge.',
    loopyHintCross: 'Cross out the highlighted edge.',
    // Bridges
    bridgesTitle: 'Bridges',
    bridgesIntro: 'Connect all islands with horizontal and vertical bridges matching each island number.',
    bridgesRules1: 'Click between two aligned islands—or drag from one island to another—to cycle 0, 1, or 2 bridges. Right-click reduces bridges.',
    bridgesRules2: 'Bridges run strictly horizontally or vertically, cannot cross other bridges or islands, and allow at most two bridges between any pair.',
    bridgesRules3: 'Every island must have its exact required bridge count, and all islands must form a single connected network.',
    bridgesModeA: 'Add +1',
    bridgesModeB: 'Remove -1',
    bridgesStat: 'Bridges',
    bridgesReady: 'Connect all islands into one network',
    bridgesSub: 'Click a channel or drag between islands to build bridges.',
    bridgesBlocked: 'Bridges cannot cross each other.',
    bridgesDisconnected: 'All counts match, but the islands must be connected into one single network.',
    bridgesHintAdd: 'Adjust the highlighted channel to {n} bridge(s).',
    bridgesHintRemove: 'Remove extra bridge(s) on the highlighted channel.',
    // Towers
    towersTitle: 'Towers',
    towersIntro: 'Fill each row and column with tower heights 1–N matching how many towers are visible from each side.',
    towersRules1: 'Fill every row and column with the numbers 1 to N once each, representing tower heights.',
    towersRules2: 'Numbers around the edge show how many towers are visible looking from that direction—taller towers block shorter ones behind them.',
    towersRules3: 'Click a cell and use the keypad or keys 1–N to enter a height. Switch to Notes (N) to mark candidates.',
    towersModeA: 'Height',
    towersModeB: 'Notes',
    towersStat: 'Filled',
    towersReady: 'Match every skyline view',
    towersSub: 'Select a cell and enter 1–N, or toggle Notes (N).',
    towersHintFix: 'Fix the incorrect height in the highlighted cell.',
    towersHintPlace: 'Enter {n} in the highlighted cell.',
    // Unequal
    unequalTitle: 'Unequal',
    unequalIntro: 'Fill each row and column with 1–N while obeying every inequality sign between adjacent cells.',
    unequalRules1: 'Fill every row and column with the numbers 1 to N so no number repeats in a row or column.',
    unequalRules2: 'Inequality symbols (<, >, ∧, ∨) between adjacent squares point toward the smaller number.',
    unequalRules3: 'Click a cell and enter 1–N using the keypad or keyboard. Toggle Notes (N) to jot down candidates.',
    unequalModeA: 'Number',
    unequalModeB: 'Notes',
    unequalStat: 'Filled',
    unequalReady: 'Satisfy every inequality',
    unequalSub: 'Select a cell and enter 1–N, or toggle Notes (N).',
    unequalHintFix: 'Fix the incorrect number in the highlighted cell.',
    unequalHintPlace: 'Enter {n} in the highlighted cell.',
    // Calcudoku
    calcudokuTitle: 'Calcudoku',
    calcudokuIntro: 'Fill each row and column with 1–N so every bold cage hits its arithmetic target.',
    calcudokuRules1: 'Fill every row and column with the numbers 1 to N without repeating in any row or column.',
    calcudokuRules2: 'Each outlined cage shows a target number and operator (+, −, ×, ÷). Combine the numbers in that cage to match the target.',
    calcudokuRules3: 'Subtraction and division apply to 2-cell cages in either order (larger minus/divided by smaller).',
    calcudokuModeA: 'Number',
    calcudokuModeB: 'Notes',
    calcudokuStat: 'Filled',
    calcudokuReady: 'Solve every arithmetic cage',
    calcudokuSub: 'Select a cell and enter 1–N, or toggle Notes (N).',
    calcudokuHintFix: 'Fix the incorrect number in the highlighted cell.',
    calcudokuHintPlace: 'Enter {n} in the highlighted cell.',
    // Unruly
    unrulyTitle: 'Unruly',
    unrulyIntro: 'Color every square black or white with equal counts per row and column and no three in a row.',
    unrulyRules1: 'Left-click to toggle a dark tile, right-click (or switch mode) to toggle a light tile. Locked tiles with a dot cannot be changed.',
    unrulyRules2: 'Every row and every column must contain an equal number of dark and light tiles.',
    unrulyRules3: 'No three consecutive tiles of the same color may appear horizontally or vertically.',
    unrulyModeA: 'Dark',
    unrulyModeB: 'Light',
    unrulyStat: 'Filled',
    unrulyReady: 'Balance every row and column',
    unrulySub: 'Left-click places dark; right-click places light.',
    unrulyHintDark: 'Place a dark tile on the highlighted square.',
    unrulyHintLight: 'Place a light tile on the highlighted square.',
    // Mosaic
    mosaicTitle: 'Mosaic',
    mosaicIntro: 'Shade cells so every number equals the count of shaded cells in its 3×3 neighborhood.',
    mosaicRules1: 'Left-click (or drag) to shade a cell dark; right-click (or switch to Light mode) to mark a cell empty.',
    mosaicRules2: 'Each number (0–9) indicates how many dark cells exist in the 3×3 square centered on that cell (including the cell itself).',
    mosaicRules3: 'Satisfy every numbered clue to complete the mosaic.',
    mosaicModeA: 'Dark',
    mosaicModeB: 'Light',
    mosaicStat: 'Clues',
    mosaicReady: 'Match every 3×3 neighborhood count',
    mosaicSub: 'Left-click shades dark; right-click marks light.',
    mosaicHintDark: 'Shade the highlighted square dark.',
    mosaicHintLight: 'Mark the highlighted square light.',
    // Rectangles
    rectanglesTitle: 'Rectangles',
    rectanglesIntro: 'Divide the grid into rectangles so each contains one number equal to its area.',
    rectanglesRules1: 'Drag across cells to draw a rectangle; right-click (or use Erase mode) on a rectangle to remove it.',
    rectanglesRules2: 'Every cell must belong to a rectangle, rectangles may not overlap, and each rectangle must contain exactly one number.',
    rectanglesRules3: 'The area (width × height) of each rectangle must equal the number inside it.',
    rectanglesModeA: 'Draw',
    rectanglesModeB: 'Erase',
    rectanglesStat: 'Covered',
    rectanglesReady: 'Partition the grid into numbered rectangles',
    rectanglesSub: 'Drag across cells to draw a rectangle; right-click removes one.',
    rectanglesHint: 'Form the highlighted rectangle containing {n} cells.',
    // Pearl
    pearlTitle: 'Pearl',
    pearlIntro: 'Draw one single closed loop passing through every white and black pearl following their turn rules.',
    pearlRules1: 'Click between adjacent cells (or drag from cell to cell) to draw or erase loop segments; right-click marks an edge off.',
    pearlRules2: 'White pearls must be passed straight through, with a 90° turn in at least one of the two adjacent cells along the loop.',
    pearlRules3: 'Black pearls must be turned 90° on, and both legs leaving a black pearl must go straight for at least two steps.',
    pearlModeA: 'Line',
    pearlModeB: 'Cross',
    pearlStat: 'Segments',
    pearlReady: 'Thread every pearl into one closed loop',
    pearlSub: 'Click or drag between adjacent cells to draw the loop.',
    pearlHintLine: 'Draw the highlighted loop segment.',
    pearlHintRemove: 'Erase the incorrect highlighted segment.',
    // Islands
    islandsTitle: 'Islands',
    islandsIntro: 'Build one connected sea of dark walls separating numbered white islands of matching area.',
    islandsRules1: 'Left-click (or drag) to paint dark sea walls; right-click (or use Island mode) to dot confirmed white island cells.',
    islandsRules2: 'Every numbered cell belongs to a white island containing only that number, with total area equal to that number.',
    islandsRules3: 'All dark wall cells must connect orthogonally into one single sea, and no 2×2 block may be completely dark.',
    islandsModeA: 'Wall',
    islandsModeB: 'Island',
    islandsStat: 'Walls',
    islandsReady: 'Separate every island with one connected sea',
    islandsSub: 'Left-click paints dark walls; right-click marks white island cells.',
    islandsDisconnected: 'Islands match, but all dark wall cells must connect into one continuous sea.',
    islandsHintWall: 'Paint the highlighted cell as a dark wall.',
    islandsHintIsland: 'Mark the highlighted cell as part of an island.',
    // Singles
    singlesTitle: 'Singles',
    singlesIntro: 'Shade duplicate numbers so no row or column repeats, dark cells never touch, and white cells stay connected.',
    singlesRules1: 'Left-click to shade a cell dark; right-click (or switch to Circle mode) to circle a confirmed white number.',
    singlesRules2: 'No unshaded number may appear more than once in any row or column.',
    singlesRules3: 'Shaded cells cannot touch orthogonally, and all unshaded cells must form one connected group.',
    singlesModeA: 'Shade',
    singlesModeB: 'Circle',
    singlesStat: 'Shaded',
    singlesReady: 'Eliminate duplicate numbers cleanly',
    singlesSub: 'Left-click shades a duplicate; right-click circles a kept number.',
    singlesDisconnected: 'No duplicates remain, but all white cells must form one single connected group.',
    singlesHintShade: 'Shade the highlighted cell dark.',
    singlesHintKeep: 'Keep the highlighted cell unshaded.',
    // Dominosa
    dominosaTitle: 'Dominosa',
    dominosaIntro: 'Pair adjacent numbers into dominoes so every pair from 0–0 to N–N appears exactly once.',
    dominosaRules1: 'Click between two adjacent numbers to join or split a domino. Right-click (or use Barrier mode) to mark a divider.',
    dominosaRules2: 'Every cell must belong to exactly one 1×2 domino.',
    dominosaRules3: 'Each distinct unordered pair of numbers must appear exactly once across the whole board.',
    dominosaModeA: 'Pair',
    dominosaModeB: 'Divider',
    dominosaStat: 'Dominoes',
    dominosaReady: 'Assemble the full set of dominoes',
    dominosaSub: 'Click between two cells to pair them into a domino.',
    dominosaHintPair: 'Join the highlighted pair into a domino.',
    dominosaHintSplit: 'Split the conflicting highlighted domino.',
    // Flip
    flipTitle: 'Flip',
    flipIntro: 'Tap tiles to flip themselves and their orthogonal neighbors until the whole board shines bright.',
    flipRules1: 'Click any tile to flip the color of that tile and its up, down, left, and right neighbors.',
    flipRules2: 'Your goal is to turn every tile on the board light (lit).',
    flipRules3: 'The order of clicks does not matter, and clicking the same tile twice cancels out.',
    flipModeA: 'Flip',
    flipModeB: 'Flip',
    flipStat: 'Lit',
    flipReady: 'Light up every tile on the board',
    flipSub: 'Each tap flips a tile and its four orthogonal neighbors.',
    flipHintTap: 'Tap the highlighted tile to progress along an optimal solution.',
    // Stars
    starsTitle: 'Stars',
    starsIntro: 'Place one star in every row, column, and colored region so no two stars touch even diagonally.',
    starsRules1: 'Left-click to place or remove a star; right-click (or drag in Cross mode) to mark empty cells.',
    starsRules2: 'Every row, every column, and every outlined region must contain exactly one star.',
    starsRules3: 'Stars may never touch each other horizontally, vertically, or diagonally.',
    starsModeA: 'Star',
    starsModeB: 'Cross',
    starsStat: 'Stars',
    starsReady: 'Place one star per row, column, and region',
    starsSub: 'Left-click places a star; right-click marks impossible cells.',
    starsHintPlace: 'Place a star on the highlighted square.',
    starsHintRemove: 'Remove the misplaced star on the highlighted square.',
    // Galaxies
    galaxiesTitle: 'Galaxies',
    galaxiesIntro: 'Draw region borders so every galaxy contains one dot and is 180° rotationally symmetric around it.',
    galaxiesRules1: 'Click grid edges to draw or erase walls dividing the board into regions.',
    galaxiesRules2: 'Every region must contain exactly one dot and be 180° rotationally symmetric around that dot.',
    galaxiesRules3: 'Completed symmetric galaxies highlight automatically.',
    galaxiesModeA: 'Wall',
    galaxiesModeB: 'Erase',
    galaxiesStat: 'Galaxies',
    galaxiesReady: 'Carve symmetric galaxies around every dot',
    galaxiesSub: 'Click grid edges to draw or remove region borders.',
    galaxiesHintAdd: 'Draw the highlighted border edge.',
    galaxiesHintRemove: 'Remove the incorrect highlighted border edge.',
    // Signpost
    signpostTitle: 'Signpost',
    signpostIntro: 'Follow each cell arrow to link the entire grid into one continuous chain from 1 to N.',
    signpostRules1: 'Drag from a cell to another cell along its arrow direction to link them consecutively; right-click a cell to unlink its outgoing arrow.',
    signpostRules2: 'Each number k must point along its arrow straight toward k+1 (at any distance in that direction).',
    signpostRules3: 'Connect every square into one single chain starting at 1 and ending at the star.',
    signpostModeA: 'Link',
    signpostModeB: 'Unlink',
    signpostStat: 'Linked',
    signpostReady: 'Chain every arrow from 1 to the end',
    signpostSub: 'Drag from a cell toward a cell along its arrow to link them.',
    signpostHintLink: 'Link the highlighted cell to its next step along its arrow.',
    signpostHintUnlink: 'Unlink the incorrect arrow leaving the highlighted cell.',
    // Net
    netTitle: 'Net',
    netIntro: 'Rotate network tiles to connect every terminal into one single loop-free tree powered from the center.',
    netRules1: 'Left-click rotates a tile clockwise; right-click rotates counter-clockwise (or switch mode).',
    netRules2: 'Connect every pipe piece to the central power hub so every terminal lights up.',
    netRules3: 'All endpoints must connect cleanly with no loose ends and no closed loops.',
    netModeA: 'Rotate ↻',
    netModeB: 'Rotate ↺',
    netStat: 'Powered',
    netReady: 'Power every node in the network',
    netSub: 'Left-click rotates clockwise; right-click rotates counter-clockwise.',
    netHintRotate: 'Rotate the highlighted tile to align its pipes.',
    // Tracks
    tracksTitle: 'Tracks',
    tracksIntro: 'Lay a single continuous railway from A to B matching the track count for every row and column.',
    tracksRules1: 'Click between adjacent cells (or drag cell to cell) to lay or remove track segments; right-click marks a barrier.',
    tracksRules2: 'Build one single non-branching railway from entrance A to exit B.',
    tracksRules3: 'Numbers along the edges show how many squares in each row and column contain track.',
    tracksModeA: 'Track',
    tracksModeB: 'Cross',
    tracksStat: 'Segments',
    tracksReady: 'Connect station A to station B',
    tracksSub: 'Click or drag between cells to lay railway tracks.',
    tracksHintAdd: 'Lay the highlighted railway segment.',
    tracksHintRemove: 'Remove the incorrect highlighted railway segment.',
    // Magnets
    magnetsTitle: 'Magnets',
    magnetsIntro: 'Fill domino slots with +/− magnets or neutral blocks so like poles never touch and row/column totals match.',
    magnetsRules1: 'Left-click cycles a domino slot through +/−, −/+, and empty; right-click marks it neutral (×).',
    magnetsRules2: 'Identical poles (+ next to + or − next to −) may never touch orthogonally.',
    magnetsRules3: 'Edge numbers show the exact count of + poles (top/left) and − poles (bottom/right) in each line.',
    magnetsModeA: 'Magnet',
    magnetsModeB: 'Neutral',
    magnetsStat: 'Magnets',
    magnetsReady: 'Balance every + and − pole count',
    magnetsSub: 'Left-click cycles magnet polarity; right-click marks neutral.',
    magnetsHintSet: 'Adjust the highlighted slot to the correct polarity.',
    // Range
    rangeTitle: 'Range',
    rangeIntro: 'Shade black walls (never touching, white connected) so each number counts all white cells visible from it.',
    rangeRules1: 'Left-click shades a cell dark; right-click marks a confirmed white cell. Numbered cells stay white.',
    rangeRules2: 'Each number equals the total count of white cells visible orthogonally from it (including itself) before hitting a wall.',
    rangeRules3: 'Dark walls cannot touch orthogonally, and all white cells must form one connected group.',
    rangeModeA: 'Wall',
    rangeModeB: 'White',
    rangeStat: 'Clues',
    rangeReady: 'Match every orthogonal visibility count',
    rangeSub: 'Left-click places a dark wall; right-click marks white.',
    rangeHintWall: 'Shade the highlighted cell dark.',
    rangeHintWhite: 'Keep the highlighted cell white.',
    // Filling
    fillingTitle: 'Filling',
    fillingIntro: 'Fill every empty square with a number so each same-number region has area equal to that number.',
    fillingRules1: 'Select a cell and enter a digit 1–9 using the keypad or keyboard. Bold digits are fixed clues.',
    fillingRules2: 'Every orthogonally connected group of identical numbers must contain exactly that many squares.',
    fillingRules3: 'Different regions of the same number may not touch orthogonally.',
    fillingModeA: 'Number',
    fillingModeB: 'Notes',
    fillingStat: 'Filled',
    fillingReady: 'Grow every polyomino to match its number',
    fillingSub: 'Select a cell and enter 1–9, or press N for Notes.',
    fillingHintFix: 'Fix the incorrect number in the highlighted cell.',
    fillingHintPlace: 'Enter {n} in the highlighted cell.',
    // Undead
    undeadTitle: 'Undead',
    undeadIntro: 'Place ghosts, vampires, and zombies among 45° mirrors to match every edge sightline count.',
    undeadRules1: 'Select a cell and pick Ghost (G), Vampire (V), or Zombie (Z)—or click to cycle monsters.',
    undeadRules2: 'Vampires are only seen directly (invisible in mirrors). Ghosts are only seen after reflecting in a mirror. Zombies are always visible.',
    undeadRules3: 'Edge numbers count how many monsters are visible looking into the board along each reflected sightline.',
    undeadModeA: 'Cycle',
    undeadModeB: 'Clear',
    undeadStat: 'Placed',
    undeadReady: 'Match every reflected sightline count',
    undeadSub: 'Click a cell to cycle Ghost / Vampire / Zombie, or use keypad 1–3.',
    undeadHintPlace: 'Place the right monster in the highlighted cell.',
    // Palisade
    palisadeTitle: 'Palisade',
    palisadeIntro: 'Draw grid walls to divide the board into equal-size regions matching every cell wall count.',
    palisadeRules1: 'Left-click grid edges to draw or remove walls; right-click marks an edge as definitely open.',
    palisadeRules2: 'Every connected region must contain the exact target number of squares shown in the status bar.',
    palisadeRules3: 'A number inside a cell tells how many of its 4 sides are walls (including the outer board border).',
    palisadeModeA: 'Wall',
    palisadeModeB: 'Open',
    palisadeStat: 'Regions',
    palisadeReady: 'Divide into equal regions of {k} cells',
    palisadeSub: 'Click grid edges to build walls; right-click marks open.',
    palisadeHintAdd: 'Draw the highlighted wall edge.',
    palisadeHintRemove: 'Remove the incorrect highlighted wall edge.',
    // Untangle
    untangleTitle: 'Untangle',
    untangleIntro: 'Drag the connected vertices until no two edges cross each other.',
    untangleRules1: 'Drag any node to move it freely around the canvas.',
    untangleRules2: 'Crossing edges glow red; clear edges turn calm.',
    untangleRules3: 'Eliminate every single edge crossing to solve the planar graph.',
    untangleModeA: 'Drag',
    untangleModeB: 'Drag',
    untangleStat: 'Crossings',
    untangleReady: 'Untangle the graph so zero edges cross',
    untangleSub: 'Drag any vertex until all red crossings disappear.',
    untangleHintMove: 'Move the highlighted vertex toward the dashed target ring.',
    // Cross Sums
    crosssumsTitle: 'Cross Sums',
    crosssumsIntro: 'Fill white cells with digits 1–9 without repeats in any run so each horizontal and vertical run matches its sum.',
    crosssumsRules1: 'Select a white cell and enter 1–9 via keypad or keyboard; press N to toggle pencil notes.',
    crosssumsRules2: 'The top-right clue in a dark block is the sum of the white run to its right; the bottom-left clue is the sum below.',
    crosssumsRules3: 'No digit may repeat within the same horizontal or vertical run.',
    crosssumsModeA: 'Number',
    crosssumsModeB: 'Notes',
    crosssumsStat: 'Filled',
    crosssumsReady: 'Match every across and down sum',
    crosssumsSub: 'Select a cell and enter 1–9 without repeats per run.',
    crosssumsHintFix: 'Fix the incorrect digit in the highlighted cell.',
    crosssumsHintPlace: 'Enter {n} in the highlighted cell.',
    // Map
    mapTitle: 'Map',
    mapIntro: 'Color every region on the map using 4 colors so no two bordering regions share the same color.',
    mapRules1: 'Click a region to cycle its color, or press 1–4 / keypad to paint the selected region directly.',
    mapRules2: 'Regions marked with a pin are fixed starting colors.',
    mapRules3: 'No two regions sharing an edge may have the same color.',
    mapModeA: 'Cycle',
    mapModeB: 'Clear',
    mapStat: 'Colored',
    mapReady: 'Four-color the map with no touching duplicates',
    mapSub: 'Click a region to cycle colors, or pick 1–4 below.',
    mapHintPaint: 'Paint the highlighted region with color {n}.',
    // Flood
    floodTitle: 'Flood',
    floodIntro: 'Flood-fill the board from the top-left corner into a single color within the move limit.',
    floodRules1: 'Click any tile (or press 1–6) to switch the top-left connected region to that color.',
    floodRules2: 'Adjacent tiles of the newly chosen color merge into your region.',
    floodRules3: 'Turn the entire grid into one uniform color before running out of moves.',
    floodModeA: 'Flood',
    floodModeB: 'Flood',
    floodStat: 'Moves',
    floodReady: 'Unify the entire board within the move limit',
    floodSub: 'Click a color on the board or press 1–6 to flood from top-left.',
    floodHintPick: 'Flood with color {n} next.',
    floodOutOfMoves: 'Out of moves! Undo or reset to try a shorter sequence.',
    // Fifteen
    fifteenTitle: 'Fifteen',
    fifteenIntro: 'Slide numbered tiles into ascending order from 1 to N with the blank in the bottom-right corner.',
    fifteenRules1: 'Click any tile in the same row or column as the blank to slide it (or slide a whole line at once).',
    fifteenRules2: 'You can also use the arrow keys to slide adjacent tiles into the blank.',
    fifteenRules3: 'Arrange all tiles in order 1, 2, 3, … from top-left to bottom-right.',
    fifteenModeA: 'Slide',
    fifteenModeB: 'Slide',
    fifteenStat: 'Moves',
    fifteenReady: 'Order all tiles from 1 to {n}',
    fifteenSub: 'Click a tile or use arrow keys to slide into the empty space.',
    fifteenHintSlide: 'Slide the highlighted tile next.',
};
const puzzlesText = {
    en: puzzlesEnglish,
    'zh-CN': {
        category: '逻辑推理',
        easy: '简单',
        medium: '中等',
        hard: '困难',
        seed: '种子',
        seedPlaceholder: '例如 NEON42',
        shuffle: '随机',
        start: '开始挑战',
        setupTitle: '难度与种子',
        undo: '撤回',
        hint: '提示',
        reset: '重置',
        newGame: '新一局',
        pause: '暂停',
        paused: '游戏已暂停',
        resume: '点击棋盘继续',
        progress: '进度',
        won: '通关成功！',
        wonSub: '所有逻辑约束已满足，用时 {time}。',
        errors: '{n} 处冲突',
        errorsPlural: '{n} 处冲突',
        keys: 'Z 撤回 · H 提示 · R 重置 · 空格暂停',
        lightupTitle: '点灯',
        lightupIntro: '在白格放置灯泡照亮整个棋盘，灯泡不能互相照到，并满足黑墙上的数字。',
        lightupRules1: '左键点击白格放置或移除灯泡；右键（或切换到标叉模式）标记确定不放灯泡的格子。',
        lightupRules2: '每个灯泡会沿十字方向一直照亮直到撞墙。所有白格必须被照亮，且任意两个灯泡不能互相照亮。',
        lightupRules3: '带数字（0–4）的黑墙表示其上下左右相邻四格中恰好应有对应数量的灯泡。',
        lightupModeA: '灯泡',
        lightupModeB: '标叉',
        lightupStat: '已照亮',
        lightupReady: '照亮全部白格',
        lightupSub: '左键放灯泡，右键做排除标记。',
        lightupHintPlace: '在高亮的白格中放置一个灯泡。',
        lightupHintRemove: '先移除高亮格子里放错的灯泡。',
        lightupHintMark: '将高亮格子标记为空白。',
        tentsTitle: '帐篷与树',
        tentsIntro: '在每棵树旁搭建一顶帐篷，帐篷互不相邻（含对角），并满足行列总数。',
        tentsRules1: '左键点击空地搭建或移除帐篷；右键（或切换到草地模式）标记确定无帐篷的草地。',
        tentsRules2: '每棵树必须与一顶上下左右相邻的帐篷一一配对；任意两顶帐篷不能八方向相邻（含斜角）。',
        tentsRules3: '左侧与顶部的数字分别表示该行和该列应有的帐篷总数。',
        tentsModeA: '帐篷',
        tentsModeB: '草地',
        tentsStat: '帐篷',
        tentsReady: '为每棵树搭配一顶帐篷',
        tentsSub: '左键放帐篷，右键标草地。',
        tentsHintTent: '在高亮格子搭建一顶帐篷。',
        tentsHintRemove: '先移除高亮格子上放错的帐篷。',
        tentsHintGrass: '将高亮格子标记为草地。',
        loopyTitle: '数回',
        loopyIntro: '沿格点连线围成唯一一个闭合回路，使每个数字格周围的边数恰好等于该数字。',
        loopyRules1: '左键点击格点之间的边绘制或擦除回路；右键（或切换到标叉模式）排除不可能连线的边。',
        loopyRules2: '所有线段必须连成唯一一个不交叉、不分叉的完整闭合回路。',
        loopyRules3: '格子里的数字（0–3）表示它周围 4 条边中有几条属于回路。',
        loopyModeA: '连线',
        loopyModeB: '排除',
        loopyStat: '已连边',
        loopyReady: '围成唯一闭合回路',
        loopySub: '左键连边，右键打叉排除。',
        loopyHintLine: '画出高亮显示的这条边。',
        loopyHintRemove: '擦除高亮显示的错误连边。',
        loopyHintCross: '将高亮显示的边打叉排除。',
        bridgesTitle: '数桥',
        bridgesIntro: '在岛屿之间架设水平或垂直的桥梁，满足每座岛的数字且全图连为一体。',
        bridgesRules1: '点击两座同轴岛屿之间的通道（或从一岛拖向另一岛）循环架设 0 / 1 / 2 座桥；右键减少桥梁。',
        bridgesRules2: '桥梁只能水平或垂直架设，不能交叉或穿越其他岛屿，每对岛之间最多架设 2 座桥。',
        bridgesRules3: '每座岛连接的桥总数必须等于岛上数字，且所有岛屿必须通过桥梁连通为一个整体。',
        bridgesModeA: '架桥 +1',
        bridgesModeB: '拆桥 -1',
        bridgesStat: '桥梁',
        bridgesReady: '连通全部岛屿',
        bridgesSub: '点击岛间通道或在岛屿间拖拽架桥。',
        bridgesBlocked: '桥梁不能互相交叉。',
        bridgesDisconnected: '各岛数字已满足，但所有岛屿还必须连通为一个整体。',
        bridgesHintAdd: '将高亮通道调整为 {n} 座桥。',
        bridgesHintRemove: '减少高亮通道上多余的桥梁。',
        towersTitle: '摩天大楼',
        towersIntro: '在每行每列填入 1–N 的楼高，使四周能看到的摩天大楼数量与提示数字一致。',
        towersRules1: '在每行和每列各填入一次 1 至 N，每个数字代表该位置摩天大楼的高度。',
        towersRules2: '棋盘四周的数字表示从该方向往里看能看到的楼栋数——高楼会挡住后面所有更矮的楼。',
        towersRules3: '点选格子后通过下方数字键或键盘 1–N 填数；可切换到「草稿」（快捷键 N）记录候选数。',
        towersModeA: '填数',
        towersModeB: '草稿',
        towersStat: '已填',
        towersReady: '还原四周天际线视野',
        towersSub: '点选格子后输入 1–N，或按 N 切换草稿。',
        towersHintFix: '先修正高亮格子里的错误数字。',
        towersHintPlace: '在高亮格子里填入 {n}。',
        unequalTitle: '不等号',
        unequalIntro: '在每行每列填入不重复的 1–N，并满足相邻格子之间所有的大小不等号。',
        unequalRules1: '每行和每列都必须恰好填入 1 至 N 各一次，不能重复。',
        unequalRules2: '相邻格子之间的不等号（<、>、∧、∨）尖端指向较小的数字。',
        unequalRules3: '点选格子后输入 1–N，可按 N 切换草稿模式标记候选数。',
        unequalModeA: '填数',
        unequalModeB: '草稿',
        unequalStat: '已填',
        unequalReady: '满足全部大小关系',
        unequalSub: '点选格子后输入 1–N，或按 N 切换草稿。',
        unequalHintFix: '先修正高亮格子里的错误数字。',
        unequalHintPlace: '在高亮格子里填入 {n}。',
        calcudokuTitle: '算术数独',
        calcudokuIntro: '在每行每列填入不重复的 1–N，并使每个粗线分区内的数字运算结果等于角标。',
        calcudokuRules1: '每行和每列都必须恰好填入 1 至 N 各一次，数字不重复。',
        calcudokuRules2: '每个粗线分区左上角标有目标值和运算符（+、−、×、÷），分区内所有数字按该运算组合必须等于目标值。',
        calcudokuRules3: '减法与除法仅出现在两格分区中，按大数减/除小数计算，不限位置顺序。',
        calcudokuModeA: '填数',
        calcudokuModeB: '草稿',
        calcudokuStat: '已填',
        calcudokuReady: '解开所有算术分区',
        calcudokuSub: '点选格子后输入 1–N，或按 N 切换草稿。',
        calcudokuHintFix: '先修正高亮格子里的错误数字。',
        calcudokuHintPlace: '在高亮格子里填入 {n}。',
        unrulyTitle: '01 填数',
        unrulyIntro: '在棋盘中填入深浅双色，使每行每列数量相等且任意方向不出现连续三格同色。',
        unrulyRules1: '左键放置/清除深色格，右键（或切换模式）放置/清除浅色格；带圆点的开局格不可更改。',
        unrulyRules2: '每一行和每一列中，深色格与浅色格的数量必须完全相等。',
        unrulyRules3: '横向和纵向均不能出现连续三个相同颜色的格子。',
        unrulyModeA: '深色',
        unrulyModeB: '浅色',
        unrulyStat: '已填',
        unrulyReady: '平衡每行每色且禁止三连',
        unrulySub: '左键填深色，右键填浅色。',
        unrulyHintDark: '将高亮格子填为深色。',
        unrulyHintLight: '将高亮格子填为浅色。',
        mosaicTitle: '马赛克',
        mosaicIntro: '根据格子里的数字涂黑像素，使每个数字等于其周围 3×3 九宫格（含自身）内的黑格总数。',
        mosaicRules1: '左键点击或拖拽涂黑格子；右键（或切换到浅色模式）标记确定留白的浅色格。',
        mosaicRules2: '每个数字（0–9）表示以该格为中心的 3×3 区域（包含自身）里黑格的总数。',
        mosaicRules3: '满足所有数字线索即可拼出完整马赛克。',
        mosaicModeA: '涂黑',
        mosaicModeB: '留白',
        mosaicStat: '线索',
        mosaicReady: '还原每个九宫格的黑格计数',
        mosaicSub: '左键拖拽涂黑，右键标记留白。',
        mosaicHintDark: '将高亮格子涂黑。',
        mosaicHintLight: '将高亮格子标记为留白。',
        rectanglesTitle: '数方',
        rectanglesIntro: '将网格切分为互不重叠的矩形，每个矩形内恰好包含一个数字且面积等于该数字。',
        rectanglesRules1: '在棋盘上按住拖拽框选矩形；右键点击矩形（或切换到擦除模式）可移除该矩形。',
        rectanglesRules2: '所有格子都必须被矩形覆盖，矩形不能重叠，且每个矩形内部恰好包含一个数字。',
        rectanglesRules3: '每个矩形的面积（宽 × 高）必须恰好等于其中的数字。',
        rectanglesModeA: '框选',
        rectanglesModeB: '擦除',
        rectanglesStat: '已覆盖',
        rectanglesReady: '把棋盘切分成对应面积的矩形',
        rectanglesSub: '按住拖拽画矩形，右键删除已有矩形。',
        rectanglesHint: '按高亮区域框出面积为 {n} 的矩形。',
        pearlTitle: '珍珠',
        pearlIntro: '画一条唯一闭合回路穿过全部黑白珍珠，白珠直穿且邻格转弯，黑珠转弯且双臂直行。',
        pearlRules1: '点击相邻两格之间（或在相邻格间按住拖拽）画线或擦线；右键打叉排除连线。',
        pearlRules2: '白珍珠：回路必须笔直穿过白珠，且白珠前后相邻两格中至少有一格发生 90° 转弯。',
        pearlRules3: '黑珍珠：回路必须在黑珠处 90° 转弯，且转弯后的两条边必须各直行至少两格。',
        pearlModeA: '连线',
        pearlModeB: '排除',
        pearlStat: '线段',
        pearlReady: '用单一闭合回路串起所有珍珠',
        pearlSub: '点击或拖拽相邻格中心绘制回路。',
        pearlHintLine: '画出高亮显示的这段连线。',
        pearlHintRemove: '擦除高亮显示的错误连线。',
        islandsTitle: '数墙',
        islandsIntro: '涂黑海墙连成一整片且不出现 2×2 黑块，将棋盘隔成与数字面积相符的白岛。',
        islandsRules1: '左键点击或拖拽涂黑海墙；右键（或切换到白岛模式）给确定属于白岛的格子打点标记。',
        islandsRules2: '每个白格连通块（岛屿）内必须恰好含有一个数字，且该岛屿的格数等于该数字。',
        islandsRules3: '所有黑格必须上下左右连成一整片海洋，且不能出现任何 2×2 的全黑方块。',
        islandsModeA: '黑墙',
        islandsModeB: '白岛',
        islandsStat: '黑墙',
        islandsReady: '用单一连通黑海隔开所有白岛',
        islandsSub: '左键拖拽涂黑墙，右键标记白岛格。',
        islandsDisconnected: '白岛面积已满足，但所有黑墙格必须连成一整片。',
        islandsHintWall: '将高亮格子涂为黑墙。',
        islandsHintIsland: '将高亮格子标记为白岛。',
        singlesTitle: '数壹',
        singlesIntro: '涂黑重复数字，使每行每列无重复白格、黑格互不相邻且全部白格连为一体。',
        singlesRules1: '左键点击涂黑重复数字；右键（或切换到圈白模式）圈出确定保留的白格。',
        singlesRules2: '每一行和每一列中，未被涂黑的白格数字都不能重复。',
        singlesRules3: '涂黑的格子不能上下左右相邻，且所有白格必须四方向连成一整片。',
        singlesModeA: '涂黑',
        singlesModeB: '圈白',
        singlesStat: '已涂黑',
        singlesReady: '消除每行每列的重复数字',
        singlesSub: '左键涂黑重复格，右键圈出保留格。',
        singlesDisconnected: '已无重复数字，但所有白格必须连成一整片。',
        singlesHintShade: '将高亮格子涂黑。',
        singlesHintKeep: '保留高亮格子为白色（取消涂黑）。',
        dominosaTitle: '多米诺',
        dominosaIntro: '把相邻数字两两配对成多米诺骨牌，使从 0–0 到 N–N 的全套骨牌恰好各出现一次。',
        dominosaRules1: '点击相邻两格之间合成或拆开一张多米诺骨牌；右键（或切换到隔断模式）标记不可配对的边。',
        dominosaRules2: '棋盘上的每个格子都必须恰好属于一张 1×2 的多米诺骨牌。',
        dominosaRules3: '全盘所有骨牌的数字组合不能重复，且必须集齐全部组合。',
        dominosaModeA: '配对',
        dominosaModeB: '隔断',
        dominosaStat: '骨牌',
        dominosaReady: '拼出完整不重复的多米诺全集',
        dominosaSub: '点击相邻两格的接缝即可配对或拆开。',
        dominosaHintPair: '将高亮的相邻两格配对为骨牌。',
        dominosaHintSplit: '拆开高亮显示的冲突骨牌。',
        flipTitle: '翻转熄灯',
        flipIntro: '点击方块会同时翻转自身与十字相邻四格的明暗状态，将整盘全部点亮。',
        flipRules1: '点击任意方块会翻转它自己以及上下左右相邻方块的亮暗状态。',
        flipRules2: '目标是将棋盘上所有方块全部点亮。',
        flipRules3: '点击顺序不影响最终结果，重复点击同一格会相互抵消。',
        flipModeA: '翻转',
        flipModeB: '翻转',
        flipStat: '已点亮',
        flipReady: '点亮棋盘上的全部方块',
        flipSub: '点击任意格翻转自身与上下左右邻格。',
        flipHintTap: '点击高亮方块即可沿最短解前进一步。',
        starsTitle: '星辰战',
        starsIntro: '在每行、每列和每个彩色区域各放一颗星，且任意两颗星不能八方向相邻。',
        starsRules1: '左键放置或移除星星；右键（或拖拽标叉模式）标记确定不放星的格子。',
        starsRules2: '每一行、每一列和每一个粗线围成的区域内，都必须恰好放置 1 颗星。',
        starsRules3: '任意两颗星不能上下左右或斜向紧邻。',
        starsModeA: '放星',
        starsModeB: '标叉',
        starsStat: '星星',
        starsReady: '每行每列每区各放一颗星',
        starsSub: '左键放星，右键拖拽标叉排除。',
        starsHintPlace: '在高亮格子放置一颗星。',
        starsHintRemove: '先移除高亮格子上放错的星。',
        galaxiesTitle: '对称星系',
        galaxiesIntro: '沿格边画墙切分棋盘，使每个星系区域恰好含一个圆点且以该点为中心 180° 旋转对称。',
        galaxiesRules1: '点击格边绘制或擦除边界墙，把棋盘分割为若干星系区域。',
        galaxiesRules2: '每个连通区域必须恰好包含一个星系中心点，且绕该中心点旋转 180° 后完全重合。',
        galaxiesRules3: '满足对称条件的完整星系会自动柔和上色。',
        galaxiesModeA: '画墙',
        galaxiesModeB: '擦除',
        galaxiesStat: '星系',
        galaxiesReady: '围绕每个中心点划出对称星系',
        galaxiesSub: '点击格边绘制或擦除区域分割线。',
        galaxiesHintAdd: '画出高亮显示的这条分割边。',
        galaxiesHintRemove: '擦除高亮显示的多余分割边。',
        signpostTitle: '路标连号',
        signpostIntro: '沿着每格的八方向箭头串联全盘，组成从 1 到终点的唯一连续数字链。',
        signpostRules1: '从一个格子按住拖拽到其箭头方向上的目标格即可连接相邻两号；右键点击格子可断开其出边。',
        signpostRules2: '每个数字 k 的下一步 k+1 必须位于 k 格箭头所指的直线上（距离不限）。',
        signpostRules3: '将全盘所有格子连成从 1 到终点星标的唯一完整链路。',
        signpostModeA: '连接',
        signpostModeB: '断开',
        signpostStat: '已连',
        signpostReady: '顺着箭头把全盘连成 1 → N',
        signpostSub: '从一格拖向箭头方向上的目标格进行连接。',
        signpostHintLink: '将高亮格子按箭头连接到下一个目标格。',
        signpostHintUnlink: '断开高亮格子上连错的箭头。',
        netTitle: '旋转管网',
        netIntro: '旋转格子里的管道，把所有终端连通到中心电源且不形成闭环。',
        netRules1: '左键顺时针旋转 90°，右键逆时针旋转 90°（或在底部切换旋转方向）。',
        netRules2: '调整所有管段方向，使全盘节点全部通电连通到中心枢纽。',
        netRules3: '所有接口必须完美对接，不能有悬空端口，也不能形成任何闭环。',
        netModeA: '顺时针 ↻',
        netModeB: '逆时针 ↺',
        netStat: '已通电',
        netReady: '连通整张网络且无闭环',
        netSub: '左键顺时针旋转，右键逆时针旋转。',
        netHintRotate: '旋转高亮格子使其管道对齐。',
        tracksTitle: '铁轨连线',
        tracksIntro: '从入口 A 到出口 B 铺设唯一不交叉的铁轨，满足每行每列的铁轨格总数。',
        tracksRules1: '点击相邻两格之间（或跨格拖拽）铺设或拆除铁轨；右键打叉排除连线。',
        tracksRules2: '铺设唯一一条不分叉、不形成孤立环路的铁轨连通起点 A 与终点 B。',
        tracksRules3: '边缘数字表示该行和该列中经过铁轨的格子总数。',
        tracksModeA: '铺轨',
        tracksModeB: '排除',
        tracksStat: '轨段',
        tracksReady: '连通 A 站与 B 站',
        tracksSub: '点击或拖拽相邻格铺设铁轨。',
        tracksHintAdd: '铺设高亮显示的这段铁轨。',
        tracksHintRemove: '拆除高亮显示的错误铁轨。',
        magnetsTitle: '正负磁铁',
        magnetsIntro: '在多米诺槽位放置 +/− 磁铁或留空，同极不可相邻且满足每行每列正负总数。',
        magnetsRules1: '左键点击槽位循环切换 +/−、−/+ 与空白；右键标记为中性空块（×）。',
        magnetsRules2: '相同磁极（+ 与 +、− 与 −）不能上下左右相邻。',
        magnetsRules3: '顶部/左侧数字表示该列/行的 + 极总数，底部/右侧数字表示 − 极总数。',
        magnetsModeA: '磁铁',
        magnetsModeB: '中性',
        magnetsStat: '磁铁',
        magnetsReady: '平衡每行每列的正负极总数',
        magnetsSub: '左键切换磁铁极性，右键标记中性空块。',
        magnetsHintSet: '调整高亮槽位的磁铁极性。',
        rangeTitle: '十字视野',
        rangeIntro: '涂黑部分格（黑格不相邻、白格全连通），使每个数字等于其十字方向可见白格总数。',
        rangeRules1: '左键涂黑墙格，右键标记确认留白格；带数字的格始终为白格。',
        rangeRules2: '每个数字表示从该格向上下左右四方向看去、直到撞墙或边界所能看到的白格总数（含自身）。',
        rangeRules3: '黑格不能上下左右相邻，且所有白格必须连成一整片。',
        rangeModeA: '黑墙',
        rangeModeB: '白格',
        rangeStat: '线索',
        rangeReady: '还原每个数字的十字视野',
        rangeSub: '左键涂黑墙，右键标记白格。',
        rangeHintWall: '将高亮格子涂黑。',
        rangeHintWhite: '保留高亮格子为白格。',
        fillingTitle: '连块填数',
        fillingIntro: '在空格中填入数字，使每个相同数字连成的区域面积恰好等于该数字本身。',
        fillingRules1: '点选格子后通过下方数字键或键盘 1–9 填数；粗体数字为开局固定线索。',
        fillingRules2: '上下左右相连的相同数字组成一个区域，该区域的格数必须恰好等于这个数字。',
        fillingRules3: '两个不同的同数字区域不能上下左右紧邻。',
        fillingModeA: '填数',
        fillingModeB: '草稿',
        fillingStat: '已填',
        fillingReady: '让每个同数字连通块面积等于其数字',
        fillingSub: '点选格子后输入 1–9，或按 N 切换草稿。',
        fillingHintFix: '先修正高亮格子里的错误数字。',
        fillingHintPlace: '在高亮格子里填入 {n}。',
        undeadTitle: '镜中幽灵',
        undeadIntro: '在 45° 斜镜网格中放置幽灵、吸血鬼与僵尸，满足四周反射视线看到的怪物总数。',
        undeadRules1: '点击空格循环切换 幽灵(G) / 吸血鬼(V) / 僵尸(Z)，也可用下方按键 1–3 直接填入。',
        undeadRules2: '吸血鬼只能在直视时看见（镜中隐身）；幽灵只能在经镜子反射后看见；僵尸直视与镜中都看得见。',
        undeadRules3: '棋盘四周的数字表示顺着该光线（遇 45° 镜面反射）一共能看到几只怪物。',
        undeadModeA: '切换',
        undeadModeB: '擦除',
        undeadStat: '已放',
        undeadReady: '还原每条反射视线的怪物计数',
        undeadSub: '点击空格循环切换幽灵/吸血鬼/僵尸，或按 1–3 输入。',
        undeadHintPlace: '在高亮格子里放置正确的怪物。',
        palisadeTitle: '等分栅栏',
        palisadeIntro: '沿格边筑墙，把棋盘分割为面积完全相等的若干区域，并满足数字格的墙边数。',
        palisadeRules1: '左键点击格边筑墙或拆墙；右键标记确认无墙（打叉）。',
        palisadeRules2: '最终每个连通区域必须恰好包含状态栏所示的固定格数。',
        palisadeRules3: '格子中的数字（0–3）表示它四条边中有几条是墙（包含棋盘最外圈边界）。',
        palisadeModeA: '筑墙',
        palisadeModeB: '打通',
        palisadeStat: '区域',
        palisadeReady: '将棋盘等分为每块 {k} 格的区域',
        palisadeSub: '左键在格边筑墙，右键标记连通。',
        palisadeHintAdd: '在高亮格边处筑墙。',
        palisadeHintRemove: '拆除高亮格边上多余的墙。',
        untangleTitle: '解开缠结',
        untangleIntro: '自由拖动相连的顶点，消除所有交叉线段，还原平面图。',
        untangleRules1: '按住任意节点在画布内自由拖动。',
        untangleRules2: '发生交叉的边会亮红警告，无交叉的边呈柔和色。',
        untangleRules3: '将交叉数降为 0 即可通关。',
        untangleModeA: '拖动',
        untangleModeB: '拖动',
        untangleStat: '交叉数',
        untangleReady: '拖动节点消除全部线段交叉',
        untangleSub: '按住节点拖拽，直到所有红色交叉消失。',
        untangleHintMove: '将高亮节点拖向虚线圆环指示的位置。',
        crosssumsTitle: '数和',
        crosssumsIntro: '在白格填入 1–9，使每段横向与纵向连续白格的数字之和等于斜线提示且不重复。',
        crosssumsRules1: '点选白格后用下方按键或键盘 1–9 填数；按 N 切换草稿。',
        crosssumsRules2: '黑格右上角数字为右侧横段之和，左下角数字为下方纵段之和。',
        crosssumsRules3: '同一横段或纵段内不能出现重复数字。',
        crosssumsModeA: '填数',
        crosssumsModeB: '草稿',
        crosssumsStat: '已填',
        crosssumsReady: '满足每条横纵数和且无重复',
        crosssumsSub: '点选白格填入 1–9，同段内数字不可重复。',
        crosssumsHintFix: '先修正高亮格子中的错误数字。',
        crosssumsHintPlace: '在高亮格子里填入 {n}。',
        mapTitle: '四色地图',
        mapIntro: '用四种颜色为不规则地图区域上色，确保相邻区域颜色互不相同。',
        mapRules1: '点击区域循环切换颜色，或选中后按下方 1–4 键直接填色。',
        mapRules2: '带圆钉标记的区域为固定初始色。',
        mapRules3: '任意共享边界的两个相邻区域不能涂成同一种颜色。',
        mapModeA: '换色',
        mapModeB: '擦除',
        mapStat: '已涂色',
        mapReady: '为整张地图完成无冲突四色涂装',
        mapSub: '点击区域换色，或直接按 1–4 涂色。',
        mapHintPaint: '将高亮区域涂成第 {n} 种颜色。',
        floodTitle: '色彩泛滥',
        floodIntro: '从左上角出发不断切换颜色同化邻块，在规定步数内把整盘染成同一颜色。',
        floodRules1: '点击棋盘上任意色块（或按 1–6），即可把左上角连通区染成该颜色。',
        floodRules2: '与当前区域相邻的同色格子会自动并入你的领地。',
        floodRules3: '在步数上限内将全盘统一为一种颜色即可获胜。',
        floodModeA: '染色',
        floodModeB: '染色',
        floodStat: '步数',
        floodReady: '在步数上限内将全盘染为同色',
        floodSub: '点击任意色块或按 1–6 从左上角开始扩张。',
        floodHintPick: '下一步建议选择第 {n} 种颜色。',
        floodOutOfMoves: '步数已用尽！请撤回或重置再试。',
        fifteenTitle: '十五数码',
        fifteenIntro: '滑动数字方块将其按 1 至 N 的顺序排齐，空格留在右下角。',
        fifteenRules1: '点击与空格同行或同列的任意方块，即可整排滑动过去。',
        fifteenRules2: '也支持使用键盘方向键滑动相邻方块。',
        fifteenRules3: '将全部方块按从左到右、从上到下的升序排齐即可通关。',
        fifteenModeA: '滑动',
        fifteenModeB: '滑动',
        fifteenStat: '步数',
        fifteenReady: '将数字按 1 至 {n} 顺序排齐',
        fifteenSub: '点击方块或按方向键向空位滑动。',
        fifteenHintSlide: '下一步滑动高亮方块。',
    },
    'zh-TW': {
        category: '邏輯推理',
        easy: '簡單',
        medium: '中等',
        hard: '困難',
        seed: '種子',
        seedPlaceholder: '例如 NEON42',
        shuffle: '隨機',
        start: '開始挑戰',
        setupTitle: '難度與種子',
        undo: '復原',
        hint: '提示',
        reset: '重置',
        newGame: '新一局',
        pause: '暫停',
        paused: '遊戲已暫停',
        resume: '點擊棋盤繼續',
        progress: '進度',
        won: '通關成功！',
        wonSub: '所有邏輯條件已滿足，用時 {time}。',
        errors: '{n} 處衝突',
        errorsPlural: '{n} 處衝突',
        keys: 'Z 復原 · H 提示 · R 重置 · 空白鍵暫停',
        lightupTitle: '點燈',
        lightupIntro: '在白格放置燈泡照亮整個棋盤，燈泡不能互相照到，並滿足黑牆數字。',
        lightupRules1: '左鍵點擊白格放置或移除燈泡；右鍵（或切換至標記模式）標記確定不放燈泡的格子。',
        lightupRules2: '每個燈泡會沿十字方向照亮直到撞牆。所有白格必須被照亮，且任意兩個燈泡不可互照。',
        lightupRules3: '帶數字（0–4）的黑牆代表其上下左右相鄰四格中應有的燈泡數量。',
        lightupModeA: '燈泡',
        lightupModeB: '標記',
        lightupStat: '已照亮',
        lightupReady: '照亮全部白格',
        lightupSub: '左鍵放燈泡，右鍵做排除標記。',
        lightupHintPlace: '在高亮的白格放置一個燈泡。',
        lightupHintRemove: '先移除高亮格子中放錯的燈泡。',
        lightupHintMark: '將高亮格子標記為空白。',
        tentsTitle: '帳篷與樹',
        tentsIntro: '在每棵樹旁搭起一頂帳篷，帳篷互不相鄰（含對角），並符合行列總數。',
        tentsRules1: '左鍵點擊空地搭建或移除帳篷；右鍵（或切換至草地模式）標記確定無帳篷的草地。',
        tentsRules2: '每棵樹必須與一頂上下左右相鄰的帳篷一對一配對；帳篷之間不可八方向相鄰。',
        tentsRules3: '左側與頂部的數字代表該橫列與直行應有的帳篷數量。',
        tentsModeA: '帳篷',
        tentsModeB: '草地',
        tentsStat: '帳篷',
        tentsReady: '為每棵樹搭配一頂帳篷',
        tentsSub: '左鍵放帳篷，右鍵標草地。',
        tentsHintTent: '在高亮格子搭起一頂帳篷。',
        tentsHintRemove: '先移除高亮格子上放錯的帳篷。',
        tentsHintGrass: '將高亮格子標記為草地。',
        loopyTitle: '數回',
        loopyIntro: '沿格點連線圍成唯一一個閉合迴路，使每個數字格周圍的邊數恰好等於該數字。',
        loopyRules1: '左鍵點擊格點間的邊繪製或擦除迴路；右鍵（或切換至排除模式）標記不可能連線的邊。',
        loopyRules2: '所有線段必須連成唯一一個不交叉、不分岔的完整閉合迴路。',
        loopyRules3: '格子裡的數字（0–3）表示周圍 4 條邊中有幾條屬於迴路。',
        loopyModeA: '連線',
        loopyModeB: '排除',
        loopyStat: '已連邊',
        loopyReady: '圍成唯一閉合迴路',
        loopySub: '左鍵連邊，右鍵打叉排除。',
        loopyHintLine: '畫出高亮顯示的這條邊。',
        loopyHintRemove: '擦除高亮顯示的錯誤連邊。',
        loopyHintCross: '將高亮顯示的邊打叉排除。',
        bridgesTitle: '數橋',
        bridgesIntro: '在島嶼之間架設水平或垂直橋樑，符合每座島的數字並將全圖連成一體。',
        bridgesRules1: '點擊兩座同軸島嶼間的通道（或從一島拖向另一島）循環架設 0 / 1 / 2 座橋；右鍵減少橋樑。',
        bridgesRules2: '橋樑僅可水平或垂直架設，不可交叉或穿越其他島嶼，每對島間最多 2 座橋。',
        bridgesRules3: '每座島連接的橋總數需等於島上數字，且所有島嶼必須連通為單一網路。',
        bridgesModeA: '架橋 +1',
        bridgesModeB: '拆橋 -1',
        bridgesStat: '橋樑',
        bridgesReady: '連通全部島嶼',
        bridgesSub: '點擊島間通道或在島嶼間拖曳架橋。',
        bridgesBlocked: '橋樑不可互相交叉。',
        bridgesDisconnected: '各島數字已滿足，但所有島嶼仍須連通為一體。',
        bridgesHintAdd: '將高亮通道調整為 {n} 座橋。',
        bridgesHintRemove: '減少高亮通道上多餘的橋樑。',
        towersTitle: '摩天大樓',
        towersIntro: '在每列每行填入 1–N 的樓高，使四周能看到的摩天大樓數量與提示數字一致。',
        towersRules1: '每橫列與每直行各填入一次 1 至 N，數字代表該位置大樓的高度。',
        towersRules2: '棋盤四周的數字代表從該方向往裡看可見的樓棟數——高樓會遮住後方較矮的樓。',
        towersRules3: '點選格子後透過下方數字鍵或鍵盤 1–N 填數；可切換至「草稿」（快捷鍵 N）標記候選數。',
        towersModeA: '填數',
        towersModeB: '草稿',
        towersStat: '已填',
        towersReady: '還原四周天際線視野',
        towersSub: '點選格子後輸入 1–N，或按 N 切換草稿。',
        towersHintFix: '先修正高亮格子中的錯誤數字。',
        towersHintPlace: '在高亮格子中填入 {n}。',
        unequalTitle: '不等號',
        unequalIntro: '在每列每行填入不重複的 1–N，並滿足相鄰格子間所有的大小不等號。',
        unequalRules1: '每橫列與每直行都必須恰好填入 1 至 N 各一次。',
        unequalRules2: '相鄰格子之間的不等號（<、>、∧、∨）尖端指向較小的數字。',
        unequalRules3: '點選格子後輸入 1–N，可按 N 切換草稿模式標記候選數。',
        unequalModeA: '填數',
        unequalModeB: '草稿',
        unequalStat: '已填',
        unequalReady: '滿足全部大小關係',
        unequalSub: '點選格子後輸入 1–N，或按 N 切換草稿。',
        unequalHintFix: '先修正高亮格子中的錯誤數字。',
        unequalHintPlace: '在高亮格子中填入 {n}。',
        calcudokuTitle: '算術數獨',
        calcudokuIntro: '在每列每行填入不重複的 1–N，並使每個粗線分區內的數字運算結果等於角標。',
        calcudokuRules1: '每橫列與每直行都必須恰好填入 1 至 N 各一次。',
        calcudokuRules2: '每個粗線分區左上角標有目標值與運算符（+、−、×、÷），分區內數字組合需等於目標值。',
        calcudokuRules3: '減法與除法僅出現在兩格分區中，以大數減/除小數計算，不限順序。',
        calcudokuModeA: '填數',
        calcudokuModeB: '草稿',
        calcudokuStat: '已填',
        calcudokuReady: '解開所有算術分區',
        calcudokuSub: '點選格子後輸入 1–N，或按 N 切換草稿。',
        calcudokuHintFix: '先修正高亮格子中的錯誤數字。',
        calcudokuHintPlace: '在高亮格子中填入 {n}。',
        unrulyTitle: '01 填數',
        unrulyIntro: '在棋盤中填入深淺雙色，使每列每行數量相等且任意方向不可連續三格同色。',
        unrulyRules1: '左鍵放置/清除深色格，右鍵（或切換模式）放置/清除淺色格；帶圓點的初始格不可更動。',
        unrulyRules2: '每一橫列與直行中，深色格與淺色格數量必須相等。',
        unrulyRules3: '橫向與縱向皆不可出現連續三個相同顏色的格子。',
        unrulyModeA: '深色',
        unrulyModeB: '淺色',
        unrulyStat: '已填',
        unrulyReady: '平衡每列每色且禁止三連',
        unrulySub: '左鍵填深色，右鍵填淺色。',
        unrulyHintDark: '將高亮格子填為深色。',
        unrulyHintLight: '將高亮格子填為淺色。',
        mosaicTitle: '馬賽克',
        mosaicIntro: '依數字塗黑像素，使每個數字等於其周圍 3×3 九宮格（含自身）內的黑格總數。',
        mosaicRules1: '左鍵點擊或拖曳塗黑格子；右鍵（或切換至留白模式）標記確定留白的淺色格。',
        mosaicRules2: '每個數字（0–9）代表以該格為中心的 3×3 區域（含自身）內黑格的總數。',
        mosaicRules3: '滿足所有數字線索即可完成整幅馬賽克。',
        mosaicModeA: '塗黑',
        mosaicModeB: '留白',
        mosaicStat: '線索',
        mosaicReady: '還原每個九宮格的黑格計數',
        mosaicSub: '左鍵拖曳塗黑，右鍵標記留白。',
        mosaicHintDark: '將高亮格子塗黑。',
        mosaicHintLight: '將高亮格子標記為留白。',
        rectanglesTitle: '數方',
        rectanglesIntro: '將網格切分為互不重疊的矩形，每個矩形內恰好包含一個數字且面積等於該數字。',
        rectanglesRules1: '在棋盤上按住拖曳框選矩形；右鍵點擊矩形（或切換至擦除模式）可移除該矩形。',
        rectanglesRules2: '所有格子都必須被矩形覆蓋、不可重疊，且每個矩形內部恰好包含一個數字。',
        rectanglesRules3: '每個矩形的面積（寬 × 高）必須恰好等於其中的數字。',
        rectanglesModeA: '框選',
        rectanglesModeB: '擦除',
        rectanglesStat: '已覆蓋',
        rectanglesReady: '把棋盤切分成對應面積的矩形',
        rectanglesSub: '按住拖曳畫矩形，右鍵刪除已有矩形。',
        rectanglesHint: '依高亮區域框出面積為 {n} 的矩形。',
        pearlTitle: '珍珠',
        pearlIntro: '畫一條唯一閉合迴路穿過全部黑白珍珠，白珠直穿且鄰格轉彎，黑珠轉彎且雙臂直行。',
        pearlRules1: '點擊相鄰兩格之間（或在相鄰格間按住拖曳）畫線或擦線；右鍵打叉排除連線。',
        pearlRules2: '白珍珠：迴路必須筆直穿過白珠，且白珠前後相鄰兩格中至少有一格發生 90° 轉彎。',
        pearlRules3: '黑珍珠：迴路必須在黑珠處 90° 轉彎，且轉彎後的兩條邊必須各直行至少兩格。',
        pearlModeA: '連線',
        pearlModeB: '排除',
        pearlStat: '線段',
        pearlReady: '用單一閉合迴路串起所有珍珠',
        pearlSub: '點擊或拖曳相鄰格中心繪製迴路。',
        pearlHintLine: '畫出高亮顯示的這段連線。',
        pearlHintRemove: '擦除高亮顯示的錯誤連線。',
        islandsTitle: '數牆',
        islandsIntro: '塗黑海牆連成一整片且不出現 2×2 黑塊，將棋盤隔成與數字面積相符的白島。',
        islandsRules1: '左鍵點擊或拖曳塗黑海牆；右鍵（或切換至白島模式）標記確定屬於白島的格子。',
        islandsRules2: '每個白格連通塊（島嶼）內必須恰好含有一個數字，且該島嶼的格數等於該數字。',
        islandsRules3: '所有黑格必須上下左右連成一整片海洋，且不能出現任何 2×2 的全黑方塊。',
        islandsModeA: '黑牆',
        islandsModeB: '白島',
        islandsStat: '黑牆',
        islandsReady: '用單一連通黑海隔開所有白島',
        islandsSub: '左鍵拖曳塗黑牆，右鍵標記白島格。',
        islandsDisconnected: '白島面積已滿足，但所有黑牆格必須連成一整片。',
        islandsHintWall: '將高亮格子塗為黑牆。',
        islandsHintIsland: '將高亮格子標記為白島。',
        singlesTitle: '數壹',
        singlesIntro: '塗黑重複數字，使每列每行無重複白格、黑格互不相鄰且全部白格連為一體。',
        singlesRules1: '左鍵點擊塗黑重複數字；右鍵（或切換至圈白模式）圈出確定保留的白格。',
        singlesRules2: '每一橫列與直行中，未被塗黑的白格數字都不能重複。',
        singlesRules3: '塗黑的格子不可上下左右相鄰，且所有白格必須四方向連成一整片。',
        singlesModeA: '塗黑',
        singlesModeB: '圈白',
        singlesStat: '已塗黑',
        singlesReady: '消除每列每行的重複數字',
        singlesSub: '左鍵塗黑重複格，右鍵圈出保留格。',
        singlesDisconnected: '已無重複數字，但所有白格必須連成一整片。',
        singlesHintShade: '將高亮格子塗黑。',
        singlesHintKeep: '保留高亮格子為白色（取消塗黑）。',
        dominosaTitle: '多米諾',
        dominosaIntro: '把相鄰數字兩兩配對成多米諾骨牌，使從 0–0 到 N–N 的全套骨牌恰好各出現一次。',
        dominosaRules1: '點擊相鄰兩格之間合成或拆開一張骨牌；右鍵（或切換至隔斷模式）標記不可配對的邊。',
        dominosaRules2: '棋盤上的每個格子都必須恰好屬於一張 1×2 的多米諾骨牌。',
        dominosaRules3: '全盤所有骨牌的數字組合不能重複，且必須集齊全部組合。',
        dominosaModeA: '配對',
        dominosaModeB: '隔斷',
        dominosaStat: '骨牌',
        dominosaReady: '拼出完整不重複的多米諾全集',
        dominosaSub: '點擊相鄰兩格的接縫即可配對或拆開。',
        dominosaHintPair: '將高亮的相鄰兩格配對為骨牌。',
        dominosaHintSplit: '拆開高亮顯示的衝突骨牌。',
        flipTitle: '翻轉熄燈',
        flipIntro: '點擊方塊會同時翻轉自身與十字相鄰四格的明暗狀態，將整盤全部點亮。',
        flipRules1: '點擊任意方塊會翻轉它自己以及上下左右相鄰方塊的亮暗狀態。',
        flipRules2: '目標是將棋盤上所有方塊全部點亮。',
        flipRules3: '點擊順序不影響最終結果，重複點擊同一格會互相抵消。',
        flipModeA: '翻轉',
        flipModeB: '翻轉',
        flipStat: '已點亮',
        flipReady: '點亮棋盤上的全部方塊',
        flipSub: '點擊任意格翻轉自身與上下左右鄰格。',
        flipHintTap: '點擊高亮方塊即可沿最短解前進一步。',
        starsTitle: '星辰戰',
        starsIntro: '在每列、每行與每個彩色區域各放一顆星，且任意兩顆星不能八方向相鄰。',
        starsRules1: '左鍵放置或移除星星；右鍵（或拖曳標叉模式）標記確定不放星的格子。',
        starsRules2: '每一橫列、直行與粗線區域內，都必須恰好放置 1 顆星。',
        starsRules3: '任意兩顆星不可上下左右或斜向緊鄰。',
        starsModeA: '放星',
        starsModeB: '標叉',
        starsStat: '星星',
        starsReady: '每列每行每區各放一顆星',
        starsSub: '左鍵放星，右鍵拖曳標叉排除。',
        starsHintPlace: '在高亮格子放置一顆星。',
        starsHintRemove: '先移除高亮格子上放錯的星。',
        galaxiesTitle: '對稱星系',
        galaxiesIntro: '沿格邊畫牆切分棋盤，使每個星系區域恰好含一個圓點且以該點為中心 180° 旋轉對稱。',
        galaxiesRules1: '點擊格邊繪製或擦除邊界牆，把棋盤分割為若干星系區域。',
        galaxiesRules2: '每個連通區域必須恰好包含一個中心點，且繞該中心點旋轉 180° 後完全重合。',
        galaxiesRules3: '滿足對稱條件的完整星系會自動柔和上色。',
        galaxiesModeA: '畫牆',
        galaxiesModeB: '擦除',
        galaxiesStat: '星系',
        galaxiesReady: '圍繞每個中心點劃出對稱星系',
        galaxiesSub: '點擊格邊繪製或擦除區域分割線。',
        galaxiesHintAdd: '畫出高亮顯示的這條分割邊。',
        galaxiesHintRemove: '擦除高亮顯示的多餘分割邊。',
        signpostTitle: '路標連號',
        signpostIntro: '沿著每格的八方向箭頭串聯全盤，組成從 1 到終點的唯一連續數字鏈。',
        signpostRules1: '從一個格子按住拖曳到其箭頭方向上的目標格即可連接相鄰兩號；右鍵點擊格子可斷開出邊。',
        signpostRules2: '每個數字 k 的下一步 k+1 必須位於 k 格箭頭所指的直線上（距離不限）。',
        signpostRules3: '將全盤所有格子連成從 1 到終點星標的唯一完整鏈路。',
        signpostModeA: '連接',
        signpostModeB: '斷開',
        signpostStat: '已連',
        signpostReady: '順著箭頭把全盤連成 1 → N',
        signpostSub: '從一格拖向箭頭方向上的目標格進行連接。',
        signpostHintLink: '將高亮格子按箭頭連接到下一個目標格。',
        signpostHintUnlink: '斷開高亮格子上連錯的箭頭。',
        netTitle: '旋轉管網',
        netIntro: '旋轉格子裡的管道，把所有終端連通到中心電源且不形成閉環。',
        netRules1: '左鍵順時針旋轉 90°，右鍵逆時針旋轉 90°（或在底部切換方向）。',
        netRules2: '調整所有管段方向，使全盤節點全部通電連通到中心樞紐。',
        netRules3: '所有接口必須完美對接，不能有懸空端口，也不可形成閉環。',
        netModeA: '順時針 ↻',
        netModeB: '逆時針 ↺',
        netStat: '已通電',
        netReady: '連通整張網路且無閉環',
        netSub: '左鍵順時針旋轉，右鍵逆時針旋轉。',
        netHintRotate: '旋轉高亮格子使其管道對齊。',
        tracksTitle: '鐵軌連線',
        tracksIntro: '從入口 A 到出口 B 鋪設唯一不交叉的鐵軌，滿足每列每行的鐵軌格總數。',
        tracksRules1: '點擊相鄰兩格之間（或跨格拖曳）鋪設或拆除鐵軌；右鍵打叉排除。',
        tracksRules2: '鋪設唯一一條不分岔、無孤立環路的鐵軌連通起點 A 與終點 B。',
        tracksRules3: '邊緣數字代表該橫列與直行中經過鐵軌的格子總數。',
        tracksModeA: '鋪軌',
        tracksModeB: '排除',
        tracksStat: '軌段',
        tracksReady: '連通 A 站與 B 站',
        tracksSub: '點擊或拖曳相鄰格鋪設鐵軌。',
        tracksHintAdd: '鋪設高亮顯示的這段鐵軌。',
        tracksHintRemove: '拆除高亮顯示的錯誤鐵軌。',
        magnetsTitle: '正負磁鐵',
        magnetsIntro: '在多米諾槽位放置 +/− 磁鐵或留空，同極不可相鄰且滿足每列每行正負總數。',
        magnetsRules1: '左鍵點擊槽位循環切換 +/−、−/+ 與空白；右鍵標記為中性空塊（×）。',
        magnetsRules2: '相同磁極（+ 與 +、− 與 −）不可上下左右相鄰。',
        magnetsRules3: '頂部/左側數字表示 + 極總數，底部/右側數字表示 − 極總數。',
        magnetsModeA: '磁鐵',
        magnetsModeB: '中性',
        magnetsStat: '磁鐵',
        magnetsReady: '平衡每列每行的正負極總數',
        magnetsSub: '左鍵切換磁鐵極性，右鍵標記中性空塊。',
        magnetsHintSet: '調整高亮槽位的磁鐵極性。',
        rangeTitle: '十字視野',
        rangeIntro: '塗黑部分格（黑格不相鄰、白格全連通），使每個數字等於其十字方向可見白格總數。',
        rangeRules1: '左鍵塗黑牆格，右鍵標記確認留白格；帶數字的格始終為白格。',
        rangeRules2: '每個數字表示從該格向上下左右四方向看去所能看到的白格總數（含自身）。',
        rangeRules3: '黑格不可上下左右相鄰，且所有白格必須連成一整片。',
        rangeModeA: '黑牆',
        rangeModeB: '白格',
        rangeStat: '線索',
        rangeReady: '還原每個數字的十字視野',
        rangeSub: '左鍵塗黑牆，右鍵標記白格。',
        rangeHintWall: '將高亮格子塗黑。',
        rangeHintWhite: '保留高亮格子為白格。',
        fillingTitle: '連塊填數',
        fillingIntro: '在空格中填入數字，使每個相同數字連成的區域面積恰好等於該數字本身。',
        fillingRules1: '點選格子後透過下方數字鍵或鍵盤 1–9 填數；粗體數字為開局固定線索。',
        fillingRules2: '上下左右相連的相同數字組成一個區域，該區域的格數必須等於這個數字。',
        fillingRules3: '兩個不同的同數字區域不可上下左右緊鄰。',
        fillingModeA: '填數',
        fillingModeB: '草稿',
        fillingStat: '已填',
        fillingReady: '讓每個同數字連通塊面積等於其數字',
        fillingSub: '點選格子後輸入 1–9，或按 N 切換草稿。',
        fillingHintFix: '先修正高亮格子中的錯誤數字。',
        fillingHintPlace: '在高亮格子中填入 {n}。',
        undeadTitle: '鏡中幽靈',
        undeadIntro: '在 45° 斜鏡網格中放置幽靈、吸血鬼與殭屍，滿足四周反射視線看到的怪物總數。',
        undeadRules1: '點擊空格循環切換 幽靈(G) / 吸血鬼(V) / 殭屍(Z)，也可用下方按鍵 1–3 直接填入。',
        undeadRules2: '吸血鬼只能在直視時看見（鏡中隱身）；幽靈只能在經鏡子反射後看見；殭屍皆可見。',
        undeadRules3: '棋盤四周的數字代表順著該光線反射路徑一共能看到幾隻怪物。',
        undeadModeA: '切換',
        undeadModeB: '擦除',
        undeadStat: '已放',
        undeadReady: '還原每條反射視線的怪物計數',
        undeadSub: '點擊空格循環切換幽靈/吸血鬼/殭屍，或按 1–3 輸入。',
        undeadHintPlace: '在高亮格子中放置正確的怪物。',
        palisadeTitle: '等分柵欄',
        palisadeIntro: '沿格邊築牆，把棋盤分割為面積完全相等的若干區域，並滿足數字格的牆邊數。',
        palisadeRules1: '左鍵點擊格邊築牆或拆牆；右鍵標記確認無牆（打叉）。',
        palisadeRules2: '最終每個連通區域必須恰好包含狀態欄所示的固定格數。',
        palisadeRules3: '格子中的數字（0–3）表示它四條邊中有幾條是牆（包含棋盤最外圈邊界）。',
        palisadeModeA: '築牆',
        palisadeModeB: '打通',
        palisadeStat: '區域',
        palisadeReady: '將棋盤等分為每塊 {k} 格的區域',
        palisadeSub: '左鍵在格邊築牆，右鍵標記連通。',
        palisadeHintAdd: '在高亮格邊處築牆。',
        palisadeHintRemove: '拆除高亮格邊上多餘的牆。',
        untangleTitle: '解開纏結',
        untangleIntro: '自由拖曳相連的頂點，消除所有交叉線段，還原平面圖。',
        untangleRules1: '按住任意節點在畫布內自由拖曳。',
        untangleRules2: '發生交叉的邊會亮紅警告，無交叉的邊呈柔和色。',
        untangleRules3: '將交叉數降為 0 即可通關。',
        untangleModeA: '拖曳',
        untangleModeB: '拖曳',
        untangleStat: '交叉數',
        untangleReady: '拖曳節點消除全部線段交叉',
        untangleSub: '按住節點拖曳，直到所有紅色交叉消失。',
        untangleHintMove: '將高亮節點拖向虛線圓環指示的位置。',
        crosssumsTitle: '數和',
        crosssumsIntro: '在白格填入 1–9，使每段橫向與縱向連續白格的數字之和等於斜線提示且不重複。',
        crosssumsRules1: '點選白格後用下方按鍵或鍵盤 1–9 填數；按 N 切換草稿。',
        crosssumsRules2: '黑格右上角數字為右側橫段之和，左下角數字為下方縱段之和。',
        crosssumsRules3: '同一橫段或縱段內不能出現重複數字。',
        crosssumsModeA: '填數',
        crosssumsModeB: '草稿',
        crosssumsStat: '已填',
        crosssumsReady: '滿足每條橫縱數和且無重複',
        crosssumsSub: '點選白格填入 1–9，同段內數字不可重複。',
        crosssumsHintFix: '先修正高亮格子中的錯誤數字。',
        crosssumsHintPlace: '在高亮格子中填入 {n}。',
        mapTitle: '四色地圖',
        mapIntro: '用四種顏色為不規則地圖區域上色，確保相鄰區域顏色互不相同。',
        mapRules1: '點擊區域循環切換顏色，或選中後按下方 1–4 鍵直接填色。',
        mapRules2: '帶圓釘標記的區域為固定初始色。',
        mapRules3: '任意共享邊界的兩個相鄰區域不能塗成同一種顏色。',
        mapModeA: '換色',
        mapModeB: '擦除',
        mapStat: '已塗色',
        mapReady: '為整張地圖完成無衝突四色塗裝',
        mapSub: '點擊區域換色，或直接按 1–4 塗色。',
        mapHintPaint: '將高亮區域塗成第 {n} 種顏色。',
        floodTitle: '色彩泛濫',
        floodIntro: '從左上角出發不斷切換顏色同化鄰塊，在規定步數內把整盤染成同一顏色。',
        floodRules1: '點擊棋盤上任意色塊（或按 1–6），即可把左上角連通區染成該顏色。',
        floodRules2: '與當前區域相鄰的同色格子會自動併入你的領地。',
        floodRules3: '在步數上限內將全盤統一為一種顏色即可獲勝。',
        floodModeA: '染色',
        floodModeB: '染色',
        floodStat: '步數',
        floodReady: '在步數上限內將全盤染為同色',
        floodSub: '點擊任意色塊或按 1–6 從左上角開始擴張。',
        floodHintPick: '下一步建議選擇第 {n} 種顏色。',
        floodOutOfMoves: '步數已用盡！請撤回或重置再試。',
        fifteenTitle: '十五數碼',
        fifteenIntro: '滑動數字方塊將其按 1 至 N 的順序排齊，空格留在右下角。',
        fifteenRules1: '點擊與空格同行或同列的任意方塊，即可整排滑動過去。',
        fifteenRules2: '也支援使用鍵盤方向鍵滑動相鄰方塊。',
        fifteenRules3: '將全部方塊按從左到右、從上到下的升序排齊即可通關。',
        fifteenModeA: '滑動',
        fifteenModeB: '滑動',
        fifteenStat: '步數',
        fifteenReady: '將數字按 1 至 {n} 順序排齊',
        fifteenSub: '點擊方塊或按方向鍵向空位滑動。',
        fifteenHintSlide: '下一步滑動高亮方塊。',
    },
    ja: {
        category: 'ロジックパズル',
        easy: '初級',
        medium: '中級',
        hard: '上級',
        seed: 'シード',
        seedPlaceholder: '例: NEON42',
        shuffle: 'ランダム',
        start: '開始する',
        setupTitle: '難易度とシード',
        undo: '戻す',
        hint: 'ヒント',
        reset: 'リセット',
        newGame: '新しい問題',
        pause: '一時停止',
        paused: '一時停止中',
        resume: '盤面をタップして再開',
        progress: '進捗',
        won: 'クリア！',
        wonSub: 'すべての条件を満たしました（{time}）。',
        errors: '矛盾 {n} 件',
        errorsPlural: '矛盾 {n} 件',
        keys: 'Z 戻す · H ヒント · R リセット · Space 一時停止',
        lightupTitle: 'ライトアップ',
        lightupIntro: '白マスに電球を置いて盤面全体を照らし、黒マスの数字を満たしましょう。',
        lightupRules1: '左クリックで電球を設置・撤去。右クリック（またはマークモード）で電球を置かない目印を付けます。',
        lightupRules2: '電球は上下左右の壁まで照らします。すべての白マスを照らし、電球同士が照らし合わないようにしてください。',
        lightupRules3: '数字（0–4）付きの黒マスは、上下左右に隣接する電球の個数を示します。',
        lightupModeA: '電球',
        lightupModeB: 'マーク',
        lightupStat: '照明',
        lightupReady: 'すべての白マスを照らそう',
        lightupSub: '左クリックで電球、右クリックで目印。',
        lightupHintPlace: 'ハイライトされたマスに電球を置きましょう。',
        lightupHintRemove: 'ハイライトされた誤った電球を外しましょう。',
        lightupHintMark: 'ハイライトされたマスに目印を付けましょう。',
        tentsTitle: 'テントと木',
        tentsIntro: '各木の隣にテントを1つずつ配置し、テント同士が接しないように行列の数を合わせましょう。',
        tentsRules1: '左クリックでテントを設置・撤去。右クリック（または草モード）で空マスに目印を付けます。',
        tentsRules2: 'すべての木は上下左右に隣接するテントと1対1で組になります。テント同士は斜めを含め接してはいけません。',
        tentsRules3: '左と上の数字は、その行・列に入るテントの個数を示します。',
        tentsModeA: 'テント',
        tentsModeB: '草地',
        tentsStat: 'テント',
        tentsReady: 'すべての木にテントを配置しよう',
        tentsSub: '左クリックでテント、右クリックで草地マーク。',
        tentsHintTent: 'ハイライトされたマスにテントを置きましょう。',
        tentsHintRemove: 'ハイライトされた誤ったテントを外しましょう。',
        tentsHintGrass: 'ハイライトされたマスを草地にマークしましょう。',
        loopyTitle: 'ルーピー',
        loopyIntro: '点と点を線でつなぎ、数字マスの辺の数を満たす1つの閉じたループを作りましょう。',
        loopyRules1: '左クリックで辺に線を引く・消す。右クリック（または×モード）で線を引かない辺をマークします。',
        loopyRules2: '線は枝分かれや交差のない、ただ1つの大きな輪にする必要があります。',
        loopyRules3: 'マスの数字（0–3）は、周囲4辺のうちループに含まれる辺の数を示します。',
        loopyModeA: '線',
        loopyModeB: '×マーク',
        loopyStat: '線数',
        loopyReady: '1つの閉じたループを作ろう',
        loopySub: '左クリックで線、右クリックで×マーク。',
        loopyHintLine: 'ハイライトされた辺に線を引きましょう。',
        loopyHintRemove: 'ハイライトされた誤った線を消しましょう。',
        loopyHintCross: 'ハイライトされた辺に×を付けましょう。',
        bridgesTitle: 'ブリッジ',
        bridgesIntro: '島同士を縦横の橋でつなぎ、すべての島の数字を満たして全体を1つにつなげましょう。',
        bridgesRules1: '島の間をクリック（または島から島へドラッグ）して橋を 0 / 1 / 2 本に切り替え。右クリックで減らします。',
        bridgesRules2: '橋は縦横のみで交差や島をまたぐことはできず、同じ島の組には最大2本まで架けられます。',
        bridgesRules3: '各島の橋の合計を数字と一致させ、すべての島を1つのネットワークにつなげてください。',
        bridgesModeA: '橋 +1',
        bridgesModeB: '橋 -1',
        bridgesStat: '橋数',
        bridgesReady: 'すべての島を1つにつなごう',
        bridgesSub: '島の間をクリックまたはドラッグして橋を架けます。',
        bridgesBlocked: '橋同士は交差できません。',
        bridgesDisconnected: '数字は合っていますが、すべての島が1つにつながっていません。',
        bridgesHintAdd: 'ハイライトされた区間の橋を {n} 本に調整しましょう。',
        bridgesHintRemove: 'ハイライトされた区間の余分な橋を外しましょう。',
        towersTitle: 'ビルディング',
        towersIntro: '各行・各列に 1–N の高さを入れ、外周の数字と同じ棟数が見えるように配置しましょう。',
        towersRules1: '各行・各列に 1 から N までの数字（ビルの高さ）を重複なく入れます。',
        towersRules2: '外周の数字はその方向から見たときに見えるビルの棟数を示します。高いビルの後ろの低いビルは隠れます。',
        towersRules3: 'マスを選択してキーパッドまたは 1–N キーで入力。メモ（N）で候補を書き込めます。',
        towersModeA: '入力',
        towersModeB: 'メモ',
        towersStat: '入力済',
        towersReady: '全方向の視界を合わせよう',
        towersSub: 'マスを選んで 1–N を入力、N でメモ切替。',
        towersHintFix: 'ハイライトされたマスの誤った数字を修正しましょう。',
        towersHintPlace: 'ハイライトされたマスに {n} を入れましょう。',
        unequalTitle: '不等号パズル',
        unequalIntro: '各行・各列に 1–N を入れ、隣り合うマス間のすべての不等号を満たしましょう。',
        unequalRules1: '各行・各列に 1 から N までの数字を重複なく入れます。',
        unequalRules2: '隣り合うマス間の不等号（<, >, ∧, ∨）は小さい数字の方を指します。',
        unequalRules3: 'マスを選択して 1–N を入力。メモ（N）で候補を書き込めます。',
        unequalModeA: '入力',
        unequalModeB: 'メモ',
        unequalStat: '入力済',
        unequalReady: 'すべての不等号を満たそう',
        unequalSub: 'マスを選んで 1–N を入力、N でメモ切替。',
        unequalHintFix: 'ハイライトされたマスの誤った数字を修正しましょう。',
        unequalHintPlace: 'ハイライトされたマスに {n} を入れましょう。',
        calcudokuTitle: '計算数独',
        calcudokuIntro: '各行・各列に 1–N を入れ、太線ブロックごとの計算結果を目標値に合わせましょう。',
        calcudokuRules1: '各行・各列に 1 から N までの数字を重複なく入れます。',
        calcudokuRules2: '太線ブロック左上の目標値と演算記号（+, −, ×, ÷）に合うように数字を入れます。',
        calcudokuRules3: '引き算と割り算は2マスブロックのみで、大きい数から小さい数を引いた（割った）結果となります。',
        calcudokuModeA: '入力',
        calcudokuModeB: 'メモ',
        calcudokuStat: '入力済',
        calcudokuReady: 'すべての計算ブロックを解こう',
        calcudokuSub: 'マスを選んで 1–N を入力、N でメモ切替。',
        calcudokuHintFix: 'ハイライトされたマスの誤った数字を修正しましょう。',
        calcudokuHintPlace: 'ハイライトされたマスに {n} を入れましょう。',
        unrulyTitle: '01 パズル',
        unrulyIntro: '各行・各列で濃淡の数が等しく、同じ色が3つ連続しないように盤面を埋めましょう。',
        unrulyRules1: '左クリックで濃色、右クリック（またはモード切替）で淡色を配置。点付きのマスは固定です。',
        unrulyRules2: 'すべての行と列で、濃色と淡色のマス数がちょうど同じになる必要があります。',
        unrulyRules3: '縦横いずれの方向にも同じ色が3マス以上連続してはいけません。',
        unrulyModeA: '濃色',
        unrulyModeB: '淡色',
        unrulyStat: '入力済',
        unrulyReady: '各行列を均等に・3連続禁止',
        unrulySub: '左クリックで濃色、右クリックで淡色。',
        unrulyHintDark: 'ハイライトされたマスに濃色を置きましょう。',
        unrulyHintLight: 'ハイライトされたマスに淡色を置きましょう。',
        mosaicTitle: 'モザイク',
        mosaicIntro: '数字が周囲 3×3（自身を含む）の黒マス数と一致するようにマスを塗りましょう。',
        mosaicRules1: '左クリック・ドラッグで黒塗り、右クリック（または白モード）で白確定の目印を付けます。',
        mosaicRules2: '数字（0–9）はそのマスを中心とする 3×3 範囲内の黒マスの合計数を示します。',
        mosaicRules3: 'すべての数字条件を満たせばクリアです。',
        mosaicModeA: '黒塗り',
        mosaicModeB: '白マーク',
        mosaicStat: '手がかり',
        mosaicReady: '3×3 の黒マス数をすべて合わせよう',
        mosaicSub: '左ドラッグで黒塗り、右クリックで白マーク。',
        mosaicHintDark: 'ハイライトされたマスを黒く塗りましょう。',
        mosaicHintLight: 'ハイライトされたマスを白くマークしましょう。',
        rectanglesTitle: '四角に切れ',
        rectanglesIntro: '各長方形に数字が1つだけ入り、面積がその数字と一致するように盤面を分割しましょう。',
        rectanglesRules1: '盤面をドラッグして長方形を作成。右クリック（または消去モード）で長方形を削除できます。',
        rectanglesRules2: 'すべてのマスを重ならない長方形で覆い、各長方形に数字が1つだけ入るようにします。',
        rectanglesRules3: '長方形の面積（縦 × 横）は中の数字と一致する必要があります。',
        rectanglesModeA: '描く',
        rectanglesModeB: '消す',
        rectanglesStat: '分割済',
        rectanglesReady: '数字と同じ面積の長方形に分けよう',
        rectanglesSub: 'ドラッグで長方形を作成、右クリックで削除。',
        rectanglesHint: 'ハイライト範囲に面積 {n} の長方形を作りましょう。',
        pearlTitle: 'パール',
        pearlIntro: '白丸は直進して前後で曲がり、黒丸は曲がって2マス直進する1つの閉じたループを描きましょう。',
        pearlRules1: '隣り合うマスの間をクリック（またはドラッグ）して線を引き、右クリックで×印を付けます。',
        pearlRules2: '白パールは直進で通過し、直前または直後のマスで必ず 90° 曲がる必要があります。',
        pearlRules3: '黒パールは必ず 90° 曲がり、出た先の2辺はそれぞれ少なくとも2マス直進する必要があります。',
        pearlModeA: '線',
        pearlModeB: '×マーク',
        pearlStat: '線数',
        pearlReady: 'すべてのパールを1つの輪でつなごう',
        pearlSub: '隣接マスをクリックまたはドラッグして線を引きます。',
        pearlHintLine: 'ハイライトされた区間を線でつなぎましょう。',
        pearlHintRemove: 'ハイライトされた誤った線を消しましょう。',
        islandsTitle: 'ぬりかべ',
        islandsIntro: '2×2 の黒塊を作らず黒マスを1つにつなぎ、数字と同じ面積の白い島を作りましょう。',
        islandsRules1: '左クリック・ドラッグで黒壁を塗り、右クリック（または島モード）で白マスの点を打ちます。',
        islandsRules2: '各白い島には数字が1つだけ入り、島のマス数がその数字と一致する必要があります。',
        islandsRules3: 'すべての黒マスは上下左右に1つにつながり、2×2 の黒塊を作ってはいけません。',
        islandsModeA: '黒壁',
        islandsModeB: '白島',
        islandsStat: '黒壁',
        islandsReady: '1つの黒い海で白い島を分けよう',
        islandsSub: '左ドラッグで黒壁、右クリックで白島マーク。',
        islandsDisconnected: '島は揃いましたが、すべての黒壁が1つにつながっていません。',
        islandsHintWall: 'ハイライトされたマスを黒壁に塗りましょう。',
        islandsHintIsland: 'ハイライトされたマスを白島にマークしましょう。',
        singlesTitle: 'ひとりにしてくれ',
        singlesIntro: '重複する数字を黒く塗り、黒マスが隣接せず白マスが1つにつながるようにしましょう。',
        singlesRules1: '左クリックで黒塗り、右クリック（または丸印モード）で残す白マスに印を付けます。',
        singlesRules2: '同じ行・列に残る白マスの数字は重複してはいけません。',
        singlesRules3: '黒マス同士は縦横に接してはならず、すべての白マスは縦横に1つにつながります。',
        singlesModeA: '黒塗り',
        singlesModeB: '丸印',
        singlesStat: '黒マス',
        singlesReady: '各行列の重複数字をなくそう',
        singlesSub: '左クリックで黒塗り、右クリックで白確定マーク。',
        singlesDisconnected: '重複はありませんが、すべての白マスを1つにつなげる必要があります。',
        singlesHintShade: 'ハイライトされたマスを黒く塗りましょう。',
        singlesHintKeep: 'ハイライトされたマスは白のまま残しましょう。',
        dominosaTitle: 'ドミノ分割',
        dominosaIntro: '隣り合う数字をペアにして、0–0 から N–N までの全ドミノが1組ずつ揃うように分けましょう。',
        dominosaRules1: '隣り合う2マスの間をクリックしてドミノを結合・解除。右クリックで仕切り線を付けます。',
        dominosaRules2: 'すべてのマスがいずれか1つの 1×2 ドミノに属する必要があります。',
        dominosaRules3: '同じ数字ペアのドミノが重複してはいけません。',
        dominosaModeA: 'ペア',
        dominosaModeB: '仕切り',
        dominosaStat: 'ドミノ',
        dominosaReady: '重複なく全ドミノを揃えよう',
        dominosaSub: '隣り合うマスの境界をクリックして結合します。',
        dominosaHintPair: 'ハイライトされた2マスをドミノに結合しましょう。',
        dominosaHintSplit: 'ハイライトされた重複ドミノを解除しましょう。',
        flipTitle: 'フリップ',
        flipIntro: 'マスを押すと自身と上下左右の明暗が反転。盤面全体を明るく点灯させましょう。',
        flipRules1: 'マスをクリックすると、そのマスと上下左右に隣接するマスの状態が反転します。',
        flipRules2: 'すべてのマスを明るい状態にすればクリアです。',
        flipRules3: '押す順番は結果に影響せず、同じマスを2回押すと元に戻ります。',
        flipModeA: '反転',
        flipModeB: '反転',
        flipStat: '点灯',
        flipReady: 'すべてのマスを点灯させよう',
        flipSub: 'クリックしたマスと上下左右が反転します。',
        flipHintTap: 'ハイライトされたマスを押して最短手順を進めましょう。',
        starsTitle: 'スターバトル',
        starsIntro: '各行・各列・各ブロックに星を1つずつ、星同士が斜めを含め接しないように配置しましょう。',
        starsRules1: '左クリックで星を配置・撤去。右クリック（または×モード）で空きマスに印を付けます。',
        starsRules2: 'すべての行・列・太線ブロックに星をちょうど1つ配置します。',
        starsRules3: '星同士は縦横斜めいずれの方向にも接してはいけません。',
        starsModeA: '星',
        starsModeB: '×マーク',
        starsStat: '星',
        starsReady: '各行・列・区画に星を1つ配置',
        starsSub: '左クリックで星、右ドラッグで×マーク。',
        starsHintPlace: 'ハイライトされたマスに星を置きましょう。',
        starsHintRemove: 'ハイライトされた誤った星を外しましょう。',
        galaxiesTitle: '天体ショー',
        galaxiesIntro: '各領域に丸印が1つ入り、その丸印を中心に180°点対称となるように盤面を分けましょう。',
        galaxiesRules1: 'マスの辺をクリックして境界線を引き、盤面を領域に分割します。',
        galaxiesRules2: '各領域は中心点を1つだけ含み、その点を中心に180°回転対称である必要があります。',
        galaxiesRules3: '完成した対称領域は自動的にハイライトされます。',
        galaxiesModeA: '境界線',
        galaxiesModeB: '消す',
        galaxiesStat: '領域',
        galaxiesReady: '各中心の周りに点対称の領域を作ろう',
        galaxiesSub: '辺をクリックして境界線を引きます。',
        galaxiesHintAdd: 'ハイライトされた辺に境界線を引きましょう。',
        galaxiesHintRemove: 'ハイライトされた不要な境界線を消しましょう。',
        signpostTitle: 'サインポスト',
        signpostIntro: 'マスの矢印に従って盤面全体を 1 からゴールまでの1本の連続した道につなぎましょう。',
        signpostRules1: 'マスから矢印方向にある次のマスへドラッグして連結。右クリックで連結を解除します。',
        signpostRules2: '数字 k の次の数字 k+1 は、k のマスの矢印が指す直線上に並んでいる必要があります。',
        signpostRules3: '1 からゴールの星まで、すべてのマスを1本の列につなぎましょう。',
        signpostModeA: '連結',
        signpostModeB: '解除',
        signpostStat: '連結済',
        signpostReady: '矢印をたどって 1 からゴールへつなごう',
        signpostSub: '矢印方向のマスへドラッグして番号をつなぎます。',
        signpostHintLink: 'ハイライトされたマスを矢印先の次マスへつなぎましょう。',
        signpostHintUnlink: 'ハイライトされた誤った連結を解除しましょう。',
        netTitle: 'ネットワーク',
        netIntro: 'タイルを回転させて、ループを作らず全ノードを中央の電源につなぎましょう。',
        netRules1: '左クリックで時計回りに 90°、右クリックで反時計回りに回転します。',
        netRules2: 'すべてのパイプを中央のハブへ接続し、全端末を通電させてください。',
        netRules3: '未接続の端や閉じたループがあってはいけません。',
        netModeA: '右回転 ↻',
        netModeB: '左回転 ↺',
        netStat: '通電',
        netReady: '全ノードをループなしで接続しよう',
        netSub: '左クリックで右回転、右クリックで左回転。',
        netHintRotate: 'ハイライトされたタイルを回転して接続しましょう。',
        tracksTitle: '線路パズル',
        tracksIntro: 'A から B まで1本の線路を敷き、各行・各列の線路マス数を合わせましょう。',
        tracksRules1: '隣接マスの間をクリック（またはドラッグ）で線路を敷設・撤去。右クリックで×印。',
        tracksRules2: '入口 A から出口 B まで枝分かれのない1本の線路でつなぎます。',
        tracksRules3: '外周の数字はその行・列を通る線路マスの合計数を示します。',
        tracksModeA: '線路',
        tracksModeB: '×マーク',
        tracksStat: '区間',
        tracksReady: 'A 駅から B 駅まで線路をつなごう',
        tracksSub: 'マス間をクリックまたはドラッグして線路を敷きます。',
        tracksHintAdd: 'ハイライトされた区間に線路を敷きましょう。',
        tracksHintRemove: 'ハイライトされた誤った線路を外しましょう。',
        magnetsTitle: 'マグネット',
        magnetsIntro: 'ドミノ枠に +/− 磁石または空白を配置し、同極が接しないように行列の数を合わせましょう。',
        magnetsRules1: '左クリックで +/−・−/+・空白を切替。右クリックで中立ブロック（×）にします。',
        magnetsRules2: '同じ極（+ 同士、− 同士）は縦横に接してはいけません。',
        magnetsRules3: '上・左の数字は + 極の数、下・右の数字は − 極の数を示します。',
        magnetsModeA: '磁石',
        magnetsModeB: '中立',
        magnetsStat: '磁石',
        magnetsReady: '各行列の + / − 極数を合わせよう',
        magnetsSub: '左クリックで極性切替、右クリックで中立マーク。',
        magnetsHintSet: 'ハイライトされた枠の極性を調整しましょう。',
        rangeTitle: 'くろます',
        rangeIntro: '黒マスが隣接せず白マスが1つにつながるように塗り、数字から縦横に見える白マス数を合わせましょう。',
        rangeRules1: '左クリックで黒壁、右クリックで白確定マーク。数字マスは常に白マスです。',
        rangeRules2: '数字はそのマス自身を含め、縦横の黒壁に遮られるまでに連続して見える白マスの総数です。',
        rangeRules3: '黒マス同士は縦横に接してはならず、全白マスは1つにつながります。',
        rangeModeA: '黒壁',
        rangeModeB: '白マス',
        rangeStat: '手がかり',
        rangeReady: '各数字から見える白マス数を合わせよう',
        rangeSub: '左クリックで黒壁、右クリックで白マーク。',
        rangeHintWall: 'ハイライトされたマスを黒く塗りましょう。',
        rangeHintWhite: 'ハイライトされたマスは白のまま残しましょう。',
        fillingTitle: 'フィルオミノ',
        fillingIntro: '同じ数字がつながるブロックのマス数が、その数字と一致するように盤面を埋めましょう。',
        fillingRules1: 'マスを選択して 1–9 を入力。太字の数字は固定ヒントです。',
        fillingRules2: '縦横につながる同じ数字の塊は、ちょうどその数字と同じマス数になる必要があります。',
        fillingRules3: '同じ数字の別々のブロックが縦横に接してはいけません。',
        fillingModeA: '入力',
        fillingModeB: 'メモ',
        fillingStat: '入力済',
        fillingReady: '同じ数字の塊をその面積に合わせよう',
        fillingSub: 'マスを選んで 1–9 を入力、N でメモ切替。',
        fillingHintFix: 'ハイライトされたマスの誤った数字を修正しましょう。',
        fillingHintPlace: 'ハイライトされたマスに {n} を入れましょう。',
        undeadTitle: 'アンデッド',
        undeadIntro: '斜め鏡の盤面にゴースト・吸血鬼・ゾンビを配置し、各視線から見える数を合わせましょう。',
        undeadRules1: '空きマスをクリックして G / V / Z を切替（またはキー 1–3 で直接入力）。',
        undeadRules2: '吸血鬼は直視のみ（鏡に映らない）、ゴーストは鏡越しのみ、ゾンビは常に見えます。',
        undeadRules3: '外周の数字は鏡で反射しながら見えるモンスターの合計数を示します。',
        undeadModeA: '切替',
        undeadModeB: '消す',
        undeadStat: '配置済',
        undeadReady: 'すべての反射視線の数を合わせよう',
        undeadSub: 'クリックで G/V/Z を切替、または 1–3 で入力。',
        undeadHintPlace: 'ハイライトされたマスに正しいモンスターを配置しましょう。',
        palisadeTitle: 'パリセード',
        palisadeIntro: 'マスの数字を満たすように境界線を引き、盤面を同じ面積の領域に分割しましょう。',
        palisadeRules1: '左クリックで壁を引き、右クリックで壁がない目印（×）を付けます。',
        palisadeRules2: 'すべての領域がステータス表示と同じ面積になるように分割します。',
        palisadeRules3: 'マス内の数字（0–3）は外周を含む4辺のうち壁になる辺の数を示します。',
        palisadeModeA: '壁',
        palisadeModeB: '×マーク',
        palisadeStat: '領域',
        palisadeReady: 'すべて {k} マスの領域に分割しよう',
        palisadeSub: '左クリックで壁、右クリックで×マーク。',
        palisadeHintAdd: 'ハイライトされた辺に壁を引きましょう。',
        palisadeHintRemove: 'ハイライトされた余分な壁を消しましょう。',
        untangleTitle: 'アントングル',
        untangleIntro: '頂点をドラッグして動かし、すべての辺の交差をなくしましょう。',
        untangleRules1: '任意のノードをドラッグして自由に移動できます。',
        untangleRules2: '交差している辺は赤く表示されます。',
        untangleRules3: '交差数が 0 になればクリアです。',
        untangleModeA: '移動',
        untangleModeB: '移動',
        untangleStat: '交差数',
        untangleReady: 'すべての辺の交差をなくそう',
        untangleSub: '赤い交差がなくなるまで頂点を動かしてください。',
        untangleHintMove: 'ハイライトされた頂点を点線の丸の方向へ動かしましょう。',
        crosssumsTitle: 'カックロ',
        crosssumsIntro: '同じ列内で重複なく 1–9 を入れ、縦横の合計が手がかりと一致するように埋めましょう。',
        crosssumsRules1: '白マスを選んで 1–9 を入力（N でメモ切替）。',
        crosssumsRules2: '斜線マスの右上は右方向、左下は下方向の連続白マスの合計です。',
        crosssumsRules3: '1つの連続区間内に同じ数字は重複できません。',
        crosssumsModeA: '入力',
        crosssumsModeB: 'メモ',
        crosssumsStat: '入力済',
        crosssumsReady: '縦横の合計をすべて合わせよう',
        crosssumsSub: 'マスを選んで重複なく 1–9 を入力します。',
        crosssumsHintFix: 'ハイライトされたマスの誤った数字を修正しましょう。',
        crosssumsHintPlace: 'ハイライトされたマスに {n} を入れましょう。',
        mapTitle: '四色マップ',
        mapIntro: '隣り合う領域が同じ色にならないように4色で地図を塗り分けましょう。',
        mapRules1: '領域をクリックして色を切替、または 1–4 キーで直接塗ります。',
        mapRules2: 'ピン付きの領域は最初から色が固定されています。',
        mapRules3: '辺を共有する隣り合った領域に同じ色は塗れません。',
        mapModeA: '塗る',
        mapModeB: '消す',
        mapStat: '塗済',
        mapReady: '隣り合う色が重ならないように4色で塗ろう',
        mapSub: '領域をクリックまたは 1–4 で色を選びます。',
        mapHintPaint: 'ハイライトされた領域を色 {n} で塗りましょう。',
        floodTitle: 'フラッド',
        floodIntro: '左上から色を切り替えて広げ、制限手数内に盤面全体を1色に染めましょう。',
        floodRules1: '任意の色のマスをクリック（または 1–6）すると左上の領域がその色に変わります。',
        floodRules2: '隣接する同じ色のマスが自動的に領域へ吸収されます。',
        floodRules3: '制限手数以内に盤面全体を1色に統一すればクリアです。',
        floodModeA: '塗替',
        floodModeB: '塗替',
        floodStat: '手数',
        floodReady: '制限手数内に盤面を1色に統一しよう',
        floodSub: '色をクリックまたは 1–6 で左上から広げます。',
        floodHintPick: '次は色 {n} を選びましょう。',
        floodOutOfMoves: '手数オーバーです。戻すかリセットして再挑戦してください。',
        fifteenTitle: '15 パズル',
        fifteenIntro: '数字パネルをスライドして 1 から N まで順番に並べましょう。',
        fifteenRules1: '空きマスと同じ行・列のパネルをクリックするとまとめてスライドします。',
        fifteenRules2: '方向キーでも隣接パネルをスライドできます。',
        fifteenRules3: '左上から右下へ 1, 2, 3… の順に並べればクリアです。',
        fifteenModeA: 'スライド',
        fifteenModeB: 'スライド',
        fifteenStat: '手数',
        fifteenReady: '1 から {n} まで昇順に並べよう',
        fifteenSub: 'パネルをクリックするか方向キーでスライドします。',
        fifteenHintSlide: 'ハイライトされたパネルをスライドしましょう。',
    },
};

// --- src/puzzle-shell.ts ---
"use strict";
/** The controls are outside the live region. Only the current step is in the DOM. */
function hintNavigation(stage, total, go, close, apply) {
    const row = document.createElement('div');
    row.className = 'pz-hint-nav';
    const counter = document.createElement('span');
    counter.textContent = `${stage + 1} / ${total}`;
    row.append(counter);
    function control(action, text, click) {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.action = action;
        b.textContent = text;
        b.onclick = () => {
            const root = row.closest('main');
            const focused = document.activeElement === b;
            click();
            // Rendering a different step replaces this button. Keep keyboard focus
            // on navigation, never on an action that changes the board.
            if (focused && root) {
                const nav = root.querySelector('.pz-hint-nav');
                const next = nav?.querySelector(`[data-action="${action}"]:enabled`)
                    ?? nav?.querySelector('button:enabled')
                    ?? root.querySelector('#pzHint, .cl-tools button:nth-child(2)');
                next?.focus({ preventScroll: true });
            }
        };
        row.append(b);
        return b;
    }
    control('back', hintText('上一步', '上一步', 'Previous', '戻る'), () => go(stage - 1)).disabled = stage === 0;
    if (stage + 1 < total) {
        control('next', hintText('下一步', '下一步', 'Next', '次へ'), () => go(stage + 1));
    }
    else if (apply) {
        control('apply', hintText('应用', '套用', 'Apply', '適用'), apply);
    }
    const dismiss = control('dismiss', '×', close);
    dismiss.title = hintText('关闭提示', '關閉提示', 'Close hint', 'ヒントを閉じる');
    dismiss.setAttribute('aria-label', dismiss.title);
    return row;
}
const puzzleShell = (() => {
    let active = null;
    let altMode = false;
    let paused = false;
    let lastTick = performance.now();
    let bannerText = null;
    let guide = null;
    let stage = 0;
    let rafId = 0;
    let canvasW = 480;
    let canvasH = 480;
    const root = () => get('#puzzleView');
    const canvas = () => get('#pzCanvas');
    const board = () => get('#pzBoard');
    const tx = () => puzzlesText[document.documentElement.lang in puzzlesText
        ? document.documentElement.lang : 'en'];
    // Controllers opt in individually. A single rule and short deductions
    // still show the original hint immediately.
    function countHint(move, intro, action, highlight, apply) {
        if (!move.proof) {
            highlight(true);
            return move.reason + '\n' + action;
        }
        const { focus, assumption, deductions, conclusion } = move.proof;
        const pages = [{
                title: hintText('观察线索', '觀察線索', 'Look at the clues', '手掛かりを確認'),
                text: [intro, focus].filter(Boolean).join('\n'),
            }];
        // Keep each deduction intact and leave the final inference for the reveal.
        // Repeat the premise on each page so an assumption never looks like a fact.
        const title = assumption ? hintText('检验假设', '檢驗假設', 'Test the assumption', '仮定を検証')
            : hintText('逐项排除', '逐項排除', 'Narrow the options', '候補を絞る');
        for (let i = 0; i < deductions.length; i += 4) {
            const text = [assumption, ...deductions.slice(i, i + 4)].filter(Boolean).join('\n');
            pages.push({ title, text });
        }
        pages.push({
            title: hintText('得出结论', '得出結論', 'Conclusion', '結論'),
            text: [assumption, conclusion, action].filter(Boolean).join('\n'),
        });
        return { pages, highlight, apply };
    }
    function clearHint() {
        guide?.highlight(false);
        guide = null;
        stage = 0;
        bannerText = null;
    }
    function showStep(index) {
        if (!guide || paused || !guide.pages[index])
            return;
        stage = index;
        guide.highlight(index === guide.pages.length - 1);
        renderUI();
    }
    function dismissHint() {
        clearHint();
        renderUI();
    }
    function applyStep() {
        if (!active || paused || !guide || stage !== guide.pages.length - 1 || active.getInfo(tx()).won)
            return;
        if (guide.apply())
            finishMove(active, false, 520);
    }
    function readColors() {
        const cs = getComputedStyle(document.body);
        const dark = document.body.dataset.mode === 'dark';
        const val = (name, fb) => cs.getPropertyValue(name).trim() || fb;
        return {
            dark,
            bg: val('--bg', dark ? '#111619' : '#f4f6f8'),
            surface: val('--surface', dark ? '#1b2228' : '#ffffff'),
            ink: val('--ink', dark ? '#e6edf3' : '#1e293b'),
            muted: val('--muted', dark ? '#8b99a8' : '#64748b'),
            line: val('--line', dark ? '#34414e' : '#cbd5e1'),
            accent: val('--accent', dark ? '#60a5fa' : '#2563eb'),
            wash: val('--wash', dark ? '#1e3248' : '#dbeafe'),
            key: val('--key', dark ? '#25303a' : '#e2e8f0'),
        };
    }
    function formatTime(ms) {
        const sec = Math.max(0, Math.floor(ms / 1000));
        const m = String(Math.floor(sec / 60)).padStart(2, '0');
        const s = String(sec % 60).padStart(2, '0');
        return `${m}:${s}`;
    }
    function sizeCanvas() {
        const host = board();
        const rect = host.getBoundingClientRect();
        const side = Math.max(220, Math.floor(Math.min(rect.width || 480, rect.height || rect.width || 480)));
        canvasW = side;
        canvasH = side;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const cv = canvas();
        cv.style.width = side + 'px';
        cv.style.height = side + 'px';
        const targetW = Math.round(side * dpr);
        const targetH = Math.round(side * dpr);
        if (cv.width !== targetW || cv.height !== targetH) {
            cv.width = targetW;
            cv.height = targetH;
        }
    }
    function drawNow() {
        if (!active)
            return;
        sizeCanvas();
        const cv = canvas();
        const ctx = cv.getContext('2d');
        if (!ctx)
            return;
        const dpr = cv.width / canvasW;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, canvasW, canvasH);
        active.draw(ctx, canvasW, canvasH, readColors(), performance.now());
        ctx.restore();
    }
    function renderUI() {
        if (!active)
            return;
        const m = tx();
        const info = active.getInfo(m);
        const [modeA, modeB] = active.modeLabels(m);
        root().classList.toggle('paused', paused);
        const diffLabel = info.difficulty === 'easy' ? m.easy : info.difficulty === 'medium' ? m.medium : m.hard;
        setDifficultyLabel(get('#pzSetup span'), diffLabel, diffLabel + ' · ' + info.seed);
        button('pzUndo').disabled = !info.canUndo || paused;
        label('pzUndo', m.undo);
        label('pzHint', m.hint);
        label('pzReset', m.reset);
        label('pzPause', paused ? t.resume : m.pause);
        roundControls(root(), {
            level: diffLabel, time: formatTime(active.getElapsed()), finished: info.won, paused,
            toggle: () => button('pzPause').click(), restart: () => button('pzReset').click(),
            newGame: () => button('pzNew').click(),
            details: () => roundDetails(diffLabel, info.seed, openSetup, () => {
                paragraph(info.statLabel + ' · ' + info.statValue);
                if (info.errorCount)
                    paragraph(get('#pzErrValue').textContent);
            }),
        });
        get('#pzStatLabel').textContent = info.statLabel;
        get('#pzStatValue').textContent = info.statValue;
        const errBox = get('#pzErrBox');
        errBox.hidden = info.errorCount === 0;
        errBox.classList.toggle('has-error', info.errorCount > 0);
        get('#pzErrValue').textContent = (info.errorCount === 1 ? m.errors : m.errorsPlural).replace('{n}', String(info.errorCount));
        displayTime(get('#pzTime'), formatTime(active.getElapsed()));
        const msgH = get('#puzzleView .pz-message h2');
        const msgP = get('#puzzleView .pz-message p');
        const page = !paused && !info.won && guide ? guide.pages[stage] : null;
        msgP.classList.toggle('is-hint', !!page || (!!bannerText && !paused && !info.won));
        const nav = get('#pzHintPages');
        nav.hidden = !page;
        nav.replaceChildren();
        if (guide && page) {
            nav.append(hintNavigation(stage, guide.pages.length, showStep, dismissHint, applyStep));
            msgP.scrollTop = 0;
        }
        if (paused) {
            msgH.textContent = m.paused;
            msgP.textContent = m.resume;
        }
        else if (info.won) {
            msgH.textContent = m.won;
            msgP.textContent = m.wonSub.replace('{time}', formatTime(active.getElapsed()));
        }
        else if (guide && page) {
            msgH.textContent = page.title;
            msgP.textContent = page.text;
        }
        else if (bannerText) {
            msgH.textContent = m.hint;
            msgP.textContent = bannerText;
        }
        else {
            msgH.textContent = info.title;
            msgP.textContent = info.subtitle;
        }
        const pct = info.progressTotal > 0 ? Math.min(100, Math.round((info.progressDone / info.progressTotal) * 100)) : 0;
        get('#pzProgressLabel').textContent = m.progress;
        get('#pzProgressPct').textContent = `${pct}%`;
        const prog = get('#pzProgress');
        prog.max = Math.max(1, info.progressTotal);
        prog.value = Math.min(info.progressDone, prog.max);
        const btnA = button('pzModeA');
        const btnB = button('pzModeB');
        btnA.textContent = modeA;
        btnB.textContent = modeB;
        btnA.setAttribute('aria-pressed', String(!altMode));
        btnB.setAttribute('aria-pressed', String(altMode));
        const padEl = get('#pzNumpad');
        const maxDigit = active.numberPad ? active.numberPad() : 0;
        padEl.hidden = maxDigit <= 0;
        if (maxDigit > 0) {
            padEl.replaceChildren();
            for (let d = 1; d <= maxDigit; d++) {
                const b = document.createElement('button');
                b.type = 'button';
                b.textContent = String(d);
                b.onclick = () => triggerDigit(d);
                padEl.append(b);
            }
            const erase = document.createElement('button');
            erase.type = 'button';
            erase.className = 'pz-erase';
            erase.textContent = '✕';
            erase.onclick = () => triggerDigit(0);
            padEl.append(erase);
        }
        get('#pzNew span').textContent = m.newGame;
        get('#pzFloatNew span').textContent = m.newGame;
        const overlay = get('#pzOverlay');
        overlay.hidden = !info.won;
        if (info.won) {
            get('#pzOutcome').textContent = `${m.won} ${formatTime(active.getElapsed())}`;
        }
        drawNow();
    }
    function tick(now) {
        if (!active) {
            rafId = 0;
            return;
        }
        const info = active.getInfo(tx());
        if (!paused && !dialog.open && !info.won && active.resumable()) {
            const dt = Math.min(1000, Math.max(0, now - lastTick));
            active.setElapsed(active.getElapsed() + dt);
            displayTime(get('#pzTime'), formatTime(active.getElapsed()));
        }
        lastTick = now;
        drawNow();
        rafId = requestAnimationFrame(tick);
    }
    function startLoop() {
        lastTick = performance.now();
        if (!rafId)
            rafId = requestAnimationFrame(tick);
    }
    function stopLoop() {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
    }
    function openSetup() {
        if (!active)
            return;
        const ctrl = active;
        const m = tx();
        const info = ctrl.getInfo(m);
        let chosenDiff = info.difficulty;
        modal(m.setupTitle);
        const form = document.createElement('div');
        form.className = 'pz-setup-form';
        const diffRow = document.createElement('div');
        diffRow.className = 'pz-diff-row';
        const diffButtons = [];
        for (const d of PuzzleCore.DIFFICULTIES) {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = d === 'easy' ? m.easy : d === 'medium' ? m.medium : m.hard;
            b.setAttribute('aria-pressed', String(d === chosenDiff));
            b.onclick = () => {
                chosenDiff = d;
                for (let i = 0; i < diffButtons.length; i++) {
                    diffButtons[i].setAttribute('aria-pressed', String(PuzzleCore.DIFFICULTIES[i] === chosenDiff));
                }
            };
            diffButtons.push(b);
            diffRow.append(b);
        }
        const seedRow = document.createElement('div');
        seedRow.className = 'pz-seed-row';
        const input = document.createElement('input');
        input.value = portrait.matches ? PuzzleCore.randomSeed() : info.seed;
        input.placeholder = m.seedPlaceholder;
        input.setAttribute('aria-label', m.seed);
        const shuf = document.createElement('button');
        shuf.type = 'button';
        shuf.textContent = m.shuffle;
        shuf.onclick = () => { input.value = PuzzleCore.randomSeed(); };
        seedRow.append(input, shuf);
        const startBtn = document.createElement('button');
        startBtn.type = 'button';
        startBtn.className = 'primary';
        startBtn.textContent = m.start;
        startBtn.onclick = () => {
            paused = false;
            clearHint();
            ctrl.newGame(chosenDiff, input.value.trim() || undefined);
            ctrl.setElapsed(0);
            ctrl.persist();
            closeModal();
            renderUI();
        };
        form.append(diffRow, seedRow, startBtn);
        content.append(form);
    }
    function finishMove(controller, wasWon, frequency) {
        clearHint();
        controller.persist();
        if (!wasWon && controller.getInfo(tx()).won) {
            tone(523, 0);
            tone(659, 0.08);
            tone(784, 0.16);
            tone(1047, 0.25);
        }
        else {
            tone(frequency);
        }
        renderUI();
    }
    function triggerDigit(digit) {
        if (!active || paused || !active.onDigit)
            return;
        const wasWon = active.getInfo(tx()).won;
        if (active.onDigit(digit, altMode)) {
            finishMove(active, wasWon, digit === 0 ? 300 : altMode ? 360 : 500);
        }
    }
    function pointerCoords(ev) {
        const rect = canvas().getBoundingClientRect();
        return [ev.clientX - rect.left, ev.clientY - rect.top];
    }
    let wired = false;
    function wireEvents() {
        if (wired)
            return;
        wired = true;
        const cv = canvas();
        cv.addEventListener('contextmenu', e => e.preventDefault());
        cv.addEventListener('pointerdown', ev => {
            if (!active)
                return;
            if (paused) {
                paused = false;
                lastTick = performance.now();
                renderUI();
                return;
            }
            if (ev.button !== 0 && ev.button !== 2)
                return;
            ev.preventDefault();
            cv.setPointerCapture(ev.pointerId);
            const [x, y] = pointerCoords(ev);
            const wasWon = active.getInfo(tx()).won;
            const hadHint = !!guide || !!bannerText;
            clearHint();
            const changed = active.onPointerDown(x, y, ev.button, altMode, canvasW, canvasH);
            if (changed) {
                finishMove(active, wasWon, ev.button === 2 || altMode ? 320 : 480);
            }
            else if (hadHint || bannerText) {
                renderUI();
            }
            else {
                drawNow();
            }
        });
        cv.addEventListener('pointermove', ev => {
            if (!active || paused || !active.onPointerMove)
                return;
            const [x, y] = pointerCoords(ev);
            const changed = active.onPointerMove(x, y, ev.buttons, altMode, canvasW, canvasH);
            if (changed) {
                clearHint();
                active.persist();
                renderUI();
            }
            else {
                drawNow();
            }
        });
        cv.addEventListener('pointerup', ev => {
            if (!active || paused || !active.onPointerUp)
                return;
            const [x, y] = pointerCoords(ev);
            const wasWon = active.getInfo(tx()).won;
            const changed = active.onPointerUp(x, y, ev.button, altMode, canvasW, canvasH);
            if (changed)
                finishMove(active, wasWon, 480);
        });
        cv.addEventListener('pointerleave', () => {
            active?.onPointerLeave?.();
            drawNow();
        });
        get('#pzWindow').addEventListener('click', () => {
            if (active && paused) {
                paused = false;
                lastTick = performance.now();
                renderUI();
            }
        });
        button('pzSetup').onclick = openSetup;
        button('pzUndo').onclick = () => {
            if (!active || paused)
                return;
            if (active.undo()) {
                clearHint();
                tone(340);
                active.persist();
                renderUI();
            }
        };
        button('pzHint').onclick = () => {
            if (!active || paused || active.getInfo(tx()).won)
                return;
            if (guide) {
                showStep(stage + 1);
                return;
            }
            const msg = active.hint(tx());
            if (msg && typeof msg !== 'string') {
                guide = msg;
                bannerText = null;
                showStep(0);
                tone(660);
                return;
            }
            bannerText = msg || hintText('目前未能证明下一步。请检查已有标记或换一组线索。', '目前未能證明下一步。請檢查已有標記或換一組線索。', 'No next move has been proved. Check your marks or try another clue.', '次の手を確定できません。印を確認するか別の手掛かりを試してください。');
            if (msg)
                tone(660);
            renderUI();
        };
        button('pzReset').onclick = () => {
            if (!active)
                return;
            paused = false;
            clearHint();
            active.reset();
            active.setElapsed(0);
            active.persist();
            tone(300);
            renderUI();
        };
        button('pzPause').onclick = () => {
            if (!active)
                return;
            if (active.getInfo(tx()).won)
                return;
            paused = !paused;
            lastTick = performance.now();
            renderUI();
        };
        button('pzModeA').onclick = () => {
            altMode = false;
            renderUI();
        };
        button('pzModeB').onclick = () => {
            altMode = true;
            renderUI();
        };
        const startFresh = () => {
            if (!active)
                return;
            const diff = active.getInfo(tx()).difficulty;
            paused = false;
            clearHint();
            active.newGame(diff);
            active.setElapsed(0);
            active.persist();
            tone(540);
            renderUI();
        };
        button('pzNew').onclick = startFresh;
        button('pzFloatNew').onclick = startFresh;
        const arrows = {
            arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1],
        };
        document.addEventListener('keydown', ev => {
            if (!active || dialog.open)
                return;
            if (ev.target instanceof HTMLElement &&
                (ev.target.isContentEditable || ev.target.matches('input, textarea, select')))
                return;
            if (ev.ctrlKey || ev.metaKey || ev.altKey)
                return;
            const k = ev.key.toLowerCase();
            if (k === 'z') {
                ev.preventDefault();
                button('pzUndo').click();
            }
            else if (k === 'escape' && guide) {
                ev.preventDefault();
                dismissHint();
            }
            else if (k === 'h') {
                ev.preventDefault();
                if (ev.repeat)
                    return;
                if (ev.shiftKey && guide)
                    showStep(stage - 1);
                else
                    button('pzHint').click();
            }
            else if (k === 'r') {
                ev.preventDefault();
                button('pzReset').click();
            }
            else if (k === ' ') {
                if (ev.target instanceof HTMLElement && ev.target.closest('.pz-hint-nav'))
                    return;
                ev.preventDefault();
                button('pzPause').click();
            }
            else if (k >= '1' && k <= '9' && active.numberPad && Number(k) <= active.numberPad()) {
                ev.preventDefault();
                triggerDigit(Number(k));
            }
            else if ((k === 'backspace' || k === 'delete' || k === '0') && active.onDigit) {
                ev.preventDefault();
                triggerDigit(0);
            }
            else if (k === 'n' && active.numberPad && active.numberPad() > 0) {
                ev.preventDefault();
                altMode = !altMode;
                renderUI();
            }
            else if (active.onArrow && arrows[k]) {
                ev.preventDefault();
                if (paused)
                    return;
                const wasWon = active.getInfo(tx()).won;
                const result = active.onArrow(...arrows[k]);
                if (result === 'move') {
                    finishMove(active, wasWon, 480);
                }
                else if (result)
                    drawNow();
            }
        });
        window.addEventListener('resize', () => {
            if (active)
                drawNow();
        });
    }
    function register(controller) {
        wireEvents();
        return {
            id: controller.id,
            view: 'puzzleView', newGame: openSetup,
            title: () => controller.title(tx()),
            category: () => tx().category,
            description: () => controller.intro(tx()),
            preview: () => controller.preview(),
            resumable: () => controller.resumable(),
            launch: (opts) => {
                const m = tx();
                const currentInfo = controller.getInfo(m);
                const diff = opts.difficulty ?? currentInfo.difficulty;
                if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
                    controller.newGame(diff, opts.seed);
                    controller.setElapsed(0);
                    controller.persist();
                }
            },
            render: () => {
                clearHint();
                active = controller;
                paused = false;
                altMode = false;
                renderUI();
                startLoop();
            },
            leave: () => {
                if (active === controller) {
                    clearHint();
                    controller.clearTransient?.();
                    controller.persist();
                    active = null;
                    stopLoop();
                }
            },
            help: () => {
                const m = tx();
                modal(controller.title(m));
                for (const p of controller.rules(m))
                    paragraph(p);
                paragraph(m.keys);
            },
        };
    }
    function setBanner(msg) {
        clearHint();
        bannerText = msg;
    }
    return { register, setBanner, countHint };
})();
