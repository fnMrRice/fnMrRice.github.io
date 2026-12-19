"use strict";
// --- src/knights-i18n.ts ---
"use strict";
const knightsEnglish = {
    title: 'Knights & Knaves',
    intro: 'Knights always tell the truth and Knaves always lie. Deduce who is who from their statements.',
    rules1: 'Every islander is either a Knight (always tells the truth) or a Knave (always lies).',
    rules2: 'Read every islander’s statement carefully: if someone is a Knight, their statement must be TRUE; if they are a Knave, their statement must be FALSE.',
    rules3: 'Assign Knight or Knave to every islander so that all statements are logically consistent. Every puzzle has a unique solution.',
    easy: 'Easy (4)',
    medium: 'Medium (5)',
    hard: 'Hard (6)',
    seed: 'Seed',
    seedPlaceholder: 'e.g. TRUTH7',
    shuffle: 'Random',
    start: 'Start',
    setupTitle: 'Difficulty & Seed',
    knight: 'Knight',
    knave: 'Knave',
    assignedStat: 'Assigned',
    consistentStat: 'Consistent',
    conflictStat: 'Conflicts',
    undo: 'Undo',
    hint: 'Hint',
    reset: 'Reset',
    newGame: 'New Puzzle',
    ready: 'Who tells the truth, and who lies?',
    readySub: 'Knights always tell the truth; Knaves always lie.',
    won: 'Logic Verified!',
    wonSub: 'Every statement is completely consistent ({time}).',
    checkConflict: 'Some statements contradict your current assignments.',
    hintRule: 'Keep confirmed roles. Reject any assignment where a Knight lies or a Knave tells the truth.',
    hintRecheck: 'The marked roles conflict with the statements. Recheck from the statements alone.',
    hintAssume: 'Suppose {name} is a {role}. Possible assignments · {n}.',
    hintKnightLies: 'Knight lying × {n}',
    hintKnaveTruth: 'Knave telling the truth × {n}',
    hintLeft: '{n} left',
    hintMsg: 'The assumption fails. {name} must be a {role}.',
    statusOk: 'Consistent ✓',
    statusBad: 'Contradiction ✗',
    statusPending: 'Pending…',
    // Statement templates
    stmtIsKnight: '"{a} is a Knight."',
    stmtIsKnave: '"{a} is a Knave."',
    stmtSameType: '"{a} and {b} are of the same type."',
    stmtDiffType: '"{a} and {b} are of different types."',
    stmtBothKnights: '"Both {a} and {b} are Knights."',
    stmtBothKnaves: '"Both {a} and {b} are Knaves."',
    stmtAtLeastOneKnight: '"At least one of {a} and {b} is a Knight."',
    stmtAtLeastOneKnave: '"At least one of {a} and {b} is a Knave."',
    stmtImpliesKnight: '"If {a} is a Knight, then {b} is also a Knight."',
    stmtExactKnights: '"There are exactly {k} Knights among us."',
    stmtAtLeastKnights: '"There are at least {k} Knights among us."',
    stmtMoreKnights: '"There are more Knights than Knaves among us."',
    names: 'Arthur,Beatrice,Cedric,Diana,Edmund,Freya',
};
const knightsText = {
    en: knightsEnglish,
    'zh-CN': {
        title: '骑士与无赖',
        intro: '骑士永远说真话，无赖永远说假话。根据每个人的发言，纯逻辑推导出全员的真实身份。',
        rules1: '岛上的每个人不是「骑士」（永远说真话）就是「无赖」（永远说假话）。',
        rules2: '若某人是骑士，他所说的话必定为真；若某人是无赖，他所说的话必定为假。',
        rules3: '为每位岛民指派「骑士」或「无赖」，使所有人的发言与身份完全自洽。每道题都有唯一解。',
        easy: '简单 (4人)',
        medium: '中等 (5人)',
        hard: '困难 (6人)',
        seed: '种子',
        seedPlaceholder: '如 TRUTH7',
        shuffle: '随机',
        start: '开始推理',
        setupTitle: '难度与种子',
        knight: '骑士 (真)',
        knave: '无赖 (假)',
        assignedStat: '已指派',
        consistentStat: '自洽',
        conflictStat: '矛盾',
        undo: '撤回',
        hint: '提示',
        reset: '重置',
        newGame: '新一局',
        ready: '谁在说真话，谁在说谎？',
        readySub: '骑士必说真话，无赖必说假话。',
        won: '逻辑自洽！',
        wonSub: '你已推导出唯一真相（{time}）。',
        checkConflict: '当前指派下存在自相矛盾的发言。',
        hintRule: '保留已确认的身份，排除骑士说假话或无赖说真话的组合。',
        hintRecheck: '已有标记与发言冲突，先忽略标记，只核对发言。',
        hintAssume: '假设{name}是{role}，共有 {n} 种身份组合。',
        hintKnightLies: '骑士说假话 {n} 种',
        hintKnaveTruth: '无赖说真话 {n} 种',
        hintLeft: '余下 {n} 种',
        hintMsg: '假设不成立，所以{name}只能是{role}。',
        statusOk: '自洽 ✓',
        statusBad: '矛盾 ✗',
        statusPending: '待验证…',
        stmtIsKnight: '“{a} 是骑士。”',
        stmtIsKnave: '“{a} 是无赖。”',
        stmtSameType: '“{a} 和 {b} 是同一类人。”',
        stmtDiffType: '“{a} 和 {b} 不是同一类人。”',
        stmtBothKnights: '“{a} 和 {b} 都是骑士。”',
        stmtBothKnaves: '“{a} 和 {b} 都是无赖。”',
        stmtAtLeastOneKnight: '“{a} 和 {b} 中至少有一人是骑士。”',
        stmtAtLeastOneKnave: '“{a} 和 {b} 中至少有一人是无赖。”',
        stmtImpliesKnight: '“如果 {a} 是骑士，那么 {b} 也是骑士。”',
        stmtExactKnights: '“我们当中恰好有 {k} 名骑士。”',
        stmtAtLeastKnights: '“我们当中至少有 {k} 名骑士。”',
        stmtMoreKnights: '“我们当中骑士比无赖多。”',
        names: '亚瑟,贝蒂,塞德里克,戴安娜,爱德蒙,芙蕾雅',
    },
    'zh-TW': {
        title: '騎士與無賴',
        intro: '騎士永遠說真話，無賴永遠說假話。根據每個人的發言，純邏輯推導出全員的真實身分。',
        rules1: '島上的每個人不是「騎士」（永遠說真話）就是「無賴」（永遠說假話）。',
        rules2: '若某人是騎士，他所說的話必定為真；若某人是無賴，他所說的話必定為假。',
        rules3: '為每位島民指派「騎士」或「無賴」，使所有人的發言與身分完全自洽。每道題都有唯一解。',
        easy: '簡單 (4人)',
        medium: '中等 (5人)',
        hard: '困難 (6人)',
        seed: '種子',
        seedPlaceholder: '如 TRUTH7',
        shuffle: '隨機',
        start: '開始推理',
        setupTitle: '難度與種子',
        knight: '騎士 (真)',
        knave: '無賴 (假)',
        assignedStat: '已指派',
        consistentStat: '自洽',
        conflictStat: '矛盾',
        undo: '復原',
        hint: '提示',
        reset: '重置',
        newGame: '新一局',
        ready: '誰在說真話，誰在說謊？',
        readySub: '騎士必說真話，無賴必說假話。',
        won: '邏輯自洽！',
        wonSub: '你已推導出唯一真相（{time}）。',
        checkConflict: '目前指派下存在自相矛盾的發言。',
        hintRule: '保留已確認的身分，排除騎士說假話或無賴說真話的組合。',
        hintRecheck: '已有標記與發言衝突，先忽略標記，只核對發言。',
        hintAssume: '假設{name}是{role}，共有 {n} 種身分組合。',
        hintKnightLies: '騎士說假話 {n} 種',
        hintKnaveTruth: '無賴說真話 {n} 種',
        hintLeft: '剩下 {n} 種',
        hintMsg: '假設不成立，所以{name}只能是{role}。',
        statusOk: '自洽 ✓',
        statusBad: '矛盾 ✗',
        statusPending: '待驗證…',
        stmtIsKnight: '「{a} 是騎士。」',
        stmtIsKnave: '「{a} 是無賴。」',
        stmtSameType: '「{a} 和 {b} 是同一類人。」',
        stmtDiffType: '「{a} 和 {b} 不是同一類人。」',
        stmtBothKnights: '「{a} 和 {b} 都是騎士。」',
        stmtBothKnaves: '「{a} 和 {b} 都是無賴。」',
        stmtAtLeastOneKnight: '「{a} 和 {b} 中至少有一人是騎士。」',
        stmtAtLeastOneKnave: '「{a} 和 {b} 中至少有一人是無賴。」',
        stmtImpliesKnight: '「如果 {a} 是騎士，那麼 {b} 也是騎士。」',
        stmtExactKnights: '「我們當中恰好有 {k} 名騎士。」',
        stmtAtLeastKnights: '「我們當中至少有 {k} 名騎士。」',
        stmtMoreKnights: '「我們當中騎士比無賴多。」',
        names: '亞瑟,貝蒂,塞德里克,戴安娜,愛德蒙,芙蕾雅',
    },
    ja: {
        title: '騎士と悪党',
        intro: '騎士は常に真実を語り、悪党は常に嘘をつきます。全員の発言から正体を論理推理しましょう。',
        rules1: '全員が「騎士」（常に真実を言う）または「悪党」（常に嘘をつく）のどちらかです。',
        rules2: '騎士の発言は必ず真になり、悪党の発言は必ず偽になります。',
        rules3: '全員の発言が矛盾なく成立するように騎士か悪党を割り当ててください。解は唯一です。',
        easy: '初級 (4人)',
        medium: '中級 (5人)',
        hard: '上級 (6人)',
        seed: 'シード',
        seedPlaceholder: '例: TRUTH7',
        shuffle: 'ランダム',
        start: '開始する',
        setupTitle: '難易度とシード',
        knight: '騎士 (真)',
        knave: '悪党 (偽)',
        assignedStat: '判定済',
        consistentStat: '整合',
        conflictStat: '矛盾',
        undo: '戻す',
        hint: 'ヒント',
        reset: 'リセット',
        newGame: '新しい問題',
        ready: '誰が真実を語り、誰が嘘をつく？',
        readySub: '騎士は常に真実、悪党は常に嘘をつきます。',
        won: '完全解決！',
        wonSub: '矛盾のない唯一の答えを導きました（{time}）。',
        checkConflict: '現在の割り当てに矛盾する発言があります。',
        hintRule: '確定した役を保ち、騎士が嘘をつく場合と悪党が本当のことを言う場合を除きます。',
        hintRecheck: '記入した役に矛盾があります。発言だけで確かめ直します。',
        hintAssume: '{name} が{role}だと仮定すると、組み合わせは {n} 通りです。',
        hintKnightLies: '騎士が嘘をつく {n} 通り',
        hintKnaveTruth: '悪党が真実を言う {n} 通り',
        hintLeft: '残り {n} 通り',
        hintMsg: '仮定は矛盾します。よって {name} は{role}です。',
        statusOk: '整合 ✓',
        statusBad: '矛盾 ✗',
        statusPending: '未確定…',
        stmtIsKnight: '「{a} は騎士だ。」',
        stmtIsKnave: '「{a} は悪党だ。」',
        stmtSameType: '「{a} と {b} は同じ種類だ。」',
        stmtDiffType: '「{a} と {b} は違う種類だ。」',
        stmtBothKnights: '「{a} も {b} も騎士だ。」',
        stmtBothKnaves: '「{a} も {b} も悪党だ。」',
        stmtAtLeastOneKnight: '「{a} と {b} の少なくとも一人は騎士だ。」',
        stmtAtLeastOneKnave: '「{a} と {b} の少なくとも一人は悪党だ。」',
        stmtImpliesKnight: '「もし {a} が騎士なら、{b} も騎士だ。」',
        stmtExactKnights: '「私たちの中に騎士はちょうど {k} 人いる。」',
        stmtAtLeastKnights: '「私たちの中に騎士は少なくとも {k} 人いる。」',
        stmtMoreKnights: '「私たちの中は悪党より騎士の方が多い。」',
        names: 'アーサー,ベアトリス,セドリック,ダイアナ,エドマンド,フレイヤ',
    },
};

