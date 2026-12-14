"use strict";
// --- src/cube.ts ---
"use strict";
// 3x3x3 Rubik's cube model: facelet state, move notation parser and validation.
//
// Facelet layout follows Kociemba's convention (URFDLB order, 9 stickers per face):
//   U: viewed from above, B at the top         R: viewed from the right, U at the top
//   F: viewed from the front, U at the top     D: viewed from below, F at the top
//   L: viewed from the left, U at the top      B: viewed from the back, U at the top
// World axes: +x = R, +y = U, +z = F. Colors are indexed by their home face (0..5 = U R F D L B).
var Rubik;
(function (Rubik) {
    Rubik.FACES = 'URFDLB';
    const ALL = [-1, 0, 1];
    const DEFS = {
        R: { axis: 0, layers: [1], dir: -1 }, L: { axis: 0, layers: [-1], dir: 1 }, M: { axis: 0, layers: [0], dir: 1 },
        Rw: { axis: 0, layers: [0, 1], dir: -1 }, Lw: { axis: 0, layers: [-1, 0], dir: 1 }, x: { axis: 0, layers: ALL, dir: -1 },
        U: { axis: 1, layers: [1], dir: -1 }, D: { axis: 1, layers: [-1], dir: 1 }, E: { axis: 1, layers: [0], dir: 1 },
        Uw: { axis: 1, layers: [0, 1], dir: -1 }, Dw: { axis: 1, layers: [-1, 0], dir: 1 }, y: { axis: 1, layers: ALL, dir: -1 },
        F: { axis: 2, layers: [1], dir: -1 }, B: { axis: 2, layers: [-1], dir: 1 }, S: { axis: 2, layers: [0], dir: -1 },
        Fw: { axis: 2, layers: [0, 1], dir: -1 }, Bw: { axis: 2, layers: [-1, 0], dir: 1 }, z: { axis: 2, layers: ALL, dir: -1 },
    };
    Rubik.BASES = Object.keys(DEFS);
    /** Convert a swipe along one projected tangent to an outer or middle layer turn. */
    function layerTurn(axis, layer, sign) {
        const base = Rubik.BASES.find(name => {
            const def = DEFS[name];
            return def.axis === axis && def.layers.length === 1 && def.layers[0] === layer;
        });
        return { base, turns: DEFS[base].dir === sign ? 1 : 3 };
    }
    Rubik.layerTurn = layerTurn;
    // ---- Facelet geometry ---------------------------------------------------
    const FACE_FRAMES = [
        { n: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] }, // U
        { n: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] }, // R
        { n: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] }, // F
        { n: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] }, // D
        { n: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] }, // L
        { n: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] }, // B
    ];
    Rubik.FACELETS = (() => {
        const out = [];
        for (const { n, right, down } of FACE_FRAMES) {
            for (let i = 0; i < 9; i++) {
                const col = (i % 3) - 1, row = Math.floor(i / 3) - 1;
                const pos = [
                    n[0] + col * right[0] + row * down[0],
                    n[1] + col * right[1] + row * down[1],
                    n[2] + col * right[2] + row * down[2],
                ];
                out.push({ pos, normal: n });
            }
        }
        return out;
    })();
    const key = (p, n) => p.join(',') + '|' + n.join(',');
    const INDEX = new Map(Rubik.FACELETS.map((f, i) => [key(f.pos, f.normal), i]));
    /** Rotates a vector by `q` quarter turns about the given axis (right-hand rule). */
    function rotate(v, axis, q) {
        let [x, y, z] = v;
        for (let i = 0; i < ((q % 4) + 4) % 4; i++) {
            if (axis === 0)
                [y, z] = [-z, y];
            else if (axis === 1)
                [x, z] = [z, -x];
            else
                [x, y] = [-y, x];
        }
        return [x + 0, y + 0, z + 0];
    }
    Rubik.rotate = rotate;
    /** Signed quarter turns about +axis (2 for half turns, keeps the clockwise sign for animation). */
    function quarterTurns(move) {
        const def = DEFS[move.base];
        return def.dir * (move.turns === 3 ? -1 : move.turns);
    }
    Rubik.quarterTurns = quarterTurns;
    function moveAxis(move) {
        const def = DEFS[move.base];
        return { axis: def.axis, layers: def.layers };
    }
    Rubik.moveAxis = moveAxis;
    const PERMS = new Map();
    /** perm[i] = destination index of the sticker currently at i. */
    function permutation(move) {
        const id = format([move]);
        const cached = PERMS.get(id);
        if (cached)
            return cached;
        const def = DEFS[move.base];
        const q = quarterTurns(move);
        const perm = new Int8Array(54);
        Rubik.FACELETS.forEach((f, i) => {
            if (!def.layers.includes(f.pos[def.axis])) {
                perm[i] = i;
                return;
            }
            perm[i] = INDEX.get(key(rotate(f.pos, def.axis, q), rotate(f.normal, def.axis, q)));
        });
        PERMS.set(id, perm);
        return perm;
    }
    // ---- State helpers ------------------------------------------------------
    function solved() {
        return Array.from({ length: 54 }, (_, i) => Math.floor(i / 9));
    }
    Rubik.solved = solved;
    function applyMove(state, move) {
        const perm = permutation(move);
        const next = new Array(54);
        for (let i = 0; i < 54; i++)
            next[perm[i]] = state[i];
        return next;
    }
    Rubik.applyMove = applyMove;
    function applyMoves(state, moves) {
        let s = state.slice();
        for (const m of moves)
            s = applyMove(s, m);
        return s;
    }
    Rubik.applyMoves = applyMoves;
    function isSolved(state) {
        for (let f = 0; f < 6; f++) {
            const c = state[f * 9];
            for (let i = 1; i < 9; i++)
                if (state[f * 9 + i] !== c)
                    return false;
        }
        return true;
    }
    Rubik.isSolved = isSolved;
    function invert(moves) {
        return moves.slice().reverse().map(m => ({ base: m.base, turns: (4 - m.turns) }));
    }
    Rubik.invert = invert;
    /** Whether the current orientation still has every center at its home face. */
    function centersHome(state) {
        for (let f = 0; f < 6; f++)
            if (state[f * 9 + 4] !== f)
                return false;
        return true;
    }
    Rubik.centersHome = centersHome;
    /** Facelet string relative to the current centers (input format for Kociemba solvers). */
    function toFaceletString(state) {
        const faceOf = new Array(6);
        for (let f = 0; f < 6; f++)
            faceOf[state[f * 9 + 4]] = f;
        return state.map(c => Rubik.FACES[faceOf[c]]).join('');
    }
    Rubik.toFaceletString = toFaceletString;
    function toColorString(state) {
        return state.map(c => c < 0 ? '.' : Rubik.FACES[c]).join('');
    }
    Rubik.toColorString = toColorString;
    /** Parses a 54-char URFDLB string (`.`/`?`/`-` = unpainted, returned as -1). */
    function parseColorString(text) {
        const clean = text.replace(/\s+/g, '').toUpperCase();
        if (clean.length !== 54)
            return null;
        const out = [];
        for (const ch of clean) {
            if (ch === '.' || ch === '?' || ch === '-') {
                out.push(-1);
                continue;
            }
            const c = Rubik.FACES.indexOf(ch);
            if (c < 0)
                return null;
            out.push(c);
        }
        return out;
    }
    Rubik.parseColorString = parseColorString;
    // ---- Notation -----------------------------------------------------------
    function format(moves) {
        return moves.map(m => m.base + (m.turns === 2 ? '2' : m.turns === 3 ? "'" : '')).join(' ');
    }
    Rubik.format = format;
    const WIDE_LOWER = { r: 'Rw', l: 'Lw', u: 'Uw', d: 'Dw', f: 'Fw', b: 'Bw' };
    /**
     * Parses standard notation: `R U R' U'`, `R2`, `Rw`/`r`, `M E S`, `x y z`,
     * repetition suffixes (`R3`, `U2'`) and groups like `(R U R' U')3` or `[R U]'`.
     */
    function parse(input, limit = 1000) {
        const text = input.replace(/[’′‘`´]/g, "'");
        let i = 0;
        const fail = (at) => {
            const m = /^\S+/.exec(text.slice(at));
            return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
        };
        const skip = () => { while (i < text.length && /[\s,;]/.test(text[i]))
            i++; };
        const suffix = () => {
            let digits = '';
            while (i < text.length && /\d/.test(text[i]))
                digits += text[i++];
            let prime = false;
            while (text[i] === "'") {
                prime = !prime;
                i++;
            }
            return { count: digits ? Number(digits) : 1, prime };
        };
        function sequence(depth) {
            const out = [];
            for (;;) {
                skip();
                if (i >= text.length)
                    return { ok: true, moves: out };
                const ch = text[i];
                if (ch === ')' || ch === ']') {
                    if (depth === 0)
                        return fail(i);
                    return { ok: true, moves: out };
                }
                if (ch === '(' || ch === '[') {
                    if (depth >= 16)
                        return fail(i);
                    const close = ch === '(' ? ')' : ']';
                    const start = i++;
                    const inner = sequence(depth + 1);
                    if (!inner.ok)
                        return inner;
                    if (text[i] !== close)
                        return fail(start);
                    i++;
                    const { count, prime } = suffix();
                    if (count > 99 || out.length + count * inner.moves.length > limit)
                        return fail(start);
                    const seq = prime ? invert(inner.moves) : inner.moves;
                    for (let k = 0; k < count; k++)
                        out.push(...seq);
                    continue;
                }
                const start = i;
                let base;
                if ('URFDLB'.includes(ch)) {
                    i++;
                    if (text[i] === 'w') {
                        i++;
                        base = ch + 'w';
                    }
                    else
                        base = ch;
                }
                else if (WIDE_LOWER[ch]) {
                    i++;
                    base = WIDE_LOWER[ch];
                }
                else if ('MESxyz'.includes(ch)) {
                    i++;
                    base = ch;
                }
                else
                    return fail(start);
                const { count, prime } = suffix();
                if (count > 99)
                    return fail(start);
                const q = ((count % 4) * (prime ? 3 : 1)) % 4;
                if (q && out.length >= limit)
                    return fail(start);
                if (q !== 0)
                    out.push({ base: base, turns: q });
            }
        }
        return sequence(0);
    }
    Rubik.parse = parse;
    /** Merges consecutive moves of the same base (`R R` → `R2`, `R R'` → nothing). */
    function simplify(moves) {
        const out = [];
        for (const m of moves) {
            const last = out[out.length - 1];
            if (last && last.base === m.base) {
                const q = (last.turns + m.turns) % 4;
                out.pop();
                if (q)
                    out.push({ base: m.base, turns: q });
            }
            else
                out.push(m);
        }
        return out;
    }
    Rubik.simplify = simplify;
    /** Random-move scramble without redundant same-axis sequences. */
    function randomScramble(length = 25, rand = Math.random) {
        const faces = ['U', 'D', 'R', 'L', 'F', 'B'];
        const axisOf = (f) => 'UD'.includes(f) ? 0 : 'RL'.includes(f) ? 1 : 2;
        const out = [];
        while (out.length < length) {
            const f = faces[Math.floor(rand() * 6)];
            const last = out[out.length - 1], prev = out[out.length - 2];
            if (last && last.base === f)
                continue;
            if (last && prev && axisOf(last.base) === axisOf(f) && prev.base === f)
                continue;
            out.push({ base: f, turns: (1 + Math.floor(rand() * 3)) });
        }
        return out;
    }
    Rubik.randomScramble = randomScramble;
    // ---- Validation ---------------------------------------------------------
    const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5;
    const CORNER_FACELETS = [
        [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
        [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
    ];
    const CORNER_COLORS = [
        [U, R, F], [U, F, L], [U, L, B], [U, B, R],
        [D, F, R], [D, L, F], [D, B, L], [D, R, B],
    ];
    const EDGE_FACELETS = [
        [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
        [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
    ];
    const EDGE_COLORS = [
        [U, R], [U, F], [U, L], [U, B], [D, R], [D, F],
        [D, L], [D, B], [F, R], [F, L], [B, L], [B, R],
    ];
    function parity(perm) {
        let p = 0;
        for (let i = 0; i < perm.length; i++)
            for (let j = i + 1; j < perm.length; j++)
                if (perm[i] > perm[j])
                    p ^= 1;
        return p;
    }
    /** Checks whether a color layout is a reachable cube state. Centers may be in any rotated orientation. */
    function validate(colors) {
        if (colors.length !== 54 || colors.some(c => !Number.isInteger(c) || c < 0 || c > 5))
            return 'unpainted';
        const counts = [0, 0, 0, 0, 0, 0];
        for (const c of colors)
            counts[c]++;
        if (counts.some(n => n !== 9))
            return 'count';
        // Centers must form one of the 24 orientations of the solved cube.
        const centers = [0, 1, 2, 3, 4, 5].map(f => colors[f * 9 + 4]);
        for (let f = 0; f < 3; f++) {
            const a = centers[f], b = centers[f + 3];
            if (Math.abs(a - b) !== 3)
                return 'centers';
        }
        if (!ORIENTATIONS.has(centers.join('')))
            return 'centers';
        const faceOf = new Array(6);
        centers.forEach((c, f) => { faceOf[c] = f; });
        const s = colors.map(c => faceOf[c]);
        const cp = [], co = [];
        for (const fl of CORNER_FACELETS) {
            let ori = 0;
            while (ori < 3 && s[fl[ori]] !== U && s[fl[ori]] !== D)
                ori++;
            if (ori === 3)
                return 'piece';
            const c1 = s[fl[(ori + 1) % 3]], c2 = s[fl[(ori + 2) % 3]];
            const j = CORNER_COLORS.findIndex(cc => cc[0] === s[fl[ori]] && cc[1] === c1 && cc[2] === c2);
            if (j < 0)
                return 'piece';
            cp.push(j);
            co.push(ori);
        }
        const ep = [], eo = [];
        for (const fl of EDGE_FACELETS) {
            const a = s[fl[0]], b = s[fl[1]];
            let j = EDGE_COLORS.findIndex(ec => ec[0] === a && ec[1] === b);
            let o = 0;
            if (j < 0) {
                j = EDGE_COLORS.findIndex(ec => ec[0] === b && ec[1] === a);
                o = 1;
            }
            if (j < 0)
                return 'piece';
            ep.push(j);
            eo.push(o);
        }
        if (new Set(cp).size !== 8 || new Set(ep).size !== 12)
            return 'duplicate';
        if (co.reduce((a, b) => a + b, 0) % 3 !== 0)
            return 'twist';
        if (eo.reduce((a, b) => a + b, 0) % 2 !== 0)
            return 'flip';
        if (parity(cp) !== parity(ep))
            return 'parity';
        return null;
    }
    Rubik.validate = validate;
    const ORIENTATIONS = (() => {
        const seen = new Set();
        const queue = [solved()];
        const rots = [{ base: 'x', turns: 1 }, { base: 'y', turns: 1 }, { base: 'z', turns: 1 }];
        while (queue.length) {
            const s = queue.pop();
            const id = [0, 1, 2, 3, 4, 5].map(f => s[f * 9 + 4]).join('');
            if (seen.has(id))
                continue;
            seen.add(id);
            for (const r of rots)
                queue.push(applyMove(s, r));
        }
        return seen;
    })();
})(Rubik || (Rubik = {}));

// --- src/cube-i18n.ts ---
"use strict";
const cubeText = {
    'zh-CN': {
        title: '三阶魔方',
        intro: '在 3D 画布中旋转经典三阶魔方，支持公式指令、按钮操作、自定义开局与一键自动求解。',
        moves: '步数',
        undo: '撤销',
        reset: '重置本局',
        options: '魔方设置',
        resetView: '重置视角',
        command: '输入转动指令',
        commandPlaceholder: "例如 R U R' U'",
        run: '执行',
        scramble: '随机打乱',
        custom: '自定义开局',
        solve: '自动求解',
        solving: '求解中…',
        idleTitle: '三阶魔方',
        idleDesc: '点击「随机打乱」开始挑战，或通过「自定义开局」输入打乱公式、手动涂色设置初始状态。',
        playingTitle: '还原中',
        playingDesc: '拖动魔方贴纸可直接转动对应层，拖动空白处旋转视角，也可以在下方输入公式或点击按钮。',
        scrambleDesc: '打乱：{alg}',
        customDesc: '自定义开局',
        wonTitle: '还原成功！',
        wonDesc: '共 {n} 步，用时 {time}。',
        wonAssisted: '共 {n} 步，用时 {time}（使用了自动求解）。',
        again: '再来一局',
        parseError: '无法识别的指令：{token}',
        initSolver: '首次求解需要预计算查找表，约需数秒…',
        solveFailed: '求解失败：{error}',
        alreadySolved: '魔方已经是还原状态。',
        solutionTitle: '解法 · {n} 步',
        solutionDone: '解法已执行完毕',
        step: '单步',
        play: '自动播放',
        pause: '暂停',
        close: '关闭',
        webglFailed: '当前浏览器无法创建 WebGL 画布，无法显示 3D 魔方。',
        setupTitle: '自定义开局',
        tabAlg: '打乱公式',
        tabPaint: '涂色编辑',
        algHelp: '从还原状态开始执行下面的公式作为开局，支持 R U F L D B、小写/w 宽层、M E S、x y z、括号重复如 (R U R\' U\')3。',
        randomAlg: '随机公式',
        apply: '应用开局',
        paintHelp: '选择颜色后点击或拖动涂抹贴纸，中心块固定不可修改。展开图方向与 Kociemba 标准一致（U 在上，L F R B 横排，D 在下）。',
        loadCurrent: '载入当前',
        clearAll: '全部清空',
        solvedPreset: '还原状态',
        eraser: '橡皮擦',
        faceletString: '状态字符串（URFDLB 顺序 54 位，. 表示未涂色）',
        invalidString: '状态字符串需为 54 位，只能包含 U R F D L B 或 .',
        errUnpainted: '还有贴纸未涂色。',
        errCount: '每种颜色必须恰好 9 块。',
        errCenters: '中心块颜色组合不合法。',
        errPiece: '存在不可能出现的棱块或角块颜色组合。',
        errDuplicate: '有重复的棱块或角块。',
        errTwist: '有角块被单独扭转，此状态无法还原。',
        errFlip: '有棱块被单独翻转，此状态无法还原。',
        errParity: '两块位置被互换（奇偶性错误），此状态无法还原。',
        speed: '转动动画速度',
        speedSlow: '慢',
        speedNormal: '标准',
        speedFast: '快',
        speedInstant: '无动画',
        helpRules: '目标是让魔方每个面都恢复为同一种颜色。标准配色：白顶黄底、绿前蓝后、红右橙左。',
        helpNotation: '记号：U 上、D 下、R 右、L 左、F 前、B 后，单字母为顺时针 90°（面对该面看），加 \' 为逆时针，加 2 为 180°。小写字母或加 w 表示同时转动两层；M/E/S 为中间层；x/y/z 为整体旋转。',
        helpControls: '在画布上拖动贴纸可转动所在层，拖动空白处旋转视角，滚轮缩放，双击空白处重置视角。也可以在指令框中输入公式按回车执行，或点击右侧按钮。',
        helpSolver: '自动求解使用 Kociemba 二阶段算法（cube.js），通常给出 22 步以内的解法，可单步执行或自动播放。',
    },
    'zh-TW': {
        title: '三階魔術方塊',
        intro: '在 3D 畫布中旋轉經典三階魔術方塊，支援公式指令、按鈕操作、自訂開局與一鍵自動求解。',
        moves: '步數',
        undo: '復原',
        reset: '重置本局',
        options: '魔術方塊設定',
        resetView: '重置視角',
        command: '輸入轉動指令',
        commandPlaceholder: "例如 R U R' U'",
        run: '執行',
        scramble: '隨機打亂',
        custom: '自訂開局',
        solve: '自動求解',
        solving: '求解中…',
        idleTitle: '三階魔術方塊',
        idleDesc: '點擊「隨機打亂」開始挑戰，或透過「自訂開局」輸入打亂公式、手動塗色設定初始狀態。',
        playingTitle: '還原中',
        playingDesc: '拖動方塊貼紙可直接轉動對應層，拖動空白處旋轉視角，也可以在下方輸入公式或點擊按鈕。',
        scrambleDesc: '打亂：{alg}',
        customDesc: '自訂開局',
        wonTitle: '還原成功！',
        wonDesc: '共 {n} 步，用時 {time}。',
        wonAssisted: '共 {n} 步，用時 {time}（使用了自動求解）。',
        again: '再來一局',
        parseError: '無法辨識的指令：{token}',
        initSolver: '首次求解需要預先計算查找表，約需數秒…',
        solveFailed: '求解失敗：{error}',
        alreadySolved: '方塊已經是還原狀態。',
        solutionTitle: '解法 · {n} 步',
        solutionDone: '解法已執行完畢',
        step: '單步',
        play: '自動播放',
        pause: '暫停',
        close: '關閉',
        webglFailed: '目前瀏覽器無法建立 WebGL 畫布，無法顯示 3D 方塊。',
        setupTitle: '自訂開局',
        tabAlg: '打亂公式',
        tabPaint: '塗色編輯',
        algHelp: '從還原狀態開始執行下列公式作為開局，支援 R U F L D B、小寫/w 寬層、M E S、x y z、括號重複如 (R U R\' U\')3。',
        randomAlg: '隨機公式',
        apply: '套用開局',
        paintHelp: '選擇顏色後點擊或拖動塗抹貼紙，中心塊固定不可修改。展開圖方向與 Kociemba 標準一致（U 在上，L F R B 橫排，D 在下）。',
        loadCurrent: '載入目前',
        clearAll: '全部清空',
        solvedPreset: '還原狀態',
        eraser: '橡皮擦',
        faceletString: '狀態字串（URFDLB 順序 54 位，. 表示未塗色）',
        invalidString: '狀態字串需為 54 位，只能包含 U R F D L B 或 .',
        errUnpainted: '還有貼紙未塗色。',
        errCount: '每種顏色必須恰好 9 塊。',
        errCenters: '中心塊顏色組合不合法。',
        errPiece: '存在不可能出現的邊塊或角塊顏色組合。',
        errDuplicate: '有重複的邊塊或角塊。',
        errTwist: '有角塊被單獨扭轉，此狀態無法還原。',
        errFlip: '有邊塊被單獨翻轉，此狀態無法還原。',
        errParity: '兩塊位置被互換（奇偶性錯誤），此狀態無法還原。',
        speed: '轉動動畫速度',
        speedSlow: '慢',
        speedNormal: '標準',
        speedFast: '快',
        speedInstant: '無動畫',
        helpRules: '目標是讓方塊每個面都恢復為同一種顏色。標準配色：白頂黃底、綠前藍後、紅右橙左。',
        helpNotation: '記號：U 上、D 下、R 右、L 左、F 前、B 後，單字母為順時針 90°（面對該面看），加 \' 為逆時針，加 2 為 180°。小寫字母或加 w 表示同時轉動兩層；M/E/S 為中間層；x/y/z 為整體旋轉。',
        helpControls: '在畫布上拖動貼紙可轉動所在層，拖動空白處旋轉視角，滾輪縮放，雙擊空白處重置視角。也可以在指令框輸入公式按 Enter 執行，或點擊右側按鈕。',
        helpSolver: '自動求解使用 Kociemba 二階段演算法（cube.js），通常給出 22 步以內的解法，可單步執行或自動播放。',
    },
    en: {
        title: "Rubik's Cube",
        intro: 'Turn a classic 3×3 cube on a 3D canvas with notation commands, buttons, custom setups and one-click solving.',
        moves: 'moves',
        undo: 'Undo',
        reset: 'Restart this cube',
        options: 'Cube settings',
        resetView: 'Reset view',
        command: 'Enter moves',
        commandPlaceholder: "e.g. R U R' U'",
        run: 'Run',
        scramble: 'Scramble',
        custom: 'Custom start',
        solve: 'Solve',
        solving: 'Solving…',
        idleTitle: "Rubik's Cube",
        idleDesc: 'Press Scramble to start, or use Custom start to enter a scramble or paint the stickers yourself.',
        playingTitle: 'Solving in progress',
        playingDesc: 'Drag a sticker to turn its layer, drag empty space to orbit, or type moves and use the buttons below.',
        scrambleDesc: 'Scramble: {alg}',
        customDesc: 'Custom position',
        wonTitle: 'Solved!',
        wonDesc: '{n} moves in {time}.',
        wonAssisted: '{n} moves in {time} (auto solver used).',
        again: 'New scramble',
        parseError: 'Unrecognized move: {token}',
        initSolver: 'Building solver tables for the first solve, this takes a few seconds…',
        solveFailed: 'Solver failed: {error}',
        alreadySolved: 'The cube is already solved.',
        solutionTitle: 'Solution · {n} moves',
        solutionDone: 'Solution finished',
        step: 'Step',
        play: 'Play',
        pause: 'Pause',
        close: 'Close',
        webglFailed: 'This browser could not create a WebGL canvas, so the 3D cube cannot be shown.',
        setupTitle: 'Custom start',
        tabAlg: 'Scramble',
        tabPaint: 'Paint',
        algHelp: "The moves below are applied to a solved cube. Supports R U F L D B, wide turns (r or Rw), M E S, x y z and groups like (R U R' U')3.",
        randomAlg: 'Random',
        apply: 'Apply',
        paintHelp: 'Pick a color, then click or drag over stickers. Centers are fixed. The net follows the Kociemba layout (U on top, L F R B across, D below).',
        loadCurrent: 'Load current',
        clearAll: 'Clear all',
        solvedPreset: 'Solved',
        eraser: 'Eraser',
        faceletString: 'State string (54 chars in URFDLB order, . = unpainted)',
        invalidString: 'The state string must be 54 characters of U R F D L B or .',
        errUnpainted: 'Some stickers are not painted yet.',
        errCount: 'Each color must appear exactly 9 times.',
        errCenters: 'The center colors are not a valid arrangement.',
        errPiece: 'Some edge or corner has an impossible color combination.',
        errDuplicate: 'An edge or corner piece appears twice.',
        errTwist: 'A corner is twisted in place, so this cube cannot be solved.',
        errFlip: 'An edge is flipped in place, so this cube cannot be solved.',
        errParity: 'Two pieces are swapped (parity error), so this cube cannot be solved.',
        speed: 'Turn animation speed',
        speedSlow: 'Slow',
        speedNormal: 'Normal',
        speedFast: 'Fast',
        speedInstant: 'Instant',
        helpRules: 'Return every face to a single color. Standard scheme: white top, yellow bottom, green front, blue back, red right, orange left.',
        helpNotation: "Notation: U up, D down, R right, L left, F front, B back. A letter alone is a 90° clockwise turn as seen facing that side, ' is counter-clockwise and 2 is a half turn. Lowercase or w turns two layers; M/E/S are slices; x/y/z rotate the whole cube.",
        helpControls: 'Drag a sticker to turn its layer, drag empty space to orbit, scroll to zoom and double-click empty space to reset the view. You can also type moves and press Enter, or use the buttons on the right.',
        helpSolver: "The solver uses Kociemba's two-phase algorithm (cube.js) and usually finds solutions of 22 moves or fewer. Step through them or let them play.",
    },
    ja: {
        title: 'ルービックキューブ',
        intro: '3D キャンバス上で 3×3 キューブを回転。記号入力、ボタン操作、カスタム配置、自動解法に対応。',
        moves: '手',
        undo: '元に戻す',
        reset: 'この配置からやり直す',
        options: 'キューブ設定',
        resetView: '視点をリセット',
        command: '回転記号を入力',
        commandPlaceholder: "例: R U R' U'",
        run: '実行',
        scramble: 'スクランブル',
        custom: 'カスタム配置',
        solve: '自動解法',
        solving: '解法を計算中…',
        idleTitle: 'ルービックキューブ',
        idleDesc: '「スクランブル」で開始するか、「カスタム配置」で手順入力や色塗りで初期状態を設定しましょう。',
        playingTitle: '解いています',
        playingDesc: 'ステッカーをドラッグするとその層を回転、空白をドラッグすると視点を回転。記号入力やボタンも使えます。',
        scrambleDesc: 'スクランブル: {alg}',
        customDesc: 'カスタム配置',
        wonTitle: '完成！',
        wonDesc: '{n} 手・{time}',
        wonAssisted: '{n} 手・{time}（自動解法を使用）',
        again: 'もう一度',
        parseError: '認識できない記号: {token}',
        initSolver: '初回は解法テーブルを作成するため数秒かかります…',
        solveFailed: '解法の計算に失敗しました: {error}',
        alreadySolved: 'キューブはすでに揃っています。',
        solutionTitle: '解法 · {n} 手',
        solutionDone: '解法の実行が完了しました',
        step: '1 手進む',
        play: '自動再生',
        pause: '一時停止',
        close: '閉じる',
        webglFailed: 'このブラウザでは WebGL キャンバスを作成できないため、3D キューブを表示できません。',
        setupTitle: 'カスタム配置',
        tabAlg: '手順',
        tabPaint: '色塗り',
        algHelp: "完成状態から下の手順を適用して初期配置にします。R U F L D B、小文字/w のワイド回転、M E S、x y z、(R U R' U')3 のような括弧の繰り返しに対応。",
        randomAlg: 'ランダム',
        apply: '適用',
        paintHelp: '色を選んでステッカーをクリックまたはドラッグで塗ります。センターは固定です。展開図は Kociemba 形式（上に U、横に L F R B、下に D）です。',
        loadCurrent: '現在の状態',
        clearAll: 'すべて消去',
        solvedPreset: '完成状態',
        eraser: '消しゴム',
        faceletString: '状態文字列（URFDLB 順 54 文字、. は未塗装）',
        invalidString: '状態文字列は U R F D L B または . の 54 文字にしてください。',
        errUnpainted: '未塗装のステッカーがあります。',
        errCount: '各色はちょうど 9 枚必要です。',
        errCenters: 'センターの色の組み合わせが正しくありません。',
        errPiece: 'ありえない色の組み合わせのエッジまたはコーナーがあります。',
        errDuplicate: '同じエッジまたはコーナーが重複しています。',
        errTwist: 'コーナーが単独でねじれているため解けません。',
        errFlip: 'エッジが単独で反転しているため解けません。',
        errParity: '2 つのパーツが入れ替わっている（パリティ）ため解けません。',
        speed: '回転アニメーション速度',
        speedSlow: '遅い',
        speedNormal: '標準',
        speedFast: '速い',
        speedInstant: 'なし',
        helpRules: 'すべての面を 1 色に揃えるのが目標です。標準配色：上 白、下 黄、前 緑、後 青、右 赤、左 橙。',
        helpNotation: "記号：U 上、D 下、R 右、L 左、F 前、B 後。文字のみはその面から見て時計回り 90°、' は反時計回り、2 は 180°。小文字または w は 2 層、M/E/S は中層、x/y/z はキューブ全体の持ち替えです。",
        helpControls: 'ステッカーをドラッグでその層を回転、空白のドラッグで視点回転、ホイールでズーム、空白のダブルクリックで視点リセット。記号を入力して Enter、または右側のボタンでも操作できます。',
        helpSolver: '自動解法は Kociemba の 2 フェーズアルゴリズム（cube.js）を使い、通常 22 手以内の解を見つけます。1 手ずつ、または自動再生で実行できます。',
    },
};

// --- src/cube-view.ts ---
"use strict";
var Rubik;
(function (Rubik) {
    Rubik.colors = ['#f8fafc', '#ef3344', '#08bc76', '#ffdb19', '#ff8217', '#1874ee'];
    function stickerShape() {
        const path = new THREE.Shape();
        const r = .453, k = .335;
        path.moveTo(-k, -r).lineTo(k, -r).quadraticCurveTo(r, -r, r, -k)
            .lineTo(r, k).quadraticCurveTo(r, r, k, r)
            .lineTo(-k, r).quadraticCurveTo(-r, r, -r, k)
            .lineTo(-r, -k).quadraticCurveTo(-r, -r, -k, -r);
        return new THREE.ShapeGeometry(path, 6);
    }
    function createView(canvas, turn) {
        const { FACELETS, moveAxis, quarterTurns, layerTurn, rotate } = Rubik;
        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        const scene = new THREE.Scene(), pivot = new THREE.Group();
        const camera = new THREE.PerspectiveCamera(32, 1, .1, 60);
        const sun = new THREE.DirectionalLight(0xffffff, 2.1);
        sun.position.set(4, 8, 5);
        const fill = new THREE.DirectionalLight(0xdbeaff, 1.1);
        fill.position.set(-4, 1, -5);
        scene.add(pivot, sun, fill, new THREE.AmbientLight(0xffffff, 1.85));
        const body = new THREE.RoundedBoxGeometry(.987, .987, .987, 3, .078);
        const plastic = new THREE.MeshStandardMaterial({ color: '#151a23', roughness: .39 });
        const pieces = [];
        for (let x = -1; x <= 1; x++)
            for (let y = -1; y <= 1; y++)
                for (let z = -1; z <= 1; z++) {
                    const piece = new THREE.Mesh(body, plastic);
                    piece.position.set(x, y, z);
                    pieces.push(piece);
                    scene.add(piece);
                }
        const shape = stickerShape();
        const materials = Rubik.colors.map(color => new THREE.MeshStandardMaterial({ color, roughness: .54 }));
        const stickers = FACELETS.map(({ pos, normal }, index) => {
            const sticker = new THREE.Mesh(shape, materials[Math.floor(index / 9)]);
            const [x, y, z] = normal;
            sticker.position.set(pos[0] + x * .495, pos[1] + y * .495, pos[2] + z * .495);
            sticker.lookAt(pos[0] + x, pos[1] + y, pos[2] + z);
            sticker.userData.index = index;
            scene.add(sticker);
            return sticker;
        });
        let yaw = .62, pitch = .49, zoom = 1;
        function draw() { renderer.render(scene, camera); }
        function orbit() {
            const r = 10.9 / (Math.min(1, camera.aspect) * zoom);
            camera.position.set(r * Math.sin(yaw) * Math.cos(pitch), r * Math.sin(pitch), r * Math.cos(yaw) * Math.cos(pitch));
            camera.lookAt(0, 0, 0);
            draw();
        }
        function reset() { yaw = .62; pitch = .49; zoom = 1; orbit(); }
        function resize() {
            const w = canvas.clientWidth, h = canvas.clientHeight;
            if (!w || !h)
                return;
            renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            orbit();
        }
        new ResizeObserver(resize).observe(canvas);
        resize();
        canvas.addEventListener('webglcontextrestored', resize);
        // Only the temporary parent moves. Recolor fixed slots after each turn
        // so the rendered cube never accumulates floating-point rotations.
        function show(state) {
            pivot.rotation.set(0, 0, 0);
            if (pivot.children.length)
                scene.add(...pivot.children);
            stickers.forEach((mesh, i) => { mesh.material = materials[state[i]]; });
            draw();
        }
        function animate(move, progress) {
            const { axis, layers } = moveAxis(move);
            const key = ['x', 'y', 'z'][axis];
            if (!pivot.children.length) {
                for (const piece of pieces)
                    if (layers.includes(piece.position[key]))
                        pivot.add(piece);
                stickers.forEach((mesh, i) => {
                    if (layers.includes(FACELETS[i].pos[axis]))
                        pivot.add(mesh);
                });
            }
            pivot.rotation[key] = quarterTurns(move) * Math.PI / 2 * progress * progress * (3 - 2 * progress);
            draw();
        }
        const ray = new THREE.Raycaster();
        function pick(e) {
            if (pivot.children.length)
                return undefined;
            const rect = canvas.getBoundingClientRect();
            ray.setFromCamera(new THREE.Vector2(2 * (e.clientX - rect.left) / rect.width - 1, 1 - 2 * (e.clientY - rect.top) / rect.height), camera);
            return ray.intersectObjects(stickers, false)[0];
        }
        // Compare the swipe with the two possible positive rotation tangents
        // projected at the actual hit point, including perspective foreshortening.
        function swipe(hit, dx, dy) {
            const face = FACELETS[hit.object.userData.index];
            const from = hit.point.clone().project(camera);
            let best = 0, move;
            for (const axis of [0, 1, 2]) {
                if (face.normal[axis])
                    continue;
                const tangent = new THREE.Vector3(...rotate(face.normal, axis, 1));
                const to = hit.point.clone().add(tangent).project(camera);
                const x = (to.x - from.x) * camera.aspect, y = from.y - to.y;
                const score = (dx * x + dy * y) / Math.hypot(x, y);
                if (Math.abs(score) > best) {
                    best = Math.abs(score);
                    move = layerTurn(axis, face.pos[axis], Math.sign(score));
                }
            }
            if (move)
                turn(move);
        }
        let drag;
        canvas.onpointerdown = e => {
            if (drag || e.button !== 0)
                return;
            canvas.setPointerCapture(e.pointerId);
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, hit: pick(e) };
        };
        canvas.onpointermove = e => {
            if (!drag || drag.id !== e.pointerId)
                return;
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
            if (drag.hit) {
                if (Math.hypot(dx, dy) < 12)
                    return;
                if (!pivot.children.length)
                    swipe(drag.hit, dx, dy);
                drag = undefined;
            }
            else {
                drag.x = e.clientX;
                drag.y = e.clientY;
                yaw -= dx * .009;
                pitch = Math.max(-1.56, Math.min(1.56, pitch + dy * .009));
                orbit();
            }
        };
        canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId)
            drag = undefined; };
        canvas.ondblclick = e => { if (!pick(e))
            reset(); };
        canvas.onwheel = e => {
            e.preventDefault();
            zoom = Math.max(.72, Math.min(1.48, zoom * Math.exp(-e.deltaY * .001)));
            orbit();
        };
        return { show, animate, reset };
    }
    Rubik.createView = createView;
})(Rubik || (Rubik = {}));

// --- src/cube-setup.ts ---
"use strict";
var Rubik;
(function (Rubik) {
    Rubik.text = () => cubeText[language === 'auto' ? detectLanguage(navigator.languages) : language];
    function parseError(error) {
        return Rubik.text().parseError.replace('{token}', () => error.token.slice(0, 30));
    }
    Rubik.parseError = parseError;
    function makeNet(host, paint) {
        const { colors, FACES } = Rubik;
        const cells = [];
        const positions = ['2 / 1', '3 / 2', '2 / 2', '2 / 3', '1 / 2', '4 / 2'];
        for (let f = 0; f < 6; f++) {
            const face = document.createElement('div');
            const [col, row] = positions[f].split(' / ');
            face.style.gridColumn = col;
            face.style.gridRow = row;
            host.append(face);
            for (let j = 0; j < 9; j++) {
                const i = f * 9 + j;
                const cell = document.createElement(paint && j !== 4 ? 'button' : 'span');
                cell.dataset.cell = String(i);
                if (j === 4)
                    cell.textContent = FACES[f];
                if (paint && j !== 4)
                    cell.onclick = () => paint(i);
                face.append(cell);
                cells.push(cell);
            }
        }
        if (paint) {
            const dab = (e) => {
                const target = document.elementFromPoint(e.clientX, e.clientY);
                if (target instanceof HTMLButtonElement && host.contains(target))
                    paint(Number(target.dataset.cell));
            };
            host.onpointerdown = e => {
                if (e.button !== 0)
                    return;
                host.setPointerCapture(e.pointerId);
                dab(e);
            };
            host.onpointermove = e => { if (host.hasPointerCapture(e.pointerId))
                dab(e); };
        }
        return (state) => cells.forEach((cell, i) => {
            const color = state[i];
            cell.style.background = colors[color] ?? 'var(--key)';
            cell.style.color = color === 5 ? 'white' : '#17212c';
            cell.setAttribute('aria-label', FACES[Math.floor(i / 9)] + (i % 9 + 1) + ' · ' + (FACES[color] ?? '–'));
        });
    }
    Rubik.makeNet = makeNet;
    function setup(current, apply) {
        const { colors, FACES, format, randomScramble, parseColorString, toColorString, solved, validate, parse, applyMoves } = Rubik;
        const c = Rubik.text();
        modal(c.setupTitle);
        content.innerHTML = `
      <div class="cube-editor">
        <div class="cube-row"><button id="cubeAlgTab">${c.tabAlg}</button><button id="cubePaintTab">${c.tabPaint}</button></div>
        <div id="cubeAlgPane">
          <p>${c.algHelp}</p>
          <textarea id="cubeAlg" rows="3" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${c.commandPlaceholder}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
        </div>
        <div id="cubePaintPane" hidden>
          <p>${c.paintHelp}</p>
          <div id="cubePalette" class="cube-row"></div>
          <div id="cubePaint" class="cube-net"></div>
          <div class="cube-row">
            <button id="cubeLoad">${c.loadCurrent}</button><button id="cubeClear">${c.clearAll}</button>
            <button id="cubeSolved">${c.solvedPreset}</button>
          </div>
          <label for="cubeString">${c.faceletString}</label>
          <textarea id="cubeString" rows="2" spellcheck="false" maxlength="128"></textarea>
        </div>
        <div class="cube-error" role="alert" id="cubeSetupError"></div>
        <button id="cubeApply" class="primary">${c.apply}</button>
      </div>`;
        const alg = get('#cubeAlg'), raw = get('#cubeString');
        const error = get('#cubeSetupError');
        let painting = false, color = 0, draft = current.slice();
        function tab(paint) {
            painting = paint;
            get('#cubeAlgPane').hidden = paint;
            get('#cubePaintPane').hidden = !paint;
            button('cubeAlgTab').setAttribute('aria-pressed', String(!paint));
            button('cubePaintTab').setAttribute('aria-pressed', String(paint));
            error.textContent = '';
        }
        button('cubeAlgTab').onclick = () => tab(false);
        button('cubePaintTab').onclick = () => tab(true);
        button('cubeRandom').onclick = () => { alg.value = format(randomScramble()); error.textContent = ''; };
        alg.oninput = () => { error.textContent = ''; };
        const palette = get('#cubePalette');
        for (let i = 0; i <= 6; i++) {
            const swatch = document.createElement('button');
            swatch.style.background = colors[i] ?? 'var(--key)';
            swatch.style.color = i === 5 ? 'white' : i === 6 ? 'var(--ink)' : '#17212c';
            swatch.setAttribute('aria-pressed', String(i === color));
            if (i === 6) {
                swatch.innerHTML = '<svg><use href="#eraser"/></svg>';
                swatch.setAttribute('aria-label', c.eraser);
            }
            else
                swatch.textContent = FACES[i];
            swatch.onclick = () => {
                color = i === 6 ? -1 : i;
                for (const el of palette.children)
                    el.setAttribute('aria-pressed', String(el === swatch));
            };
            palette.append(swatch);
        }
        const draw = makeNet(get('#cubePaint'), i => {
            draft[i] = color;
            update(draft);
        });
        function update(state) {
            draft = state.slice();
            raw.value = toColorString(draft);
            error.textContent = '';
            draw(draft);
        }
        raw.oninput = () => {
            const parsed = parseColorString(raw.value);
            error.textContent = parsed ? '' : c.invalidString;
            if (parsed) {
                draft = parsed;
                draw(draft);
            }
        };
        button('cubeLoad').onclick = () => update(current);
        button('cubeClear').onclick = () => update(solved().map((v, i) => i % 9 === 4 ? v : -1));
        button('cubeSolved').onclick = () => update(solved());
        button('cubeApply').onclick = () => {
            if (painting) {
                const state = parseColorString(raw.value);
                if (!state) {
                    error.textContent = c.invalidString;
                    return;
                }
                const problem = validate(state);
                if (problem) {
                    const errors = {
                        unpainted: c.errUnpainted, count: c.errCount, centers: c.errCenters, piece: c.errPiece,
                        duplicate: c.errDuplicate, twist: c.errTwist, flip: c.errFlip, parity: c.errParity,
                    };
                    error.textContent = errors[problem];
                    return;
                }
                apply(state, '');
            }
            else {
                const parsed = parse(alg.value);
                if (!parsed.ok) {
                    error.textContent = parseError(parsed);
                    return;
                }
                apply(applyMoves(solved(), parsed.moves), format(parsed.moves));
            }
            closeModal();
        };
        update(current);
        tab(false);
        alg.focus();
    }
    Rubik.setup = setup;
})(Rubik || (Rubik = {}));

// --- src/cube-ui.ts ---
"use strict";
var Rubik;
(function (Rubik) {
    const key = 'cube.v1';
    const speeds = [490, 240, 115, 0];
    function clock(ms) {
        const seconds = Math.floor(ms / 1000);
        return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    }
    function game() {
        // The lazy build transpiles each namespace file independently.
        const { solved, isSolved, moveAxis, format, toColorString, parseColorString, parse, validate, applyMoves, applyMove, randomScramble, invert, toFaceletString, FACES, colors, createView, makeNet, setup, text, parseError } = Rubik;
        const host = get('#cube');
        host.innerHTML = `
      <section class="panel cube-stage">
        <canvas id="cubeCanvas" role="img"></canvas>
        <div id="cubeFallback" hidden><div class="cube-net"></div><p></p></div>
        <button id="cubeView"><svg viewBox="0 0 24 24"><path d="M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M7 9l5-3 5 3v6l-5 3-5-3zM7 9l5 3 5-3M12 12v6"/></svg></button>
        <div id="cubeHistory" dir="ltr"></div>
      </section>
      <div class="cube-side">
        <section class="panel cube-status row">
          <div class="row"><b id="cubeCount"></b><span id="cubeMoves"></span></div>
          <div class="timer"><svg><use href="#clock"/></svg><time id="cubeTime"></time></div>
          <div class="row">
            <button id="cubeUndo"><svg><use href="#undoIcon"/></svg></button>
            <button id="cubeReset"><svg><use href="#restart"/></svg></button>
            <button id="cubeSettings"><svg><use href="#sliders"/></svg></button>
          </div>
        </section>
        <section class="panel cube-controls">
          <div id="cubeMessage" role="status"><h2></h2><p></p><small></small></div>
          <div class="cube-row">
            <button id="cubeScramble" class="primary"><svg><use href="#diceIcon"/></svg><span></span></button>
            <button id="cubeCustom"><svg><use href="#pen"/></svg><span></span></button>
          </div>
          <div id="cubeTurns"></div>
          <form id="cubeForm" class="cube-row">
            <input id="cubeCommand" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="4000">
            <button id="cubeRun"></button>
          </form>
          <div class="cube-error" role="alert" id="cubeError"></div>
          <button id="cubeSolve"><svg><use href="#bulb"/></svg><span></span></button>
          <div id="cubeSolution" hidden>
            <div class="row"><b></b><button id="cubeClose"><svg><use href="#cross"/></svg></button></div>
            <div id="cubeSteps"></div>
            <div class="cube-row"><button id="cubeStep"></button><button id="cubePlay" class="primary"></button></div>
          </div>
        </section>
      </div>`;
        let initial = solved(), state = initial, algorithm = '';
        let history = [], assisted = false, active = false;
        let elapsed = 0, since;
        let frame = 0, timer = 0;
        let view;
        let fallback;
        const preference = read('cube.speed');
        let speed = typeof preference === 'number' && speeds[preference] !== undefined ? preference :
            matchMedia('(prefers-reduced-motion: reduce)').matches ? 3 : 1;
        const input = get('#cubeCommand');
        const faceButtons = new Map();
        const error = get('#cubeError');
        const canvas = get('#cubeCanvas');
        let solution = [], step = 0, autoplay = false;
        let worker, request = 0, solving = false;
        let queue = [], undoing = false;
        const playing = () => !isSolved(state);
        const won = () => !playing() && history.some(m => moveAxis(m).layers.length < 3);
        const elapsedMs = () => elapsed + (since === undefined ? 0 : performance.now() - since);
        function tick() { get('#cubeTime').textContent = clock(elapsedMs()); }
        function syncClock() {
            if (active && !document.hidden && (playing() || queue.length)) {
                since ??= performance.now();
                if (!timer)
                    timer = window.setInterval(tick, 500);
            }
            else {
                elapsed = elapsedMs();
                since = undefined;
                clearInterval(timer);
                timer = 0;
            }
            tick();
        }
        function persist() {
            save(key, { initial: toColorString(initial), algorithm, history: format(history),
                elapsed: elapsedMs(), assisted, playing: playing() });
        }
        function restore() {
            const data = read(key);
            if (!isObject(data) || typeof data.initial !== 'string' || typeof data.history !== 'string')
                return;
            const base = parseColorString(data.initial);
            const moves = parse(data.history, 100000);
            if (!base || validate(base) || !moves.ok)
                return;
            initial = base;
            history = moves.moves;
            state = applyMoves(initial, history);
            algorithm = typeof data.algorithm === 'string' ? data.algorithm : '';
            assisted = data.assisted === true;
            elapsed = typeof data.elapsed === 'number' && data.elapsed >= 0 ? data.elapsed : 0;
        }
        restore();
        document.addEventListener('visibilitychange', () => {
            if (!active)
                return;
            syncClock();
            if (document.hidden)
                persist();
        });
        window.addEventListener('pagehide', () => { if (active)
            persist(); });
        function draw() {
            view?.show(state);
            fallback?.(state);
            for (const [el, center] of faceButtons)
                el.style.setProperty('--face', colors[state[center]]);
        }
        function status() {
            const c = text(), done = won(), busy = !!queue.length;
            const showing = solving || solution.length > 0;
            syncClock();
            get('#cubeCount').textContent = String(history.length);
            get('#cubeHistory').textContent = format(history.slice(-10));
            get('#cubeMessage h2').textContent = done ? c.wonTitle : playing() ? c.playingTitle : c.idleTitle;
            get('#cubeMessage p').hidden = showing && !done;
            get('#cubeMessage p').textContent = done ?
                (assisted ? c.wonAssisted : c.wonDesc).replace('{n}', String(history.length)).replace('{time}', clock(elapsedMs())) :
                playing() ? c.playingDesc : c.idleDesc;
            get('#cubeMessage small').textContent = algorithm ? c.scrambleDesc.replace('{alg}', algorithm) :
                !isSolved(initial) ? c.customDesc : '';
            get('#cubeScramble span').textContent = done ? c.again : c.scramble;
            button('cubeUndo').disabled = busy || solving || !history.length;
            button('cubeReset').disabled = !busy && !solving && !history.length && !showing;
            button('cubeCustom').disabled = busy || solving;
            button('cubeRun').disabled = busy || solving;
            button('cubeSolve').hidden = showing;
            button('cubeSolve').disabled = busy || !playing();
            get('#cubeTurns').hidden = showing;
            get('#cubeForm').hidden = showing;
            for (const el of get('#cubeTurns').querySelectorAll('button'))
                el.disabled = undoing;
            get('#cubeSolution').hidden = !showing;
            if (!showing)
                return;
            get('#cubeSolution b').textContent = solving ? c.solving : step === solution.length ? c.solutionDone :
                c.solutionTitle.replace('{n}', String(solution.length));
            const steps = get('#cubeSteps');
            steps.replaceChildren();
            if (solving && !worker)
                steps.textContent = c.initSolver;
            solution.forEach((move, i) => {
                const token = document.createElement('span');
                token.textContent = format([move]);
                token.className = i < step ? 'past' : i === step ? 'next' : '';
                steps.append(token);
            });
            button('cubeStep').disabled = busy || step >= solution.length;
            button('cubePlay').disabled = step >= solution.length;
            button('cubePlay').textContent = autoplay ? c.pause : c.play;
        }
        function clearSolution() {
            request++;
            solving = autoplay = false;
            solution = [];
            step = 0;
            error.textContent = '';
        }
        function stop() {
            cancelAnimationFrame(frame);
            queue = [];
            undoing = false;
            clearSolution();
            draw();
        }
        function start(base, alg) {
            initial = state = base;
            algorithm = alg;
            history = [];
            assisted = false;
            input.value = '';
            elapsed = 0;
            since = undefined;
            stop();
            status();
            persist();
        }
        function scramble() {
            const moves = randomScramble();
            start(applyMoves(solved(), moves), format(moves));
        }
        // Commit one move only when its animation completes. Reset, exit and
        // cancelling a solution can always snap back to the last committed state.
        function advance() {
            const move = queue[0];
            const duration = view ? speeds[speed] * (move.turns === 2 ? 1.35 : 1) : 0;
            const startTime = performance.now();
            function renderTurn(now) {
                if (now - startTime < duration) {
                    view.animate(move, Math.max(0, (now - startTime) / duration));
                    frame = requestAnimationFrame(renderTurn);
                    return;
                }
                do {
                    const next = queue.shift();
                    state = applyMove(state, next);
                    if (undoing)
                        history.pop();
                    else
                        history.push(next);
                    undoing = false;
                    if (solution.length)
                        step++;
                } while (!duration && queue.length);
                draw();
                if (step >= solution.length)
                    autoplay = false;
                status();
                persist();
                if (queue.length)
                    advance();
                else if (autoplay)
                    frame = requestAnimationFrame(() => { if (autoplay)
                        nextStep(); });
                else if (won()) {
                    tone(660);
                    tone(880, .12);
                }
                else if (duration)
                    tone(320);
            }
            renderTurn(startTime);
        }
        function execute(moves, undo = false) {
            if (!moves.length || solving || undoing || (queue.length && solution.length))
                return;
            clearSolution();
            const running = queue.length > 0;
            undoing = undo;
            queue.push(...moves);
            if (!running) {
                status();
                advance();
            }
        }
        function nextStep() {
            if (queue.length || step >= solution.length)
                return;
            queue.push(solution[step]);
            status();
            advance();
        }
        function failure(reason) {
            clearSolution();
            worker?.terminate();
            worker = undefined;
            error.textContent = text().solveFailed.replace('{error}', () => reason);
            status();
        }
        async function solve() {
            if (!playing() || solving || queue.length)
                return;
            clearSolution();
            const id = request;
            solving = true;
            status();
            try {
                if (!worker) {
                    await loadScript('dist/vendor/cube-solver.js');
                    if (id !== request)
                        return;
                    const url = URL.createObjectURL(new Blob(['(', cubeSolverWorker.toString(), ').call(self);'], { type: 'text/javascript' }));
                    try {
                        worker = new Worker(url);
                    }
                    finally {
                        URL.revokeObjectURL(url);
                    }
                    worker.onerror = e => failure(e.message || text().solve);
                    worker.onmessage = ({ data }) => {
                        if (data.id !== request)
                            return;
                        const result = data.ok && typeof data.solution === 'string' ? parse(data.solution) : null;
                        if (!result?.ok || !isSolved(applyMoves(state, result.moves))) {
                            failure(data.error || text().solve);
                            return;
                        }
                        solving = false;
                        assisted = true;
                        solution = result.moves;
                        persist();
                        status();
                    };
                }
                worker.postMessage({ cmd: 'solve', id, facelets: toFaceletString(state) });
            }
            catch (err) {
                if (id === request)
                    failure(String(err));
            }
        }
        for (const turns of [1, 3, 2]) {
            for (const base of 'RLUDFB') {
                const el = document.createElement('button');
                const move = { base, turns };
                if (turns === 1)
                    faceButtons.set(el, FACES.indexOf(base) * 9 + 4);
                el.textContent = format([move]);
                el.onclick = () => execute([move]);
                get('#cubeTurns').append(el);
            }
        }
        get('#cubeForm').onsubmit = e => {
            e.preventDefault();
            if (queue.length || solving)
                return;
            const parsed = parse(input.value);
            if (!parsed.ok) {
                error.textContent = parseError(parsed);
                input.focus();
                input.setSelectionRange(parsed.index, parsed.index + parsed.token.length);
            }
            else {
                error.textContent = '';
                execute(parsed.moves);
                input.select();
            }
        };
        input.oninput = () => { error.textContent = ''; };
        button('cubeView').onclick = () => view?.reset();
        button('cubeScramble').onclick = scramble;
        button('cubeReset').onclick = () => start(initial, algorithm);
        button('cubeUndo').onclick = () => execute(invert(history.slice(-1)), true);
        button('cubeCustom').onclick = () => setup(state, start);
        button('cubeSolve').onclick = () => { void solve(); };
        button('cubeClose').onclick = () => { stop(); status(); };
        button('cubeStep').onclick = nextStep;
        button('cubePlay').onclick = () => {
            autoplay = !autoplay;
            if (autoplay && !queue.length)
                nextStep();
            else
                status();
        };
        function settings() {
            const c = text();
            modal(c.speed);
            [c.speedSlow, c.speedNormal, c.speedFast, c.speedInstant].forEach((name, index) => {
                action(name, () => { speed = index; save('cube.speed', speed); closeModal(); }, speed === index);
            });
        }
        button('cubeSettings').onclick = settings;
        function render() {
            active = true;
            const c = text();
            label('cubeUndo', c.undo);
            label('cubeReset', c.reset);
            label('cubeSettings', c.speed);
            label('cubeView', c.resetView);
            label('cubeClose', c.close);
            label('cubeCommand', c.command);
            canvas.setAttribute('aria-label', c.helpControls);
            label('cubeTime', t.time);
            get('#cubeMoves').textContent = c.moves;
            get('#cubeCustom span').textContent = c.custom;
            get('#cubeSolve span').textContent = c.solve;
            get('#cubeRun').textContent = c.run;
            get('#cubeStep').textContent = c.step;
            input.placeholder = c.commandPlaceholder;
            if (!view && !fallback) {
                try {
                    view = createView(canvas, move => execute([move]));
                }
                catch (err) {
                    console.warn(err);
                    canvas.hidden = button('cubeView').hidden = true;
                    get('#cubeFallback').hidden = false;
                    fallback = makeNet(get('#cubeFallback .cube-net'));
                }
            }
            get('#cubeFallback p').textContent = c.webglFailed;
            if (!queue.length)
                draw();
            status();
        }
        return {
            id: 'cube', title: () => text().title, category: () => t.catSpatial, description: () => text().intro,
            preview: cubePreview, resumable: playing, render,
            leave() {
                active = false;
                stop();
                syncClock();
                persist();
            },
            launch(options) {
                if (options.state) {
                    const base = parseColorString(options.state);
                    if (base && !validate(base))
                        start(base, '');
                    else
                        error.textContent = text().invalidString;
                }
                else if (options.start) {
                    const parsed = parse(options.start);
                    if (parsed.ok)
                        start(applyMoves(solved(), parsed.moves), format(parsed.moves));
                    else
                        error.textContent = parseError(parsed);
                }
                else if (options.fresh)
                    scramble();
            },
            help() {
                const c = text();
                modal(c.title);
                [c.helpRules, c.helpControls, c.helpNotation, c.helpSolver].forEach(paragraph);
            },
        };
    }
    Rubik.game = game;
})(Rubik || (Rubik = {}));
registerBundle('cube', () => [Rubik.game()]);
