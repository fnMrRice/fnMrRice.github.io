"use strict";
// --- src/nonogram.ts ---
"use strict";
var Nonogram;
(function (Nonogram) {
    // Cell states: -1 = crossed (empty mark), 0 = blank, 1..K = color index
    Nonogram.CROSS = -1;
    Nonogram.EMPTY = 0;
    function decodeGrid(puzzle) {
        const map = new Map();
        puzzle.palette.forEach((c, idx) => map.set(c.code, idx + 1));
        const grid = [];
        for (const row of puzzle.rows) {
            for (const ch of row) {
                if (ch === '.' || ch === ' ')
                    grid.push(0);
                else {
                    const color = map.get(ch);
                    if (color === undefined)
                        throw new Error(`Unknown color code "${ch}" in puzzle ${puzzle.id}`);
                    grid.push(color);
                }
            }
        }
        return grid;
    }
    Nonogram.decodeGrid = decodeGrid;
    function computeLineClues(line) {
        const clues = [];
        let currentColor = 0;
        let count = 0;
        for (const cell of line) {
            const color = cell > 0 ? cell : 0;
            if (color > 0) {
                if (color === currentColor) {
                    count++;
                }
                else {
                    if (count > 0)
                        clues.push({ count, color: currentColor });
                    currentColor = color;
                    count = 1;
                }
            }
            else if (count > 0) {
                clues.push({ count, color: currentColor });
                currentColor = 0;
                count = 0;
            }
        }
        if (count > 0)
            clues.push({ count, color: currentColor });
        return clues;
    }
    Nonogram.computeLineClues = computeLineClues;
    function cluesEqual(a, b) {
        if (a.length !== b.length)
            return false;
        for (let i = 0; i < a.length; i++) {
            if (a[i].count !== b[i].count || a[i].color !== b[i].color)
                return false;
        }
        return true;
    }
    Nonogram.cluesEqual = cluesEqual;
    function computeAllClues(grid, width, height) {
        const rowClues = [];
        const colClues = [];
        for (let r = 0; r < height; r++) {
            const line = [];
            for (let c = 0; c < width; c++)
                line.push(grid[r * width + c]);
            rowClues.push(computeLineClues(line));
        }
        for (let c = 0; c < width; c++) {
            const line = [];
            for (let r = 0; r < height; r++)
                line.push(grid[r * width + c]);
            colClues.push(computeLineClues(line));
        }
        return { rowClues, colClues };
    }
    Nonogram.computeAllClues = computeAllClues;
    /**
     * Determine which individual clues in a line are satisfied from left/right ends
     * or when the whole line matches.
     */
    function matchLineClueFlags(line, clues) {
        const current = computeLineClues(line);
        if (cluesEqual(current, clues)) {
            return { complete: true, flags: clues.map(() => true) };
        }
        const flags = clues.map(() => false);
        if (clues.length === 0)
            return { complete: false, flags };
        // Prefix scan: mark clues confirmed from the start up to the first blank (0) cell
        const n = line.length;
        let clueIdx = 0;
        let i = 0;
        while (i < n && clueIdx < clues.length) {
            while (i < n && line[i] === Nonogram.CROSS)
                i++;
            if (i >= n || line[i] === Nonogram.EMPTY)
                break;
            const color = line[i];
            let run = 0;
            while (i < n && line[i] === color) {
                run++;
                i++;
            }
            // A run is sealed on the right if at edge, followed by CROSS, or followed by a different color
            const sealed = i >= n || line[i] === Nonogram.CROSS || (line[i] > 0 && line[i] !== color);
            if (sealed && color === clues[clueIdx].color && run === clues[clueIdx].count) {
                flags[clueIdx] = true;
                clueIdx++;
            }
            else {
                break;
            }
        }
        // Suffix scan: mark clues confirmed from the end backwards
        let rClueIdx = clues.length - 1;
        let j = n - 1;
        while (j >= 0 && rClueIdx >= clueIdx) {
            while (j >= 0 && line[j] === Nonogram.CROSS)
                j--;
            if (j < 0 || line[j] === Nonogram.EMPTY)
                break;
            const color = line[j];
            let run = 0;
            while (j >= 0 && line[j] === color) {
                run++;
                j--;
            }
            const sealed = j < 0 || line[j] === Nonogram.CROSS || (line[j] > 0 && line[j] !== color);
            if (sealed && color === clues[rClueIdx].color && run === clues[rClueIdx].count) {
                flags[rClueIdx] = true;
                rClueIdx--;
            }
            else {
                break;
            }
        }
        return { complete: false, flags };
    }
    Nonogram.matchLineClueFlags = matchLineClueFlags;
    class Game {
        puzzle;
        width;
        height;
        solution;
        rowClues;
        colClues;
        totalColored;
        cells;
        history;
        mistakes;
        won;
        constructor(puzzle) {
            this.puzzle = puzzle;
            this.height = puzzle.rows.length;
            this.width = puzzle.rows[0]?.length ?? puzzle.size;
            this.solution = decodeGrid(puzzle);
            const { rowClues, colClues } = computeAllClues(this.solution, this.width, this.height);
            this.rowClues = rowClues;
            this.colClues = colClues;
            this.totalColored = this.solution.filter(v => v > 0).length;
            this.cells = new Array(this.width * this.height).fill(Nonogram.EMPTY);
            this.history = [];
            this.mistakes = 0;
            this.won = false;
        }
        index(r, c) {
            return r * this.width + c;
        }
        rowValues(r) {
            const start = r * this.width;
            return this.cells.slice(start, start + this.width);
        }
        colValues(c) {
            const out = [];
            for (let r = 0; r < this.height; r++)
                out.push(this.cells[r * this.width + c]);
            return out;
        }
        rowStatus(r) {
            return matchLineClueFlags(this.rowValues(r), this.rowClues[r]);
        }
        colStatus(c) {
            return matchLineClueFlags(this.colValues(c), this.colClues[c]);
        }
        filledCount() {
            let count = 0;
            for (const v of this.cells)
                if (v > 0)
                    count++;
            return count;
        }
        hasProgress() {
            if (this.history.length > 0)
                return true;
            for (let i = 0; i < this.cells.length; i++) {
                const v = this.cells[i];
                if (v === Nonogram.EMPTY)
                    continue;
                if (v > 0)
                    return true;
                const r = Math.floor(i / this.width);
                const c = i % this.width;
                if (this.rowClues[r].length > 0 && this.colClues[c].length > 0)
                    return true;
            }
            return false;
        }
        /**
         * Automatically cross all blank cells in rows/columns whose clue is 0 (empty).
         * Does not add to undo history.
         */
        fillZeroLines() {
            if (this.won)
                return false;
            let changed = false;
            for (let r = 0; r < this.height; r++) {
                if (this.rowClues[r].length === 0) {
                    for (let c = 0; c < this.width; c++) {
                        const idx = this.index(r, c);
                        if (this.cells[idx] === Nonogram.EMPTY) {
                            this.cells[idx] = Nonogram.CROSS;
                            changed = true;
                        }
                    }
                }
            }
            for (let c = 0; c < this.width; c++) {
                if (this.colClues[c].length === 0) {
                    for (let r = 0; r < this.height; r++) {
                        const idx = this.index(r, c);
                        if (this.cells[idx] === Nonogram.EMPTY) {
                            this.cells[idx] = Nonogram.CROSS;
                            changed = true;
                        }
                    }
                }
            }
            return changed;
        }
        checkWin() {
            for (let r = 0; r < this.height; r++) {
                if (!cluesEqual(computeLineClues(this.rowValues(r)), this.rowClues[r]))
                    return false;
            }
            for (let c = 0; c < this.width; c++) {
                if (!cluesEqual(computeLineClues(this.colValues(c)), this.colClues[c]))
                    return false;
            }
            return true;
        }
        /**
         * Apply a batch of cell edits as one undoable step.
         * Optionally auto-crosses remaining blank cells in newly completed rows/cols.
         */
        applyBatch(edits, autoCross) {
            if (this.won || edits.length === 0)
                return [];
            const changes = [];
            const touchedRows = new Set();
            const touchedCols = new Set();
            const maxColor = this.puzzle.palette.length;
            for (const { index, value } of edits) {
                if (index < 0 || index >= this.cells.length)
                    continue;
                if (value < Nonogram.CROSS || value > maxColor)
                    continue;
                const prev = this.cells[index];
                if (prev === value)
                    continue;
                this.cells[index] = value;
                changes.push({ index, prev, next: value });
                touchedRows.add(Math.floor(index / this.width));
                touchedCols.add(index % this.width);
            }
            if (changes.length === 0)
                return [];
            if (autoCross) {
                for (const r of touchedRows) {
                    if (this.rowStatus(r).complete) {
                        for (let c = 0; c < this.width; c++) {
                            const idx = this.index(r, c);
                            if (this.cells[idx] === Nonogram.EMPTY) {
                                this.cells[idx] = Nonogram.CROSS;
                                changes.push({ index: idx, prev: Nonogram.EMPTY, next: Nonogram.CROSS });
                            }
                        }
                    }
                }
                for (const c of touchedCols) {
                    if (this.colStatus(c).complete) {
                        for (let r = 0; r < this.height; r++) {
                            const idx = this.index(r, c);
                            if (this.cells[idx] === Nonogram.EMPTY) {
                                this.cells[idx] = Nonogram.CROSS;
                                changes.push({ index: idx, prev: Nonogram.EMPTY, next: Nonogram.CROSS });
                            }
                        }
                    }
                }
            }
            this.history.push(changes);
            if (this.history.length > 300)
                this.history.shift();
            this.won = this.checkWin();
            return changes;
        }
        setCell(index, value, autoCross) {
            return this.applyBatch([{ index, value }], autoCross);
        }
        undo() {
            const step = this.history.pop();
            if (!step)
                return false;
            for (let i = step.length - 1; i >= 0; i--) {
                const { index, prev } = step[i];
                this.cells[index] = prev;
            }
            this.won = this.checkWin();
            return true;
        }
        reset() {
            this.cells.fill(Nonogram.EMPTY);
            this.history = [];
            this.mistakes = 0;
            this.won = false;
        }
        /** All implications are conditional on the player's other marks. Never use the picture as an oracle. */
        nextHint() {
            const colors = this.puzzle.palette.length;
            const rows = this.rowClues.map((clues, r) => analyzeLine(this.rowValues(r), clues, colors));
            const cols = this.colClues.map((clues, c) => analyzeLine(this.colValues(c), clues, colors));
            const badRow = rows.indexOf(null);
            const badCol = cols.indexOf(null);
            if (badRow >= 0 || badCol >= 0) {
                const axis = badRow >= 0 ? 'row' : 'column';
                const line = badRow >= 0 ? badRow : badCol;
                const values = axis === 'row' ? this.rowValues(line) : this.colValues(line);
                // Only identify a wrong mark when it is the sole premise on an impossible line.
                if (values.filter(v => v !== Nonogram.EMPTY).length === 1) {
                    const offset = values.findIndex(v => v !== Nonogram.EMPTY);
                    const r = axis === 'row' ? line : offset;
                    const c = axis === 'row' ? offset : line;
                    const row = this.rowValues(r);
                    const col = this.colValues(c);
                    row[c] = col[r] = Nonogram.EMPTY;
                    const rowMask = analyzeLine(row, this.rowClues[r], colors)?.masks[c] ?? 0;
                    const colMask = analyzeLine(col, this.colClues[c], colors)?.masks[r] ?? 0;
                    const value = forcedValue(rowMask & colMask);
                    if (value !== Nonogram.EMPTY)
                        return {
                            index: this.index(r, c), value, fixed: true, reason: { kind: 'intersection', rowMask, colMask },
                        };
                }
                return { problem: 'conflict', axis, line };
            }
            let best;
            let bestScore = Infinity;
            const branches = [];
            for (let index = 0; index < this.cells.length; index++) {
                if (this.cells[index] !== Nonogram.EMPTY)
                    continue;
                const r = Math.floor(index / this.width);
                const c = index % this.width;
                const row = rows[r];
                const col = cols[c];
                const rowMask = row.masks[c];
                const colMask = col.masks[r];
                const common = rowMask & colMask;
                if (!common)
                    return { problem: 'disjoint', index, rowMask, colMask };
                const value = forcedValue(common);
                if (value === Nonogram.EMPTY) {
                    const other = common & (common - 1);
                    if (forcedValue(other) !== Nonogram.EMPTY)
                        branches.push({ index, mask: common });
                    continue;
                }
                // Prefer a single line with few placements. Break ties in favor of coloring a cell.
                const useRow = rowMask === common && (colMask !== common || row.placements <= col.placements);
                const line = useRow ? row : col;
                const direct = rowMask === common || colMask === common;
                const score = direct ? line.placements : Number.MAX_SAFE_INTEGER;
                if (score > bestScore || (score === bestScore && (best?.value !== Nonogram.CROSS || value === Nonogram.CROSS)))
                    continue;
                bestScore = score;
                if (!direct) {
                    best = { index, value, fixed: false, reason: { kind: 'intersection', rowMask, colMask } };
                    continue;
                }
                const axis = useRow ? 'row' : 'column';
                const pos = useRow ? c : r;
                const overlap = line.runs.find(run => run.last <= pos && run.first + run.length > pos);
                const reason = { kind: 'line', axis, placements: line.placements };
                if (overlap)
                    reason.overlap = overlap;
                best = { index, value, fixed: false, reason };
            }
            if (best)
                return best;
            // Try both states of a binary choice on scratch boards. A timeout proves nothing.
            const budget = { lines: 2400 };
            for (const { index, mask } of branches) {
                const values = [forcedValue(mask & -mask), forcedValue(mask & (mask - 1))];
                const trials = values.map(value => {
                    const scratch = this.cells.slice();
                    scratch[index] = value;
                    return propagate(scratch, this.rowClues, this.colClues, colors, budget).conflict;
                });
                if (budget.lines < 0)
                    break;
                if (trials[0] && trials[1])
                    return { problem: 'impossible', index };
                const conflict = trials[0] ?? trials[1];
                if (conflict)
                    return {
                        index, value: values[trials[0] ? 1 : 0], fixed: false,
                        reason: { kind: 'trial', rejected: values[trials[0] ? 0 : 1], ...conflict },
                    };
            }
            return { problem: 'stalled' };
        }
        hint(autoCross) {
            if (this.won)
                return null;
            const step = this.nextHint();
            if ('problem' in step)
                return null;
            this.applyBatch([{ index: step.index, value: step.value }], autoCross);
            return step;
        }
        toJSON() {
            return {
                puzzleId: this.puzzle.id,
                cells: [...this.cells],
                history: this.history.map(step => step.map(c => ({ ...c }))),
                mistakes: this.mistakes,
            };
        }
        static restore(raw, lookup) {
            if (!raw || typeof raw !== 'object')
                return null;
            const data = raw;
            if (typeof data.puzzleId !== 'string')
                return null;
            const puzzle = lookup(data.puzzleId);
            if (!puzzle)
                return null;
            const game = new Game(puzzle);
            const len = game.width * game.height;
            const maxColor = puzzle.palette.length;
            if (!Array.isArray(data.cells) || data.cells.length !== len)
                return null;
            for (let i = 0; i < len; i++) {
                const v = data.cells[i];
                if (typeof v !== 'number' || !Number.isInteger(v) || v < Nonogram.CROSS || v > maxColor)
                    return null;
                game.cells[i] = v;
            }
            if (Array.isArray(data.history)) {
                const restoredHistory = [];
                for (const step of data.history) {
                    if (!Array.isArray(step))
                        continue;
                    const cleanStep = [];
                    for (const ch of step) {
                        if (ch && typeof ch === 'object' &&
                            typeof ch.index === 'number' && Number.isInteger(ch.index) && ch.index >= 0 && ch.index < len &&
                            typeof ch.prev === 'number' && Number.isInteger(ch.prev) && ch.prev >= Nonogram.CROSS && ch.prev <= maxColor &&
                            typeof ch.next === 'number' && Number.isInteger(ch.next) && ch.next >= Nonogram.CROSS && ch.next <= maxColor) {
                            cleanStep.push({ index: ch.index, prev: ch.prev, next: ch.next });
                        }
                    }
                    if (cleanStep.length > 0)
                        restoredHistory.push(cleanStep);
                }
                game.history = restoredHistory.slice(-300);
            }
            if (typeof data.mistakes === 'number' && Number.isInteger(data.mistakes) && data.mistakes >= 0) {
                game.mistakes = data.mistakes;
            }
            game.won = game.checkWin();
            return game;
        }
    }
    Nonogram.Game = Game;
    const RANDOM_PALETTE = [
        { code: '1', hex: '#e5484d' }, // Red
        { code: '2', hex: '#2b7de9' }, // Blue
        { code: '3', hex: '#f5c418' }, // Yellow
        { code: '4', hex: '#2da44e' }, // Green
        { code: '5', hex: '#8e4ec6' }, // Purple
    ];
    const MONO_PALETTE = [{ code: '#', hex: '#2c3e50' }];
    function mulberry32(seed) {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6d2b79f5) >>> 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const DENSITY_TARGET = {
        light: 0.44,
        medium: 0.56,
        dense: 0.68,
    };
    function forcedValue(mask) {
        if (!mask || (mask & (mask - 1)))
            return Nonogram.EMPTY;
        return mask === 1 ? Nonogram.CROSS : Math.log2(mask);
    }
    /** Bit zero means a cross, bit c means color c. Starts are zero-based and inclusive. */
    function analyzeLine(known, clues, numColors) {
        const n = known.length;
        const m = clues.length;
        const allMask = (1 << (numColors + 1)) - 1;
        const allowed = known.map(v => {
            if (v === Nonogram.CROSS)
                return 1;
            if (v > 0)
                return 1 << v;
            return allMask;
        });
        // Number of cells in [0..i) that CANNOT be empty
        const noEmptyPrefix = new Int32Array(n + 1);
        for (let i = 0; i < n; i++)
            noEmptyPrefix[i + 1] = noEmptyPrefix[i] + ((allowed[i] & 1) ? 0 : 1);
        const canPlaceRun = (c, start, len) => {
            const bit = 1 << c;
            for (let i = start; i < start + len; i++) {
                if ((allowed[i] & bit) === 0)
                    return false;
            }
            return true;
        };
        // Number of placements of the first k runs in [0,i). Lines have at most 15 cells.
        const fwd = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
        fwd[0][0] = 1;
        for (let i = 1; i <= n; i++) {
            if (noEmptyPrefix[i] === 0)
                fwd[0][i] = 1;
        }
        for (let k = 1; k <= m; k++) {
            const clue = clues[k - 1];
            const prevSame = k > 1 && clues[k - 2].color === clue.color;
            const gap = prevSame ? 1 : 0;
            for (let end = clue.count; end <= n; end++) {
                // Option 1: cell end-1 is empty
                if ((allowed[end - 1] & 1) && fwd[k][end - 1]) {
                    fwd[k][end] = fwd[k][end - 1];
                }
                // Option 2: clue k-1 ends exactly at end-1 (occupying [start..end))
                const start = end - clue.count;
                if (start < gap)
                    continue;
                if (gap === 1 && (allowed[start - 1] & 1) === 0)
                    continue;
                if (fwd[k - 1][start - gap] && canPlaceRun(clue.color, start, clue.count)) {
                    fwd[k][end] += fwd[k - 1][start - gap];
                }
            }
        }
        if (!fwd[m][n])
            return null;
        // Backward DP: bwd[k][i] = true if clues [k..m) can be placed within [i..n)
        const bwd = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1));
        bwd[m][n] = 1;
        for (let i = n - 1; i >= 0; i--) {
            if ((allowed[i] & 1) && bwd[m][i + 1])
                bwd[m][i] = 1;
        }
        for (let k = m - 1; k >= 0; k--) {
            const clue = clues[k];
            const nextSame = k + 1 < m && clues[k + 1].color === clue.color;
            const gap = nextSame ? 1 : 0;
            for (let start = n - clue.count; start >= 0; start--) {
                if ((allowed[start] & 1) && bwd[k][start + 1]) {
                    bwd[k][start] = 1;
                    continue;
                }
                const end = start + clue.count;
                if (end + gap > n)
                    continue;
                if (gap === 1 && (allowed[end] & 1) === 0)
                    continue;
                if (bwd[k + 1][end + gap] && canPlaceRun(clue.color, start, clue.count)) {
                    bwd[k][start] = 1;
                }
            }
        }
        // Collect valid state bitmasks across all valid placements
        const out = new Array(n).fill(0);
        // Empty cells: cell i can be empty if some k has fwd[k][i] && bwd[k][i+1]
        for (let i = 0; i < n; i++) {
            if ((allowed[i] & 1) === 0)
                continue;
            for (let k = 0; k <= m; k++) {
                if (fwd[k][i] && bwd[k][i + 1]) {
                    out[i] = out[i] | 1;
                    break;
                }
            }
        }
        // A run start is possible iff both its prefix and suffix admit a placement.
        const runs = clues.map((clue, run) => ({ run, first: n, last: -1, length: clue.count }));
        for (let k = 0; k < m; k++) {
            const clue = clues[k];
            const prevSame = k > 0 && clues[k - 1].color === clue.color;
            const nextSame = k + 1 < m && clues[k + 1].color === clue.color;
            const preGap = prevSame ? 1 : 0;
            const postGap = nextSame ? 1 : 0;
            const bit = 1 << clue.color;
            for (let start = preGap; start + clue.count + postGap <= n; start++) {
                const end = start + clue.count;
                if (preGap === 1 && (allowed[start - 1] & 1) === 0)
                    continue;
                if (postGap === 1 && (allowed[end] & 1) === 0)
                    continue;
                if (!fwd[k][start - preGap] || !bwd[k + 1][end + postGap])
                    continue;
                if (!canPlaceRun(clue.color, start, clue.count))
                    continue;
                runs[k].first = Math.min(runs[k].first, start);
                runs[k].last = start;
                for (let i = start; i < end; i++)
                    out[i] = out[i] | bit;
            }
        }
        return { masks: out, placements: fwd[m][n], runs };
    }
    Nonogram.analyzeLine = analyzeLine;
    /** Shared by puzzle scoring and hypothetical moves. Mutates only the scratch board. */
    function propagate(board, rows, cols, colors, budget) {
        const width = cols.length;
        let forced = 0;
        let changed = true;
        while (changed) {
            changed = false;
            for (const axis of ['row', 'column']) {
                const clues = axis === 'row' ? rows : cols;
                const length = axis === 'row' ? width : rows.length;
                for (let line = 0; line < clues.length; line++) {
                    if (--budget.lines < 0)
                        return { forced, conflict: null };
                    const start = axis === 'row' ? line * width : line;
                    const stride = axis === 'row' ? 1 : width;
                    const known = Array.from({ length }, (_, i) => board[start + stride * i]);
                    const check = analyzeLine(known, clues[line], colors);
                    if (!check)
                        return { forced, conflict: { axis, line, forced } };
                    for (let i = 0; i < length; i++) {
                        if (known[i] !== Nonogram.EMPTY)
                            continue;
                        const value = forcedValue(check.masks[i]);
                        if (value === Nonogram.EMPTY)
                            continue;
                        board[start + stride * i] = value;
                        forced++;
                        changed = true;
                    }
                }
            }
        }
        return { forced, conflict: null };
    }
    /** Ratio of cells solved through row/column line propagation. */
    function lineSolvability(grid, width, height, numColors) {
        const { rowClues, colClues } = computeAllClues(grid, width, height);
        const board = new Array(width * height).fill(Nonogram.EMPTY);
        const result = propagate(board, rowClues, colClues, numColors, { lines: 40 * (width + height) });
        return result.conflict ? 0 : result.forced / board.length;
    }
    Nonogram.lineSolvability = lineSolvability;
    function generateCandidateGrid(size, colorCount, density, rand) {
        const target = DENSITY_TARGET[density];
        const grid = new Array(size * size).fill(0);
        const symmetric = rand() < 0.35;
        // 1. Seed initial blobs with slight spatial coherence
        for (let r = 0; r < size; r++) {
            const colLimit = symmetric ? Math.ceil(size / 2) : size;
            for (let c = 0; c < colLimit; c++) {
                const left = c > 0 ? grid[r * size + c - 1] : 0;
                const up = r > 0 ? grid[(r - 1) * size + c] : 0;
                const neighborBoost = (left > 0 ? 0.14 : -0.05) + (up > 0 ? 0.14 : -0.05);
                const p = Math.min(0.88, Math.max(0.12, target + neighborBoost));
                let val = 0;
                if (rand() < p) {
                    if (colorCount === 1) {
                        val = 1;
                    }
                    else if (left > 0 && rand() < 0.55) {
                        val = left;
                    }
                    else if (up > 0 && rand() < 0.55) {
                        val = up;
                    }
                    else {
                        val = 1 + Math.floor(rand() * colorCount);
                    }
                }
                grid[r * size + c] = val;
                if (symmetric)
                    grid[r * size + (size - 1 - c)] = val;
            }
        }
        // 2. Ensure no completely empty rows or columns
        for (let r = 0; r < size; r++) {
            let has = false;
            for (let c = 0; c < size; c++)
                if (grid[r * size + c] > 0) {
                    has = true;
                    break;
                }
            if (!has) {
                const c = Math.floor(rand() * size);
                grid[r * size + c] = 1 + Math.floor(rand() * colorCount);
            }
        }
        for (let c = 0; c < size; c++) {
            let has = false;
            for (let r = 0; r < size; r++)
                if (grid[r * size + c] > 0) {
                    has = true;
                    break;
                }
            if (!has) {
                const r = Math.floor(rand() * size);
                grid[r * size + c] = 1 + Math.floor(rand() * colorCount);
            }
        }
        // 3. Ensure every requested color appears at least once
        if (colorCount > 1) {
            const counts = new Array(colorCount + 1).fill(0);
            for (const v of grid)
                counts[v]++;
            for (let color = 1; color <= colorCount; color++) {
                if (counts[color] === 0) {
                    // Pick a filled cell (preferring most abundant color) to recolor
                    const idx = Math.floor(rand() * grid.length);
                    grid[idx] = color;
                }
            }
        }
        return grid;
    }
    function formatRandomId(spec) {
        const d = spec.density[0]; // l | m | d
        return `rand:${spec.mode}:${spec.size}:${spec.colorCount}:${d}:${spec.seed >>> 0}`;
    }
    Nonogram.formatRandomId = formatRandomId;
    function parseRandomId(id) {
        if (!id.startsWith('rand:'))
            return null;
        const parts = id.split(':');
        if (parts.length !== 6)
            return null;
        const mode = parts[1];
        const size = Number(parts[2]);
        const colorCount = Number(parts[3]);
        const dChar = parts[4];
        const seed = Number(parts[5]);
        if (mode !== 'mono' && mode !== 'color')
            return null;
        if (size !== 5 && size !== 10 && size !== 15)
            return null;
        if (!Number.isInteger(colorCount) || colorCount < 1 || colorCount > 5)
            return null;
        if (mode === 'mono' && colorCount !== 1)
            return null;
        if (mode === 'color' && colorCount < 2)
            return null;
        const density = dChar === 'l' ? 'light' : dChar === 'm' ? 'medium' : dChar === 'd' ? 'dense' : null;
        if (!density)
            return null;
        if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
            return null;
        return { mode, size, colorCount, density, seed };
    }
    Nonogram.parseRandomId = parseRandomId;
    function generateRandomPuzzle(options) {
        const mode = options.mode;
        const size = options.size;
        const colorCount = mode === 'mono' ? 1 : Math.min(5, Math.max(2, options.colorCount ?? 3));
        const density = options.density ?? 'medium';
        const seed = (options.seed ?? Math.floor(Math.random() * 0xffffffff)) >>> 0;
        const spec = { mode, size, colorCount, density, seed };
        const rand = mulberry32(seed);
        const attempts = size === 5 ? 24 : size === 10 ? 18 : 8;
        let bestGrid = null;
        let bestScore = -1;
        for (let a = 0; a < attempts; a++) {
            const candidate = generateCandidateGrid(size, colorCount, density, rand);
            const score = lineSolvability(candidate, size, size, colorCount);
            if (score > bestScore) {
                bestScore = score;
                bestGrid = candidate;
            }
            if (score >= 1)
                break;
        }
        const palette = mode === 'mono' ? MONO_PALETTE : RANDOM_PALETTE.slice(0, colorCount);
        const grid = bestGrid;
        const rows = [];
        for (let r = 0; r < size; r++) {
            let line = '';
            for (let c = 0; c < size; c++) {
                const v = grid[r * size + c];
                line += v === 0 ? '.' : palette[v - 1].code;
            }
            rows.push(line);
        }
        const tag = String(seed % 10000).padStart(4, '0');
        return {
            id: formatRandomId(spec),
            mode,
            size,
            category: 'random',
            names: {
                'zh-CN': `随机图案 #${tag}`,
                'zh-TW': `隨機圖案 #${tag}`,
                en: `Random #${tag}`,
                ja: `ランダム #${tag}`,
            },
            palette,
            rows,
        };
    }
    Nonogram.generateRandomPuzzle = generateRandomPuzzle;
    function isRandomPuzzle(id) {
        return id.startsWith('rand:');
    }
    Nonogram.isRandomPuzzle = isRandomPuzzle;
})(Nonogram || (Nonogram = {}));

