"use strict";
// --- src/zebra-i18n.ts ---
"use strict";
const zebraEnglish = {
    title: 'Logic Grid',
    intro: 'Classic Einstein / Zebra puzzle: deduce which person, color, pet, and drink belong to each house from text clues.',
    rules1: 'Houses are arranged in a row from House 1 (leftmost) to House N (rightmost). Each house has one unique item from every category.',
    rules2: 'In the elimination matrix below, left-click cycles ✓ (Yes) / ✗ (No) / blank; right-click marks ✗. Placing ✓ automatically eliminates conflicting cells.',
    rules3: 'Click any clue in the list to cross it out once you have used it. Every puzzle is verified to have a unique solution.',
    easy: 'Easy (3×3)',
    medium: 'Medium (4×3)',
    hard: 'Hard (4×4)',
    seed: 'Seed',
    seedPlaceholder: 'e.g. ZEBRA9',
    shuffle: 'Random',
    start: 'Start',
    setupTitle: 'Difficulty & Seed',
    houseLabel: 'House {h}',
    cluesHeading: 'Clues (click to cross out)',
    gridHeading: 'Elimination Grid',
    assignedStat: 'Matched',
    conflictStat: 'Conflicts',
    undo: 'Undo',
    hint: 'Hint',
    reset: 'Reset',
    newGame: 'New Puzzle',
    ready: 'Match every house using the clues',
    readySub: 'Left-click marks ✓, right-click marks ✗ in the grid.',
    won: 'Zebra Solved!',
    wonSub: 'Every house matches all clues ({time}).',
    hintMsg: 'House {h} has {item}.',
    // Categories & items
    cat0: 'Person',
    cat1: 'House',
    cat2: 'Pet',
    cat3: 'Drink',
    items0: 'Alice,Ben,Chloe,David',
    items1: 'Red,Blue,Green,Gold',
    items2: 'Cat,Dog,Fox,Owl',
    items3: 'Tea,Coffee,Juice,Milk',
    // Clue templates
    clueAtHouse: '{a} is in House {h}.',
    clueNotAtHouse: '{a} is NOT in House {h}.',
    clueSameHouse: '{a} and {b} are in the same house.',
    clueDiffHouse: '{a} and {b} are NOT in the same house.',
    clueLeftOf: '{a} is immediately to the left of {b}.',
    clueSomewhereLeft: '{a} is somewhere to the left of {b}.',
    clueNextTo: '{a} lives right next to {b}.',
    clueAtEdge: '{a} is in one of the end houses (House 1 or House {n}).',
};
const zebraText = {
    en: zebraEnglish,
    'zh-CN': {
        title: '斑马逻辑表',
        intro: '经典爱因斯坦斑马谜题：根据文字线索，推理出每栋房子对应的住户、颜色、宠物与饮品。',
        rules1: '房子从左到右排成一列（1 号房在最左，N 号房在最右），每栋房子在每个类别中各占唯一一项。',
        rules2: '在下方逻辑矩阵中：左键循环切换 ✓（是）/ ✗（否）/ 空白；右键直接标 ✗。打 ✓ 会自动排除同行同列冲突项。',
        rules3: '点击线索列表中的任意文字可划删除线标记已用完。每道题均经过唯一解校验。',
        easy: '简单 (3×3)',
        medium: '中等 (4×3)',
        hard: '困难 (4×4)',
        seed: '种子',
        seedPlaceholder: '如 ZEBRA9',
        shuffle: '随机',
        start: '开始推理',
        setupTitle: '难度与种子',
        houseLabel: '{h} 号房',
        cluesHeading: '线索列表（点击可划去）',
        gridHeading: '逻辑消元表',
        assignedStat: '已匹配',
        conflictStat: '冲突',
        undo: '撤回',
        hint: '提示',
        reset: '重置',
        newGame: '新一局',
        ready: '根据线索还原每栋房子的属性',
        readySub: '左键在矩阵中打 ✓，右键打 ✗ 排除。',
        won: '推理完成！',
        wonSub: '所有房屋属性完全符合全部线索（{time}）。',
        hintMsg: '提示：{h} 号房对应的是「{item}」。',
        cat0: '住户',
        cat1: '房色',
        cat2: '宠物',
        cat3: '饮品',
        items0: '艾莉丝,本,克洛伊,大卫',
        items1: '红屋,蓝屋,绿屋,金屋',
        items2: '小猫,小狗,狐狸,猫头鹰',
        items3: '清茶,咖啡,果汁,牛奶',
        clueAtHouse: '「{a}」在 {h} 号房。',
        clueNotAtHouse: '「{a}」不在 {h} 号房。',
        clueSameHouse: '「{a}」和「{b}」在同一栋房。',
        clueDiffHouse: '「{a}」和「{b}」不在同一栋房。',
        clueLeftOf: '「{a}」紧邻在「{b}」的左边。',
        clueSomewhereLeft: '「{a}」在「{b}」的左侧（不一定紧邻）。',
        clueNextTo: '「{a}」与「{b}」相邻而居。',
        clueAtEdge: '「{a}」在最左或最右的边角房（1 号房或 {n} 号房）。',
    },
    'zh-TW': {
        title: '斑馬邏輯表',
        intro: '經典愛因斯坦斑馬謎題：根據文字線索，推理出每棟房子對應的住戶、顏色、寵物與飲品。',
        rules1: '房子從左到右排成一列（1 號房在最左，N 號房在最右），每棟房子在每個類別中各占唯一一項。',
        rules2: '在下方邏輯矩陣中：左鍵循環切換 ✓（是）/ ✗（否）/ 空白；右鍵直接標 ✗。打 ✓ 會自動排除同行同列衝突項。',
        rules3: '點擊線索列表中的任意文字可劃刪除線標記已用完。每道題均經過唯一解校驗。',
        easy: '簡單 (3×3)',
        medium: '中等 (4×3)',
        hard: '困難 (4×4)',
        seed: '種子',
        seedPlaceholder: '如 ZEBRA9',
        shuffle: '隨機',
        start: '開始推理',
        setupTitle: '難度與種子',
        houseLabel: '{h} 號房',
        cluesHeading: '線索列表（點擊可劃去）',
        gridHeading: '邏輯消元表',
        assignedStat: '已匹配',
        conflictStat: '衝突',
        undo: '復原',
        hint: '提示',
        reset: '重置',
        newGame: '新一局',
        ready: '根據線索還原每棟房子的屬性',
        readySub: '左鍵在矩陣中打 ✓，右鍵打 ✗ 排除。',
        won: '推理完成！',
        wonSub: '所有房屋屬性完全符合全部線索（{time}）。',
        hintMsg: '提示：{h} 號房對應的是「{item}」。',
        cat0: '住戶',
        cat1: '房色',
        cat2: '寵物',
        cat3: '飲品',
        items0: '艾莉絲,本,克洛伊,大衛',
        items1: '紅屋,藍屋,綠屋,金屋',
        items2: '小貓,小狗,狐狸,貓頭鷹',
        items3: '清茶,咖啡,果汁,牛奶',
        clueAtHouse: '「{a}」在 {h} 號房。',
        clueNotAtHouse: '「{a}」不在 {h} 號房。',
        clueSameHouse: '「{a}」和「{b}」在同一棟房。',
        clueDiffHouse: '「{a}」和「{b}」不在同一棟房。',
        clueLeftOf: '「{a}」緊鄰在「{b}」的左邊。',
        clueSomewhereLeft: '「{a}」在「{b}」的左側（不一定緊鄰）。',
        clueNextTo: '「{a}」與「{b}」相鄰而居。',
        clueAtEdge: '「{a}」在最左或最右的邊角房（1 號房或 {n} 號房）。',
    },
    ja: {
        title: 'ゼブラパズル',
        intro: 'アインシュタイン式ロジックグリッド：文章の手がかりから各家の住人・色・ペット・飲み物を推理します。',
        rules1: '家は左から 1 号室〜N 号室の順に並び、各カテゴリにつき1つずつ重複なく入ります。',
        rules2: '下の表で左クリックすると ✓ / ✗ / 空白が切り替わり、右クリックで ✗ を付けます。✓ を置くと競合マスが自動で ✗ になります。',
        rules3: '使い終えた手がかりはクリックして取り消し線を付けられます。すべての問題は唯一解を検証済みです。',
        easy: '初級 (3×3)',
        medium: '中級 (4×3)',
        hard: '上級 (4×4)',
        seed: 'シード',
        seedPlaceholder: '例: ZEBRA9',
        shuffle: 'ランダム',
        start: '開始する',
        setupTitle: '難易度とシード',
        houseLabel: '{h} 号室',
        cluesHeading: '手がかり（クリックで消込）',
        gridHeading: '消去マトリクス',
        assignedStat: '確定',
        conflictStat: '矛盾',
        undo: '戻す',
        hint: 'ヒント',
        reset: 'リセット',
        newGame: '新しい問題',
        ready: '手がかりから各家の組み合わせを推理しよう',
        readySub: '左クリックで ✓、右クリックで ✗ を付けます。',
        won: '完全解決！',
        wonSub: 'すべての手がかりを満たしました（{time}）。',
        hintMsg: 'ヒント：{h} 号室は「{item}」です。',
        cat0: '住人',
        cat1: '家の色',
        cat2: 'ペット',
        cat3: '飲み物',
        items0: 'アリス,ベン,クロエ,デイビッド',
        items1: '赤の家,青の家,緑の家,金の家',
        items2: 'ネコ,イヌ,キツネ,フクロウ',
        items3: 'お茶,コーヒー,ジュース,ミルク',
        clueAtHouse: '「{a}」は {h} 号室にいる。',
        clueNotAtHouse: '「{a}」は {h} 号室にはいない。',
        clueSameHouse: '「{a}」と「{b}」は同じ家にいる。',
        clueDiffHouse: '「{a}」と「{b}」は別の家にいる。',
        clueLeftOf: '「{a}」は「{b}」のすぐ左隣にいる。',
        clueSomewhereLeft: '「{a}」は「{b}」より左側のどこかにいる。',
        clueNextTo: '「{a}」と「{b}」は隣同士に住んでいる。',
        clueAtEdge: '「{a}」は端の家（1 号室か {n} 号室）にいる。',
    },
};

