"use strict";
// --- src/cryptarithm-i18n.ts ---
"use strict";
const cryptarithmEnglish = {
    title: 'Cryptarithm',
    intro: 'Replace every distinct letter with a unique digit 0–9 so the vertical addition holds true.',
    rules1: 'Each letter stands for a single unique digit (0–9). Identical letters always have the same digit, and different letters must have different digits.',
    rules2: 'The first (leftmost) letter of any word cannot be 0.',
    rules3: 'Click a letter tile (or use the letter chips) and enter 0–9 on the keypad or keyboard. Every puzzle has a unique solution.',
    easy: 'Easy (3-digit)',
    medium: 'Medium (4-digit)',
    hard: 'Hard (Classic)',
    seed: 'Seed',
    seedPlaceholder: 'e.g. MONEY',
    shuffle: 'Random',
    start: 'Start',
    setupTitle: 'Difficulty & Seed',
    assignedStat: 'Assigned',
    conflictStat: 'Conflicts',
    undo: 'Undo',
    hint: 'Hint',
    reset: 'Reset',
    clear: 'Clear',
    newGame: 'New Puzzle',
    ready: 'Crack the letter-to-digit code',
    readySub: 'Select a letter and assign a unique digit 0–9. Leading letters ≠ 0.',
    won: 'Equation Cracked!',
    wonSub: 'Exact unique arithmetic solution found ({time}).',
    leadZeroErr: 'Leading letters cannot be 0.',
    dupErr: 'Duplicate digit assigned to multiple letters.',
    sumErr: 'All letters assigned, but the sum does not match yet.',
    hintMsg: 'Letter {letter} = {digit}.',
};
const cryptarithmText = {
    en: cryptarithmEnglish,
    'zh-CN': {
        title: '字母算式',
        intro: '将每个不同字母替换为唯一的数字 0–9，使竖式加法完全成立。',
        rules1: '每个字母代表 0–9 中的一个唯一数字：相同字母必为同一数字，不同字母必为不同数字。',
        rules2: '每个单词的首位（最左侧）字母不能为 0。',
        rules3: '点击任意字母格后，通过下方 0–9 按键或键盘输入数字。每道算式均经唯一解校验。',
        easy: '简单 (3位)',
        medium: '中等 (4位)',
        hard: '困难 (经典)',
        seed: '种子',
        seedPlaceholder: '如 MONEY',
        shuffle: '随机',
        start: '开始推演',
        setupTitle: '难度与种子',
        assignedStat: '已破译',
        conflictStat: '冲突',
        undo: '撤回',
        hint: '提示',
        reset: '重置',
        clear: '清除',
        newGame: '新一题',
        ready: '破译每个字母对应的唯一数字',
        readySub: '点选字母并填入 0–9，首位字母不能为 0。',
        won: '算式成立！',
        wonSub: '成功破译唯一数字密码（{time}）。',
        leadZeroErr: '首位字母不能为 0。',
        dupErr: '存在多个字母使用了相同数字。',
        sumErr: '所有字母已填完，但竖式加法结果不匹配。',
        hintMsg: '提示：字母 {letter} 对应的数字是 {digit}。',
    },
    'zh-TW': {
        title: '字母算式',
        intro: '將每個不同字母替換為唯一的數字 0–9，使直式加法完全成立。',
        rules1: '每個字母代表 0–9 中的一個唯一數字：相同字母必為同一數字，不同字母必為不同數字。',
        rules2: '每個單詞的首位（最左側）字母不能為 0。',
        rules3: '點擊任意字母格後，透過下方 0–9 按鍵或鍵盤輸入數字。每道算式均經唯一解校驗。',
        easy: '簡單 (3位)',
        medium: '中等 (4位)',
        hard: '困難 (經典)',
        seed: '種子',
        seedPlaceholder: '如 MONEY',
        shuffle: '隨機',
        start: '開始推演',
        setupTitle: '難度與種子',
        assignedStat: '已破譯',
        conflictStat: '衝突',
        undo: '復原',
        hint: '提示',
        reset: '重置',
        clear: '清除',
        newGame: '新一題',
        ready: '破譯每個字母對應的唯一數字',
        readySub: '點選字母並填入 0–9，首位字母不能為 0。',
        won: '算式成立！',
        wonSub: '成功破譯唯一數字密碼（{time}）。',
        leadZeroErr: '首位字母不能為 0。',
        dupErr: '存在多個字母使用了相同數字。',
        sumErr: '所有字母已填完，但直式加法結果不匹配。',
        hintMsg: '提示：字母 {letter} 對應的數字是 {digit}。',
    },
    ja: {
        title: '覆面算',
        intro: '異なる文字に 0–9 の重複しない数字を当てはめて、筆算の足し算を完成させましょう。',
        rules1: '同じ文字には同じ数字、異なる文字には異なる数字（0–9）が入ります。',
        rules2: '各単語の先頭（一番左）の文字には 0 を入れられません。',
        rules3: '文字を選んで 0–9 キーで入力します。すべての問題に唯一の解があります。',
        easy: '初級 (3桁)',
        medium: '中級 (4桁)',
        hard: '上級 (定番)',
        seed: 'シード',
        seedPlaceholder: '例: MONEY',
        shuffle: 'ランダム',
        start: '開始する',
        setupTitle: '難易度とシード',
        assignedStat: '判明',
        conflictStat: '矛盾',
        undo: '戻す',
        hint: 'ヒント',
        reset: 'リセット',
        clear: '消去',
        newGame: '新しい問題',
        ready: '文字に対応する数字を推理しよう',
        readySub: '文字を選んで 0–9 を入力（先頭文字は 0 不可）。',
        won: '正解！',
        wonSub: '唯一の覆面算を解き明かしました（{time}）。',
        leadZeroErr: '先頭の文字に 0 は使えません。',
        dupErr: '同じ数字が複数の文字に割り当てられています。',
        sumErr: 'すべての文字が入りましたが、足し算が一致しません。',
        hintMsg: 'ヒント：文字 {letter} は {digit} です。',
    },
};

