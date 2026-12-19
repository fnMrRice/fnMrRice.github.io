"use strict";
// --- src/mines.ts ---
"use strict";
var Mines;
(function (Mines) {
    Mines.sizes = [10, 25, 50, 200, 500];
    Mines.minSide = 5;
    Mines.maxSide = 1000;
    Mines.maxNoGuessSide = 32;
    Mines.levels = ['easy', 'medium', 'hard'];
    Mines.density = { easy: .12, medium: .16, hard: .20 };
    Mines.isValidSide = (n) => typeof n === 'number' && Number.isInteger(n) && n >= Mines.minSide && n <= Mines.maxSide;
    Mines.mineCount = (side, level) => Math.max(1, Math.min(side * side - 9, Math.round(side * side * Mines.density[level])));
    const seedAlphabet = '23456789abcdefghjkmnpqrstuvwxyz';
    function randomSeed() {
        let out = '';
        for (let i = 0; i < 8; i++)
            out += seedAlphabet[Math.floor(Math.random() * seedAlphabet.length)];
        return out;
    }
    Mines.randomSeed = randomSeed;
    function hashSeed(seed) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < seed.length; i++) {
            h ^= seed.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        return h >>> 0;
    }
    function seededRng(seed) {
        let state = hashSeed(seed) || 1;
        return () => {
            state = (state + 0x6d2b79f5) >>> 0;
            let t = Math.imul(state ^ (state >>> 15), 1 | state);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    Mines.seededRng = seededRng;
    function seedStartCell(seed, side) {
        const rng = seededRng(seed + '#start');
        const margin = side >= 10 ? 2 : 0;
        const span = Math.max(1, side - margin * 2);
        const x = margin + Math.floor(rng() * span);
        const y = margin + Math.floor(rng() * span);
        return y * side + x;
    }
    Mines.seedStartCell = seedStartCell;
    function createBoard(side, level) {
        const total = Mines.mineCount(side, level);
        const cells = Array.from({ length: side * side }, (_, i) => i);
        const around = cells.map(i => {
            const neighbors = [];
            const x = i % side, y = Math.floor(i / side);
            for (let r = Math.max(0, y - 1); r <= Math.min(side - 1, y + 1); r++) {
                for (let c = Math.max(0, x - 1); c <= Math.min(side - 1, x + 1); c++) {
                    if (r * side + c !== i)
                        neighbors.push(r * side + c);
                }
            }
            return neighbors;
        });
        function count(layout, i) {
            let n = 0;
            for (const j of around[i])
                if (layout.has(j))
                    n++;
            return n;
        }
        // Flags are guesses. Only revealed numbers and the mine total are evidence.
        function constraints(layout, open) {
            const clues = [];
            for (const i of open) {
                const area = around[i].filter(j => !open.has(j));
                if (area.length)
                    clues.push({ area, count: count(layout, i) });
            }
            clues.push({ area: cells.filter(i => !open.has(i)), count: total });
            return clues;
        }
        // -1 unknown, 0 safe, 1 mine. Return a frontier cell to branch on, or
        // -1 if only the global total remains. null means a contradiction.
        function propagate(clues, state, layout) {
            for (;;) {
                let changed = false, branch = -1, smallest = Infinity;
                for (const clue of clues) {
                    let left = clue.count, unknown = 0, last = -1, original = 0;
                    for (const i of clue.area) {
                        if (state[i] === -1) {
                            unknown++;
                            last = i;
                            if (layout.has(i))
                                original++;
                        }
                        else
                            left -= state[i];
                    }
                    if (left < 0 || left > unknown)
                        return null;
                    if (!unknown)
                        continue;
                    if (left === 0 || left === unknown) {
                        for (const i of clue.area)
                            if (state[i] === -1)
                                state[i] = left ? 1 : 0;
                        changed = true;
                    }
                    else if (clue !== clues.at(-1)) {
                        // Resolve conflicts near the target before branching on distant regions.
                        const priority = unknown + (original === left ? 8 : 0);
                        if (priority < smallest) {
                            smallest = priority;
                            branch = last;
                        }
                    }
                }
                if (!changed)
                    return branch;
            }
        }
        // Try to refute safety. A witness doubles as the final layout on a guess.
        // Prefer the original placement, but explore both values before proving safe.
        function withMine(layout, open, target) {
            if (open.has(target))
                return null;
            if (layout.has(target))
                return layout;
            // A swap outside all visible clues needs no search.
            if (around[target].every(i => !open.has(i))) {
                for (const i of layout)
                    if (around[i].every(j => !open.has(j))) {
                        const result = new Set(layout);
                        result.delete(i);
                        result.add(target);
                        return result;
                    }
            }
            const clues = constraints(layout, open);
            function search(state) {
                const i = propagate(clues, state, layout);
                if (i === null)
                    return null;
                if (i === -1) {
                    const result = new Set(cells.filter(j => state[j] === 1));
                    // Unconstrained cells are interchangeable. Fill them without branching.
                    for (const pool of [layout, cells]) {
                        for (const j of pool)
                            if (state[j] === -1 && result.size < total)
                                result.add(j);
                    }
                    return result;
                }
                const first = Number(layout.has(i));
                const copy = state.slice();
                copy[i] = first;
                const result = search(copy);
                if (result)
                    return result;
                state[i] = 1 - first;
                return search(state);
            }
            const state = new Int8Array(cells.length).fill(-1);
            for (const j of open)
                state[j] = 0;
            state[target] = 1;
            return search(state);
        }
        function expand(layout, open, queue, flags, opened) {
            for (const i of queue) {
                if (open.has(i) || flags?.has(i))
                    continue;
                open.add(i);
                opened?.push(i);
                if (count(layout, i) === 0)
                    queue.push(...around[i]);
            }
        }
        // Each opening is one click. A number outside every opening needs its own click.
        function benchmark(layout) {
            const reached = new Set();
            let openings = 0;
            for (const i of cells) {
                if (layout.has(i) || reached.has(i) || count(layout, i))
                    continue;
                expand(layout, reached, [i]);
                openings++;
            }
            return openings + cells.length - layout.size - reached.size;
        }
        // Replay only deductions. Revisit a clue when a neighbor becomes known,
        // instead of scanning the whole board again for every wave of new clues.
        function solve(layout, first) {
            const state = new Int8Array(cells.length).fill(-1);
            const queue = [];
            let remaining = total, unknown = cells.length;
            function mark(i, mine) {
                state[i] = mine;
                unknown--;
                remaining -= mine;
                if (!mine)
                    queue.push(i);
                for (const j of around[i])
                    if (state[j] === 0)
                        queue.push(j);
            }
            mark(first, 0);
            for (const i of queue) {
                let left = 0, hidden = 0;
                for (const j of around[i]) {
                    if (layout.has(j))
                        left++;
                    if (state[j] === 1)
                        left--;
                    if (state[j] === -1)
                        hidden++;
                }
                if (hidden && (left === 0 || left === hidden)) {
                    for (const j of around[i])
                        if (state[j] === -1)
                            mark(j, left ? 1 : 0);
                }
            }
            // The global mine count resolves all remaining tiles in either case.
            return remaining === 0 || remaining === unknown ? null : state;
        }
        function solvable(layout, first) {
            return benchmark(layout) > 1 && !solve(layout, first);
        }
        function generate(first, random = Math.random) {
            // After a stalled random board, use a repeatable sequence so every
            // supported starting position can be checked even with a broken RNG.
            let seed = first + 1;
            const fallback = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32;
            for (let attempt = 0; attempt < 4; attempt++) {
                if (attempt)
                    random = fallback;
                const pool = cells.filter(i => i !== first && !around[first].includes(i));
                const pick = (list) => list[Math.floor(random() * list.length)];
                for (let i = 0; i < total; i++) {
                    const j = i + Math.floor(random() * (pool.length - i));
                    [pool[i], pool[j]] = [pool[j], pool[i]];
                }
                const layout = new Set(pool.slice(0, total));
                for (let step = 0; step < 64; step++) {
                    const stuck = solve(layout, first);
                    if (!stuck) {
                        if (benchmark(layout) > 1)
                            return layout;
                        break;
                    }
                    // Move a mine on the stalled frontier, then re-prove from scratch.
                    const blocked = [...layout].filter(i => stuck[i] === -1 && around[i].some(j => stuck[j] === 0));
                    const from = pick(blocked.length ? blocked : [...layout].filter(i => stuck[i] === -1));
                    const to = pick(pool.filter(i => !layout.has(i)));
                    layout.delete(from);
                    layout.add(to);
                }
            }
            throw new Error('No solvable layout');
        }
        return { side, level, cells, total, count, around, expand, withMine, generate, solvable, benchmark };
    }
    class Game {
        mode;
        board;
        seed;
        useSeedRng;
        constructor(mode, side = 10, level = 'medium', seed) {
            this.mode = mode;
            this.board = createBoard(side, level);
            this.useSeedRng = seed !== undefined && seed.trim().length > 0;
            this.seed = this.useSeedRng ? seed.trim() : randomSeed();
        }
        restart() {
            const first = this.open.values().next().value;
            this.open.clear();
            this.lastOpened.length = 0;
            this.flags.clear();
            this.hit = -1;
            this.guessed = false;
            // Replaying the original opening is not a guess against an empty board.
            if (first !== undefined)
                this.board.expand(this.layout, this.open, [first], this.flags, this.lastOpened);
        }
        fresh() { return new Game(this.mode, this.board.side, this.board.level); }
        benchmark = 0;
        open = new Set();
        lastOpened = [];
        flags = new Set();
        layout = new Set();
        hit = -1;
        guessed = false;
        toJSON() {
            return { mode: this.mode, side: this.board.side, level: this.board.level, seed: this.seed, open: [...this.open], flags: [...this.flags], layout: [...this.layout] };
        }
        static restore(data) {
            if (!isObject(data) || (data.mode !== 'normal' && data.mode !== 'expert'))
                return;
            const rawSide = data.side === undefined ? 10 : data.side;
            const side = Mines.isValidSide(rawSide) && rawSide <= Mines.maxNoGuessSide ? rawSide : undefined;
            const level = Mines.levels.find(l => l === (data.level === undefined ? 'medium' : data.level));
            if (!side || !level)
                return;
            const savedSeed = typeof data.seed === 'string' && data.seed.trim() ? data.seed.trim() : undefined;
            const game = new Game(data.mode, side, level, savedSeed);
            const { cells, total, solvable } = game.board;
            const valid = (a) => Array.isArray(a) && a.length <= cells.length &&
                a.every(i => Number.isInteger(i) && i >= 0 && i < cells.length) && new Set(a).size === a.length;
            if (!valid(data.open) || !valid(data.flags) || !valid(data.layout))
                return;
            game.layout = new Set(data.layout);
            if (data.flags.length > total || data.open.some(i => game.layout.has(i)))
                return;
            for (const i of data.open)
                game.open.add(i);
            for (const i of data.flags) {
                if (game.open.has(i))
                    return;
                game.flags.add(i);
            }
            const first = data.open[0];
            if (first === undefined)
                return game.layout.size ? undefined : game;
            if (game.layout.size !== total || game.won || game.clue(first) || !solvable(game.layout, first))
                return;
            game.benchmark = game.board.benchmark(game.layout);
            return game;
        }
        get won() { return this.open.size === this.board.cells.length - this.board.total; }
        get over() { return this.hit >= 0 || this.won; }
        clue(i) { return this.board.count(this.layout, i); }
        flag(i) {
            if (this.over || this.open.has(i))
                return;
            if (!this.flags.delete(i) && this.flags.size < this.board.total)
                this.flags.add(i);
        }
        reveal(i) {
            this.lastOpened.length = 0;
            if (this.over || this.flags.has(i))
                return;
            const { count, around, generate, expand, withMine } = this.board;
            let targets = [i];
            if (this.open.has(i)) {
                if (count(this.flags, i) !== this.clue(i))
                    return;
                targets = around[i].filter(j => !this.open.has(j) && !this.flags.has(j));
            }
            if (!this.layout.size) {
                this.layout = generate(i, this.useSeedRng ? seededRng(this.seed + '#' + this.board.side + '#' + this.board.level) : Math.random);
                this.benchmark = this.board.benchmark(this.layout);
            }
            else {
                // A chord is one move. Test every target against the pre-move clues.
                for (const j of targets) {
                    const losing = this.mode === 'expert' ? withMine(this.layout, this.open, j)
                        : this.layout.has(j) ? this.layout : null;
                    if (losing) {
                        this.guessed = !this.layout.has(j);
                        this.layout = losing;
                        this.hit = j;
                        return;
                    }
                }
            }
            expand(this.layout, this.open, targets, this.flags, this.lastOpened);
            if (this.won)
                for (const j of this.layout)
                    this.flags.add(j);
        }
        get cellCount() { return this.board.cells.length; }
        get openCount() { return this.open.size; }
        get flagCount() { return this.flags.size; }
        isOpen(i) { return this.open.has(i); }
        isFlag(i) { return this.flags.has(i); }
        isMine(i) { return this.layout.has(i); }
    }
    Mines.Game = Game;
    // Keep live boards in the snapshot format so saving only copies the bytes.
    function hasBit(bits, i) {
        return (bits[i >> 3] & (1 << (i & 7))) !== 0;
    }
    function setBit(bits, i, on = true) {
        const mask = 1 << (i & 7);
        if (on)
            bits[i >> 3] |= mask;
        else
            bits[i >> 3] &= ~mask;
    }
    function loadBits(src, len, dst) {
        dst.set(src);
        // Ignore unused bits in the final byte of a custom-sized board.
        if (len & 7)
            dst[dst.length - 1] &= (1 << (len & 7)) - 1;
        let count = 0;
        for (let byte of dst) {
            while (byte) {
                byte &= byte - 1;
                count++;
            }
        }
        return count;
    }
    class LargeGame {
        mode;
        board;
        cellCount;
        seed;
        mines;
        clues;
        opened;
        flagged;
        generated = false;
        first = -1;
        benchmark = 0;
        openCount = 0;
        flagCount = 0;
        hit = -1;
        guessed = false;
        lastOpened = [];
        constructor(mode, side, level = 'medium', seed) {
            this.mode = mode;
            const total = Mines.mineCount(side, level);
            this.board = { side, level, total };
            this.cellCount = side * side;
            this.seed = seed !== undefined && seed.trim().length > 0 ? seed.trim() : randomSeed();
            const bytes = (this.cellCount + 7) >> 3;
            this.mines = new Uint8Array(bytes);
            this.clues = new Uint8Array(this.cellCount);
            this.opened = new Uint8Array(bytes);
            this.flagged = new Uint8Array(bytes);
        }
        restart() {
            this.opened.fill(0);
            this.flagged.fill(0);
            this.openCount = this.flagCount = 0;
            this.hit = -1;
            this.guessed = false;
            this.lastOpened.length = 0;
            if (this.first >= 0)
                this.reveal(this.first);
        }
        fresh() { return new LargeGame(this.mode, this.board.side, this.board.level); }
        get won() { return this.openCount === this.cellCount - this.board.total; }
        get over() { return this.hit >= 0 || this.won; }
        isOpen(i) { return hasBit(this.opened, i); }
        isFlag(i) { return hasBit(this.flagged, i); }
        isMine(i) { return hasBit(this.mines, i); }
        clue(i) { return this.clues[i] ?? 0; }
        generate(first) {
            this.first = first;
            const { side, total } = this.board;
            const fx = first % side, fy = Math.floor(first / side);
            const n = this.cellCount;
            const rng = seededRng(this.seed + '#' + side + '#' + this.board.level);
            let placed = 0;
            // Fast rejection sampling avoids allocating a 1M-element pool array.
            while (placed < total) {
                const idx = Math.floor(rng() * n);
                if (this.isMine(idx))
                    continue;
                const x = idx % side, y = Math.floor(idx / side);
                if (Math.abs(x - fx) <= 1 && Math.abs(y - fy) <= 1)
                    continue;
                setBit(this.mines, idx);
                placed++;
                const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
                const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
                for (let r = r0; r <= r1; r++) {
                    const row = r * side;
                    for (let c = c0; c <= c1; c++) {
                        const j = row + c;
                        if (j !== idx)
                            this.clues[j] = this.clues[j] + 1;
                    }
                }
            }
            this.generated = true;
        }
        flag(i) {
            if (this.over || i < 0 || i >= this.cellCount || this.isOpen(i))
                return;
            if (this.isFlag(i)) {
                setBit(this.flagged, i, false);
                this.flagCount--;
            }
            else if (this.flagCount < this.board.total) {
                setBit(this.flagged, i);
                this.flagCount++;
            }
        }
        reveal(i) {
            this.lastOpened.length = 0;
            if (this.over || i < 0 || i >= this.cellCount || this.isFlag(i))
                return;
            const { side } = this.board;
            const targets = [];
            if (this.isOpen(i)) {
                const x = i % side, y = Math.floor(i / side);
                const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
                const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
                let flagsAround = 0;
                for (let r = r0; r <= r1; r++) {
                    const row = r * side;
                    for (let c = c0; c <= c1; c++) {
                        const j = row + c;
                        if (j !== i && this.isFlag(j))
                            flagsAround++;
                    }
                }
                if (flagsAround !== this.clues[i])
                    return;
                for (let r = r0; r <= r1; r++) {
                    const row = r * side;
                    for (let c = c0; c <= c1; c++) {
                        const j = row + c;
                        if (j !== i && !this.isOpen(j) && !this.isFlag(j))
                            targets.push(j);
                    }
                }
            }
            else {
                targets.push(i);
            }
            if (!this.generated)
                this.generate(i);
            for (const j of targets) {
                if (this.isMine(j)) {
                    this.hit = j;
                    return;
                }
            }
            const queue = [];
            for (const j of targets) {
                if (!this.isOpen(j) && !this.isFlag(j)) {
                    setBit(this.opened, j);
                    this.openCount++;
                    if (this.lastOpened.length < 600)
                        this.lastOpened.push(j);
                    if (this.clues[j] === 0)
                        queue.push(j);
                }
            }
            for (let head = 0; head < queue.length; head++) {
                const cur = queue[head];
                const x = cur % side, y = Math.floor(cur / side);
                const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
                const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
                for (let r = r0; r <= r1; r++) {
                    const row = r * side;
                    for (let c = c0; c <= c1; c++) {
                        const j = row + c;
                        if (!this.isOpen(j) && !this.isFlag(j) && !this.isMine(j)) {
                            setBit(this.opened, j);
                            this.openCount++;
                            if (this.lastOpened.length < 600)
                                this.lastOpened.push(j);
                            if (this.clues[j] === 0)
                                queue.push(j);
                        }
                    }
                }
            }
            if (this.won) {
                this.flagged.set(this.mines);
                this.flagCount = this.board.total;
            }
        }
        snapshot() {
            return {
                mode: this.mode,
                side: this.board.side,
                level: this.board.level,
                seed: this.seed,
                generated: this.generated,
                mines: this.mines.slice(),
                opened: this.opened.slice(),
                flagged: this.flagged.slice()
            };
        }
        static restoreSnapshot(data) {
            if (!isObject(data) || (data.mode !== 'normal' && data.mode !== 'expert'))
                return;
            if (!Mines.isValidSide(data.side) || data.side <= Mines.maxNoGuessSide)
                return;
            const level = Mines.levels.find(l => l === data.level);
            if (!level || typeof data.generated !== 'boolean')
                return;
            if (!(data.mines instanceof Uint8Array) || !(data.opened instanceof Uint8Array) || !(data.flagged instanceof Uint8Array))
                return;
            const expectedBytes = (data.side * data.side + 7) >> 3;
            if (data.mines.length !== expectedBytes || data.opened.length !== expectedBytes || data.flagged.length !== expectedBytes)
                return;
            const savedSeed = typeof data.seed === 'string' && data.seed.trim() ? data.seed.trim() : undefined;
            const game = new LargeGame(data.mode, data.side, level, savedSeed);
            const mineCountLoaded = loadBits(data.mines, game.cellCount, game.mines);
            const openCount = loadBits(data.opened, game.cellCount, game.opened);
            const flagCount = loadBits(data.flagged, game.cellCount, game.flagged);
            if (data.generated && mineCountLoaded !== game.board.total)
                return;
            if (!data.generated && (mineCountLoaded !== 0 || openCount !== 0))
                return;
            if (flagCount > game.board.total)
                return;
            for (let i = 0; i < expectedBytes; i++) {
                if (game.opened[i] & (game.mines[i] | game.flagged[i]))
                    return;
            }
            if (openCount >= game.cellCount - game.board.total)
                return;
            game.generated = data.generated;
            game.openCount = openCount;
            game.flagCount = flagCount;
            if (data.generated) {
                const { side } = game.board;
                for (let idx = 0; idx < game.cellCount; idx++) {
                    if (!game.isMine(idx))
                        continue;
                    const x = idx % side, y = Math.floor(idx / side);
                    const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
                    const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
                    for (let r = r0; r <= r1; r++) {
                        const row = r * side;
                        for (let c = c0; c <= c1; c++) {
                            const j = row + c;
                            if (j !== idx)
                                game.clues[j] = game.clues[j] + 1;
                        }
                    }
                }
                // Snapshots store the open cells, but not their order. Replay a known zero on restart.
                game.first = game.clues.findIndex((n, i) => !n && game.isOpen(i));
            }
            return game;
        }
    }
    Mines.LargeGame = LargeGame;
    /** Flags affect which action is useful, never which cells are logically proven mines. */
    function findHint(game) {
        if (!game.openCount || game.over)
            return null;
        const { side, total } = game.board;
        const scanHidden = (i, out) => {
            let size = 0;
            const y = Math.floor(i / side), x = i % side;
            for (let r = Math.max(0, y - 1); r <= Math.min(side - 1, y + 1); r++) {
                for (let c = Math.max(0, x - 1); c <= Math.min(side - 1, x + 1); c++) {
                    const j = r * side + c;
                    if (!game.isOpen(j))
                        out[size++] = j;
                }
            }
            return size;
        };
        const read = (i) => {
            const hidden = [];
            scanHidden(i, hidden);
            return { index: i, count: game.clue(i), hidden };
        };
        // Store the proving clue's index plus one. Zero means no proof yet.
        const witness = new Int32Array(game.cellCount);
        const candidates = [];
        // Reuse the same neighbor buffer for every clue in the first pass.
        const hidden = [];
        let proven = 0;
        const canFlag = game.flagCount < total;
        for (let i = 0; i < game.cellCount; i++) {
            if (!game.isOpen(i))
                continue;
            const size = scanHidden(i, hidden);
            if (!size)
                continue;
            const count = game.clue(i);
            if (!count)
                return {
                    target: hidden[0], mine: false, reason: { kind: 'local', clue: read(i), confirmed: [] },
                };
            if (count !== size) {
                if (count < size)
                    candidates.push(i);
                continue;
            }
            for (let k = 0; k < size; k++) {
                const j = hidden[k];
                if (canFlag && !game.isFlag(j))
                    return {
                        target: j, mine: true, reason: { kind: 'local', clue: read(i), confirmed: [] },
                    };
                if (!witness[j]) {
                    witness[j] = i + 1;
                    proven++;
                }
            }
        }
        // Only clues with more hidden cells than mines can yield a safe move.
        const frontier = new Map();
        for (const i of candidates) {
            const clue = read(i);
            const confirmed = clue.hidden.filter(j => witness[j] !== 0);
            if (confirmed.length === clue.count) {
                const sources = new Set(confirmed.map(j => witness[j] - 1));
                return {
                    target: clue.hidden.find(j => !witness[j]), mine: false,
                    reason: { kind: 'local', clue, confirmed: Array.from(sources, read) },
                };
            }
            // Bound optional pair comparisons on very large random boards.
            if (frontier.size < 4096)
                frontier.set(i, clue);
        }
        if (proven === total) {
            for (let i = 0; i < game.cellCount; i++) {
                if (!game.isOpen(i) && !witness[i])
                    return { target: i, mine: false, reason: { kind: 'total', proven } };
            }
        }
        // Compare nearby clues. If one hidden set contains the other, subtract their counts.
        for (const inner of frontier.values()) {
            const x = inner.index % side, y = Math.floor(inner.index / side);
            for (let r = Math.max(0, y - 2); r <= Math.min(side - 1, y + 2); r++) {
                for (let c = Math.max(0, x - 2); c <= Math.min(side - 1, x + 2); c++) {
                    const outer = frontier.get(r * side + c);
                    if (!outer || outer.hidden.length <= inner.hidden.length)
                        continue;
                    if (!inner.hidden.every(j => outer.hidden.includes(j)))
                        continue;
                    const extra = outer.hidden.filter(j => !inner.hidden.includes(j));
                    const diff = outer.count - inner.count;
                    if (diff !== 0 && diff !== extra.length)
                        continue;
                    const target = extra.find(j => !diff || (canFlag && !game.isFlag(j)));
                    if (target !== undefined)
                        return { target, mine: diff > 0, reason: { kind: 'subset', inner, outer } };
                }
            }
        }
        return null;
    }
    Mines.findHint = findHint;
    function create(mode, side = 10, level = 'medium', seed) {
        return side > Mines.maxNoGuessSide ? new LargeGame(mode, side, level, seed) : new Game(mode, side, level, seed);
    }
    Mines.create = create;
    function openSeeded(game) {
        const start = seedStartCell(game.seed, game.board.side);
        game.reveal(start);
        return start;
    }
    Mines.openSeeded = openSeeded;
})(Mines || (Mines = {}));

// --- src/mines-i18n.ts ---
"use strict";
const mineText = {
    'zh-CN': {
        title: '经典扫雷', intro: '从数字推断地雷的位置，翻开所有安全格。',
        hint: '提示', unflag: '撤下错误旗子',
        hintFirst: '首次翻开时才会布雷，起点和相邻格都会避开地雷。可以任选一格开始。',
        hintStalled: '从可见数字、总雷数和相邻区域的包含关系暂时推不出下一步。旗子只是标记，不能单独证明某格有雷。',
        hintAt: '第 {r} 行第 {c} 列',
        hintMine: '{at} 的数字是 {n}，周围恰好还盖着 {n} 格。要凑够雷数，这些格子必须全是雷。',
        hintSafe: '{at} 周围的 {hidden} 个未翻格中需要 {n} 颗雷，已有 {n} 格被证实是雷，其余 {left} 格都安全。',
        hintSubset: '{outer} 的 {b} 个未翻邻格包含 {inner} 的全部 {a} 个未翻邻格。相减后，多出的 {extra} 格共有 {math} 颗雷。',
        hintTotal: '逐一找出周围未翻格数等于数字的线索，合并并去重后，已确认全盘的 {n} 颗雷。其余格子都安全。',
        hintIsMine: '所以 {at} 一定有雷，可以插旗。',
        hintIsSafe: '所以 {at} 可以安全翻开。',
        hintWrongFlag: '所以 {at} 是安全格，应先撤旗。',
        normal: '普通', expert: '专家', dig: '翻开', flag: '插旗', flags: '剩余旗数', progress: '已翻开',
        mine: '地雷', closed: '未翻开', marked: '已插旗', wrong: '标错了',
        ready: '任选一格开始', playing: '寻找安全格', win: '成功排雷！', loss: '踩到雷了', guess: '猜格触雷',
        normalRule: '首点安全。数字表示周围八格的雷数，右键或切换到插旗来标记地雷。',
        expertRule: '在不超过 32×32 的棋盘上，首点安全。之后只能翻开确定安全的格子，猜格会直接变雷。插旗不算推理依据。',
        result: '已翻开所有安全格。', exploded: '红色格子是踩到的雷，叉号表示插错的旗。',
        changed: '根据当时的数字和总雷数，这一格可能有雷。专家模式已将它变为雷。',
        sizes: ['小', '中', '大', '特大', '巨无霸'], size: '棋盘大小', setup: '棋盘与难度', zoom: '放大棋盘', fit: '显示全盘',
        restart: '快速重开', customSize: '自定义大小（5–1000）',
        seedHelp: '输入相同种子（搭配相同尺寸和难度）将自动从固定起手格开局，复现完全一致的棋盘。',
        largeNote: '超过 32×32（最大 1000×1000）采用随机布雷，可能需要猜测。两种模式均按固定雷区判定。',
        settings: '扫雷设置', modeTitle: '游戏模式',
        tapAction: '点击行为', tapHelp: '当前模式：左键{l}，右键{r}',
        animations: '动画效果', animHelp: '翻开、插旗、踩雷与通关时播放过渡动画。',
        rating: '棋盘指标', density: '雷密度', mines: '{n} 颗雷',
        benchmark: '3BV 是不用插旗和连开时，理论上翻开所有安全格的最少点击数。每片相连的空白区计 1 次，无法随空白区展开的数字格各计 1 次。首点后显示原始棋盘的数值。',
        scale: '简单、中等、困难的雷密度约为 12%、16%、20%。3BV 反映操作量，推理难度还取决于数字间的关系。',
        gameplayTitle: '玩法', controlsTitle: '按键操作',
        rules: '首点安全。数字表示相邻八格中的雷数，尺寸不超过 32×32 时都能靠推理翻开全部安全格，无需猜测。数字旁的旗数与数字相等时，点击数字可连开其余邻格。',
        controls: '鼠标左键翻开、右键插旗（可在设置中修改点击行为或交换左右键）；按住左键或右键拖动可平移棋盘并自动取消点击。点击已翻开的数字可连开邻格或高亮周围未展开格。滚轮缩放棋盘，移动端支持双指捏合缩放，双击放大、三击缩小。',
        keyControls: 'WASD 或方向键移动棋盘视图/格子，E 放大、Q 缩小，回车操作，H 查看推理，F 插旗，M 静音。',
        modes: '在不超过 32×32 的棋盘上，普通模式按原雷区判定。专家模式首点后，只要存在符合已知数字和总雷数的排法能让目标格有雷，翻开它就会触雷。插旗只是标记，连开也遵守同一规则。'
    },
    'zh-TW': {
        title: '經典踩地雷', intro: '從數字推斷地雷的位置，翻開所有安全格。',
        hint: '提示', unflag: '移除錯誤旗子',
        hintFirst: '首次翻開時才會布雷，起點和相鄰格都會避開地雷。可以任選一格開始。',
        hintStalled: '從可見數字、地雷總數和相鄰區域的包含關係暫時推不出下一步。旗子只是標記，不能單獨證明某格有雷。',
        hintAt: '第 {r} 行第 {c} 列',
        hintMine: '{at} 的數字是 {n}，周圍恰好還蓋著 {n} 格。要湊夠地雷數，這些格子必須全是地雷。',
        hintSafe: '{at} 周圍的 {hidden} 個未翻格中需要 {n} 顆地雷，已有 {n} 格被證實是地雷，其餘 {left} 格都安全。',
        hintSubset: '{outer} 的 {b} 個未翻鄰格包含 {inner} 的全部 {a} 個未翻鄰格。相減後，多出的 {extra} 格共有 {math} 顆地雷。',
        hintTotal: '逐一找出周圍未翻格數等於數字的線索，合併並去重後，已確認全盤的 {n} 顆地雷。其餘格子都安全。',
        hintIsMine: '所以 {at} 一定有地雷，可以插旗。',
        hintIsSafe: '所以 {at} 可以安全翻開。',
        hintWrongFlag: '所以 {at} 是安全格，應先撤旗。',
        normal: '普通', expert: '專家', dig: '翻開', flag: '插旗', flags: '剩餘旗數', progress: '已翻開',
        mine: '地雷', closed: '未翻開', marked: '已插旗', wrong: '標錯了',
        ready: '任選一格開始', playing: '尋找安全格', win: '成功排雷！', loss: '踩到地雷了', guess: '猜格觸雷',
        normalRule: '首格安全。數字代表周圍八格的地雷數，按右鍵或切換到插旗來標記地雷。',
        expertRule: '在不超過 32×32 的棋盤上，首格安全。之後只能翻開確定安全的格子，猜格會直接變成地雷。插旗不算推理依據。',
        result: '已翻開所有安全格。', exploded: '紅色格子是踩到的地雷，叉號代表插錯的旗。',
        changed: '根據當時的數字和地雷總數，這一格可能有雷。專家模式已將它變成地雷。',
        sizes: ['小', '中', '大', '特大', '巨無霸'], size: '棋盤大小', setup: '棋盤與難度', zoom: '放大棋盤', fit: '顯示全盤',
        restart: '快速重開', customSize: '自訂大小（5–1000）',
        seedHelp: '輸入相同種子（搭配相同尺寸與難度）將自動從固定起手格開局，重現完全一致的棋盤。',
        largeNote: '超過 32×32（最大 1000×1000）採用隨機布雷，可能需要猜測。兩種模式均按固定雷區判定。',
        settings: '踩地雷設定', modeTitle: '遊戲模式',
        tapAction: '點擊行為', tapHelp: '目前模式：左鍵{l}，右鍵{r}',
        animations: '動畫效果', animHelp: '翻開、插旗、踩雷與通關時播放過渡動畫。',
        rating: '棋盤指標', density: '地雷密度', mines: '{n} 顆地雷',
        benchmark: '3BV 是不用插旗和連開時，理論上翻開所有安全格的最少點擊數。每片相連的空白區計 1 次，無法隨空白區展開的數字格各計 1 次。首格翻開後顯示原始棋盤的數值。',
        scale: '簡單、中等、困難的地雷密度約為 12%、16%、20%。3BV 反映操作量，推理難度還取決於數字間的關係。',
        gameplayTitle: '玩法', controlsTitle: '按鍵操作',
        rules: '首格安全。數字代表相鄰八格中的地雷數，尺寸不超過 32×32 時都能靠推理翻開全部安全格，無需猜測。數字旁的旗數與數字相等時，點擊數字可連開其餘鄰格。',
        controls: '滑鼠左鍵翻開、右鍵插旗（可在設定中修改點擊行為或交換左右鍵）；按住左鍵或右鍵拖動可平移棋盤並自動取消點擊。點擊已翻開的數字可連開鄰格或高亮周圍未展開格。滾輪縮放棋盤，行動裝置支援雙指捏合縮放，雙擊放大、三擊縮小。',
        keyControls: 'WASD 或方向鍵移動棋盤視圖/格子，E 放大、Q 縮小，Enter 操作，H 查看推理，F 插旗，M 靜音。',
        modes: '在不超過 32×32 的棋盤上，普通模式按原雷區判定。專家模式首格後，只要存在符合已知數字與地雷總數的排法能讓目標格有雷，翻開它就會觸雷。插旗只是標記，連開也遵守同一規則。'
    },
    en: {
        title: 'Classic Minesweeper', intro: 'Read the numbers and uncover every safe tile.',
        hint: 'Hint', unflag: 'Remove incorrect flag',
        hintFirst: 'Mines are placed after your first click, avoiding that tile and its neighbors. Start anywhere.',
        hintStalled: 'The visible numbers, total mine count and nearby subsets do not give another move with these rules. A flag alone cannot prove a mine.',
        hintAt: 'row {r}, column {c}',
        hintMine: 'At {at}, the clue is {n} and exactly {n} neighbors are covered. Every one must be a mine.',
        hintSafe: 'At {at}, {hidden} neighbors are covered. All {n} required mines are accounted for, leaving {left} safe.',
        hintSubset: 'The {b} covered neighbors of {outer} include all {a} covered neighbors of {inner}. The extra {extra} tiles must contain {math} mines.',
        hintTotal: 'Collect tiles around clues that have exactly as many covered neighbors as required mines. Counting each tile once proves all {n} mines, so the rest are safe.',
        hintIsMine: 'Flag {at} as a mine.',
        hintIsSafe: 'It is safe to reveal {at}.',
        hintWrongFlag: 'The tile at {at} is safe. Remove its flag first.',
        normal: 'Normal', expert: 'Expert', dig: 'Reveal', flag: 'Flag', flags: 'Flags left', progress: 'Revealed',
        mine: 'Mine', closed: 'Covered', marked: 'Flagged', wrong: 'Wrong flag',
        ready: 'Start on any tile', playing: 'Find safe tiles', win: 'Board cleared!', loss: 'You hit a mine', guess: 'A guess hit a mine',
        normalRule: 'Your first move is safe. Numbers count adjacent mines. Right-click or use Flag to mark a tile.',
        expertRule: 'On boards up to 32×32, your first move is safe. After that, guesses turn into mines. Flags alone cannot prove a tile safe.',
        result: 'You uncovered every safe tile.', exploded: 'Red marks the mine you hit. Crosses show incorrect flags.',
        changed: 'The clues and mine total allowed a mine here, so Expert mode placed one on this tile.',
        sizes: ['Small', 'Medium', 'Large', 'XL', 'Giant'], size: 'Board size', setup: 'Board & difficulty', zoom: 'Zoom in', fit: 'Fit board',
        restart: 'Quick restart', customSize: 'Custom size (5–1000)',
        seedHelp: 'Entering a seed (with the same size and difficulty) automatically opens the fixed starting tile to reproduce the exact same board.',
        largeNote: 'Larger boards (up to 1000×1000) use random placement and may require guesses. Above 32×32 both modes use a fixed layout.',
        settings: 'Minesweeper settings', modeTitle: 'Game mode',
        tapAction: 'Click / tap action', tapHelp: 'Current mode: left-click {l}, right-click {r}',
        animations: 'Animations', animHelp: 'Play animations when revealing tiles, flagging, hitting a mine, or winning.',
        rating: 'Board stats', density: 'Mine density', mines: '{n} mines',
        benchmark: '3BV is the minimum number of clicks to clear a board without flags or chords. Count each connected opening once, then add each number no opening reveals. The value refers to the original layout and appears after the first move.',
        scale: 'Easy, Medium and Hard have about 12%, 16% and 20% mines. 3BV measures the work of clearing tiles. The reasoning needed depends on how clues interact.',
        gameplayTitle: 'Gameplay', controlsTitle: 'Controls',
        rules: 'Your first move is safe. Each number counts mines in the eight surrounding tiles, and every board up to 32×32 can be solved without guessing. Click a number with enough flags around it to reveal its remaining neighbors.',
        controls: 'Left-click to reveal, right-click to flag (customizable in Settings). Drag with either mouse button to pan the board and cancel the click. Clicking a revealed number chords or highlights covered neighbors. Scroll wheel zooms; pinch to zoom on touch screens, double-tap to zoom in and triple-tap to zoom out.',
        keyControls: 'WASD or arrow keys pan the board / move focus, E zooms in, Q zooms out, Enter acts, H explains a move, F flags, M mutes.',
        modes: 'On boards up to 32×32, Normal keeps the original layout. In Expert, after the first move, any tile that could contain a mine given the visible numbers and mine total will become one when you reveal it. Flags are only notes. The same rule applies to groups of tiles.'
    },
    ja: {
        title: 'マインスイーパー', intro: '数字を頼りに地雷の位置を推理し、安全なマスをすべて開こう。',
        hint: 'ヒント', unflag: '誤った旗を外す',
        hintFirst: '地雷は最初に開いたマスとその周囲を避けて配置されます。どのマスからでも始められます。',
        hintStalled: '見えている数字と地雷の総数、隣接範囲の包含関係からは次の手を確定できません。旗だけでは地雷の証明になりません。',
        hintAt: '{r} 行 {c} 列',
        hintMine: '{at} の数字は {n} で、周囲の未開放マスはちょうど {n} 個です。すべて地雷でなければ足りません。',
        hintSafe: '{at} の周囲の未開放マスは {hidden} 個です。必要な地雷 {n} 個はすべて確定したため、残る {left} マスは安全です。',
        hintSubset: '{outer} の周囲の未開放 {b} マスに、{inner} の周囲の未開放 {a} マスがすべて含まれます。差の {extra} マスには {math} 個の地雷があります。',
        hintTotal: '数字と周囲の未開放マス数が同じ場所を調べ、重複を除くと全 {n} 個の地雷が確定しました。ほかは安全です。',
        hintIsMine: 'したがって {at} は地雷です。旗を立てましょう。',
        hintIsSafe: 'したがって {at} は安全に開けます。',
        hintWrongFlag: '{at} は安全です。先に旗を外しましょう。',
        normal: '通常', expert: '上級', dig: '開く', flag: '旗', flags: '残りの旗', progress: '開いたマス',
        mine: '地雷', closed: '未開封', marked: '旗あり', wrong: '旗の間違い',
        ready: '好きなマスから開始', playing: '安全なマスを探そう', win: 'クリア！', loss: '地雷を踏みました', guess: '推測で地雷を踏みました',
        normalRule: '最初のマスは安全です。数字は周囲の地雷の数です。右クリックか旗ボタンで印を付けます。',
        expertRule: '32×32 以下では、最初のマスは安全です。その後、安全と断定できないマスを開くと地雷に変わります。旗だけでは証明できません。',
        result: '安全なマスをすべて開きました。', exploded: '赤は踏んだ地雷、× は間違った旗です。',
        changed: '数字と地雷の総数からこのマスに地雷がある可能性が残っていたため、地雷に変わりました。',
        sizes: ['小', '中', '大', '特大', '超特大'], size: '盤面サイズ', setup: '盤面と難易度', zoom: '拡大する', fit: '全体を表示',
        restart: 'すぐやり直す', customSize: 'カスタムサイズ（5–1000）',
        seedHelp: '同じシード（同じサイズ・難易度）を入力すると固定の開始マスを自動で開き、全く同じ盤面を再現します。',
        largeNote: '32×32 を超える盤面（最大 1000×1000）はランダム配置で、推測が必要な場合があります。どちらのモードでも地雷の位置は固定です。',
        settings: 'マインスイーパー設定', modeTitle: 'ゲームモード',
        tapAction: 'クリック・タップ操作', tapHelp: '現在のモード：左クリックで{l}、右クリックで{r}',
        animations: 'アニメーション', animHelp: 'マスを開く・旗を立てる・地雷を踏む・クリア時にアニメーションを再生します。',
        rating: '盤面の指標', density: '地雷の密度', mines: '地雷 {n} 個',
        benchmark: '3BV は旗や一括開きを使わずに全ての安全なマスを開くための理論上の最少クリック数です。つながった空白の領域を 1 回ずつ数え、自動で開かない数字のマスを加算します。最初の一手の後に元の盤面の値を表示します。',
        scale: '初級・中級・上級の地雷密度は約 12%、16%、20% です。3BV は操作量の目安で、推理の難しさは数字の組み合わせによって変わります。',
        gameplayTitle: '遊び方', controlsTitle: '操作方法',
        rules: '最初のマスは安全です。数字は周囲 8 マスの地雷の数で、32×32 以下の盤面は推理だけでクリアできます。周囲の旗の数が数字と一致したら、数字をクリックして残りの隣接マスを開けます。',
        controls: '左クリックで開き、右クリックで旗を立てます（設定で変更可能）。左または右ボタンでドラッグすると盤面を移動しクリックをキャンセルします。開いた数字をクリックすると周囲の未開封マスを強調表示・連開します。ホイールで拡大・縮小、モバイルはピンチのほか、ダブルタップで拡大、トリプルタップで縮小できます。',
        keyControls: 'WASD または矢印キーで移動、E で拡大、Q で縮小、Enter で操作、H でヒント、F で旗、M で消音します。',
        modes: '32×32 以下では、通常モードでは地雷の位置は固定です。上級では最初の一手の後、数字と地雷の総数から地雷の可能性が残るマスを開くと地雷になります。旗はメモです。まとめて開く場合も同じルールです。'
    }
};
function explainMineHint(hint, side, flagged, locale) {
    const h = mineText[locale];
    const format = (tpl, data) => tpl.replace(/\{(\w+)\}/g, (_, key) => String(data[key]));
    const at = (i) => format(h.hintAt, { r: 1 + Math.floor(i / side), c: i % side + 1 });
    const reason = hint.reason;
    const lines = [];
    if (reason.kind === 'subset') {
        const { inner, outer } = reason;
        const a = inner.hidden.length, b = outer.hidden.length;
        const math = `${outer.count} − ${inner.count} = ${outer.count - inner.count}`;
        lines.push(format(h.hintSubset, { outer: at(outer.index), inner: at(inner.index), a, b, extra: b - a, math }));
    }
    else if (reason.kind === 'total') {
        lines.push(format(h.hintTotal, { n: reason.proven }));
    }
    else {
        for (const source of reason.confirmed) {
            lines.push(format(h.hintMine, { at: at(source.index), n: source.count }));
        }
        const { index, hidden, count } = reason.clue;
        lines.push(format(hint.mine ? h.hintMine : h.hintSafe, {
            at: at(index), n: count, hidden: hidden.length, left: hidden.length - count,
        }));
    }
    lines.push(format(hint.mine ? h.hintIsMine : flagged ? h.hintWrongFlag : h.hintIsSafe, { at: at(hint.target) }));
    return lines;
}

// --- src/mines-ui.ts ---
"use strict";
function minesGame() {
    const key = 'mines.v1';
    const prefsKey = 'mines.prefs.v1';
    const root = get('#mines');
    const board = get('#mineBoard');
    const viewport = get('#mineWindow');
    const canvas = get('#mineCanvas');
    const ctx = canvas.getContext('2d');
    const timer = get('#mines time');
    const text = () => mineText[document.documentElement.lang];
    const saved = read(key);
    const savedPrefs = read(prefsKey);
    let tapFlag = isObject(savedPrefs)
        ? (typeof savedPrefs.tapFlag === 'boolean' ? savedPrefs.tapFlag : savedPrefs.swapButtons === true)
        : false;
    let animations = !isObject(savedPrefs) || savedPrefs.animations !== false;
    const savePrefs = () => save(prefsKey, { tapFlag, animations });
    const desktop = window.matchMedia('(min-width: 861px)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const defaultTile = 38;
    const defaultMarking = () => tapFlag;
    const restored = isObject(saved) && Mines.Game.restore(saved.game);
    const restoredConfig = !restored && isObject(saved) && isObject(saved.config)
        && (saved.config.mode === 'normal' || saved.config.mode === 'expert')
        && Mines.isValidSide(saved.config.side)
        && Mines.levels.includes(saved.config.level)
        ? saved.config
        : undefined;
    let game = restored
        || (restoredConfig ? Mines.create(restoredConfig.mode, restoredConfig.side, restoredConfig.level) : Mines.create('normal'));
    let elapsed = restored && typeof saved.elapsed === 'number' && Number.isFinite(saved.elapsed)
        ? Math.max(0, saved.elapsed) : 0;
    let last = performance.now();
    let paused = false;
    let restoringLarge = false;
    let largeSaveTimer = 0;
    let largeDbPromise;
    function openLargeDB() {
        if (largeDbPromise)
            return largeDbPromise;
        if (typeof indexedDB === 'undefined')
            return Promise.resolve(null);
        largeDbPromise = new Promise(resolve => {
            try {
                const req = indexedDB.open('mountain.games', 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains('saves'))
                        db.createObjectStore('saves');
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            }
            catch {
                resolve(null);
            }
        });
        return largeDbPromise;
    }
    function writeLargeDB(record) {
        void openLargeDB().then(db => {
            if (!db)
                return;
            try {
                const tx = db.transaction('saves', 'readwrite');
                const store = tx.objectStore('saves');
                if (record)
                    store.put(record, 'mines.large.v1');
                else
                    store.delete('mines.large.v1');
            }
            catch { /* ignore quota or private mode errors */ }
        });
    }
    function scheduleLargeSave(immediate = false) {
        if (largeSaveTimer) {
            clearTimeout(largeSaveTimer);
            largeSaveTimer = 0;
        }
        const flush = () => {
            if (game instanceof Mines.LargeGame && !game.over && (game.openCount || game.flagCount)) {
                writeLargeDB({ snapshot: game.snapshot(), elapsed });
            }
            else {
                writeLargeDB(null);
            }
        };
        if (immediate)
            flush();
        else
            largeSaveTimer = window.setTimeout(() => { largeSaveTimer = 0; flush(); }, 250);
    }
    if (restoredConfig && restoredConfig.side > Mines.maxNoGuessSide) {
        restoringLarge = true;
        void openLargeDB().then(db => {
            if (!db || !restoringLarge)
                return;
            try {
                const tx = db.transaction('saves', 'readonly');
                const req = tx.objectStore('saves').get('mines.large.v1');
                req.onsuccess = () => {
                    if (!restoringLarge || game.openCount || game.flagCount)
                        return;
                    restoringLarge = false;
                    const rec = req.result;
                    if (!isObject(rec))
                        return;
                    const loaded = Mines.LargeGame.restoreSnapshot(rec.snapshot);
                    if (!loaded || loaded.board.side !== restoredConfig.side ||
                        loaded.board.level !== restoredConfig.level || loaded.mode !== restoredConfig.mode)
                        return;
                    game = loaded;
                    elapsed = typeof rec.elapsed === 'number' && Number.isFinite(rec.elapsed) ? Math.max(0, rec.elapsed) : 0;
                    last = performance.now();
                    if (!root.hidden)
                        render();
                };
            }
            catch { /* ignore */ }
        });
    }
    let marking = defaultMarking();
    let zoom = 1;
    let targetZoom = 1;
    let zoomFrame = 0;
    let zoomLast = 0;
    let zoomX;
    let zoomY;
    let canvasFrame = 0;
    let redrawAll = true;
    let dirtyTiles = new Set();
    let palette;
    let overview;
    let hoverTile = -1;
    let showFocus = false;
    let tapTile = -1;
    let tapX = 0;
    let tapY = 0;
    let lastTouchX = 0;
    let lastTouchY = 0;
    let touchDragging = false;
    // Double tap zooms in; a third tap zooms back out from the same base zoom.
    const multiTapDelay = 300;
    const multiTapSlop = 24;
    const multiTapZoom = 2;
    let pendingTap = null;
    let tapChain = 0;
    let tapChainBaseZoom = 1;
    let tapChainTimer = 0;
    let lastTapAt = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let suppressClickUntil = 0;
    let suppressMouseUntil = 0;
    let downTile = -1;
    let downButton = -1;
    let downX = 0;
    let downY = 0;
    let dragX = 0;
    let dragY = 0;
    let dragging = false;
    // Keep the same board position under the viewport center across rotations.
    let centerX = 0.5;
    let centerY = 0.5;
    const dragThreshold = 12;
    // Momentum panning after a touch drag: velocity decays exponentially (1/s).
    const inertiaFriction = 4.2;
    const inertiaMinReleaseSpeed = 0.1; // px/ms
    const inertiaMinSpeed = 0.02; // px/ms
    const inertiaMaxSpeed = 3.5; // px/ms
    let inertiaFrame = 0;
    let inertiaLast = 0;
    let inertiaVx = 0;
    let inertiaVy = 0;
    let inertiaSamples = [];
    function baseBoardSize() {
        if (desktop.matches)
            return game.board.side * defaultTile;
        const available = Math.min(viewport.clientWidth || 320, viewport.clientHeight || 320);
        return Math.max(1, available - 24);
    }
    function boardPixelSize(z = zoom) {
        return baseBoardSize() * z;
    }
    function clampCamera() {
        const vpW = viewport.clientWidth;
        const vpH = viewport.clientHeight;
        const bw = boardPixelSize();
        if (!vpW || !vpH || !bw)
            return;
        const keepX = Math.min(72, bw * 0.3, vpW * 0.3);
        const keepY = Math.min(72, bw * 0.3, vpH * 0.3);
        const marginX = (vpW / 2 - keepX) / bw;
        const marginY = (vpH / 2 - keepY) / bw;
        centerX = Math.max(-marginX, Math.min(1 + marginX, centerX));
        centerY = Math.max(-marginY, Math.min(1 + marginY, centerY));
    }
    function panBy(dx, dy) {
        const size = boardPixelSize();
        centerX -= dx / size;
        centerY -= dy / size;
        clampCamera();
        scheduleCanvas();
    }
    function stopInertia() {
        inertiaSamples = [];
        inertiaVx = 0;
        inertiaVy = 0;
        if (inertiaFrame) {
            cancelAnimationFrame(inertiaFrame);
            inertiaFrame = 0;
        }
    }
    function addInertiaSample(x, y) {
        const now = performance.now();
        inertiaSamples.push({ x, y, t: now });
        while (inertiaSamples.length > 2 && now - inertiaSamples[0].t > 110)
            inertiaSamples.shift();
    }
    function releaseInertia() {
        const now = performance.now();
        const samples = inertiaSamples;
        inertiaSamples = [];
        if (!canAnimate() || samples.length < 2)
            return;
        const last = samples[samples.length - 1];
        if (now - last.t > 80)
            return; // The finger rested before lifting.
        while (samples.length > 1 && last.t - samples[0].t > 110)
            samples.shift();
        if (samples.length < 2)
            return;
        const first = samples[0];
        const dt = last.t - first.t;
        if (dt < 8)
            return;
        let vx = (last.x - first.x) / dt;
        let vy = (last.y - first.y) / dt;
        const speed = Math.hypot(vx, vy);
        if (speed < inertiaMinReleaseSpeed)
            return;
        if (speed > inertiaMaxSpeed) {
            vx *= inertiaMaxSpeed / speed;
            vy *= inertiaMaxSpeed / speed;
        }
        inertiaVx = vx;
        inertiaVy = vy;
        inertiaLast = now;
        inertiaFrame = requestAnimationFrame(stepInertia);
    }
    function stepInertia(now) {
        inertiaFrame = 0;
        if (paused || dialog.open) {
            inertiaVx = 0;
            inertiaVy = 0;
            return;
        }
        const dt = Math.min(0.05, Math.max(0, (now - inertiaLast) / 1000));
        inertiaLast = now;
        if (dt <= 0) {
            inertiaFrame = requestAnimationFrame(stepInertia);
            return;
        }
        const beforeX = centerX;
        const beforeY = centerY;
        const size = boardPixelSize();
        const decay = Math.exp(-inertiaFriction * dt);
        // Integral of v * exp(-friction * t) over this frame, in px.
        const travel = ((1 - decay) / inertiaFriction) * 1000;
        const dx = inertiaVx * travel;
        const dy = inertiaVy * travel;
        panBy(dx, dy);
        if (Math.abs((beforeX - centerX) * size - dx) > 0.01)
            inertiaVx = 0;
        if (Math.abs((beforeY - centerY) * size - dy) > 0.01)
            inertiaVy = 0;
        inertiaVx *= decay;
        inertiaVy *= decay;
        if (Math.hypot(inertiaVx, inertiaVy) < inertiaMinSpeed) {
            inertiaVx = 0;
            inertiaVy = 0;
            return;
        }
        inertiaFrame = requestAnimationFrame(stepInertia);
    }
    const animItems = new Map();
    let shakeStart = 0;
    let winStart = 0;
    let highlightCells = [];
    let highlightStart = 0;
    let detailVis = 1;
    let lastCanvasTime = performance.now();
    let focus = restored && typeof saved.focus === 'number' && saved.focus >= 0 && saved.focus < game.cellCount
        ? saved.focus : restored ? restored.open.values().next().value ?? 0 : 0;
    const resumable = () => !game.over && !!(game.openCount || game.flagCount);
    function persist(immediate = false) {
        // Leaving before IndexedDB responds must not replace the saved board
        // with the empty placeholder. A move or a new game supersedes the read.
        if (restoringLarge && !game.openCount && !game.flagCount)
            return;
        restoringLarge = false;
        if (game instanceof Mines.Game) {
            save(key, game.over ? { game: game.fresh(), elapsed: 0 } : { game, elapsed, focus });
        }
        else {
            const config = { mode: game.mode, side: game.board.side, level: game.board.level };
            save(key, { config, resumable: resumable() });
            scheduleLargeSave(immediate);
        }
    }
    let displayedSeconds = -1;
    function showTime() {
        const seconds = Math.floor(elapsed / 1000);
        if (seconds === displayedSeconds)
            return;
        displayedSeconds = seconds;
        timer.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    }
    function setPaused(next) {
        if (paused === next)
            return;
        tick();
        paused = next;
        last = performance.now();
        root.classList.toggle('paused', paused);
        button('minePause').setAttribute('aria-pressed', String(paused));
        label('minePause', paused ? t.resume : t.pause);
        if (paused) {
            stopPan();
            stopInertia();
            resetMouseState();
            cancelMultiTap();
        }
    }
    function tick() {
        const now = performance.now();
        if (game.openCount && !game.over && !paused && !root.hidden && !document.hidden && !dialog.open) {
            elapsed += now - last;
            showTime();
        }
        last = now;
    }
    window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', () => {
        last = performance.now();
        if (document.hidden)
            stopInertia();
        if (!root.hidden)
            persist(true);
    });
    window.addEventListener('pagehide', () => { if (!root.hidden)
        persist(true); });
    function canAnimate() {
        return animations && !reducedMotion.matches;
    }
    function move(i, flag) {
        if (game.over || paused || dialog.open || i < 0 || i >= game.cellCount)
            return;
        tick();
        focus = i;
        const animate = canAnimate();
        const wasOpen = game.isOpen(i);
        const before = game.openCount, flags = game.flagCount;
        if (flag && !wasOpen && game.openCount > 0)
            game.flag(i);
        else
            game.reveal(i);
        if (wasOpen && game.openCount === before && !game.over) {
            const { side } = game.board;
            const x = i % side, y = Math.floor(i / side);
            const around = [];
            for (let r = Math.max(0, y - 1); r <= Math.min(side - 1, y + 1); r++) {
                for (let c = Math.max(0, x - 1); c <= Math.min(side - 1, x + 1); c++) {
                    const j = r * side + c;
                    if (j !== i && !game.isOpen(j) && !game.isFlag(j))
                        around.push(j);
                }
            }
            if (around.length) {
                highlightCells = around;
                highlightStart = performance.now();
            }
        }
        const opened = game.openCount - before;
        if (!opened && game.flagCount === flags && !game.over) {
            scheduleTiles();
            return;
        }
        if (animate) {
            const now = performance.now();
            const { side } = game.board;
            const ox = i % side, oy = Math.floor(i / side);
            if (opened) {
                for (const cell of game.lastOpened) {
                    const dist = Math.hypot((cell % side) - ox, Math.floor(cell / side) - oy);
                    animItems.set(cell, { kind: 'reveal', start: now + Math.min(180, Math.round(dist * 16)), duration: 180 });
                }
            }
            else if (game.flagCount > flags) {
                animItems.set(i, { kind: 'flag', start: now, duration: 200 });
            }
            if (game.hit >= 0) {
                shakeStart = now;
                animItems.set(game.hit, { kind: 'hit', start: now, duration: 240 });
            }
            if (game.won)
                winStart = now;
        }
        if (game.hit >= 0)
            tone(135);
        else if (game.won) {
            tone(660);
            tone(880, .13);
        }
        else if (game.openCount !== before)
            tone(520);
        else if (game.flagCount !== flags)
            tone(360);
        // A large flood can exceed the bounded list of animated cells.
        if (game.over || opened > game.lastOpened.length) {
            overview = undefined;
            scheduleCanvas();
        }
        else {
            for (const cell of opened ? game.lastOpened : [i]) {
                dirtyTiles.add(cell);
                overview?.update(cell);
            }
            scheduleTiles();
        }
        if (!before || game.over)
            renderStatus();
        else if (game.flagCount !== flags)
            showRemaining();
        persist();
    }
    function tileAtPoint(clientX, clientY) {
        const vRect = viewport.getBoundingClientRect();
        const bw = boardPixelSize();
        if (!bw)
            return -1;
        const x = clientX - vRect.left - vRect.width / 2 + centerX * bw;
        const y = clientY - vRect.top - vRect.height / 2 + centerY * bw;
        if (x < 0 || x >= bw || y < 0 || y >= bw)
            return -1;
        const { side } = game.board;
        const col = Math.floor(x / (bw / side));
        const row = Math.floor(y / (bw / side));
        if (col < 0 || col >= side || row < 0 || row >= side)
            return -1;
        return row * side + col;
    }
    function tileIndex(event) {
        return tileAtPoint(event.clientX, event.clientY);
    }
    function resetMouseState() {
        dragging = false;
        downTile = downButton = -1;
        viewport.classList.remove('dragging');
    }
    viewport.oncontextmenu = event => event.preventDefault();
    document.addEventListener('contextmenu', event => {
        if (!root.hidden)
            event.preventDefault();
    });
    viewport.addEventListener('mousedown', event => {
        if (performance.now() < suppressMouseUntil)
            return;
        if (event.button !== 0 && event.button !== 2)
            return;
        if (paused) {
            setPaused(false);
            suppressClickUntil = performance.now() + 150;
            return;
        }
        stopInertia();
        downButton = event.button;
        downTile = tileIndex(event);
        downX = dragX = event.clientX;
        downY = dragY = event.clientY;
        dragging = false;
    });
    window.addEventListener('mousemove', event => {
        if (downButton >= 0) {
            const mask = downButton === 0 ? 1 : 2;
            if (!(event.buttons & mask)) {
                resetMouseState();
                return;
            }
            if (!dragging) {
                if (Math.hypot(event.clientX - downX, event.clientY - downY) < dragThreshold)
                    return;
                dragging = true;
                downTile = -1;
                viewport.classList.add('dragging');
            }
            panBy(event.clientX - dragX, event.clientY - dragY);
            dragX = event.clientX;
            dragY = event.clientY;
            return;
        }
    });
    viewport.addEventListener('mousemove', event => {
        if (downButton >= 0 || dialog.open || paused || game.over)
            return;
        const tile = tileIndex(event);
        const next = tile >= 0 && !game.isOpen(tile) ? tile : -1;
        if (next !== hoverTile) {
            hoverTile = next;
            scheduleTiles();
        }
    });
    viewport.addEventListener('mouseleave', () => {
        if (hoverTile !== -1) {
            hoverTile = -1;
            scheduleTiles();
        }
    });
    window.addEventListener('mouseup', event => {
        if (performance.now() < suppressMouseUntil)
            return;
        if (event.button !== downButton)
            return;
        const wasDragging = dragging;
        const pressedTile = downTile;
        const pressedButton = downButton;
        resetMouseState();
        if (wasDragging) {
            suppressClickUntil = performance.now() + 120;
            return;
        }
        if (pressedTile >= 0) {
            suppressClickUntil = performance.now() + 120;
            if (tileIndex(event) === pressedTile) {
                showFocus = false;
                move(pressedTile, pressedButton === 2 ? !tapFlag : marking);
            }
        }
    });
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
        const delta = { left: -1, right: 1, up: -game.board.side, down: game.board.side }[dir];
        focus = (focus + delta + game.cellCount) % game.cellCount;
        showFocus = true;
        scheduleTiles();
    }
    const keyToDir = {
        w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
        a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right'
    };
    document.addEventListener('keydown', event => {
        if (root.hidden || dialog.open || event.altKey || event.metaKey || event.ctrlKey || event.isComposing)
            return;
        if (event.target instanceof HTMLElement &&
            (event.target.isContentEditable || event.target.matches('input, textarea, select')))
            return;
        const key = event.key.toLowerCase();
        if (paused) {
            if (key === ' ' || key === 'enter' || key === 'escape') {
                event.preventDefault();
                setPaused(false);
            }
            return;
        }
        if (key === 'q') {
            event.preventDefault();
            applyZoom(targetZoom / 1.2);
            return;
        }
        if (key === 'e') {
            event.preventDefault();
            applyZoom(targetZoom * 1.2);
            return;
        }
        if (key === 'f') {
            event.preventDefault();
            move(focus, true);
            return;
        }
        if (key === 'h') {
            event.preventDefault();
            showHint();
            return;
        }
        if ((key === 'enter' || key === ' ') && showFocus && event.target === board) {
            event.preventDefault();
            move(focus, marking);
            return;
        }
        const dir = keyToDir[key];
        if (!dir)
            return;
        event.preventDefault();
        const bw = boardPixelSize();
        const canPan = bw > viewport.clientWidth + 1 || bw > viewport.clientHeight + 1;
        if (canPan) {
            stopInertia();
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
    window.addEventListener('blur', () => { resetMouseState(); stopPan(); stopInertia(); });
    function centerViewport() {
        centerX = centerY = 0.5;
    }
    function centerOnCell(i) {
        const { side } = game.board;
        centerX = (i % side + 0.5) / side;
        centerY = (Math.floor(i / side) + 0.5) / side;
    }
    function reset(mode, side = game.board.side, level = game.board.level, seed, autoOpen = false, startAt) {
        resetBoard(Mines.create(mode, side, level, seed), autoOpen, startAt);
    }
    function resetBoard(next, autoOpen = false, startAt) {
        closeModal();
        setPaused(false);
        restoringLarge = false;
        const leavingLarge = game instanceof Mines.LargeGame && next instanceof Mines.Game;
        game = next;
        if (leavingLarge)
            scheduleLargeSave(true);
        last = performance.now();
        elapsed = focus = 0;
        hoverTile = -1;
        showFocus = false;
        animItems.clear();
        highlightCells = [];
        highlightStart = 0;
        shakeStart = winStart = 0;
        marking = defaultMarking();
        stopZoom();
        stopInertia();
        cancelMultiTap();
        zoom = targetZoom = 1;
        let startCell = -1;
        if (startAt !== undefined && startAt >= 0 && startAt < game.cellCount) {
            game.reveal(startAt);
            startCell = startAt;
            focus = startCell;
        }
        else if (autoOpen) {
            startCell = Mines.openSeeded(game);
            focus = startCell;
        }
        persist(true);
        render();
        if (startCell >= 0)
            centerOnCell(startCell);
        else
            centerViewport();
        scheduleCanvas();
    }
    function start(mode) {
        if (!resumable())
            return reset(mode);
        modal(t.newGame + ' · ' + text()[mode]);
        paragraph(t.confirm);
        action(t.start, () => reset(mode));
        action(t.cancel, closeModal, false);
    }
    function describe(side, level) {
        const mines = Mines.mineCount(side, level);
        const density = (100 * mines / (side * side)).toFixed(1);
        return [side + '×' + side, text().mines.replace('{n}', String(mines)), text().density + ' ' + density + '%'].join(' · ');
    }
    function configure() {
        const m = text();
        let { side, level } = game.board;
        modal(m.setup);
        function options(title, values, select) {
            const group = document.createElement('fieldset');
            const legend = document.createElement('legend');
            legend.textContent = title;
            group.className = 'mine-options';
            group.append(legend);
            content.append(group);
            return values.map((value, i) => {
                const el = document.createElement('button');
                el.textContent = value;
                el.append(document.createElement('small'));
                el.onclick = () => { select(i); update(); };
                group.append(el);
                return el;
            });
        }
        const sizes = options(m.size, m.sizes, i => { side = Mines.sizes[i]; customInput.value = String(side); });
        const customRow = document.createElement('label');
        customRow.className = 'mine-custom-size';
        const customInput = document.createElement('input');
        customInput.type = 'number';
        customInput.min = String(Mines.minSide);
        customInput.max = String(Mines.maxSide);
        customInput.step = '1';
        customInput.inputMode = 'numeric';
        customInput.value = String(side);
        customInput.oninput = () => {
            const n = Math.floor(customInput.valueAsNumber);
            if (Number.isFinite(n) && n >= Mines.minSide && n <= Mines.maxSide) {
                side = n;
                update();
            }
        };
        customInput.onblur = () => {
            const n = Math.floor(customInput.valueAsNumber);
            side = Number.isFinite(n) ? Math.min(Mines.maxSide, Math.max(Mines.minSide, n)) : game.board.side;
            customInput.value = String(side);
            update();
        };
        customRow.append(m.customSize, customInput);
        content.append(customRow);
        const levels = options(t.difficulty, Mines.levels.map(l => t[l]), i => { level = Mines.levels[i]; });
        const summary = document.createElement('p');
        summary.className = 'mine-summary';
        summary.setAttribute('aria-live', 'polite');
        const largeNote = document.createElement('p');
        largeNote.className = 'mine-large-note';
        largeNote.textContent = m.largeNote;
        const currentSeed = document.createElement('div');
        currentSeed.className = 'current-seed';
        const seedCode = document.createElement('code');
        seedCode.textContent = game.seed;
        currentSeed.append(t.currentSeed + ': ', seedCode);
        const seedRow = document.createElement('div');
        seedRow.className = 'seed-row';
        const seedInput = document.createElement('input');
        seedInput.id = 'seed';
        seedInput.placeholder = t.seed;
        seedInput.autocomplete = 'off';
        seedInput.spellcheck = false;
        const shuffleBtn = document.createElement('button');
        shuffleBtn.type = 'button';
        shuffleBtn.textContent = t.shuffle;
        shuffleBtn.onclick = () => { seedInput.value = Mines.randomSeed(); };
        seedRow.append(seedInput, shuffleBtn);
        const seedHelp = document.createElement('p');
        seedHelp.id = 'seed-help';
        seedHelp.textContent = m.seedHelp;
        content.append(summary, largeNote, currentSeed, seedRow, seedHelp);
        function update() {
            sizes.forEach((el, i) => {
                const n = Mines.sizes[i];
                el.setAttribute('aria-pressed', String(n === side));
                el.querySelector('small').textContent = n + '×' + n;
            });
            levels.forEach((el, i) => {
                const l = Mines.levels[i];
                el.setAttribute('aria-pressed', String(l === level));
                el.querySelector('small').textContent = m.mines.replace('{n}', String(Mines.mineCount(side, l)));
            });
            summary.textContent = describe(side, level);
            largeNote.hidden = side <= Mines.maxNoGuessSide;
        }
        update();
        if (resumable())
            paragraph(t.confirm);
        action(t.start + ' · ' + m[game.mode], () => {
            const n = Math.floor(customInput.valueAsNumber);
            if (Number.isFinite(n))
                side = Math.min(Mines.maxSide, Math.max(Mines.minSide, n));
            const typedSeed = seedInput.value.trim();
            reset(game.mode, side, level, typedSeed || undefined, !!typedSeed);
        });
    }
    button('mineInfo').onclick = () => {
        const m = text();
        const { side, level, total } = game.board;
        const rows = [
            [m.modeTitle, m[game.mode]], [m.size, side + '×' + side], [t.difficulty, t[level]],
            [m.density, (100 * total / game.cellCount).toFixed(1) + '%'],
            [m.progress, game.openCount + ' / ' + (game.cellCount - total)],
        ];
        if (game.benchmark)
            rows.push(['3BV', game.benchmark]);
        showBoardDetails(rows, game.seed, marking ? m.flag : m.dig, marking ? m.dig : m.flag, button('mineRestart'));
        if (portrait.matches)
            action(t.newGame, configure);
    };
    button('mineSetup').onclick = () => {
        if (portrait.matches)
            button('mineInfo').click();
        else
            configure();
    };
    button('mineNew').onclick = configure;
    function showHint() {
        if (dialog.open || game.over)
            return;
        if (paused)
            setPaused(false);
        tick();
        cancelMultiTap();
        const m = text();
        modal(m.hint);
        if (!game.openCount)
            return paragraph(m.hintFirst);
        const hint = Mines.findHint(game);
        if (!hint)
            return paragraph(m.hintStalled);
        const flagged = game.isFlag(hint.target);
        const { side } = game.board;
        explainMineHint(hint, side, flagged, document.documentElement.lang).forEach(paragraph);
        action(hint.mine ? m.flag : flagged ? m.unflag : m.dig, () => {
            closeModal();
            stopInertia();
            stopZoom();
            showFocus = true;
            // Keep a hinted tile visible on zoomed boards and on large touch layouts.
            if (boardPixelSize() / side < 16)
                zoom = targetZoom = Math.min(maxZoom(), 22 * side / baseBoardSize());
            if (boardPixelSize() > Math.min(viewport.clientWidth, viewport.clientHeight))
                centerOnCell(hint.target);
            else
                centerViewport();
            scheduleCanvas();
            move(hint.target, hint.mine || flagged);
        });
        action(t.cancel, closeModal, false);
    }
    button('mineHint').onclick = showHint;
    button('mineRestart').onclick = () => {
        if (!portrait.matches)
            return reset(game.mode);
        game.restart();
        resetBoard(game);
    };
    button('mineFloatRestart').onclick = () => reset(game.mode);
    function minZoom() {
        if (!desktop.matches)
            return 1;
        const fit = Math.min(viewport.clientWidth || 320, viewport.clientHeight || 320) / (game.board.side * defaultTile);
        return Math.min(1, Math.max(game.board.side > Mines.maxNoGuessSide ? 0.12 : 0.35, fit));
    }
    function maxZoom() {
        if (desktop.matches)
            return 3;
        return Math.min(game.board.side > Mines.maxNoGuessSide ? 80 : 6, Math.max(3, (game.board.side * 48) / baseBoardSize()));
    }
    function stopZoom() {
        if (zoomFrame) {
            cancelAnimationFrame(zoomFrame);
            zoomFrame = 0;
        }
    }
    function setZoomImmediate(next, clientX, clientY) {
        if (Math.abs(next - zoom) < 0.0005 && (next === 1) === (zoom === 1))
            return;
        const vpW = viewport.clientWidth;
        const vpH = viewport.clientHeight;
        if (!vpW || !vpH) {
            zoom = next;
            return;
        }
        const vRect = viewport.getBoundingClientRect();
        const dx = clientX === undefined ? 0 : clientX - vRect.left - vpW / 2;
        const dy = clientY === undefined ? 0 : clientY - vRect.top - vpH / 2;
        const delta = 1 / boardPixelSize(zoom) - 1 / boardPixelSize(next);
        centerX += dx * delta;
        centerY += dy * delta;
        zoom = next;
        clampCamera();
        scheduleCanvas();
    }
    function stepZoom(now) {
        const dt = Math.min(0.05, (now - zoomLast) / 1000);
        zoomLast = now;
        const diff = targetZoom - zoom;
        if (Math.abs(diff) < 0.002 || !animations || root.hidden) {
            setZoomImmediate(targetZoom, zoomX, zoomY);
            zoomFrame = 0;
            return;
        }
        setZoomImmediate(zoom + diff * (1 - Math.exp(-18 * dt)), zoomX, zoomY);
        zoomFrame = requestAnimationFrame(stepZoom);
    }
    function applyZoom(next, clientX, clientY, immediate = false) {
        stopInertia();
        const low = minZoom();
        const clamped = Math.min(maxZoom(), Math.max(low, next));
        const target = Math.abs(clamped - 1) < 0.02 ? 1 : clamped;
        targetZoom = target;
        zoomX = clientX;
        zoomY = clientY;
        if (immediate || !canAnimate()) {
            stopZoom();
            setZoomImmediate(target, clientX, clientY);
            return;
        }
        if (!zoomFrame) {
            zoomLast = performance.now();
            zoomFrame = requestAnimationFrame(stepZoom);
        }
    }
    function clearPendingTap() {
        if (!pendingTap)
            return;
        clearTimeout(pendingTap.timer);
        pendingTap = null;
    }
    function flushPendingTap() {
        if (!pendingTap)
            return;
        const tap = pendingTap;
        clearTimeout(tap.timer);
        pendingTap = null;
        showFocus = false;
        move(tap.tile, tap.flag);
    }
    function resetTapChain() {
        if (tapChainTimer) {
            clearTimeout(tapChainTimer);
            tapChainTimer = 0;
        }
        tapChain = 0;
    }
    function settlePendingTap() {
        flushPendingTap();
        resetTapChain();
    }
    function cancelMultiTap() {
        clearPendingTap();
        resetTapChain();
    }
    function armTapChain() {
        if (tapChainTimer)
            clearTimeout(tapChainTimer);
        tapChainTimer = window.setTimeout(() => { tapChainTimer = 0; tapChain = 0; }, multiTapDelay);
    }
    function queueTap(tile, x, y) {
        const now = performance.now();
        const chained = tapChain > 0 && now - lastTapAt <= multiTapDelay &&
            Math.hypot(x - lastTapX, y - lastTapY) <= multiTapSlop;
        if (chained && tapChain === 1 && pendingTap) {
            clearPendingTap();
            tapChain = 2;
            lastTapAt = now;
            lastTapX = x;
            lastTapY = y;
            applyZoom(tapChainBaseZoom * multiTapZoom, x, y);
            armTapChain();
            return;
        }
        if (chained && tapChain === 2) {
            resetTapChain();
            lastTapAt = now;
            lastTapX = x;
            lastTapY = y;
            applyZoom(tapChainBaseZoom / multiTapZoom, x, y);
            return;
        }
        settlePendingTap();
        tapChain = 1;
        tapChainBaseZoom = targetZoom;
        lastTapAt = now;
        lastTapX = x;
        lastTapY = y;
        const flag = marking;
        const timer = window.setTimeout(() => {
            if (!pendingTap || pendingTap.timer !== timer)
                return;
            pendingTap = null;
            tapChain = 0;
            showFocus = false;
            move(tile, flag);
        }, multiTapDelay);
        pendingTap = { tile, flag, x, y, timer };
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
        applyZoom(targetZoom * factor, event.clientX, event.clientY);
    }, { passive: false });
    let pinchIds = [];
    let pinchDist = 0;
    let pinchZoom = 1;
    let pinchMidX = 0;
    let pinchMidY = 0;
    const touchDist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const touchMidX = (a, b) => (a.clientX + b.clientX) / 2;
    const touchMidY = (a, b) => (a.clientY + b.clientY) / 2;
    function trackedPinchTouches(touches) {
        const first = pinchIds[0];
        const second = pinchIds[1];
        let a;
        let b;
        for (let i = 0; i < touches.length; i++) {
            const touch = touches[i];
            if (touch.identifier === first)
                a = touch;
            else if (touch.identifier === second)
                b = touch;
        }
        return a && b ? [a, b] : undefined;
    }
    function startPinch(touches) {
        const t0 = touches[0], t1 = touches[1];
        stopZoom();
        stopInertia();
        settlePendingTap();
        tapTile = -1;
        touchDragging = false;
        pinchIds = [t0.identifier, t1.identifier];
        pinchDist = touchDist(t0, t1);
        pinchZoom = zoom;
        pinchMidX = touchMidX(t0, t1);
        pinchMidY = touchMidY(t0, t1);
    }
    function stopPinch(remaining) {
        pinchIds = [];
        pinchDist = 0;
        if (!remaining)
            return;
        // The remaining finger is not the one the touch began with, so rebase
        // panning on its current position instead of a stale one.
        tapTile = -1;
        touchDragging = false;
        tapX = lastTouchX = remaining.clientX;
        tapY = lastTouchY = remaining.clientY;
        suppressClickUntil = performance.now() + 300;
    }
    onBoardHold(viewport, () => {
        const i = tapTile;
        tapTile = -1;
        if (i < 0 || (!marking && (!game.openCount || game.isOpen(i))))
            return;
        showFocus = false;
        move(i, !marking);
    });
    viewport.addEventListener('touchstart', event => {
        suppressMouseUntil = performance.now() + 600;
        if (paused) {
            setPaused(false);
            suppressClickUntil = performance.now() + 200;
            return;
        }
        if (event.touches.length >= 2) {
            startPinch(event.touches);
        }
        else if (event.touches.length === 1) {
            const t0 = event.touches[0];
            const stoppedInertia = inertiaFrame !== 0;
            if (stoppedInertia) {
                // A press that catches the gliding board only stops it; it must not
                // flag, reveal, long-press or count as one of the multi-taps.
                stopInertia();
                cancelMultiTap();
            }
            if (pendingTap && (performance.now() - lastTapAt > multiTapDelay ||
                Math.hypot(t0.clientX - pendingTap.x, t0.clientY - pendingTap.y) > multiTapSlop)) {
                settlePendingTap();
            }
            inertiaSamples = [];
            tapTile = stoppedInertia ? -1 : tileAtPoint(t0.clientX, t0.clientY);
            tapX = lastTouchX = t0.clientX;
            tapY = lastTouchY = t0.clientY;
            touchDragging = false;
        }
    }, { passive: true });
    viewport.addEventListener('touchmove', event => {
        if (event.touches.length >= 2) {
            let pair = trackedPinchTouches(event.touches);
            if (!pair) {
                startPinch(event.touches);
                pair = trackedPinchTouches(event.touches);
            }
            if (!pair)
                return;
            event.preventDefault();
            const [t0, t1] = pair;
            const dist = touchDist(t0, t1);
            const midX = touchMidX(t0, t1);
            const midY = touchMidY(t0, t1);
            panBy(midX - pinchMidX, midY - pinchMidY);
            pinchMidX = midX;
            pinchMidY = midY;
            if (pinchDist > 0)
                applyZoom(pinchZoom * (dist / pinchDist), midX, midY, true);
            else {
                pinchDist = dist;
                pinchZoom = zoom;
            }
            suppressClickUntil = performance.now() + 300;
        }
        else if (event.touches.length === 1) {
            const t0 = event.touches[0];
            if (!touchDragging && Math.hypot(t0.clientX - tapX, t0.clientY - tapY) > dragThreshold) {
                touchDragging = true;
                tapTile = -1;
                settlePendingTap();
            }
            if (touchDragging) {
                event.preventDefault();
                panBy(t0.clientX - lastTouchX, t0.clientY - lastTouchY);
                addInertiaSample(t0.clientX, t0.clientY);
            }
            lastTouchX = t0.clientX;
            lastTouchY = t0.clientY;
        }
    }, { passive: false });
    viewport.addEventListener('touchend', event => {
        if (pinchIds.length) {
            if (event.touches.length >= 2)
                startPinch(event.touches);
            else
                stopPinch(event.touches[0]);
            return;
        }
        if (event.touches.length === 0) {
            const i = tapTile;
            const wasDrag = touchDragging;
            tapTile = -1;
            touchDragging = false;
            if (wasDrag)
                releaseInertia();
            else if (i >= 0 && performance.now() >= suppressClickUntil) {
                queueTap(i, tapX, tapY);
            }
        }
    }, { passive: true });
    viewport.addEventListener('touchcancel', () => {
        pinchIds = [];
        pinchDist = 0;
        tapTile = -1;
        touchDragging = false;
        stopInertia();
        settlePendingTap();
    }, { passive: true });
    new ResizeObserver(() => {
        if (root.hidden)
            return;
        stopZoom();
        zoom = targetZoom = Math.max(minZoom(), Math.min(maxZoom(), zoom));
        clampCamera();
        scheduleCanvas();
    }).observe(viewport);
    new MutationObserver(() => {
        palette = overview = undefined;
        scheduleCanvas();
    }).observe(document.body, { attributes: true, attributeFilter: ['style', 'data-mode'] });
    function scheduleCanvas() {
        redrawAll = true;
        scheduleTiles();
    }
    function scheduleTiles() {
        if (canvasFrame || root.hidden)
            return;
        canvasFrame = requestAnimationFrame(now => {
            canvasFrame = 0;
            drawCanvas(now);
        });
    }
    function fillRounded(c, x, y, w, h, r) {
        if (r <= 0.5) {
            c.fillRect(x, y, w, h);
            return;
        }
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
    }
    function readPalette() {
        const style = getComputedStyle(document.body);
        const cMatch = style.getPropertyValue('--match').trim() || '#c2e7d4';
        const cSelected = style.getPropertyValue('--selected').trim() || '#99dbbe';
        const cSurface = style.getPropertyValue('--surface').trim() || '#fffffc';
        const cLine = style.getPropertyValue('--line').trim() || '#acc2b9';
        const cPink = style.getPropertyValue('--pink').trim() || '#ffe4db';
        const cRed = style.getPropertyValue('--red').trim() || '#d14e4a';
        const cAccent = style.getPropertyValue('--accent').trim() || '#18765f';
        const cInk = style.getPropertyValue('--ink').trim() || '#1a3934';
        const dark = document.body.dataset.mode === 'dark';
        const numColors = dark
            ? ['', '#91caff', '#92edc3', '#ffa591', '#d8b6ff', '#ffbed4', '#7beaf5', cInk, cInk]
            : ['', '#2866bd', '#137750', '#c14730', '#7351b5', '#973750', '#04748b', cInk, cInk];
        return { cMatch, cSelected, cSurface, cLine, cPink, cRed, cAccent, cInk, numColors };
    }
    // At this scale there are no gaps or glyphs. Keep one pixel per tile so
    // moving the camera doesn't replay up to a million canvas commands.
    function createOverview({ cMatch, cSurface, cPink, numColors }) {
        const { side } = game.board;
        const bitmap = new OffscreenCanvas(side, side);
        const context = bitmap.getContext('2d');
        const color = (css) => ({
            css, pixel: new Uint32Array(Uint8Array.of(...hexToRgb(css), 255).buffer)[0],
        });
        const covered = color(cMatch), surface = color(cSurface);
        const flag = color(mixHex(cMatch, '#f76145', 0.42));
        const flaggedMine = color(mixHex(cSurface, '#f76145', 0.42));
        const wrong = color(cPink), hit = color('#e45a45');
        const numbers = numColors.map(c => c ? color(mixHex(cSurface, c, 0.45)) : surface);
        function at(i) {
            if (game.isOpen(i))
                return numbers[game.clue(i)];
            if (game.hit >= 0) {
                if (i === game.hit)
                    return hit;
                if (game.isMine(i))
                    return game.isFlag(i) ? flaggedMine : surface;
                return game.isFlag(i) ? wrong : covered;
            }
            return game.isFlag(i) ? flag : covered;
        }
        function update(i) {
            context.fillStyle = at(i).css;
            context.fillRect(i % side, Math.floor(i / side), 1, 1);
        }
        if (!game.over && !game.flagCount && game.openCount === game.lastOpened.length) {
            context.fillStyle = cMatch;
            context.fillRect(0, 0, side, side);
            for (const i of game.lastOpened)
                update(i);
        }
        else {
            const image = context.createImageData(side, side);
            const pixels = new Uint32Array(image.data.buffer);
            for (let i = 0; i < pixels.length; i++)
                pixels[i] = at(i).pixel;
            context.putImageData(image, 0, 0);
        }
        return { bitmap, update };
    }
    function drawCanvas(now = performance.now()) {
        if (!ctx || root.hidden)
            return;
        const w = viewport.clientWidth;
        const h = viewport.clientHeight;
        if (!w || !h)
            return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
            canvas.width = pw;
            canvas.height = ph;
            redrawAll = true;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const { side } = game.board;
        const bw = boardPixelSize();
        if (!bw)
            return;
        const animate = canAnimate();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastCanvasTime) / 1000));
        lastCanvasTime = now;
        let shakeOffset = 0;
        let needsMore = false;
        if (animate && shakeStart > 0) {
            const tShake = (now - shakeStart) / 280;
            if (tShake < 1) {
                shakeOffset = Math.sin(tShake * Math.PI * 5) * (1 - tShake) * 6;
                needsMore = true;
            }
            else
                shakeStart = 0;
        }
        else
            shakeStart = 0;
        const winElapsed = animate && winStart > 0 ? now - winStart : -1;
        if (winElapsed >= 0 && winElapsed < 650)
            needsMore = true;
        else
            winStart = 0;
        let highlightAlpha = 0;
        if (highlightStart > 0 && highlightCells.length) {
            const dur = animate ? 160 : 100;
            const p = (now - highlightStart) / dur;
            if (p < 1) {
                highlightAlpha = animate ? Math.sin(p * Math.PI) : 0.7;
                needsMore = true;
            }
            else {
                highlightStart = 0;
                highlightCells = [];
            }
        }
        const pitch = bw / side;
        const compact = pitch <= 9;
        const previousDetail = detailVis;
        const rawDetail = compact ? 0 : pitch >= 15 ? 1 : (pitch - 9) / 6;
        const targetDetail = rawDetail * rawDetail * (3 - 2 * rawDetail);
        if (!animate || compact) {
            detailVis = targetDetail;
        }
        else if (Math.abs(targetDetail - detailVis) > 0.004) {
            detailVis += (targetDetail - detailVis) * (1 - Math.exp(-16 * dt));
            needsMore = true;
        }
        else {
            detailVis = targetDetail;
        }
        const ox = w / 2 - centerX * bw + shakeOffset;
        const oy = h / 2 - centerY * bw;
        const colors = palette ??= readPalette();
        const { cMatch, cSelected, cSurface, cLine, cPink, cRed, cAccent, cInk, numColors } = colors;
        const gap = pitch >= 10 ? 1 : 0;
        const radius = pitch >= 14 ? Math.min(4, pitch * 0.09) : 0;
        const lost = game.hit >= 0;
        for (const [k, item] of animItems) {
            if (!animate || now >= item.start + item.duration)
                animItems.delete(k);
        }
        if (animItems.size > 0)
            needsMore = true;
        // Include both frames' effects so the last frame erases expired animations,
        // the previous cursor position and highlights that have just disappeared.
        const effects = new Set(animItems.keys());
        if (hoverTile >= 0 && !game.over && !game.isOpen(hoverTile))
            effects.add(hoverTile);
        if (showFocus)
            effects.add(focus);
        for (const i of highlightCells)
            effects.add(i);
        const changed = dirtyTiles;
        dirtyTiles = effects;
        const size = pitch - gap;
        const drawCell = (r, c) => {
            const i = r * side + c;
            const y = oy + r * pitch;
            const x = ox + c * pitch;
            const open = game.isOpen(i);
            const flag = game.isFlag(i);
            const mine = lost && game.isMine(i);
            const wrong = lost && flag && !mine;
            const n = open && !mine ? game.clue(i) : 0;
            const cx = x + size / 2, cy = y + size / 2;
            const anim = animate ? animItems.get(i) : undefined;
            let tileScale = 1, tileAlpha = 1, iconScale = 1;
            if (anim) {
                const p = Math.min(1, Math.max(0, (now - anim.start) / anim.duration));
                if (anim.kind === 'reveal') {
                    if (now < anim.start) {
                        // Still waiting for wave delay: draw covered tile before popping open.
                        ctx.fillStyle = cMatch;
                        fillRounded(ctx, x, y, size, size, radius);
                        return;
                    }
                    const ease = 1 - Math.pow(1 - p, 3);
                    tileScale = 0.84 + 0.16 * ease;
                    tileAlpha = 0.4 + 0.6 * ease;
                }
                else if (anim.kind === 'flag') {
                    iconScale = p < 0.65 ? 0.35 + (p / 0.65) * 0.8 : 1.15 - ((p - 0.65) / 0.35) * 0.15;
                }
                else if (anim.kind === 'hit') {
                    tileScale = p < 0.45 ? 0.84 + (p / 0.45) * 0.24 : 1.08 - ((p - 0.45) / 0.55) * 0.08;
                }
            }
            if (winElapsed >= 0 && flag) {
                const delay = Math.min(260, (r + c) * 12);
                const p = (winElapsed - delay) / 340;
                if (p > 0 && p < 1)
                    iconScale = 1 + Math.sin(p * Math.PI) * 0.18;
            }
            const isCovered = !open && !mine && !wrong;
            if (tileScale !== 1 || tileAlpha !== 1) {
                ctx.save();
                ctx.globalAlpha = tileAlpha;
                ctx.translate(cx, cy);
                ctx.scale(tileScale, tileScale);
                ctx.translate(-cx, -cy);
            }
            if (i === game.hit)
                ctx.fillStyle = '#e45a45';
            else if (wrong)
                ctx.fillStyle = cPink;
            else if (open || mine)
                ctx.fillStyle = cSurface;
            else
                ctx.fillStyle = i === hoverTile && !game.over ? cSelected : cMatch;
            fillRounded(ctx, x, y, size, size, isCovered ? radius : 0);
            if (flag && !wrong && detailVis < 0.999) {
                ctx.save();
                ctx.globalAlpha = tileAlpha * (1 - detailVis) * 0.42;
                ctx.fillStyle = '#f76145';
                fillRounded(ctx, x, y, size, size, radius);
                ctx.restore();
            }
            else if (n && detailVis < 0.999) {
                ctx.save();
                ctx.globalAlpha = tileAlpha * (1 - detailVis) * 0.45;
                ctx.fillStyle = numColors[n] || cInk;
                ctx.fillRect(x, y, size, size);
                ctx.restore();
            }
            if (detailVis > 0.01 && (wrong || flag || mine || n)) {
                const dScale = iconScale * (0.68 + 0.32 * detailVis);
                const needTransform = dScale !== 1 || detailVis < 0.999;
                if (needTransform) {
                    ctx.save();
                    ctx.globalAlpha = tileAlpha * detailVis;
                    if (dScale !== 1) {
                        ctx.translate(cx, cy);
                        ctx.scale(dScale, dScale);
                        ctx.translate(-cx, -cy);
                    }
                }
                if (wrong) {
                    const s = size * 0.24;
                    ctx.strokeStyle = cRed;
                    ctx.lineWidth = Math.max(1.5, size * 0.08);
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(cx - s, cy - s);
                    ctx.lineTo(cx + s, cy + s);
                    ctx.moveTo(cx + s, cy - s);
                    ctx.lineTo(cx - s, cy + s);
                    ctx.stroke();
                }
                else if (flag) {
                    const s = size * 0.28;
                    ctx.strokeStyle = cInk;
                    ctx.lineWidth = Math.max(1.5, size * 0.08);
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(cx - s * 0.2, cy + s);
                    ctx.lineTo(cx - s * 0.2, cy - s);
                    ctx.moveTo(cx - s * 0.85, cy + s);
                    ctx.lineTo(cx + s * 0.85, cy + s);
                    ctx.stroke();
                    ctx.fillStyle = '#f76145';
                    ctx.beginPath();
                    ctx.moveTo(cx - s * 0.1, cy - s);
                    ctx.lineTo(cx + s, cy - s * 0.42);
                    ctx.lineTo(cx - s * 0.1, cy + s * 0.16);
                    ctx.closePath();
                    ctx.fill();
                }
                else if (mine) {
                    const mColor = i === game.hit ? '#ffffff' : cInk;
                    const mr = size * 0.22;
                    const spike = size * 0.32;
                    ctx.strokeStyle = mColor;
                    ctx.lineWidth = Math.max(1.4, size * 0.075);
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(cx - spike, cy);
                    ctx.lineTo(cx + spike, cy);
                    ctx.moveTo(cx, cy - spike);
                    ctx.lineTo(cx, cy + spike);
                    const ds = spike * 0.72;
                    ctx.moveTo(cx - ds, cy - ds);
                    ctx.lineTo(cx + ds, cy + ds);
                    ctx.moveTo(cx + ds, cy - ds);
                    ctx.lineTo(cx - ds, cy + ds);
                    ctx.stroke();
                    ctx.fillStyle = mColor;
                    ctx.beginPath();
                    ctx.arc(cx, cy, mr, 0, Math.PI * 2);
                    ctx.fill();
                    if (size >= 16) {
                        ctx.fillStyle = i === game.hit ? '#e45a45' : cSurface;
                        ctx.beginPath();
                        ctx.arc(cx - mr * 0.35, cy - mr * 0.35, mr * 0.24, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                else if (n) {
                    ctx.fillStyle = numColors[n] || cInk;
                    ctx.fillText(String(n), cx, cy + size * 0.03);
                }
                if (needTransform)
                    ctx.restore();
            }
            if (tileScale !== 1 || tileAlpha !== 1)
                ctx.restore();
            if (highlightAlpha > 0 && highlightCells.includes(i) && isCovered) {
                ctx.save();
                ctx.globalAlpha = 0.28 * highlightAlpha;
                ctx.fillStyle = cAccent;
                fillRounded(ctx, x, y, size, size, radius);
                ctx.globalAlpha = 0.85 * highlightAlpha;
                ctx.strokeStyle = cAccent;
                ctx.lineWidth = Math.max(1.5, Math.min(2.5, size * 0.07));
                if (radius > 0.5) {
                    ctx.beginPath();
                    ctx.roundRect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, size - 2), Math.max(0, radius - 0.5));
                    ctx.stroke();
                }
                else {
                    ctx.strokeRect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, size - 2));
                }
                ctx.restore();
            }
            if (showFocus && i === focus) {
                ctx.strokeStyle = cAccent;
                ctx.lineWidth = 2;
                ctx.strokeRect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, size - 2));
            }
        };
        if (compact) {
            overview ??= createOverview(colors);
            ctx.clearRect(0, 0, w, h);
            ctx.imageSmoothingEnabled = pitch * dpr < 1;
            ctx.drawImage(overview.bitmap, ox, oy, bw, bw);
            for (const i of effects)
                drawCell(Math.floor(i / side), i % side);
        }
        else {
            let c0 = Math.max(0, Math.floor(-ox / pitch));
            let c1 = Math.min(side - 1, Math.ceil((w - ox) / pitch));
            let r0 = Math.max(0, Math.floor(-oy / pitch));
            let r1 = Math.min(side - 1, Math.ceil((h - oy) / pitch));
            const partial = !redrawAll && !game.over && previousDetail === detailVis && gap * dpr >= 1;
            if (partial) {
                for (const i of effects)
                    changed.add(i);
                if (!changed.size)
                    return;
                let left = side, top = side, right = 0, bottom = 0;
                for (const i of changed) {
                    const c = i % side, r = Math.floor(i / side);
                    left = Math.min(left, c);
                    top = Math.min(top, r);
                    right = Math.max(right, c + 1);
                    bottom = Math.max(bottom, r + 1);
                }
                // Snap the clip to device pixels in the gutters around the cells,
                // including a neighbor on each side for outlines and antialiasing.
                c0 = Math.max(c0, left - 1);
                c1 = Math.min(c1, right);
                r0 = Math.max(r0, top - 1);
                r1 = Math.min(r1, bottom);
                const x = Math.floor((ox + (left - 1) * pitch) * dpr);
                const y = Math.floor((oy + (top - 1) * pitch) * dpr);
                const x2 = Math.ceil((ox + right * pitch + size) * dpr);
                const y2 = Math.ceil((oy + bottom * pitch + size) * dpr);
                ctx.save();
                ctx.resetTransform();
                ctx.beginPath();
                ctx.rect(x, y, x2 - x, y2 - y);
                ctx.clip();
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            }
            ctx.clearRect(0, 0, w, h);
            const bx = Math.max(0, ox), by = Math.max(0, oy);
            const bx2 = Math.min(w, ox + bw), by2 = Math.min(h, oy + bw);
            if (bx2 > bx && by2 > by) {
                ctx.fillStyle = cLine;
                ctx.globalAlpha = 0.55;
                ctx.fillRect(bx, by, bx2 - bx, by2 - by);
                ctx.globalAlpha = 1;
            }
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const fontSize = Math.max(7, Math.floor(pitch * 0.52));
            ctx.font = '700 ' + fontSize + 'px "Segoe UI",system-ui,sans-serif';
            for (let r = r0; r <= r1; r++) {
                for (let c = c0; c <= c1; c++)
                    drawCell(r, c);
            }
            if (partial)
                ctx.restore();
        }
        redrawAll = false;
        if (needsMore)
            scheduleTiles();
    }
    function renderSettings(container) {
        const m = text();
        const box = document.createElement('div');
        box.className = 'mine-pref';
        const modeHeading = document.createElement('div');
        modeHeading.className = 'mine-pref-title';
        modeHeading.textContent = m.modeTitle;
        const modeGroup = document.createElement('div');
        modeGroup.className = 'record-filter';
        const normalBtn = document.createElement('button');
        const expertBtn = document.createElement('button');
        normalBtn.textContent = m.normal;
        expertBtn.textContent = m.expert;
        function syncMode() {
            normalBtn.setAttribute('aria-pressed', String(game.mode === 'normal'));
            expertBtn.setAttribute('aria-pressed', String(game.mode === 'expert'));
        }
        normalBtn.onclick = () => { if (game.mode !== 'normal')
            start('normal'); };
        expertBtn.onclick = () => { if (game.mode !== 'expert')
            start('expert'); };
        syncMode();
        modeGroup.append(normalBtn, expertBtn);
        const modeDivider = document.createElement('hr');
        modeDivider.className = 'settings-divider';
        box.append(modeHeading, modeGroup, modeDivider);
        if (game.board.side > Mines.maxNoGuessSide) {
            const note = document.createElement('small');
            note.textContent = m.largeNote;
            box.append(note);
        }
        const heading = document.createElement('div');
        heading.className = 'mine-pref-title';
        heading.textContent = m.tapAction;
        const group = document.createElement('div');
        group.className = 'record-filter';
        const digBtn = document.createElement('button');
        const flagBtn = document.createElement('button');
        digBtn.textContent = m.dig;
        flagBtn.textContent = m.flag;
        const tapHelp = document.createElement('small');
        function sync() {
            digBtn.setAttribute('aria-pressed', String(!tapFlag));
            flagBtn.setAttribute('aria-pressed', String(tapFlag));
            tapHelp.textContent = window.matchMedia('(pointer: coarse)').matches
                ? touchActions(tapFlag ? m.flag : m.dig, tapFlag ? m.dig : m.flag)
                : m.tapHelp
                    .replace('{l}', tapFlag ? m.flag : m.dig)
                    .replace('{r}', tapFlag ? m.dig : m.flag);
        }
        digBtn.onclick = () => { tapFlag = false; setMarking(false); savePrefs(); sync(); };
        flagBtn.onclick = () => { tapFlag = true; setMarking(true); savePrefs(); sync(); };
        sync();
        group.append(digBtn, flagBtn);
        box.append(heading, group, tapHelp);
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
        animToggle.append(m.animations, animInput);
        const animHelp = document.createElement('small');
        animHelp.textContent = m.animHelp;
        box.append(animDivider, animToggle, animHelp);
        container.append(box);
    }
    button('mineOptions').onclick = () => {
        modal(text().settings);
        renderSettings(content);
    };
    function setMarking(flag) {
        marking = flag;
        button('mineDig').setAttribute('aria-pressed', String(!marking));
        button('mineFlag').setAttribute('aria-pressed', String(marking));
    }
    button('mineDig').onclick = () => setMarking(false);
    button('mineFlag').onclick = () => setMarking(true);
    button('minePause').onclick = () => {
        if (game.over)
            return;
        setPaused(!paused);
    };
    function drawTile(tile, n, icon) {
        tile.className = 'mine-tile' + (n === undefined ? ' covered' : '');
        if (n)
            tile.dataset.n = String(n);
        else
            delete tile.dataset.n;
        if (icon)
            tile.innerHTML = '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>';
        else
            tile.textContent = n ? String(n) : '';
    }
    function showRemaining() {
        get('.mine-count b').textContent = String(game.board.total - game.flagCount);
    }
    function renderStatus() {
        const m = text();
        const lost = game.hit >= 0;
        button('mineHint').disabled = game.over;
        button('minePause').disabled = game.over;
        button('mineDig').disabled = button('mineFlag').disabled = game.over;
        showRemaining();
        const overlay = get('#mineOverlay');
        overlay.hidden = !game.over;
        overlay.classList.toggle('lost', lost);
        get('#mineOutcome').textContent = game.won ? m.win : game.guessed ? m.guess : lost ? m.loss :
            game.openCount ? m.playing : m.ready;
    }
    function render() {
        const m = text();
        const { side, level } = game.board;
        root.classList.toggle('no-anim', !animations);
        board.style.setProperty('--side', String(side));
        const colon = document.documentElement.lang === 'en' ? ': ' : '：';
        const setup = side + '×' + side + ' · ' + t[level];
        get('#mineSetup span').textContent = t.difficulty + colon;
        setDifficultyLabel(get('#mineSetup > span:last-child'), t[level], setup);
        label('mineSetup', m.setup + colon + setup);
        label('mineInfo', t.boardInfo);
        label('mineHint', m.hint + ' (H)');
        label('mineNew', t.newGame);
        label('mineRestart', m.restart);
        label('mineOptions', m.settings);
        showTime();
        board.setAttribute('aria-label', m.title);
        label('minePause', paused ? t.resume : t.pause);
        button('minePause').setAttribute('aria-pressed', String(paused));
        get('.mine-count span').textContent = m.flags;
        get('.mine-count').title = m.flags;
        get('#mineFloatRestart span').textContent = m.restart;
        get('#mineDig span').textContent = m.dig;
        get('#mineFlag span').textContent = m.flag;
        get('#mineNew span').textContent = t.newGame;
        setMarking(marking);
        renderStatus();
        overview = undefined;
        scheduleCanvas();
    }
    function preview() {
        const sample = document.createElement('div');
        sample.className = 'preview mine-preview';
        sample.setAttribute('aria-hidden', 'true');
        for (const value of ['..1F..', '.1112.', '.2001F', 'F21011', '..2110', '...F10'].join('')) {
            const tile = document.createElement('span');
            drawTile(tile, /\d/.test(value) ? Number(value) : undefined, value === 'F' ? 'pennant' : undefined);
            sample.append(tile);
        }
        return sample;
    }
    function seedMidGame(fraction) {
        const { side, total } = game.board;
        const safeTotal = game.cellCount - total;
        const targetOpen = Math.min(safeTotal - 1, Math.max(1, Math.round(safeTotal * fraction)));
        const center = Math.floor(side / 2) * side + Math.floor(side / 2);
        game.reveal(center);
        if (game.openCount < targetOpen) {
            const visited = new Uint8Array(game.cellCount);
            const queue = [];
            for (let i = 0; i < game.cellCount; i++) {
                if (game.isOpen(i)) {
                    visited[i] = 1;
                    queue.push(i);
                }
            }
            for (let head = 0; head < queue.length && game.openCount < targetOpen; head++) {
                const cur = queue[head];
                const x = cur % side, y = Math.floor(cur / side);
                const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
                const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
                for (let r = r0; r <= r1 && game.openCount < targetOpen; r++) {
                    const row = r * side;
                    for (let c = c0; c <= c1 && game.openCount < targetOpen; c++) {
                        const j = row + c;
                        if (visited[j] || game.isMine(j))
                            continue;
                        visited[j] = 1;
                        if (!game.isOpen(j)) {
                            if (game instanceof Mines.Game)
                                game.open.add(j);
                            else
                                game.reveal(j);
                        }
                        queue.push(j);
                    }
                }
            }
        }
        // Flag mines surrounded mostly by opened clues so the mid-game frontier looks natural.
        for (let i = 0; i < game.cellCount; i++) {
            if (!game.isMine(i) || game.isFlag(i))
                continue;
            const x = i % side, y = Math.floor(i / side);
            const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
            const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
            let openNeighbors = 0, totalNeighbors = 0;
            for (let r = r0; r <= r1; r++) {
                const row = r * side;
                for (let c = c0; c <= c1; c++) {
                    const j = row + c;
                    if (j !== i) {
                        totalNeighbors++;
                        if (game.isOpen(j))
                            openNeighbors++;
                    }
                }
            }
            if (openNeighbors >= Math.max(3, totalNeighbors - 2))
                game.flag(i);
        }
        elapsed = Math.min(3599_000, Math.round(game.openCount * 180));
        last = performance.now();
        persist(true);
        render();
        centerViewport();
        scheduleCanvas();
    }
    function parseMineState(raw) {
        if (!raw)
            return undefined;
        const s = raw.trim().toLowerCase();
        if (s === 'win' || s === 'won')
            return { kind: 'win' };
        if (s === 'loss' || s === 'lose' || s === 'lost')
            return { kind: 'loss' };
        if (s === 'mid' || s === 'half' || s === '1' || s === 'true' || s === 'yes')
            return { kind: 'mid', fraction: 0.5 };
        const n = Number(s);
        if (Number.isFinite(n) && n > 0) {
            const frac = n > 1 ? n / 100 : n;
            return { kind: 'mid', fraction: Math.max(0.05, Math.min(0.95, frac)) };
        }
        return undefined;
    }
    function parseStartCell(raw, side) {
        if (!raw)
            return undefined;
        const match = raw.trim().match(/^(\d+)\s*[,xX:\s]\s*(\d+)$/);
        if (match) {
            const r = Number(match[1]), c = Number(match[2]);
            if (r >= 1 && r <= side && c >= 1 && c <= side)
                return (r - 1) * side + (c - 1);
            if (r >= 0 && r < side && c >= 0 && c < side)
                return r * side + c;
            return undefined;
        }
        const idx = Number(raw.trim());
        return Number.isInteger(idx) && idx >= 0 && idx < side * side ? idx : undefined;
    }
    function launchGame(options) {
        const mode = options.mode === 'expert' ? 'expert'
            : options.mode === 'normal' ? 'normal' : game.mode;
        const side = options.size !== undefined && Mines.isValidSide(options.size)
            ? options.size : game.board.side;
        const level = options.difficulty ?? game.board.level;
        const seed = options.seed?.trim() || undefined;
        const startCell = parseStartCell(options.start, side);
        if (options.tap) {
            tapFlag = options.tap === 'flag';
            marking = tapFlag;
            savePrefs();
        }
        if (options.anim !== undefined) {
            animations = options.anim;
            savePrefs();
        }
        const parsedState = parseMineState(options.state);
        const needReset = !!options.fresh || !!parsedState || !!seed || startCell !== undefined ||
            mode !== game.mode || side !== game.board.side || level !== game.board.level;
        if (needReset)
            reset(mode, side, level, seed, !!seed && !parsedState, !parsedState ? startCell : undefined);
        if (parsedState?.kind === 'mid') {
            seedMidGame(parsedState.fraction);
        }
        else if (parsedState?.kind === 'win') {
            const center = Math.floor(side / 2) * side + Math.floor(side / 2);
            game.reveal(center);
            for (let i = 0; i < game.cellCount; i++) {
                if (!game.isMine(i) && !game.isOpen(i)) {
                    if (game instanceof Mines.Game)
                        game.open.add(i);
                    else
                        game.reveal(i);
                }
            }
            if (game instanceof Mines.Game && game.won) {
                for (const j of game.layout)
                    game.flags.add(j);
            }
            elapsed = Math.min(3599_000, Math.round(game.openCount * 150));
            render();
            centerViewport();
            scheduleCanvas();
        }
        else if (parsedState?.kind === 'loss') {
            const center = Math.floor(side / 2) * side + Math.floor(side / 2);
            game.reveal(center);
            for (let i = 0; i < game.cellCount; i++) {
                if (game.isMine(i)) {
                    game.reveal(i);
                    break;
                }
            }
            elapsed = 12_000;
            render();
            centerViewport();
            scheduleCanvas();
        }
        if (options.zoom !== undefined) {
            const target = options.zoom;
            requestAnimationFrame(() => {
                applyZoom(target, undefined, undefined, true);
                centerViewport();
                scheduleCanvas();
            });
        }
    }
    return {
        id: 'mines', title: () => text().title, category: () => t.category, description: () => text().intro,
        preview, resumable,
        launch: launchGame,
        render: () => {
            last = performance.now();
            render();
        },
        leave: () => { setPaused(false); stopPan(); stopZoom(); stopInertia(); resetMouseState(); cancelMultiTap(); tick(); persist(true); if (game.over)
            start(game.mode); },
        help: () => {
            modal(t.help);
            const m = text();
            function section(title, items) {
                const wrap = document.createElement('div');
                wrap.className = 'mine-help-section';
                const h3 = document.createElement('h3');
                h3.textContent = title;
                wrap.append(h3);
                for (const line of items) {
                    const p = document.createElement('p');
                    p.textContent = line;
                    wrap.append(p);
                }
                content.append(wrap);
            }
            section(m.gameplayTitle, [m.rules, m.modes, m.largeNote]);
            section(m.controlsTitle, [m.controls, m.keyControls]);
        },
        newGame: configure,
        settings: renderSettings
    };
}
registerBundle('mines', () => [minesGame()]);