// --- src/zebra.ts ---
"use strict";
// Zebra (Logic Grid) Puzzle: multi-category house assignment puzzle with exact unique-solution solver.
var Zebra;
(function (Zebra) {
    const CONFIG = {
        easy: { houses: 3, categories: 3 },
        medium: { houses: 4, categories: 3 },
        hard: { houses: 4, categories: 4 },
    };
    function allPermutations(n) {
        const out = [];
        const cur = Array.from({ length: n }, (_, i) => i);
        function gen(k) {
            if (k === n) {
                out.push(cur.slice());
                return;
            }
            for (let i = k; i < n; i++) {
                [cur[k], cur[i]] = [cur[i], cur[k]];
                gen(k + 1);
                [cur[k], cur[i]] = [cur[i], cur[k]];
            }
        }
        gen(0);
        return out;
    }
    const PERMS3 = allPermutations(3);
    const PERMS4 = allPermutations(4);
    // pos[cat][item] = house index (0..houses-1)
    function evalCluePos(houses, clue, pos) {
        const h1 = pos[clue.c1][clue.v1];
        switch (clue.kind) {
            case 'at_house': return h1 === clue.house;
            case 'not_at_house': return h1 !== clue.house;
            case 'at_edge': return h1 === 0 || h1 === houses - 1;
            case 'same_house': return h1 === pos[clue.c2][clue.v2];
            case 'diff_house': return h1 !== pos[clue.c2][clue.v2];
            case 'left_of': return h1 + 1 === pos[clue.c2][clue.v2];
            case 'somewhere_left': return h1 < pos[clue.c2][clue.v2];
            case 'next_to': return Math.abs(h1 - pos[clue.c2][clue.v2]) === 1;
        }
    }
    function solutionToPos(houses, cats, sol) {
        const pos = Array.from({ length: cats }, () => new Array(houses).fill(0));
        for (let c = 0; c < cats; c++) {
            for (let h = 0; h < houses; h++) {
                pos[c][sol[c][h]] = h;
            }
        }
        return pos;
    }
    // Exact backtracking over category permutations (each category has 6 or 24 perms)
    function countSolutions(houses, categories, clues, limit = 2) {
        const perms = houses === 3 ? PERMS3 : PERMS4;
        // Group clues by the maximum category index they reference so we prune early!
        const cluesByMaxCat = Array.from({ length: categories }, () => []);
        for (const cl of clues) {
            const isUnary = cl.kind === 'at_house' || cl.kind === 'not_at_house' || cl.kind === 'at_edge';
            const maxC = isUnary ? cl.c1 : Math.max(cl.c1, cl.c2);
            cluesByMaxCat[maxC].push(cl);
        }
        const pos = Array.from({ length: categories }, () => new Array(houses).fill(0));
        let count = 0;
        function bt(cat) {
            if (count >= limit)
                return;
            if (cat === categories) {
                count++;
                return;
            }
            const checkList = cluesByMaxCat[cat];
            for (let pi = 0; pi < perms.length; pi++) {
                const perm = perms[pi];
                // perm[item] = house
                pos[cat] = perm;
                let ok = true;
                for (let ci = 0; ci < checkList.length; ci++) {
                    if (!evalCluePos(houses, checkList[ci], pos)) {
                        ok = false;
                        break;
                    }
                }
                if (ok)
                    bt(cat + 1);
                if (count >= limit)
                    return;
            }
        }
        bt(0);
        return count;
    }
    Zebra.countSolutions = countSolutions;
    function buildCluePool(houses, cats, pos) {
        const pool = [];
        for (let c = 0; c < cats; c++) {
            for (let v = 0; v < houses; v++) {
                const h = pos[c][v];
                pool.push({ kind: 'at_house', c1: c, v1: v, c2: 0, v2: 0, house: h });
                for (let oh = 0; oh < houses; oh++) {
                    if (oh !== h)
                        pool.push({ kind: 'not_at_house', c1: c, v1: v, c2: 0, v2: 0, house: oh });
                }
                if (h === 0 || h === houses - 1) {
                    pool.push({ kind: 'at_edge', c1: c, v1: v, c2: 0, v2: 0, house: 0 });
                }
            }
        }
        for (let c1 = 0; c1 < cats; c1++) {
            for (let v1 = 0; v1 < houses; v1++) {
                const h1 = pos[c1][v1];
                for (let c2 = c1; c2 < cats; c2++) {
                    const startV2 = c2 === c1 ? v1 + 1 : 0;
                    for (let v2 = startV2; v2 < houses; v2++) {
                        const h2 = pos[c2][v2];
                        if (c1 !== c2) {
                            if (h1 === h2)
                                pool.push({ kind: 'same_house', c1, v1, c2, v2, house: 0 });
                            else
                                pool.push({ kind: 'diff_house', c1, v1, c2, v2, house: 0 });
                        }
                        if (h1 + 1 === h2)
                            pool.push({ kind: 'left_of', c1, v1, c2, v2, house: 0 });
                        if (h2 + 1 === h1)
                            pool.push({ kind: 'left_of', c1: c2, v1: v2, c2: c1, v2: v1, house: 0 });
                        if (Math.abs(h1 - h2) === 1)
                            pool.push({ kind: 'next_to', c1, v1, c2, v2, house: 0 });
                        if (h1 < h2)
                            pool.push({ kind: 'somewhere_left', c1, v1, c2, v2, house: 0 });
                        if (h2 < h1)
                            pool.push({ kind: 'somewhere_left', c1: c2, v1: v2, c2: c1, v2: v1, house: 0 });
                    }
                }
            }
        }
        return pool;
    }
    function generate(difficulty, seed) {
        const actualSeed = seed || PuzzleCore.randomSeed();
        const rng = PuzzleCore.createRng(`zebra:${difficulty}:${actualSeed}`);
        const { houses, categories } = CONFIG[difficulty];
        const solution = [];
        for (let c = 0; c < categories; c++) {
            solution.push(PuzzleCore.shuffle(Array.from({ length: houses }, (_, i) => i), rng));
        }
        const pos = solutionToPos(houses, categories, solution);
        const pool = buildCluePool(houses, categories, pos);
        // Order pool: prefer relational clues first, direct at_house last
        const relational = PuzzleCore.shuffle(pool.filter(cl => cl.kind === 'same_house' || cl.kind === 'left_of' || cl.kind === 'next_to' || cl.kind === 'somewhere_left'), rng);
        const secondary = PuzzleCore.shuffle(pool.filter(cl => cl.kind === 'at_edge' || cl.kind === 'not_at_house' || cl.kind === 'diff_house'), rng);
        const direct = PuzzleCore.shuffle(pool.filter(cl => cl.kind === 'at_house'), rng);
        const ordered = [...relational, ...secondary, ...direct];
        const CAP = 2000;
        const chosen = [];
        let curCount = countSolutions(houses, categories, chosen, CAP);
        // Greedily add clues until unique; while above CAP, add informative relational clues to drop below CAP
        for (const cl of ordered) {
            if (curCount === 1)
                break;
            chosen.push(cl);
            const nextCount = countSolutions(houses, categories, chosen, CAP);
            if (nextCount < curCount || (curCount === CAP && chosen.length < houses * categories + 2)) {
                curCount = nextCount;
            }
            else {
                chosen.pop();
            }
        }
        // Prune any now-redundant clues in reverse order
        for (let i = chosen.length - 1; i >= 0; i--) {
            const removed = chosen.splice(i, 1)[0];
            if (countSolutions(houses, categories, chosen, 2) !== 1) {
                chosen.splice(i, 0, removed);
            }
        }
        return { houses, categories, difficulty, seed: actualSeed, solution, clues: chosen };
    }
    Zebra.generate = generate;
    // grid[cat][house * houses + item] = GridMark
    function validate(puzzle, grid) {
        const { houses, categories, clues } = puzzle;
        let matchedCount = 0;
        let conflictCount = 0;
        // Extract unique ✓ assignments per category
        const pos = Array.from({ length: categories }, () => new Array(houses).fill(-1));
        for (let c = 0; c < categories; c++) {
            const g = grid[c];
            for (let h = 0; h < houses; h++) {
                let yesItem = -1;
                let yesCnt = 0;
                for (let v = 0; v < houses; v++) {
                    if (g[h * houses + v] === 1) {
                        yesItem = v;
                        yesCnt++;
                    }
                }
                if (yesCnt > 1)
                    conflictCount++;
                else if (yesCnt === 1) {
                    matchedCount++;
                    if (pos[c][yesItem] !== -1)
                        conflictCount++;
                    else
                        pos[c][yesItem] = h;
                }
            }
        }
        // Check clues whose referenced items are assigned
        const badClues = [];
        for (let i = 0; i < clues.length; i++) {
            const cl = clues[i];
            const h1 = pos[cl.c1][cl.v1];
            if (h1 < 0)
                continue;
            const isUnary = cl.kind === 'at_house' || cl.kind === 'not_at_house' || cl.kind === 'at_edge';
            if (!isUnary && pos[cl.c2][cl.v2] < 0)
                continue;
            if (!evalCluePos(houses, cl, pos)) {
                badClues.push(i);
                conflictCount++;
            }
        }
        const totalSlots = houses * categories;
        const solved = matchedCount === totalSlots && conflictCount === 0 && badClues.length === 0;
        return { solved, matchedCount, totalSlots, conflictCount, badClues };
    }
    Zebra.validate = validate;
    function getHint(puzzle, grid) {
        // Fix a wrong ✓ first
        for (let c = 0; c < puzzle.categories; c++) {
            for (let h = 0; h < puzzle.houses; h++) {
                const truth = puzzle.solution[c][h];
                for (let v = 0; v < puzzle.houses; v++) {
                    if (grid[c][h * puzzle.houses + v] === 1 && v !== truth) {
                        return { cat: c, house: h, item: truth };
                    }
                }
            }
        }
        // Suggest an unassigned slot
        for (let c = 0; c < puzzle.categories; c++) {
            for (let h = 0; h < puzzle.houses; h++) {
                const truth = puzzle.solution[c][h];
                if (grid[c][h * puzzle.houses + truth] !== 1) {
                    return { cat: c, house: h, item: truth };
                }
            }
        }
        return null;
    }
    Zebra.getHint = getHint;
    function itemName(cat, item, tx) {
        const lists = [tx.items0, tx.items1, tx.items2, tx.items3];
        return lists[cat].split(',')[item];
    }
    Zebra.itemName = itemName;
    function catName(cat, tx) {
        const names = [tx.cat0, tx.cat1, tx.cat2, tx.cat3];
        return names[cat];
    }
    Zebra.catName = catName;
    function formatClue(houses, clue, tx) {
        const a = itemName(clue.c1, clue.v1, tx);
        const b = itemName(clue.c2, clue.v2, tx);
        const map = {
            at_house: tx.clueAtHouse,
            not_at_house: tx.clueNotAtHouse,
            same_house: tx.clueSameHouse,
            diff_house: tx.clueDiffHouse,
            left_of: tx.clueLeftOf,
            somewhere_left: tx.clueSomewhereLeft,
            next_to: tx.clueNextTo,
            at_edge: tx.clueAtEdge,
        };
        return map[clue.kind]
            .replace('{a}', a)
            .replace('{b}', b)
            .replace('{h}', String(clue.house + 1))
            .replace('{n}', String(houses));
    }
    Zebra.formatClue = formatClue;
})(Zebra || (Zebra = {}));

