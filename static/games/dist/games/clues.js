"use strict";
// --- src/clues-i18n.ts ---
"use strict";
const cluesEnglish = {
    title: 'Clues',
    intro: 'Deduce who is Innocent and who is a Criminal from logical statements—100% pure logic, zero guessing.',
    rules1: 'Every suspect on the grid is either Innocent (green) or a Criminal (red). Neighbors include all 8 surrounding cards (horizontal, vertical, and diagonal).',
    rules2: 'Click Innocent or Criminal on a hidden card ONLY when current clues logically prove it. Flipping a correct card reveals their clue!',
    rules3: 'Guessing before a card is logically forced is blocked so every single step is pure deduction. Click a revealed card to cross out finished clues.',
    easy: 'Easy (3×4)',
    medium: 'Medium (4×4)',
    hard: 'Hard (4×4)',
    seed: 'Seed',
    seedPlaceholder: 'e.g. CLUE42',
    shuffle: 'Random',
    start: 'Start',
    setupTitle: 'Difficulty & Seed',
    innocent: 'Innocent',
    criminal: 'Criminal',
    revealedStat: 'Revealed',
    mistakesStat: 'Mistakes',
    hint: 'Hint',
    reset: 'Reset',
    newGame: 'New Case',
    ready: 'Deduce every suspect with pure logic',
    readySub: 'Click Innocent or Criminal only when logically proven.',
    won: 'Case Solved!',
    wonSub: 'All suspects deduced with zero guessing ({time}).',
    notForced: 'Not enough clues yet to deduce {name} — no guessing!',
    wrongGuess: '{name} contradicts the current clues!',
    hintAssume: 'Keep the revealed identities. Assume {name} has the role {role}. Possible assignments · {n}.',
    hintCounts: 'Under this assumption the possible criminal counts are [{counts}]. None equals {k}.',
    hintLeft: 'Assignments left · {n}',
    hintMsg: 'The assumption fails. The only possible role for {name} is {role}.',
    colPrefix: 'Col',
    rowPrefix: 'Row',
    // Clue templates
    clueNeighCount: '{name} has exactly {k} criminal(s) among their neighbors.',
    clueRowCount: 'Row {row} has exactly {k} criminal(s).',
    clueColCount: 'Column {col} has exactly {k} criminal(s).',
    clueRowConn: 'All criminals in Row {row} are connected.',
    clueColConn: 'All criminals in Column {col} are connected.',
    clueMoreRow: 'Row {a} has more criminals than Row {b}.',
    clueMoreCol: 'Column {a} has more criminals than Column {b}.',
    clueEqualRow: 'Row {a} and Row {b} have the same number of criminals.',
    clueEqualCol: 'Column {a} and Column {b} have the same number of criminals.',
    cluePairSame: '{a} and {b} have the same identity.',
    cluePairDiff: '{a} and {b} have different identities.',
    clueCornersCount: 'There are exactly {k} criminal(s) in the four corners.',
    clueTotalCount: 'There are exactly {k} criminals on the entire board.',
    clueDirAbove: 'There are exactly {k} criminal(s) directly above {name}.',
    clueDirBelow: 'There are exactly {k} criminal(s) directly below {name}.',
    clueDirLeft: 'There are exactly {k} criminal(s) to the left of {name}.',
    clueDirRight: 'There are exactly {k} criminal(s) to the right of {name}.',
    names: 'Alice,Ben,Chloe,David,Emma,Felix,Grace,Henry,Iris,Jack,Kate,Leo,Mia,Noah,Owen,Paul',
};
const cluesText = {
    en: cluesEnglish,
    'zh-CN': {
        title: '证词推理',
        intro: '根据已翻开人物的文字证词，纯逻辑推理出每位嫌疑人是无辜还是罪犯，全程无猜。',
        rules1: '棋盘上每位嫌疑人不是「无辜」（绿）就是「罪犯」（红）。“邻居”指周围八个方向（含斜对角）紧邻的卡片。',
        rules2: '只有在现有证词已能 100% 逻辑证明某人身份时，才能点击「无辜」或「罪犯」揭晓其身份并解锁他的新证词。',
        rules3: '若证词尚不足以唯一推出某人身份，系统会拦截猜测；点击已翻开的卡片可给已用完的证词划删除线。',
        easy: '简单 (3×4)',
        medium: '中等 (4×4)',
        hard: '困难 (4×4)',
        seed: '种子',
        seedPlaceholder: '如 CLUE42',
        shuffle: '随机',
        start: '开始推理',
        setupTitle: '难度与种子',
        innocent: '无辜',
        criminal: '罪犯',
        revealedStat: '已查明',
        mistakesStat: '误判',
        hint: '提示',
        reset: '重置',
        newGame: '新案件',
        ready: '用纯逻辑查明所有人身份',
        readySub: '仅在现有证词足以唯一证明时指认无辜或罪犯。',
        won: '案件告破！',
        wonSub: '全程无猜完成全部推理（{time}）。',
        notForced: '现有证词还不足以唯一推出 {name} 的身份，禁止猜测！',
        wrongGuess: '指认 {name} 与现有证词矛盾！',
        hintAssume: '固定已翻开的身份。假设{name}是「{role}」，共有 {n} 种身份组合。',
        hintCounts: '在上述假设下，这个范围内的罪犯人数只能取 [{counts}]，不可能是 {k}。',
        hintLeft: '还剩 {n} 种组合',
        hintMsg: '假设不成立，所以{name}只能是「{role}」。',
        colPrefix: '列',
        rowPrefix: '第',
        clueNeighCount: '{name} 的周围邻居里恰好有 {k} 名罪犯。',
        clueRowCount: '第 {row} 行恰好有 {k} 名罪犯。',
        clueColCount: '{col} 列恰好有 {k} 名罪犯。',
        clueRowConn: '第 {row} 行的所有罪犯彼此相邻连成一片。',
        clueColConn: '{col} 列的所有罪犯彼此相邻连成一片。',
        clueMoreRow: '第 {a} 行的罪犯比第 {b} 行多。',
        clueMoreCol: '{a} 列的罪犯比 {b} 列多。',
        clueEqualRow: '第 {a} 行和第 {b} 行的罪犯人数相同。',
        clueEqualCol: '{a} 列和 {b} 列的罪犯人数相同。',
        cluePairSame: '{a} 和 {b} 的身份相同。',
        cluePairDiff: '{a} 和 {b} 的身份不同。',
        clueCornersCount: '四个角落里恰好有 {k} 名罪犯。',
        clueTotalCount: '整张棋盘上恰好共有 {k} 名罪犯。',
        clueDirAbove: '{name} 的正上方同列有 {k} 名罪犯。',
        clueDirBelow: '{name} 的正下方同列有 {k} 名罪犯。',
        clueDirLeft: '{name} 的左侧同行有 {k} 名罪犯。',
        clueDirRight: '{name} 的右侧同行有 {k} 名罪犯。',
        names: '艾莉丝,本,克洛伊,大卫,艾玛,菲利克斯,格蕾丝,亨利,艾瑞丝,杰克,凯特,利奥,米娅,诺亚,欧文,保罗',
    },
    'zh-TW': {
        title: '證詞推理',
        intro: '根據已翻開人物的文字證詞，純邏輯推理出每位嫌疑人是無辜還是罪犯，全程無猜。',
        rules1: '棋盤上每位嫌疑人不是「無辜」（綠）就是「罪犯」（紅）。「鄰居」指周圍八個方向（含斜對角）緊鄰的卡片。',
        rules2: '只有在現有證詞已能 100% 邏輯證明某人身分時，才能點擊「無辜」或「罪犯」揭曉其身分並解鎖新證詞。',
        rules3: '若證詞尚不足以唯一推出某人身分，系統會攔截猜測；點擊已翻開的卡片可給已用完的證詞劃刪除線。',
        easy: '簡單 (3×4)',
        medium: '中等 (4×4)',
        hard: '困難 (4×4)',
        seed: '種子',
        seedPlaceholder: '如 CLUE42',
        shuffle: '隨機',
        start: '開始推理',
        setupTitle: '難度與種子',
        innocent: '無辜',
        criminal: '罪犯',
        revealedStat: '已查明',
        mistakesStat: '誤判',
        hint: '提示',
        reset: '重置',
        newGame: '新案件',
        ready: '用純邏輯查明所有人身分',
        readySub: '僅在現有證詞足以唯一證明時指認無辜或罪犯。',
        won: '案件告破！',
        wonSub: '全程無猜完成全部推理（{time}）。',
        notForced: '現有證詞還不足以唯一推出 {name} 的身分，禁止猜測！',
        wrongGuess: '指認 {name} 與現有證詞矛盾！',
        hintAssume: '固定已翻開的身分。假設{name}是「{role}」，共有 {n} 種身分組合。',
        hintCounts: '在上述假設下，這個範圍內的罪犯人數只能取 [{counts}]，不可能是 {k}。',
        hintLeft: '還剩 {n} 種組合',
        hintMsg: '假設不成立，所以{name}只能是「{role}」。',
        colPrefix: '行',
        rowPrefix: '第',
        clueNeighCount: '{name} 的周圍鄰居裡恰好有 {k} 名罪犯。',
        clueRowCount: '第 {row} 列恰好有 {k} 名罪犯。',
        clueColCount: '{col} 行恰好有 {k} 名罪犯。',
        clueRowConn: '第 {row} 列的所有罪犯彼此相鄰連成一片。',
        clueColConn: '{col} 行的所有罪犯彼此相鄰連成一片。',
        clueMoreRow: '第 {a} 列的罪犯比第 {b} 列多。',
        clueMoreCol: '{a} 行的罪犯比 {b} 行多。',
        clueEqualRow: '第 {a} 列和第 {b} 列的罪犯人數相同。',
        clueEqualCol: '{a} 行和 {b} 行的罪犯人數相同。',
        cluePairSame: '{a} 和 {b} 的身分相同。',
        cluePairDiff: '{a} 和 {b} 的身分不同。',
        clueCornersCount: '四個角落裡恰好有 {k} 名罪犯。',
        clueTotalCount: '整張棋盤上恰好共有 {k} 名罪犯。',
        clueDirAbove: '{name} 的正上方同行有 {k} 名罪犯。',
        clueDirBelow: '{name} 的正下方同行有 {k} 名罪犯。',
        clueDirLeft: '{name} 的左側同列有 {k} 名罪犯。',
        clueDirRight: '{name} 的右側同列有 {k} 名罪犯。',
        names: '艾莉絲,本,克洛伊,大衛,艾瑪,菲利克斯,格蕾絲,亨利,艾瑞絲,傑克,凱特,利奧,米婭,諾亞,歐文,保羅',
    },
    ja: {
        title: '証言ロジック',
        intro: '公開された証言テキストから、全員が無実か犯人かを100%純粋な論理だけで推理しましょう。',
        rules1: '各カードは「無実」（緑）または「犯人」（赤）です。「周囲」は斜めを含む最大8枚の隣接カードを指します。',
        rules2: '現在の証言から論理的に確定できる場合のみ「無実」か「犯人」を選べます。正解すると新たな証言が開示されます。',
        rules3: '推測によるクリックはブロックされます。解決済みの証言カードをクリックすると取り消し線を付けられます。',
        easy: '初級 (3×4)',
        medium: '中級 (4×4)',
        hard: '上級 (4×4)',
        seed: 'シード',
        seedPlaceholder: '例: CLUE42',
        shuffle: 'ランダム',
        start: '開始する',
        setupTitle: '難易度とシード',
        innocent: '無実',
        criminal: '犯人',
        revealedStat: '判明',
        mistakesStat: 'ミス',
        hint: 'ヒント',
        reset: 'リセット',
        newGame: '新しい事件',
        ready: '純粋な論理で全員の正体を暴こう',
        readySub: '証言から確定できる人物だけを選んでください。',
        won: '事件解決！',
        wonSub: '推測なしで全員を推理しました（{time}）。',
        notForced: '現在の証言だけでは {name} を確定できません（推測不可）！',
        wrongGuess: '{name} の判定は現在の証言と矛盾しています！',
        hintAssume: '公開された身分を固定し、{name} が「{role}」だと仮定すると、組み合わせは {n} 通りです。',
        hintCounts: 'この仮定では範囲内の犯人の数は [{counts}] に限られ、{k} 人にはなりません。',
        hintLeft: '残り {n} 通り',
        hintMsg: '仮定は矛盾します。よって {name} は「{role}」です。',
        colPrefix: '列',
        rowPrefix: '行',
        clueNeighCount: '{name} の周囲にはちょうど {k} 人の犯人がいる。',
        clueRowCount: '{row} 行目にはちょうど {k} 人の犯人がいる。',
        clueColCount: '{col} 列にはちょうど {k} 人の犯人がいる。',
        clueRowConn: '{row} 行目の犯人は全員つながっている。',
        clueColConn: '{col} 列の犯人は全員つながっている。',
        clueMoreRow: '{a} 行目は {b} 行目より犯人が多い。',
        clueMoreCol: '{a} 列は {b} 列より犯人が多い。',
        clueEqualRow: '{a} 行目と {b} 行目の犯人数は同じ。',
        clueEqualCol: '{a} 列と {b} 列の犯人数は同じ。',
        cluePairSame: '{a} と {b} は同じ立場である。',
        cluePairDiff: '{a} と {b} は異なる立場である。',
        clueCornersCount: '四隅にはちょうど {k} 人の犯人がいる。',
        clueTotalCount: '盤面全体で犯人はちょうど {k} 人いる。',
        clueDirAbove: '{name} より上（同列）にはちょうど {k} 人の犯人がいる。',
        clueDirBelow: '{name} より下（同列）にはちょうど {k} 人の犯人がいる。',
        clueDirLeft: '{name} より左（同行）にはちょうど {k} 人の犯人がいる。',
        clueDirRight: '{name} より右（同行）にはちょうど {k} 人の犯人がいる。',
        names: 'アリス,ベン,クロエ,デイビッド,エマ,フェリックス,グレース,ヘンリー,アイリス,ジャック,ケイト,レオ,ミア,ノア,オーウェン,ポール',
    },
};