// --- src/knights.ts ---
"use strict";
// Knights & Knaves: classic truth-teller / liar logic puzzle.
// Exact 2^N enumeration guarantees every generated puzzle has a unique consistent solution.
var Knights;
(function (Knights) {
    const CONFIG = {
        easy: { count: 4, preferComplex: false },
        medium: { count: 5, preferComplex: false },
        hard: { count: 6, preferComplex: true },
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
    function evalStatementTruth(n, stmt, world) {
        const bitA = ((world >>> stmt.a) & 1) === 1;
        const bitB = ((world >>> stmt.b) & 1) === 1;
        switch (stmt.kind) {
            case 'is_knight': return bitA;
            case 'is_knave': return !bitA;
            case 'same_type': return bitA === bitB;
            case 'diff_type': return bitA !== bitB;
            case 'both_knights': return bitA && bitB;
            case 'both_knaves': return !bitA && !bitB;
            case 'at_least_one_knight': return bitA || bitB;
            case 'at_least_one_knave': return !bitA || !bitB;
            case 'implies_knight': return !bitA || bitB;
            case 'exact_knights': return popcount(world) === stmt.k;
            case 'at_least_knights': return popcount(world) >= stmt.k;
            case 'more_knights': return popcount(world) * 2 > n;
        }
    }
    Knights.evalStatementTruth = evalStatementTruth;
    function isSpeakerConsistent(n, stmt, world) {
        const speakerIsKnight = ((world >>> stmt.speaker) & 1) === 1;
        const truth = evalStatementTruth(n, stmt, world);
        return speakerIsKnight === truth;
    }
    Knights.isSpeakerConsistent = isSpeakerConsistent;
    function findSolutions(count, statements) {
        const total = 1 << count;
        const sols = [];
        for (let w = 0; w < total; w++) {
            let ok = true;
            for (let i = 0; i < statements.length; i++) {
                if (!isSpeakerConsistent(count, statements[i], w)) {
                    ok = false;
                    break;
                }
            }
            if (ok)
                sols.push(w);
        }
        return sols;
    }
    Knights.findSolutions = findSolutions;
    function candidateStatementsForSpeaker(n, speaker, sol, preferComplex) {
        const out = [];
        const addIfValid = (kind, a, b, k) => {
            const s = { speaker, kind, a, b, k };
            if (isSpeakerConsistent(n, s, sol))
                out.push(s);
        };
        for (let a = 0; a < n; a++) {
            if (a !== speaker) {
                if (!preferComplex) {
                    addIfValid('is_knight', a, 0, 0);
                    addIfValid('is_knave', a, 0, 0);
                }
            }
            for (let b = a + 1; b < n; b++) {
                addIfValid('same_type', a, b, 0);
                addIfValid('diff_type', a, b, 0);
                addIfValid('both_knights', a, b, 0);
                addIfValid('both_knaves', a, b, 0);
                addIfValid('at_least_one_knight', a, b, 0);
                addIfValid('at_least_one_knave', a, b, 0);
                addIfValid('implies_knight', a, b, 0);
                addIfValid('implies_knight', b, a, 0);
            }
        }
        for (let k = 1; k < n; k++) {
            addIfValid('exact_knights', 0, 0, k);
            addIfValid('at_least_knights', 0, 0, k);
        }
        addIfValid('more_knights', 0, 0, 0);
        return out;
    }
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`knights:${difficulty}:${actualSeed}`);
        const cfg = CONFIG[difficulty];
        const n = cfg.count;
        const total = 1 << n;
        for (let attempt = 0; attempt < 150; attempt++) {
            // Pick balanced solution (at least 1 Knight and 1 Knave)
            let sol = 0;
            for (let g = 0; g < 20; g++) {
                const m = Math.floor(rng() * total);
                const pc = popcount(m);
                if (pc >= 1 && pc <= n - 1) {
                    sol = m;
                    break;
                }
            }
            if (sol === 0)
                sol = 1;
            const statements = [];
            let surviving = Array.from({ length: total }, (_, w) => w);
            const speakerOrder = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
            for (const sp of speakerOrder) {
                const cands = PuzzleCore.shuffle(candidateStatementsForSpeaker(n, sp, sol, cfg.preferComplex), rng);
                let bestStmt = null;
                let bestNext = surviving;
                let bestScore = -1e9;
                const scan = Math.min(cands.length, 45);
                for (let i = 0; i < scan; i++) {
                    const st = cands[i];
                    const next = surviving.filter(w => isSpeakerConsistent(n, st, w));
                    if (next.length === 0)
                        continue;
                    const cut = surviving.length - next.length;
                    // Prefer informative statements that narrow worlds without collapsing on the very first speaker
                    let score = cut * 10;
                    if (statements.length < n - 2 && next.length === 1)
                        score -= 50;
                    if (st.kind === 'implies_knight' || st.kind === 'same_type' || st.kind === 'diff_type')
                        score += 6;
                    if (score > bestScore) {
                        bestScore = score;
                        bestStmt = st;
                        bestNext = next;
                    }
                }
                if (bestStmt) {
                    statements.push(bestStmt);
                    surviving = bestNext;
                }
            }
            if (statements.length === n && surviving.length === 1 && surviving[0] === sol) {
                statements.sort((a, b) => a.speaker - b.speaker);
                const verify = findSolutions(n, statements);
                if (verify.length === 1 && verify[0] === sol) {
                    return { count: n, difficulty, seed: actualSeed, solutionMask: sol, statements };
                }
            }
        }
        // If speaker 0 were a Knave, everyone else would be a Knight, so
        // "at least one" would still be true. "Exactly one" allowed both cases.
        const sol = 1; // only speaker 0 is Knight
        const statements = [
            { speaker: 0, kind: 'at_least_knights', a: 0, b: 0, k: 1 },
        ];
        for (let i = 1; i < n; i++) {
            statements.push({ speaker: i, kind: 'is_knave', a: 0, b: 0, k: 0 });
        }
        return { count: n, difficulty, seed: actualSeed, solutionMask: sol, statements };
    }
    Knights.generate = generate;
    function validate(puzzle, guesses) {
        const n = puzzle.count;
        const assignedCount = guesses.filter(g => g !== 0).length;
        const statuses = new Array(n).fill('pending');
        if (assignedCount === n) {
            let world = 0;
            for (let i = 0; i < n; i++) {
                if (guesses[i] === 1)
                    world |= 1 << i;
            }
            let conflicts = 0;
            for (let i = 0; i < n; i++) {
                const ok = isSpeakerConsistent(n, puzzle.statements[i], world);
                statuses[i] = ok ? 'ok' : 'bad';
                if (!ok)
                    conflicts++;
            }
            return { solved: conflicts === 0, assignedCount, conflictCount: conflicts, statuses };
        }
        // Partial validation: check if every world compatible with current guesses violates a statement
        const total = 1 << n;
        let conflicts = 0;
        for (let i = 0; i < n; i++) {
            const stmt = puzzle.statements[i];
            let canBeOk = false;
            let canBeBad = false;
            for (let w = 0; w < total; w++) {
                let match = true;
                for (let j = 0; j < n; j++) {
                    if (guesses[j] === 1 && ((w >>> j) & 1) === 0) {
                        match = false;
                        break;
                    }
                    if (guesses[j] === 2 && ((w >>> j) & 1) === 1) {
                        match = false;
                        break;
                    }
                }
                if (!match)
                    continue;
                if (isSpeakerConsistent(n, stmt, w))
                    canBeOk = true;
                else
                    canBeBad = true;
                if (canBeOk && canBeBad)
                    break;
            }
            if (!canBeOk) {
                statuses[i] = 'bad';
                conflicts++;
            }
            else if (!canBeBad) {
                statuses[i] = 'ok';
            }
        }
        return { solved: false, assignedCount, conflictCount: conflicts, statuses };
    }
    Knights.validate = validate;
    function getHint(puzzle, guesses) {
        const { count, statements } = puzzle;
        const solutions = findSolutions(count, statements);
        if (!solutions.length)
            return null;
        const roleOf = (world, i) => (world & (1 << i)) ? 1 : 2;
        const forced = Array.from({ length: count }, (_, i) => {
            const role = roleOf(solutions[0], i);
            return solutions.every(w => roleOf(w, i) === role) ? role : 0;
        });
        const correcting = forced.some((role, i) => role && guesses[i] && guesses[i] !== role);
        const worlds = Array.from({ length: 1 << count }, (_, w) => w).filter(w => correcting || guesses.every((g, i) => !g || !forced[i] || roleOf(w, i) === g));
        let best = null;
        for (let index = 0; index < count; index++) {
            const role = forced[index];
            if (!role || guesses[index] === role || (correcting && !guesses[index]))
                continue;
            const contrary = worlds.filter(w => roleOf(w, index) !== role);
            const proof = PuzzleCore.traceContradiction(contrary, statements, (s, w) => isSpeakerConsistent(count, s, w));
            if (best && best.steps.length <= proof.length)
                continue;
            const steps = proof.map(({ rule: statement, eliminated, remaining }) => {
                const knightLies = eliminated.filter(w => roleOf(w, statement.speaker) === 1).length;
                return { statement, knightLies, knaveTruth: eliminated.length - knightLies, remaining };
            });
            best = { index, role, initial: contrary.length, correcting, steps };
        }
        return best;
    }
    Knights.getHint = getHint;
    function formatHint(hint, tx) {
        const names = tx.names.split(',');
        const name = names[hint.index];
        const lines = [
            hint.correcting ? tx.hintRecheck : tx.hintRule,
            tx.hintAssume.replace('{name}', name).replace('{role}', hint.role === 1 ? tx.knave : tx.knight)
                .replace('{n}', String(hint.initial)),
        ];
        for (const { statement, knightLies, knaveTruth, remaining } of hint.steps) {
            const reasons = [];
            if (knightLies)
                reasons.push(tx.hintKnightLies.replace('{n}', String(knightLies)));
            if (knaveTruth)
                reasons.push(tx.hintKnaveTruth.replace('{n}', String(knaveTruth)));
            lines.push(`${names[statement.speaker]} · ${formatStatement(statement, tx)}`);
            lines.push(`${reasons.join(' + ')} → ${tx.hintLeft.replace('{n}', String(remaining))}`);
        }
        lines.push(tx.hintMsg.replace('{name}', name).replace('{role}', hint.role === 1 ? tx.knight : tx.knave));
        return lines.join('\n');
    }
    Knights.formatHint = formatHint;
    function formatStatement(stmt, tx) {
        const names = tx.names.split(',');
        const na = names[stmt.a % names.length];
        const nb = names[stmt.b % names.length];
        const map = {
            is_knight: tx.stmtIsKnight,
            is_knave: tx.stmtIsKnave,
            same_type: tx.stmtSameType,
            diff_type: tx.stmtDiffType,
            both_knights: tx.stmtBothKnights,
            both_knaves: tx.stmtBothKnaves,
            at_least_one_knight: tx.stmtAtLeastOneKnight,
            at_least_one_knave: tx.stmtAtLeastOneKnave,
            implies_knight: tx.stmtImpliesKnight,
            exact_knights: tx.stmtExactKnights,
            at_least_knights: tx.stmtAtLeastKnights,
            more_knights: tx.stmtMoreKnights,
        };
        return map[stmt.kind]
            .replace('{a}', na)
            .replace('{b}', nb)
            .replace('{k}', String(stmt.k));
    }
    Knights.formatStatement = formatStatement;
})(Knights || (Knights = {}));

