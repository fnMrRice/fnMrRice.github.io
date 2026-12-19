"use strict";
// --- src/sudoku.ts ---
"use strict";
function adjacentCells(i) {
    const neighbors = [];
    if (i >= 9)
        neighbors.push(i - 9);
    if (i < 72)
        neighbors.push(i + 9);
    if (i % 9)
        neighbors.push(i - 1);
    if (i % 9 !== 8)
        neighbors.push(i + 1);
    return neighbors;
}
function connectedRegion(cells) {
    if (cells.length !== 9)
        return false;
    const pending = new Set(cells);
    const stack = [cells[0]];
    while (stack.length) {
        const i = stack.pop();
        if (pending.delete(i))
            stack.push(...adjacentCells(i));
    }
    return pending.size === 0;
}
// Each digit in a region map is the zero-based region of one row-major cell.
function createSudoku(regions) {
    const indices = Array.from({ length: 81 }, (_, i) => i);
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const row = (i) => Math.floor(i / 9);
    const col = (i) => i % 9;
    if (regions !== undefined && !/^[0-8]{81}$/.test(regions))
        throw new Error('Invalid region map');
    const box = regions === undefined
        ? (i) => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3)
        : (i) => Number(regions[i]);
    const units = [row, col, box].flatMap(fn => digits.map(n => indices.filter(i => fn(i) === n - 1)));
    if (!units.slice(18).every(connectedRegion))
        throw new Error('Expected nine connected regions of nine cells');
    const groups = indices.map(i => [row(i), 9 + col(i), 18 + box(i)]);
    const peers = indices.map(i => [...new Set(groups[i].flatMap(g => units[g]))].filter(j => i !== j));
    const bits = Array.from({ length: 1024 }, (_, mask) => digits.filter(n => mask & (1 << n)));
    function shuffle(list, rng = Math.random) {
        for (let i = list.length - 1; i > 0; --i) {
            const j = Math.floor(rng() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    }
    // Stop at two solutions for uniqueness checks, or one for generation/proofs.
    function search(values, limit = 2, random = false, maxVisits = Infinity) {
        const grid = values.slice(), used = Array(27).fill(0);
        let count = 0, solution;
        for (const i of indices) {
            if (!grid[i])
                continue;
            const bit = 1 << grid[i];
            for (const g of groups[i]) {
                if (used[g] & bit)
                    return { count: 0, solution: undefined };
                used[g] |= bit;
            }
        }
        function visit() {
            if (--maxVisits < 0)
                throw new RangeError('Search budget exceeded');
            let index = -1, options;
            for (const i of indices) {
                if (grid[i])
                    continue;
                const [r, c, b] = groups[i];
                const choices = bits[1022 & ~(used[r] | used[c] | used[b])];
                if (!choices.length)
                    return;
                if (!options || choices.length < options.length) {
                    index = i;
                    options = choices;
                    if (choices.length === 1)
                        break;
                }
            }
            if (!options) {
                if (count === 0)
                    solution = grid.filter((n) => n !== 0);
                count++;
                return;
            }
            const [r, c, b] = groups[index];
            for (const n of random ? shuffle(options.slice(), random === true ? Math.random : random) : options) {
                const bit = 1 << n;
                grid[index] = n;
                used[r] |= bit;
                used[c] |= bit;
                used[b] |= bit;
                visit();
                grid[index] = 0;
                used[r] ^= bit;
                used[c] ^= bit;
                used[b] ^= bit;
                if (count >= limit)
                    return;
            }
        }
        visit();
        return { count, solution };
    }
    function candidateMask(grid, i) {
        if (grid[i])
            return 0;
        let mask = 1022;
        for (const j of peers[i])
            mask &= ~(1 << grid[j]);
        return mask;
    }
    function candidates(grid, i) {
        return bits[candidateMask(grid, i)];
    }
    // Two parallel strong links share a baseline. Since at most one base can
    // be true, a cell seeing both roofs cannot contain their digit.
    function skyscraper(possible) {
        for (const n of digits) {
            const allows = (i) => possible[i].includes(n);
            for (const axis of ['row', 'col']) {
                const cross = axis === 'row' ? col : row;
                const offset = axis === 'row' ? 0 : 9;
                const pairs = units.slice(offset, offset + 9)
                    .map(unit => unit.filter(allows)).filter(pair => pair.length === 2);
                for (const [index, first] of pairs.entries()) {
                    for (const second of pairs.slice(index + 1)) {
                        const a = first.find(i => second.some(j => cross(j) === cross(i)));
                        if (a === undefined)
                            continue;
                        const b = second.find(j => cross(j) === cross(a));
                        const x = first.find(i => i !== a);
                        const y = second.find(i => i !== b);
                        if (cross(x) === cross(y))
                            continue; // A rectangle, not a skyscraper.
                        const targets = peers[x].filter(i => i !== a && i !== b && allows(i) && peers[y].includes(i));
                        if (targets.length)
                            return { type: 'skyscraper', n, axis, bases: [a, b], roofs: [x, y], targets };
                    }
                }
            }
        }
        return null;
    }
    function placements(grid, solution, selected, possible) {
        const order = [selected, ...indices.filter(i => i !== selected)];
        const error = order.find(i => grid[i] && grid[i] !== solution[i]);
        if (error !== undefined)
            return [{ i: error, n: grid[error], type: 'error' }];
        const found = new Map();
        for (const i of order) {
            if (possible[i].length === 1) {
                found.set('single', { i, n: possible[i][0], type: 'single' });
                break;
            }
        }
        for (const i of order) {
            for (const n of possible[i]) {
                for (const g of groups[i]) {
                    const type = g < 9 ? 'row' : g < 18 ? 'col' : 'box';
                    if (!found.has(type) && units[g].every(j => j === i || !possible[j].includes(n))) {
                        found.set(type, { i, n, type, group: g % 9 + 1 });
                    }
                }
            }
        }
        return [...found.values()];
    }
    function trialHint(grid, solution, selected, possible) {
        const empty = [selected, ...indices.filter(i => i !== selected)].filter(i => !grid[i]);
        if (!empty.length)
            return null;
        // When singles run out, prove which candidate can lead to a full grid.
        const i = empty.sort((a, b) => possible[a].length - possible[b].length)[0];
        const rejected = possible[i].filter(n => {
            const trial = grid.slice();
            trial[i] = n;
            return !search(trial, 1).count;
        });
        return { i, type: 'trial', n: solution[i], rejected };
    }
    // Preserve the placement-only model used for the original bank ratings.
    function hint(grid, solution, selected) {
        const possible = indices.map(i => candidates(grid, i));
        return placements(grid, solution, selected, possible)[0] ?? trialHint(grid, solution, selected, possible);
    }
    return { shuffle, search, hint, placements, trialHint, units, skyscraper, candidates, candidateMask, peers, row, col, box, digits, bits };
}
const Sudoku = createSudoku();

// --- src/sudoku-regions.ts ---
"use strict";
const positions = Array.from({ length: 81 }, (_, i) => i);
const edges = positions.map(adjacentCells);
// Keep the area of each region constant by trading two boundary cells.
// The cells being traded need not touch each other.
function randomRegions(rng) {
    const ids = positions.map(Sudoku.box);
    let accepted = 0;
    for (let round = 0; round < 400 && accepted < 42; round++) {
        const i = Math.floor(rng() * 81);
        const neighbors = edges[i];
        const j = neighbors[Math.floor(rng() * neighbors.length)];
        const a = ids[i], b = ids[j];
        if (a === b)
            continue;
        const options = positions.filter(k => k !== j && ids[k] === b &&
            edges[k].some(p => p !== i && ids[p] === a));
        if (!options.length)
            continue;
        const k = options[Math.floor(rng() * options.length)];
        ids[i] = b;
        ids[k] = a;
        if ([a, b].every(id => connectedRegion(positions.filter(p => ids[p] === id)))) {
            accepted++;
        }
        else {
            ids[i] = a;
            ids[k] = b;
        }
    }
    // Remove unchanged boxes and renumber by the first cell in reading order.
    const order = [...new Set(ids)];
    for (const region of order) {
        const cells = positions.filter(i => ids[i] === region);
        if (new Set(cells.map(Sudoku.box)).size < 2)
            return;
        if (Math.max(...cells.map(Sudoku.row)) - Math.min(...cells.map(Sudoku.row)) === 2 &&
            Math.max(...cells.map(Sudoku.col)) - Math.min(...cells.map(Sudoku.col)) === 2)
            return;
    }
    return ids.map(n => order.indexOf(n)).join('');
}

// --- src/sudoku-generator.ts ---
"use strict";
function difficultyOf(entry) {
    return entry[3] ? 2 : entry[2] ? 1 : 0;
}
function sudokuHash(seed) {
    let hash = 2166136261;
    for (const byte of new TextEncoder().encode(seed))
        hash = Math.imul(hash ^ byte, 16777619);
    return hash >>> 0;
}
function seedLevel(hash) {
    return (hash % 3);
}
// Count placements in reading order. With uniqueness already proved, a trial
// can take the known answer without proving the rejected branches again.
function rateSudoku(rules, clues, solution) {
    const grid = clues.slice();
    let singles = 0, hidden = 0, trials = 0;
    while (grid.includes(0)) {
        const masks = grid.map((_, i) => rules.candidateMask(grid, i));
        let i = masks.findIndex(mask => rules.bits[mask].length === 1);
        if (i >= 0)
            singles++;
        else {
            const unique = rules.units.map(unit => {
                let seen = 0, repeated = 0;
                for (const j of unit) {
                    repeated |= seen & masks[j];
                    seen |= masks[j];
                }
                return seen & ~repeated;
            });
            i = masks.findIndex((mask, j) => mask & (unique[rules.row(j)] |
                unique[9 + rules.col(j)] | unique[18 + rules.box(j)]));
            if (i >= 0)
                hidden++;
            else {
                trials++;
                for (const j of positions) {
                    if (masks[j] && (i < 0 || rules.bits[masks[j]].length < rules.bits[masks[i]].length))
                        i = j;
                }
            }
        }
        grid[i] = solution[i];
    }
    return [singles, hidden, trials];
}
function seededEntry(seed, variant) {
    let state = sudokuHash(seed);
    const level = seedLevel(state);
    // Mulberry32 drives every choice, including search order and region swaps.
    function rng() {
        state = (state + 0x6d2b79f5) | 0;
        let x = Math.imul(state ^ (state >>> 15), 1 | state);
        x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    }
    for (let layout = 0; layout < 1024; layout++) {
        const regions = variant === 'jigsaw' ? randomRegions(rng) : undefined;
        if (variant === 'jigsaw' && !regions)
            continue;
        const rules = regions ? createSudoku(regions) : Sudoku;
        try {
            const solution = rules.search(Array(81).fill(0), 1, rng, 2000).solution;
            if (!solution || (regions && Sudoku.search(solution, 1).count))
                continue;
            for (let attempt = 0; attempt < 6; attempt++) {
                const clues = solution.slice();
                const target = [39, 30, 24][level] + Math.floor(rng() * 3);
                let left = 81;
                for (const i of rules.shuffle(positions.slice(), rng)) {
                    clues[i] = 0;
                    if (rules.search(clues, 2, false, 4000).count !== 1)
                        clues[i] = solution[i];
                    else if (--left <= target)
                        break;
                }
                if (regions && Sudoku.search(clues, 1, false, 2000).count)
                    continue;
                const counts = rateSudoku(rules, clues, solution);
                const entry = regions ? [clues.join(''), ...counts, regions] : [clues.join(''), ...counts];
                if (difficultyOf(entry) === level)
                    return entry;
            }
        }
        catch (error) {
            // Skip expensive layouts deterministically, independent of device speed.
            if (!(error instanceof RangeError && error.message === 'Search budget exceeded'))
                throw error;
        }
    }
    throw new Error('Sudoku generation budget exceeded');
}

// --- src/techniques.ts ---
"use strict";
function* combinations(list, size, start = 0) {
    for (let i = start; i <= list.length - size; i++) {
        if (size === 1)
            yield [list[i]];
        else
            for (const tail of combinations(list, size - 1, i + 1))
                yield [list[i], ...tail];
    }
}
// One productive example per technique, computed from verified candidates only.
// A region is always a unit supplied by the puzzle, including on jigsaw boards.
function findEliminations(rules, masks) {
    const { units, digits, bits, peers, box } = rules;
    const possible = masks.map(mask => bits[mask]);
    const cells = units.slice(0, 9).flat().filter(i => masks[i]);
    const sees = (i, j) => peers[i].includes(j);
    const spots = units.map(unit => digits.map(n => unit.filter(i => masks[i] & (1 << n))));
    const positions = (g, n) => spots[g][n - 1];
    const results = new Map();
    function add(method, digits, primary, secondary, targets, remove) {
        if (results.has(method))
            return;
        const removals = targets.flatMap(i => bits[masks[i] & remove].map(n => ({ i, n })));
        if (removals.length)
            results.set(method, {
                type: 'elimination', method, digits, primary, secondary, candidates: masks, removals
            });
    }
    for (const n of digits) {
        for (let g = 0; g < 27; g++) {
            const points = positions(g, n);
            if (points.length < 2)
                continue;
            const first = points[0];
            const cross = g < 18 ? [18 + box(first)] : [rules.row(first), 9 + rules.col(first)];
            for (const h of cross) {
                if (points.every(i => units[h].includes(i))) {
                    add(g < 18 ? 'claiming' : 'pointing', [n], points, [], positions(h, n).filter(i => !points.includes(i)), 1 << n);
                }
            }
        }
    }
    const naked = ['nakedPair', 'nakedTriple', 'nakedQuad'];
    const hidden = ['hiddenPair', 'hiddenTriple', 'hiddenQuad'];
    const fish = ['xWing', 'swordfish', 'jellyfish'];
    for (const k of [2, 3, 4]) {
        const visible = naked[k - 2], concealed = hidden[k - 2];
        for (const [g, unit] of units.entries()) {
            if (!results.has(visible)) {
                const small = unit.filter(i => possible[i].length >= 2 && possible[i].length <= k);
                for (const group of combinations(small, k)) {
                    const union = group.reduce((mask, i) => mask | masks[i], 0);
                    if (bits[union].length !== k)
                        continue;
                    add(visible, bits[union], group, [], unit.filter(i => !group.includes(i)), union);
                    if (results.has(visible))
                        break;
                }
            }
            if (!results.has(concealed)) {
                const rare = digits.filter(n => positions(g, n).length >= 2 && positions(g, n).length <= k);
                for (const group of combinations(rare, k)) {
                    const places = [...new Set(group.flatMap(n => positions(g, n)))];
                    if (places.length !== k)
                        continue;
                    const keep = group.reduce((mask, n) => mask | (1 << n), 0);
                    add(concealed, group, places, [], places, ~keep);
                    if (results.has(concealed))
                        break;
                }
            }
        }
        const method = fish[k - 2];
        for (const offset of [0, 9]) {
            const cross = offset === 0 ? rules.col : rules.row;
            for (const n of digits) {
                if (results.has(method))
                    break;
                const lines = digits.map(d => positions(offset + d - 1, n)).filter(p => p.length >= 2 && p.length <= k);
                for (const group of combinations(lines, k)) {
                    const anchors = group.flat();
                    const covers = new Set(anchors.map(cross));
                    if (covers.size !== k || [...covers].some(c => anchors.filter(i => cross(i) === c).length < 2))
                        continue;
                    add(method, [n], anchors, [], cells.filter(i => covers.has(cross(i)) && !anchors.includes(i)), 1 << n);
                    if (results.has(method))
                        break;
                }
            }
        }
    }
    const sky = rules.skyscraper(possible);
    if (sky)
        add('skyscraper', [sky.n], sky.bases, sky.roofs, sky.targets, 1 << sky.n);
    const common = (a, b) => peers[a].filter(i => sees(i, b));
    const strong = (g, n) => positions(g, n).length === 2;
    for (const n of digits) {
        if (results.has('kite'))
            break;
        for (let r = 0; r < 9; r++) {
            if (!strong(r, n))
                continue;
            for (let c = 9; c < 18; c++) {
                if (!strong(c, n))
                    continue;
                const horizontal = positions(r, n), vertical = positions(c, n);
                if (horizontal.some(i => vertical.includes(i)))
                    continue;
                for (const a of horizontal)
                    for (const b of vertical) {
                        if (box(a) !== box(b))
                            continue;
                        const x = horizontal.find(i => i !== a), y = vertical.find(i => i !== b);
                        add('kite', [n], [a, b], [x, y], common(x, y).filter(i => i !== a && i !== b), 1 << n);
                    }
            }
        }
    }
    const pairs = cells.filter(i => possible[i].length === 2);
    for (const pivot of cells) {
        const size = possible[pivot].length;
        if (size !== 2 && size !== 3)
            continue;
        const method = size === 2 ? 'xyWing' : 'xyzWing';
        if (results.has(method))
            continue;
        for (const wings of combinations(pairs.filter(i => sees(pivot, i)), 2)) {
            const a = wings[0], b = wings[1];
            const z = masks[a] & masks[b];
            const union = masks[a] | masks[b];
            if (bits[union].length !== 3 || masks[pivot] !== (size === 2 ? union ^ z : union))
                continue;
            const targets = common(a, b).filter(i => i !== pivot && (size === 2 || sees(i, pivot)));
            add(method, bits[union], [pivot], wings, targets, z);
        }
    }
    for (const wings of combinations(pairs, 2)) {
        if (results.has('wWing'))
            break;
        const a = wings[0], b = wings[1];
        if (masks[a] !== masks[b] || sees(a, b))
            continue;
        for (const n of possible[a])
            for (let g = 0; g < 27; g++) {
                if (!strong(g, n))
                    continue;
                const link = positions(g, n);
                if (link.includes(a) || link.includes(b))
                    continue;
                const [x, y] = [link[0], link[1]];
                if ((sees(a, x) && sees(b, y)) || (sees(a, y) && sees(b, x))) {
                    add('wWing', possible[a], wings, link, common(a, b).filter(i => !link.includes(i)), masks[a] ^ (1 << n));
                }
            }
    }
    // A single digit alternates along each connected component of strong links.
    for (const n of digits) {
        const links = new Map();
        for (let g = 0; g < 27; g++) {
            if (!strong(g, n))
                continue;
            const pair = positions(g, n);
            for (const i of pair) {
                if (!links.has(i))
                    links.set(i, []);
                links.get(i).push(pair.find(j => j !== i));
            }
        }
        const visited = new Set();
        for (const root of links.keys()) {
            if (visited.has(root))
                continue;
            const colors = [[root], []];
            const queue = [root];
            visited.add(root);
            for (const i of queue)
                for (const j of links.get(i)) {
                    if (visited.has(j))
                        continue;
                    visited.add(j);
                    colors[colors[0].includes(i) ? 1 : 0].push(j);
                    queue.push(j);
                }
            if (queue.length < 4)
                continue;
            for (const color of colors) {
                if (color.some(i => color.some(j => sees(i, j))))
                    add('colorWrap', [n], ...colors, color, 1 << n);
            }
            add('colorTrap', [n], ...colors, cells.filter(i => !queue.includes(i) && colors.every(color => color.some(j => sees(i, j)))), 1 << n);
        }
    }
    // Unique rectangle type 1. A swap must preserve each region, so opposite
    // corners must belong to different regions, even for irregular shapes.
    for (const extra of cells) {
        if (possible[extra].length < 3 || results.has('rectangle'))
            continue;
        for (const x of units[rules.row(extra)])
            for (const y of units[9 + rules.col(extra)]) {
                if (possible[x].length !== 2 || masks[x] !== masks[y] || (masks[extra] & masks[x]) !== masks[x])
                    continue;
                const opposite = 9 * rules.row(y) + rules.col(x);
                if (masks[x] !== masks[opposite] || box(extra) === box(opposite) || box(x) === box(y))
                    continue;
                if (new Set([extra, x, y, opposite].map(box)).size === 2) {
                    add('rectangle', possible[x], [x, y, opposite], [extra], [extra], masks[x]);
                }
            }
    }
    return [...results.values()];
}

// --- src/session.ts ---
"use strict";
function variantOf(entry) {
    return entry.length === 5 ? 'jigsaw' : 'sudoku';
}
function validMasks(data) {
    return Array.isArray(data) && data.length === 81 && data.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1022 && n % 2 === 0);
}
const CELL_COLOR_COUNT = 6;
function validColors(data) {
    return Array.isArray(data) && data.length === 81 && data.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= CELL_COLOR_COUNT);
}
function validStep(data, clues, solution) {
    return isObject(data) && typeof data.selected === 'number' &&
        Number.isInteger(data.selected) && data.selected >= 0 && data.selected < 81 &&
        Array.isArray(data.values) && data.values.length === 81 &&
        data.values.every((n, i) => typeof n === 'number' && Number.isInteger(n) &&
            n >= 0 && n <= 9 && (!clues[i] || clues[i] === n)) &&
        validMasks(data.notes) && (data.excluded === undefined || (validMasks(data.excluded) &&
        data.excluded.every((mask, i) => !(mask & (1 << solution[i]))))) &&
        (data.colors === undefined || validColors(data.colors));
}
class Session {
    entry;
    rules;
    seed;
    clues;
    solution;
    step;
    history = [];
    elapsed = 0;
    started = false;
    pencil = false;
    // These belong to the attempt, outside the undo history.
    assisted = false;
    recorded = false;
    constructor(entry, seed) {
        this.entry = entry;
        this.rules = entry.length === 5 ? createSudoku(entry[4]) : Sudoku;
        this.seed = seed;
        this.clues = Array.from(entry[0], n => Number(n));
        const result = this.rules.search(this.clues);
        if (result.count !== 1 || !result.solution)
            throw new Error('Invalid puzzle');
        this.solution = result.solution;
        this.step = {
            values: this.clues.slice(), notes: Array(81).fill(0),
            selected: [30, 31, 32, 40, 41, 49, 50].find(i => !this.clues[i]) ?? this.clues.indexOf(0)
        };
    }
    static fresh(level, current, variant = current ? variantOf(current) : 'sudoku') {
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let prefix = '';
        for (let i = 0; i < 5; i++)
            prefix += alphabet[Math.floor(Math.random() * alphabet.length)];
        // Select a suffix that reproduces the requested level without extra URL parameters.
        for (const suffix of Sudoku.shuffle([...alphabet])) {
            const seed = prefix + suffix;
            if (seedLevel(sudokuHash(seed)) !== level)
                continue;
            const entry = seededEntry(seed, variant);
            if (entry[0] !== current?.[0])
                return new Session(entry, seed);
        }
        throw new Error('No matching Sudoku seed');
    }
    static fromSeed(raw, variant = 'sudoku') {
        const seed = raw.trim().normalize('NFC');
        if (!seed)
            return undefined;
        return new Session(seededEntry(seed, variant), seed);
    }
    static restore(data, variant = 'sudoku') {
        if (!isObject(data))
            return;
        if (typeof data.seed !== 'string')
            return;
        const session = Session.fromSeed(data.seed, variant);
        if (!session || session.entry[0] !== data.id || session.entry[4] !== data.regions)
            return;
        if (!validStep(data.step, session.clues, session.solution) || !Array.isArray(data.history) ||
            !data.history.every((x) => validStep(x, session.clues, session.solution)))
            return;
        session.step = data.step;
        session.history = data.history;
        session.elapsed = typeof data.elapsed === 'number' && Number.isFinite(data.elapsed) ? Math.max(0, data.elapsed) : 0;
        session.started = data.started === true;
        session.pencil = data.pencil === true;
        session.assisted = data.assisted === true || (data.assisted === undefined &&
            [session.step, ...session.history].some(step => step.excluded?.some(Boolean)));
        session.recorded = data.recorded === true || session.won;
        return session;
    }
    toJSON() {
        const { step, history, elapsed, started, pencil, assisted, recorded } = this;
        return { id: this.entry[0], regions: this.entry[4], seed: this.seed, step, history, elapsed, started, pencil, assisted, recorded };
    }
    get won() { return this.solution.every((n, i) => n === this.step.values[i]); }
    reset() {
        return new Session(this.entry, this.seed);
    }
    remember() {
        const { values, notes, colors } = this.step;
        this.history.push({
            ...this.step,
            values: values.slice(),
            notes: notes.slice(),
            ...(colors ? { colors: colors.slice() } : {})
        });
        this.started = true;
    }
    colorAt(i) {
        return this.step.colors?.[i] ?? 0;
    }
    hasColors() {
        return !!this.step.colors?.some(Boolean);
    }
    setColor(color, i = this.step.selected) {
        if (this.won || !Number.isInteger(color) || color < 0 || color > CELL_COLOR_COUNT)
            return false;
        const current = this.colorAt(i);
        if (current === color)
            return false;
        this.remember();
        const colors = this.step.colors ? this.step.colors.slice() : Array(81).fill(0);
        colors[i] = color;
        if (colors.some(Boolean))
            this.step.colors = colors;
        else
            delete this.step.colors;
        return true;
    }
    clearColors() {
        if (this.won || !this.hasColors())
            return false;
        this.remember();
        delete this.step.colors;
        return true;
    }
    candidateMask(i) {
        return this.rules.candidateMask(this.step.values, i) & ~(this.step.excluded?.[i] ?? 0);
    }
    hints(alternatives = true) {
        const { values, selected, notes } = this.step;
        const masks = values.map((_, i) => this.candidateMask(i));
        for (;;) {
            const possible = masks.map(mask => this.rules.bits[mask]);
            const basic = this.rules.placements(values, this.solution, selected, possible);
            if (basic[0]?.type === 'error' || (!alternatives && basic.length))
                return basic;
            const patterns = findEliminations(this.rules, masks);
            // Replay only deductions the solver can prove independently. A blank
            // cell without notes still needs hints. Each retry removes at least one bit.
            let advanced = false;
            for (const pattern of patterns) {
                for (const { i, n } of pattern.removals) {
                    const bit = 1 << n;
                    if (notes[i] && !(notes[i] & bit)) {
                        masks[i] &= ~bit;
                        advanced = true;
                    }
                }
            }
            if (advanced)
                continue;
            if (basic.length || patterns.length)
                return [...basic, ...patterns];
            const trial = this.rules.trialHint(values, this.solution, selected, possible);
            return trial ? [trial] : [];
        }
    }
    requestHints() {
        const choices = this.hints();
        if (choices.length)
            this.started = this.assisted = true;
        return choices;
    }
    nextHint() {
        return this.hints(false)[0] ?? null;
    }
    applyElimination(pattern) {
        const changes = new Map();
        for (const { i, n } of pattern.removals) {
            if (this.solution[i] === n || !(this.candidateMask(i) & (1 << n)))
                return false;
            changes.set(i, (changes.get(i) ?? 0) | (1 << n));
        }
        if (!changes.size)
            return false;
        this.remember();
        const excluded = this.step.excluded?.slice() ?? Array(81).fill(0);
        for (const [i, mask] of changes) {
            excluded[i] |= mask;
            this.step.notes[i] = (this.step.notes[i] || this.candidateMask(i)) & ~mask;
        }
        this.assisted = true;
        this.step.excluded = excluded;
        return true;
    }
    autoNotes(countsAsAssist = true) {
        const { values, notes } = this.step;
        const computed = values.map((_, i) => this.candidateMask(i));
        if (computed.every((mask, i) => mask === notes[i]))
            return false;
        this.remember();
        if (countsAsAssist)
            this.assisted = true;
        this.step.notes = computed;
        return true;
    }
    input(n, applyHint = false, forceValue = false) {
        const { selected: i, values, notes } = this.step;
        if (this.clues[i] || this.won)
            return false;
        const draft = !applyHint && !forceValue && this.pencil && n !== 0;
        if (draft ? !!values[i] : n === values[i] && !notes[i])
            return false;
        this.remember();
        if (applyHint)
            this.assisted = true;
        if (draft) {
            notes[i] ^= 1 << n;
        }
        else {
            if (values[i] && values[i] === this.solution[i])
                delete this.step.excluded;
            values[i] = n;
            notes[i] = 0;
            if (n === this.solution[i]) {
                for (const j of this.rules.peers[i])
                    notes[j] &= ~(1 << n);
            }
        }
        return true;
    }
    undo() {
        const previous = this.history.pop();
        if (previous)
            this.step = previous;
    }
    toProgressHex() {
        const valuesHex = this.step.values.map(v => v.toString(16)).join('');
        const hasNotes = this.step.notes.some(Boolean);
        const hasColors = this.hasColors();
        if (!hasNotes && !hasColors)
            return valuesHex;
        const flags = (hasNotes ? 1 : 0) | (hasColors ? 2 : 0);
        let hex = 'f' + flags.toString(16) + valuesHex;
        if (hasNotes) {
            hex += this.step.notes.map(m => (m & 0x3fe).toString(16).padStart(3, '0')).join('');
        }
        if (hasColors) {
            for (let i = 0; i < 81; i++)
                hex += this.colorAt(i).toString(16);
        }
        return hex;
    }
    encodeProgress() {
        const hex = this.toProgressHex();
        const bytes = new Uint8Array(hex.length);
        for (let i = 0; i < hex.length; i++)
            bytes[i] = hex.charCodeAt(i);
        return encodeBase64Url(bytes);
    }
    applyProgress(encoded) {
        const bytes = decodeBase64(encoded);
        if (!bytes || bytes.length === 0)
            return false;
        const isAsciiHex = bytes.every(b => (b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102));
        let hex = '';
        if (isAsciiHex) {
            for (let i = 0; i < bytes.length; i++)
                hex += String.fromCharCode(bytes[i]);
            hex = hex.toLowerCase();
        }
        else {
            for (let i = 0; i < bytes.length; i++)
                hex += bytes[i].toString(16).padStart(2, '0');
        }
        let flags = 0;
        let offset = 0;
        if (hex[0] === 'f') {
            if (hex.length < 83)
                return false;
            flags = parseInt(hex[1], 16);
            if (flags < 1 || flags > 3)
                return false;
            const expected = 2 + 81 + ((flags & 1) ? 243 : 0) + ((flags & 2) ? 81 : 0);
            if (hex.length !== expected && !(hex.length === expected + 1 && !isAsciiHex && hex.endsWith('0'))) {
                return false;
            }
            offset = 2;
        }
        else {
            if (hex.length !== 81 && !(hex.length === 82 && !isAsciiHex && hex.endsWith('0'))) {
                return false;
            }
        }
        const values = [];
        for (let i = 0; i < 81; i++) {
            const ch = hex[offset + i];
            if (ch < '0' || ch > '9')
                return false;
            const digit = Number(ch);
            const clue = this.clues[i];
            if (clue) {
                if (digit !== 0 && digit !== clue)
                    return false;
                values.push(clue);
            }
            else {
                values.push(digit);
            }
        }
        offset += 81;
        const notes = Array(81).fill(0);
        if (flags & 1) {
            for (let i = 0; i < 81; i++) {
                const mask = parseInt(hex.slice(offset + i * 3, offset + i * 3 + 3), 16);
                if (!Number.isInteger(mask) || mask < 0 || mask > 1022 || mask % 2 !== 0)
                    return false;
                notes[i] = values[i] ? 0 : mask;
            }
            offset += 243;
        }
        let colors;
        if (flags & 2) {
            colors = Array(81).fill(0);
            for (let i = 0; i < 81; i++) {
                const c = parseInt(hex[offset + i], 16);
                if (!Number.isInteger(c) || c < 0 || c > CELL_COLOR_COUNT)
                    return false;
                colors[i] = c;
            }
        }
        this.step.values = values;
        this.step.notes = notes;
        if (colors && colors.some(Boolean))
            this.step.colors = colors;
        else
            delete this.step.colors;
        delete this.step.excluded;
        const firstEmpty = values.indexOf(0);
        this.step.selected = firstEmpty >= 0 ? firstEmpty : 0;
        this.history = [];
        this.started = true;
        return true;
    }
}
const B64_URL_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_STD_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function encodeBase64Url(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i];
        const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
        const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
        const n = (a << 16) | (b << 8) | c;
        out += B64_URL_CHARS[(n >> 18) & 63] + B64_URL_CHARS[(n >> 12) & 63] +
            (i + 1 < bytes.length ? B64_URL_CHARS[(n >> 6) & 63] : '') +
            (i + 2 < bytes.length ? B64_URL_CHARS[n & 63] : '');
    }
    return out;
}
function decodeBase64(raw) {
    const clean = raw.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    if (!clean || clean.length % 4 === 1)
        return null;
    const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
    let p = 0;
    for (let i = 0; i < clean.length; i += 4) {
        const c0 = B64_STD_CHARS.indexOf(clean[i]);
        const c1 = B64_STD_CHARS.indexOf(clean[i + 1]);
        const c2 = i + 2 < clean.length ? B64_STD_CHARS.indexOf(clean[i + 2]) : 0;
        const c3 = i + 3 < clean.length ? B64_STD_CHARS.indexOf(clean[i + 3]) : 0;
        if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0)
            return null;
        const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
        out[p++] = (n >> 16) & 255;
        if (i + 2 < clean.length)
            out[p++] = (n >> 8) & 255;
        if (i + 3 < clean.length)
            out[p++] = n & 255;
    }
    return out;
}