// --- src/nonogram-bank.ts ---
"use strict";
var Nonogram;
(function (Nonogram) {
    const MONO = [{ code: '#', hex: '#2c3e50' }];
    const C = {
        R: { code: 'R', hex: '#e5484d' }, // Red
        O: { code: 'O', hex: '#f76b15' }, // Orange
        Y: { code: 'Y', hex: '#f5c418' }, // Yellow
        G: { code: 'G', hex: '#2da44e' }, // Green
        T: { code: 'T', hex: '#12a594' }, // Teal
        B: { code: 'B', hex: '#2b7de9' }, // Blue
        P: { code: 'P', hex: '#8e4ec6' }, // Purple
        M: { code: 'M', hex: '#e93d82' }, // Magenta / Pink
        N: { code: 'N', hex: '#8c5a3c' }, // Brown
        K: { code: 'K', hex: '#272b33' }, // Charcoal / Black
        S: { code: 'S', hex: '#7e8896' }, // Silver / Gray
        W: { code: 'W', hex: '#d7e3ee' }, // Ice / Light Blue-White
        C: { code: 'C', hex: '#f2b880' }, // Cream / Tan
    };
    Nonogram.PUZZLES = [
        // =========================================================================
        // MONOCHROME 5x5 (10 puzzles)
        // =========================================================================
        {
            id: 'mono-5-heart',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '爱心', 'zh-TW': '愛心', en: 'Heart', ja: 'ハート' },
            palette: MONO,
            rows: [
                '.#.#.',
                '#####',
                '#####',
                '.###.',
                '..#..',
            ],
        },
        {
            id: 'mono-5-smile',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '笑脸', 'zh-TW': '笑臉', en: 'Smile', ja: 'スマイル' },
            palette: MONO,
            rows: [
                '.#.#.',
                '.#.#.',
                '.....',
                '#...#',
                '.###.',
            ],
        },
        {
            id: 'mono-5-note',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '音符', 'zh-TW': '音符', en: 'Music Note', ja: '音符' },
            palette: MONO,
            rows: [
                '..###',
                '..#..',
                '..#..',
                '###..',
                '###..',
            ],
        },
        {
            id: 'mono-5-house',
            mode: 'mono',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '小屋', 'zh-TW': '小屋', en: 'House', ja: 'おうち' },
            palette: MONO,
            rows: [
                '..#..',
                '.###.',
                '#####',
                '.#.#.',
                '.###.',
            ],
        },
        {
            id: 'mono-5-hourglass',
            mode: 'mono',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '沙漏', 'zh-TW': '沙漏', en: 'Hourglass', ja: '砂時計' },
            palette: MONO,
            rows: [
                '#####',
                '.###.',
                '..#..',
                '.#.#.',
                '#####',
            ],
        },
        {
            id: 'mono-5-anchor',
            mode: 'mono',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '船锚', 'zh-TW': '船錨', en: 'Anchor', ja: 'いかり' },
            palette: MONO,
            rows: [
                '..#..',
                '.###.',
                '..#..',
                '#.#.#',
                '.###.',
            ],
        },
        {
            id: 'mono-5-paw',
            mode: 'mono',
            size: 5,
            category: 'animal',
            names: { 'zh-CN': '猫爪', 'zh-TW': '貓爪', en: 'Paw', ja: '肉球' },
            palette: MONO,
            rows: [
                '.#.#.',
                '#...#',
                '..#..',
                '.###.',
                '.#.#.',
            ],
        },
        {
            id: 'mono-5-cup',
            mode: 'mono',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '茶杯', 'zh-TW': '茶杯', en: 'Teacup', ja: 'ティーカップ' },
            palette: MONO,
            rows: [
                '####.',
                '####.',
                '#####',
                '####.',
                '.##..',
            ],
        },
        {
            id: 'mono-5-trophy',
            mode: 'mono',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '奖杯', 'zh-TW': '獎盃', en: 'Trophy', ja: 'トロフィー' },
            palette: MONO,
            rows: [
                '#####',
                '#####',
                '.###.',
                '..#..',
                '.###.',
            ],
        },
        {
            id: 'mono-5-gem',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '钻石', 'zh-TW': '鑽石', en: 'Diamond', ja: 'ダイヤ' },
            palette: MONO,
            rows: [
                '.###.',
                '#####',
                '#.###',
                '.###.',
                '..#..',
            ],
        },
        // =========================================================================
        // MONOCHROME 10x10 (12 puzzles)
        // =========================================================================
        {
            id: 'mono-10-cat',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '小猫', 'zh-TW': '小貓', en: 'Cat', ja: 'ネコ' },
            palette: MONO,
            rows: [
                '.#......#.',
                '.##....##.',
                '.########.',
                '##########',
                '##.#..#.##',
                '##########',
                '.###..###.',
                '..######..',
                '.########.',
                '.##.##.##.',
            ],
        },
        {
            id: 'mono-10-dog',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '小狗', 'zh-TW': '小狗', en: 'Puppy', ja: '子犬' },
            palette: MONO,
            rows: [
                '..##..##..',
                '.########.',
                '##.####.##',
                '##.#..#.##',
                '##.####.##',
                '.###..###.',
                '..######..',
                '..##..##..',
                '.###..###.',
                '.##....##.',
            ],
        },
        {
            id: 'mono-10-penguin',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '企鹅', 'zh-TW': '企鵝', en: 'Penguin', ja: 'ペンギン' },
            palette: MONO,
            rows: [
                '...####...',
                '..######..',
                '..#.##.#..',
                '..######..',
                '.##....##.',
                '###....###',
                '###....###',
                '.##....##.',
                '..######..',
                '.###..###.',
            ],
        },
        {
            id: 'mono-10-sailboat',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '帆船', 'zh-TW': '帆船', en: 'Sailboat', ja: 'ヨット' },
            palette: MONO,
            rows: [
                '....#.....',
                '....##....',
                '...###....',
                '..#####...',
                '.######...',
                '########..',
                '....#.....',
                '##########',
                '.########.',
                '..######..',
            ],
        },
        {
            id: 'mono-10-umbrella',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '雨伞', 'zh-TW': '雨傘', en: 'Umbrella', ja: '傘' },
            palette: MONO,
            rows: [
                '....##....',
                '..######..',
                '.########.',
                '##########',
                '##..##..##',
                '....##....',
                '....##....',
                '....##....',
                '..#.##....',
                '...###....',
            ],
        },
        {
            id: 'mono-10-coffee',
            mode: 'mono',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '咖啡杯', 'zh-TW': '咖啡杯', en: 'Coffee Cup', ja: 'コーヒー' },
            palette: MONO,
            rows: [
                '..#..#....',
                '...#..#...',
                '..........',
                '.#######..',
                '.#########',
                '.#######.#',
                '.#########',
                '.#######..',
                '..#####...',
                '.#######..',
            ],
        },
        {
            id: 'mono-10-crown',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '皇冠', 'zh-TW': '皇冠', en: 'Crown', ja: '王冠' },
            palette: MONO,
            rows: [
                '..........',
                '#...##...#',
                '##..##..##',
                '###.##.###',
                '##########',
                '##########',
                '.##.##.##.',
                '.########.',
                '.########.',
                '..........',
            ],
        },
        {
            id: 'mono-10-alien',
            mode: 'mono',
            size: 10,
            category: 'symbol',
            names: { 'zh-CN': '外星人', 'zh-TW': '外星人', en: 'Space Invader', ja: 'インベーダー' },
            palette: MONO,
            rows: [
                '..#....#..',
                '...#..#...',
                '..######..',
                '.##.##.##.',
                '##########',
                '#.######.#',
                '#.#....#.#',
                '...##.##..',
                '..#....#..',
                '.#......#.',
            ],
        },
        {
            id: 'mono-10-butterfly',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '蝴蝶', 'zh-TW': '蝴蝶', en: 'Butterfly', ja: 'ちょうちょ' },
            palette: MONO,
            rows: [
                '..#....#..',
                '.###..###.',
                '####..####',
                '####..####',
                '.########.',
                '..######..',
                '.########.',
                '####..####',
                '.###..###.',
                '..#....#..',
            ],
        },
        {
            id: 'mono-10-mushroom',
            mode: 'mono',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '蘑菇', 'zh-TW': '蘑菇', en: 'Mushroom', ja: 'キノコ' },
            palette: MONO,
            rows: [
                '..######..',
                '.###..###.',
                '###....###',
                '#.######.#',
                '##########',
                '##########',
                '...####...',
                '...####...',
                '...####...',
                '..######..',
            ],
        },
        {
            id: 'mono-10-rocket',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '火箭', 'zh-TW': '火箭', en: 'Rocket', ja: 'ロケット' },
            palette: MONO,
            rows: [
                '....##....',
                '...####...',
                '..######..',
                '..##..##..',
                '..##..##..',
                '..######..',
                '.########.',
                '###.##.###',
                '#..####..#',
                '...#..#...',
            ],
        },
        {
            id: 'mono-10-lantern',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '灯笼', 'zh-TW': '燈籠', en: 'Lantern', ja: 'ちょうちん' },
            palette: MONO,
            rows: [
                '....##....',
                '..######..',
                '.##.##.##.',
                '##..##..##',
                '##.####.##',
                '##..##..##',
                '.##.##.##.',
                '..######..',
                '....##....',
                '...#..#...',
            ],
        },
        // =========================================================================
        // MONOCHROME 15x15 (8 puzzles)
        // =========================================================================
        {
            id: 'mono-15-owl',
            mode: 'mono',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '猫头鹰', 'zh-TW': '貓頭鷹', en: 'Owl', ja: 'フクロウ' },
            palette: MONO,
            rows: [
                '..##.......##..',
                '..###.....###..',
                '..###########..',
                '.#############.',
                '.##...###...##.',
                '.##.#.###.#.##.',
                '.##...###...##.',
                '.######.######.',
                '..####...####..',
                '.###.#####.###.',
                '.##.##.#.##.##.',
                '.##..#####..##.',
                '..###.....###..',
                '....##...##....',
                '...###...###...',
            ],
        },
        {
            id: 'mono-15-whale',
            mode: 'mono',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '鲸鱼', 'zh-TW': '鯨魚', en: 'Whale', ja: 'クジラ' },
            palette: MONO,
            rows: [
                '....#...#......',
                '...#..#..#.....',
                '......#........',
                '...............',
                '....######.....',
                '..##########...',
                '.###########..#',
                '###.########.##',
                '############.##',
                '##############.',
                '.############..',
                '..###...####...',
                '...............',
                '##.##.##.##.##.',
                '.##.##.##.##.##',
            ],
        },
        {
            id: 'mono-15-castle',
            mode: 'mono',
            size: 15,
            category: 'object',
            names: { 'zh-CN': '城堡', 'zh-TW': '城堡', en: 'Castle', ja: 'お城' },
            palette: MONO,
            rows: [
                '#.#...#.#...#.#',
                '###...###...###',
                '###..#####..###',
                '###..#####..###',
                '###############',
                '###############',
                '##.#########.##',
                '##.#########.##',
                '###############',
                '#####.....#####',
                '####.......####',
                '####.......####',
                '####.......####',
                '####.......####',
                '###############',
            ],
        },
        {
            id: 'mono-15-fuji',
            mode: 'mono',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '富士山', 'zh-TW': '富士山', en: 'Mt. Fuji', ja: '富士山' },
            palette: MONO,
            rows: [
                '..........###..',
                '.........#####.',
                '.........#####.',
                '..........###..',
                '......###......',
                '.....##.##.....',
                '....#..#..#....',
                '...###.#.###...',
                '..###########..',
                '.#############.',
                '###############',
                '...............',
                '.####.....####.',
                '....#######....',
                '##.....###...##',
            ],
        },
        {
            id: 'mono-15-lighthouse',
            mode: 'mono',
            size: 15,
            category: 'object',
            names: { 'zh-CN': '灯塔', 'zh-TW': '燈塔', en: 'Lighthouse', ja: '灯台' },
            palette: MONO,
            rows: [
                '.......#.......',
                '......###......',
                '#....#####....#',
                '..#..#...#..#..',
                '.....#####.....',
                '.....#####.....',
                '....##...##....',
                '....#######....',
                '....#######....',
                '...###...###...',
                '...#########...',
                '...#########...',
                '..###########..',
                '.#############.',
                '###############',
            ],
        },
        {
            id: 'mono-15-fox',
            mode: 'mono',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '小狐狸', 'zh-TW': '小狐狸', en: 'Fox', ja: 'キツネ' },
            palette: MONO,
            rows: [
                '.##.........##.',
                '.###.......###.',
                '.####.....####.',
                '.#############.',
                '###############',
                '###..#####..###',
                '###.#.###.#.###',
                '.#############.',
                '..###.###.###..',
                '...###...###...',
                '....#######....',
                '.....#####.....',
                '......###......',
                '.......#.......',
                '...............',
            ],
        },
        {
            id: 'mono-15-piano',
            mode: 'mono',
            size: 15,
            category: 'object',
            names: { 'zh-CN': '钢琴键', 'zh-TW': '鋼琴鍵', en: 'Piano Keys', ja: 'ピアノ' },
            palette: MONO,
            rows: [
                '###############',
                '###############',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#..##.##..##.##',
                '#...#..#...#..#',
                '#...#..#...#..#',
                '#...#..#...#..#',
                '#...#..#...#..#',
                '#...#..#...#..#',
                '###############',
            ],
        },
        {
            id: 'mono-15-tree',
            mode: 'mono',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '松树', 'zh-TW': '松樹', en: 'Pine Tree', ja: 'もみの木' },
            palette: MONO,
            rows: [
                '.......#.......',
                '......###......',
                '.....#####.....',
                '....#######....',
                '.....#####.....',
                '....#######....',
                '...#########...',
                '..###########..',
                '....#######....',
                '...#########...',
                '..###########..',
                '.#############.',
                '......###......',
                '......###......',
                '....#######....',
            ],
        },
        // =========================================================================
        // MULTICOLOR 5x5 (8 puzzles)
        // =========================================================================
        {
            id: 'color-5-strawberry',
            mode: 'color',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '草莓', 'zh-TW': '草莓', en: 'Strawberry', ja: 'いちご' },
            palette: [C.G, C.R, C.Y],
            rows: [
                '.GGG.',
                'RRYRR',
                'RYRRY',
                '.RRR.',
                '..R..',
            ],
        },
        {
            id: 'color-5-pokeball',
            mode: 'color',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '精灵球', 'zh-TW': '精靈球', en: 'Capsule Ball', ja: 'モンスターボール' },
            palette: [C.R, C.K, C.W],
            rows: [
                '.RRR.',
                'RRRRR',
                'KKWKK',
                'WWWWW',
                '.WWW.',
            ],
        },
        {
            id: 'color-5-duck',
            mode: 'color',
            size: 5,
            category: 'animal',
            names: { 'zh-CN': '小黄鸭', 'zh-TW': '小黃鴨', en: 'Rubber Duck', ja: 'アヒル' },
            palette: [C.Y, C.O, C.K],
            rows: [
                '.YY..',
                'YKYY.',
                'OYYY.',
                '.YYYY',
                '..OO.',
            ],
        },
        {
            id: 'color-5-carrot',
            mode: 'color',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '胡萝卜', 'zh-TW': '胡蘿蔔', en: 'Carrot', ja: 'にんじん' },
            palette: [C.G, C.O],
            rows: [
                '...GG',
                '..OOG',
                '.OOO.',
                'OOO..',
                'OO...',
            ],
        },
        {
            id: 'color-5-cherry',
            mode: 'color',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '樱桃', 'zh-TW': '櫻桃', en: 'Cherries', ja: 'さくらんぼ' },
            palette: [C.G, C.R],
            rows: [
                '..GG.',
                '.G..G',
                '.G..G',
                'RR.RR',
                'RR.RR',
            ],
        },
        {
            id: 'color-5-cactus',
            mode: 'color',
            size: 5,
            category: 'nature',
            names: { 'zh-CN': '仙人掌', 'zh-TW': '仙人掌', en: 'Cactus', ja: 'サボテン' },
            palette: [C.G, C.M, C.N],
            rows: [
                '..M..',
                'G.G.G',
                'GGGGG',
                '..G..',
                '.NNN.',
            ],
        },
        {
            id: 'color-5-rainbow-heart',
            mode: 'color',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '彩虹心', 'zh-TW': '彩虹心', en: 'Rainbow Heart', ja: '虹ハート' },
            palette: [C.R, C.Y, C.B, C.P],
            rows: [
                '.R.R.',
                'RRRRR',
                'YYYYY',
                '.BBB.',
                '..P..',
            ],
        },
        {
            id: 'color-5-gem',
            mode: 'color',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '蓝宝石', 'zh-TW': '藍寶石', en: 'Sapphire', ja: 'サファイア' },
            palette: [C.W, C.T, C.B],
            rows: [
                '.WTB.',
                'WTTBB',
                'TTBBB',
                '.TBB.',
                '..B..',
            ],
        },
        // =========================================================================
        // MULTICOLOR 10x10 (10 puzzles)
        // =========================================================================
        {
            id: 'color-10-watermelon',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '西瓜', 'zh-TW': '西瓜', en: 'Watermelon', ja: 'スイカ' },
            palette: [C.R, C.K, C.W, C.G],
            rows: [
                '..........',
                '....RR....',
                '...RRRR...',
                '..RKRRKR..',
                '.RRRRRRRR.',
                'RRKRRRRKRR',
                'RRRRKRRRRR',
                'WWWWWWWWWW',
                '.GGGGGGGG.',
                '..GGGGGG..',
            ],
        },
        {
            id: 'color-10-burger',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '汉堡', 'zh-TW': '漢堡', en: 'Burger', ja: 'ハンバーガー' },
            palette: [C.O, C.Y, C.G, C.R, C.N],
            rows: [
                '..OOOOOO..',
                '.OOYOOYOO.',
                'OOOOOOOOOO',
                'GGGGGGGGGG',
                'RRRRRRRRRR',
                'YYYYYYYYYY',
                'NNNNNNNNNN',
                'OOOOOOOOOO',
                '.OOOOOOOO.',
                '..........',
            ],
        },
        {
            id: 'color-10-sunflower',
            mode: 'color',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '向日葵', 'zh-TW': '向日葵', en: 'Sunflower', ja: 'ひまわり' },
            palette: [C.Y, C.N, C.G],
            rows: [
                '..YY..YY..',
                '.YYYYYYYY.',
                'YYNNNNNNYY',
                'YNNNNNNNNY',
                'YYNNNNNNYY',
                '.YYYYYYYY.',
                '..YYGGYY..',
                '....GG.GG.',
                '..GGGGGG..',
                '....GG....',
            ],
        },
        {
            id: 'color-10-clownfish',
            mode: 'color',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '小丑鱼', 'zh-TW': '小丑魚', en: 'Clownfish', ja: 'カクレクマノミ' },
            palette: [C.O, C.W, C.K],
            rows: [
                '..........',
                '...OOO....',
                '..OOWOO..O',
                '.OKOWOOWOO',
                'OOOWOOOWOO',
                'OOOWOOOWOO',
                '.OOOWOOWOO',
                '..OOWOO..O',
                '...OOO....',
                '..........',
            ],
        },
        {
            id: 'color-10-mushroom',
            mode: 'color',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '红蘑菇', 'zh-TW': '紅蘑菇', en: 'Red Mushroom', ja: '赤キノコ' },
            palette: [C.R, C.W, C.C, C.K],
            rows: [
                '..RRRRRR..',
                '.RRWWRWRR.',
                'RRWWWRRRRR',
                'RRRWRRRWWR',
                'RRRRRRWWWR',
                '.KKKKKKKK.',
                '..CKCCKC..',
                '..CCCCCC..',
                '..CCCCCC..',
                '...CCCC...',
            ],
        },
        {
            id: 'color-10-balloon',
            mode: 'color',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '热气球', 'zh-TW': '熱氣球', en: 'Hot Air Balloon', ja: '熱気球' },
            palette: [C.R, C.Y, C.B, C.N],
            rows: [
                '..RRRRRR..',
                '.RYYBBYYR.',
                'RYYBBBBYYR',
                'RYYBBBBYYR',
                'RYYBBBBYYR',
                '.RYYBBYYR.',
                '..RRYYRR..',
                '...N..N...',
                '...NNNN...',
                '...NNNN...',
            ],
        },
        {
            id: 'color-10-sushi',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '三文鱼寿司', 'zh-TW': '鮭魚壽司', en: 'Salmon Sushi', ja: 'サーモン寿司' },
            palette: [C.O, C.W, C.K, C.G],
            rows: [
                '..........',
                '..OOOOOO..',
                '.OOWOOWOO.',
                'OOOWOOWOOO',
                'OOWOOWOOWO',
                '.WWKKKKWW.',
                '.WWKKKKWW.',
                '.WWKKKKWW.',
                'GGGGGGGGGG',
                '..........',
            ],
        },
        {
            id: 'color-10-apple',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '红苹果', 'zh-TW': '紅蘋果', en: 'Red Apple', ja: 'リンゴ' },
            palette: [C.N, C.G, C.R, C.W],
            rows: [
                '....N.GG..',
                '....NGGG..',
                '..RRNRRR..',
                '.RRWRRRRR.',
                'RRWRRRRRRR',
                'RRRRRRRRRR',
                'RRRRRRRRRR',
                '.RRRRRRRR.',
                '..RRRRRR..',
                '...R..R...',
            ],
        },
        {
            id: 'color-10-rainbow',
            mode: 'color',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '彩虹云', 'zh-TW': '彩虹雲', en: 'Rainbow Cloud', ja: '虹と雲' },
            palette: [C.R, C.Y, C.G, C.B, C.W],
            rows: [
                '..RRRRRR..',
                '.RYYYYYYR.',
                'RYGGGGGGYR',
                'RYGBBBGBYR',
                'RYGB..BGYR',
                'RYGB..BGYR',
                'WWGB..BGWW',
                'WWWW..WWWW',
                'WWWW..WWWW',
                '.WW....WW.',
            ],
        },
        {
            id: 'color-10-penguin',
            mode: 'color',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '彩色企鹅', 'zh-TW': '彩色企鵝', en: 'Color Penguin', ja: 'ペンギン(彩)' },
            palette: [C.K, C.W, C.O, C.B],
            rows: [
                '...KKKK...',
                '..KKKKKK..',
                '..KWKKWK..',
                '..KKOOKK..',
                '.KKBBBBKK.',
                'KKKWWWWKKK',
                'KKKWWWWKKK',
                '.KKWWWWKK.',
                '..KKKKKK..',
                '..OO..OO..',
            ],
        },
        // =========================================================================
        // MULTICOLOR 15x15 (6 puzzles)
        // =========================================================================
        {
            id: 'color-15-shiba',
            mode: 'color',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '柴犬', 'zh-TW': '柴犬', en: 'Shiba Inu', ja: '柴犬' },
            palette: [C.O, C.C, C.K, C.M],
            rows: [
                '..OO.......OO..',
                '.OOCO.....OCOO.',
                '.OOCOO...OOCOO.',
                '.OOOOOOOOOOOOO.',
                'OOOOOOOOOOOOOOO',
                'OOOOCCOOOCCOOOO',
                'OOOKCOOOOCKOOOO',
                'OOOCCCCCCCCCOOO',
                '.OOCCCCKCCCCOO.',
                '..OCCC.K.CCCO..',
                '..OCCCCMCCCCO..',
                '...OCCCCCCCO...',
                '....OOOOOOO....',
                '...OCCCCCCCO...',
                '...OCCCCCCCO...',
            ],
        },
        {
            id: 'color-15-xmas',
            mode: 'color',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '圣诞树', 'zh-TW': '聖誕樹', en: 'Christmas Tree', ja: 'クリスマスツリー' },
            palette: [C.Y, C.G, C.R, C.B, C.N],
            rows: [
                '.......Y.......',
                '......YYY......',
                '.......Y.......',
                '......GGG......',
                '.....GRGGG.....',
                '....GGGGGGG....',
                '.....GGGBG.....',
                '....GGGGGGG....',
                '...GGRGGGGGG...',
                '..GGGGGGGYGGG..',
                '....GGGGGGG....',
                '...GGGBGGGRG...',
                '..GGGGGGGGGGG..',
                '......NNN......',
                '.....NNNNN.....',
            ],
        },
        {
            id: 'color-15-rocket',
            mode: 'color',
            size: 15,
            category: 'object',
            names: { 'zh-CN': '火箭升空', 'zh-TW': '火箭升空', en: 'Rocket Launch', ja: 'ロケット発射' },
            palette: [C.R, C.W, C.B, C.O, C.Y],
            rows: [
                '.......R.......',
                '......RRR......',
                '.....RRRRR.....',
                '....WWWWWWW....',
                '....WWBBBWW....',
                '....WBBBBBWW...',
                '....WWBBBWW....',
                '....WWWWWWW....',
                '...RWWWWWWWR...',
                '..RRWWWWWWWRR..',
                '.RRRWWWWWWWRRR.',
                '.RR..RRRRR..RR.',
                '.....OOYOO.....',
                '......OYY......',
                '.......Y.......',
            ],
        },
        {
            id: 'color-15-fuji-sunrise',
            mode: 'color',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '日出富士', 'zh-TW': '日出富士', en: 'Fuji Sunrise', ja: '赤富士と朝日' },
            palette: [C.R, C.O, C.W, C.B, C.T],
            rows: [
                '..........RRR..',
                '.........RRRRR.',
                '.........RROOR.',
                '..........RRR..',
                '......WWW......',
                '.....WWWWW.....',
                '....WWBWBWW....',
                '...BBBBBBBBB...',
                '..BBBBBBBBBBB..',
                '.BBBBBBBBBBBBB.',
                'BBBBBBBBBBBBBBB',
                'TTTTTTTTTTTTTTT',
                'TTWWTTTTTTWWTTT',
                'TTTTTTWWTTTTTTT',
                'TTWWTTTTTTWWTTT',
            ],
        },
        {
            id: 'color-15-koi',
            mode: 'color',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '锦鲤', 'zh-TW': '錦鯉', en: 'Koi Fish', ja: '錦鯉' },
            palette: [C.R, C.W, C.O, C.K, C.B],
            rows: [
                'BBBBBBBBBBBBBBB',
                'BBBB..RRR..BBBB',
                'BBB..RRRRR..BBB',
                'BB..RRWKWWR..BB',
                'BB..RWWWWWWR.BB',
                'B..OOOWWWWOO..B',
                'B..OOORRRROO..B',
                'BB..WWWRRRWW.BB',
                'BB...WWWWW...BB',
                'BBB...RRR...BBB',
                'BBBB..WWW..BBBB',
                'BBB..WWRWW..BBB',
                'BB..WW...WW..BB',
                'BBBB.......BBBB',
                'BBBBBBBBBBBBBBB',
            ],
        },
        {
            id: 'color-15-neon-butterfly',
            mode: 'color',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '霓虹蝶', 'zh-TW': '霓虹蝶', en: 'Neon Butterfly', ja: 'ネオン蝶' },
            palette: [C.M, C.T, C.P, C.Y, C.K],
            rows: [
                '...M.......M...',
                '..MMM.....MMM..',
                '.MMYMM...MMYMM.',
                'MMYYYMM.MMYYYMM',
                'MMYTTMMKMMTTYMM',
                '.MMTTMPKPMTTMM.',
                '..MMMPPKPPMMM..',
                '....PPPKPPP....',
                '..PPTTPKPTTPP..',
                '.PPTTMPKPMTTPP.',
                'PPTTMMM.MMMTTPP',
                '.PPPPM...MPPPP.',
                '..PPM.....MPP..',
                '...............',
                '...............',
            ],
        },
        // =========================================================================
        // EXTRA MONOCHROME 5x5 (8 puzzles)
        // =========================================================================
        {
            id: 'mono-5-star',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '星星', 'zh-TW': '星星', en: 'Star', ja: '星' },
            palette: MONO,
            rows: [
                '..#..',
                '#####',
                '.###.',
                '.#.#.',
                '#...#',
            ],
        },
        {
            id: 'mono-5-bolt',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '闪电', 'zh-TW': '閃電', en: 'Lightning', ja: 'いなずま' },
            palette: MONO,
            rows: [
                '..##.',
                '.##..',
                '#####',
                '..##.',
                '.##..',
            ],
        },
        {
            id: 'mono-5-moon',
            mode: 'mono',
            size: 5,
            category: 'nature',
            names: { 'zh-CN': '弯月', 'zh-TW': '彎月', en: 'Crescent', ja: '三日月' },
            palette: MONO,
            rows: [
                '..###',
                '.##..',
                '##...',
                '.##..',
                '..###',
            ],
        },
        {
            id: 'mono-5-clover',
            mode: 'mono',
            size: 5,
            category: 'nature',
            names: { 'zh-CN': '四叶草', 'zh-TW': '四葉草', en: 'Clover', ja: '四つ葉' },
            palette: MONO,
            rows: [
                '.#.#.',
                '#####',
                '.###.',
                '##.##',
                '..#..',
            ],
        },
        {
            id: 'mono-5-key',
            mode: 'mono',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '钥匙', 'zh-TW': '鑰匙', en: 'Key', ja: 'カギ' },
            palette: MONO,
            rows: [
                '.##..',
                '#..#.',
                '.####',
                '...#.',
                '...#.',
            ],
        },
        {
            id: 'mono-5-sword',
            mode: 'mono',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '像素剑', 'zh-TW': '像素劍', en: 'Pixel Sword', ja: 'ドット剣' },
            palette: MONO,
            rows: [
                '...##',
                '..###',
                '#.##.',
                '.##..',
                '#..#.',
            ],
        },
        {
            id: 'mono-5-candy',
            mode: 'mono',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '糖果', 'zh-TW': '糖果', en: 'Candy', ja: 'キャンディ' },
            palette: MONO,
            rows: [
                '#...#',
                '#####',
                '.###.',
                '#####',
                '#...#',
            ],
        },
        {
            id: 'mono-5-fish',
            mode: 'mono',
            size: 5,
            category: 'animal',
            names: { 'zh-CN': '小鱼', 'zh-TW': '小魚', en: 'Little Fish', ja: 'さかな' },
            palette: MONO,
            rows: [
                '..##.',
                '#.###',
                '###.#',
                '#.###',
                '..##.',
            ],
        },
        // =========================================================================
        // EXTRA MONOCHROME 10x10 (10 puzzles)
        // =========================================================================
        {
            id: 'mono-10-rabbit',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '小兔子', 'zh-TW': '小兔子', en: 'Rabbit', ja: 'ウサギ' },
            palette: MONO,
            rows: [
                '..##..##..',
                '..##..##..',
                '..##..##..',
                '..######..',
                '.########.',
                '.##.##.##.',
                '.########.',
                '..##..##..',
                '..######..',
                '.###..###.',
            ],
        },
        {
            id: 'mono-10-bear',
            mode: 'mono',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '小熊', 'zh-TW': '小熊', en: 'Bear', ja: 'クマ' },
            palette: MONO,
            rows: [
                '.##....##.',
                '###.##.###',
                '##########',
                '.########.',
                '.##.##.##.',
                '.###..###.',
                '.##.##.##.',
                '..######..',
                '..######..',
                '..##..##..',
            ],
        },
        {
            id: 'mono-10-ghost',
            mode: 'mono',
            size: 10,
            category: 'symbol',
            names: { 'zh-CN': '小幽灵', 'zh-TW': '小幽靈', en: 'Ghost', ja: 'おばけ' },
            palette: MONO,
            rows: [
                '..######..',
                '.########.',
                '##########',
                '##..##..##',
                '##.#..#.##',
                '##########',
                '##########',
                '##########',
                '##.####.##',
                '#..#..#..#',
            ],
        },
        {
            id: 'mono-10-camera',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '相机', 'zh-TW': '相機', en: 'Camera', ja: 'カメラ' },
            palette: MONO,
            rows: [
                '..........',
                '...####...',
                '##########',
                '##.####.##',
                '##.#..#.##',
                '##.#..#.##',
                '##.####.##',
                '##########',
                '##########',
                '..........',
            ],
        },
        {
            id: 'mono-10-gamepad',
            mode: 'mono',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '游戏手柄', 'zh-TW': '遊戲手把', en: 'Gamepad', ja: 'コントローラー' },
            palette: MONO,
            rows: [
                '....##....',
                '....##....',
                '.########.',
                '##########',
                '##.####.##',
                '#..###.#.#',
                '##.####.##',
                '####..####',
                '###....###',
                '.#......#.',
            ],
        },
        {
            id: 'mono-10-icecream',
            mode: 'mono',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '冰淇淋', 'zh-TW': '冰淇淋', en: 'Ice Cream', ja: 'アイスクリーム' },
            palette: MONO,
            rows: [
                '...####...',
                '..######..',
                '.########.',
                '.########.',
                '..######..',
                '..######..',
                '...####...',
                '...####...',
                '....##....',
                '....##....',
            ],
        },
        {
            id: 'mono-10-onigiri',
            mode: 'mono',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '饭团', 'zh-TW': '飯糰', en: 'Onigiri', ja: 'おにぎり' },
            palette: MONO,
            rows: [
                '....##....',
                '...####...',
                '..##..##..',
                '.##....##.',
                '.#......#.',
                '##......##',
                '##.####.##',
                '##.####.##',
                '.########.',
                '..######..',
            ],
        },
        {
            id: 'mono-10-snowflake',
            mode: 'mono',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '雪花', 'zh-TW': '雪花', en: 'Snowflake', ja: '雪の結晶' },
            palette: MONO,
            rows: [
                '....##....',
                '#..####..#',
                '.#..##..#.',
                '..######..',
                '####..####',
                '####..####',
                '..######..',
                '.#..##..#.',
                '#..####..#',
                '....##....',
            ],
        },
        {
            id: 'mono-10-tulip',
            mode: 'mono',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '郁金香', 'zh-TW': '鬱金香', en: 'Tulip', ja: 'チューリップ' },
            palette: MONO,
            rows: [
                '.#..##..#.',
                '###.##.###',
                '##########',
                '.########.',
                '..######..',
                '....##....',
                '.#..##..#.',
                '..#.###.#.',
                '...####...',
                '....##....',
            ],
        },
        {
            id: 'mono-10-shield',
            mode: 'mono',
            size: 10,
            category: 'symbol',
            names: { 'zh-CN': '盾牌', 'zh-TW': '盾牌', en: 'Shield', ja: '盾' },
            palette: MONO,
            rows: [
                '.########.',
                '##########',
                '##..##..##',
                '##..##..##',
                '##########',
                '.########.',
                '.##.##.##.',
                '..######..',
                '...####...',
                '....##....',
            ],
        },
        // =========================================================================
        // EXTRA MONOCHROME 15x15 (6 puzzles)
        // =========================================================================
        {
            id: 'mono-15-panda',
            mode: 'mono',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '大熊猫', 'zh-TW': '大熊貓', en: 'Panda', ja: 'パンダ' },
            palette: MONO,
            rows: [
                '.###.......###.',
                '####.#####.####',
                '####.......####',
                '.##.........##.',
                '.#...........#.',
                '.#..###.###..#.',
                '.#.##.#.#.##.#.',
                '.#..###.###..#.',
                '.#.....#.....#.',
                '..#...###...#..',
                '...#########...',
                '..####...####..',
                '.####.....####.',
                '.###.......###.',
                '..##.......##..',
            ],
        },
        {
            id: 'mono-15-ramen',
            mode: 'mono',
            size: 15,
            category: 'food',
            names: { 'zh-CN': '拉面碗', 'zh-TW': '拉麵碗', en: 'Ramen Bowl', ja: 'ラーメン' },
            palette: MONO,
            rows: [
                '.....#...#.....',
                '....#...#......',
                '.....#...#.....',
                '..###########..',
                '....#..#..#....',
                '...............',
                '###############',
                '###############',
                '.##.##.#.##.##.',
                '.#############.',
                '..###########..',
                '...#########...',
                '....#######....',
                '....#######....',
                '...#########...',
            ],
        },
        {
            id: 'mono-15-cake',
            mode: 'mono',
            size: 15,
            category: 'food',
            names: { 'zh-CN': '生日蛋糕', 'zh-TW': '生日蛋糕', en: 'Birthday Cake', ja: 'ケーキ' },
            palette: MONO,
            rows: [
                '....#..#..#....',
                '....#..#..#....',
                '....#..#..#....',
                '....#..#..#....',
                '..###########..',
                '.#############.',
                '.##.##.#.##.##.',
                '.#############.',
                '###############',
                '###############',
                '###.##.#.##.###',
                '###############',
                '###############',
                '.#############.',
                '...............',
            ],
        },
        {
            id: 'mono-15-sakura',
            mode: 'mono',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '樱花', 'zh-TW': '櫻花', en: 'Sakura', ja: '桜' },
            palette: MONO,
            rows: [
                '.....##.##.....',
                '....#######....',
                '....#######....',
                '.....#####.....',
                '.###..###..###.',
                '######.#.######',
                '#####..#..#####',
                '.####.###.####.',
                '..###.###.###..',
                '...##..#..##...',
                '..####...####..',
                '..#####.#####..',
                '..####...####..',
                '...##.....##...',
                '...............',
            ],
        },
        {
            id: 'mono-15-robot',
            mode: 'mono',
            size: 15,
            category: 'symbol',
            names: { 'zh-CN': '机器人', 'zh-TW': '機器人', en: 'Robot', ja: 'ロボット' },
            palette: MONO,
            rows: [
                '.......#.......',
                '......###......',
                '.......#.......',
                '...#########...',
                '..###########..',
                '..##..###..##..',
                '..##.#.#.#.##..',
                '..###########..',
                '..###.###.###..',
                '...#########...',
                '.#############.',
                '.##.#######.##.',
                '.##.#######.##.',
                '....###.###....',
                '...####.####...',
            ],
        },
        {
            id: 'mono-15-ufo',
            mode: 'mono',
            size: 15,
            category: 'symbol',
            names: { 'zh-CN': '飞碟', 'zh-TW': '飛碟', en: 'UFO', ja: 'UFO' },
            palette: MONO,
            rows: [
                '.....#####.....',
                '...#########...',
                '..###.....###..',
                '..##.......##..',
                '.#############.',
                '###############',
                '##.##.###.##.##',
                '###############',
                '.#############.',
                '...###...###...',
                '.....#...#.....',
                '....#..#..#....',
                '...#...#...#...',
                '..#....#....#..',
                '...............',
            ],
        },
        // =========================================================================
        // EXTRA MULTICOLOR 5x5 (6 puzzles)
        // =========================================================================
        {
            id: 'color-5-chick',
            mode: 'color',
            size: 5,
            category: 'animal',
            names: { 'zh-CN': '小鸡', 'zh-TW': '小雞', en: 'Chick', ja: 'ひよこ' },
            palette: [C.Y, C.K, C.O],
            rows: [
                '.YYY.',
                'YKYKY',
                'YYOYY',
                '.YYY.',
                '.O.O.',
            ],
        },
        {
            id: 'color-5-bee',
            mode: 'color',
            size: 5,
            category: 'animal',
            names: { 'zh-CN': '小蜜蜂', 'zh-TW': '小蜜蜂', en: 'Bee', ja: 'ミツバチ' },
            palette: [C.W, C.Y, C.K],
            rows: [
                '.W.W.',
                '.YKY.',
                'KYKYK',
                '.YKY.',
                '.....',
            ],
        },
        {
            id: 'color-5-potion',
            mode: 'color',
            size: 5,
            category: 'object',
            names: { 'zh-CN': '魔法药水', 'zh-TW': '魔法藥水', en: 'Potion', ja: 'ポーション' },
            palette: [C.N, C.W, C.M],
            rows: [
                '..N..',
                '.WWW.',
                'WMMMW',
                'MMMMM',
                '.MMM.',
            ],
        },
        {
            id: 'color-5-flower',
            mode: 'color',
            size: 5,
            category: 'nature',
            names: { 'zh-CN': '小花', 'zh-TW': '小花', en: 'Blossom', ja: 'お花' },
            palette: [C.M, C.Y, C.G],
            rows: [
                '.M.M.',
                'MMYMM',
                '.M.M.',
                '..G..',
                '.GGG.',
            ],
        },
        {
            id: 'color-5-crown',
            mode: 'color',
            size: 5,
            category: 'symbol',
            names: { 'zh-CN': '金皇冠', 'zh-TW': '金皇冠', en: 'Gold Crown', ja: '金の王冠' },
            palette: [C.Y, C.R, C.B],
            rows: [
                'Y.Y.Y',
                'YYYYY',
                'YRYBY',
                'YYYYY',
                '.....',
            ],
        },
        {
            id: 'color-5-donut',
            mode: 'color',
            size: 5,
            category: 'food',
            names: { 'zh-CN': '甜甜圈', 'zh-TW': '甜甜圈', en: 'Donut', ja: 'ドーナツ' },
            palette: [C.M, C.C, C.Y],
            rows: [
                '.MYM.',
                'MM.MM',
                'CC.CC',
                '.CCC.',
                '.....',
            ],
        },
        // =========================================================================
        // EXTRA MULTICOLOR 10x10 (10 puzzles)
        // =========================================================================
        {
            id: 'color-10-frog',
            mode: 'color',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '小青蛙', 'zh-TW': '小青蛙', en: 'Frog', ja: 'カエル' },
            palette: [C.G, C.W, C.K, C.M],
            rows: [
                '.GG....GG.',
                'GWG....GWG',
                'GKG....GKG',
                'GGGGGGGGGG',
                'GGGGGGGGGG',
                'GMGGGGGGMG',
                '.GGKKKKGG.',
                '..GGGGGG..',
                '.GG.GG.GG.',
                '.G......G.',
            ],
        },
        {
            id: 'color-10-ladybug',
            mode: 'color',
            size: 10,
            category: 'animal',
            names: { 'zh-CN': '瓢虫', 'zh-TW': '瓢蟲', en: 'Ladybug', ja: 'てんとう虫' },
            palette: [C.K, C.R, C.W],
            rows: [
                '..K....K..',
                '...KKKK...',
                '..KWKKWK..',
                '.RRKKKKRR.',
                'RRKRKKRKRR',
                'RRRRKKRRRR',
                'RRKRKKRKRR',
                '.RRRKKRRR.',
                '..RRKKRR..',
                '...KKKK...',
            ],
        },
        {
            id: 'color-10-cupcake',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '纸杯蛋糕', 'zh-TW': '杯子蛋糕', en: 'Cupcake', ja: 'カップケーキ' },
            palette: [C.R, C.M, C.W, C.C, C.N],
            rows: [
                '....RR....',
                '...MMMM...',
                '..MMWMMM..',
                '.MMMWMMMM.',
                'MMMMMMMMMM',
                '.CCCCCCCC.',
                '.CNCCNCNC.',
                '..CNCNCN..',
                '..CNCCNC..',
                '...CCCC...',
            ],
        },
        {
            id: 'color-10-pizza',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '披萨', 'zh-TW': '披薩', en: 'Pizza Slice', ja: 'ピザ' },
            palette: [C.O, C.Y, C.R, C.G],
            rows: [
                '.OOOOOOOO.',
                'OOOOOOOOOO',
                '.YYYYYYYY.',
                '.YYRYYGYY.',
                '..YYYYYY..',
                '..YRYYRY..',
                '...YYYY...',
                '...YGY....',
                '....YY....',
                '....Y.....',
            ],
        },
        {
            id: 'color-10-pineapple',
            mode: 'color',
            size: 10,
            category: 'food',
            names: { 'zh-CN': '菠萝', 'zh-TW': '鳳梨', en: 'Pineapple', ja: 'パイナップル' },
            palette: [C.G, C.Y, C.O],
            rows: [
                '..G.GG.G..',
                '...GGGG...',
                '..GGGGGG..',
                '..YOYOYO..',
                '.OYOYOYOY.',
                '.YOYOYOYO.',
                '.OYOYOYOY.',
                '.YOYOYOYO.',
                '..OYOYOY..',
                '...YYYY...',
            ],
        },
        {
            id: 'color-10-car',
            mode: 'color',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '小汽车', 'zh-TW': '小汽車', en: 'Little Car', ja: 'くるま' },
            palette: [C.R, C.W, C.Y, C.K],
            rows: [
                '..........',
                '..........',
                '..RRRRRR..',
                '.RRWWRWRR.',
                'RRRRRRRRRR',
                'YRRRRRRRRY',
                'RRRRRRRRRR',
                '.KKRRRRKK.',
                '.KK....KK.',
                '..........',
            ],
        },
        {
            id: 'color-10-sailboat',
            mode: 'color',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '彩帆船', 'zh-TW': '彩帆船', en: 'Color Sailboat', ja: 'ヨット(彩)' },
            palette: [C.R, C.W, C.N, C.B],
            rows: [
                '....R.....',
                '....RR....',
                '...WWWR...',
                '..WWWWWR..',
                '.WWWWWWWR.',
                '....N.....',
                'NNNNNNNNNN',
                '.NNNNNNNN.',
                'BBBBBBBBBB',
                'BWWBBBBWWB',
            ],
        },
        {
            id: 'color-10-treasure',
            mode: 'color',
            size: 10,
            category: 'object',
            names: { 'zh-CN': '宝箱', 'zh-TW': '寶箱', en: 'Treasure Chest', ja: '宝箱' },
            palette: [C.N, C.Y, C.K],
            rows: [
                '..........',
                '.NNNNNNNN.',
                'NYYNNNNYYN',
                'NNNNNNNNNN',
                'YYYYYYYYYY',
                'NNNYYYYNNN',
                'NNNYKKYNNN',
                'NNNNYYNNNN',
                'NYYNNNNYYN',
                '.NNNNNNNN.',
            ],
        },
        {
            id: 'color-10-palm',
            mode: 'color',
            size: 10,
            category: 'nature',
            names: { 'zh-CN': '椰子树', 'zh-TW': '椰子樹', en: 'Palm Tree', ja: 'ヤシの木' },
            palette: [C.G, C.N, C.Y, C.B],
            rows: [
                '..GG..GG..',
                '.GGGGGGGG.',
                'GG..GG..GG',
                '....NN....',
                '....NN....',
                '...NN.....',
                '...NN.....',
                '..YYYYYY..',
                'YYYYYYYYYY',
                'BBBBBBBBBB',
            ],
        },
        {
            id: 'color-10-starwand',
            mode: 'color',
            size: 10,
            category: 'symbol',
            names: { 'zh-CN': '星星魔杖', 'zh-TW': '星星魔杖', en: 'Star Wand', ja: '魔法のステッキ' },
            palette: [C.Y, C.M, C.P, C.W],
            rows: [
                '......Y...',
                '.....YYY..',
                '...YYYYYYY',
                '....YYWYY.',
                '....YYMYY.',
                '...P.Y.Y..',
                '..PP......',
                '.PP.......',
                'PP........',
                'M.........',
            ],
        },
        // =========================================================================
        // EXTRA MULTICOLOR 15x15 (6 puzzles)
        // =========================================================================
        {
            id: 'color-15-parrot',
            mode: 'color',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '热带鹦鹉', 'zh-TW': '熱帶鸚鵡', en: 'Tropical Parrot', ja: 'オウム' },
            palette: [C.R, C.Y, C.B, C.K, C.W],
            rows: [
                '.....RRRR......',
                '....RRRRRR.....',
                '...RRWWKRRR....',
                '...RRWWWKKY....',
                '...RRRRRYY.....',
                '....RRRRR......',
                '...RRRRYYR.....',
                '...RRRYYYB.....',
                '...RRRYYBB.....',
                '....RRBBBB.....',
                '....RBBBBB.....',
                '.....BBBB......',
                '.....B..B......',
                '....YY..YY.....',
                '.....B.........',
            ],
        },
        {
            id: 'color-15-octopus',
            mode: 'color',
            size: 15,
            category: 'animal',
            names: { 'zh-CN': '章鱼君', 'zh-TW': '章魚君', en: 'Octopus', ja: 'タコさん' },
            palette: [C.M, C.R, C.W, C.K],
            rows: [
                '....MMMMMMM....',
                '...MMMMMMMMM...',
                '..MMMMMMMMMMM..',
                '..MMMMMMMMMMM..',
                '..MMWWMMMWWMM..',
                '..MMWKMMMWKMM..',
                '..MMMMMMMMMMM..',
                '...MMMRRRMMM...',
                '....MMMMMMM....',
                '..MM.MM.MM.MM..',
                '.MM..MM.MM..MM.',
                'MM..MM...MM..MM',
                'M...M.....M...M',
                '...............',
                '...............',
            ],
        },
        {
            id: 'color-15-volcano',
            mode: 'color',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '火山爆发', 'zh-TW': '火山爆發', en: 'Volcano', ja: '火山' },
            palette: [C.R, C.O, C.Y, C.N, C.S],
            rows: [
                '....SS...SS....',
                '...SSSS.SSSS...',
                '.....O.Y.O.....',
                '....R.OYO.R....',
                '.....ROOOR.....',
                '.....RRORR.....',
                '....NNNRNNN....',
                '...NNNNRNNNN...',
                '...NNNNORNNN...',
                '..NNNNNNRNNNN..',
                '..NNNNNNNNNNN..',
                '.NNNNNNNNNNNNN.',
                '.NNNNNNNNNNNNN.',
                'NNNNNNNNNNNNNNN',
                'NNNNNNNNNNNNNNN',
            ],
        },
        {
            id: 'color-15-lotus',
            mode: 'color',
            size: 15,
            category: 'nature',
            names: { 'zh-CN': '荷花', 'zh-TW': '荷花', en: 'Lotus', ja: '蓮の花' },
            palette: [C.M, C.W, C.Y, C.G, C.B],
            rows: [
                '.......M.......',
                '......MMM......',
                '.....MMWMM.....',
                '..M..MMWMM..M..',
                '.MMM.MMYMM.MMM.',
                '.MMWMMMYMMMWMM.',
                '..MMWMMYMMWMM..',
                '...MMMMMMMMM...',
                '....MMMMMMM....',
                '.GGGGGGGGGGGGG.',
                'GGGGGGGGGGGGGGG',
                '.GGGGGGGGGGGGG.',
                'BBBBBBBBBBBBBBB',
                'BBWWBBBBBBBWWBB',
                'BBBBBBBBBBBBBBB',
            ],
        },
        {
            id: 'color-15-wizardhat',
            mode: 'color',
            size: 15,
            category: 'object',
            names: { 'zh-CN': '魔法帽', 'zh-TW': '魔法帽', en: 'Wizard Hat', ja: '魔法使いの帽子' },
            palette: [C.P, C.Y, C.B, C.M],
            rows: [
                '.........PP....',
                '........PPP....',
                '.......PPPP....',
                '......PPPPP....',
                '......PPYPP....',
                '.....PPPPPP....',
                '.....PPPPP.....',
                '....PPBPPPP....',
                '....PPPPPPP....',
                '...PPYPPPPPP...',
                '...MMMMMMMMM...',
                '..MMYYYYYYYMM..',
                '.PPPPPPPPPPPPP.',
                'PPPPPPPPPPPPPPP',
                '...............',
            ],
        },
        {
            id: 'color-15-crystal',
            mode: 'color',
            size: 15,
            category: 'symbol',
            names: { 'zh-CN': '水晶球', 'zh-TW': '水晶球', en: 'Crystal Ball', ja: '水晶玉' },
            palette: [C.P, C.T, C.W, C.Y, C.N],
            rows: [
                '....TTTTTTT....',
                '...TTWWTTTTT...',
                '..TTWWTTTTTTT..',
                '.TTWTTTPPPTTTT.',
                '.TTTTPPYPPPTTT.',
                '.TTTTPPPPPTTTT.',
                '.TTTTTPPPTTTTT.',
                '.TTTTTTTTTTTTT.',
                '..TTTTTTTTTTT..',
                '...TTTTTTTTT...',
                '....YYYYYYY....',
                '...NNNNNNNNN...',
                '..NNNNNNNNNNN..',
                '..NNNNNNNNNNN..',
                '...............',
            ],
        },
    ];
    function findPuzzle(id) {
        const builtIn = Nonogram.PUZZLES.find(p => p.id === id);
        if (builtIn)
            return builtIn;
        const spec = parseRandomId(id);
        return spec ? generateRandomPuzzle(spec) : undefined;
    }
    Nonogram.findPuzzle = findPuzzle;
})(Nonogram || (Nonogram = {}));