// --- src/cryptarithm.ts ---
"use strict";
// Cryptarithm (Alphametic): WORD1 + WORD2 = RESULT with unique digit mapping 0..9.
// Uses right-to-left column-carry backtracking to guarantee unique solutions.
var Cryptarithm;
(function (Cryptarithm) {
    const LETTER_POOL = 'ABCDEFGHJKLMNPQRSTWXYZ';
    function countSolutions(word1, word2, result, limit = 2) {
        const uniqueSet = new Set();
        for (const ch of word1 + word2 + result)
            uniqueSet.add(ch);
        const letters = Array.from(uniqueSet);
        if (letters.length > 10)
            return { count: 0, sample: null };
        const letterIdx = new Map();
        letters.forEach((ch, i) => letterIdx.set(ch, i));
        const leading = new Uint8Array(letters.length);
        leading[letterIdx.get(word1[0])] = 1;
        leading[letterIdx.get(word2[0])] = 1;
        leading[letterIdx.get(result[0])] = 1;
        const maxLen = Math.max(word1.length, word2.length, result.length);
        const colA = new Int8Array(maxLen).fill(-1);
        const colB = new Int8Array(maxLen).fill(-1);
        const colR = new Int8Array(maxLen).fill(-1);
        for (let i = 0; i < word1.length; i++)
            colA[i] = letterIdx.get(word1[word1.length - 1 - i]);
        for (let i = 0; i < word2.length; i++)
            colB[i] = letterIdx.get(word2[word2.length - 1 - i]);
        for (let i = 0; i < result.length; i++)
            colR[i] = letterIdx.get(result[result.length - 1 - i]);
        const assign = new Int8Array(letters.length).fill(-1);
        const used = new Uint8Array(10);
        let count = 0;
        let sample = null;
        function solveCol(col, carry) {
            if (count >= limit)
                return;
            if (col === maxLen) {
                if (carry === 0) {
                    count++;
                    if (!sample) {
                        const map = {};
                        for (let i = 0; i < letters.length; i++)
                            map[letters[i]] = assign[i];
                        sample = map;
                    }
                }
                return;
            }
            const ia = colA[col];
            const ib = colB[col];
            const ir = colR[col];
            function tryA() {
                if (ia < 0) {
                    tryB(0);
                    return;
                }
                if (assign[ia] !== -1) {
                    tryB(assign[ia]);
                    return;
                }
                const start = leading[ia] ? 1 : 0;
                for (let d = start; d <= 9; d++) {
                    if (used[d])
                        continue;
                    assign[ia] = d;
                    used[d] = 1;
                    tryB(d);
                    used[d] = 0;
                    assign[ia] = -1;
                    if (count >= limit)
                        return;
                }
            }
            function tryB(da) {
                if (ib < 0) {
                    tryR(da, 0);
                    return;
                }
                if (assign[ib] !== -1) {
                    tryR(da, assign[ib]);
                    return;
                }
                const start = leading[ib] ? 1 : 0;
                for (let d = start; d <= 9; d++) {
                    if (used[d])
                        continue;
                    assign[ib] = d;
                    used[d] = 1;
                    tryR(da, d);
                    used[d] = 0;
                    assign[ib] = -1;
                    if (count >= limit)
                        return;
                }
            }
            function tryR(da, db) {
                const sum = da + db + carry;
                const dr = sum % 10;
                const nextCarry = sum >= 10 ? 1 : 0;
                if (ir < 0) {
                    if (dr === 0)
                        solveCol(col + 1, nextCarry);
                    return;
                }
                if (assign[ir] !== -1) {
                    if (assign[ir] === dr)
                        solveCol(col + 1, nextCarry);
                    return;
                }
                if (dr === 0 && leading[ir])
                    return;
                if (used[dr])
                    return;
                assign[ir] = dr;
                used[dr] = 1;
                solveCol(col + 1, nextCarry);
                used[dr] = 0;
                assign[ir] = -1;
            }
            tryA();
        }
        solveCol(0, 0);
        return { count, sample };
    }
    Cryptarithm.countSolutions = countSolutions;
    function makePuzzle(word1, word2, result, difficulty, seed, solution) {
        const letters = Array.from(new Set((word1 + word2 + result).split(''))).sort();
        const leading = Array.from(new Set([word1[0], word2[0], result[0]]));
        return { word1, word2, result, letters, leading, difficulty, seed, solution };
    }
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        // Easter egg classic seeds on hard
        if (difficulty === 'hard' && (actualSeed === 'MONEY' || actualSeed === 'CLASSIC')) {
            const res = countSolutions('SEND', 'MORE', 'MONEY', 2);
            if (res.count === 1 && res.sample) {
                return makePuzzle('SEND', 'MORE', 'MONEY', difficulty, actualSeed, res.sample);
            }
        }
        const rng = PuzzleCore.createRng(`cryptarithm:${difficulty}:${actualSeed}`);
        // Curated classic bank for hard variety (shuffled by seed) + procedural generator for all difficulties
        const classics = [
            ['SEND', 'MORE', 'MONEY'],
            ['BASE', 'BALL', 'GAMES'],
            ['EAT', 'THAT', 'APPLE'],
            ['CROSS', 'ROADS', 'DANGER'],
        ];
        if (difficulty === 'hard' && rng() < 0.25) {
            const pick = classics[Math.floor(rng() * classics.length)];
            const res = countSolutions(pick[0], pick[1], pick[2], 2);
            if (res.count === 1 && res.sample) {
                return makePuzzle(pick[0], pick[1], pick[2], difficulty, actualSeed, res.sample);
            }
        }
        const cfg = difficulty === 'easy'
            ? { len1: 3, len2: 3, minLetters: 4, maxLetters: 6 }
            : difficulty === 'medium'
                ? { len1: 4, len2: 4, minLetters: 6, maxLetters: 7 }
                : { len1: 4, len2: 4, minLetters: 7, maxLetters: 8 };
        for (let attempt = 0; attempt < 900; attempt++) {
            // Pick distinct digit-to-letter mapping
            const chosenLetters = PuzzleCore.shuffle(LETTER_POOL.split(''), rng).slice(0, cfg.maxLetters);
            const chosenDigits = PuzzleCore.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], rng).slice(0, cfg.maxLetters);
            const digitToLetter = new Map();
            for (let i = 0; i < cfg.maxLetters; i++) {
                digitToLetter.set(chosenDigits[i], chosenLetters[i]);
            }
            // Generate two numbers whose digits come from chosenDigits
            const nonZero = chosenDigits.filter(d => d !== 0);
            if (nonZero.length < 2)
                continue;
            let n1 = 0;
            let n2 = 0;
            for (let k = 0; k < cfg.len1; k++) {
                const pool = k === 0 ? nonZero : chosenDigits;
                n1 = n1 * 10 + pool[Math.floor(rng() * pool.length)];
            }
            for (let k = 0; k < cfg.len2; k++) {
                const pool = k === 0 ? nonZero : chosenDigits;
                n2 = n2 * 10 + pool[Math.floor(rng() * pool.length)];
            }
            const sum = n1 + n2;
            const s1 = String(n1);
            const s2 = String(n2);
            const sr = String(sum);
            // Every digit of sum must be in digitToLetter
            let allMapped = true;
            for (let i = 0; i < sr.length; i++) {
                if (!digitToLetter.has(Number(sr[i]))) {
                    allMapped = false;
                    break;
                }
            }
            if (!allMapped)
                continue;
            const w1 = s1.split('').map(d => digitToLetter.get(Number(d))).join('');
            const w2 = s2.split('').map(d => digitToLetter.get(Number(d))).join('');
            const wr = sr.split('').map(d => digitToLetter.get(Number(d))).join('');
            const distinct = new Set((w1 + w2 + wr).split('')).size;
            if (distinct < cfg.minLetters || distinct > cfg.maxLetters)
                continue;
            const res = countSolutions(w1, w2, wr, 2);
            if (res.count === 1 && res.sample) {
                return makePuzzle(w1, w2, wr, difficulty, actualSeed, res.sample);
            }
        }
        // Guaranteed unique classic fallback
        const fb = countSolutions('SEND', 'MORE', 'MONEY', 2);
        return makePuzzle('SEND', 'MORE', 'MONEY', difficulty, actualSeed, fb.sample);
    }
    Cryptarithm.generate = generate;
    function validate(puzzle, mapping) {
        const leadSet = new Set(puzzle.leading);
        const leadZeroLetters = [];
        const digitBuckets = new Map();
        let assignedCount = 0;
        for (const ch of puzzle.letters) {
            const d = mapping[ch];
            if (typeof d === 'number' && d >= 0 && d <= 9) {
                assignedCount++;
                if (d === 0 && leadSet.has(ch))
                    leadZeroLetters.push(ch);
                const arr = digitBuckets.get(d) ?? [];
                arr.push(ch);
                digitBuckets.set(d, arr);
            }
        }
        const dupSet = new Set();
        for (const arr of digitBuckets.values()) {
            if (arr.length > 1) {
                for (const ch of arr)
                    dupSet.add(ch);
            }
        }
        let sumMismatch = false;
        if (assignedCount === puzzle.letters.length && leadZeroLetters.length === 0 && dupSet.size === 0) {
            const evalWord = (w) => Number(w.split('').map(ch => String(mapping[ch])).join(''));
            if (evalWord(puzzle.word1) + evalWord(puzzle.word2) !== evalWord(puzzle.result)) {
                sumMismatch = true;
            }
        }
        const conflictCount = leadZeroLetters.length + dupSet.size + (sumMismatch ? 1 : 0);
        const solved = assignedCount === puzzle.letters.length && conflictCount === 0;
        return {
            solved,
            assignedCount,
            totalLetters: puzzle.letters.length,
            conflictCount,
            leadZeroLetters,
            dupLetters: Array.from(dupSet),
            sumMismatch,
        };
    }
    Cryptarithm.validate = validate;
    function getHint(puzzle, mapping) {
        for (const ch of puzzle.letters) {
            const cur = mapping[ch];
            const truth = puzzle.solution[ch];
            if (typeof cur === 'number' && cur >= 0 && cur !== truth) {
                return { letter: ch, digit: truth };
            }
        }
        for (const ch of puzzle.letters) {
            const cur = mapping[ch];
            if (typeof cur !== 'number' || cur < 0) {
                return { letter: ch, digit: puzzle.solution[ch] };
            }
        }
        return null;
    }
    Cryptarithm.getHint = getHint;
})(Cryptarithm || (Cryptarithm = {}));