// --- src/records.ts ---
"use strict";
function validFinish(value) {
    return isObject(value) && typeof value.seed === 'string' && !!value.seed.trim() &&
        typeof value.elapsed === 'number' && Number.isSafeInteger(value.elapsed) && value.elapsed >= 0 &&
        typeof value.finishedAt === 'number' && Number.isSafeInteger(value.finishedAt) &&
        value.finishedAt >= 0 && value.finishedAt <= 8.64e15;
}
function compareFinishes(a, b) {
    return a.elapsed - b.elapsed || a.finishedAt - b.finishedAt;
}
function formatDuration(ms, precise = false) {
    const seconds = Math.floor(ms / 1000);
    const clock = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    return precise ? clock + '.' + String(Math.floor(ms % 1000)).padStart(3, '0') : clock;
}
class SudokuRecords {
    boards = {};
    limit = 10;
    autoAssist = true;
    get capacity() { return this.limit; }
    setCapacity(n) {
        if (!Number.isInteger(n) || n < 1 || n > 100)
            return false;
        this.limit = n;
        for (const board of Object.values(this.boards))
            board.best.splice(n);
        return true;
    }
    standings(variant, level, assisted) {
        const key = variant + '.' + level + (assisted ? '.assisted' : '.clear');
        return this.boards[key] ??= { count: 0, best: [] };
    }
    // An undo after winning must not submit the same attempt again.
    finish(game, now = Date.now()) {
        if (!game.won || game.recorded)
            return;
        const board = this.standings(variantOf(game.entry), difficultyOf(game.entry), game.assisted);
        const result = { seed: game.seed, elapsed: Math.floor(game.elapsed), finishedAt: now };
        board.count++;
        board.best.push(result);
        board.best.sort(compareFinishes);
        board.best.splice(this.limit);
        game.recorded = true;
        return { result, rank: board.best.indexOf(result) + 1 };
    }
    static restore(data) {
        const records = new SudokuRecords();
        if (!isObject(data))
            return records;
        if (typeof data.limit === 'number')
            records.setCapacity(data.limit);
        records.autoAssist = data.autoAssist !== false;
        if (!isObject(data.boards))
            return records;
        for (const [key, board] of Object.entries(data.boards)) {
            if (!/^(sudoku|jigsaw)\.[012]\.(clear|assisted)$/.test(key) ||
                !isObject(board) || !Array.isArray(board.best))
                continue;
            const valid = board.best.filter(validFinish);
            const count = typeof board.count === 'number' && Number.isSafeInteger(board.count)
                ? Math.max(board.count, valid.length) : valid.length;
            records.boards[key] = { count, best: valid.sort(compareFinishes).slice(0, records.limit) };
        }
        return records;
    }
}