// --- src/nonogram-i18n.ts ---
"use strict";
const nonogramText = {
    'zh-CN': {
        title: '单色数织',
        intro: '根据行列数字线索涂黑方格，还原经典单色像素画。内置 54 幅分组图案并支持随机生成。',
        colorTitle: '多色数织',
        colorIntro: '运用多种画笔颜色破解行列数字线索，还原绚丽彩色像素画。内置 46 幅分组图案并支持随机生成。',
        mono: '单色',
        color: '多色',
        gallery: '图案库',
        random: '随机生成',
        randomTitle: '生成随机数织',
        randomAnother: '再随机一局',
        randomSize: '棋盘尺寸',
        randomColors: '颜色数量',
        randomDensity: '填充密度',
        densityLight: '稀疏',
        densityMedium: '适中',
        densityDense: '密集',
        generateNow: '立即生成',
        colorCountLabel: '{n} 色',
        nextPuzzle: '下一幅',
        allSizes: '全部尺寸',
        allCategories: '全部分组',
        catAnimal: '动物萌宠',
        catFood: '美食甜点',
        catNature: '自然风景',
        catObject: '生活物品',
        catSymbol: '奇幻徽章',
        solved: '已解开',
        mystery: '未揭晓',
        fill: '涂色',
        cross: '标叉',
        undo: '撤销',
        hint: '提示',
        applyHint: '应用这一步',
        row: (i) => `第 ${i} 行`,
        column: (i) => `第 ${i} 列`,
        at: (r, c) => `第 ${r} 行第 ${c} 列`,
        lineHint: (line, clues, n) => `${line}的线索是「${clues}」。按现有标记，整条线有 ${n} 种合法摆法。`,
        overlap: (run, len, starts, span) => `第 ${run} 段长 ${len} 格，起点在第 ${starts} 格，无论怎样摆都会覆盖第 ${span} 格。`,
        alwaysFilled: '所有摆法都在目标格涂同一种颜色。',
        alwaysEmpty: '没有任何一段能覆盖目标格。',
        candidates: (at, row, col) => `在${at}，行线索允许「${row}」，列线索允许「${col}」。`,
        onlyCommon: '两者只有一种共同选择。',
        correction: '这一格是所在行或列唯一的标记，保留它就无解。先擦掉它，再看行列交集。',
        conflict: (line, clues) => `${line}的现有标记与线索「${clues}」冲突，找不到合法摆法。请先检查这条线上的填色和叉号。`,
        disjoint: '行列没有共同选择，请先检查两条线上的标记。',
        trial: (at, a, b, n, line, clues) => `${at}只可能${a}或${b}。假设${a}，逐行逐列填入唯一可能的格子。推完 ${n} 格后，${line}的线索「${clues}」已无合法摆法，排除这种假设。`,
        impossible: (at) => `${at}的两种候选都与其他线索矛盾。请检查此前的标记。`,
        stalled: '逐行逐列检查后，每个未标记的格子仍有至少两种选择。当前推理无法确定下一步。',
        conclusion: (at, value) => `所以${at}应当${value}。`,
        paint: (name) => `涂成${name}`,
        reset: '重置',
        progress: '填色进度',
        palette: '当前画笔颜色',
        winTitle: '图案完成！',
        winDesc: '你成功还原了「{name}」！',
        monoRule: '同色连续段之间至少留 1 个空格。点击或拖拽涂色，右键标叉。',
        colorRule: '同色段之间至少留 1 格空白，不同颜色的段可以直接相邻。',
        settings: '数织设置',
        autoCross: '完成行列自动补叉',
        autoCrossHelp: '当某一行或列的线索全部满足时，自动将其余空格标为叉号。',
        dragLock: '拖拽锁定行或列',
        dragLockHelp: '按住拖动时自动锁定到同一行或同一列，防止涂偏。',
        helpRules: '每行左侧和每列顶部的数字，按顺序表示该行或该列中每段连续色块的长度。',
        helpColor: '单色模式下，相邻两段之间至少有 1 个空格；多色模式下，相同颜色的两段之间至少有 1 个空格，不同颜色的色块可以直接紧挨在一起。',
        helpControls: '左键点击或拖拽填色，再次点击同色格擦除；右键或切换到「标叉」标记空白格。滚轮或双指捏合缩放画布，鼠标左右键同时按住或双指拖动可平移。支持方向键移动、空格/回车涂色、X 标叉、数字键 1-5 切换颜色、Z 撤销。',
        colorN: '颜色 {n}',
        filled: '已填色',
        crossed: '已标叉',
        blank: '空白',
        confirmReset: '清空当前画板并重新开始这幅图案吗？',
    },
    'zh-TW': {
        title: '單色數織',
        intro: '根據行列數字線索塗黑方格，還原經典單色像素畫。內建 54 幅分組圖案並支援隨機生成。',
        colorTitle: '多色數織',
        colorIntro: '運用多種畫筆顏色破解行列數字線索，還原絢麗彩色像素畫。內建 46 幅分組圖案並支援隨機生成。',
        mono: '單色',
        color: '多色',
        gallery: '圖案庫',
        random: '隨機生成',
        randomTitle: '生成隨機數織',
        randomAnother: '再隨機一局',
        randomSize: '棋盤尺寸',
        randomColors: '顏色數量',
        randomDensity: '填充密度',
        densityLight: '稀疏',
        densityMedium: '適中',
        densityDense: '密集',
        generateNow: '立即生成',
        colorCountLabel: '{n} 色',
        nextPuzzle: '下一幅',
        allSizes: '全部尺寸',
        allCategories: '全部分組',
        catAnimal: '動物萌寵',
        catFood: '美食甜點',
        catNature: '自然風景',
        catObject: '生活物品',
        catSymbol: '奇幻徽章',
        solved: '已解開',
        mystery: '未揭曉',
        fill: '塗色',
        cross: '標叉',
        undo: '復原',
        hint: '提示',
        applyHint: '套用這一步',
        row: (i) => `第 ${i} 行`,
        column: (i) => `第 ${i} 列`,
        at: (r, c) => `第 ${r} 行第 ${c} 列`,
        lineHint: (line, clues, n) => `${line}的線索是「${clues}」。按目前標記，整條線有 ${n} 種合法排法。`,
        overlap: (run, len, starts, span) => `第 ${run} 段長 ${len} 格，起點在第 ${starts} 格，怎麼排都會覆蓋第 ${span} 格。`,
        alwaysFilled: '所有排法都在目標格填同一種顏色。',
        alwaysEmpty: '沒有任何一段能覆蓋目標格。',
        candidates: (at, row, col) => `在${at}，行線索允許「${row}」，列線索允許「${col}」。`,
        onlyCommon: '兩者只有一種共同選擇。',
        correction: '這格是所在行或列唯一的標記，保留它就無解。先擦掉它，再看行列交集。',
        conflict: (line, clues) => `${line}的現有標記與線索「${clues}」衝突，找不到合法排法。請先檢查這條線上的填色和叉號。`,
        disjoint: '行列沒有共同選擇，請先檢查兩條線上的標記。',
        trial: (at, a, b, n, line, clues) => `${at}只可能${a}或${b}。假設${a}，逐行逐列填入唯一可能的格子。推完 ${n} 格後，${line}的線索「${clues}」已無合法排法，排除這種假設。`,
        impossible: (at) => `${at}的兩種候選都與其他線索矛盾。請檢查先前的標記。`,
        stalled: '逐行逐列檢查後，每個未標記的格子仍有至少兩種選擇。目前的推理無法確定下一步。',
        conclusion: (at, value) => `所以${at}應當${value}。`,
        paint: (name) => `塗成${name}`,
        reset: '重設',
        progress: '填色進度',
        palette: '目前畫筆顏色',
        winTitle: '圖案完成！',
        winDesc: '你成功還原了「{name}」！',
        monoRule: '同色連續段之間至少留 1 個空格。點擊或拖曳塗色，右鍵標叉。',
        colorRule: '同色段之間至少留 1 格空白，不同顏色的段可以直接相鄰。',
        settings: '數織設定',
        autoCross: '完成行列自動補叉',
        autoCrossHelp: '當某一行或列的線索全部滿足時，自動將其餘空格標為叉號。',
        dragLock: '拖曳鎖定行或列',
        dragLockHelp: '按住拖動時自動鎖定到同一行或同一列，避免塗偏。',
        helpRules: '每行左側和每列頂部的數字，按順序表示該行或該列中每段連續色塊的長度。',
        helpColor: '單色模式下，相鄰兩段之間至少有 1 個空格；多色模式下，相同顏色的兩段之間至少有 1 個空格，不同顏色的色塊可以直接緊挨在一起。',
        helpControls: '左鍵點擊或拖曳填色，再次點擊同色格擦除；右鍵或切換到「標叉」標記空白格。滾輪或雙指縮放畫布，滑鼠左右鍵同時按住或雙指拖動可平移。支援方向鍵移動、空白/Enter 塗色、X 標叉、數字鍵 1-5 切換顏色、Z 復原。',
        colorN: '顏色 {n}',
        filled: '已填色',
        crossed: '已標叉',
        blank: '空白',
        confirmReset: '清空目前畫板並重新開始這幅圖案嗎？',
    },
    en: {
        title: 'Nonogram',
        intro: 'Fill squares using row and column clues to reveal classic monochrome pixel art. Includes 54 grouped puzzles and random generation.',
        colorTitle: 'Color Nonogram',
        colorIntro: 'Paint with multiple colors to solve row and column clues and reveal vibrant pixel art. Includes 46 grouped puzzles and random generation.',
        mono: 'Mono',
        color: 'Color',
        gallery: 'Puzzles',
        random: 'Random',
        randomTitle: 'Generate random puzzle',
        randomAnother: 'New random',
        randomSize: 'Board size',
        randomColors: 'Colors',
        randomDensity: 'Fill density',
        densityLight: 'Light',
        densityMedium: 'Medium',
        densityDense: 'Dense',
        generateNow: 'Generate',
        colorCountLabel: '{n} colors',
        nextPuzzle: 'Next',
        allSizes: 'All sizes',
        allCategories: 'All groups',
        catAnimal: 'Animals',
        catFood: 'Food',
        catNature: 'Nature',
        catObject: 'Objects',
        catSymbol: 'Fantasy & Icons',
        solved: 'Solved',
        mystery: 'Unsolved',
        fill: 'Fill',
        cross: 'Cross',
        undo: 'Undo',
        hint: 'Hint',
        applyHint: 'Apply this step',
        row: (i) => `Row ${i}`,
        column: (i) => `Column ${i}`,
        at: (r, c) => `row ${r}, column ${c}`,
        lineHint: (line, clues, n) => `${line} has clues [${clues}]. With the current marks, ${n} arrangement${n === 1 ? ' fits' : 's fit'}. `,
        overlap: (run, len, starts, span) => `Run ${run} spans ${len} square${len === 1 ? '' : 's'}. Its start is within ${starts}, so it always covers position ${span}. `,
        alwaysFilled: 'Every arrangement gives the target the same color. ',
        alwaysEmpty: 'No run can cover the target. ',
        candidates: (at, row, col) => `At ${at}, the row allows [${row}] and the column allows [${col}]. `,
        onlyCommon: 'Only one choice works for both. ',
        correction: 'Keeping this mark alone makes a line impossible. Remove it before comparing the row and column. ',
        conflict: (line, clues) => `${line} cannot satisfy [${clues}] with the current marks. Check the colors and crosses on that line.`,
        disjoint: 'These sets do not overlap. Check the marks in this row and column.',
        trial: (at, a, b, n, line, clues) => `At ${at} only “${a}” or “${b}” is possible. Try “${a}” and fill the forced squares row by row and column by column. After ${n} such moves, ${line} cannot fit [${clues}]. This rules out “${a}”. `,
        impossible: (at) => `Both choices at ${at} contradict the clues. Check your earlier marks.`,
        stalled: 'Each unmarked square still has at least two choices after checking its row and column. This check cannot force another move.',
        conclusion: (at, value) => `So the move at ${at} is “${value}”.`,
        paint: (name) => `Fill with ${name}`,
        reset: 'Reset',
        progress: 'Progress',
        palette: 'Brush color',
        winTitle: 'Picture complete!',
        winDesc: 'You revealed "{name}"!',
        monoRule: 'Leave at least 1 empty cell between runs. Click or drag to fill, right-click to cross.',
        colorRule: 'Same-color runs need at least 1 gap; different colors can touch directly.',
        settings: 'Nonogram settings',
        autoCross: 'Auto-cross finished lines',
        autoCrossHelp: 'Automatically mark remaining blank cells with crosses once a row or column matches its clues.',
        dragLock: 'Lock drag to row or column',
        dragLockHelp: 'Keep drag strokes aligned to a single row or column to prevent accidental slips.',
        helpRules: 'Numbers along each row and column list the lengths of consecutive filled blocks in order.',
        helpColor: 'In Monochrome mode, consecutive groups have at least one blank cell between them. In Color mode, same-color groups need at least one gap, while different colors may touch directly.',
        helpControls: 'Left-click or drag to fill (click again to erase). Right-click or switch to Cross to mark empty cells. Scroll or pinch to zoom; hold both left and right mouse buttons (or use two fingers) to pan. Use arrow keys, Space/Enter, X, 1–5, and Z.',
        colorN: 'Color {n}',
        filled: 'Filled',
        crossed: 'Crossed',
        blank: 'Blank',
        confirmReset: 'Clear the board and restart this puzzle?',
    },
    ja: {
        title: 'モノクロ数織',
        intro: '縦横の数字を手がかりにマスを塗りつぶしてドット絵を完成させよう。54 問のテーマ別パズルとランダム生成に対応。',
        colorTitle: 'カラー数織',
        colorIntro: '複数の色を使い分けて数字のヒントからカラフルなドット絵を復元しよう。46 問のテーマ別パズルとランダム生成に対応。',
        mono: 'モノクロ',
        color: 'カラー',
        gallery: 'パズル一覧',
        random: 'ランダム生成',
        randomTitle: 'ランダムパズル生成',
        randomAnother: 'もう1問生成',
        randomSize: '盤面サイズ',
        randomColors: '色数',
        randomDensity: '塗り密度',
        densityLight: '少なめ',
        densityMedium: '標準',
        densityDense: '多め',
        generateNow: '生成して開始',
        colorCountLabel: '{n} 色',
        nextPuzzle: '次の問題',
        allSizes: 'すべて',
        allCategories: '全グループ',
        catAnimal: 'どうぶつ',
        catFood: 'たべもの',
        catNature: 'しぜん',
        catObject: 'アイテム',
        catSymbol: 'シンボル・幻想',
        solved: 'クリア済み',
        mystery: '未クリア',
        fill: '塗る',
        cross: '×印',
        undo: '戻す',
        hint: 'ヒント',
        applyHint: 'この手を適用',
        row: (i) => `${i} 行目`,
        column: (i) => `${i} 列目`,
        at: (r, c) => `${r} 行 ${c} 列`,
        lineHint: (line, clues, n) => `${line}のヒントは「${clues}」です。今の印に合う並べ方は ${n} 通りです。`,
        overlap: (run, len, starts, span) => `${run} 番目のかたまりは ${len} マス分で、先頭は ${starts} マス目の範囲にあります。どの並べ方でも ${span} マス目を含みます。`,
        alwaysFilled: 'どの並べ方でも対象のマスは同じ色です。',
        alwaysEmpty: '対象のマスに届くかたまりがありません。',
        candidates: (at, row, col) => `${at} は行から「${row}」、列から「${col}」が候補になります。`,
        onlyCommon: '共通の候補は一つです。',
        correction: 'この印だけで行か列のヒントと矛盾します。いったん消して行と列を比べます。',
        conflict: (line, clues) => `${line}の印とヒント「${clues}」を満たす並べ方がありません。色と×印を確認してください。`,
        disjoint: '共通の候補がありません。この行と列の印を確認してください。',
        trial: (at, a, b, n, line, clues) => `${at} の候補は「${a}」と「${b}」です。「${a}」と仮定し、行と列で確定するマスを順に埋めると、${n} マス後に ${line} の「${clues}」と矛盾するため、この仮定は除外できます。`,
        impossible: (at) => `${at} のどちらの候補もヒントと矛盾します。以前の印を確認してください。`,
        stalled: '行と列を調べても、未確定の各マスに候補が二つ以上残ります。この方法では次の手を確定できません。',
        conclusion: (at, value) => `したがって ${at} は「${value}」です。`,
        paint: (name) => `${name}で塗る`,
        reset: 'リセット',
        progress: '進行度',
        palette: 'ペンの色',
        winTitle: '完成！',
        winDesc: '「{name}」が完成しました！',
        monoRule: '同じ色の連続するマスの間には 1 マス以上の空白が必要です。ドラッグで連続塗り、右クリックで×。',
        colorRule: '同じ色同士は 1 マス以上空けますが、異なる色同士は隣り合って塗れます。',
        settings: 'お絵かきロジック設定',
        autoCross: '完成した行・列に自動で×を付ける',
        autoCrossHelp: '数字の条件を満たした行や列の空きマスに自動で×印を付けます。',
        dragLock: 'ドラッグを縦・横に固定',
        dragLockHelp: 'ドラッグ操作を同じ行または同じ列にロックしてズレを防ぎます。',
        helpRules: '行の左と列の上にある数字は、その列に並ぶ塗りつぶしマスの連続数を順番に表しています。',
        helpColor: 'モノクロでは数字と数字の間に 1 マス以上の空白が必要です。カラーでは同じ色同士は 1 マス以上空け、違う色同士は隙間なく並べられます。',
        helpControls: '左クリック・ドラッグで塗りつぶし（同色クリックで消去）、右クリックまたは「×印」で空白マーク。ホイールやピンチ操作で拡大縮小、左右同時押しドラッグや2本指ドラッグで盤面を移動できます。矢印キー・Space/Enter・X・1〜5・Z にも対応。',
        colorN: '色 {n}',
        filled: '塗り済み',
        crossed: '×印',
        blank: '空白',
        confirmReset: '盤面をクリアして最初からやり直しますか？',
    },
};
function explainNonogramHint(game, step, locale) {
    const h = nonogramText[locale];
    const mono = game.puzzle.mode === 'mono';
    const color = (n) => h.colorN.replace('{n}', String(n));
    const state = (n) => n <= 0 ? h.cross : mono ? h.fill : h.paint(color(n));
    const options = (mask) => Array.from({ length: game.puzzle.palette.length + 1 }, (_, i) => i)
        .filter(i => mask & (1 << i)).map(state).join(' / ');
    const clues = (axis, i) => (axis === 'row' ? game.rowClues[i] : game.colClues[i])
        .map(c => mono ? String(c.count) : `${color(c.color)} × ${c.count}`).join(' · ') || '0';
    const range = (a, b) => a === b ? String(a + 1) : `${a + 1}–${b + 1}`;
    if ('problem' in step) {
        if (step.problem === 'stalled')
            return h.stalled;
        if (step.problem === 'conflict')
            return h.conflict(h[step.axis](step.line + 1), clues(step.axis, step.line));
    }
    const r = Math.floor(step.index / game.width);
    const c = step.index % game.width;
    const at = h.at(r + 1, c + 1);
    if ('problem' in step && step.problem === 'impossible')
        return h.impossible(at);
    if ('problem' in step)
        return h.candidates(at, options(step.rowMask), options(step.colMask)) + h.disjoint;
    const reason = step.reason;
    const conclusion = h.conclusion(at, state(step.value));
    if (reason.kind === 'trial') {
        return h.trial(at, state(reason.rejected), state(step.value), reason.forced, h[reason.axis](reason.line + 1), clues(reason.axis, reason.line)) + conclusion;
    }
    if (reason.kind === 'intersection') {
        return (step.fixed ? h.correction : '') +
            h.candidates(at, options(reason.rowMask), options(reason.colMask)) + h.onlyCommon + conclusion;
    }
    const i = reason.axis === 'row' ? r : c;
    const intro = h.lineHint(h[reason.axis](i + 1), clues(reason.axis, i), reason.placements);
    const run = reason.overlap;
    const why = run
        ? h.overlap(run.run + 1, run.length, range(run.first, run.last), range(run.last, run.first + run.length - 1))
        : step.value === Nonogram.CROSS ? h.alwaysEmpty : h.alwaysFilled;
    return intro + why + conclusion;
}