// --- src/cryptarithm-ui.ts ---
"use strict";
const cryptarithmGame = () => {
    const SAVE_KEY = 'puzzle.cryptarithm.v1';
    let puzzle = Cryptarithm.generate('easy');
    let mapping = {};
    let history = [];
    let selectedLetter = '';
    let elapsed = 0;
    let hintLetter = '';
    let banner = null;
    let timerHandle = 0;
    let lastTick = 0;
    let mounted = false;
    const tx = () => {
        const lang = document.documentElement.lang;
        return lang in cryptarithmText ? cryptarithmText[lang] : cryptarithmText.en;
    };
    function initFor(p) {
        puzzle = p;
        mapping = {};
        history = [];
        selectedLetter = p.letters[0] ?? '';
        elapsed = 0;
        hintLetter = '';
        banner = null;
    }
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !isObject(raw.mapping) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Cryptarithm.generate(diff, raw.seed);
        puzzle = p;
        mapping = {};
        for (const ch of p.letters) {
            const v = raw.mapping[ch];
            if (typeof v === 'number' && v >= 0 && v <= 9)
                mapping[ch] = v;
        }
        history = [];
        selectedLetter = p.letters.find(ch => mapping[ch] === undefined) ?? p.letters[0] ?? '';
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintLetter = '';
        banner = null;
        return true;
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, mapping, elapsed });
    }
    function formatTime(ms) {
        const sec = Math.max(0, Math.floor(ms / 1000));
        return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }
    function startTimer() {
        stopTimer();
        lastTick = performance.now();
        timerHandle = window.setInterval(() => {
            if (!mounted || Cryptarithm.validate(puzzle, mapping).solved)
                return;
            const now = performance.now();
            elapsed += Math.min(2000, now - lastTick);
            lastTick = now;
            const el = document.getElementById('crTime');
            if (el)
                el.textContent = formatTime(elapsed);
        }, 500);
    }
    function stopTimer() {
        if (timerHandle) {
            window.clearInterval(timerHandle);
            timerHandle = 0;
        }
    }
    function assignDigit(digit) {
        if (!selectedLetter)
            return;
        history.push({ ...mapping });
        if (history.length > 150)
            history.shift();
        if (digit === null) {
            delete mapping[selectedLetter];
        }
        else if (mapping[selectedLetter] === digit) {
            delete mapping[selectedLetter];
        }
        else {
            mapping[selectedLetter] = digit;
            // Advance to next unassigned letter automatically
            const nextUnassigned = puzzle.letters.find(ch => mapping[ch] === undefined);
            if (nextUnassigned)
                selectedLetter = nextUnassigned;
        }
        hintLetter = '';
        banner = null;
        persist();
        renderView();
    }
    function onKeyDown(e) {
        if (!mounted)
            return;
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
            return;
        if (e.key >= '0' && e.key <= '9') {
            e.preventDefault();
            assignDigit(Number(e.key));
        }
        else if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault();
            assignDigit(null);
        }
        else if (e.key.length === 1) {
            const up = e.key.toUpperCase();
            if (puzzle.letters.includes(up)) {
                selectedLetter = up;
                renderView();
            }
        }
    }
    function openSetupDialog() {
        const m = tx();
        modal(m.setupTitle);
        const body = get('#content');
        const wrap = document.createElement('div');
        wrap.className = 'pz-setup-form';
        const diffRow = document.createElement('div');
        diffRow.className = 'pz-diff-row';
        let chosenDiff = puzzle.difficulty;
        const diffs = [
            { id: 'easy', label: m.easy },
            { id: 'medium', label: m.medium },
            { id: 'hard', label: m.hard },
        ];
        const diffBtns = [];
        for (const d of diffs) {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = d.label;
            if (d.id === chosenDiff)
                b.classList.add('primary');
            b.onclick = () => {
                chosenDiff = d.id;
                diffBtns.forEach(btn => btn.classList.remove('primary'));
                b.classList.add('primary');
            };
            diffBtns.push(b);
            diffRow.appendChild(b);
        }
        wrap.appendChild(diffRow);
        const seedRow = document.createElement('div');
        seedRow.className = 'pz-seed-row';
        const input = document.createElement('input');
        input.type = 'text';
        input.value = puzzle.seed;
        input.placeholder = m.seedPlaceholder;
        const shuf = document.createElement('button');
        shuf.type = 'button';
        shuf.textContent = m.shuffle;
        shuf.onclick = () => { input.value = PuzzleCore.randomSeed(); };
        seedRow.appendChild(input);
        seedRow.appendChild(shuf);
        wrap.appendChild(seedRow);
        const go = document.createElement('button');
        go.type = 'button';
        go.className = 'primary';
        go.textContent = m.start;
        go.onclick = () => {
            initFor(Cryptarithm.generate(chosenDiff, PuzzleCore.normalizeSeed(input.value)));
            persist();
            get('dialog').close();
            renderView();
        };
        wrap.appendChild(go);
        body.appendChild(wrap);
    }
    function renderView() {
        const root = get('#cryptarithmView');
        const m = tx();
        const v = Cryptarithm.validate(puzzle, mapping);
        const conflictSet = new Set([...v.leadZeroLetters, ...v.dupLetters]);
        const usedDigits = new Set(Object.values(mapping));
        root.innerHTML = '';
        // Main equation & keypad panel
        const board = document.createElement('section');
        board.className = 'panel cr-board';
        const eq = document.createElement('div');
        eq.className = 'cr-equation';
        const buildWordRow = (word, prefix) => {
            const row = document.createElement('div');
            row.className = 'cr-row';
            if (prefix) {
                const p = document.createElement('span');
                p.className = 'cr-plus';
                p.textContent = prefix;
                row.appendChild(p);
            }
            for (const ch of word) {
                const tile = document.createElement('div');
                tile.className = 'cr-tile';
                if (ch === selectedLetter)
                    tile.classList.add('selected');
                if (conflictSet.has(ch))
                    tile.classList.add('conflict');
                if (ch === hintLetter)
                    tile.classList.add('hinted');
                if (v.solved)
                    tile.classList.add('solved');
                const lEl = document.createElement('span');
                lEl.className = 'cr-letter';
                lEl.textContent = ch;
                const dEl = document.createElement('span');
                const val = mapping[ch];
                dEl.className = `cr-digit${val === undefined ? ' empty' : ''}`;
                dEl.textContent = val === undefined ? '?' : String(val);
                tile.appendChild(lEl);
                tile.appendChild(dEl);
                tile.onclick = () => {
                    selectedLetter = ch;
                    renderView();
                };
                row.appendChild(tile);
            }
            return row;
        };
        eq.appendChild(buildWordRow(puzzle.word1, ''));
        eq.appendChild(buildWordRow(puzzle.word2, '+'));
        const div = document.createElement('div');
        div.className = 'cr-divider';
        eq.appendChild(div);
        eq.appendChild(buildWordRow(puzzle.result, ''));
        board.appendChild(eq);
        // Letter chips bar
        const chips = document.createElement('div');
        chips.className = 'cr-chips';
        for (const ch of puzzle.letters) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cr-chip';
            if (ch === selectedLetter)
                btn.classList.add('selected');
            if (conflictSet.has(ch))
                btn.classList.add('conflict');
            const val = mapping[ch];
            btn.textContent = `${ch} = ${val === undefined ? '?' : val}`;
            btn.onclick = () => {
                selectedLetter = ch;
                renderView();
            };
            chips.appendChild(btn);
        }
        board.appendChild(chips);
        // 0-9 keypad
        const keypad = document.createElement('div');
        keypad.className = 'cr-keypad';
        for (let d = 0; d <= 9; d++) {
            const k = document.createElement('button');
            k.type = 'button';
            k.className = `cr-key${usedDigits.has(d) ? ' used' : ''}`;
            k.textContent = String(d);
            k.onclick = () => assignDigit(d);
            keypad.appendChild(k);
        }
        const clr = document.createElement('button');
        clr.type = 'button';
        clr.className = 'cr-key clear-btn';
        clr.textContent = m.clear;
        clr.onclick = () => assignDigit(null);
        keypad.appendChild(clr);
        board.appendChild(keypad);
        root.appendChild(board);
        // Sidebar
        const side = document.createElement('div');
        side.className = 'cr-side';
        const topPanel = document.createElement('section');
        topPanel.className = 'panel';
        const cfgRow = document.createElement('div');
        cfgRow.className = 'cl-config';
        const setupBtn = document.createElement('button');
        setupBtn.type = 'button';
        const dLbl = puzzle.difficulty === 'easy' ? m.easy : puzzle.difficulty === 'medium' ? m.medium : m.hard;
        setupBtn.textContent = `${dLbl} · ${puzzle.seed}`;
        setupBtn.onclick = openSetupDialog;
        cfgRow.appendChild(setupBtn);
        const tools = document.createElement('div');
        tools.className = 'cl-tools';
        const undoBtn = document.createElement('button');
        undoBtn.type = 'button';
        undoBtn.title = m.undo;
        undoBtn.disabled = history.length === 0;
        undoBtn.innerHTML = '<svg><use href="#undoIcon"/></svg>';
        undoBtn.onclick = () => {
            const prev = history.pop();
            if (!prev)
                return;
            mapping = prev;
            hintLetter = '';
            banner = null;
            persist();
            renderView();
        };
        tools.appendChild(undoBtn);
        const hintBtn = document.createElement('button');
        hintBtn.type = 'button';
        hintBtn.title = m.hint;
        hintBtn.innerHTML = '<svg><use href="#bulb"/></svg>';
        hintBtn.onclick = () => {
            const h = Cryptarithm.getHint(puzzle, mapping);
            if (!h)
                return;
            selectedLetter = h.letter;
            hintLetter = h.letter;
            banner = m.hintMsg.replace('{letter}', h.letter).replace('{digit}', String(h.digit));
            renderView();
        };
        tools.appendChild(hintBtn);
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.title = m.reset;
        resetBtn.innerHTML = '<svg><use href="#restart"/></svg>';
        resetBtn.onclick = () => {
            history.push({ ...mapping });
            mapping = {};
            hintLetter = '';
            banner = null;
            persist();
            renderView();
        };
        tools.appendChild(resetBtn);
        cfgRow.appendChild(tools);
        topPanel.appendChild(cfgRow);
        const stats = document.createElement('div');
        stats.className = 'cl-stats';
        stats.innerHTML = `
      <div class="cl-stat-item"><b>${v.assignedCount}/${v.totalLetters}</b><span>${m.assignedStat}</span></div>
      <div class="cl-stat-item"><b>${v.conflictCount}</b><span>${m.conflictStat}</span></div>
      <time id="crTime">${formatTime(elapsed)}</time>
    `;
        topPanel.appendChild(stats);
        side.appendChild(topPanel);
        const msgPanel = document.createElement('section');
        msgPanel.className = 'panel';
        const msgBox = document.createElement('div');
        msgBox.className = 'cl-msg';
        const h2 = document.createElement('h2');
        h2.textContent = v.solved ? m.won : m.ready;
        const pEl = document.createElement('p');
        if (v.solved)
            pEl.textContent = m.wonSub.replace('{time}', formatTime(elapsed));
        else if (v.leadZeroLetters.length > 0)
            pEl.textContent = m.leadZeroErr;
        else if (v.dupLetters.length > 0)
            pEl.textContent = m.dupErr;
        else if (v.sumMismatch)
            pEl.textContent = m.sumErr;
        else
            pEl.textContent = m.readySub;
        msgBox.appendChild(h2);
        msgBox.appendChild(pEl);
        msgPanel.appendChild(msgBox);
        if (banner) {
            const fb = document.createElement('div');
            fb.className = 'cl-feedback';
            fb.textContent = banner;
            msgPanel.appendChild(fb);
        }
        const prog = document.createElement('progress');
        prog.max = v.totalLetters;
        prog.value = v.assignedCount;
        msgPanel.appendChild(prog);
        const newBtn = document.createElement('button');
        newBtn.type = 'button';
        newBtn.className = 'primary';
        newBtn.innerHTML = `<svg><use href="#plus"/></svg><span>${m.newGame}</span>`;
        newBtn.onclick = () => {
            initFor(Cryptarithm.generate(puzzle.difficulty));
            persist();
            renderView();
        };
        msgPanel.appendChild(newBtn);
        side.appendChild(msgPanel);
        root.appendChild(side);
    }
    return {
        id: 'cryptarithm',
        view: 'cryptarithmView',
        title: () => tx().title,
        category: () => t.catNumbers,
        description: () => tx().intro,
        preview: () => {
            const wrap = document.createElement('div');
            wrap.className = 'pz-preview-wrap';
            wrap.innerHTML = `<svg viewBox="0 0 120 120" class="pz-preview" aria-hidden="true">
        <rect x="10" y="10" width="100" height="100" rx="10" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <g font-family="ui-monospace,monospace" font-weight="800" font-size="16" text-anchor="end">
          <text x="98" y="39" fill="var(--ink)">SEND</text>
          <text x="98" y="62" fill="var(--accent)">+MORE</text>
          <line x1="22" y1="71" x2="100" y2="71" stroke="var(--ink)" stroke-width="2.4"/>
          <text x="98" y="94" fill="var(--ink)">MONEY</text>
        </g>
      </svg>`;
            return wrap;
        },
        resumable: () => {
            if (loadSave())
                return Object.keys(mapping).length > 0;
            initFor(Cryptarithm.generate('easy'));
            return false;
        },
        launch: (opts) => {
            const diff = opts.difficulty ?? puzzle.difficulty;
            if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
                initFor(Cryptarithm.generate(diff, opts.seed));
                persist();
            }
            else if (!selectedLetter) {
                if (!loadSave())
                    initFor(Cryptarithm.generate('easy'));
            }
        },
        render: () => {
            mounted = true;
            if (!selectedLetter) {
                if (!loadSave())
                    initFor(Cryptarithm.generate('easy'));
            }
            window.addEventListener('keydown', onKeyDown);
            renderView();
            startTimer();
        },
        leave: () => {
            mounted = false;
            window.removeEventListener('keydown', onKeyDown);
            stopTimer();
            persist();
        },
        help: () => {
            const m = tx();
            modal(m.title);
            paragraph(m.intro);
            paragraph(m.rules1);
            paragraph(m.rules2);
            paragraph(m.rules3);
        },
    };
};
registerBundle('cryptarithm', () => [cryptarithmGame()]);