// --- src/hints.ts ---
"use strict";
const hintNames = {
    single: ['唯一候选数', '唯一候選數', 'Naked single', '唯一の候補'],
    row: ['行唯一位置', '橫列唯一位置', 'Hidden single in a row', '行の隠れシングル'],
    col: ['列唯一位置', '直行唯一位置', 'Hidden single in a column', '列の隠れシングル'],
    box: ['宫唯一位置', '宮唯一位置', 'Hidden single in a region', 'ブロックの隠れシングル'],
    trial: ['反证法', '反證法', 'Contradiction', '背理法'],
    error: ['检查填数', '檢查填數', 'Check an entry', '入力の確認'],
    pointing: ['区块排除 · 宫指向行列', '區塊排除 · 宮指向行列', 'Pointing', 'ブロックから行・列へ'],
    claiming: ['区块排除 · 行列指向宫', '區塊排除 · 行列指向宮', 'Claiming', '行・列からブロックへ'],
    nakedPair: ['显性数对', '顯性數對', 'Naked pair', '裸のペア'],
    nakedTriple: ['显性三数组', '顯性三數組', 'Naked triple', '裸のトリプル'],
    nakedQuad: ['显性四数组', '顯性四數組', 'Naked quad', '裸のクアッド'],
    hiddenPair: ['隐性数对', '隱性數對', 'Hidden pair', '隠れペア'],
    hiddenTriple: ['隐性三数组', '隱性三數組', 'Hidden triple', '隠れトリプル'],
    hiddenQuad: ['隐性四数组', '隱性四數組', 'Hidden quad', '隠れクアッド'],
    xWing: ['矩形删除 · X-Wing', '矩形刪除 · X-Wing', 'X-Wing', 'X-Wing'],
    swordfish: ['剑鱼', '劍魚', 'Swordfish', 'ソードフィッシュ'],
    jellyfish: ['水母', '水母', 'Jellyfish', 'ジェリーフィッシュ'],
    skyscraper: ['摩天楼', '摩天樓', 'Skyscraper', 'スカイスクレーパー'],
    kite: ['双线风筝', '雙線風箏', 'Two-string kite', '二本の糸の凧'],
    xyWing: ['XY 翼 · XY-Wing', 'XY 翼 · XY-Wing', 'XY-Wing', 'XY-Wing'],
    xyzWing: ['XYZ 翼 · XYZ-Wing', 'XYZ 翼 · XYZ-Wing', 'XYZ-Wing', 'XYZ-Wing'],
    wWing: ['W 翼 · W-Wing', 'W 翼 · W-Wing', 'W-Wing', 'W-Wing'],
    colorTrap: ['简单染色 · 异色夹击', '簡單染色 · 異色夾擊', 'Color trap', '異色の挟み撃ち'],
    colorWrap: ['简单染色 · 同色矛盾', '簡單染色 · 同色矛盾', 'Color wrap', '同色の矛盾'],
    rectangle: ['唯一矩形 · 一型', '唯一矩形 · 一型', 'Unique rectangle type 1', 'ユニーク矩形 タイプ1'],
};
const nakedRule = [
    '同一行、列或宫里，几格的候选数合起来恰好和格数一样多。其他格不能再用这些数。',
    '同一橫列、直行或宮裡，幾格的候選數合起來恰好和格數一樣多。其他格不能再用這些數。',
    'In one row, column or region, a group has exactly as many candidates as cells. Those digits are reserved for the group.',
    '同じ行・列・ブロック内で、いくつかのマスの候補の種類がマスの数と一致します。他のマスからその候補を消せます。'
];
const hiddenRule = [
    '同一行、列或宫里，几个数字只能出现在同样多的格子里。这些格里的其他候选数都可以排除。',
    '同一橫列、直行或宮裡，幾個數字只能出現在同樣多的格子裡。這些格裡的其他候選數都可以排除。',
    'In one row, column or region, several digits fit only in a matching number of cells. Remove other candidates from those cells.',
    '同じ行・列・ブロック内で、いくつかの数字が同数のマスに限定されます。そのマスの他の候補を消せます。'
];
function fishRule(size, en, ja) {
    return [
        '某数在' + size + '行里只落在同样的' + size + '列。这几列的其他位置就不能填它。行列也可对调。',
        '某數在' + size + '橫列裡只落在相同的' + size + '直行。這幾直行的其他位置就不能填它。行列也可對調。',
        'In ' + en + ' rows, one digit is confined to ' + en + ' columns. Eliminate it elsewhere in those columns. Rows and columns can swap.',
        'ある数字の候補が' + ja + '行で' + ja + '列に限られます。その列の他のマスから消せます。行と列を入れ替えても同様です。'
    ];
}
const hintRules = {
    single: ['找一个只剩一个候选数的空格。', '找一個只剩一個候選數的空格。', 'Look for a cell with only one candidate.', '候補が一つだけ残るマスを探しましょう。'],
    row: ['有一行里，某个数字只剩一个可填的位置。', '有一橫列裡，某個數字只剩一個可填的位置。', 'In one row, a digit fits in just one cell.', 'ある行で、ある数字が入る場所は一つだけです。'],
    col: ['有一列里，某个数字只剩一个可填的位置。', '有一直行裡，某個數字只剩一個可填的位置。', 'In one column, a digit fits in just one cell.', 'ある列で、ある数字が入る場所は一つだけです。'],
    box: ['有一宫里，某个数字只剩一个可填的位置。', '有一宮裡，某個數字只剩一個可填的位置。', 'In one region, a digit fits in just one cell.', 'あるブロックで、ある数字が入る場所は一つだけです。'],
    trial: ['从候选数最少的空格开始，逐一试填，排除会导致无解的数字。', '從候選數最少的空格開始，逐一試填，排除會導致無解的數字。', 'Test the options in a cell with the fewest candidates. Discard any that lead to a contradiction.', '候補の少ないマスで順に数字を試し、矛盾する候補を除きます。'],
    error: ['有个已填的数字会让题目无解，先检查一下。', '有個已填的數字會讓題目無解，先檢查一下。', 'An entered digit prevents a solution. Check your entries first.', '解がなくなる入力があります。まず入力を確認しましょう。'],
    pointing: ['某数在一宫内只出现在同一行或列。沿这条线，可以排除宫外的这个数。', '某數在一宮內只出現在同一橫列或直行。沿這條線，可排除宮外的這個數。', 'A region confines a digit to one row or column. Remove it from the rest of that line.', 'ブロック内の候補が一行か一列に限られたら、その行か列のブロック外から消せます。'],
    claiming: ['某数在一行或一列里只能落在同一宫。这个宫内的其他位置不能再填它。', '某數在一橫列或一直行裡只能落在同一宮。這個宮內的其他位置不能再填它。', 'A row or column confines a digit to one region. Eliminate it elsewhere in that region.', '行か列の候補が一つのブロックに限られたら、ブロック内の他のマスから消せます。'],
    nakedPair: nakedRule, nakedTriple: nakedRule, nakedQuad: nakedRule,
    hiddenPair: hiddenRule, hiddenTriple: hiddenRule, hiddenQuad: hiddenRule,
    xWing: fishRule('两', 'two', '二'), swordfish: fishRule('三', 'three', '三'), jellyfish: fishRule('四', 'four', '四'),
    skyscraper: [
        '找两行或两列，各有两个候选位置。对齐的两个底格最多一个成立，所以至少一个顶格成立。能同时看到两个顶格的格子可以删数。',
        '找兩橫列或兩直行，各有兩個候選位置。對齊的兩個底格最多一個成立，所以至少一個頂格成立。同時看見兩個頂格的格子可刪數。',
        'Two parallel lines each have two spots. The aligned bases cannot both be true, so at least one roof is true. Eliminate from cells seeing both roofs.',
        '平行な二本の線に候補が二つずつ。揃った底の両方には入らないため、少なくとも片方の頂点に入ります。両頂点が見えるマスから消せます。'
    ],
    kite: [
        '一行和一列各有两个候选位置，各取一端落在同一宫。另两端至少有一端成立，可从同时看到这两端的格子删数。',
        '一橫列和一直行各有兩個候選位置，各取一端落在同一宮。另兩端至少有一端成立，可從同時看見這兩端的格子刪數。',
        'A row and column each have two spots. One end of each shares a region. At least one far end is true, so eliminate where both far ends are visible.',
        '行と列に候補が二つずつあり、片端が同じブロックに入ります。反対側の少なくとも一方が真なので、両方が見えるマスから消せます。'
    ],
    xyWing: [
        '中心格只有两个候选数。无论填哪个，都会迫使其中一个翼格填入两翼共有的数。能看到两翼的其他格可以排除它。',
        '中心格只有兩個候選數。無論填哪個，都會迫使其中一個翼格填入兩翼共有的數。看見兩翼的其他格可排除它。',
        'Either choice at the pivot forces one wing to take the shared digit. Remove that digit from other cells seeing both wings.',
        '中心のどちらの候補でも片翼に共通の数字が入ります。両翼が見える他のマスからその数字を消せます。'
    ],
    xyzWing: [
        '中心格有三个候选数，两个翼格各有其中两个。三格中必有一格填入共有的数字，能同时看到三格的地方可以排除它。',
        '中心格有三個候選數，兩個翼格各有其中兩個。三格中必有一格填入共有的數字，同時看見三格的地方可排除它。',
        'The pivot has three candidates and each wing has two of them. The shared digit goes in at least one of the three cells. Eliminate where all three are visible.',
        '中心に三つ、両翼に二つずつ候補があります。三マスのどこかに共通の数字が入るため、三マスが見える場所から消せます。'
    ],
    wWing: [
        '两个不相见的格子有相同的两个候选数。其中一数的强链两端各限制一格，所以另一数至少出现一次。可从这两格的共同邻格排除另一数。',
        '兩個不相見的格子有相同的兩個候選數。其中一數的強鏈兩端各限制一格，所以另一數至少出現一次。可從這兩格的共同鄰格排除另一數。',
        'Two cells share a pair. Each sees a different end of a strong link for one digit. At least one takes the other digit, so remove it from their common peers.',
        '同じ二候補を持つ二マスが、一方の数字の強リンクの両端を別々に見ています。もう一方の数字を共通の隣接マスから消せます。'
    ],
    colorTrap: ['沿同一数字的强链交替染色。其中一种颜色必定成立，能同时看到两色的链外格不能填这个数。', '沿同一數字的強鏈交替染色。其中一種顏色必定成立，同時看見兩色的鏈外格不能填這個數。', 'Alternate colors along strong links for one digit. One color is true, so any outside cell seeing both colors loses that digit.', '一つの数字の強リンクを交互に色分けします。どちらかが真なので、両色が見える鎖の外のマスから消せます。'],
    colorWrap: ['沿同一数字的强链交替染色。若同色两格在同一行、列或宫内，这一整种颜色都不能成立。', '沿同一數字的強鏈交替染色。若同色兩格在同一橫列、直行或宮內，這一整種顏色都不能成立。', 'Alternate colors along strong links. If two cells of one color share a row, column or region, the entire color is false.', '強リンクを交互に色分けします。同色の二マスが行・列・ブロックを共有すると、その色はすべて偽です。'],
    rectangle: ['跨两宫的矩形有三个角只剩相同的数对。若第四角也填这两个数之一，交换后会出现第二解，所以第四角要排除这两个数。', '跨兩宮的矩形有三個角只剩相同的數對。若第四角也填這兩個數之一，交換後會出現第二解，所以第四角要排除這兩個數。', 'Three corners across two regions have the same pair. Using either at the fourth would allow a second solution by swapping the pair. Remove both there.', '二ブロックにまたがる矩形の三隅が同じペアです。残る隅にもペアの数字を使うと入れ替えて別解ができるため、両方消せます。']
};
const hintLabels = {
    choose: ['换个思路', '換個思路', 'Other methods', '別の解き方'],
    back: ['上一步', '上一步', 'Back', '前へ'],
    digit: ['看数字', '看數字', 'Show digits', '数字を見る'],
    position: ['看位置', '看位置', 'Show cells', '位置を見る'],
    targets: ['看排除项', '看排除項', 'Show removals', '消せる候補'],
    remove: ['排除候选', '排除候選', 'Eliminate', '候補を消す'],
    focus: ['关注数字', '留意數字', 'Look for', '注目する数字'],
    support: ['关键格中的相关候选', '關鍵格中的相關候選', 'Relevant candidates in the pattern', '注目するマスと候補'],
    help: [
        '点提示或按 H，依次查看方法、数字和位置。可在第一步换个思路。红色划线表示可排除的候选数，点确认按钮才会修改棋盘。按 Esc 关闭提示。',
        '點提示或按 H，依序查看方法、數字和位置。可在第一步換個思路。紅色劃線表示可排除的候選數，按確認按鈕才會修改棋盤。按 Esc 關閉提示。',
        'Choose Hint or press H to reveal the method, digits and cells in turn. Choose another method at the first step. Red strikes mark possible removals. Only the final action changes the grid. Esc closes the hint.',
        'ヒントまたは H で解き方、数字、位置を順に表示します。最初の段階で別の解き方も選べます。赤い取り消し線は消せる候補です。最後の操作で盤面に反映し、Esc で閉じます。'
    ]
};
function hintLanguage(t) {
    const index = locales.findIndex(locale => messages[locale] === t);
    return (copy) => copy[index] ?? copy[2];
}
function methodOf(h) {
    return h.type === 'elimination' ? h.method : h.type;
}
function hintSteps(h) {
    return h.type === 'elimination' ? 4 : 3;
}
function cellRef(i) {
    return 'R' + (Sudoku.row(i) + 1) + 'C' + (Sudoku.col(i) + 1);
}
// Show only candidates involved in the pattern. In particular, a hidden
// subset may have other candidates that should be struck only on the last step.
function patternEvidence(h) {
    return [h.primary, h.secondary].filter(group => group.length).map(group => group.map(i => {
        const digits = h.digits.filter(n => (h.candidates[i] & (1 << n)) &&
            !(h.method === 'wWing' && group === h.secondary && n === h.removals[0].n));
        return cellRef(i) + ' [' + digits.join(', ') + ']';
    }).join(' · ')).join('  /  ');
}
// Construct only the revealed information, including for assistive technology.
function hintFrame(h, stage, t, at) {
    const tr = hintLanguage(t);
    const method = methodOf(h);
    const name = tr(hintNames[method]);
    const steps = hintSteps(h);
    const last = stage === steps - 1;
    const pattern = h.type === 'elimination' && stage >= 2 ? { ...h, removals: last ? h.removals : [] } : null;
    const position = h.type !== 'elimination' && last ? h.i : null;
    let heading = '', explanation = tr(hintRules[method]), apply = '';
    if (stage > 0) {
        const digits = h.type === 'elimination' ? h.digits : [h.n];
        heading = tr(hintLabels.focus) + '  ' + digits.join(' · ');
    }
    if (h.type === 'elimination' && pattern) {
        explanation = tr(hintLabels.support) + ' · ' + patternEvidence(h) + '  —  ' + explanation;
        if (last) {
            const groups = new Map();
            for (const { i, n } of pattern.removals) {
                if (!groups.has(i))
                    groups.set(i, []);
                groups.get(i).push(n);
            }
            heading = tr(hintLabels.remove) + '  × ' + pattern.removals.length;
            explanation += '  ⇒  ' + [...groups].map(([i, ns]) => cellRef(i) + ' − ' + ns.join(', ')).join(' · ');
            apply = tr(hintLabels.remove);
        }
    }
    else if (h.type !== 'elimination' && last) {
        heading = at(h.i);
        explanation = t[`${h.type}Text`].replaceAll('{n}', String(h.n))
            .replace('{g}', 'group' in h ? String(h.group) : '')
            .replace('{x}', h.type === 'trial' ? h.rejected.join(' / ') : '');
        apply = h.type === 'error' ? t.clear : t.fill.replace('{n}', String(h.n));
    }
    const next = last ? '' : tr(stage === 0 ? hintLabels.digit : stage === 1 ? hintLabels.position : hintLabels.targets);
    return { name, steps, heading, explanation, position, pattern, apply, next };
}