// --- src/nonogram-ui.ts ---
"use strict";
function nonogramGames() {
    const modeKeys = {
        mono: 'nonogram.mono.v1',
        color: 'nonogram.color.v1',
    };
    const legacyKey = 'nonogram.v1';
    const prefsKey = 'nonogram.prefs.v1';
    const solvedKey = 'nonogram.solved.v1';
    const root = get('#nonogram');
    const board = get('#nonoBoard');
    const canvas = get('#nonoCanvas');
    const ctx = canvas.getContext('2d');
    const overlay = get('#nonoOverlay');
    const paletteWrap = get('#nonoPaletteWrap');
    const paletteEl = get('#nonoPalette');
    const locale = () => document.documentElement.lang;
    const text = () => nonogramText[locale()];
    const savedPrefs = read(prefsKey);
    let autoCross = !isObject(savedPrefs) || savedPrefs.autoCross !== false;
    let dragLock = !isObject(savedPrefs) || savedPrefs.dragLock !== false;
    const savePrefs = () => save(prefsKey, { autoCross, dragLock });
    const savedSolved = read(solvedKey);
    const solvedIds = new Set(Array.isArray(savedSolved) ? savedSolved.filter((x) => typeof x === 'string') : []);
    const saveSolved = () => save(solvedKey, [...solvedIds]);
    const puzzlesOf = (mode) => Nonogram.PUZZLES.filter(p => p.mode === mode);
    function loadSlot(mode) {
        const raw = read(modeKeys[mode]) ?? read(legacyKey);
        const restored = isObject(raw) ? Nonogram.Game.restore(raw.game, Nonogram.findPuzzle) : null;
        const valid = restored && restored.puzzle.mode === mode ? restored : null;
        const game = valid ?? new Nonogram.Game(puzzlesOf(mode)[0]);
        if (!valid && autoCross)
            game.fillZeroLines();
        return {
            game,
            randSize: game.puzzle.size,
            randColors: mode === 'color' ? Math.max(2, game.puzzle.palette.length) : 1,
            randDensity: Nonogram.parseRandomId(game.puzzle.id)?.density ?? 'medium',
        };
    }
    const slots = {
        mono: loadSlot('mono'),
        color: loadSlot('color'),
    };
    let currentMode = 'mono';
    let game = slots.mono.game;
    let tool = 'fill';
    let activeColor = 1;
    let focusRow = 0;
    let focusCol = 0;
    let keyboardFocus = false;
    let hoverRow = -1;
    let hoverCol = -1;
    // Hint pulse animation state
    let hintCell = -1;
    let hintUntil = 0;
    // Canvas layout metrics in CSS pixels
    let layout = {
        cssW: 400,
        cssH: 400,
        clueW: 96,
        clueH: 96,
        gridX: 96,
        gridY: 96,
        cell: 30,
        totalW: 246,
        totalH: 246,
    };
    // Viewport zoom & pan state
    const MIN_ZOOM = 1;
    const MAX_ZOOM = 3;
    let zoom = 1;
    let panX = 0;
    let panY = 0;
    // Mouse chord (left + right button) pan state
    let mousePanning = false;
    let chordCooldown = false;
    let panLastX = 0;
    let panLastY = 0;
    // Mobile two-finger pinch zoom & pan state
    const activeTouches = new Map();
    let pinchActive = false;
    let pinchCooldown = false;
    let pinchDist = 0;
    let pinchMidX = 0;
    let pinchMidY = 0;
    // Drag painting state
    let dragging = false;
    let dragPointerId = -1;
    let dragValue = 0;
    let dragStartR = -1;
    let dragStartC = -1;
    let dragAxis = 'none';
    let dragEdits = new Map();
    let dragOriginCells = [];
    function resetViewport() {
        zoom = 1;
        panX = 0;
        panY = 0;
        mousePanning = false;
        chordCooldown = false;
        pinchActive = false;
        pinchCooldown = false;
        activeTouches.clear();
        canvas.classList.remove('panning');
    }
    const slot = () => slots[currentMode];
    function contrastInk(hex) {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16) || 0;
        const g = parseInt(clean.slice(2, 4), 16) || 0;
        const b = parseInt(clean.slice(4, 6), 16) || 0;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return lum > 0.62 ? '#16201d' : '#ffffff';
    }
    function resumable(mode) {
        const { game } = slots[mode];
        return !game.won && game.hasProgress();
    }
    function persist(mode = currentMode) {
        save(modeKeys[mode], { game: slots[mode].game.toJSON(), resumable: resumable(mode) });
    }
    window.addEventListener('pagehide', () => { if (!root.hidden)
        persist(); });
    function selectPuzzle(puzzle) {
        closeModal();
        const s = slot();
        game = s.game = new Nonogram.Game(puzzle);
        if (autoCross)
            game.fillZeroLines();
        activeColor = 1;
        tool = 'fill';
        focusRow = focusCol = 0;
        hoverRow = hoverCol = -1;
        hintCell = -1;
        resetViewport();
        persist();
        render();
    }
    function nextPuzzleInMode(mode) {
        const list = puzzlesOf(mode);
        const curIdx = list.findIndex(p => p.id === slots[mode].game.puzzle.id);
        for (let offset = 1; offset <= list.length; offset++) {
            const candidate = list[(curIdx + offset) % list.length];
            if (!solvedIds.has(candidate.id))
                return candidate;
        }
        return list[(curIdx + 1) % list.length];
    }
    function onWin() {
        if (!Nonogram.isRandomPuzzle(game.puzzle.id)) {
            solvedIds.add(game.puzzle.id);
            saveSolved();
        }
        tone(523.25, 0);
        tone(659.25, 0.1);
        tone(783.99, 0.2);
        tone(1046.5, 0.32);
    }
    // ---------------------------------------------------------------------------
    // Canvas rendering
    // ---------------------------------------------------------------------------
    function roundRectPath(x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }
    function readThemeTokens() {
        const cs = getComputedStyle(document.body);
        const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
        const dark = document.body.dataset.mode === 'dark';
        return {
            dark,
            surface: v('--surface', dark ? '#1b2024' : '#ffffff'),
            key: v('--key', dark ? '#242b30' : '#eff5f2'),
            wash: v('--wash', dark ? '#223632' : '#e8f3ee'),
            accent: v('--accent', '#18765f'),
            deep: v('--deep', '#125e4c'),
            ink: v('--ink', dark ? '#eef3f1' : '#1b2c28'),
            muted: v('--muted', dark ? '#98aaa4' : '#5c706a'),
            grid: v('--grid', dark ? '#7e938c' : '#374c46'),
            line: v('--line', dark ? '#3a4642' : '#bdc9c4'),
        };
    }
    function computeLayout(cssW, cssH) {
        const n = game.width;
        const maxRowClues = Math.max(1, ...game.rowClues.map(c => c.length));
        const maxColClues = Math.max(1, ...game.colClues.map(c => c.length));
        const pad = 4;
        const usable = Math.max(120, Math.min(cssW, cssH) - pad * 2);
        // Cap per-cell size so small/medium boards stay compact and crisp (comparable to Minesweeper's 38px tiles)
        const maxCell = n <= 5 ? 44 : n <= 10 ? 34 : 28;
        const clueScale = 0.66;
        const rowUnits = Math.max(2.1, maxRowClues * clueScale + 0.35);
        const colUnits = Math.max(2.1, maxColClues * clueScale + 0.35);
        const fitCell = Math.min(usable / (n + rowUnits), usable / (n + colUnits));
        const cell = Math.max(12, Math.floor(Math.min(maxCell, fitCell)));
        const clueW = Math.floor(rowUnits * cell);
        const clueH = Math.floor(colUnits * cell);
        const gridW = cell * n;
        const gridH = cell * n;
        const totalW = clueW + gridW;
        const totalH = clueH + gridH;
        const offsetX = Math.floor((cssW - totalW) / 2);
        const offsetY = Math.floor((cssH - totalH) / 2);
        layout = {
            cssW,
            cssH,
            clueW,
            clueH,
            gridX: offsetX + clueW,
            gridY: offsetY + clueH,
            cell,
            totalW,
            totalH,
        };
    }
    function clampPan() {
        if (zoom < MIN_ZOOM)
            zoom = MIN_ZOOM;
        const scaledW = layout.totalW * zoom;
        const scaledH = layout.totalH * zoom;
        const keepX = Math.min(72, Math.min(scaledW, layout.cssW) * 0.25);
        const keepY = Math.min(72, Math.min(scaledH, layout.cssH) * 0.25);
        const maxX = Math.max(0, (layout.cssW + scaledW) / 2 - keepX);
        const maxY = Math.max(0, (layout.cssH + scaledH) / 2 - keepY);
        panX = Math.max(-maxX, Math.min(maxX, panX));
        panY = Math.max(-maxY, Math.min(maxY, panY));
    }
    function screenToBoard(screenX, screenY) {
        const cx = layout.cssW / 2;
        const cy = layout.cssH / 2;
        return {
            x: (screenX - cx - panX) / zoom + cx,
            y: (screenY - cy - panY) / zoom + cy,
        };
    }
    function zoomAt(nextZoom, screenX, screenY) {
        const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
        const pt = screenToBoard(screenX, screenY);
        const cx = layout.cssW / 2;
        const cy = layout.cssH / 2;
        zoom = clamped;
        panX = screenX - cx - (pt.x - cx) * zoom;
        panY = screenY - cy - (pt.y - cy) * zoom;
        clampPan();
        drawCanvas();
    }
    function drawCanvas() {
        if (root.hidden)
            return;
        const rect = board.getBoundingClientRect();
        const cssW = Math.floor(rect.width);
        const cssH = Math.floor(rect.height);
        if (cssW < 40 || cssH < 40)
            return;
        const dpr = window.devicePixelRatio || 1;
        const pxW = Math.round(cssW * dpr);
        const pxH = Math.round(cssH * dpr);
        if (canvas.width !== pxW || canvas.height !== pxH) {
            canvas.width = pxW;
            canvas.height = pxH;
        }
        computeLayout(cssW, cssH);
        clampPan();
        const { clueW, clueH, gridX, gridY, cell } = layout;
        const n = game.width;
        const gridW = cell * n;
        const gridH = cell * n;
        const leftX = gridX - clueW;
        const topY = gridY - clueH;
        const tk = readThemeTokens();
        const m = text();
        const isColor = currentMode === 'color';
        const activeR = !game.won ? (hoverRow >= 0 ? hoverRow : (keyboardFocus ? focusRow : -1)) : -1;
        const activeC = !game.won ? (hoverCol >= 0 ? hoverCol : (keyboardFocus ? focusCol : -1)) : -1;
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, cssW, cssH);
        // Apply viewport zoom & pan centered on canvas
        if (zoom !== 1 || panX !== 0 || panY !== 0) {
            ctx.translate(cssW / 2 + panX, cssH / 2 + panY);
            ctx.scale(zoom, zoom);
            ctx.translate(-cssW / 2, -cssH / 2);
        }
        // Outer rounded board backdrop
        ctx.save();
        roundRectPath(leftX, topY, clueW + gridW, clueH + gridH, 10);
        ctx.clip();
        // Base backgrounds
        ctx.fillStyle = tk.key;
        ctx.fillRect(leftX, topY, clueW + gridW, clueH + gridH);
        ctx.fillStyle = tk.surface;
        ctx.fillRect(gridX, gridY, gridW, gridH);
        // Active row / col highlight bands
        if (activeR >= 0) {
            ctx.fillStyle = tk.wash;
            ctx.fillRect(leftX, gridY + activeR * cell, clueW + gridW, cell);
        }
        if (activeC >= 0) {
            ctx.fillStyle = tk.wash;
            ctx.fillRect(gridX + activeC * cell, topY, cell, clueH + gridH);
        }
        // Corner info (size + mode)
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const cornerCx = leftX + clueW / 2;
        const cornerCy = topY + clueH / 2;
        ctx.fillStyle = tk.accent;
        ctx.font = `700 ${Math.max(11, Math.min(18, Math.floor(clueW * 0.19)))}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillText(`${n}×${n}`, cornerCx, cornerCy - Math.min(10, clueH * 0.1));
        ctx.fillStyle = tk.muted;
        ctx.font = `600 ${Math.max(10, Math.min(13, Math.floor(clueW * 0.13)))}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillText(isColor ? m.color : m.mono, cornerCx, cornerCy + Math.min(11, clueH * 0.12));
        // Row & column clue numbers
        const monoFill = tk.dark ? tk.accent : tk.deep;
        const numFontSize = Math.max(9, Math.min(15, Math.floor(cell * 0.44)));
        const drawStrike = (cx, cy, halfW, color) => {
            ctx.save();
            ctx.globalAlpha = 0.88;
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(1.6, numFontSize * 0.14);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - halfW, cy);
            ctx.lineTo(cx + halfW, cy);
            ctx.stroke();
            ctx.restore();
        };
        // Column clues
        for (let c = 0; c < n; c++) {
            const clues = game.colClues[c];
            const status = game.colStatus(c);
            const cx = gridX + c * cell + cell / 2;
            const count = Math.max(1, clues.length);
            const slotH = Math.min(cell * 0.72, (clueH - 8) / count);
            const badgeW = Math.min(cell - 4, Math.max(numFontSize + 5, slotH * 0.92));
            const badgeH = Math.min(slotH - 2, badgeW);
            if (clues.length === 0) {
                const cy = gridY - slotH / 2 - 2;
                ctx.globalAlpha = status.complete ? 0.42 : 0.7;
                ctx.fillStyle = tk.muted;
                ctx.font = `600 ${numFontSize}px "Segoe UI", system-ui, sans-serif`;
                ctx.fillText('0', cx, cy);
                ctx.globalAlpha = 1;
                if (status.complete)
                    drawStrike(cx, cy, Math.max(5, numFontSize * 0.46), tk.muted);
            }
            else {
                for (let k = 0; k < clues.length; k++) {
                    const clue = clues[k];
                    const idxFromBottom = clues.length - 1 - k;
                    const cy = gridY - 4 - idxFromBottom * slotH - slotH / 2;
                    const matched = status.complete || status.flags[k];
                    const fontSize = Math.min(numFontSize, Math.floor(badgeH * 0.85));
                    const textStr = String(clue.count);
                    ctx.globalAlpha = matched ? 0.42 : 1;
                    let strikeColor = tk.ink;
                    if (isColor) {
                        const hex = game.puzzle.palette[clue.color - 1].hex;
                        ctx.fillStyle = hex;
                        roundRectPath(cx - badgeW / 2, cy - badgeH / 2, badgeW, badgeH, 4);
                        ctx.fill();
                        strikeColor = contrastInk(hex);
                        ctx.fillStyle = strikeColor;
                    }
                    else {
                        ctx.fillStyle = tk.ink;
                    }
                    ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
                    ctx.fillText(textStr, cx, cy + 0.5);
                    ctx.globalAlpha = 1;
                    if (matched) {
                        const halfW = isColor
                            ? Math.max(5, badgeW * 0.42)
                            : Math.max(5, Math.min(cell * 0.36, ctx.measureText(textStr).width * 0.65 + 2));
                        drawStrike(cx, cy + 0.5, halfW, strikeColor);
                    }
                }
            }
        }
        // Row clues
        for (let r = 0; r < n; r++) {
            const clues = game.rowClues[r];
            const status = game.rowStatus(r);
            const cy = gridY + r * cell + cell / 2;
            const count = Math.max(1, clues.length);
            const slotW = Math.min(cell * 0.72, (clueW - 8) / count);
            const badgeH = Math.min(cell - 4, Math.max(numFontSize + 5, slotW * 0.92));
            const badgeW = Math.min(slotW - 2, badgeH);
            if (clues.length === 0) {
                const cx = gridX - slotW / 2 - 2;
                ctx.globalAlpha = status.complete ? 0.42 : 0.7;
                ctx.fillStyle = tk.muted;
                ctx.font = `600 ${numFontSize}px "Segoe UI", system-ui, sans-serif`;
                ctx.fillText('0', cx, cy + 0.5);
                ctx.globalAlpha = 1;
                if (status.complete)
                    drawStrike(cx, cy + 0.5, Math.max(5, numFontSize * 0.46), tk.muted);
            }
            else {
                for (let k = 0; k < clues.length; k++) {
                    const clue = clues[k];
                    const idxFromRight = clues.length - 1 - k;
                    const cx = gridX - 4 - idxFromRight * slotW - slotW / 2;
                    const matched = status.complete || status.flags[k];
                    const fontSize = Math.min(numFontSize, Math.floor(badgeW * 0.85));
                    const textStr = String(clue.count);
                    ctx.globalAlpha = matched ? 0.42 : 1;
                    let strikeColor = tk.ink;
                    if (isColor) {
                        const hex = game.puzzle.palette[clue.color - 1].hex;
                        ctx.fillStyle = hex;
                        roundRectPath(cx - badgeW / 2, cy - badgeH / 2, badgeW, badgeH, 4);
                        ctx.fill();
                        strikeColor = contrastInk(hex);
                        ctx.fillStyle = strikeColor;
                    }
                    else {
                        ctx.fillStyle = tk.ink;
                    }
                    ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
                    ctx.fillText(textStr, cx, cy + 0.5);
                    ctx.globalAlpha = 1;
                    if (matched) {
                        const halfW = isColor
                            ? Math.max(5, badgeW * 0.42)
                            : Math.max(5, Math.min(slotW * 0.44, ctx.measureText(textStr).width * 0.65 + 2));
                        drawStrike(cx, cy + 0.5, halfW, strikeColor);
                    }
                }
            }
        }
        // Cells (filled pixels & crosses)
        const now = performance.now();
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const idx = game.index(r, c);
                const val = game.cells[idx];
                const x = gridX + c * cell;
                const y = gridY + r * cell;
                if (val > 0) {
                    ctx.fillStyle = isColor ? (game.puzzle.palette[val - 1]?.hex ?? monoFill) : monoFill;
                    if (game.won) {
                        ctx.fillRect(x, y, cell + 0.4, cell + 0.4);
                    }
                    else {
                        const inset = cell >= 20 ? 1.5 : 0.75;
                        roundRectPath(x + inset, y + inset, cell - inset * 2, cell - inset * 2, Math.min(4, cell * 0.14));
                        ctx.fill();
                    }
                }
                else if (val === Nonogram.CROSS && !game.won) {
                    const padX = cell * 0.28;
                    ctx.strokeStyle = tk.muted;
                    ctx.globalAlpha = 0.72;
                    ctx.lineWidth = Math.max(1.5, cell * 0.075);
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(x + padX, y + padX);
                    ctx.lineTo(x + cell - padX, y + cell - padX);
                    ctx.moveTo(x + cell - padX, y + padX);
                    ctx.lineTo(x + padX, y + cell - padX);
                    ctx.stroke();
                    ctx.globalAlpha = 1;
                }
                // Hint highlight pulse
                if (idx === hintCell && now < hintUntil) {
                    const alpha = Math.max(0, (hintUntil - now) / 700);
                    ctx.strokeStyle = '#f5c418';
                    ctx.globalAlpha = alpha;
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
                    ctx.globalAlpha = 1;
                }
            }
        }
        // Grid & clue divider lines (hidden on win inside grid for crisp pixel art reveal)
        for (let i = 1; i < n; i++) {
            const major = i % 5 === 0;
            const x = gridX + i * cell + 0.5;
            const y = gridY + i * cell + 0.5;
            // Clue strip dividers
            ctx.strokeStyle = major ? tk.grid : tk.line;
            ctx.lineWidth = major ? 1.8 : 0.8;
            ctx.beginPath();
            ctx.moveTo(x, topY);
            ctx.lineTo(x, gridY);
            ctx.moveTo(leftX, y);
            ctx.lineTo(gridX, y);
            ctx.stroke();
            // Main grid lines
            if (!game.won) {
                ctx.strokeStyle = major ? tk.grid : tk.line;
                ctx.lineWidth = major ? 2 : 0.9;
                ctx.beginPath();
                ctx.moveTo(x, gridY);
                ctx.lineTo(x, gridY + gridH);
                ctx.moveTo(gridX, y);
                ctx.lineTo(gridX + gridW, y);
                ctx.stroke();
            }
        }
        // Bold axes separating clues from grid
        ctx.strokeStyle = game.won ? tk.accent : tk.grid;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gridX, topY);
        ctx.lineTo(gridX, gridY + gridH);
        ctx.moveTo(leftX, gridY);
        ctx.lineTo(gridX + gridW, gridY);
        ctx.stroke();
        // Keyboard focus ring
        if (keyboardFocus && !game.won) {
            const fx = gridX + focusCol * cell;
            const fy = gridY + focusRow * cell;
            ctx.strokeStyle = tk.accent;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(fx + 1.5, fy + 1.5, cell - 3, cell - 3);
        }
        ctx.restore(); // end clip
        // Outer border stroke
        ctx.strokeStyle = game.won ? tk.accent : tk.grid;
        ctx.lineWidth = 2;
        roundRectPath(leftX + 1, topY + 1, clueW + gridW - 2, clueH + gridH - 2, 10);
        ctx.stroke();
        ctx.restore();
        if (hintCell >= 0 && now < hintUntil) {
            requestAnimationFrame(drawCanvas);
        }
    }
    // ---------------------------------------------------------------------------
    // Pointer & keyboard interaction on canvas
    // ---------------------------------------------------------------------------
    function hitTest(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const pt = screenToBoard(clientX - rect.left, clientY - rect.top);
        const c = Math.floor((pt.x - layout.gridX) / layout.cell);
        const r = Math.floor((pt.y - layout.gridY) / layout.cell);
        if (r < 0 || r >= game.height || c < 0 || c >= game.width)
            return null;
        return { r, c };
    }
    function cancelDrag() {
        if (!dragging)
            return;
        dragging = false;
        dragPointerId = -1;
        for (let i = 0; i < dragOriginCells.length; i++)
            game.cells[i] = dragOriginCells[i];
        dragEdits.clear();
        drawCanvas();
    }
    function paintCellDuringDrag(r, c) {
        if (dragLock && dragAxis === 'none' && (r !== dragStartR || c !== dragStartC)) {
            dragAxis = Math.abs(r - dragStartR) >= Math.abs(c - dragStartC) ? 'col' : 'row';
        }
        const targetR = dragAxis === 'row' ? dragStartR : r;
        const targetC = dragAxis === 'col' ? dragStartC : c;
        const idx = game.index(targetR, targetC);
        hoverRow = targetR;
        hoverCol = targetC;
        if (dragEdits.get(idx) === dragValue) {
            drawCanvas();
            return;
        }
        dragEdits.set(idx, dragValue);
        game.cells[idx] = dragValue;
        drawCanvas();
    }
    function commitDrag() {
        if (!dragging)
            return;
        dragging = false;
        dragPointerId = -1;
        if (dragEdits.size === 0)
            return;
        for (let i = 0; i < dragOriginCells.length; i++)
            game.cells[i] = dragOriginCells[i];
        const batch = [...dragEdits.entries()].map(([index, value]) => ({ index, value }));
        dragEdits.clear();
        const wasWon = game.won;
        const changes = game.applyBatch(batch, autoCross);
        if (changes.length > 0) {
            if (game.won && !wasWon)
                onWin();
            else
                tone(dragValue === Nonogram.CROSS ? 340 : dragValue === Nonogram.EMPTY ? 280 : 520);
            persist();
        }
        render();
    }
    function readPinchMetrics() {
        const pts = [...activeTouches.values()];
        const a = pts[0];
        const b = pts[1];
        return {
            dist: Math.hypot(b.x - a.x, b.y - a.y),
            midX: (a.x + b.x) / 2,
            midY: (a.y + b.y) / 2,
        };
    }
    // Wheel zoom (desktop & trackpad pinch)
    canvas.addEventListener('wheel', e => {
        if (dialog.open)
            return;
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0016));
        zoomAt(zoom * factor, e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });
    canvas.oncontextmenu = e => e.preventDefault();
    canvas.onpointerdown = e => {
        if (dialog.open)
            return;
        // Mobile touch tracking for 2-finger pinch zoom & pan
        if (e.pointerType === 'touch') {
            activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
            canvas.setPointerCapture?.(e.pointerId);
            if (activeTouches.size >= 2) {
                cancelDrag();
                pinchActive = true;
                pinchCooldown = true;
                const m = readPinchMetrics();
                pinchDist = m.dist;
                pinchMidX = m.midX;
                pinchMidY = m.midY;
                return;
            }
            if (pinchCooldown)
                return;
        }
        // Desktop mouse: left + right buttons pressed simultaneously OR middle button => pan mode
        if (e.pointerType === 'mouse' && ((e.buttons & 3) === 3 || e.button === 1)) {
            e.preventDefault();
            cancelDrag();
            mousePanning = true;
            if ((e.buttons & 3) === 3)
                chordCooldown = true;
            panLastX = e.clientX;
            panLastY = e.clientY;
            canvas.classList.add('panning');
            canvas.setPointerCapture?.(e.pointerId);
            return;
        }
        if (e.pointerType === 'mouse' && chordCooldown)
            return;
        if (game.won)
            return;
        if (e.button !== 0 && e.button !== 2)
            return;
        const hit = hitTest(e.clientX, e.clientY);
        if (!hit)
            return;
        e.preventDefault();
        keyboardFocus = false;
        focusRow = hit.r;
        focusCol = hit.c;
        const idx = game.index(hit.r, hit.c);
        const cur = game.cells[idx];
        const isCrossAction = e.button === 2 || tool === 'cross';
        if (isCrossAction) {
            dragValue = cur === Nonogram.CROSS ? Nonogram.EMPTY : Nonogram.CROSS;
        }
        else {
            const targetColor = currentMode === 'mono' ? 1 : activeColor;
            dragValue = cur === targetColor ? Nonogram.EMPTY : targetColor;
        }
        dragging = true;
        dragPointerId = e.pointerId;
        dragStartR = hit.r;
        dragStartC = hit.c;
        dragAxis = 'none';
        dragOriginCells = [...game.cells];
        dragEdits.clear();
        canvas.setPointerCapture?.(e.pointerId);
        paintCellDuringDrag(hit.r, hit.c);
    };
    canvas.onpointermove = e => {
        // Handle active two-finger pinch zoom & pan
        if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
            activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pinchActive && activeTouches.size >= 2) {
                const m = readPinchMetrics();
                const rect = canvas.getBoundingClientRect();
                panX += m.midX - pinchMidX;
                panY += m.midY - pinchMidY;
                if (pinchDist > 8 && m.dist > 8) {
                    zoomAt(zoom * (m.dist / pinchDist), m.midX - rect.left, m.midY - rect.top);
                }
                else {
                    clampPan();
                    drawCanvas();
                }
                pinchDist = m.dist;
                pinchMidX = m.midX;
                pinchMidY = m.midY;
                return;
            }
            if (pinchCooldown)
                return;
        }
        // Handle desktop left + right mouse chord pan or middle-button pan
        if (e.pointerType === 'mouse') {
            if ((e.buttons & 3) === 3 || (mousePanning && (e.buttons & 4) !== 0)) {
                if (!mousePanning) {
                    cancelDrag();
                    mousePanning = true;
                    if ((e.buttons & 3) === 3)
                        chordCooldown = true;
                    panLastX = e.clientX;
                    panLastY = e.clientY;
                    canvas.classList.add('panning');
                }
                else {
                    panX += e.clientX - panLastX;
                    panY += e.clientY - panLastY;
                    panLastX = e.clientX;
                    panLastY = e.clientY;
                    clampPan();
                    drawCanvas();
                }
                return;
            }
            if (mousePanning) {
                mousePanning = false;
                canvas.classList.remove('panning');
            }
            if (chordCooldown) {
                if (e.buttons === 0)
                    chordCooldown = false;
                return;
            }
        }
        const hit = hitTest(e.clientX, e.clientY);
        if (dragging && e.pointerId === dragPointerId) {
            if (hit)
                paintCellDuringDrag(hit.r, hit.c);
            return;
        }
        const nr = hit ? hit.r : -1;
        const nc = hit ? hit.c : -1;
        if (nr !== hoverRow || nc !== hoverCol) {
            hoverRow = nr;
            hoverCol = nc;
            drawCanvas();
        }
    };
    function endPointer(e) {
        if (e.pointerType === 'touch') {
            activeTouches.delete(e.pointerId);
            if (activeTouches.size < 2)
                pinchActive = false;
            if (activeTouches.size === 0)
                pinchCooldown = false;
        }
        if (e.pointerType === 'mouse') {
            if (mousePanning && (e.buttons & 3) !== 3) {
                mousePanning = false;
                canvas.classList.remove('panning');
            }
            if (chordCooldown && e.buttons === 0)
                chordCooldown = false;
        }
        if (dragging && e.pointerId === dragPointerId)
            commitDrag();
    }
    canvas.onpointerup = endPointer;
    canvas.onpointercancel = e => {
        if (dragging && e.pointerId === dragPointerId)
            cancelDrag();
        endPointer(e);
    };
    canvas.onpointerleave = () => {
        if (!dragging && !mousePanning && (hoverRow !== -1 || hoverCol !== -1)) {
            hoverRow = hoverCol = -1;
            drawCanvas();
        }
    };
    canvas.onfocus = () => { keyboardFocus = true; drawCanvas(); };
    canvas.onblur = () => { keyboardFocus = false; drawCanvas(); };
    canvas.onkeydown = e => {
        if (e.altKey || e.metaKey || e.ctrlKey || dialog.open)
            return;
        const key = e.key.toLowerCase();
        const w = game.width;
        const h = game.height;
        keyboardFocus = true;
        if (key === 'arrowleft')
            focusCol = (focusCol - 1 + w) % w;
        else if (key === 'arrowright')
            focusCol = (focusCol + 1) % w;
        else if (key === 'arrowup')
            focusRow = (focusRow - 1 + h) % h;
        else if (key === 'arrowdown')
            focusRow = (focusRow + 1) % h;
        else if (key === ' ' || key === 'enter') {
            e.preventDefault();
            if (game.won)
                return;
            const idx = game.index(focusRow, focusCol);
            const target = tool === 'cross' ? Nonogram.CROSS : (currentMode === 'mono' ? 1 : activeColor);
            const next = game.cells[idx] === target ? Nonogram.EMPTY : target;
            const wasWon = game.won;
            if (game.setCell(idx, next, autoCross).length > 0) {
                if (game.won && !wasWon)
                    onWin();
                else
                    tone(next === Nonogram.CROSS ? 340 : 520);
                persist();
                render();
            }
            return;
        }
        else if (key === 'x') {
            e.preventDefault();
            if (game.won)
                return;
            const idx = game.index(focusRow, focusCol);
            const next = game.cells[idx] === Nonogram.CROSS ? Nonogram.EMPTY : Nonogram.CROSS;
            if (game.setCell(idx, next, autoCross).length > 0) {
                tone(340);
                persist();
                render();
            }
            return;
        }
        else if (key === 'z') {
            e.preventDefault();
            doUndo();
            return;
        }
        else if (key >= '1' && key <= '9') {
            const colorIdx = Number(key);
            if (currentMode === 'color' && colorIdx <= game.puzzle.palette.length) {
                e.preventDefault();
                activeColor = colorIdx;
                tool = 'fill';
                render();
            }
            return;
        }
        else {
            return;
        }
        e.preventDefault();
        drawCanvas();
    };
    // Redraw automatically on resize or theme change
    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => { if (!root.hidden)
            drawCanvas(); }).observe(board);
    }
    if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(() => { if (!root.hidden)
            drawCanvas(); }).observe(document.body, {
            attributes: true,
            attributeFilter: ['style', 'data-mode'],
        });
    }
    // ---------------------------------------------------------------------------
    // Actions, dialogs, and controls
    // ---------------------------------------------------------------------------
    function doUndo() {
        if (game.undo()) {
            tone(300);
            persist();
            render();
        }
    }
    function doHint() {
        if (game.won)
            return;
        const step = game.nextHint();
        modal(text().hint);
        paragraph(explainNonogramHint(game, step, locale()));
        if ('problem' in step)
            return;
        if (autoCross)
            paragraph(text().autoCrossHelp);
        action(text().applyHint, () => {
            closeModal();
            game.setCell(step.index, step.value, autoCross);
            hintCell = step.index;
            hintUntil = performance.now() + 700;
            if (game.won)
                onWin();
            else
                tone(680);
            persist();
            render();
        });
        action(t.cancel, closeModal, false);
    }
    function doReset() {
        if (!game.hasProgress())
            return;
        modal(text().reset);
        paragraph(text().confirmReset);
        action(text().reset, () => {
            closeModal();
            game.reset();
            if (autoCross)
                game.fillZeroLines();
            hintCell = -1;
            persist();
            render();
        });
        action(t.cancel, closeModal, false);
    }
    function renderPalette() {
        const isColor = currentMode === 'color';
        paletteWrap.hidden = !isColor;
        if (!isColor)
            return;
        const color = button('nonoColor');
        const hex = game.puzzle.palette[activeColor - 1].hex;
        color.style.background = hex;
        color.style.color = contrastInk(hex);
        color.textContent = String(activeColor);
        label('nonoColor', text().palette + ' · ' + text().colorN.replace('{n}', String(activeColor)));
        paletteEl.setAttribute('aria-label', text().palette);
        renderSwatches(paletteEl);
    }
    function renderSwatches(target) {
        target.replaceChildren();
        game.puzzle.palette.forEach((c, idx) => {
            const colorNum = idx + 1;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'nono-swatch';
            btn.style.background = c.hex;
            btn.style.color = contrastInk(c.hex);
            btn.textContent = String(colorNum);
            btn.setAttribute('aria-pressed', String(tool === 'fill' && activeColor === colorNum));
            btn.setAttribute('aria-label', text().colorN.replace('{n}', String(colorNum)));
            btn.onclick = () => {
                if (target !== paletteEl)
                    closeModal();
                activeColor = colorNum;
                tool = 'fill';
                render();
            };
            target.append(btn);
        });
    }
    function buildMiniArt(puzzle) {
        const box = document.createElement('div');
        box.className = 'nono-thumb';
        if (!solvedIds.has(puzzle.id)) {
            const q = document.createElement('span');
            q.className = 'nono-thumb-q';
            q.textContent = '?';
            box.append(q);
            return box;
        }
        const grid = document.createElement('div');
        grid.className = 'nono-thumb-grid';
        grid.style.setProperty('--n', String(puzzle.size));
        const decoded = Nonogram.decodeGrid(puzzle);
        for (const v of decoded) {
            const px = document.createElement('span');
            if (v > 0) {
                px.style.background = puzzle.mode === 'mono' ? 'var(--deep)' : puzzle.palette[v - 1].hex;
            }
            grid.append(px);
        }
        box.append(grid);
        return box;
    }
    function openGallery() {
        const m = text();
        const modePuzzles = puzzlesOf(currentMode);
        const modeSolvedCount = modePuzzles.filter(p => solvedIds.has(p.id)).length;
        modal(m.gallery + ' · ' + (currentMode === 'color' ? m.colorTitle : m.title));
        let filterSize = 0;
        let filterCat = 'all';
        const catOrder = [
            'animal', 'food', 'nature', 'object', 'symbol',
        ];
        const catLabels = {
            animal: m.catAnimal,
            food: m.catFood,
            nature: m.catNature,
            object: m.catObject,
            symbol: m.catSymbol,
        };
        const wrap = document.createElement('div');
        wrap.className = 'nono-gallery';
        content.append(wrap);
        function drawGallery() {
            wrap.replaceChildren();
            const top = document.createElement('div');
            top.className = 'nono-gallery-top';
            const sizeFilters = document.createElement('div');
            sizeFilters.className = 'nono-filters';
            const sizes = [0, 5, 10, 15];
            for (const sz of sizes) {
                const b = document.createElement('button');
                b.textContent = sz === 0 ? m.allSizes : `${sz}×${sz}`;
                b.setAttribute('aria-pressed', String(filterSize === sz));
                b.onclick = () => { filterSize = sz; drawGallery(); };
                sizeFilters.append(b);
            }
            const stats = document.createElement('span');
            stats.className = 'nono-gallery-stats';
            stats.textContent = `${m.solved} ${modeSolvedCount} / ${modePuzzles.length}`;
            top.append(sizeFilters, stats);
            const catFilters = document.createElement('div');
            catFilters.className = 'nono-filters';
            for (const cat of ['all', ...catOrder]) {
                const b = document.createElement('button');
                b.textContent = cat === 'all' ? m.allCategories : catLabels[cat];
                b.setAttribute('aria-pressed', String(filterCat === cat));
                b.onclick = () => { filterCat = cat; drawGallery(); };
                catFilters.append(b);
            }
            const scroll = document.createElement('div');
            scroll.className = 'nono-gallery-scroll';
            const loc = locale();
            const visibleCats = filterCat === 'all' ? catOrder : [filterCat];
            for (const cat of visibleCats) {
                const groupList = modePuzzles.filter(p => p.category === cat && (filterSize === 0 || p.size === filterSize));
                if (groupList.length === 0)
                    continue;
                const section = document.createElement('div');
                section.className = 'nono-group';
                const header = document.createElement('div');
                header.className = 'nono-group-header';
                const title = document.createElement('b');
                title.textContent = catLabels[cat];
                const groupSolved = groupList.filter(p => solvedIds.has(p.id)).length;
                const countEl = document.createElement('small');
                countEl.textContent = `${groupSolved} / ${groupList.length}`;
                header.append(title, countEl);
                const grid = document.createElement('div');
                grid.className = 'nono-gallery-grid';
                for (const p of groupList) {
                    const solved = solvedIds.has(p.id);
                    const card = document.createElement('button');
                    card.className = 'nono-card' + (p.id === game.puzzle.id ? ' current' : '') + (solved ? ' solved' : '');
                    card.append(buildMiniArt(p));
                    const name = document.createElement('span');
                    name.className = 'nono-card-name';
                    name.textContent = solved ? p.names[loc] : `${m.mystery} #${modePuzzles.indexOf(p) + 1}`;
                    const meta = document.createElement('span');
                    meta.className = 'nono-card-meta';
                    meta.textContent = `${p.size}×${p.size}`;
                    if (p.mode === 'color') {
                        const dots = document.createElement('span');
                        dots.className = 'nono-dots';
                        for (const col of p.palette) {
                            const dot = document.createElement('i');
                            dot.style.background = col.hex;
                            dots.append(dot);
                        }
                        meta.append(dots);
                    }
                    card.append(name, meta);
                    if (solved) {
                        const badge = document.createElement('span');
                        badge.className = 'nono-solved-badge';
                        badge.innerHTML = '<svg><use href="#check"/></svg>';
                        card.append(badge);
                    }
                    card.onclick = () => selectPuzzle(p);
                    grid.append(card);
                }
                section.append(header, grid);
                scroll.append(section);
            }
            wrap.append(top, catFilters, scroll);
        }
        drawGallery();
    }
    function renderSettings(container) {
        const m = text();
        const box = document.createElement('div');
        box.className = 'mine-pref';
        const makeToggle = (labelText, helpText, checked, onChange) => {
            const row = document.createElement('label');
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = checked;
            input.onchange = () => { onChange(input.checked); savePrefs(); };
            row.append(labelText, input);
            const help = document.createElement('small');
            help.textContent = helpText;
            box.append(row, help);
        };
        makeToggle(m.autoCross, m.autoCrossHelp, autoCross, v => {
            autoCross = v;
            if (v && game.fillZeroLines()) {
                persist();
                drawCanvas();
            }
        });
        makeToggle(m.dragLock, m.dragLockHelp, dragLock, v => { dragLock = v; });
        container.append(box);
    }
    function startRandom(size = slot().randSize, colorCount = slot().randColors, density = slot().randDensity) {
        const s = slot();
        s.randSize = size;
        if (currentMode === 'color')
            s.randColors = colorCount;
        s.randDensity = density;
        const puzzle = Nonogram.generateRandomPuzzle({
            mode: currentMode,
            size,
            colorCount: currentMode === 'color' ? colorCount : 1,
            density,
        });
        selectPuzzle(puzzle);
    }
    function openRandomDialog() {
        const m = text();
        const s = slot();
        modal(m.randomTitle);
        let pickSize = s.randSize;
        let pickColors = s.randColors;
        let pickDensity = s.randDensity;
        const form = document.createElement('div');
        form.className = 'nono-rand-form';
        content.append(form);
        function drawForm() {
            form.replaceChildren();
            const addGroup = (labelText, items, current, onPick) => {
                const group = document.createElement('div');
                group.className = 'nono-rand-group';
                const lbl = document.createElement('div');
                lbl.className = 'nono-rand-label';
                lbl.textContent = labelText;
                const row = document.createElement('div');
                row.className = 'nono-rand-options';
                for (const it of items) {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.textContent = it.label;
                    b.setAttribute('aria-pressed', String(it.value === current));
                    b.onclick = () => { onPick(it.value); drawForm(); };
                    row.append(b);
                }
                group.append(lbl, row);
                form.append(group);
            };
            addGroup(m.randomSize, [
                { value: 5, label: '5×5' },
                { value: 10, label: '10×10' },
                { value: 15, label: '15×15' },
            ], pickSize, v => { pickSize = v; });
            if (currentMode === 'color') {
                addGroup(m.randomColors, [2, 3, 4, 5].map(n => ({ value: n, label: m.colorCountLabel.replace('{n}', String(n)) })), pickColors, v => { pickColors = v; });
            }
            addGroup(m.randomDensity, [
                { value: 'light', label: m.densityLight },
                { value: 'medium', label: m.densityMedium },
                { value: 'dense', label: m.densityDense },
            ], pickDensity, v => { pickDensity = v; });
            const go = document.createElement('button');
            go.type = 'button';
            go.className = 'primary';
            go.textContent = m.generateNow;
            go.onclick = () => startRandom(pickSize, pickColors, pickDensity);
            form.append(go);
        }
        drawForm();
    }
    function goNext() {
        if (Nonogram.isRandomPuzzle(game.puzzle.id))
            startRandom();
        else
            selectPuzzle(nextPuzzleInMode(currentMode));
    }
    button('nonoPicker').onclick = openGallery;
    button('nonoColor').onclick = () => {
        modal(text().palette);
        const colors = document.createElement('div');
        colors.className = 'nono-palette';
        renderSwatches(colors);
        content.append(colors);
    };
    button('nonoInfo').onclick = () => {
        const m = text();
        modal(t.boardInfo);
        paragraph(get('#nonoPicker span').textContent + ' · ' + m.progress + ' ' + get('#nonoCountText').textContent);
        action(m.gallery, openGallery);
        action(m.random, openRandomDialog).className = 'choice';
        action(button('nonoNext').title, goNext).className = 'choice';
        const reset = action(m.reset, doReset);
        reset.className = 'choice';
        reset.disabled = button('nonoReset').disabled;
    };
    button('nonoRandomBtn').onclick = openRandomDialog;
    button('nonoNext').onclick = goNext;
    button('nonoFloatNext').onclick = goNext;
    button('nonoFill').onclick = () => { tool = 'fill'; render(); };
    button('nonoCross').onclick = () => { tool = 'cross'; render(); };
    button('nonoUndo').onclick = doUndo;
    button('nonoHint').onclick = doHint;
    button('nonoReset').onclick = doReset;
    button('nonoOptions').onclick = () => {
        modal(text().settings);
        renderSettings(content);
    };
    function render() {
        const m = text();
        const loc = locale();
        const p = game.puzzle;
        const isColor = currentMode === 'color';
        const isRandom = Nonogram.isRandomPuzzle(p.id);
        const modePuzzles = puzzlesOf(currentMode);
        const modeSolvedCount = modePuzzles.filter(item => solvedIds.has(item.id)).length;
        const puzzleIndex = modePuzzles.indexOf(p) + 1;
        const isSolved = game.won || solvedIds.has(p.id);
        const nextLabel = isRandom ? m.randomAnother : m.nextPuzzle;
        const puzzleName = (isRandom || isSolved) ? p.names[loc] : `${m.mystery} #${puzzleIndex}`;
        const filled = game.filledCount();
        get('#nonoPicker span').textContent = `${puzzleName} · ${p.size}×${p.size}`;
        button('nonoPicker').title = `${m.gallery} (${modeSolvedCount}/${modePuzzles.length})`;
        get('#nonoCountText').textContent = `${filled} / ${game.totalColored}`;
        get('#nonoCountLabel').textContent = m.progress;
        canvas.setAttribute('aria-label', isColor ? m.colorTitle : m.title);
        label('nonoUndo', m.undo);
        label('nonoHint', m.hint);
        label('nonoReset', m.reset);
        label('nonoOptions', m.settings);
        label('nonoInfo', t.boardInfo);
        label('nonoFill', m.fill);
        label('nonoCross', m.cross);
        label('nonoRandomBtn', m.random);
        label('nonoNext', nextLabel);
        get('#nonoFill span').textContent = m.fill;
        get('#nonoCross span').textContent = m.cross;
        button('nonoFill').setAttribute('aria-pressed', String(tool === 'fill'));
        button('nonoCross').setAttribute('aria-pressed', String(tool === 'cross'));
        button('nonoFill').disabled = button('nonoCross').disabled = game.won;
        button('nonoUndo').disabled = game.history.length === 0;
        button('nonoHint').disabled = game.won;
        button('nonoReset').disabled = !game.hasProgress();
        get('#nonoRandomBtn span').textContent = m.random;
        get('#nonoNext span').textContent = nextLabel;
        // Floating win overlay
        overlay.hidden = !game.won;
        if (game.won) {
            get('#nonoOutcome').textContent = m.winDesc.replace('{name}', p.names[loc]);
            get('#nonoFloatNext span').textContent = nextLabel;
        }
        renderPalette();
        drawCanvas();
    }
    function preview(mode) {
        const sample = document.createElement('div');
        sample.className = 'preview nono-preview';
        sample.setAttribute('aria-hidden', 'true');
        if (mode === 'mono') {
            const art = [
                '.#.#.',
                '#####',
                '#####',
                '.###.',
                '..#..',
            ].join('');
            for (const ch of art) {
                const cell = document.createElement('span');
                if (ch === '#')
                    cell.className = 'mono-px';
                sample.append(cell);
            }
        }
        else {
            const art = [
                '.R.R.',
                'RRRRR',
                'YYYYY',
                '.BBB.',
                '..P..',
            ].join('');
            const colors = { R: '#e5484d', Y: '#f5c418', B: '#2b7de9', P: '#8e4ec6' };
            for (const ch of art) {
                const cell = document.createElement('span');
                if (colors[ch])
                    cell.style.background = colors[ch];
                sample.append(cell);
            }
        }
        return sample;
    }
    const variants = [
        { id: 'nonogram', mode: 'mono' },
        { id: 'nonogram-color', mode: 'color' },
    ];
    return variants.map(({ id, mode }) => ({
        id,
        view: 'nonogram',
        title: () => mode === 'color' ? text().colorTitle : text().title,
        category: () => t.category,
        description: () => mode === 'color' ? text().colorIntro : text().intro,
        preview: () => preview(mode),
        resumable: () => resumable(mode),
        render: () => {
            currentMode = mode;
            game = slots[mode].game;
            activeColor = 1;
            tool = 'fill';
            focusRow = focusCol = 0;
            hoverRow = hoverCol = -1;
            hintCell = -1;
            resetViewport();
            render();
            requestAnimationFrame(drawCanvas);
        },
        leave: () => { persist(mode); },
        help: () => {
            modal(t.help);
            const m = text();
            [m.helpRules, m.helpColor, m.helpControls].forEach(paragraph);
        },
        newGame: () => {
            const m = text();
            modal(t.newGame);
            action(m.gallery, openGallery);
            action(m.random, openRandomDialog).className = 'choice';
        },
        settings: renderSettings,
    }));
}
registerBundle('nonogram', nonogramGames);