// --- src/knights-ui.ts ---
"use strict";
const knightsGame = () => {
    const SAVE_KEY = 'puzzle.knights.v1';
    let puzzle = Knights.generate('easy');
    let guesses = new Array(puzzle.count).fill(0);
    let history = [];
    let elapsed = 0;
    let hint = null;
    let timerHandle = 0;
    let lastTick = 0;
    let mounted = false;
    const tx = () => {
        const lang = document.documentElement.lang;
        return lang in knightsText ? knightsText[lang] : knightsText.en;
    };
    function initFor(p) {
        puzzle = p;
        guesses = new Array(p.count).fill(0);
        history = [];
        elapsed = 0;
        lastTick = performance.now();
        const view = get('#knightsView');
        if (view.inert)
            pauseRound(view, false);
        hint = null;
    }
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.guesses) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Knights.generate(diff, raw.seed);
        if (raw.guesses.length !== p.count)
            return false;
        puzzle = p;
        guesses = raw.guesses.map(v => (v === 1 || v === 2 ? v : 0));
        history = [];
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hint = null;
        return true;
    }
    function persist() {
        save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, guesses, elapsed });
    }
    loadSave();
    function formatTime(ms) {
        const sec = Math.max(0, Math.floor(ms / 1000));
        return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }
    function startTimer() {
        stopTimer();
        lastTick = performance.now();
        timerHandle = window.setInterval(() => {
            if (!mounted || Knights.validate(puzzle, guesses).solved)
                return;
            const now = performance.now();
            if (dialog.open || get('#knightsView').inert) {
                lastTick = now;
                return;
            }
            elapsed += Math.min(2000, now - lastTick);
            lastTick = now;
            const el = document.getElementById('knTime');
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
            initFor(Knights.generate(chosenDiff, PuzzleCore.normalizeSeed(input.value)));
            persist();
            get('dialog').close();
            renderView();
        };
        wrap.appendChild(go);
        body.appendChild(wrap);
    }
    function toggleRole(idx, role) {
        history.push(guesses.slice());
        if (history.length > 100)
            history.shift();
        guesses[idx] = guesses[idx] === role ? 0 : role;
        hint = null;
        persist();
        renderView();
    }
    function renderView() {
        const root = get('#knightsView');
        const m = tx();
        const names = m.names.split(',');
        const v = Knights.validate(puzzle, guesses);
        root.innerHTML = '';
        const list = document.createElement('div');
        list.className = 'kn-list';
        for (let i = 0; i < puzzle.count; i++) {
            const card = document.createElement('div');
            card.className = 'kn-card';
            const g = guesses[i];
            if (g === 1)
                card.classList.add('knight');
            else if (g === 2)
                card.classList.add('knave');
            const st = v.statuses[i];
            if (st === 'bad')
                card.classList.add('bad');
            if (i === hint?.index)
                card.classList.add('hinted');
            const top = document.createElement('div');
            top.className = 'kn-top';
            const sp = document.createElement('div');
            sp.className = 'kn-speaker';
            const av = document.createElement('span');
            av.className = 'kn-avatar';
            av.textContent = String.fromCharCode(65 + i);
            const nm = document.createElement('span');
            nm.className = 'kn-name';
            nm.textContent = names[i % names.length];
            sp.appendChild(av);
            sp.appendChild(nm);
            const stEl = document.createElement('span');
            stEl.className = `kn-status ${st}`;
            stEl.textContent = st === 'ok' ? m.statusOk : st === 'bad' ? m.statusBad : m.statusPending;
            top.appendChild(sp);
            top.appendChild(stEl);
            card.appendChild(top);
            const quote = document.createElement('p');
            quote.className = 'kn-quote';
            quote.textContent = Knights.formatStatement(puzzle.statements[i], m);
            card.appendChild(quote);
            const actions = document.createElement('div');
            actions.className = 'kn-actions';
            const bK = document.createElement('button');
            bK.type = 'button';
            bK.className = `kn-role-btn${g === 1 ? ' active-knight' : ''}`;
            bK.textContent = m.knight;
            bK.onclick = () => toggleRole(i, 1);
            const bV = document.createElement('button');
            bV.type = 'button';
            bV.className = `kn-role-btn${g === 2 ? ' active-knave' : ''}`;
            bV.textContent = m.knave;
            bV.onclick = () => toggleRole(i, 2);
            actions.appendChild(bK);
            actions.appendChild(bV);
            card.appendChild(actions);
            list.appendChild(card);
        }
        root.appendChild(list);
        // Side bar
        const side = document.createElement('div');
        side.className = 'kn-side';
        const topPanel = document.createElement('section');
        topPanel.className = 'panel';
        const cfgRow = document.createElement('div');
        cfgRow.className = 'cl-config';
        const setupBtn = document.createElement('button');
        setupBtn.type = 'button';
        const dLbl = puzzle.difficulty === 'easy' ? m.easy : puzzle.difficulty === 'medium' ? m.medium : m.hard;
        setDifficultyLabel(setupBtn, t[puzzle.difficulty], dLbl + ' · ' + puzzle.seed);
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
            guesses = prev;
            hint = null;
            persist();
            renderView();
        };
        tools.appendChild(undoBtn);
        const hintBtn = document.createElement('button');
        hintBtn.type = 'button';
        hintBtn.title = m.hint;
        hintBtn.innerHTML = '<svg><use href="#bulb"/></svg>';
        hintBtn.onclick = () => {
            const h = Knights.getHint(puzzle, guesses);
            if (!h)
                return;
            hint = h;
            renderView();
            root.querySelector('.cl-feedback')?.scrollIntoView({ block: 'nearest' });
        };
        tools.appendChild(hintBtn);
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.title = m.reset;
        resetBtn.innerHTML = '<svg><use href="#restart"/></svg>';
        resetBtn.onclick = () => {
            history.push(guesses.slice());
            guesses = new Array(puzzle.count).fill(0);
            hint = null;
            persist();
            renderView();
        };
        tools.appendChild(resetBtn);
        cfgRow.appendChild(tools);
        topPanel.appendChild(cfgRow);
        const stats = document.createElement('div');
        stats.className = 'cl-stats';
        stats.innerHTML = `
      <div class="cl-stat-item"><b>${v.assignedCount}/${puzzle.count}</b><span>${m.assignedStat}</span></div>
      <div class="cl-stat-item"><b>${v.conflictCount}</b><span>${m.conflictStat}</span></div>
      <time id="knTime">${formatTime(elapsed)}</time>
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
        pEl.textContent = v.solved
            ? m.wonSub.replace('{time}', formatTime(elapsed))
            : v.conflictCount > 0
                ? m.checkConflict
                : m.readySub;
        msgBox.appendChild(h2);
        msgBox.appendChild(pEl);
        msgPanel.appendChild(msgBox);
        if (hint) {
            const fb = document.createElement('div');
            fb.className = 'cl-feedback';
            fb.setAttribute('role', 'status');
            fb.textContent = Knights.formatHint(hint, m);
            msgPanel.appendChild(fb);
        }
        const prog = document.createElement('progress');
        prog.max = puzzle.count;
        prog.value = v.assignedCount;
        msgPanel.appendChild(prog);
        const newBtn = document.createElement('button');
        newBtn.type = 'button';
        newBtn.className = 'primary';
        newBtn.innerHTML = `<svg><use href="#plus"/></svg><span>${m.newGame}</span>`;
        newBtn.onclick = () => {
            initFor(Knights.generate(puzzle.difficulty));
            persist();
            renderView();
        };
        msgPanel.appendChild(newBtn);
        side.appendChild(msgPanel);
        root.appendChild(side);
        deductionControls(root, stats, t[puzzle.difficulty], puzzle.seed, formatTime(elapsed), v.solved, () => { lastTick = performance.now(); }, () => { initFor(puzzle); persist(); renderView(); }, openSetupDialog, () => newBtn.click());
    }
    return {
        id: 'knights', newGame: openSetupDialog,
        view: 'knightsView',
        title: () => tx().title,
        category: () => t.catDeduction,
        description: () => tx().intro,
        preview: () => svgPreviewById('knights'),
        resumable: () => !Knights.validate(puzzle, guesses).solved && guesses.some(g => g !== 0),
        launch: (opts) => {
            const diff = opts.difficulty ?? puzzle.difficulty;
            if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
                initFor(Knights.generate(diff, opts.seed));
                persist();
            }
            else if (guesses.length === 0) {
                if (!loadSave())
                    initFor(Knights.generate('easy'));
            }
        },
        render: () => {
            mounted = true;
            if (guesses.length === 0) {
                if (!loadSave())
                    initFor(Knights.generate('easy'));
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
registerBundle('knights', () => [knightsGame()]);
