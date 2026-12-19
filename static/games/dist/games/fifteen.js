"use strict";
// --- src/fifteen.ts ---
"use strict";
// Fifteen: classic sliding tile puzzle (3x3, 4x4, 5x5) with guaranteed solvable parity.
var Fifteen;
(function (Fifteen) {
    const CONFIG = {
        easy: { size: 3, shuffles: 90 },
        medium: { size: 4, shuffles: 220 },
        hard: { size: 5, shuffles: 420 },
    };
    function solvedBoard(size) {
        const n = size * size;
        const arr = new Array(n);
        for (let i = 0; i < n - 1; i++)
            arr[i] = i + 1;
        arr[n - 1] = 0;
        return arr;
    }
    Fifteen.solvedBoard = solvedBoard;
    function isSolved(board) {
        const n = board.length;
        for (let i = 0; i < n - 1; i++) {
            if (board[i] !== i + 1)
                return false;
        }
        return board[n - 1] === 0;
    }
    Fifteen.isSolved = isSolved;
    function isSolvable(size, board) {
        const n = size * size;
        let inv = 0;
        let blankRowFromBottom = 1;
        for (let i = 0; i < n; i++) {
            const a = board[i];
            if (a === 0) {
                blankRowFromBottom = size - Math.floor(i / size);
                continue;
            }
            for (let j = i + 1; j < n; j++) {
                const b = board[j];
                if (b !== 0 && a > b)
                    inv++;
            }
        }
        if (size % 2 === 1)
            return inv % 2 === 0;
        return (blankRowFromBottom % 2 === 1) ? (inv % 2 === 0) : (inv % 2 === 1);
    }
    Fifteen.isSolvable = isSolvable;
    function correctCount(board) {
        let ok = 0;
        for (let i = 0; i < board.length - 1; i++) {
            if (board[i] === i + 1)
                ok++;
        }
        return ok;
    }
    Fifteen.correctCount = correctCount;
    function slideAt(size, board, idx) {
        const blank = board.indexOf(0);
        if (blank < 0 || idx === blank)
            return null;
        const br = Math.floor(blank / size);
        const bc = blank % size;
        const tr = Math.floor(idx / size);
        const tc = idx % size;
        if (br !== tr && bc !== tc)
            return null;
        const next = board.slice();
        if (br === tr) {
            const step = tc > bc ? 1 : -1;
            for (let c = bc; c !== tc; c += step) {
                next[br * size + c] = next[br * size + c + step];
            }
            next[idx] = 0;
        }
        else {
            const step = tr > br ? 1 : -1;
            for (let r = br; r !== tr; r += step) {
                next[r * size + bc] = next[(r + step) * size + bc];
            }
            next[idx] = 0;
        }
        return next;
    }
    Fifteen.slideAt = slideAt;
    function manhattan(size, board) {
        let dist = 0;
        for (let i = 0; i < board.length; i++) {
            const v = board[i];
            if (v === 0)
                continue;
            const tr = Math.floor((v - 1) / size);
            const tc = (v - 1) % size;
            dist += Math.abs(Math.floor(i / size) - tr) + Math.abs((i % size) - tc);
        }
        return dist;
    }
    function getHintTile(size, board) {
        return analyzeSlide(size, board)?.index ?? -1;
    }
    Fifteen.getHintTile = getHintTile;
    function analyzeSlide(size, board) {
        if (isSolved(board))
            return null;
        const blank = board.indexOf(0);
        const br = Math.floor(blank / size);
        const bc = blank % size;
        // Only a goal reached before the breadth-first search cutoff certifies a shortest path.
        if (size === 3) {
            const target = solvedBoard(3).join(',');
            const startKey = board.join(',');
            const visited = new Set([startKey]);
            const q = [{ state: board.slice(), firstMove: -1, depth: 0 }];
            let head = 0;
            while (head < q.length && visited.size < 25000) {
                const cur = q[head++];
                const b = cur.state.indexOf(0);
                const r = Math.floor(b / 3);
                const c = b % 3;
                for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr < 0 || nr >= 3 || nc < 0 || nc >= 3)
                        continue;
                    const ni = nr * 3 + nc;
                    const next = cur.state.slice();
                    next[b] = next[ni];
                    next[ni] = 0;
                    const key = next.join(',');
                    if (visited.has(key))
                        continue;
                    const fm = cur.firstMove < 0 ? ni : cur.firstMove;
                    if (key === target)
                        return { index: fm, shortest: cur.depth + 1 };
                    visited.add(key);
                    q.push({ state: next, firstMove: fm, depth: cur.depth + 1 });
                }
            }
        }
        // Heuristic 2-ply Manhattan lookahead for 4x4 / 5x5
        let bestMove = -1;
        let bestScore = 1e9;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nr = br + dr;
            const nc = bc + dc;
            if (nr < 0 || nr >= size || nc < 0 || nc >= size)
                continue;
            const ni = nr * size + nc;
            const next = slideAt(size, board, ni);
            if (isSolved(next))
                return { index: ni, shortest: 1 };
            let score = manhattan(size, next);
            // 1 extra ply
            for (const [dr2, dc2] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                const r2 = nr + dr2;
                const c2 = nc + dc2;
                if (r2 < 0 || r2 >= size || c2 < 0 || c2 >= size || (r2 === br && c2 === bc))
                    continue;
                const n2 = slideAt(size, next, r2 * size + c2);
                const d2 = manhattan(size, n2);
                if (d2 < score)
                    score = d2;
            }
            if (score < bestScore) {
                bestScore = score;
                bestMove = ni;
            }
        }
        return { index: bestMove, shortest: null, before: manhattan(size, board), bestScore };
    }
    Fifteen.analyzeSlide = analyzeSlide;
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`fifteen:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const { size, shuffles } = cfg;
        const board = solvedBoard(size);
        let blank = size * size - 1;
        let prevBlank = -1;
        for (let s = 0; s < shuffles; s++) {
            const br = Math.floor(blank / size);
            const bc = blank % size;
            const nbs = [];
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                const nr = br + dr;
                const nc = bc + dc;
                if (nr < 0 || nr >= size || nc < 0 || nc >= size)
                    continue;
                const ni = nr * size + nc;
                if (ni !== prevBlank)
                    nbs.push(ni);
            }
            const pick = nbs[Math.floor(rng() * nbs.length)];
            board[blank] = board[pick];
            board[pick] = 0;
            prevBlank = blank;
            blank = pick;
        }
        if (isSolved(board)) {
            const nb = blank - 1;
            board[blank] = board[nb];
            board[nb] = 0;
        }
        return { size, difficulty, seed: actualSeed, initial: board };
    }
    Fifteen.generate = generate;
})(Fifteen || (Fifteen = {}));

// --- src/fifteen-ui.ts ---
"use strict";
const fifteenGame = () => {
    const SAVE_KEY = 'puzzle.fifteen.v1';
    const HISTORY_LIMIT = 300;
    let puzzle = Fifteen.generate('easy');
    let board = puzzle.initial.slice();
    let history = [];
    let elapsed = 0;
    let hintTile = -1;
    let hintTimer = 0;
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.board) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Fifteen.generate(diff, raw.seed);
        const validBoard = (value) => Array.isArray(value) && value.length === p.size * p.size &&
            value.every(tile => Number.isInteger(tile) && tile >= 0 && tile < value.length) &&
            new Set(value).size === value.length && Fifteen.isSolvable(p.size, value);
        if (!validBoard(raw.board))
            return false;
        puzzle = p;
        board = raw.board;
        history = Array.isArray(raw.history) ? raw.history.slice(-HISTORY_LIMIT).filter(validBoard) : [];
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintTile = -1;
        return true;
    }
    function resumable() {
        return !Fifteen.isSolved(board) && board.some((tile, i) => tile !== puzzle.initial[i]);
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, board, history, elapsed, resumable: resumable() });
    }
    loadSave();
    function rememberBoard() {
        history.push(board);
        if (history.length > HISTORY_LIMIT)
            history.shift();
    }
    function applySlide(idx) {
        const next = Fifteen.slideAt(puzzle.size, board, idx);
        if (!next)
            return false;
        rememberBoard();
        board = next;
        hintTile = -1;
        return true;
    }
    const controller = {
        id: 'fifteen',
        title: tx => tx.fifteenTitle,
        intro: tx => tx.fifteenIntro,
        rules: tx => [tx.fifteenRules1, tx.fifteenRules2, tx.fifteenRules3],
        modeLabels: tx => [tx.fifteenModeA, tx.fifteenModeB],
        preview: () => svgPreviewById('fifteen'),
        resumable,
        getInfo: tx => {
            const solved = Fifteen.isSolved(board);
            const totalTiles = puzzle.size * puzzle.size - 1;
            const ok = Fifteen.correctCount(board);
            return {
                statLabel: tx.fifteenStat,
                statValue: String(history.length),
                errorCount: 0,
                progressDone: ok,
                progressTotal: totalTiles,
                title: solved ? tx.won : tx.fifteenReady.replace('{n}', String(totalTiles)),
                subtitle: solved ? tx.wonSub.replace('{time}', '') : tx.fifteenSub,
                won: solved,
                canUndo: history.length > 0,
                difficulty: puzzle.difficulty,
                seed: puzzle.seed,
            };
        },
        newGame: (diff, seed) => {
            puzzle = Fifteen.generate(diff, seed);
            board = puzzle.initial.slice();
            history = [];
            elapsed = 0;
            hintTile = -1;
        },
        reset: () => {
            rememberBoard();
            board = puzzle.initial.slice();
            hintTile = -1;
        },
        undo: () => {
            const prev = history.pop();
            if (!prev)
                return false;
            board = prev;
            hintTile = -1;
            return true;
        },
        hint: tx => {
            const slide = Fifteen.analyzeSlide(puzzle.size, board);
            if (!slide)
                return null;
            hintTile = slide.index;
            hintTimer = performance.now() + 2600;
            const reason = slide.shortest !== null
                ? hintText('按步数从少到多检查，首次能复原的步数为 ', '按步數從少到多檢查，首次能復原的步數為 ', 'Checking in order of path length, the first solution takes this many moves — ', '短い手順から調べた最短手数は ') + slide.shortest
                : hintText('比较两步内所有走法，方块离目标的横纵总距离从当前值到最小估计值（不保证最短）', '比較兩步內所有走法，方塊離目標的橫縱總距離從目前值到最小估計值（不保證最短）', 'Total horizontal and vertical distances to goal, now and best within two moves (estimate only)', '目標までの縦横の距離の合計、現在と2手以内の最小値（最短保証なし）') + ' ' + slide.before + ' → ' + slide.bestScore;
            return reason + '\n' + board[slide.index] + ' → □  ' + tx.fifteenHintSlide;
        },
        onPointerDown: (x, y, button, _altMode, w, h) => {
            if (button !== 0 || Fifteen.isSolved(board))
                return false;
            const pad = 16;
            const cell = Math.floor(Math.min((w - pad * 2) / puzzle.size, (h - pad * 2) / puzzle.size));
            const ox = Math.floor((w - cell * puzzle.size) / 2);
            const oy = Math.floor((h - cell * puzzle.size) / 2);
            const c = Math.floor((x - ox) / cell);
            const r = Math.floor((y - oy) / cell);
            if (r < 0 || r >= puzzle.size || c < 0 || c >= puzzle.size)
                return false;
            return applySlide(r * puzzle.size + c);
        },
        onArrow: (dr, dc) => {
            if (Fifteen.isSolved(board))
                return false;
            const blank = board.indexOf(0);
            const br = Math.floor(blank / puzzle.size);
            const bc = blank % puzzle.size;
            // Pressing ArrowUp slides the tile BELOW the blank upward into the blank
            const tr = br - dr;
            const tc = bc - dc;
            if (tr < 0 || tr >= puzzle.size || tc < 0 || tc >= puzzle.size)
                return false;
            return applySlide(tr * puzzle.size + tc) ? 'move' : false;
        },
        draw: (ctx, w, h, colors, now) => {
            const pad = 16;
            const cell = Math.floor(Math.min((w - pad * 2) / puzzle.size, (h - pad * 2) / puzzle.size));
            const bw = cell * puzzle.size;
            const ox = Math.floor((w - bw) / 2);
            const oy = Math.floor((h - bw) / 2);
            // Tray background
            ctx.fillStyle = colors.key;
            ctx.beginPath();
            ctx.roundRect(ox - 6, oy - 6, bw + 12, bw + 12, 12);
            ctx.fill();
            const gap = Math.max(4, Math.round(cell * 0.06));
            for (let i = 0; i < board.length; i++) {
                const val = board[i];
                if (val === 0)
                    continue;
                const r = Math.floor(i / puzzle.size);
                const c = i % puzzle.size;
                const x = ox + c * cell + gap / 2;
                const y = oy + r * cell + gap / 2;
                const s = cell - gap;
                const inPlace = val === i + 1;
                const isHint = i === hintTile && now < hintTimer;
                ctx.fillStyle = isHint
                    ? '#f59e0b'
                    : inPlace
                        ? (colors.dark ? '#1e3a5f' : '#dbeafe')
                        : colors.surface;
                ctx.strokeStyle = isHint ? '#d97706' : inPlace ? colors.accent : colors.line;
                ctx.lineWidth = isHint ? 3 : 1.8;
                ctx.beginPath();
                ctx.roundRect(x, y, s, s, Math.max(6, cell * 0.12));
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = isHint
                    ? '#ffffff'
                    : inPlace
                        ? colors.accent
                        : colors.ink;
                ctx.font = `800 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(val), x + s / 2, y + s / 2 + 1);
            }
        },
        getElapsed: () => elapsed,
        setElapsed: ms => { elapsed = ms; },
        persist,
    };
    return puzzleShell.register(controller);
};
registerBundle('fifteen', () => [fifteenGame()]);