// --- src/clues.ts ---
"use strict";
// Clues: original pure-text logic deduction puzzle inspired by Zebra / Clues by Sam.
// Uses exact 2^N bitmask enumeration (N <= 16) to guarantee 100% pure-logic solvability with zero guessing.
var Clues;
(function (Clues) {
    const CONFIG = {
        easy: { cols: 3, rows: 4, startCards: 1, banExtremes: false, multiClueWeight: 40 },
        medium: { cols: 4, rows: 4, startCards: 2, banExtremes: true, multiClueWeight: 100 },
        hard: { cols: 4, rows: 4, startCards: 2, banExtremes: true, multiClueWeight: 160 },
    };
    function popcount(x) {
        let v = x;
        let c = 0;
        while (v) {
            v &= v - 1;
            c++;
        }
        return c;
    }
    function neighborsMask(cols, rows, idx) {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        let m = 0;
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0)
                    continue;
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                    m |= 1 << (nr * cols + nc);
                }
            }
        }
        return m;
    }
    function rowMask(cols, r) {
        let m = 0;
        for (let c = 0; c < cols; c++)
            m |= 1 << (r * cols + c);
        return m;
    }
    function colMask(cols, rows, c) {
        let m = 0;
        for (let r = 0; r < rows; r++)
            m |= 1 << (r * cols + c);
        return m;
    }
    function dirMask(cols, rows, idx, dir) {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        let m = 0;
        if (dir === 'above') {
            for (let rr = 0; rr < r; rr++)
                m |= 1 << (rr * cols + c);
        }
        if (dir === 'below') {
            for (let rr = r + 1; rr < rows; rr++)
                m |= 1 << (rr * cols + c);
        }
        if (dir === 'left') {
            for (let cc = 0; cc < c; cc++)
                m |= 1 << (r * cols + cc);
        }
        if (dir === 'right') {
            for (let cc = c + 1; cc < cols; cc++)
                m |= 1 << (r * cols + cc);
        }
        return m;
    }
    function isLineConnected(bits) {
        let seen = false;
        let ended = false;
        for (let i = 0; i < bits.length; i++) {
            if (bits[i] === 1) {
                if (ended)
                    return false;
                seen = true;
            }
            else if (seen) {
                ended = true;
            }
        }
        return true;
    }
    function evalClue(cols, rows, clue, world) {
        switch (clue.kind) {
            case 'neigh_count':
                return popcount(world & neighborsMask(cols, rows, clue.a)) === clue.k;
            case 'row_count':
                return popcount(world & rowMask(cols, clue.a)) === clue.k;
            case 'col_count':
                return popcount(world & colMask(cols, rows, clue.a)) === clue.k;
            case 'row_conn': {
                const bits = [];
                for (let c = 0; c < cols; c++)
                    bits.push((world >>> (clue.a * cols + c)) & 1);
                return isLineConnected(bits);
            }
            case 'col_conn': {
                const bits = [];
                for (let r = 0; r < rows; r++)
                    bits.push((world >>> (r * cols + clue.a)) & 1);
                return isLineConnected(bits);
            }
            case 'more_row':
                return popcount(world & rowMask(cols, clue.a)) > popcount(world & rowMask(cols, clue.b));
            case 'more_col':
                return popcount(world & colMask(cols, rows, clue.a)) > popcount(world & colMask(cols, rows, clue.b));
            case 'equal_row':
                return popcount(world & rowMask(cols, clue.a)) === popcount(world & rowMask(cols, clue.b));
            case 'equal_col':
                return popcount(world & colMask(cols, rows, clue.a)) === popcount(world & colMask(cols, rows, clue.b));
            case 'pair_same':
                return ((world >>> clue.a) & 1) === ((world >>> clue.b) & 1);
            case 'pair_diff':
                return ((world >>> clue.a) & 1) !== ((world >>> clue.b) & 1);
            case 'corners_count': {
                const cm = (1 << 0) | (1 << (cols - 1)) | (1 << ((rows - 1) * cols)) | (1 << (rows * cols - 1));
                return popcount(world & cm) === clue.k;
            }
            case 'total_count':
                return popcount(world) === clue.k;
            case 'dir_above':
                return popcount(world & dirMask(cols, rows, clue.a, 'above')) === clue.k;
            case 'dir_below':
                return popcount(world & dirMask(cols, rows, clue.a, 'below')) === clue.k;
            case 'dir_left':
                return popcount(world & dirMask(cols, rows, clue.a, 'left')) === clue.k;
            case 'dir_right':
                return popcount(world & dirMask(cols, rows, clue.a, 'right')) === clue.k;
        }
    }
    Clues.evalClue = evalClue;
    function countArea(cols, rows, clue) {
        switch (clue.kind) {
            case 'neigh_count': return neighborsMask(cols, rows, clue.a);
            case 'row_count': return rowMask(cols, clue.a);
            case 'col_count': return colMask(cols, rows, clue.a);
            case 'corners_count': return 1 | (1 << (cols - 1)) | (1 << ((rows - 1) * cols)) | (1 << (rows * cols - 1));
            case 'total_count': return (1 << (rows * cols)) - 1;
            case 'dir_above': return dirMask(cols, rows, clue.a, 'above');
            case 'dir_below': return dirMask(cols, rows, clue.a, 'below');
            case 'dir_left': return dirMask(cols, rows, clue.a, 'left');
            case 'dir_right': return dirMask(cols, rows, clue.a, 'right');
            default: return null;
        }
    }
    function makePredicate(cols, rows, clue) {
        const area = countArea(cols, rows, clue);
        if (area !== null)
            return w => popcount(w & area) === clue.k;
        if (clue.kind === 'more_row') {
            const ma = rowMask(cols, clue.a);
            const mb = rowMask(cols, clue.b);
            return w => popcount(w & ma) > popcount(w & mb);
        }
        if (clue.kind === 'more_col') {
            const ma = colMask(cols, rows, clue.a);
            const mb = colMask(cols, rows, clue.b);
            return w => popcount(w & ma) > popcount(w & mb);
        }
        if (clue.kind === 'equal_row') {
            const ma = rowMask(cols, clue.a);
            const mb = rowMask(cols, clue.b);
            return w => popcount(w & ma) === popcount(w & mb);
        }
        if (clue.kind === 'equal_col') {
            const ma = colMask(cols, rows, clue.a);
            const mb = colMask(cols, rows, clue.b);
            return w => popcount(w & ma) === popcount(w & mb);
        }
        if (clue.kind === 'pair_same') {
            const a = clue.a;
            const b = clue.b;
            return w => ((w >>> a) & 1) === ((w >>> b) & 1);
        }
        if (clue.kind === 'pair_diff') {
            const a = clue.a;
            const b = clue.b;
            return w => ((w >>> a) & 1) !== ((w >>> b) & 1);
        }
        return w => evalClue(cols, rows, clue, w);
    }
    function buildCandidatePool(cols, rows, sol) {
        const n = cols * rows;
        const pool = [];
        for (let i = 0; i < n; i++) {
            const k = popcount(sol & neighborsMask(cols, rows, i));
            pool.push({ kind: 'neigh_count', a: i, b: 0, k });
            const r = Math.floor(i / cols);
            const c = i % cols;
            if (r >= 2)
                pool.push({ kind: 'dir_above', a: i, b: 0, k: popcount(sol & dirMask(cols, rows, i, 'above')) });
            if (rows - 1 - r >= 2)
                pool.push({ kind: 'dir_below', a: i, b: 0, k: popcount(sol & dirMask(cols, rows, i, 'below')) });
            if (c >= 2)
                pool.push({ kind: 'dir_left', a: i, b: 0, k: popcount(sol & dirMask(cols, rows, i, 'left')) });
            if (cols - 1 - c >= 2)
                pool.push({ kind: 'dir_right', a: i, b: 0, k: popcount(sol & dirMask(cols, rows, i, 'right')) });
        }
        for (let r = 0; r < rows; r++) {
            const k = popcount(sol & rowMask(cols, r));
            pool.push({ kind: 'row_count', a: r, b: 0, k });
            if (k >= 2 && k < cols) {
                const c = { kind: 'row_conn', a: r, b: 0, k: 0 };
                if (evalClue(cols, rows, c, sol))
                    pool.push(c);
            }
        }
        for (let c = 0; c < cols; c++) {
            const k = popcount(sol & colMask(cols, rows, c));
            pool.push({ kind: 'col_count', a: c, b: 0, k });
            if (k >= 2 && k < rows) {
                const cl = { kind: 'col_conn', a: c, b: 0, k: 0 };
                if (evalClue(cols, rows, cl, sol))
                    pool.push(cl);
            }
        }
        for (let r1 = 0; r1 < rows; r1++) {
            for (let r2 = r1 + 1; r2 < rows; r2++) {
                const k1 = popcount(sol & rowMask(cols, r1));
                const k2 = popcount(sol & rowMask(cols, r2));
                if (k1 > k2)
                    pool.push({ kind: 'more_row', a: r1, b: r2, k: 0 });
                else if (k2 > k1)
                    pool.push({ kind: 'more_row', a: r2, b: r1, k: 0 });
                else
                    pool.push({ kind: 'equal_row', a: r1, b: r2, k: 0 });
            }
        }
        for (let c1 = 0; c1 < cols; c1++) {
            for (let c2 = c1 + 1; c2 < cols; c2++) {
                const k1 = popcount(sol & colMask(cols, rows, c1));
                const k2 = popcount(sol & colMask(cols, rows, c2));
                if (k1 > k2)
                    pool.push({ kind: 'more_col', a: c1, b: c2, k: 0 });
                else if (k2 > k1)
                    pool.push({ kind: 'more_col', a: c2, b: c1, k: 0 });
                else
                    pool.push({ kind: 'equal_col', a: c1, b: c2, k: 0 });
            }
        }
        // Pairs (orthogonal or knight-step pairs so they feel cohesive)
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                const same = ((sol >>> i) & 1) === ((sol >>> j) & 1);
                pool.push({ kind: same ? 'pair_same' : 'pair_diff', a: i, b: j, k: 0 });
            }
        }
        const cm = (1 << 0) | (1 << (cols - 1)) | (1 << ((rows - 1) * cols)) | (1 << (rows * cols - 1));
        pool.push({ kind: 'corners_count', a: 0, b: 0, k: popcount(sol & cm) });
        pool.push({ kind: 'total_count', a: 0, b: 0, k: popcount(sol) });
        return pool;
    }
    function forcedFromWorlds(n, worlds, len, revealedMask) {
        if (len === 0)
            return [];
        const full = (1 << n) - 1;
        let allOne = full;
        let allZero = full;
        for (let i = 0; i < len; i++) {
            const w = worlds[i];
            allOne &= w;
            allZero &= (~w) & full;
            if ((allOne | allZero) === 0)
                break;
        }
        const out = [];
        for (let i = 0; i < n; i++) {
            const bit = 1 << i;
            if (revealedMask & bit)
                continue;
            if (allOne & bit)
                out.push({ index: i, isCriminal: true });
            else if (allZero & bit)
                out.push({ index: i, isCriminal: false });
        }
        return out;
    }
    function visibleEvidence(puzzle, revealed) {
        let revealedMask = 0;
        const rules = [];
        for (let i = 0; i < puzzle.cols * puzzle.rows; i++) {
            if (!revealed[i])
                continue;
            revealedMask |= 1 << i;
            rules.push({ index: i, test: makePredicate(puzzle.cols, puzzle.rows, puzzle.clues[i]) });
        }
        return { revealedMask, knownOne: puzzle.solutionMask & revealedMask, rules };
    }
    function computeForced(puzzle, revealed) {
        const n = puzzle.cols * puzzle.rows;
        const totalWorlds = 1 << n;
        const { revealedMask, knownOne, rules } = visibleEvidence(puzzle, revealed);
        const full = totalWorlds - 1;
        let allOne = full;
        let allZero = full;
        let count = 0;
        for (let w = 0; w < totalWorlds; w++) {
            if ((w & revealedMask) !== knownOne)
                continue;
            let ok = true;
            for (let p = 0; p < rules.length; p++) {
                if (!rules[p].test(w)) {
                    ok = false;
                    break;
                }
            }
            if (!ok)
                continue;
            count++;
            allOne &= w;
            allZero &= (~w) & full;
            if (((allOne | allZero) & ~revealedMask) === 0)
                break;
        }
        if (count === 0)
            return [];
        const out = [];
        for (let i = 0; i < n; i++) {
            const bit = 1 << i;
            if (revealedMask & bit)
                continue;
            if (allOne & bit)
                out.push({ index: i, isCriminal: true });
            else if (allZero & bit)
                out.push({ index: i, isCriminal: false });
        }
        return out;
    }
    Clues.computeForced = computeForced;
    function getHint(puzzle, revealed) {
        const forced = computeForced(puzzle, revealed)[0];
        if (!forced)
            return null;
        const { revealedMask, knownOne, rules } = visibleEvidence(puzzle, revealed);
        const { cols, rows, clues } = puzzle;
        const bit = 1 << forced.index;
        const contrary = [];
        for (let w = 0; w < (1 << (cols * rows)); w++) {
            if ((w & revealedMask) === knownOne && Boolean(w & bit) !== forced.isCriminal)
                contrary.push(w);
        }
        const proof = PuzzleCore.traceContradiction(contrary, rules, (rule, w) => rule.test(w));
        const steps = proof.map(({ rule, remaining, eliminated }) => {
            const area = countArea(cols, rows, clues[rule.index]);
            // At a contradiction, every surviving assignment fails the final clue.
            const counts = remaining || area === null ? [] :
                Array.from(new Set(eliminated.map(w => popcount(w & area)))).sort((a, b) => a - b);
            return { index: rule.index, remaining, counts };
        });
        return { ...forced, initial: contrary.length, steps };
    }
    Clues.getHint = getHint;
    function formatHint(puzzle, hint, tx) {
        const names = tx.names.split(',');
        const who = `${names[hint.index % names.length]} (${coordLabel(puzzle.cols, hint.index)})`;
        const lines = [tx.hintAssume.replace('{name}', who)
                .replace('{role}', hint.isCriminal ? tx.innocent : tx.criminal).replace('{n}', String(hint.initial))];
        for (const { index, remaining, counts } of hint.steps) {
            const clue = puzzle.clues[index];
            lines.push(`${coordLabel(puzzle.cols, index)} · ${formatClue(puzzle.cols, clue, tx)}`);
            if (counts.length)
                lines.push(tx.hintCounts.replace('{counts}', counts.join(', ')).replace('{k}', String(clue.k)));
            lines.push(`→ ${tx.hintLeft.replace('{n}', String(remaining))}`);
        }
        lines.push(tx.hintMsg.replace('{name}', who).replace('{role}', hint.isCriminal ? tx.criminal : tx.innocent));
        return lines.join('\n');
    }
    Clues.formatHint = formatHint;
    function verifyNoGuess(puzzle) {
        const n = puzzle.cols * puzzle.rows;
        const rev = new Array(n).fill(false);
        for (const idx of puzzle.initialRevealed)
            rev[idx] = true;
        let revCount = puzzle.initialRevealed.length;
        while (revCount < n) {
            const forced = computeForced(puzzle, rev);
            if (forced.length === 0)
                return false;
            for (const f of forced) {
                const truth = ((puzzle.solutionMask >>> f.index) & 1) === 1;
                if (f.isCriminal !== truth)
                    return false;
                if (!rev[f.index]) {
                    rev[f.index] = true;
                    revCount++;
                }
            }
        }
        return true;
    }
    Clues.verifyNoGuess = verifyNoGuess;
    function clueKey(c) {
        return `${c.kind}:${c.a}:${c.b}:${c.k}`;
    }
    function isExtremeClue(cols, rows, c) {
        if (c.kind === 'row_count')
            return c.k === 0 || c.k === cols;
        if (c.kind === 'col_count')
            return c.k === 0 || c.k === rows;
        if (c.kind === 'corners_count')
            return c.k === 0 || c.k === 4;
        if (c.kind === 'neigh_count') {
            const maxN = popcount(neighborsMask(cols, rows, c.a));
            return c.k === 0 || c.k === maxN;
        }
        if (c.kind === 'dir_above')
            return c.k === 0 || c.k === popcount(dirMask(cols, rows, c.a, 'above'));
        if (c.kind === 'dir_below')
            return c.k === 0 || c.k === popcount(dirMask(cols, rows, c.a, 'below'));
        if (c.kind === 'dir_left')
            return c.k === 0 || c.k === popcount(dirMask(cols, rows, c.a, 'left'));
        if (c.kind === 'dir_right')
            return c.k === 0 || c.k === popcount(dirMask(cols, rows, c.a, 'right'));
        return false;
    }
    // Returns how many of `forced` would ALREADY be forced by this single clue alone (ignoring all previous clues).
    function countForcedAlone(totalWorlds, revealedMask, knownOne, pred, forced) {
        let aloneCount = 0;
        for (let fi = 0; fi < forced.length; fi++) {
            const f = forced[fi];
            const oppositeBit = f.isCriminal ? 0 : 1;
            let hasCounterexample = false;
            for (let w = 0; w < totalWorlds; w++) {
                if ((w & revealedMask) !== knownOne)
                    continue;
                if (((w >>> f.index) & 1) !== oppositeBit)
                    continue;
                if (pred(w)) {
                    hasCounterexample = true;
                    break;
                }
            }
            if (!hasCounterexample)
                aloneCount++;
        }
        return aloneCount;
    }
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`clues:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const { cols, rows, startCards, banExtremes, multiClueWeight } = cfg;
        const n = cols * rows;
        const totalWorlds = 1 << n;
        let bestFallback = null;
        let bestFallbackCombo = -1;
        for (let attempt = 0; attempt < 24; attempt++) {
            // Balanced criminal count (between ~35% and ~65%)
            let sol = 0;
            const minCrim = Math.floor(n * 0.35);
            const maxCrim = Math.ceil(n * 0.65);
            for (let g = 0; g < 20; g++) {
                let m = 0;
                for (let i = 0; i < n; i++)
                    if (rng() < 0.5)
                        m |= 1 << i;
                const pc = popcount(m);
                if (pc >= minCrim && pc <= maxCrim) {
                    sol = m;
                    break;
                }
            }
            const startOrder = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
            const initialRevealed = startOrder.slice(0, startCards);
            let revealedMask = 0;
            let knownOne = 0;
            const revealedList = [];
            for (const idx of initialRevealed) {
                revealedMask |= 1 << idx;
                if ((sol >>> idx) & 1)
                    knownOne |= 1 << idx;
                revealedList.push(idx);
            }
            const clues = new Array(n).fill(null);
            const usedKeys = new Set();
            // Maintain surviving worlds in a compact typed array
            let worlds = new Int32Array(totalWorlds >>> startCards);
            let wLen = 0;
            for (let w = 0; w < totalWorlds; w++) {
                if ((w & revealedMask) === knownOne)
                    worlds[wLen++] = w;
            }
            const rawPool = buildCandidatePool(cols, rows, sol);
            const filteredPool = banExtremes
                ? rawPool.filter(c => !isExtremeClue(cols, rows, c))
                : rawPool;
            const pool = PuzzleCore.shuffle(filteredPool, rng);
            const poolPreds = pool.map(c => makePredicate(cols, rows, c));
            let comboSteps = 0;
            let failed = false;
            while (revealedList.length < n) {
                // Check if any unrevealed card is already forced
                const already = forcedFromWorlds(n, worlds, wLen, revealedMask);
                if (already.length > 0) {
                    for (const f of already) {
                        if (!(revealedMask & (1 << f.index))) {
                            revealedMask |= 1 << f.index;
                            if ((sol >>> f.index) & 1)
                                knownOne |= 1 << f.index;
                            revealedList.push(f.index);
                        }
                    }
                    continue;
                }
                // Find a revealed card that has not yet been assigned a clue
                const openSlots = revealedList.filter(idx => clues[idx] === null);
                if (openSlots.length === 0) {
                    failed = true;
                    break;
                }
                const speaker = openSlots[Math.floor(rng() * openSlots.length)];
                const canStageSetupClue = openSlots.length >= 2 && difficulty !== 'easy';
                let bestIdx = -1;
                let bestScore = -1e9;
                let bestFiltered = null;
                let bestFilteredLen = 0;
                let bestWasCombo = false;
                let sampled = 0;
                const startScan = Math.floor(rng() * pool.length);
                for (let step = 0; step < pool.length && sampled < 70; step++) {
                    const pi = (startScan + step) % pool.length;
                    const cand = pool[pi];
                    const key = clueKey(cand);
                    if (usedKeys.has(key))
                        continue;
                    // Ban trivial 1-hop pair giveaways whenever EITHER person is already revealed!
                    if ((cand.kind === 'pair_same' || cand.kind === 'pair_diff')
                        && ((revealedMask & (1 << cand.a)) || (revealedMask & (1 << cand.b))))
                        continue;
                    sampled++;
                    const pred = poolPreds[pi];
                    const nextW = new Int32Array(wLen);
                    let nextLen = 0;
                    for (let i = 0; i < wLen; i++) {
                        const w = worlds[i];
                        if (pred(w))
                            nextW[nextLen++] = w;
                    }
                    if (nextLen === wLen || nextLen === 0)
                        continue;
                    const forced = forcedFromWorlds(n, nextW, nextLen, revealedMask);
                    const fCount = forced.length;
                    const reduction = 1 - nextLen / wLen;
                    let score = 0;
                    let isCombo = false;
                    if (fCount > 0) {
                        const alone = countForcedAlone(totalWorlds, revealedMask, knownOne, pred, forced);
                        const comboCount = fCount - alone;
                        isCombo = comboCount > 0 && alone === 0;
                        if (isCombo) {
                            // True multi-clue deduction: NONE of the forced cards were given away by this clue alone!
                            score = 120 + multiClueWeight - Math.abs(fCount - 1) * 14 + reduction * 15;
                        }
                        else if (comboCount > 0) {
                            // Mixed: some multi-clue, some direct
                            score = 80 + multiClueWeight * 0.4 - alone * 25;
                        }
                        else {
                            // Pure 1-clue giveaway: heavily penalize on medium/hard
                            score = 60 - multiClueWeight * 0.65 - fCount * 12;
                        }
                    }
                    else {
                        // Non-forcing narrowing clue: GREAT when we have another open slot to pair with it!
                        if (canStageSetupClue && reduction >= 0.25 && reduction <= 0.78) {
                            score = 95 + multiClueWeight * 0.55 + reduction * 25;
                        }
                        else {
                            score = reduction * 45;
                        }
                    }
                    if (cand.kind === 'more_row' || cand.kind === 'more_col' || cand.kind === 'equal_row'
                        || cand.kind === 'equal_col' || cand.kind === 'row_conn' || cand.kind === 'col_conn'
                        || cand.kind === 'pair_same' || cand.kind === 'pair_diff') {
                        score += difficulty === 'hard' ? 16 : 8;
                    }
                    if (score > bestScore) {
                        bestScore = score;
                        bestIdx = pi;
                        bestFiltered = nextW;
                        bestFilteredLen = nextLen;
                        bestWasCombo = isCombo;
                        if (isCombo && fCount <= 2 && sampled >= 20)
                            break;
                    }
                }
                if (bestIdx < 0 || !bestFiltered) {
                    failed = true;
                    break;
                }
                const chosen = pool[bestIdx];
                clues[speaker] = chosen;
                usedKeys.add(clueKey(chosen));
                worlds = bestFiltered;
                wLen = bestFilteredLen;
                if (bestWasCombo)
                    comboSteps++;
            }
            if (failed)
                continue;
            // Fill any remaining unassigned cards with truthful unused clues
            for (let i = 0; i < n; i++) {
                if (clues[i] !== null)
                    continue;
                let picked = null;
                for (const cand of pool) {
                    const k = clueKey(cand);
                    if (!usedKeys.has(k)) {
                        picked = cand;
                        usedKeys.add(k);
                        break;
                    }
                }
                clues[i] = picked ?? { kind: 'neigh_count', a: i, b: 0, k: popcount(sol & neighborsMask(cols, rows, i)) };
            }
            const puzzle = {
                cols,
                rows,
                difficulty,
                seed: actualSeed,
                solutionMask: sol,
                initialRevealed,
                clues: clues,
            };
            if (verifyNoGuess(puzzle)) {
                const minCombo = difficulty === 'hard' ? 4 : difficulty === 'medium' ? 2 : 0;
                if (comboSteps >= minCombo)
                    return puzzle;
                if (comboSteps > bestFallbackCombo) {
                    bestFallbackCombo = comboSteps;
                    bestFallback = puzzle;
                }
            }
        }
        if (bestFallback)
            return bestFallback;
        // Ultra-safe deterministic fallback (pair chain from cell 0)
        const sol = 0b010110100101 & ((1 << n) - 1);
        const clues = [];
        for (let i = 0; i < n; i++) {
            const next = (i + 1) % n;
            const same = ((sol >>> i) & 1) === ((sol >>> next) & 1);
            clues.push({ kind: same ? 'pair_same' : 'pair_diff', a: i, b: next, k: 0 });
        }
        return { cols, rows, difficulty, seed: actualSeed, solutionMask: sol, initialRevealed: [0], clues };
    }
    Clues.generate = generate;
    function coordLabel(cols, idx) {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        return `${String.fromCharCode(65 + c)}${r + 1}`;
    }
    Clues.coordLabel = coordLabel;
    function formatClue(cols, clue, tx) {
        const names = tx.names.split(',');
        const nameOf = (idx) => `${names[idx % names.length]} (${coordLabel(cols, idx)})`;
        const colLetter = (c) => String.fromCharCode(65 + c);
        switch (clue.kind) {
            case 'neigh_count':
                return tx.clueNeighCount.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
            case 'row_count':
                return tx.clueRowCount.replace('{row}', String(clue.a + 1)).replace('{k}', String(clue.k));
            case 'col_count':
                return tx.clueColCount.replace('{col}', colLetter(clue.a)).replace('{k}', String(clue.k));
            case 'row_conn':
                return tx.clueRowConn.replace('{row}', String(clue.a + 1));
            case 'col_conn':
                return tx.clueColConn.replace('{col}', colLetter(clue.a));
            case 'more_row':
                return tx.clueMoreRow.replace('{a}', String(clue.a + 1)).replace('{b}', String(clue.b + 1));
            case 'more_col':
                return tx.clueMoreCol.replace('{a}', colLetter(clue.a)).replace('{b}', colLetter(clue.b));
            case 'equal_row':
                return tx.clueEqualRow.replace('{a}', String(clue.a + 1)).replace('{b}', String(clue.b + 1));
            case 'equal_col':
                return tx.clueEqualCol.replace('{a}', colLetter(clue.a)).replace('{b}', colLetter(clue.b));
            case 'pair_same':
                return tx.cluePairSame.replace('{a}', nameOf(clue.a)).replace('{b}', nameOf(clue.b));
            case 'pair_diff':
                return tx.cluePairDiff.replace('{a}', nameOf(clue.a)).replace('{b}', nameOf(clue.b));
            case 'corners_count':
                return tx.clueCornersCount.replace('{k}', String(clue.k));
            case 'total_count':
                return tx.clueTotalCount.replace('{k}', String(clue.k));
            case 'dir_above':
                return tx.clueDirAbove.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
            case 'dir_below':
                return tx.clueDirBelow.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
            case 'dir_left':
                return tx.clueDirLeft.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
            case 'dir_right':
                return tx.clueDirRight.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
        }
    }
    Clues.formatClue = formatClue;
})(Clues || (Clues = {}));

// --- src/clues-ui.ts ---
"use strict";
const cluesGame = () => {
    const SAVE_KEY = 'puzzle.clues.v1';
    let puzzle = Clues.generate('easy');
    let revealed = [];
    let dimmed = [];
    let mistakes = 0;
    let elapsed = 0;
    let feedback = null;
    let shakeIdx = -1;
    let timerHandle = 0;
    let lastTick = 0;
    let mounted = false;
    const tx = () => {
        const lang = document.documentElement.lang;
        return lang in cluesText ? cluesText[lang] : cluesText.en;
    };
    function initForPuzzle(p) {
        puzzle = p;
        const n = p.cols * p.rows;
        revealed = new Array(n).fill(false);
        dimmed = new Array(n).fill(false);
        for (const idx of p.initialRevealed)
            revealed[idx] = true;
        mistakes = 0;
        elapsed = 0;
        lastTick = performance.now();
        const view = get('#cluesView');
        if (view.inert)
            pauseRound(view, false);
        feedback = null;
        shakeIdx = -1;
    }
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.revealed) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Clues.generate(diff, raw.seed);
        const n = p.cols * p.rows;
        if (raw.revealed.length !== n)
            return false;
        puzzle = p;
        revealed = raw.revealed.map(Boolean);
        for (const idx of p.initialRevealed)
            revealed[idx] = true;
        dimmed = Array.isArray(raw.dimmed) && raw.dimmed.length === n
            ? raw.dimmed.map(Boolean) : new Array(n).fill(false);
        mistakes = typeof raw.mistakes === 'number' && Number.isFinite(raw.mistakes) ? Math.max(0, raw.mistakes) : 0;
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        feedback = null;
        return true;
    }
    function persist() {
        save(SAVE_KEY, {
            difficulty: puzzle.difficulty,
            seed: puzzle.seed,
            revealed,
            dimmed,
            mistakes,
            elapsed,
        });
    }
    if (!loadSave())
        initForPuzzle(puzzle);
    function formatTime(ms) {
        const sec = Math.max(0, Math.floor(ms / 1000));
        const m = String(Math.floor(sec / 60)).padStart(2, '0');
        const s = String(sec % 60).padStart(2, '0');
        return `${m}:${s}`;
    }
    function isWon() {
        return revealed.length > 0 && revealed.every(Boolean);
    }
    function startTimer() {
        stopTimer();
        lastTick = performance.now();
        timerHandle = window.setInterval(() => {
            if (!mounted || isWon())
                return;
            const now = performance.now();
            if (dialog.open || get('#cluesView').inert) {
                lastTick = now;
                return;
            }
            elapsed += Math.min(2000, now - lastTick);
            lastTick = now;
            const el = document.getElementById('clTime');
            if (el)
                displayTime(el, formatTime(elapsed));
        }, 500);
    }
    function stopTimer() {
        if (timerHandle) {
            window.clearInterval(timerHandle);
            timerHandle = 0;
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
        input.value = portrait.matches ? PuzzleCore.randomSeed() : puzzle.seed;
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
            const seed = PuzzleCore.normalizeSeed(input.value);
            initForPuzzle(Clues.generate(chosenDiff, seed));
            persist();
            get('dialog').close();
            renderView();
        };
        wrap.appendChild(go);
        body.appendChild(wrap);
    }
    function attemptAccuse(idx, pickCriminal) {
        if (revealed[idx] || isWon())
            return;
        const m = tx();
        const names = m.names.split(',');
        const who = `${names[idx % names.length]} (${Clues.coordLabel(puzzle.cols, idx)})`;
        const forced = Clues.computeForced(puzzle, revealed);
        const match = forced.find(f => f.index === idx);
        if (!match) {
            feedback = { text: m.notForced.replace('{name}', who), kind: 'warn' };
            shakeIdx = idx;
            renderView();
            return;
        }
        if (match.isCriminal !== pickCriminal) {
            mistakes++;
            feedback = { text: m.wrongGuess.replace('{name}', who), kind: 'err' };
            shakeIdx = idx;
            persist();
            renderView();
            return;
        }
        revealed[idx] = true;
        feedback = null;
        shakeIdx = -1;
        persist();
        renderView();
    }
    function renderView() {
        const root = get('#cluesView');
        const m = tx();
        const names = m.names.split(',');
        const n = puzzle.cols * puzzle.rows;
        const revCount = revealed.filter(Boolean).length;
        const won = revCount === n;
        root.innerHTML = '';
        // Board panel
        const boardPanel = document.createElement('section');
        boardPanel.className = 'panel cl-board-panel';
        const colHeaders = document.createElement('div');
        colHeaders.className = 'cl-col-headers';
        colHeaders.style.gridTemplateColumns = `repeat(${puzzle.cols}, minmax(0, 1fr))`;
        for (let c = 0; c < puzzle.cols; c++) {
            const lbl = document.createElement('div');
            lbl.className = 'cl-col-label';
            lbl.textContent = String.fromCharCode(65 + c);
            colHeaders.appendChild(lbl);
        }
        boardPanel.appendChild(colHeaders);
        const gridWrap = document.createElement('div');
        gridWrap.className = 'cl-grid-wrap';
        const rowHeaders = document.createElement('div');
        rowHeaders.className = 'cl-row-headers';
        rowHeaders.style.gridTemplateRows = `repeat(${puzzle.rows}, minmax(0, 1fr))`;
        for (let r = 0; r < puzzle.rows; r++) {
            const lbl = document.createElement('div');
            lbl.className = 'cl-row-label';
            lbl.textContent = String(r + 1);
            rowHeaders.appendChild(lbl);
        }
        gridWrap.appendChild(rowHeaders);
        const grid = document.createElement('div');
        grid.className = 'cl-grid';
        grid.style.gridTemplateColumns = `repeat(${puzzle.cols}, minmax(0, 1fr))`;
        for (let i = 0; i < n; i++) {
            const card = document.createElement('div');
            card.className = 'cl-card';
            const isRev = revealed[i];
            const isCrim = ((puzzle.solutionMask >>> i) & 1) === 1;
            if (isRev) {
                card.classList.add('revealed', isCrim ? 'criminal' : 'innocent');
                if (dimmed[i])
                    card.classList.add('dimmed');
                card.onclick = () => {
                    dimmed[i] = !dimmed[i];
                    persist();
                    renderView();
                };
            }
            if (feedback?.kind === 'hint' && i === feedback.proof.index && !isRev)
                card.classList.add('hinted');
            if (i === shakeIdx && !isRev)
                card.classList.add('shake');
            const head = document.createElement('div');
            head.className = 'cl-head';
            const nameEl = document.createElement('span');
            nameEl.className = 'cl-name';
            nameEl.textContent = names[i % names.length];
            const coordEl = document.createElement('span');
            coordEl.className = 'cl-coord';
            coordEl.textContent = Clues.coordLabel(puzzle.cols, i);
            head.appendChild(nameEl);
            head.appendChild(coordEl);
            card.appendChild(head);
            if (isRev) {
                const badge = document.createElement('span');
                badge.className = 'cl-badge';
                badge.textContent = isCrim ? m.criminal : m.innocent;
                card.appendChild(badge);
                const clueEl = document.createElement('p');
                clueEl.className = 'cl-clue';
                clueEl.textContent = Clues.formatClue(puzzle.cols, puzzle.clues[i], m);
                card.appendChild(clueEl);
            }
            else {
                const btns = document.createElement('div');
                btns.className = 'cl-btns';
                const bInn = document.createElement('button');
                bInn.type = 'button';
                bInn.className = 'cl-btn cl-btn-inn';
                bInn.textContent = m.innocent;
                bInn.onclick = e => { e.stopPropagation(); attemptAccuse(i, false); };
                const bCrim = document.createElement('button');
                bCrim.type = 'button';
                bCrim.className = 'cl-btn cl-btn-crim';
                bCrim.textContent = m.criminal;
                bCrim.onclick = e => { e.stopPropagation(); attemptAccuse(i, true); };
                btns.appendChild(bInn);
                btns.appendChild(bCrim);
                card.appendChild(btns);
            }
            grid.appendChild(card);
        }
        gridWrap.appendChild(grid);
        boardPanel.appendChild(gridWrap);
        root.appendChild(boardPanel);
        // Side panel
        const side = document.createElement('div');
        side.className = 'cl-side';
        const topPanel = document.createElement('section');
        topPanel.className = 'panel';
        const cfgRow = document.createElement('div');
        cfgRow.className = 'cl-config';
        const setupBtn = document.createElement('button');
        setupBtn.type = 'button';
        const diffLabel = puzzle.difficulty === 'easy' ? m.easy : puzzle.difficulty === 'medium' ? m.medium : m.hard;
        setDifficultyLabel(setupBtn, t[puzzle.difficulty], diffLabel + ' · ' + puzzle.seed);
        setupBtn.onclick = openSetupDialog;
        cfgRow.appendChild(setupBtn);
        const tools = document.createElement('div');
        tools.className = 'cl-tools';
        const hintBtn = document.createElement('button');
        hintBtn.type = 'button';
        hintBtn.title = m.hint;
        hintBtn.innerHTML = '<svg><use href="#bulb"/></svg>';
        hintBtn.onclick = () => {
            if (isWon())
                return;
            const proof = Clues.getHint(puzzle, revealed);
            if (!proof)
                return;
            feedback = { proof, kind: 'hint' };
            renderView();
            root.querySelector('.cl-feedback')?.scrollIntoView({ block: 'nearest' });
        };
        tools.appendChild(hintBtn);
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.title = m.reset;
        resetBtn.innerHTML = '<svg><use href="#restart"/></svg>';
        resetBtn.onclick = () => {
            initForPuzzle(puzzle);
            persist();
            renderView();
        };
        tools.appendChild(resetBtn);
        cfgRow.appendChild(tools);
        topPanel.appendChild(cfgRow);
        const stats = document.createElement('div');
        stats.className = 'cl-stats';
        stats.innerHTML = `
      <div class="cl-stat-item"><b>${revCount}/${n}</b><span>${m.revealedStat}</span></div>
      <div class="cl-stat-item"><b>${mistakes}</b><span>${m.mistakesStat}</span></div>
      <time id="clTime">${formatTime(elapsed)}</time>
    `;
        topPanel.appendChild(stats);
        side.appendChild(topPanel);
        const msgPanel = document.createElement('section');
        msgPanel.className = 'panel';
        const msgBox = document.createElement('div');
        msgBox.className = 'cl-msg';
        const h2 = document.createElement('h2');
        h2.textContent = won ? m.won : m.ready;
        const pEl = document.createElement('p');
        pEl.textContent = won ? m.wonSub.replace('{time}', formatTime(elapsed)) : m.readySub;
        msgBox.appendChild(h2);
        msgBox.appendChild(pEl);
        msgPanel.appendChild(msgBox);
        if (feedback) {
            const fb = document.createElement('div');
            fb.className = `cl-feedback ${feedback.kind}`;
            fb.setAttribute('role', 'status');
            fb.textContent = feedback.kind === 'hint' ? Clues.formatHint(puzzle, feedback.proof, m) : feedback.text;
            msgPanel.appendChild(fb);
        }
        const prog = document.createElement('progress');
        prog.max = n;
        prog.value = revCount;
        msgPanel.appendChild(prog);
        const newBtn = document.createElement('button');
        newBtn.type = 'button';
        newBtn.className = 'primary';
        newBtn.innerHTML = `<svg><use href="#plus"/></svg><span>${m.newGame}</span>`;
        newBtn.onclick = () => {
            initForPuzzle(Clues.generate(puzzle.difficulty));
            persist();
            renderView();
        };
        msgPanel.appendChild(newBtn);
        side.appendChild(msgPanel);
        root.appendChild(side);
        deductionControls(root, stats, t[puzzle.difficulty], puzzle.seed, formatTime(elapsed), won, () => { lastTick = performance.now(); }, () => { initForPuzzle(puzzle); persist(); renderView(); }, openSetupDialog, () => newBtn.click());
        shakeIdx = -1;
    }
    return {
        id: 'clues', newGame: openSetupDialog,
        view: 'cluesView',
        title: () => tx().title,
        category: () => t.catDeduction,
        description: () => tx().intro,
        preview: () => svgPreviewById('clues'),
        resumable: () => !isWon() && revealed.filter(Boolean).length > puzzle.initialRevealed.length,
        launch: (opts) => {
            const diff = opts.difficulty ?? puzzle.difficulty;
            if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
                initForPuzzle(Clues.generate(diff, opts.seed));
                persist();
            }
            else if (revealed.length === 0) {
                if (!loadSave())
                    initForPuzzle(Clues.generate('easy'));
            }
        },
        render: () => {
            mounted = true;
            if (revealed.length === 0) {
                if (!loadSave())
                    initForPuzzle(Clues.generate('easy'));
            }
            renderView();
            startTimer();
        },
        leave: () => {
            mounted = false;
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
registerBundle('clues', () => [cluesGame()]);