// --- src/records-ui.ts ---
"use strict";
function sudokuStandings() {
    const storageKey = 'sudoku.records.v1';
    let records = SudokuRecords.restore(read(storageKey));
    const persist = () => save(storageKey, records);
    window.addEventListener('storage', e => {
        if (e.key === 'mountain.' + storageKey)
            records = SudokuRecords.restore(read(storageKey));
    });
    function settings(back) {
        modal(t.recordSettings);
        const form = document.createElement('form');
        form.className = 'record-settings';
        const flag = document.createElement('input');
        flag.type = 'checkbox';
        flag.checked = records.autoAssist;
        const toggle = document.createElement('label');
        toggle.append(t.autoAssist, flag);
        const help = document.createElement('small');
        help.textContent = t.assistRule;
        const limit = document.createElement('input');
        limit.type = 'number';
        limit.min = '1';
        limit.max = '100';
        limit.required = true;
        limit.inputMode = 'numeric';
        limit.value = String(records.capacity);
        const capacity = document.createElement('label');
        capacity.append(t.keepBest, limit);
        const note = document.createElement('small');
        note.textContent = t.limitHelp;
        const submit = document.createElement('button');
        submit.className = 'primary';
        submit.textContent = t.saveRecords;
        form.append(toggle, help, capacity, note, submit);
        form.onsubmit = e => {
            e.preventDefault();
            if (!records.setCapacity(limit.valueAsNumber))
                return;
            records.autoAssist = flag.checked;
            persist();
            back();
        };
        content.append(form);
        action(t.cancel, back).className = 'cancel-reset';
    }
    function show(game, level = difficultyOf(game.entry), assisted = game.assisted) {
        const variant = variantOf(game.entry);
        modal(t.standings);
        const header = document.createElement('div');
        header.className = 'row record-header';
        const options = document.createElement('button');
        options.innerHTML = '<svg><use href="#sliders"/></svg>';
        options.append(t.recordSettings);
        options.onclick = () => settings(() => show(game, level, assisted));
        header.append(variant === 'sudoku' ? t.title : t.jigsaw, options);
        content.append(header);
        function filters(items, current, name, select) {
            const group = document.createElement('div');
            group.className = 'record-filter';
            for (const item of items) {
                const choice = document.createElement('button');
                choice.textContent = name(item);
                choice.setAttribute('aria-pressed', String(item === current));
                choice.onclick = () => select(item);
                group.append(choice);
            }
            content.append(group);
        }
        filters([0, 1, 2], level, l => [t.easy, t.medium, t.hard][l], l => show(game, l, assisted));
        filters([false, true], assisted, a => a ? t.aidedWin : t.clearWin, a => show(game, level, a));
        const board = records.standings(variant, level, assisted);
        const summary = document.createElement('div');
        summary.className = 'row record-summary';
        const top = document.createElement('b');
        top.textContent = 'TOP ' + records.capacity;
        summary.append(t.completed.replace('{n}', String(board.count)), top);
        content.append(summary);
        if (!board.best.length) {
            paragraph(t.noWins);
            return;
        }
        const wrap = document.createElement('div');
        wrap.className = 'record-list';
        const table = document.createElement('table');
        const heading = table.createTHead().insertRow();
        for (const text of [t.rank, t.time, t.seed, t.finishedOn]) {
            const th = document.createElement('th');
            th.textContent = text;
            heading.append(th);
        }
        const body = table.createTBody();
        const dates = new Intl.DateTimeFormat(document.documentElement.lang, { year: 'numeric', month: '2-digit', day: '2-digit' });
        board.best.forEach((entry, index) => {
            const row = body.insertRow();
            row.insertCell().textContent = String(index + 1);
            row.insertCell().textContent = formatDuration(entry.elapsed, true);
            row.insertCell().textContent = entry.seed;
            const date = row.insertCell();
            date.textContent = dates.format(entry.finishedAt);
            date.title = new Date(entry.finishedAt).toLocaleString(document.documentElement.lang);
        });
        wrap.append(table);
        content.append(wrap);
    }
    function finish(game) {
        const entry = records.finish(game);
        if (entry)
            persist();
        return entry;
    }
    return { show, finish, autoAssist: () => records.autoAssist };
}