// --- src/zebra-ui.ts ---
"use strict";
const zebraGame = () => {
    const SAVE_KEY = 'puzzle.zebra.v1';
    let puzzle = Zebra.generate('easy');
    let grid = [];
    let crossedClues = [];
    let history = [];
    let elapsed = 0;
    let hintTarget = null;
    let banner = null;
    let timerHandle = 0;
    let lastTick = 0;
    let mounted = false;
    const tx = () => {
        const lang = document.documentElement.lang;
        return lang in zebraText ? zebraText[lang] : zebraText.en;
    };
    function emptyGrid(p) {
        return Array.from({ length: p.categories }, () => new Array(p.houses * p.houses).fill(0));
    }
    function cloneGrid(g) {
        return g.map(row => row.slice());
    }
    function initFor(p) {
        puzzle = p;
        grid = emptyGrid(p);
        crossedClues = new Array(p.clues.length).fill(false);
        history = [];
        elapsed = 0;
        hintTarget = null;
        banner = null;
    }
    function loadSave() {
        const raw = read(SAVE_KEY);
        if (!isObject(raw) || !Array.isArray(raw.grid) || typeof raw.seed !== 'string')
            return false;
        const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
            ? raw.difficulty : 'easy';
        const p = Zebra.generate(diff, raw.seed);
        if (raw.grid.length !== p.categories)
            return false;
        const parsed = [];
        for (let c = 0; c < p.categories; c++) {
            const row = raw.grid[c];
            if (!Array.isArray(row) || row.length !== p.houses * p.houses)
                return false;
            parsed.push(row.map(v => (v === 1 || v === 2 ? v : 0)));
        }
        puzzle = p;
        grid = parsed;
        crossedClues = Array.isArray(raw.crossedClues) && raw.crossedClues.length === p.clues.length
            ? raw.crossedClues.map(Boolean)
            : new Array(p.clues.length).fill(false);
        history = [];
        elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
        hintTarget = null;
        banner = null;
        return true;
    }
    function persist() {
        save(SAVE_KEY, {
            difficulty: puzzle.difficulty,
            seed: puzzle.seed,
            grid,
            crossedClues,
            elapsed,
        });
    }
    function formatTime(ms) {
        const sec = Math.max(0, Math.floor(ms / 1000));
        return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }
    function startTimer() {
        stopTimer();
        lastTick = performance.now();
        timerHandle = window.setInterval(() => {
            if (!mounted || Zebra.validate(puzzle, grid).solved)
                return;
            const now = performance.now();
            elapsed += Math.min(2000, now - lastTick);
            lastTick = now;
            const el = document.getElementById('zbTime');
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
            initFor(Zebra.generate(chosenDiff, PuzzleCore.normalizeSeed(input.value)));
            persist();
            get('dialog').close();
            renderView();
        };
        wrap.appendChild(go);
        body.appendChild(wrap);
    }
    function clickCell(cat, house, item, rightClick) {
        history.push(cloneGrid(grid));
        if (history.length > 150)
            history.shift();
        const g = grid[cat];
        const idx = house * puzzle.houses + item;
        const cur = g[idx];
        if (rightClick) {
            g[idx] = cur === 2 ? 0 : 2;
        }
        else {
            const next = cur === 0 ? 1 : cur === 1 ? 2 : 0;
            g[idx] = next;
            if (next === 1) {
                // Auto-cross conflicting items in same house and same item in other houses
                for (let v = 0; v < puzzle.houses; v++) {
                    if (v !== item && g[house * puzzle.houses + v] === 0)
                        g[house * puzzle.houses + v] = 2;
                }
                for (let h = 0; h < puzzle.houses; h++) {
                    if (h !== house && g[h * puzzle.houses + item] === 0)
                        g[h * puzzle.houses + item] = 2;
                }
            }
        }
        hintTarget = null;
        banner = null;
        persist();
        renderView();
    }
    function renderView() {
        const root = get('#zebraView');
        const m = tx();
        const v = Zebra.validate(puzzle, grid);
        const badClueSet = new Set(v.badClues);
        root.innerHTML = '';
        // Left main column: House summary + Elimination Matrix
        const main = document.createElement('div');
        main.className = 'zb-main';
        // House summary strip
        const sumPanel = document.createElement('section');
        sumPanel.className = 'panel';
        const sumGrid = document.createElement('div');
        sumGrid.className = 'zb-summary';
        sumGrid.style.gridTemplateColumns = `repeat(${puzzle.houses}, minmax(0, 1fr))`;
        for (let h = 0; h < puzzle.houses; h++) {
            const hc = document.createElement('div');
            hc.className = 'zb-house-card';
            const title = document.createElement('div');
            title.className = 'zb-house-title';
            title.textContent = m.houseLabel.replace('{h}', String(h + 1));
            hc.appendChild(title);
            for (let c = 0; c < puzzle.categories; c++) {
                const g = grid[c];
                let picked = -1;
                for (let item = 0; item < puzzle.houses; item++) {
                    if (g[h * puzzle.houses + item] === 1) {
                        picked = item;
                        break;
                    }
                }
                const row = document.createElement('div');
                row.className = 'zb-house-row';
                const catEl = document.createElement('span');
                catEl.className = 'zb-house-cat';
                catEl.textContent = Zebra.catName(c, m);
                const valEl = document.createElement('span');
                valEl.className = `zb-house-val${picked < 0 ? ' empty' : ''}`;
                valEl.textContent = picked >= 0 ? Zebra.itemName(c, picked, m) : '—';
                row.appendChild(catEl);
                row.appendChild(valEl);
                hc.appendChild(row);
            }
            sumGrid.appendChild(hc);
        }
        sumPanel.appendChild(sumGrid);
        main.appendChild(sumPanel);
        // Elimination Grid Panel
        const matPanel = document.createElement('section');
        matPanel.className = 'panel';
        const matTitle = document.createElement('h3');
        matTitle.className = 'zb-section-title';
        matTitle.textContent = m.gridHeading;
        matPanel.appendChild(matTitle);
        const matWrap = document.createElement('div');
        matWrap.className = 'zb-matrix-wrap';
        for (let c = 0; c < puzzle.categories; c++) {
            const table = document.createElement('table');
            table.className = 'zb-cat-table';
            const thead = document.createElement('thead');
            const hr = document.createElement('tr');
            const th0 = document.createElement('th');
            th0.className = 'zb-cat-head';
            th0.textContent = Zebra.catName(c, m);
            hr.appendChild(th0);
            for (let item = 0; item < puzzle.houses; item++) {
                const th = document.createElement('th');
                th.textContent = Zebra.itemName(c, item, m);
                hr.appendChild(th);
            }
            thead.appendChild(hr);
            table.appendChild(thead);
            const tbody = document.createElement('tbody');
            for (let h = 0; h < puzzle.houses; h++) {
                const tr = document.createElement('tr');
                const rowTh = document.createElement('th');
                rowTh.textContent = m.houseLabel.replace('{h}', String(h + 1));
                tr.appendChild(rowTh);
                for (let item = 0; item < puzzle.houses; item++) {
                    const td = document.createElement('td');
                    const mark = grid[c][h * puzzle.houses + item];
                    td.className = 'zb-cell';
                    if (mark === 1) {
                        td.classList.add('yes');
                        td.textContent = '✓';
                    }
                    else if (mark === 2) {
                        td.classList.add('no');
                        td.textContent = '×';
                    }
                    if (hintTarget && hintTarget.cat === c && hintTarget.house === h && hintTarget.item === item) {
                        td.classList.add('hinted');
                    }
                    td.onclick = () => clickCell(c, h, item, false);
                    td.oncontextmenu = e => { e.preventDefault(); clickCell(c, h, item, true); };
                    tr.appendChild(td);
                }
                tbody.appendChild(tr);
            }
            table.appendChild(tbody);
            matWrap.appendChild(table);
        }
        matPanel.appendChild(matWrap);
        main.appendChild(matPanel);
        root.appendChild(main);
        // Right sidebar: controls + clues
        const side = document.createElement('div');
        side.className = 'zb-side';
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
            grid = prev;
            hintTarget = null;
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
            const h = Zebra.getHint(puzzle, grid);
            if (!h)
                return;
            hintTarget = h;
            banner = m.hintMsg
                .replace('{h}', String(h.house + 1))
                .replace('{item}', Zebra.itemName(h.cat, h.item, m));
            renderView();
        };
        tools.appendChild(hintBtn);
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.title = m.reset;
        resetBtn.innerHTML = '<svg><use href="#restart"/></svg>';
        resetBtn.onclick = () => {
            history.push(cloneGrid(grid));
            grid = emptyGrid(puzzle);
            crossedClues = new Array(puzzle.clues.length).fill(false);
            hintTarget = null;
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
      <div class="cl-stat-item"><b>${v.matchedCount}/${v.totalSlots}</b><span>${m.assignedStat}</span></div>
      <div class="cl-stat-item"><b>${v.conflictCount}</b><span>${m.conflictStat}</span></div>
      <time id="zbTime">${formatTime(elapsed)}</time>
    `;
        topPanel.appendChild(stats);
        const msgBox = document.createElement('div');
        msgBox.className = 'cl-msg';
        const h2 = document.createElement('h2');
        h2.textContent = v.solved ? m.won : m.ready;
        const pEl = document.createElement('p');
        pEl.textContent = v.solved ? m.wonSub.replace('{time}', formatTime(elapsed)) : m.readySub;
        msgBox.appendChild(h2);
        msgBox.appendChild(pEl);
        topPanel.appendChild(msgBox);
        if (banner) {
            const fb = document.createElement('div');
            fb.className = 'cl-feedback';
            fb.textContent = banner;
            topPanel.appendChild(fb);
        }
        const newBtn = document.createElement('button');
        newBtn.type = 'button';
        newBtn.className = 'primary';
        newBtn.innerHTML = `<svg><use href="#plus"/></svg><span>${m.newGame}</span>`;
        newBtn.onclick = () => {
            initFor(Zebra.generate(puzzle.difficulty));
            persist();
            renderView();
        };
        topPanel.appendChild(newBtn);
        side.appendChild(topPanel);
        // Clues list panel
        const cluesPanel = document.createElement('section');
        cluesPanel.className = 'panel';
        const clTitle = document.createElement('h3');
        clTitle.className = 'zb-section-title';
        clTitle.textContent = m.cluesHeading;
        cluesPanel.appendChild(clTitle);
        const clList = document.createElement('div');
        clList.className = 'zb-clues-list';
        puzzle.clues.forEach((cl, idx) => {
            const item = document.createElement('div');
            item.className = 'zb-clue-item';
            if (crossedClues[idx])
                item.classList.add('done');
            if (badClueSet.has(idx))
                item.classList.add('bad');
            item.textContent = `${idx + 1}. ${Zebra.formatClue(puzzle.houses, cl, m)}`;
            item.onclick = () => {
                crossedClues[idx] = !crossedClues[idx];
                persist();
                renderView();
            };
            clList.appendChild(item);
        });
        cluesPanel.appendChild(clList);
        side.appendChild(cluesPanel);
        root.appendChild(side);
    }
    return {
        id: 'zebra',
        view: 'zebraView',
        title: () => tx().title,
        category: () => t.catMines,
        description: () => tx().intro,
        preview: () => {
            const wrap = document.createElement('div');
            wrap.className = 'pz-preview-wrap';
            wrap.innerHTML = `<svg viewBox="0 0 120 120" class="pz-preview" aria-hidden="true">
        <rect x="10" y="10" width="100" height="100" rx="9" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <rect x="10" y="10" width="100" height="24" fill="var(--key)"/>
        <rect x="10" y="10" width="26" height="100" fill="var(--key)"/>
        <g stroke="var(--line)" stroke-width="1.4">
          <line x1="36" y1="10" x2="36" y2="110"/><line x1="61" y1="10" x2="61" y2="110"/><line x1="86" y1="10" x2="86" y2="110"/>
          <line x1="10" y1="34" x2="110" y2="34"/><line x1="10" y1="59" x2="110" y2="59"/><line x1="10" y1="84" x2="110" y2="84"/>
        </g>
        <g font-family="system-ui,sans-serif" font-weight="800" font-size="14" text-anchor="middle">
          <text x="48" y="52" fill="#10b981">✓</text><text x="73" y="52" fill="var(--muted)">×</text><text x="98" y="52" fill="var(--muted)">×</text>
          <text x="48" y="77" fill="var(--muted)">×</text><text x="73" y="77" fill="var(--muted)">×</text><text x="98" y="77" fill="#10b981">✓</text>
          <text x="48" y="102" fill="var(--muted)">×</text><text x="73" y="102" fill="#10b981">✓</text><text x="98" y="102" fill="var(--muted)">×</text>
        </g>
      </svg>`;
            return wrap;
        },
        resumable: () => {
            if (loadSave())
                return grid.some(r => r.some(v => v !== 0));
            initFor(Zebra.generate('easy'));
            return false;
        },
        launch: (opts) => {
            const diff = opts.difficulty ?? puzzle.difficulty;
            if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
                initFor(Zebra.generate(diff, opts.seed));
                persist();
            }
            else if (grid.length === 0) {
                if (!loadSave())
                    initFor(Zebra.generate('easy'));
            }
        },
        render: () => {
            mounted = true;
            if (grid.length === 0) {
                if (!loadSave())
                    initFor(Zebra.generate('easy'));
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
registerBundle('zebra', () => [zebraGame()]);