// --- src/game.ts ---
"use strict";
// Draw the same boundaries on the live board and the lobby thumbnail.
function drawRegions(target, regions) {
    if (target.dataset.regions === regions)
        return;
    target.querySelector('.region-lines')?.remove();
    target.classList.toggle('jigsaw', !!regions);
    if (!regions) {
        delete target.dataset.regions;
        return;
    }
    target.dataset.regions = regions;
    let lines = '';
    for (let i = 0; i < 81; i++) {
        const x = Sudoku.col(i), y = Sudoku.row(i);
        if (x < 8 && regions[i] !== regions[i + 1])
            lines += `M${x + 1} ${y}v1`;
        if (y < 8 && regions[i] !== regions[i + 9])
            lines += `M${x} ${y + 1}h1`;
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'region-lines');
    svg.setAttribute('viewBox', '0 0 9 9');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', lines);
    svg.append(path);
    target.append(svg);
}
function sudokuGames() {
    const standings = sudokuStandings();
    const levels = ['easy', 'medium', 'hard'];
    const root = get('#sudoku');
    const board = get('#board');
    const pad = get('#pad');
    const colorsBar = get('#colors');
    const reason = get('#reason');
    const timer = get('#sudoku time');
    const variants = ['sudoku', 'jigsaw'];
    function loadGame(id) {
        return Session.restore(read(id + '.v2'), id) ?? Session.fresh(1, undefined, id);
    }
    const sessions = { sudoku: loadGame('sudoku'), jigsaw: loadGame('jigsaw') };
    let variant = 'sudoku';
    let game = sessions[variant];
    let suggestion = null;
    let alternatives = [];
    let stage = 0;
    let highlightedNote = 0;
    let lastNoteClick = null;
    function selectedCell() {
        return suggestion && suggestion.type !== 'elimination' && stage === 2 ? suggestion.i : game.step.selected;
    }
    let active = false;
    let last = performance.now();
    const persist = () => save(variant + '.v2', game);
    const level = () => difficultyOf(game.entry);
    const clockText = () => formatDuration(game.elapsed);
    function tick() {
        const now = performance.now();
        if (!root.hidden && !root.inert && game.started && !game.won && !dialog.open && !document.hidden) {
            game.elapsed += now - last;
            displayTime(timer, clockText());
        }
        last = now;
    }
    window.setInterval(tick, 500);
    dialog.addEventListener('beforetoggle', tick);
    document.addEventListener('visibilitychange', () => {
        last = performance.now();
        if (active && document.hidden)
            persist();
    });
    window.addEventListener('pagehide', () => { if (active)
        persist(); });
    function locationText(i) {
        const at = t.at.replace('{r}', String(Sudoku.row(i) + 1)).replace('{c}', String(Sudoku.col(i) + 1));
        return variant === 'sudoku' ? at : at + ' · ' + t.region.replace('{g}', String(game.rules.box(i) + 1));
    }
    const cells = Array.from({ length: 81 }, (_, i) => {
        const cell = document.createElement('button');
        cell.onclick = event => {
            const noteEl = event.target?.closest('[data-note]');
            const note = noteEl ? Number(noteEl.dataset.note) : 0;
            select(i, note);
        };
        board.append(cell);
        return cell;
    });
    const keys = Sudoku.digits.map(n => {
        const el = document.createElement('button');
        el.innerHTML = n + '<small></small>';
        el.onclick = () => input(n);
        pad.append(el);
        return el;
    });
    const colorKeys = ['colorAmber', 'colorBlue', 'colorPink', 'colorGreen', 'colorPurple', 'colorOrange'];
    const colorSwatches = colorKeys.map((_, idx) => {
        const color = idx + 1;
        const el = document.createElement('button');
        el.className = 'color-swatch mark-' + color;
        el.onclick = () => paintCell(game.colorAt(selectedCell()) === color ? 0 : color);
        colorsBar.append(el);
        return el;
    });
    const clearColorBtn = document.createElement('button');
    clearColorBtn.className = 'color-clear';
    clearColorBtn.innerHTML = '<svg><use href="#cross"/></svg>';
    clearColorBtn.onclick = () => paintCell(0);
    const clearAllColorsBtn = document.createElement('button');
    clearAllColorsBtn.className = 'color-clear-all';
    clearAllColorsBtn.onclick = () => {
        tick();
        if (!game.clearColors())
            return;
        suggestion = null;
        tone(310);
        render();
        persist();
    };
    colorsBar.append(clearColorBtn, clearAllColorsBtn);
    function paintCell(color) {
        tick();
        if (!game.setColor(color, selectedCell()))
            return;
        suggestion = null;
        tone(color ? 520 : 310);
        render();
        persist();
    }
    function select(i, note = 0) {
        tick();
        const hadHint = !!suggestion;
        suggestion = null;
        const validNote = note && !game.step.values[i] && (game.step.notes[i] & (1 << note)) ? note : 0;
        const now = performance.now();
        if (!hadHint && validNote && lastNoteClick && lastNoteClick.i === i && lastNoteClick.note === validNote && now - lastNoteClick.at <= 400) {
            lastNoteClick = null;
            highlightedNote = 0;
            game.step.selected = i;
            input(validNote, false, true);
            return;
        }
        lastNoteClick = validNote ? { i, note: validNote, at: now } : null;
        highlightedNote = !hadHint && game.step.selected === i && validNote && highlightedNote === validNote ? 0 : validNote;
        game.step.selected = i;
        game.started = true;
        render();
        persist();
    }
    function input(n, automatic = false, forceValue = false) {
        tick();
        lastNoteClick = null;
        const previous = game.step.selected;
        game.step.selected = selectedCell();
        if (!game.input(n, automatic, forceValue)) {
            game.step.selected = previous;
            return;
        }
        suggestion = null;
        tone(!n ? 310 : game.step.values[game.step.selected] === 0 ? 500 :
            game.solution[game.step.selected] !== n ? 185 : 630);
        const finish = game.won ? standings.finish(game) : undefined;
        render();
        persist();
        if (game.won) {
            tone(840, .13);
            modal(t.won);
            const rank = finish?.rank ? ' · ' + t.rank + ' #' + finish.rank : '';
            paragraph((game.assisted ? t.aidedWin : t.clearWin) + ' · ' + t[levels[level()]] + rank);
            paragraph(t.time + '  ' + formatDuration(game.elapsed, true));
            showSeed();
            paragraph(ratingText());
            action(t.standings, () => standings.show(game)).className = 'cancel-reset';
            action(t.newGame, chooseGame);
        }
    }
    function renderHint(frame) {
        const tr = hintLanguage(t);
        get('#reason b').textContent = frame.name;
        get('#reason small').textContent = (stage + 1) + ' / ' + frame.steps;
        get('#reason strong').textContent = frame.heading;
        get('#reason p').textContent = frame.explanation;
        get('.hint-detail').scrollTop = 0;
        button('switchHint').hidden = stage !== 0 || alternatives.length < 2;
        button('switchHint').textContent = tr(hintLabels.choose);
        button('hintBack').hidden = stage === 0;
        button('hintBack').textContent = tr(hintLabels.back);
        button('advance').hidden = !frame.next;
        button('advance').textContent = frame.next;
        button('apply').hidden = !frame.apply;
        button('apply').textContent = frame.apply;
    }
    function render() {
        const { notes, values } = game.step;
        const selected = selectedCell();
        if (highlightedNote && (values[selected] || !(notes[selected] & (1 << highlightedNote)))) {
            highlightedNote = 0;
        }
        const activeDigit = values[selected] || highlightedNote;
        const frame = suggestion && hintFrame(suggestion, stage, t, locationText);
        const pattern = frame?.pattern;
        drawRegions(board, game.entry[4]);
        board.setAttribute('aria-label', variant === 'jigsaw' ? t.jigsaw : t.board);
        label('difficulty', t.difficulty + ' · ' + t[levels[level()]]);
        label('pause', t.pause);
        const difficulty = t[levels[level()]];
        roundControls(root, {
            level: difficulty, time: clockText(), finished: game.won,
            newGame: chooseGame,
            sync: () => { last = performance.now(); },
            restart: () => startPuzzle(game.reset()),
            details: () => roundDetails(difficulty, '', chooseGame, () => {
                showSeed();
                paragraph(ratingText());
                paragraph(t.scoring);
            }),
        });
        label('records', t.standings);
        get('#records span').textContent = t.records;
        button('records').classList.toggle('assisted', game.assisted);
        label('dismiss', t.close);
        label('ratings', t.ratings + ' · ' + ratingText());
        get('#difficulty span').textContent = t[levels[level()]];
        displayTime(timer, clockText());
        const names = ratingNames();
        const scores = ratingValues(game.entry);
        const stats = get('#ratings');
        stats.replaceChildren(...names.map((name, i) => {
            const column = document.createElement('span');
            const value = document.createElement('b');
            value.textContent = scores[i];
            column.append(name, value);
            return column;
        }));
        for (const id of ['notes', 'autoNotes', 'undo', 'erase', 'hint', 'newGame', 'reset'])
            get('#' + id + ' span').textContent = t[id];
        button('autoNotes').title = t.autoHelp;
        button('autoNotes').disabled = notes.every((mask, i) => mask === game.candidateMask(i));
        const remaining = new Uint8Array(10).fill(9);
        values.forEach((n, i) => {
            if (n && n === game.solution[i])
                remaining[n]--;
        });
        for (const [i, cell] of cells.entries()) {
            const n = values[i];
            const fixed = game.clues[i];
            const classes = ['cell'];
            const main = pattern?.primary.includes(i), other = pattern?.secondary.includes(i);
            const removed = pattern?.removals.filter(r => r.i === i).map(r => r.n) ?? [];
            if (main)
                classes.push('hint-main');
            if (other)
                classes.push('hint-other');
            if (removed.length)
                classes.push('hint-remove');
            if (variant === 'jigsaw') {
                classes.push('region-' + game.rules.box(i));
                if (game.rules.box(i) === game.rules.box(selected))
                    classes.push('same-region');
            }
            const markColor = game.colorAt(i);
            if (!pattern && markColor)
                classes.push('cell-marked', 'mark-' + markColor);
            if (!pattern && game.rules.peers[selected].includes(i))
                classes.push('peer');
            if (!pattern && n && activeDigit === n)
                classes.push('match');
            if (!pattern && selected === i)
                classes.push('selected');
            if (!fixed && n)
                classes.push(n === game.solution[i] ? 'entered' : 'bad');
            if (n && remaining[n] === 0)
                classes.push('digit-complete');
            cell.className = classes.join(' ');
            cell.tabIndex = i === selected ? 0 : -1;
            cell.setAttribute('aria-pressed', String(i === selected));
            let description = n ? String(n) + (fixed ? ' ' + t.fixed : n === game.solution[i] ? '' : ' ' + t.error) : t.blank;
            const display = pattern && (main || other || removed.length) ? pattern.candidates[i] : notes[i];
            if (display) {
                const marked = Sudoku.bits[display];
                cell.innerHTML = '<span class="pencil">' + marked.map(num => {
                    const mark = removed.includes(num) ? 'strike' :
                        (main || other) && pattern?.digits.includes(num) ? 'focus-digit' :
                            !pattern && activeDigit === num ? 'match-digit' : '';
                    return '<span class="' + mark + '" data-note="' + num + '" style="grid-area:' + (1 + Math.floor((num - 1) / 3)) + '/' + (1 + (num - 1) % 3) + '">' + num + '</span>';
                }).join('') + '</span>';
                description = t.notes + ' ' + marked.join(', ');
                if (removed.length)
                    description += ' · ' + hintLanguage(t)(hintLabels.remove) + ' ' + removed.join(', ');
            }
            else
                cell.textContent = n ? String(n) : '';
            cell.setAttribute('aria-label', locationText(i) + ' · ' + description);
        }
        for (const n of Sudoku.digits) {
            const el = keys[n - 1];
            const count = remaining[n];
            el.classList.toggle('digit-complete', count === 0);
            el.querySelector('small').textContent = String(count);
            el.setAttribute('aria-label', n + ' · ' + t.left + ' ' + count);
            el.classList.toggle('marked', game.pencil && !!(notes[selected] & (1 << n)));
            el.disabled = game.won || (!count && !game.pencil);
        }
        const selectedColor = game.colorAt(selected);
        colorsBar.setAttribute('aria-label', t.cellColor);
        colorSwatches.forEach((el, idx) => {
            const color = idx + 1;
            const name = t[colorKeys[idx]];
            el.setAttribute('aria-label', name);
            el.title = name;
            el.setAttribute('aria-pressed', String(selectedColor === color));
            el.disabled = game.won;
        });
        clearColorBtn.setAttribute('aria-label', t.clearCellColor);
        clearColorBtn.title = t.clearCellColor;
        clearColorBtn.disabled = game.won || !selectedColor;
        clearAllColorsBtn.textContent = t.clearAllColors;
        clearAllColorsBtn.setAttribute('aria-label', t.clearAllColors);
        clearAllColorsBtn.title = t.clearAllColors;
        clearAllColorsBtn.disabled = game.won || !game.hasColors();
        colorsBar.hidden = !!suggestion;
        pad.classList.toggle('notes', game.pencil);
        button('undo').disabled = !game.history.length;
        button('erase').disabled = !!game.clues[selected] || !(values[selected] || notes[selected]) || game.won;
        button('hint').disabled = button('notes').disabled = button('pause').disabled = game.won;
        button('notes').setAttribute('aria-pressed', String(game.pencil));
        button('hint').setAttribute('aria-pressed', String(!!suggestion));
        reason.hidden = !suggestion;
        pad.hidden = !!suggestion;
        if (frame)
            renderHint(frame);
    }
    function ratingNames() {
        return [t.singlesCount, t.hiddenCount, t.trialsCount];
    }
    function ratingValues(entry) {
        return [String(entry[1]), String(entry[2]), String(entry[3])];
    }
    function ratingText() {
        const scores = ratingValues(game.entry);
        return ratingNames().map((name, i) => name + ' ' + scores[i]).join(' · ');
    }
    function buildProgressUrl() {
        const url = new URL(location.href);
        url.hash = '';
        url.search = '';
        url.searchParams.set('game', variant);
        url.searchParams.set('seed', game.seed);
        url.searchParams.set('state', game.encodeProgress());
        return url.toString();
    }
    function showSeed() {
        const row = document.createElement('div');
        row.className = 'current-seed';
        const code = document.createElement('code');
        code.textContent = game.seed;
        row.append(t.currentSeed, code);
        if (!game.won) {
            const copyBtn = document.createElement('button');
            copyBtn.className = 'copy-progress';
            copyBtn.textContent = t.copyProgress;
            copyBtn.onclick = () => {
                const link = buildProgressUrl();
                const done = () => {
                    copyBtn.textContent = t.copied;
                    window.setTimeout(() => { copyBtn.textContent = t.copyProgress; }, 1600);
                };
                if (navigator.clipboard?.writeText) {
                    void navigator.clipboard.writeText(link).then(done, () => { prompt(t.copyProgress, link); });
                }
                else {
                    prompt(t.copyProgress, link);
                }
            };
            row.append(copyBtn);
        }
        content.append(row);
    }
    function startPuzzle(next) {
        if (root.inert)
            pauseRound(root, false);
        game = sessions[variant] = next;
        suggestion = null;
        highlightedNote = 0;
        lastNoteClick = null;
        last = performance.now();
        closeModal();
        render();
        persist();
    }
    function chooseGame() {
        modal(t.newGame);
        showSeed();
        const candidates = [0, 1, 2].map(i => Session.fresh(i, game.entry));
        const ratings = document.createElement('div');
        ratings.className = 'puzzle-options';
        const header = document.createElement('div');
        for (const title of [t.difficulty, ...ratingNames()]) {
            const label = document.createElement('span');
            label.textContent = title;
            header.append(label);
        }
        ratings.append(header);
        content.append(ratings);
        let next = candidates[level()];
        const visibleChoice = (i) => difficultyOf(next.entry) === i ? next : candidates[i];
        const field = document.createElement('input');
        field.id = 'seed';
        field.type = 'text';
        field.autocomplete = 'off';
        field.spellcheck = false;
        field.autocapitalize = 'off';
        field.onfocus = () => field.select();
        const options = candidates.map((_, i) => {
            const el = document.createElement('button');
            el.onclick = () => selectPuzzle(visibleChoice(i));
            ratings.append(el);
            return el;
        });
        function selectPuzzle(puzzle, editing = false) {
            next = puzzle;
            if (!editing)
                field.value = puzzle.seed;
            field.placeholder = puzzle.seed;
            options.forEach((el, i) => {
                const choice = visibleChoice(i);
                el.setAttribute('aria-pressed', String(next === choice));
                el.replaceChildren();
                for (const value of [t[levels[difficultyOf(choice.entry)]], ...ratingValues(choice.entry)]) {
                    const span = document.createElement('span');
                    span.textContent = String(value);
                    el.append(span);
                }
            });
        }
        selectPuzzle(next);
        const seedRow = document.createElement('div');
        seedRow.className = 'seed-row';
        const caption = document.createElement('label');
        caption.htmlFor = field.id;
        caption.textContent = t.seed;
        const shuffle = document.createElement('button');
        shuffle.textContent = t.shuffle;
        shuffle.onclick = () => {
            const index = difficultyOf(next.entry);
            for (const i of [0, 1, 2])
                candidates[i] = Session.fresh(i, visibleChoice(i).entry);
            selectPuzzle(candidates[index]);
        };
        seedRow.append(caption, field, shuffle);
        content.append(seedRow);
        const help = document.createElement('small');
        help.id = 'seed-help';
        help.textContent = t.seedHelp;
        field.setAttribute('aria-describedby', help.id);
        content.append(help);
        field.oninput = () => {
            const entered = Session.fromSeed(field.value, variant);
            selectPuzzle(entered ?? candidates[difficultyOf(next.entry)], true);
        };
        if (game.history.length && !game.won)
            paragraph(t.confirm);
        const start = action(t.start, () => startPuzzle(next));
        field.onkeydown = e => {
            if (e.key === 'Enter' && !e.isComposing)
                start.click();
        };
    }
    button('newGame').onclick = button('difficulty').onclick = chooseGame;
    button('reset').onclick = () => {
        modal(t.restart);
        showSeed();
        paragraph(t.resetHelp);
        action(t.restart, () => startPuzzle(game.reset()));
        const cancel = action(t.cancel, closeModal);
        cancel.className = 'cancel-reset';
    };
    button('records').onclick = () => standings.show(game);
    button('ratings').onclick = () => {
        modal(t.ratings);
        showSeed();
        paragraph(ratingText());
        paragraph(t.scoring);
    };
    button('pause').onclick = () => {
        if (portrait.matches)
            return button('roundTimer').click();
        modal(t.paused, true);
        paragraph(t.time + '  ' + clockText());
        action(t.resume, closeModal);
    };
    button('notes').onclick = () => {
        suggestion = null;
        game.pencil = !game.pencil;
        render();
        persist();
    };
    button('autoNotes').onclick = () => {
        tick();
        if (!game.autoNotes(standings.autoAssist()))
            return;
        suggestion = null;
        tone(540);
        render();
        persist();
    };
    button('hint').onclick = button('advance').onclick = () => {
        if (!suggestion) {
            tick();
            alternatives = game.requestHints();
            persist();
            suggestion = alternatives[0] ?? null;
            stage = 0;
        }
        else if (stage + 1 < hintSteps(suggestion))
            stage++;
        else
            return;
        render();
    };
    button('switchHint').onclick = () => {
        const tr = hintLanguage(t);
        modal(tr(hintLabels.choose));
        for (const h of alternatives) {
            action(tr(hintNames[methodOf(h)]), () => {
                suggestion = h;
                stage = 0;
                closeModal();
                render();
            }, h === suggestion);
        }
    };
    button('hintBack').onclick = () => {
        if (stage > 0)
            stage--;
        render();
    };
    button('dismiss').onclick = () => { suggestion = null; render(); };
    button('apply').onclick = () => {
        if (!suggestion || stage + 1 !== hintSteps(suggestion))
            return;
        if (suggestion.type !== 'elimination') {
            input(suggestion.type === 'error' ? 0 : suggestion.n, true);
            return;
        }
        tick();
        if (game.applyElimination(suggestion)) {
            suggestion = null;
            tone(540);
            render();
            persist();
        }
    };
    button('undo').onclick = () => {
        suggestion = null;
        game.undo();
        render();
        persist();
    };
    button('erase').onclick = () => input(0);
    document.addEventListener('keydown', event => {
        if (root.inert && event.key === ' ' && !dialog.open && !event.repeat) {
            event.preventDefault();
            button('roundTimer').click();
            return;
        }
        if (root.hidden || root.inert || dialog.open || event.altKey || event.isComposing)
            return;
        const k = event.key.toLowerCase();
        if ((event.ctrlKey || event.metaKey) && (k !== 'z' || event.shiftKey))
            return;
        const i = selectedCell();
        const digit = Sudoku.digits.find(n => String(n) === k);
        if (k.startsWith('arrow')) {
            const offset = k === 'arrowup' ? -9 : k === 'arrowdown' ? 9 : k === 'arrowleft' ? -1 : 1;
            select((i + offset + 81) % 81);
            cells[game.step.selected].focus();
        }
        else if (digit)
            input(digit);
        else if (k === 'delete' || k === 'backspace' || k === '0')
            input(0);
        else if (k === 'z')
            button('undo').click();
        else if (k === 'n')
            button('notes').click();
        else if (k === 'h' && !event.repeat)
            button('hint').click();
        else if (k === 'escape' && suggestion)
            button('dismiss').click();
        else if (k === ' ' && (!event.target || !(event.target instanceof HTMLButtonElement) ||
            board.contains(event.target) || !event.target.matches(':focus-visible')))
            button('pause').click();
        else
            return;
        event.preventDefault();
    });
    function preview(session) {
        const sample = document.createElement('div');
        sample.className = 'preview';
        sample.setAttribute('aria-hidden', 'true');
        const puzzle = session.won ? session.clues : session.step.values;
        const map = session.entry[4];
        puzzle.forEach((n, i) => {
            const cell = document.createElement('span');
            cell.className = map ? 'cell region-' + map[i] :
                'cell' + (i === 40 ? ' selected' : Sudoku.peers[40].includes(i) ? ' peer' : '');
            cell.textContent = n ? String(n) : '';
            sample.append(cell);
        });
        drawRegions(sample, map);
        return sample;
    }
    return variants.map(id => ({
        id, view: 'sudoku', newGame: chooseGame, title: () => id === 'jigsaw' ? t.jigsaw : t.title, category: () => t.category,
        description: () => id === 'jigsaw' ? t.jigsawIntro : t.intro,
        resumable: () => sessions[id].started && !sessions[id].won,
        preview: () => preview(sessions[id]),
        launch: (opts) => {
            const diffMap = { easy: 0, medium: 1, hard: 2 };
            const diff = opts.difficulty ? diffMap[opts.difficulty] : difficultyOf(sessions[id].entry);
            const shouldReset = opts.seed !== undefined || opts.difficulty !== undefined || opts.fresh;
            const next = opts.seed
                ? (Session.fromSeed(opts.seed, id) ?? Session.fresh(diff, undefined, id))
                : shouldReset
                    ? Session.fresh(diff, undefined, id)
                    : sessions[id];
            if (opts.seed && opts.state) {
                next.applyProgress(opts.state);
            }
            if (opts.notes) {
                for (let i = 0; i < 81; i++) {
                    next.step.notes[i] = next.step.values[i] ? 0 : next.candidateMask(i);
                }
                next.started = true;
            }
            sessions[id] = next;
            if (variant === id)
                game = next;
            suggestion = null;
            highlightedNote = 0;
            lastNoteClick = null;
            save(id + '.v2', next);
        },
        render: () => {
            variant = id;
            game = sessions[id];
            highlightedNote = 0;
            lastNoteClick = null;
            if (!active && game.won) {
                game = sessions[id] = Session.fresh(level(), game.entry);
                persist();
            }
            active = true;
            last = performance.now();
            render();
        },
        leave: () => { tick(); active = false; suggestion = null; highlightedNote = 0; lastNoteClick = null; persist(); },
        help: () => {
            modal(t.help);
            const jigsaw = id === 'jigsaw';
            [jigsaw ? t.jigsawRules : t.rules, t.pencil, t.autoHelp, hintLanguage(t)(hintLabels.help), t.scoring, t.keys].forEach(paragraph);
        }
    }));
}
registerBundle('sudoku', sudokuGames);
