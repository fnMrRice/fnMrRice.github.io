function cubeWorkerMain() {
"use strict";
// --- src/cube.ts ---
"use strict";
// NxNxN Rubik's cube model: facelet state, move notation parser and validation.
//
// Facelet layout follows Kociemba's convention (URFDLB order, N² stickers per face):
//   U: viewed from above, B at the top         R: viewed from the right, U at the top
//   F: viewed from the front, U at the top     D: viewed from below, F at the top
//   L: viewed from the left, U at the top      B: viewed from the back, U at the top
// World axes: +x = R, +y = U, +z = F. Colors are indexed by their home face (0..5 = U R F D L B).
var Rubik;
(function (Rubik) {
    Rubik.FACES = 'URFDLB';
    Rubik.A_PERM = "R' F R' B2 R F' R' B2 R2";
    Rubik.U_PERM = "R2 U R U R' U' R' U' R' U R'";
    Rubik.MAX_ORDER = 17;
    function validOrder(n) {
        return Number.isInteger(n) && n >= 2 && n <= Rubik.MAX_ORDER;
    }
    Rubik.validOrder = validOrder;
    Rubik.orderOf = (state) => Math.sqrt(state.length / 6);
    Rubik.BASES = [...Rubik.FACES, ...Array.from(Rubik.FACES, f => f + 'w'), ...'MESxyz'];
    const axisOf = (face) => 'RLMx'.includes(face) ? 0 : 'UDEy'.includes(face) ? 1 : 2;
    const dirOf = (face) => 'LDBME'.includes(face) ? 1 : -1;
    /** Single-layer moves count from the closer face. Half-integer coordinates
     * keep even cubes symmetric about zero without a fictitious middle layer. */
    function layerTurn(axis, layer, sign, n = 3) {
        const depth = (n + 1) / 2 - Math.abs(layer);
        const face = (layer === 0 ? 'MES' : layer > 0 ? 'RUF' : 'LDB')[axis];
        const base = layer === 0 || depth === 1 ? face : depth + face;
        return { base, turns: dirOf(face) === sign ? 1 : 3 };
    }
    Rubik.layerTurn = layerTurn;
    // ---- Facelet geometry ---------------------------------------------------
    Rubik.FACE_FRAMES = [
        { n: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] }, // U
        { n: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] }, // R
        { n: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] }, // F
        { n: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] }, // D
        { n: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] }, // L
        { n: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] }, // B
    ];
    const key = (p, n) => p.join(',') + '|' + n.join(',');
    const spins = new WeakMap();
    const geometries = new Map();
    function geometry(order) {
        const cached = geometries.get(order);
        if (cached)
            return cached;
        if (!validOrder(order))
            throw new RangeError('Invalid cube order');
        const faces = [];
        const r = (order - 1) / 2;
        for (const { n, right, down } of Rubik.FACE_FRAMES) {
            for (let i = 0; i < order * order; i++) {
                const col = i % order - r, row = Math.floor(i / order) - r;
                const coord = (a) => n[a] * r + col * right[a] + row * down[a];
                faces.push({ pos: [coord(0), coord(1), coord(2)], normal: n });
            }
        }
        const index = new Map(faces.map((f, i) => [key(f.pos, f.normal), i]));
        const g = { faces, index, perms: new Map() };
        geometries.set(order, g);
        return g;
    }
    Rubik.facelets = (n) => geometry(n).faces;
    Rubik.FACELETS = Rubik.facelets(3);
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
        return dirOf(move.base.replace(/^\d+/, '')[0]) * (move.turns === 3 ? -1 : move.turns);
    }
    Rubik.quarterTurns = quarterTurns;
    function moveAxis(move, n = 3) {
        const face = move.base.replace(/^\d+/, '')[0];
        const axis = axisOf(face), r = (n - 1) / 2;
        if ('xyz'.includes(face))
            return { axis, layers: Array.from({ length: n }, (_, i) => i - r) };
        if ('MES'.includes(face))
            return { axis, layers: n % 2 ? [0] : [-.5, .5] };
        const wide = move.base.endsWith('w');
        const depth = parseInt(move.base, 10) || (wide ? 2 : 1);
        if (depth > n)
            throw new RangeError('Layer outside cube');
        const layers = Array.from({ length: wide ? depth : 1 }, (_, i) => dirOf(face) * (depth - 1 - i - r));
        return { axis, layers };
    }
    Rubik.moveAxis = moveAxis;
    /** perm[i] = destination index of the sticker currently at i. */
    function permutation(move, n) {
        const { faces, index, perms } = geometry(n);
        const id = format([move]);
        const cached = perms.get(id);
        if (cached)
            return cached;
        const { axis, layers } = moveAxis(move, n);
        const q = quarterTurns(move);
        const perm = new Uint16Array(faces.length);
        const deltas = new Uint8Array(faces.length);
        const area = n * n;
        faces.forEach((f, i) => {
            if (!layers.includes(f.pos[axis])) {
                perm[i] = i;
                return;
            }
            const dest = index.get(key(rotate(f.pos, axis, q), rotate(f.normal, axis, q)));
            perm[i] = dest;
            const right = rotate(Rubik.FACE_FRAMES[Math.floor(i / area)].right, axis, q);
            const frame = Rubik.FACE_FRAMES[Math.floor(dest / area)];
            const dot = (v) => v[0] * right[0] + v[1] * right[1] + v[2] * right[2];
            deltas[i] = dot(frame.right) === 1 ? 0 : dot(frame.down) === 1 ? 1 : dot(frame.right) === -1 ? 2 : 3;
        });
        spins.set(perm, deltas);
        perms.set(id, perm);
        return perm;
    }
    Rubik.permutation = permutation;
    // Plain colors are 0..5. Arrow stickers use 6 + 6 * clockwise quarter turns + color.
    Rubik.angle = (v) => Math.floor(v / 6) - 1;
    Rubik.directed = (s) => s[0] >= 6 && s.every(v => v >= 6 && v < 30);
    Rubik.sticker = (color, direction) => color + 6 * (1 + direction % 4);
    function solved(n = 3, arrows = false) {
        if (!validOrder(n))
            throw new RangeError('Invalid cube order');
        return Array.from({ length: 6 * n * n }, (_, i) => (arrows ? 6 : 0) + Math.floor(i / (n * n)));
    }
    Rubik.solved = solved;
    function applyMove(state, move) {
        const perm = permutation(move, Rubik.orderOf(state));
        const next = new Array(state.length);
        const delta = Rubik.directed(state) ? spins.get(perm) : undefined;
        for (let i = 0; i < state.length; i++) {
            const v = state[i];
            const rotated = delta ? v + 6 * delta[i] : v;
            next[perm[i]] = delta && rotated >= 30 ? rotated - 24 : rotated;
        }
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
        const area = state.length / 6;
        for (let i = 0; i < state.length; i++)
            if (state[i] !== state[i - i % area])
                return false;
        if (!Rubik.directed(state))
            return true;
        const centers = Array.from({ length: 6 }, (_, f) => state[f * area]);
        const orientation = ORIENTATIONS.get(centers.map(c => c % 6).join(''));
        return !!orientation && centers.every((c, f) => c === orientation.sample[f * 9]);
    }
    Rubik.isSolved = isSolved;
    function invert(moves) {
        return moves.slice().reverse().map(m => ({ base: m.base, turns: (4 - m.turns) }));
    }
    Rubik.invert = invert;
    /** Facelet string relative to the current centers (input format for Kociemba solvers). */
    function toFaceletString(state) {
        const faceOf = new Array(6);
        for (let f = 0; f < 6; f++)
            faceOf[state[f * 9 + 4]] = f;
        return state.map(c => Rubik.FACES[faceOf[c]]).join('');
    }
    Rubik.toFaceletString = toFaceletString;
    function toColorString(state) {
        return state.map(c => c < 0 ? '.' : Rubik.FACES[c % 6] + (c >= 6 ? Rubik.angle(c) : '')).join('');
    }
    Rubik.toColorString = toColorString;
    /** Parses a 6N²-char URFDLB string (`.`/`?`/`-` = unpainted, returned as -1). */
    function parseColorString(text, n = 3, arrows = false) {
        const clean = text.replace(/\s+/g, '').toUpperCase();
        if (!validOrder(n))
            return null;
        const out = [];
        for (let i = 0; i < clean.length; i++) {
            const ch = clean[i];
            if ('.?-'.includes(ch)) {
                out.push(-1);
                continue;
            }
            const c = Rubik.FACES.indexOf(ch);
            if (c < 0)
                return null;
            if (arrows) {
                if (!/[0-3]/.test(clean[++i] ?? ''))
                    return null;
                out.push(Rubik.sticker(c, Number(clean[i])));
            }
            else
                out.push(c);
        }
        return out.length === 6 * n * n ? out : null;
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
    function parse(input, n = 3, limit = 1000) {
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
                let ch = text[i];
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
                const prefix = /^\d+/.exec(text.slice(i))?.[0];
                if (prefix) {
                    i += prefix.length;
                    ch = text[i];
                    if (!ch || !'URFDLB'.includes(ch) || prefix[0] === '0' || Number(prefix) > n)
                        return fail(start);
                }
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
                else if ('xyz'.includes(ch) || (n > 2 && 'MES'.includes(ch))) {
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
                if (prefix)
                    base = prefix + base;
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
    /** Alternate axes and include inner layers on higher orders. */
    function scrambleFor(n, rand = Math.random) {
        return randomScramble(n === 2 ? 12 : n === 3 ? 25 : n * 9, rand, n);
    }
    Rubik.scrambleFor = scrambleFor;
    function randomScramble(length = 25, rand = Math.random, n = 3) {
        const out = [];
        let axis = Math.floor(rand() * 3);
        for (let i = 0; i < length; i++) {
            axis = (axis + 1 + Math.floor(rand() * 2)) % 3;
            const face = (rand() < .5 ? 'RUF' : 'LDB')[axis];
            const width = 1 + Math.floor(rand() * Math.floor(n / 2));
            const base = width === 1 ? face : (width === 2 ? '' : String(width)) + face + 'w';
            out.push({ base, turns: (1 + Math.floor(rand() * 3)) });
        }
        return out;
    }
    Rubik.randomScramble = randomScramble;
    // ---- Validation ---------------------------------------------------------
    const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5;
    Rubik.CORNER_FACELETS = [
        [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
        [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
    ];
    Rubik.CORNER_COLORS = [
        [U, R, F], [U, F, L], [U, L, B], [U, B, R],
        [D, F, R], [D, L, F], [D, B, L], [D, R, B],
    ];
    Rubik.EDGE_FACELETS = [
        [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
        [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
    ];
    Rubik.EDGE_COLORS = [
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
    Rubik.parity = parity;
    /** Checks whether a color layout is a reachable cube state. Centers may be in any rotated orientation. */
    function validateCore(colors) {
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
        for (const fl of Rubik.CORNER_FACELETS) {
            let ori = 0;
            while (ori < 3 && s[fl[ori]] !== U && s[fl[ori]] !== D)
                ori++;
            if (ori === 3)
                return 'piece';
            const c1 = s[fl[(ori + 1) % 3]], c2 = s[fl[(ori + 2) % 3]];
            const j = Rubik.CORNER_COLORS.findIndex(cc => cc[0] === s[fl[ori]] && cc[1] === c1 && cc[2] === c2);
            if (j < 0)
                return 'piece';
            cp.push(j);
            co.push(ori);
        }
        const ep = [], eo = [];
        for (const fl of Rubik.EDGE_FACELETS) {
            const a = s[fl[0]], b = s[fl[1]];
            let j = Rubik.EDGE_COLORS.findIndex(ec => ec[0] === a && ec[1] === b);
            let o = 0;
            if (j < 0) {
                j = Rubik.EDGE_COLORS.findIndex(ec => ec[0] === b && ec[1] === a);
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
    const ORIENTATIONS = (() => {
        const seen = new Map();
        const queue = [[]];
        const rots = [{ base: 'x', turns: 1 }, { base: 'y', turns: 1 }, { base: 'z', turns: 1 }];
        while (queue.length) {
            const moves = queue.shift();
            const s = applyMoves(solved(3, true), moves);
            const id = [0, 1, 2, 3, 4, 5].map(f => s[f * 9 + 4] % 6).join('');
            if (seen.has(id))
                continue;
            seen.set(id, { sample: s, moves });
            for (const r of rots)
                queue.push([...moves, r]);
        }
        return seen;
    })();
    // Extract the 3x3 skeleton. Even orders only contribute corners, so supply
    // fictitious edges whose permutation parity matches that of the corners.
    function core(state) {
        const n = Rubik.orderOf(state), out = solved();
        for (let i = 0; i < 54; i++) {
            const row = Math.floor(i / 3) % 3, col = i % 3;
            if (!(n % 2) && (row === 1 || col === 1))
                continue;
            out[i] = state[Math.floor(i / 9) * n * n + (row * n + col) * (n - 1) / 2] % 6;
        }
        if (!(n % 2) && validateCore(out) === 'parity')
            [out[10], out[19]] = [out[19], out[10]];
        return out;
    }
    Rubik.core = core;
    function normalize(state) {
        if (Rubik.orderOf(state) % 2 === 0)
            return [];
        const sample = core(state);
        const id = Array.from({ length: 6 }, (_, f) => sample[f * 9 + 4]).join('');
        return invert(ORIENTATIONS.get(id).moves);
    }
    Rubik.normalize = normalize;
    /** A movable center is identified by its color and its offset rotated
     * back to the original face frame. Its arrow determines that rotation. */
    function homeIndex(i, value, n) {
        let row = Math.floor(i / n) % n, col = i % n;
        for (let k = 0; k < Rubik.angle(value); k++)
            [row, col] = [n - 1 - col, row];
        return value % 6 * n * n + row * n + col;
    }
    Rubik.homeIndex = homeIndex;
    const orbitCache = new Map();
    /** Each non-central wing or center has 24 possible slots under rotations.
     * For wings, keep the other sticker of the same cubie alongside the slot. */
    function orbits(n) {
        const cached = orbitCache.get(n);
        if (cached)
            return cached;
        const faces = Rubik.facelets(n), r = (n - 1) / 2;
        const rotations = Array.from('xyz', base => permutation({ base, turns: 1 }, n));
        const at = new Map();
        faces.forEach(({ pos }, i) => {
            const id = pos.join(',');
            const group = at.get(id) ?? [];
            group.push(i);
            at.set(id, group);
        });
        const seen = new Set(), result = [];
        faces.forEach(({ pos }, i) => {
            if (seen.has(i))
                return;
            const offsets = pos.map(Math.abs).filter(x => x < r).sort((a, b) => b - a);
            if (!offsets[0])
                return; // corner, central edge or fixed center
            const slots = [i], mates = [];
            seen.add(i);
            for (const index of slots) {
                if (offsets.length === 1) {
                    const mate = at.get(faces[index].pos.join(',')).find(j => j !== index);
                    mates.push(mate);
                    seen.add(mate);
                }
                for (const rot of rotations) {
                    const next = rot[index];
                    if (!seen.has(next)) {
                        seen.add(next);
                        slots.push(next);
                    }
                }
            }
            result.push({ slots, mates, offsets });
        });
        result.sort((a, b) => b.mates.length - a.mates.length);
        orbitCache.set(n, result);
        return result;
    }
    Rubik.orbits = orbits;
    /** Destination slot for each piece. Identical unmarked centers are
     * interchangeable, so prefer keeping correct stickers in place. */
    function destinations(state, orbit) {
        const { slots, mates } = orbit, n = Rubik.orderOf(state), area = n * n;
        const arrows = Rubik.directed(state);
        if (!mates.length && arrows)
            return slots.map(i => slots.indexOf(homeIndex(i, state[i], n)));
        const targets = slots.map((i, j) => Math.floor(i / area) * 6 + (mates.length ? Math.floor(mates[j] / area) : 0));
        const keys = slots.map((i, j) => (state[i] % 6) * 6 + (mates.length ? state[mates[j]] % 6 : 0));
        const dest = keys.map((v, j) => v === targets[j] ? j : -1);
        dest.forEach((d, j) => {
            if (d < 0)
                dest[j] = targets.findIndex((v, k) => v === keys[j] && !dest.includes(k));
        });
        if (!mates.length && parity(dest)) {
            const a = keys.findIndex((_, j) => dest[j] !== j);
            const b = keys.findIndex((v, j) => j !== a && v === keys[a]);
            if (b >= 0)
                [dest[a], dest[b]] = [dest[b], dest[a]];
        }
        return dest;
    }
    Rubik.destinations = destinations;
    function validate(state) {
        const n = Rubik.orderOf(state), arrows = Rubik.directed(state);
        if (!validOrder(n) || state.some(v => !Number.isInteger(v) || v < 0 || (!arrows && v > 5)))
            return 'unpainted';
        const counts = [0, 0, 0, 0, 0, 0];
        for (const v of state)
            counts[v % 6]++;
        if (counts.some(c => c !== n * n))
            return 'count';
        const problem = validateCore(core(state));
        if (problem)
            return problem;
        const aligned = applyMoves(state, normalize(state));
        const corners = core(aligned);
        const cornerParity = parity(Rubik.CORNER_FACELETS.map(fl => {
            const key = fl.map(i => corners[i]).sort().join('');
            return Rubik.CORNER_COLORS.findIndex(triple => [...triple].sort().join('') === key);
        }));
        if (arrows) {
            const faces = Rubik.facelets(n), homes = new Map();
            let sum = 0;
            for (let i = 0; i < aligned.length; i++) {
                const id = faces[i].pos.join(',');
                const origin = faces[homeIndex(i, aligned[i], n)].pos.join(',');
                if (homes.has(id) && homes.get(id) !== origin)
                    return 'direction';
                homes.set(id, origin);
                if (i % (n * n) === (n * n - 1) / 2)
                    sum += Rubik.angle(aligned[i]);
            }
            if (n % 2 && sum % 2 !== cornerParity)
                return 'direction';
        }
        const oddWings = new Set();
        for (const orbit of orbits(n)) {
            const dest = destinations(aligned, orbit);
            if (dest.includes(-1))
                return arrows && !orbit.mates.length ? 'direction' : 'piece';
            if (new Set(dest).size !== 24)
                return 'duplicate';
            if (orbit.mates.length) {
                if (parity(dest))
                    oddWings.add(orbit.offsets[0]);
            }
            else if (arrows) {
                // An outer quarter turn cycles four centers in every orbit. A slice
                // flips parity once per occurrence of its offset in this orbit.
                let expected = cornerParity;
                for (const offset of orbit.offsets)
                    if (oddWings.has(offset))
                        expected ^= 1;
                if (parity(dest) !== expected)
                    return 'parity';
            }
        }
        return null;
    }
    Rubik.validate = validate;
})(Rubik || (Rubik = {}));

// --- src/cube-solver.ts ---
"use strict";
var NxSolver;
(function (NxSolver) {
    const { applyMoves, format, invert, layerTurn, parse, permutation, destinations, parity, CORNER_FACELETS, CORNER_COLORS, EDGE_FACELETS, EDGE_COLORS, } = Rubik;
    const move = (base, turns = 1) => ({ base, turns });
    const alg3 = (text) => {
        const r = parse(text, 3);
        if (!r.ok)
            throw Error('Bad macro: ' + text);
        return r.moves;
    };
    let ready = false;
    // A and U C U' have exactly one common piece. Their commutator cycles
    // three slots. Changing the sign of U selects the mirror center orbit.
    function seedCycle(orbit, n) {
        const { slots, offsets } = orbit;
        const x = offsets[0], y = offsets[1];
        const a = layerTurn(0, x, -1, n);
        const c = y === undefined ? move('R') : layerTurn(0, y === x ? -y : y, -1, n);
        for (const u of [move('U'), move('U', 3)]) {
            const b = [u, c, ...invert([u])];
            const moves = [a, ...b, ...invert([a]), ...invert(b)];
            const perms = moves.map(m => permutation(m, n));
            const dest = slots.map(slot => slots.indexOf(perms.reduce((i, p) => p[i], slot)));
            const first = dest.findIndex((v, i) => i !== v);
            if (first >= 0)
                return { moves, first, second: dest[first], third: dest[dest[first]] };
        }
        throw Error('Missing cycle');
    }
    // Locate a short setup for any ordered triple by breadth-first search.
    // The graph has 24*23*22 vertices. Each edge is a single layer turn.
    function cyclePlanner(orbit, n, width) {
        const { slots } = orbit;
        // For corners and central edges the 24 slots are individual stickers,
        // ordered as in CORNER_FACELETS and EDGE_FACELETS. A-perm and U-perm
        // cycle three pieces without twisting them or moving the other group.
        const seed = width === 3
            ? { moves: alg3(Rubik.A_PERM), first: 0, second: 6, third: 9 }
            : width === 2
                ? { moves: alg3(Rubik.U_PERM), first: 0, second: 2, third: 4 }
                : seedCycle(orbit, n);
        const generators = [];
        const r = (n - 1) / 2;
        for (const offset of new Set([r, ...orbit.offsets])) {
            for (const layer of new Set([offset, -offset])) {
                for (const axis of [0, 1, 2]) {
                    const base = layerTurn(axis, layer, 1, n).base;
                    for (const turns of [1, 2, 3]) {
                        const m = move(base, turns);
                        const p = permutation(m, n);
                        generators.push({ move: m, dest: slots.map(s => slots.indexOf(p[s])) });
                    }
                }
            }
        }
        const id = (a, b, c) => (a * 24 + b) * 24 + c;
        const root = id(seed.first, seed.second, seed.third);
        const prev = new Int16Array(24 ** 3).fill(-1), via = new Uint8Array(prev.length);
        const frontier = [root];
        prev[root] = root;
        let head = 0;
        return (a, b, c) => {
            const goal = id(a, b, c);
            while (prev[goal] === -1 && head < frontier.length) {
                const here = frontier[head++];
                const x = Math.floor(here / 576), y = Math.floor(here / 24) % 24, z = here % 24;
                for (let k = 0; k < generators.length; k++) {
                    const p = generators[k].dest;
                    const next = id(p[x], p[y], p[z]);
                    if (prev[next] !== -1)
                        continue;
                    prev[next] = here;
                    via[next] = k;
                    frontier.push(next);
                }
            }
            if (prev[goal] === -1)
                throw Error('Unreachable cycle');
            const setup = [];
            for (let i = goal; i !== root; i = prev[i])
                setup.push(generators[via[i]].move);
            setup.reverse();
            return [...invert(setup), ...seed.moves, ...setup];
        };
    }
    function pieceParity(dest, width) {
        return parity(dest.filter((_, i) => i % width === 0).map(v => Math.floor(v / width)));
    }
    // Each move cycles three oriented stickers, carrying their other stickers
    // in the same cyclic order. Wings and centers need just one slot per piece.
    function* cycles(orbit, n, dest, width = 1) {
        const piece = (i) => Math.floor(i / width);
        const shift = (i, d) => piece(i) * width + (i + d + width) % width;
        if (pieceParity(dest, width))
            throw Error('Invalid permutation parity');
        let plan;
        function cycle(a, b, c) {
            plan ??= cyclePlanner(orbit, n, width);
            const moves = plan(a, b, c);
            for (let j = 0; j < width; j++) {
                const x = shift(a, j), y = shift(b, j), z = shift(c, j);
                [dest[x], dest[y], dest[z]] = [dest[z], dest[x], dest[y]];
            }
            return moves;
        }
        for (;;) {
            const a = dest.findIndex((v, i) => piece(v) !== piece(i));
            if (a < 0)
                break;
            const b = dest[a];
            // For a swap, borrow a piece from another misplaced cycle.
            const c = piece(dest[b]) !== piece(a) ? dest[b] :
                dest.findIndex((v, i) => piece(v) !== piece(i) && piece(i) !== piece(a) && piece(i) !== piece(b));
            yield cycle(a, b, c);
        }
        // Two opposite cycles with one shifted target twist a and b by
        // opposite amounts. The third piece returns to its original pose.
        for (;;) {
            const a = dest.findIndex((v, i) => i !== v);
            if (a < 0)
                break;
            const b = dest.findIndex((v, i) => i !== v && piece(i) !== piece(a));
            if (b < 0)
                throw Error('Unpaired orientation');
            const c = dest.findIndex((_, i) => piece(i) !== piece(a) && piece(i) !== piece(b));
            const target = shift(b, a - dest[a]);
            yield cycle(a, b, c);
            yield cycle(a, c, target);
        }
    }
    function solveOrbit(orbit, n, dest) {
        return Array.from(cycles(orbit, n, dest)).flat();
    }
    /** Restore the six fixed center arrows with sequences that leave the
     * 3x3 skeleton intact. Odd quarter-turns always occur in pairs. */
    function fixedCenters(state, n) {
        const angles = Array.from({ length: 6 }, (_, f) => Rubik.angle(state[f * n * n + (n * n - 1) / 2]));
        const sequences = [];
        const face = (i) => Rubik.FACES[i];
        function pair(a, b) {
            // Rotate the U,R,F frame so its U and F coincide with a and b.
            const triples = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
            const middle = triples.flatMap(t => [t, t.slice(1) + t[0], t[2] + t.slice(0, 2)])
                .find(t => t[0] === face(a) && t[2] === face(b))[1];
            const out = [];
            for (let j = 0; j < 7; j++)
                out.push(move(face(a)), move(middle), move(face(b)), move(middle, 3));
            sequences.push(out);
            angles[a] = (angles[a] + 3) % 4;
            angles[b] = (angles[b] + 3) % 4;
        }
        const odd = angles.map((_, i) => i).filter(i => angles[i] % 2);
        for (let i = 0; i < odd.length; i += 2) {
            const a = odd[i], b = odd[i + 1];
            if (Math.abs(a - b) !== 3)
                pair(a, b);
            else {
                const side = (a + 1) % 3;
                pair(a, side);
                pair(side, b);
            }
        }
        angles.forEach((v, i) => {
            if (v !== 2)
                return;
            const a = face(i), b = (i + 1) % 3;
            const out = [];
            for (let j = 0; j < 2; j++)
                out.push(move(a), move(face(b)), move(face(b + 3)), move(a, 2), move(face(b), 3), move(face(b + 3), 3));
            sequences.push(out);
        });
        return sequences;
    }
    function solve(input) {
        const problem = Rubik.validate(input);
        if (problem)
            throw Error(problem);
        if (Rubik.isSolved(input))
            return [];
        const n = Rubik.orderOf(input), result = [];
        let state = input;
        function commit(moves) {
            state = applyMoves(state, moves);
            result.push(...moves);
        }
        commit(Rubik.normalize(state));
        const skeleton = Rubik.core(state);
        if (!Rubik.isSolved(skeleton)) {
            if (!ready) {
                Cube.initSolver();
                ready = true;
            }
            const alg = parse(Cube.fromString(Rubik.toFaceletString(skeleton)).solve());
            if (!alg.ok)
                throw Error('3x3 solver');
            commit(alg.moves);
        }
        if (n % 2 && Rubik.directed(state))
            commit(fixedCenters(state, n).flat());
        for (const orbit of Rubik.orbits(n)) {
            let dest = destinations(state, orbit);
            if (orbit.mates.length && parity(dest)) {
                commit([layerTurn(0, orbit.offsets[0], 1, n)]);
                dest = destinations(state, orbit);
            }
            commit(solveOrbit(orbit, n, dest));
        }
        if (!Rubik.isSolved(state))
            throw Error('Unsolved state');
        return Rubik.simplify(result);
    }
    NxSolver.solve = solve;
    // ---- Direct piece-by-piece formulas (N = 2..17) -------------------------
    // Scale only the addresses of the corner and central edge stickers to
    // this order. Even cubes have no central edges. No virtual edges are made.
    function orientedOrbit(n, width) {
        const slots = (width === 3 ? CORNER_FACELETS : EDGE_FACELETS).flat().map(i => {
            const face = Math.floor(i / 9), row = Math.floor(i / 3) % 3, col = i % 3;
            return face * n * n + (row * n + col) * (n - 1) / 2;
        });
        return { slots, offsets: [], mates: [] };
    }
    function orientedTargets(state, orbit, width) {
        const area = state.length / 6;
        // The color and its clockwise neighbor identify a sticker uniquely.
        const keys = (color) => orbit.slots.map((slot, i) => {
            const neighbor = i % width === width - 1 ? i + 1 - width : i + 1;
            return color(slot) * 6 + color(orbit.slots[neighbor]);
        });
        const home = keys(i => Math.floor(i / area));
        return keys(i => state[i] % 6).map(k => home.indexOf(k));
    }
    function solveFormula(input) {
        const problem = Rubik.validate(input);
        if (problem)
            throw Error(problem);
        const moves = [], stages = [];
        if (Rubik.isSolved(input))
            return { moves, stages };
        const n = Rubik.orderOf(input);
        let state = input;
        function play(phase, sequence) {
            const clean = Rubik.simplify(sequence);
            if (!clean.length)
                return;
            stages.push({ phase, formula: format(clean), start: moves.length, count: clean.length });
            moves.push(...clean);
            state = applyMoves(state, clean);
        }
        play('orient', Rubik.normalize(state));
        const corners = orientedOrbit(n, 3);
        let dest = orientedTargets(state, corners, 3);
        if (pieceParity(dest, 3)) {
            // A face turn changes both corner and central edge parity. Prefer
            // the one leaving the most corner stickers in their home positions.
            let best = move('U'), score = -1;
            for (const face of Rubik.FACES)
                for (const turns of [1, 3]) {
                    const candidate = move(face, turns), perm = permutation(candidate, n);
                    const count = dest.filter((d, i) => perm[corners.slots[i]] === corners.slots[d]).length;
                    if (count > score) {
                        best = candidate;
                        score = count;
                    }
                }
            play('directParity', [best]);
            dest = orientedTargets(state, corners, 3);
        }
        for (const seq of cycles(corners, n, dest, 3))
            play('directCorners', seq);
        if (n % 2) {
            const edges = orientedOrbit(n, 2);
            for (const seq of cycles(edges, n, orientedTargets(state, edges, 2), 2))
                play('directMidges', seq);
            if (Rubik.directed(state)) {
                for (const seq of fixedCenters(state, n))
                    play('arrowCenters', seq);
            }
        }
        // Place wings at their final coordinates, never pairing them into
        // composite edges. Slice parity must be resolved before moving centers.
        for (const orbit of Rubik.orbits(n)) {
            const wing = orbit.mates.length > 0;
            let targets = destinations(state, orbit);
            if (wing && parity(targets)) {
                play('directWingParity', [layerTurn(0, orbit.offsets[0], 1, n)]);
                targets = destinations(state, orbit);
            }
            for (const seq of cycles(orbit, n, targets))
                play(wing ? 'directWings' : 'directCenters', seq);
        }
        if (!Rubik.isSolved(state))
            throw Error('Unsolved direct formula state');
        return { moves, stages };
    }
    NxSolver.solveFormula = solveFormula;
    function compileMacros(list) {
        return list.map(moves => {
            let cur = Array.from({ length: 54 }, (_, i) => i);
            for (const m of moves) {
                const p = permutation(m, 3), next = new Array(54);
                for (let i = 0; i < 54; i++)
                    next[p[i]] = cur[i];
                cur = next;
            }
            return { moves, perm: Uint8Array.from(cur) };
        });
    }
    function macroBfs(start, keyOf, isGoal, macros) {
        if (isGoal(start))
            return [];
        const seen = new Set([keyOf(start)]);
        const states = [start];
        const prev = [-1], via = [-1];
        for (let head = 0; head < states.length; head++) {
            const cur = states[head];
            for (let k = 0; k < macros.length; k++) {
                const p = macros[k].perm;
                const next = Array.from(p, src => cur[src]);
                const key = keyOf(next);
                if (seen.has(key))
                    continue;
                if (isGoal(next)) {
                    const seq = [macros[k].moves];
                    for (let at = head; at > 0; at = prev[at])
                        seq.push(macros[via[at]].moves);
                    seq.reverse();
                    return seq.flat();
                }
                seen.add(key);
                states.push(next);
                prev.push(head);
                via.push(k);
            }
        }
        throw Error('Unreachable formula stage');
    }
    function composite3x3(state) {
        const n = Rubik.orderOf(state);
        if (n === 2)
            return Rubik.core(state);
        const mid = Math.floor(n / 2), out = new Array(54);
        for (let f = 0; f < 6; f++) {
            for (let r = 0; r < 3; r++) {
                const row = r === 0 ? 0 : r === 2 ? n - 1 : mid;
                for (let c = 0; c < 3; c++) {
                    const col = c === 0 ? 0 : c === 2 ? n - 1 : mid;
                    out[f * 9 + r * 3 + c] = state[f * n * n + row * n + col] % 6;
                }
            }
        }
        return out;
    }
    function cornerLoc(s, piece) {
        const cc = CORNER_COLORS[piece];
        for (let slot = 0; slot < 8; slot++) {
            const fl = CORNER_FACELETS[slot];
            for (let ori = 0; ori < 3; ori++) {
                if (s[fl[ori]] === cc[0] && s[fl[(ori + 1) % 3]] === cc[1] && s[fl[(ori + 2) % 3]] === cc[2]) {
                    return slot * 3 + ori;
                }
            }
        }
        throw Error('Missing corner');
    }
    function edgeLoc(s, piece) {
        const ec = EDGE_COLORS[piece];
        for (let slot = 0; slot < 12; slot++) {
            const fl = EDGE_FACELETS[slot];
            if (s[fl[0]] === ec[0] && s[fl[1]] === ec[1])
                return slot * 2;
            if (s[fl[0]] === ec[1] && s[fl[1]] === ec[0])
                return slot * 2 + 1;
        }
        throw Error('Missing edge');
    }
    function ollParityMoves(offset, n) {
        const d = (n + 1) / 2 - offset;
        const alg = `${d}R2 B2 U2 ${d}L U2 ${d}R' U2 ${d}R U2 F2 ${d}R F2 ${d}L' B2 ${d}R2`;
        const parsed = parse(alg, n);
        if (!parsed.ok)
            throw Error('Bad OLL parity');
        return parsed.moves;
    }
    function pllParityMoves(n) {
        const k = n / 2;
        const h = [];
        for (let d = 2; d <= k; d++)
            h.push(move(d + 'R', 2));
        const w = move((k === 2 ? '' : String(k)) + 'Uw', 2);
        return [...h, move('U', 2), ...h, w, ...h, w, move('U', 2)];
    }
    function solveReduction(input) {
        const problem = Rubik.validate(input);
        if (problem)
            throw Error(problem);
        if (Rubik.isSolved(input))
            return { moves: [], stages: [] };
        const n = Rubik.orderOf(input), arrows = Rubik.directed(input);
        let state = input;
        const allMoves = [];
        const stages = [];
        function pushStage(phase, formula, rawMoves) {
            const clean = Rubik.simplify(rawMoves);
            if (!clean.length)
                return;
            state = applyMoves(state, clean);
            const prev = stages[stages.length - 1];
            if (prev && prev.phase === phase && prev.formula === formula) {
                const merged = Rubik.simplify([...allMoves.slice(prev.start), ...clean]);
                allMoves.length = prev.start;
                allMoves.push(...merged);
                if (merged.length)
                    stages[stages.length - 1] = { phase, formula, start: prev.start, count: merged.length };
                else
                    stages.pop();
                return;
            }
            stages.push({ phase, formula, start: allMoves.length, count: clean.length });
            allMoves.push(...clean);
        }
        // 0. Align fixed centers on odd cubes, or reference DBL corner on 2x2.
        if (n % 2 === 1) {
            pushStage('orient', 'xyz', Rubik.normalize(state));
        }
        else if (n === 2) {
            const rots = compileMacros(['x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2'].map(alg3));
            const align = macroBfs(composite3x3(state), s => String(cornerLoc(s, 6)), s => cornerLoc(s, 6) === 6 * 3, rots);
            pushStage('orient', 'xyz', align);
        }
        // 1. Reduction Stage 1 (N >= 4): Solve 6-face center colors via universal center commutator.
        if (n >= 4) {
            const allOrbits = Rubik.orbits(n);
            const centerOrbits = allOrbits.filter(o => !o.mates.length);
            const wingOrbits = allOrbits.filter(o => o.mates.length > 0);
            for (const orbit of centerOrbits) {
                const plain = state.map(v => v % 6);
                const dest = destinations(plain, orbit);
                pushStage('centers', 'centerComm', solveOrbit(orbit, n, dest));
            }
            // 2. Reduction Stage 2 (N >= 4): Pair 12 composite edges (+ OLL wing parity if odd slice parity).
            const area = n * n;
            const edgeFaces = EDGE_FACELETS.map(fl => [Math.floor(fl[0] / 9), Math.floor(fl[1] / 9)]);
            const want0 = new Array(12), want1 = new Array(12);
            if (n % 2 === 1) {
                const skel = Rubik.core(state);
                EDGE_FACELETS.forEach((fl, e) => {
                    want0[e] = skel[fl[0]] % 6;
                    want1[e] = skel[fl[1]] % 6;
                });
            }
            else {
                const w0 = wingOrbits[0];
                const ep = new Array(12).fill(-1), eo = new Array(12).fill(0);
                const used = new Array(12).fill(false);
                for (let e = 0; e < 12; e++) {
                    const [f0, f1] = edgeFaces[e];
                    const k = w0.slots.findIndex((sIdx, idx) => Math.floor(sIdx / area) === f0 && Math.floor(w0.mates[idx] / area) === f1);
                    const c0 = state[w0.slots[k]] % 6, c1 = state[w0.mates[k]] % 6;
                    let j = EDGE_COLORS.findIndex(ec => ec[0] === c0 && ec[1] === c1), ori = 0;
                    if (j < 0) {
                        j = EDGE_COLORS.findIndex(ec => ec[0] === c1 && ec[1] === c0);
                        ori = 1;
                    }
                    if (j >= 0 && !used[j]) {
                        ep[e] = j;
                        eo[e] = ori;
                        used[j] = true;
                    }
                }
                for (let e = 0; e < 12; e++) {
                    if (ep[e] < 0) {
                        const j = used.findIndex(u => !u);
                        ep[e] = j;
                        eo[e] = 0;
                        used[j] = true;
                    }
                }
                if (eo.reduce((a, b) => a + b, 0) % 2 !== 0)
                    eo[11] ^= 1;
                for (let e = 0; e < 12; e++) {
                    const ec = EDGE_COLORS[ep[e]];
                    want0[e] = eo[e] ? ec[1] : ec[0];
                    want1[e] = eo[e] ? ec[0] : ec[1];
                }
            }
            function wingDest(orbit) {
                const targetKeys = orbit.slots.map((sIdx, k) => {
                    const fa = Math.floor(sIdx / area), fb = Math.floor(orbit.mates[k] / area);
                    const e = edgeFaces.findIndex(([f0, f1]) => (f0 === fa && f1 === fb) || (f0 === fb && f1 === fa));
                    const [f0] = edgeFaces[e];
                    const ca = f0 === fa ? want0[e] : want1[e];
                    const cb = f0 === fa ? want1[e] : want0[e];
                    return ca * 6 + cb;
                });
                const curKeys = orbit.slots.map((sIdx, k) => (state[sIdx] % 6) * 6 + (state[orbit.mates[k]] % 6));
                return curKeys.map(key => targetKeys.indexOf(key));
            }
            for (const orbit of wingOrbits) {
                let dest = wingDest(orbit);
                if (parity(dest)) {
                    pushStage('ollParity', 'ollParityAlg', ollParityMoves(orbit.offsets[0], n));
                    dest = wingDest(orbit);
                }
                pushStage('edges', 'edgeComm', solveOrbit(orbit, n, dest));
            }
        }
        // 3. Layer-by-Layer 3x3 / 2x2 Universal Formulas Stage.
        const uTurns = ['U', 'U2', "U'"].map(alg3);
        // 3a. Bottom Cross (N >= 3)
        if (n >= 3) {
            const outer18 = compileMacros(['U', 'R', 'F', 'D', 'L', 'B'].flatMap(b => [move(b, 1), move(b, 2), move(b, 3)]).map(m => [m]));
            const crossOrder = [5, 4, 7, 6];
            for (let k = 0; k < 4; k++) {
                const active = crossOrder.slice(0, k + 1);
                const stepMoves = macroBfs(composite3x3(state), s => active.map(p => edgeLoc(s, p)).join(','), s => active.every(p => edgeLoc(s, p) === p * 2), outer18);
                pushStage('cross', 'crossAlg', stepMoves);
            }
        }
        // 3b. First-Layer Corners via Sexy Move (R U R' U')
        {
            const pillars = {
                4: { sexy: alg3("R U R' U'"), rev: alg3("U R U' R'") },
                5: { sexy: alg3("F U F' U'"), rev: alg3("U F U' F'") },
                6: { sexy: alg3("L U L' U'"), rev: alg3("U L U' L'") },
                7: { sexy: alg3("B U B' U'"), rev: alg3("U B U' B'") },
            };
            for (const cIdx of [6, 4, 5, 7]) {
                let s3 = composite3x3(state);
                const loc = cornerLoc(s3, cIdx);
                if (loc === cIdx * 3)
                    continue;
                const slot = Math.floor(loc / 3);
                if (slot >= 4 && slot !== cIdx) {
                    pushStage('f2lCorners', 'sexyMove', pillars[slot].sexy);
                    s3 = composite3x3(state);
                }
                const macros = compileMacros([...uTurns, pillars[cIdx].sexy, pillars[cIdx].rev]);
                const insert = macroBfs(s3, s => String(cornerLoc(s, cIdx)), s => cornerLoc(s, cIdx) === cIdx * 3, macros);
                pushStage('f2lCorners', 'sexyMove', insert);
            }
        }
        // 3c. Middle-Layer Edges via Left/Right Edge Insert (U R U' R' U' F' U F)
        if (n >= 3) {
            const midAlgs = {
                8: { right: alg3("U R U' R' U' F' U F"), left: alg3("U' F' U F U R U' R'") },
                11: { right: alg3("U B U' B' U' R' U R"), left: alg3("U' R' U R U B U' B'") },
                10: { right: alg3("U L U' L' U' B' U B"), left: alg3("U' B' U B U L U' L'") },
                9: { right: alg3("U F U' F' U' L' U L"), left: alg3("U' L' U L U F U' F'") },
            };
            for (const eIdx of [8, 11, 10, 9]) {
                let s3 = composite3x3(state);
                const loc = edgeLoc(s3, eIdx);
                if (loc === eIdx * 2)
                    continue;
                const slot = Math.floor(loc / 2);
                if (slot >= 8 && slot !== eIdx) {
                    pushStage('middleEdges', 'midEdgeAlg', midAlgs[slot].right);
                    s3 = composite3x3(state);
                }
                const macros = compileMacros([...uTurns, midAlgs[eIdx].right, midAlgs[eIdx].left]);
                const insert = macroBfs(s3, s => String(edgeLoc(s, eIdx)), s => edgeLoc(s, eIdx) === eIdx * 2, macros);
                pushStage('middleEdges', 'midEdgeAlg', insert);
            }
        }
        // 3d. Top Cross via F R U R' U' F'
        if (n >= 3) {
            const topCrossMacros = compileMacros([
                ...uTurns,
                alg3("F R U R' U' F'"),
                alg3("F U R U' R' F'"),
            ]);
            const orientEdges = macroBfs(composite3x3(state), s => `${+(s[1] === 0)}${+(s[3] === 0)}${+(s[5] === 0)}${+(s[7] === 0)}`, s => s[1] === 0 && s[3] === 0 && s[5] === 0 && s[7] === 0, topCrossMacros);
            pushStage('topCross', 'topCrossAlg', orientEdges);
        }
        // 3e. Top Corner Orientation via Sune (R U R' U R U2 R')
        {
            const suneMacros = compileMacros([
                ...uTurns,
                alg3("R U R' U R U2 R'"),
                alg3("R U2 R' U' R U' R'"),
            ]);
            const uCorners = [0, 1, 2, 3];
            const orientCorners = macroBfs(composite3x3(state), s => uCorners.map(slot => CORNER_FACELETS[slot].findIndex(i => s[i] === 0)).join(','), s => s[0] === 0 && s[2] === 0 && s[6] === 0 && s[8] === 0, suneMacros);
            pushStage('topCornersOrient', 'suneAlg', orientCorners);
        }
        // 3f. Top Corner Permutation via T-Perm (R U R' U' R' F R2 U' R' U' R U R' F')
        {
            const tPermMacros = compileMacros([
                ...uTurns,
                alg3("R U R' U' R' F R2 U' R' U' R U R' F'"),
            ]);
            const permCorners = macroBfs(composite3x3(state), s => [0, 1, 2, 3].map(p => cornerLoc(s, p)).join(','), s => [0, 1, 2, 3].every(p => cornerLoc(s, p) === p * 3), tPermMacros);
            pushStage('topCornersPerm', 'tPermAlg', permCorners);
        }
        // 3g. Even-cube PLL Parity + Top Edge Permutation via Ua/Ub 3-edge cycle
        if (n >= 3) {
            let s3 = composite3x3(state);
            const uEdgePerm = [0, 1, 2, 3].map(p => Math.floor(edgeLoc(s3, p) / 2));
            if (parity(uEdgePerm)) {
                if (n % 2 !== 0)
                    throw Error('Unexpected odd edge parity');
                pushStage('pllParity', 'pllParityAlg', pllParityMoves(n));
                s3 = composite3x3(state);
            }
            const uPermMacros = compileMacros([
                ...uTurns,
                alg3(Rubik.U_PERM),
                alg3("R U' R U R U R U' R' U' R2"),
            ]);
            const permEdges = macroBfs(s3, s => `${cornerLoc(s, 0)}|${[0, 1, 2, 3].map(p => edgeLoc(s, p)).join(',')}`, s => cornerLoc(s, 0) === 0 && [0, 1, 2, 3].every(p => edgeLoc(s, p) === p * 2), uPermMacros);
            pushStage('topEdgesPerm', 'uPermAlg', permEdges);
        }
        // 4. Arrow Mode Post-Alignment (Fixed center arrow twists & same-face center slots)
        if (arrows && !Rubik.isSolved(state)) {
            if (n % 2 === 1) {
                pushStage('arrowCenters', 'centerTwistAlg', fixedCenters(state, n).flat());
            }
            if (n >= 4) {
                for (const orbit of Rubik.orbits(n)) {
                    if (orbit.mates.length)
                        continue;
                    const dest = destinations(state, orbit);
                    pushStage('arrowCenters', 'centerComm', solveOrbit(orbit, n, dest));
                }
            }
        }
        if (!Rubik.isSolved(state))
            throw Error('Unsolved formula state');
        return { moves: allMoves, stages };
    }
    NxSolver.solveReduction = solveReduction;
    function install() {
        self.onmessage = ({ data }) => {
            try {
                if (data.puzzle) {
                    const puzzle = data.puzzle;
                    const moves = TwistySolver.solve(puzzle, data.state);
                    self.postMessage({ id: data.id, ok: true, solution: Twisty.PUZZLES[puzzle].format(moves) });
                }
                else if (data.method === 'reduction' || data.method === 'formula') {
                    const solver = data.method === 'reduction' ? solveReduction : solveFormula;
                    const { moves, stages } = solver(data.state);
                    self.postMessage({ id: data.id, ok: true, solution: format(moves), stages });
                }
                else {
                    self.postMessage({ id: data.id, ok: true, solution: format(solve(data.state)), stages: [] });
                }
            }
            catch (err) {
                self.postMessage({ id: data.id, ok: false, error: String(err) });
            }
        };
    }
    NxSolver.install = install;
})(NxSolver || (NxSolver = {}));

// --- src/twisty.ts ---
"use strict";
// Models, 3D convex polyhedron clipper, and notation parsers for twisty puzzles:
// Pyraminx (金字塔), Mastermorphix (三阶粽子), Skewb (斜转), and Square-1 (SQ-1).
var Twisty;
(function (Twisty) {
    // ---- Vector & Quaternion math -------------------------------------------
    Twisty.vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    Twisty.vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    Twisty.vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
    Twisty.vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    Twisty.vCross = (a, b) => [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ];
    Twisty.vLen = (a) => Math.hypot(a[0], a[1], a[2]);
    function vNorm(a) {
        const l = Twisty.vLen(a) || 1;
        return [a[0] / l, a[1] / l, a[2] / l];
    }
    Twisty.vNorm = vNorm;
    Twisty.Q_ID = [0, 0, 0, 1];
    function qFromAxisAngle(axis, rad) {
        const u = vNorm(axis), h = rad / 2, s = Math.sin(h);
        return [u[0] * s, u[1] * s, u[2] * s, Math.cos(h)];
    }
    Twisty.qFromAxisAngle = qFromAxisAngle;
    function qMul(a, b) {
        return [
            a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
            a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
            a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
            a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
        ];
    }
    Twisty.qMul = qMul;
    function qRot(q, v) {
        const qv = [q[0], q[1], q[2]];
        const t = Twisty.vScale(Twisty.vCross(qv, v), 2);
        return Twisty.vAdd(Twisty.vAdd(v, Twisty.vScale(t, q[3])), Twisty.vCross(qv, t));
    }
    Twisty.qRot = qRot;
    function clipPolygonHalfSpace(verts, normal, limit) {
        const out = [];
        const eps = 1e-7;
        const n = verts.length;
        for (let i = 0; i < n; i++) {
            const a = verts[i], b = verts[(i + 1) % n];
            const da = Twisty.vDot(normal, a) - limit;
            const db = Twisty.vDot(normal, b) - limit;
            if (da <= eps)
                out.push(a);
            if ((da < -eps && db > eps) || (da > eps && db < -eps)) {
                const t = da / (da - db);
                out.push(Twisty.vAdd(a, Twisty.vScale(Twisty.vSub(b, a), t)));
            }
        }
        // Deduplicate near-coincident consecutive vertices
        const clean = [];
        for (const p of out) {
            const prev = clean[clean.length - 1];
            if (!prev || Twisty.vLen(Twisty.vSub(p, prev)) > 1e-5)
                clean.push(p);
        }
        if (clean.length > 1 && Twisty.vLen(Twisty.vSub(clean[0], clean[clean.length - 1])) <= 1e-5)
            clean.pop();
        return clean;
    }
    /** Clips a convex polyhedron against `dot(normal, p) <= limit` and caps the cut plane. */
    function clipPolyhedron(faces, normal, limit) {
        const uNorm = vNorm(normal);
        const nextFaces = [];
        const capPts = [];
        const eps = 1e-4;
        for (const f of faces) {
            const clipped = clipPolygonHalfSpace(f.verts, uNorm, limit);
            if (clipped.length >= 3) {
                nextFaces.push({ verts: clipped, normal: f.normal, tag: f.tag });
                for (const p of clipped) {
                    if (Math.abs(Twisty.vDot(uNorm, p) - limit) <= eps) {
                        if (!capPts.some(q => Twisty.vLen(Twisty.vSub(p, q)) <= 1e-4))
                            capPts.push(p);
                    }
                }
            }
        }
        if (nextFaces.length < 3)
            return [];
        if (capPts.length >= 3) {
            let cx = 0, cy = 0, cz = 0;
            for (const p of capPts) {
                cx += p[0];
                cy += p[1];
                cz += p[2];
            }
            const center = [cx / capPts.length, cy / capPts.length, cz / capPts.length];
            const ref = Math.abs(uNorm[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
            const bx = vNorm(Twisty.vCross(ref, uNorm));
            const by = Twisty.vCross(uNorm, bx);
            const sorted = capPts.slice().sort((a, b) => {
                const da = Twisty.vSub(a, center), db = Twisty.vSub(b, center);
                return Math.atan2(Twisty.vDot(da, by), Twisty.vDot(da, bx)) - Math.atan2(Twisty.vDot(db, by), Twisty.vDot(db, bx));
            });
            nextFaces.push({ verts: sorted, normal: uNorm, tag: -1 });
        }
        return nextFaces.length >= 4 ? nextFaces : [];
    }
    Twisty.clipPolyhedron = clipPolyhedron;
    function polyCentroid(faces) {
        const uniq = [];
        for (const f of faces) {
            for (const p of f.verts) {
                if (!uniq.some(q => Twisty.vLen(Twisty.vSub(p, q)) < 1e-4))
                    uniq.push(p);
            }
        }
        if (!uniq.length)
            return [0, 0, 0];
        let sx = 0, sy = 0, sz = 0;
        for (const p of uniq) {
            sx += p[0];
            sy += p[1];
            sz += p[2];
        }
        return [sx / uniq.length, sy / uniq.length, sz / uniq.length];
    }
    Twisty.polyCentroid = polyCentroid;
    function polyArea(verts) {
        if (verts.length < 3)
            return 0;
        const o = verts[0];
        let area = 0;
        for (let i = 1; i + 1 < verts.length; i++) {
            area += 0.5 * Twisty.vLen(Twisty.vCross(Twisty.vSub(verts[i], o), Twisty.vSub(verts[i + 1], o)));
        }
        return area;
    }
    Twisty.polyArea = polyArea;
    function buildPieceSpec(id, faces, inset = 0.048, lift = 0.005) {
        if (faces.length < 4)
            return null;
        const totalArea = faces.reduce((acc, f) => acc + polyArea(f.verts), 0);
        if (totalArea < 1e-3)
            return null;
        const homeCenter = polyCentroid(faces);
        const stickers = [];
        for (const f of faces) {
            if (f.tag < 0)
                continue;
            let poly = f.verts.slice();
            const m = f.verts.length;
            for (let i = 0; i < m && poly.length >= 3; i++) {
                const a = f.verts[i], b = f.verts[(i + 1) % m];
                const inward = vNorm(Twisty.vCross(f.normal, Twisty.vSub(b, a)));
                const outEdge = Twisty.vScale(inward, -1);
                poly = clipPolygonHalfSpace(poly, outEdge, Twisty.vDot(outEdge, a) - inset);
            }
            if (poly.length >= 3 && polyArea(poly) > 4e-4) {
                const lifted = poly.map(p => Twisty.vAdd(p, Twisty.vScale(f.normal, lift)));
                let sx = 0, sy = 0, sz = 0;
                for (const p of lifted) {
                    sx += p[0];
                    sy += p[1];
                    sz += p[2];
                }
                stickers.push({
                    verts: lifted,
                    normal: f.normal,
                    color: f.tag,
                    center: [sx / lifted.length, sy / lifted.length, sz / lifted.length],
                });
            }
        }
        return { id, body: faces, stickers, homeCenter };
    }
    Twisty.buildPieceSpec = buildPieceSpec;
    function makeCubeSolid(s) {
        return [
            { normal: [0, 1, 0], tag: 0, verts: [[-s, s, -s], [-s, s, s], [s, s, s], [s, s, -s]] }, // U
            { normal: [1, 0, 0], tag: 1, verts: [[s, s, s], [s, -s, s], [s, -s, -s], [s, s, -s]] }, // R
            { normal: [0, 0, 1], tag: 2, verts: [[-s, s, s], [-s, -s, s], [s, -s, s], [s, s, s]] }, // F
            { normal: [0, -1, 0], tag: 3, verts: [[-s, -s, s], [-s, -s, -s], [s, -s, -s], [s, -s, s]] }, // D
            { normal: [-1, 0, 0], tag: 4, verts: [[-s, s, -s], [-s, -s, -s], [-s, -s, s], [-s, s, s]] }, // L
            { normal: [0, 0, -1], tag: 5, verts: [[s, s, -s], [s, -s, -s], [-s, -s, -s], [-s, s, -s]] }, // B
        ];
    }
    Twisty.makeCubeSolid = makeCubeSolid;
    function makeTetraSolid(verts) {
        const faces = [];
        for (let i = 0; i < 4; i++) {
            const opp = verts[i];
            const tri = verts.filter((_, j) => j !== i);
            let [a, b, c] = [tri[0], tri[1], tri[2]];
            let n = vNorm(Twisty.vCross(Twisty.vSub(b, a), Twisty.vSub(c, a)));
            if (Twisty.vDot(n, Twisty.vSub(a, opp)) < 0) {
                [b, c] = [c, b];
                n = Twisty.vScale(n, -1);
            }
            faces.push({ verts: [a, b, c], normal: n, tag: i });
        }
        return faces;
    }
    Twisty.makeTetraSolid = makeTetraSolid;
    function buildRotGroup(generators) {
        const quats = [Twisty.Q_ID];
        const same = (a, b) => Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]) > 0.999;
        const find = (q) => quats.findIndex(p => same(p, q));
        for (let head = 0; head < quats.length; head++) {
            const cur = quats[head];
            for (const g of generators) {
                const next = qMul(g, cur);
                if (find(next) < 0)
                    quats.push(next);
            }
        }
        const size = quats.length;
        const mul = Array.from({ length: size }, (_, i) => Array.from({ length: size }, (__, j) => {
            const idx = find(qMul(quats[i], quats[j]));
            if (idx < 0)
                throw Error('Group not closed');
            return idx;
        }));
        const inv = Array.from({ length: size }, (_, i) => mul[i].indexOf(0));
        return { quats, mul, inv, find };
    }
    Twisty.PYRA_VERTS = [
        [0, 1, 0], // 0: U (top)
        [-Math.sqrt(6) / 3, -1 / 3, Math.sqrt(2) / 3], // 1: L (front-left)
        [Math.sqrt(6) / 3, -1 / 3, Math.sqrt(2) / 3], // 2: R (front-right)
        [0, -1 / 3, -2 * Math.sqrt(2) / 3], // 3: B (back)
    ];
    Twisty.TET_GROUP = buildRotGroup(Twisty.PYRA_VERTS.map(v => qFromAxisAngle(v, -2 * Math.PI / 3)));
    Twisty.CUBE_GROUP = buildRotGroup([
        qFromAxisAngle([1, 0, 0], Math.PI / 2),
        qFromAxisAngle([0, 1, 0], Math.PI / 2),
        qFromAxisAngle([0, 0, 1], Math.PI / 2),
    ]);
    function polyhedralSolved(pieces, group, state, faceCount) {
        const faceColor = new Map();
        for (let i = 0; i < pieces.length; i++) {
            const q = group.quats[state[i]];
            for (const st of pieces[i].stickers) {
                const wn = qRot(q, st.normal);
                const key = `${Math.round(wn[0] * 50)},${Math.round(wn[1] * 50)},${Math.round(wn[2] * 50)}`;
                const prev = faceColor.get(key);
                if (prev === undefined)
                    faceColor.set(key, st.color);
                else if (prev !== st.color)
                    return false;
            }
        }
        return faceColor.size === faceCount;
    }
    /** Validate the entire sequence before committing anything, including each slash. */
    function tryMoves(puzzle, state, moves) {
        for (const move of moves) {
            if (!puzzle.canApply(state, move))
                return null;
            state = puzzle.applyMove(state, move);
        }
        return state;
    }
    Twisty.tryMoves = tryMoves;
    function makePolyAdapter(config) {
        const { id, colors, cameraDist, faceCount, group, pieces, turnDefs, quickMoves, orderMod } = config;
        const byToken = new Map(turnDefs.map(d => [d.token, d]));
        const swipeDefs = turnDefs.filter(d => d.turns === 1 || d.turns === orderMod - 1);
        function solved() {
            return new Array(pieces.length).fill(0);
        }
        function isSolved(state) {
            return polyhedralSolved(pieces, group, state, faceCount);
        }
        // Each piece can only occupy a finite set of poses. Precompute the
        // transition once so searches never have to rotate geometry per node.
        const transitions = new Map(turnDefs.map(def => [def.token, pieces.map(piece => group.quats.map((q, r) => def.selects(qRot(q, piece.homeCenter)) ? group.mul[def.rotIdx][r] : r))]));
        function applyMove(state, move) {
            const table = transitions.get(move.token);
            return table ? state.map((r, i) => table[i][r]) : state;
        }
        function applyMoves(state, moves) {
            let s = state;
            for (const m of moves)
                s = applyMove(s, m);
            return s;
        }
        function makeMove(base, turns) {
            const q = ((turns % orderMod) + orderMod) % orderMod;
            const suffix = orderMod === 3
                ? (q === 2 ? "'" : '')
                : (q === 2 ? '2' : q === 3 ? "'" : '');
            return { token: base + suffix, base, turns: q };
        }
        function invert(moves) {
            return moves.slice().reverse().map(m => makeMove(m.base, orderMod - (m.turns ?? 1)));
        }
        function format(moves) {
            return moves.map(m => m.token).join(' ');
        }
        function simplify(moves) {
            const out = [];
            for (const m of moves) {
                const last = out[out.length - 1];
                if (last && last.base === m.base) {
                    const q = ((last.turns ?? 1) + (m.turns ?? 1)) % orderMod;
                    out.pop();
                    if (q > 0)
                        out.push(makeMove(m.base, q));
                }
                else
                    out.push(m);
            }
            return out;
        }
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
            const validBases = new Set(turnDefs.map(d => d.base));
            function seq(depth) {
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
                        const inner = seq(depth + 1);
                        if (!inner.ok || text[i] !== close)
                            return inner.ok ? fail(start) : inner;
                        i++;
                        const { count, prime } = suffix();
                        if (count > 99 || out.length + count * inner.moves.length > limit)
                            return fail(start);
                        const body = prime ? invert(inner.moves) : inner.moves;
                        for (let k = 0; k < count; k++)
                            out.push(...body);
                        continue;
                    }
                    const start = i;
                    if (!validBases.has(ch))
                        return fail(start);
                    i++;
                    const { count, prime } = suffix();
                    if (count > 99)
                        return fail(start);
                    const q = ((count % orderMod) * (prime ? orderMod - 1 : 1)) % orderMod;
                    if (q > 0) {
                        if (out.length >= limit)
                            return fail(start);
                        out.push(makeMove(ch, q));
                    }
                }
            }
            return seq(0);
        }
        function scramble(rand = Math.random) {
            const out = [];
            let prev = '';
            for (let i = 0; i < config.scrambleLen; i++) {
                const choices = config.scrambleMoves.filter(b => b !== prev);
                const base = choices[Math.floor(rand() * choices.length)];
                prev = base;
                const turns = 1 + Math.floor(rand() * (orderMod - 1));
                out.push(makeMove(base, turns));
            }
            if (config.extraScrambles) {
                for (const tok of config.extraScrambles(rand)) {
                    const p = parse(tok);
                    if (p.ok)
                        out.push(...p.moves);
                }
            }
            return out;
        }
        function poses(state) {
            return state.map((r, meshId) => ({ meshId, quat: group.quats[r] }));
        }
        function animFor(state, move) {
            const def = byToken.get(move.token);
            if (!def)
                return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
            const movingMeshIds = [];
            state.forEach((r, i) => {
                const curCenter = qRot(group.quats[r], pieces[i].homeCenter);
                if (def.selects(curCenter))
                    movingMeshIds.push(i);
            });
            return { axis: def.axis, angle: def.angle, movingMeshIds };
        }
        function swipeCandidates(state, meshId) {
            const r = state[meshId];
            const curCenter = qRot(group.quats[r], pieces[meshId].homeCenter);
            const list = [];
            for (const def of swipeDefs) {
                if (def.selects(curCenter)) {
                    list.push({ move: { token: def.token, base: def.base, turns: def.turns }, axis: def.axis, angle: def.angle });
                }
            }
            return list;
        }
        function serialize(state) {
            return state.join(',');
        }
        function deserialize(raw) {
            const parts = raw.split(',').map(Number);
            if (parts.length !== pieces.length)
                return null;
            if (parts.some(v => !Number.isInteger(v) || v < 0 || v >= group.quats.length))
                return null;
            return parts;
        }
        return {
            id, colors, quickMoves, cameraDist, pieces,
            solved, isSolved, applyMove, applyMoves, invert, parse, format, simplify,
            scramble, canApply: (_, move) => byToken.has(move.token), poses, animFor, swipeCandidates, serialize, deserialize,
        };
    }
    // ---- 1. Pyraminx (金字塔魔方) --------------------------------------------
    const PYRA_COLORS = ['#08bc76', '#ef3344', '#1874ee', '#ffdb19']; // B-opp(F)=Green, R-opp=Red, L-opp=Blue, U-opp(D)=Yellow
    const PYRA_S = 2.08;
    const PYRA_GAP = 0.017;
    const pyraPieces = (() => {
        const scaledVerts = Twisty.PYRA_VERTS.map(v => Twisty.vScale(v, PYRA_S));
        // Reassign face tags so Bottom (opp U=0) is Yellow(3), Front (opp B=3) is Green(0), Right (opp L=1) is Red(1), Left (opp R=2) is Blue(2)
        const tagMap = [3, 2, 1, 0];
        const base = makeTetraSolid(scaledVerts).map(f => ({ ...f, tag: tagMap[f.tag] }));
        const cuts = [PYRA_S / 9, (5 * PYRA_S) / 9];
        const out = [];
        for (let l0 = 0; l0 < 3; l0++) {
            for (let l1 = 0; l1 < 3; l1++) {
                for (let l2 = 0; l2 < 3; l2++) {
                    for (let l3 = 0; l3 < 3; l3++) {
                        const levels = [l0, l1, l2, l3];
                        if (levels.every(l => l === 0))
                            continue; // internal hidden core
                        let poly = base;
                        for (let a = 0; a < 4 && poly.length; a++) {
                            const lv = levels[a], axis = Twisty.PYRA_VERTS[a];
                            if (lv < 2)
                                poly = clipPolyhedron(poly, axis, cuts[lv] - PYRA_GAP);
                            if (lv > 0 && poly.length)
                                poly = clipPolyhedron(poly, Twisty.vScale(axis, -1), -(cuts[lv - 1] + PYRA_GAP));
                        }
                        const spec = buildPieceSpec(out.length, poly, 0.029, 0.005);
                        if (spec && spec.stickers.length > 0)
                            out.push(spec);
                    }
                }
            }
        }
        return out;
    })();
    const pyraTurnDefs = (() => {
        const names = ['U', 'L', 'R', 'B'];
        const tips = ['u', 'l', 'r', 'b'];
        const defs = [];
        const add = (base, axis, cut) => {
            for (const turns of [1, 2]) {
                const angle = (turns === 1 ? -1 : 1) * (2 * Math.PI / 3);
                const q = qFromAxisAngle(axis, angle);
                const rotIdx = Twisty.TET_GROUP.find(q);
                defs.push({
                    token: base + (turns === 2 ? "'" : ''),
                    base, turns, axis, angle, rotIdx,
                    selects: c => Twisty.vDot(axis, c) > cut,
                });
            }
        };
        for (let i = 0; i < 4; i++) {
            add(names[i], Twisty.PYRA_VERTS[i], PYRA_S / 9);
            // Only expose tip swipe for explicit tip pieces (> 5S/9)
            add(tips[i], Twisty.PYRA_VERTS[i], (5 * PYRA_S) / 9);
        }
        return defs;
    })();
    Twisty.PYRAMINX = (() => {
        const base = makePolyAdapter({
            id: 'pyraminx',
            colors: PYRA_COLORS,
            cameraDist: 9.4,
            faceCount: 4,
            group: Twisty.TET_GROUP,
            pieces: pyraPieces,
            turnDefs: pyraTurnDefs,
            quickMoves: ['U', 'L', 'R', 'B', "U'", "L'", "R'", "B'", 'u', 'l', 'r', 'b', "u'", "l'", "r'", "b'"],
            orderMod: 3,
            scrambleMoves: ['U', 'L', 'R', 'B'],
            scrambleLen: 11,
            extraScrambles: rand => {
                const out = [];
                for (const tip of ['u', 'l', 'r', 'b']) {
                    const r = Math.floor(rand() * 3);
                    if (r === 1)
                        out.push(tip);
                    else if (r === 2)
                        out.push(tip + "'");
                }
                return out;
            },
        });
        // For Pyraminx swipe: if a tip piece is dragged, swipe turns just that tip (`u/l/r/b`);
        // if an edge or axial center is dragged, swipe turns the full layer (`U/L/R/B`).
        return {
            ...base,
            swipeCandidates(state, meshId) {
                const all = base.swipeCandidates(state, meshId);
                const tipOnly = all.filter(c => 'ulrb'.includes(c.move.base));
                return tipOnly.length ? tipOnly : all;
            },
        };
    })();
    // ---- 2. Skewb (斜转魔方) -------------------------------------------------
    const SIX_COLORS = ['#f8fafc', '#ef3344', '#08bc76', '#ffdb19', '#ff8217', '#1874ee'];
    const SKEWB_S = 1.04;
    const SKEWB_GAP = 0.015;
    const SKEWB_DIAG = [
        { base: 'U', vec: vNorm([-1, 1, -1]) }, // UBL
        { base: 'R', vec: vNorm([1, -1, -1]) }, // DBR
        { base: 'L', vec: vNorm([-1, -1, 1]) }, // DFL
        { base: 'B', vec: vNorm([-1, -1, -1]) }, // DBL
    ];
    const skewbPieces = (() => {
        const cube = makeCubeSolid(SKEWB_S);
        const out = [];
        for (let mask = 0; mask < 16; mask++) {
            let poly = cube;
            for (let a = 0; a < 4 && poly.length; a++) {
                const sign = (mask >> a) & 1 ? 1 : -1;
                // Clip dot(sign * vec, p) <= -SKEWB_GAP -> keeps dot(vec, p) < 0 when sign=1, > 0 when sign=-1
                poly = clipPolyhedron(poly, Twisty.vScale(SKEWB_DIAG[a].vec, sign), -SKEWB_GAP);
            }
            const spec = buildPieceSpec(out.length, poly, 0.032, 0.005);
            if (spec && spec.stickers.length > 0)
                out.push(spec);
        }
        return out;
    })();
    const skewbTurnDefs = (() => {
        // 4 WCA primary axes (U, R, L, B) + 4 opposite front-half convenience turns (d=DFR, r=UFL, l=UBR, f=UFR)
        const pairs = [
            ...SKEWB_DIAG,
            { base: 'd', vec: Twisty.vScale(SKEWB_DIAG[0].vec, -1) },
            { base: 'r', vec: Twisty.vScale(SKEWB_DIAG[1].vec, -1) },
            { base: 'l', vec: Twisty.vScale(SKEWB_DIAG[2].vec, -1) },
            { base: 'f', vec: Twisty.vScale(SKEWB_DIAG[3].vec, -1) },
        ];
        const defs = [];
        for (const { base, vec } of pairs) {
            for (const turns of [1, 2]) {
                const angle = (turns === 1 ? -1 : 1) * (2 * Math.PI / 3);
                const rotIdx = Twisty.CUBE_GROUP.find(qFromAxisAngle(vec, angle));
                defs.push({
                    token: base + (turns === 2 ? "'" : ''),
                    base, turns, axis: vec, angle, rotIdx,
                    selects: c => Twisty.vDot(vec, c) > 0,
                });
            }
        }
        return defs;
    })();
    Twisty.SKEWB = makePolyAdapter({
        id: 'skewb',
        colors: SIX_COLORS,
        cameraDist: 8.9,
        faceCount: 6,
        group: Twisty.CUBE_GROUP,
        pieces: skewbPieces,
        turnDefs: skewbTurnDefs,
        quickMoves: ['R', 'L', 'U', 'B', "R'", "L'", "U'", "B'"],
        orderMod: 3,
        scrambleMoves: ['R', 'L', 'U', 'B'],
        scrambleLen: 11,
    });
    // ---- 3. Mastermorphix (三阶粽子魔方) -------------------------------------
    const MORPH_COLORS = ['#08bc76', '#ef3344', '#1874ee', '#ffdb19'];
    const MORPH_R = 1.66;
    const MORPH_SPLIT = 0.38;
    const MORPH_GAP = 0.015;
    Twisty.MORPH_SLOTS = [];
    const morphPieces = (() => {
        const verts = [
            [MORPH_R, MORPH_R, MORPH_R],
            [MORPH_R, -MORPH_R, -MORPH_R],
            [-MORPH_R, MORPH_R, -MORPH_R],
            [-MORPH_R, -MORPH_R, MORPH_R],
        ];
        const base = makeTetraSolid(verts);
        const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        const out = [];
        for (const ix of [-1, 0, 1]) {
            for (const iy of [-1, 0, 1]) {
                for (const iz of [-1, 0, 1]) {
                    if (ix === 0 && iy === 0 && iz === 0)
                        continue;
                    const coords = [ix, iy, iz];
                    let poly = base;
                    for (let a = 0; a < 3 && poly.length; a++) {
                        const c = coords[a], ax = axes[a];
                        if (c <= 0)
                            poly = clipPolyhedron(poly, ax, (c === 0 ? MORPH_SPLIT : -MORPH_SPLIT) - MORPH_GAP);
                        if (c >= 0 && poly.length)
                            poly = clipPolyhedron(poly, Twisty.vScale(ax, -1), (c === 0 ? MORPH_SPLIT : -MORPH_SPLIT) - MORPH_GAP);
                    }
                    const spec = buildPieceSpec(out.length, poly, 0.032, 0.009);
                    if (spec && spec.stickers.length > 0) {
                        Twisty.MORPH_SLOTS.push({ meshId: out.length, ix, iy, iz });
                        out.push(spec);
                    }
                }
            }
        }
        return out;
    })();
    const morphTurnDefs = (() => {
        const specs = [
            { base: 'R', axis: [1, 0, 0], cwSign: -1, selects: c => c[0] > MORPH_SPLIT },
            { base: 'L', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] < -MORPH_SPLIT },
            { base: 'U', axis: [0, 1, 0], cwSign: -1, selects: c => c[1] > MORPH_SPLIT },
            { base: 'D', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] < -MORPH_SPLIT },
            { base: 'F', axis: [0, 0, 1], cwSign: -1, selects: c => c[2] > MORPH_SPLIT },
            { base: 'B', axis: [0, 0, -1], cwSign: -1, selects: c => c[2] < -MORPH_SPLIT },
            { base: 'M', axis: [-1, 0, 0], cwSign: -1, selects: c => Math.abs(c[0]) <= MORPH_SPLIT },
            { base: 'E', axis: [0, -1, 0], cwSign: -1, selects: c => Math.abs(c[1]) <= MORPH_SPLIT },
            { base: 'S', axis: [0, 0, 1], cwSign: -1, selects: c => Math.abs(c[2]) <= MORPH_SPLIT },
            { base: 'x', axis: [1, 0, 0], cwSign: -1, selects: () => true },
            { base: 'y', axis: [0, 1, 0], cwSign: -1, selects: () => true },
            { base: 'z', axis: [0, 0, 1], cwSign: -1, selects: () => true },
        ];
        const defs = [];
        for (const sp of specs) {
            for (const turns of [1, 2, 3]) {
                const signedQ = turns === 3 ? -1 : turns;
                const angle = sp.cwSign * signedQ * (Math.PI / 2);
                const rotIdx = Twisty.CUBE_GROUP.find(qFromAxisAngle(sp.axis, angle));
                const suffix = turns === 2 ? '2' : turns === 3 ? "'" : '';
                defs.push({
                    token: sp.base + suffix,
                    base: sp.base, turns, axis: sp.axis, angle, rotIdx, selects: sp.selects,
                });
            }
        }
        return defs;
    })();
    Twisty.MASTERMORPHIX = (() => {
        const base = makePolyAdapter({
            id: 'mastermorphix',
            colors: MORPH_COLORS,
            cameraDist: 9.25,
            faceCount: 4,
            group: Twisty.CUBE_GROUP,
            pieces: morphPieces,
            turnDefs: morphTurnDefs,
            quickMoves: ['R', 'L', 'U', 'D', 'F', 'B', "R'", "L'", "U'", "D'", "F'", "B'", 'M', 'E', 'S', "M'", "E'", "S'"],
            orderMod: 4,
            scrambleMoves: ['R', 'L', 'U', 'D', 'F', 'B'],
            scrambleLen: 22,
        });
        return {
            ...base,
            // Exclude whole-cube x/y/z from swipe candidates so dragging a sticker turns its single layer
            swipeCandidates(state, meshId) {
                return base.swipeCandidates(state, meshId).filter(c => !'xyz'.includes(c.move.base));
            },
        };
    })();
    // ---- 4. Square-1 (SQ-1 魔方) ---------------------------------------------
    // State layout (25 ints):
    //   state[0..11]  = top ring sectors 0..11 (0..7 corner lead, 16..23 corner trail, 8..15 edge)
    //   state[12..23] = bot ring sectors 0..11 (same encoding in top-down angle [-15° + 30°k, +15° + 30°k])
    //   state[24]     = midFlipped (0 or 1)
    // Mesh IDs:
    //   0..7   = 8 corners (built in U sector 1..2 [+15°, +75°], UFR home frame)
    //   8..15  = 8 edges   (built in U sector 0    [-15°, +15°], UF home frame)
    //   16     = Left equator piece (fixed)
    //   17     = Right equator piece (flips 180° around SLASH_AXIS when midFlipped === 1)
    const SQ1_S = 1.05;
    const SQ1_GAP = 0.014;
    Twisty.SQ1_SLASH_AXIS = [Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
    const SQ1_SLASH_Q = qFromAxisAngle(Twisty.SQ1_SLASH_AXIS, Math.PI);
    // Corner colors: [cap, uSmallerThetaWall, uLargerThetaWall]
    // U=0(White), R=1(Red), F=2(Green), D=3(Yellow), L=4(Orange), B=5(Blue)
    // Increasing theta from +Z(F) -> +X(R) -> -Z(B) -> -X(L):
    //   0: UFL [285..345]: L -> F
    //   1: ULB [195..255]: B -> L
    //   2: UBR [105..165]: R -> B
    //   3: UFR [ 15.. 75]: F -> R
    //   4: DFR (on D at [15..75], smaller theta=F, larger=R; when flipped to U, smaller=R, larger=F!): [D, R, F]
    //   5: DBR (on D at [105..165], smaller=R, larger=B -> on U: [D, B, R])
    //   6: DBL (on D at [195..255], smaller=B, larger=L -> on U: [D, L, B])
    //   7: DFL (on D at [285..345], smaller=L, larger=F -> on U: [D, F, L])
    const SQ1_CORNER_COLORS = [
        [0, 4, 2], [0, 5, 4], [0, 1, 5], [0, 2, 1],
        [3, 1, 2], [3, 5, 1], [3, 4, 5], [3, 2, 4],
    ];
    // Edge colors: [cap, sideWall]
    //   8: UF [U,F], 9: UL [U,L], 10: UB [U,B], 11: UR [U,R]
    //   12: DF [D,F], 13: DR [D,R], 14: DB [D,B], 15: DL [D,L]
    const SQ1_EDGE_COLORS = [
        [0, 2], [0, 4], [0, 5], [0, 1],
        [3, 2], [3, 1], [3, 5], [3, 4],
    ];
    const sq1Pieces = (() => {
        const s = SQ1_S, y1 = s / 3 + SQ1_GAP;
        const n15Neg = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)]; // keeps left of -15°->165°
        const n15Pos = [Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)]; // keeps right of -15°->165°
        // Ray at +15°: (x, z) = r * (sin15, cos15); normal pointing toward smaller theta (-X,+Z): (-cos15, 0, sin15)
        const ray15ToSmall = [-Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
        const ray15ToLarge = [Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
        // Ray at +75°: (x, z) = r * (cos15, sin15); normal pointing toward smaller theta (<75°): (-sin15, 0, cos15)
        const ray75ToSmall = [-Math.sin(Math.PI / 12), 0, Math.cos(Math.PI / 12)];
        const out = [];
        // Build 8 corners in home frame UFR ([+15°, +75°], y in [y1, y2]):
        for (let c = 0; c < 8; c++) {
            const [capC, wallSmallC, wallLargeC] = SQ1_CORNER_COLORS[c];
            let poly = makeCubeSolid(s).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: capC };
                if (f.tag === 2)
                    return { ...f, tag: wallSmallC }; // +Z (F, [+15..+45])
                if (f.tag === 1)
                    return { ...f, tag: wallLargeC }; // +X (R, [+45..+75])
                return { ...f, tag: -1 };
            });
            poly = clipPolyhedron(poly, [0, -1, 0], -y1);
            poly = clipPolyhedron(poly, ray15ToSmall, -SQ1_GAP); // theta >= +15°
            poly = clipPolyhedron(poly, Twisty.vScale(ray75ToSmall, -1), -SQ1_GAP); // theta <= +75°
            out.push(buildPieceSpec(c, poly, 0.036, 0.005));
        }
        // Build 8 edges in home frame UF ([-15°, +15°], y in [y1, y2]):
        for (let e = 0; e < 8; e++) {
            const [capC, wallC] = SQ1_EDGE_COLORS[e];
            let poly = makeCubeSolid(s).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: capC };
                if (f.tag === 2)
                    return { ...f, tag: wallC }; // +Z (F)
                return { ...f, tag: -1 };
            });
            poly = clipPolyhedron(poly, [0, -1, 0], -y1);
            poly = clipPolyhedron(poly, n15Neg, -SQ1_GAP); // theta >= -15° (in Right half)
            poly = clipPolyhedron(poly, ray15ToLarge, -SQ1_GAP); // theta <= +15°
            out.push(buildPieceSpec(8 + e, poly, 0.034, 0.005));
        }
        // Middle Equator Left (id 16, fixed, left of -15°..165° seam):
        {
            let poly = makeCubeSolid(s).map(f => ({
                ...f,
                tag: (f.tag === 0 || f.tag === 3) ? -1 : f.tag,
            }));
            poly = clipPolyhedron(poly, [0, 1, 0], s / 3 - SQ1_GAP);
            poly = clipPolyhedron(poly, [0, -1, 0], s / 3 - SQ1_GAP);
            poly = clipPolyhedron(poly, n15Pos, -SQ1_GAP); // dot(SLASH_AXIS, p) <= -GAP (Left half)
            out.push(buildPieceSpec(16, poly, 0.036, 0.005));
        }
        // Middle Equator Right (id 17, flips around SLASH_AXIS):
        {
            let poly = makeCubeSolid(s).map(f => ({
                ...f,
                tag: (f.tag === 0 || f.tag === 3) ? -1 : f.tag,
            }));
            poly = clipPolyhedron(poly, [0, 1, 0], s / 3 - SQ1_GAP);
            poly = clipPolyhedron(poly, [0, -1, 0], s / 3 - SQ1_GAP);
            poly = clipPolyhedron(poly, n15Neg, -SQ1_GAP); // dot(SLASH_AXIS, p) >= +GAP (Right half)
            out.push(buildPieceSpec(17, poly, 0.036, 0.005));
        }
        return out;
    })();
    Twisty.SQ1_SOLVED = [
        // top[0..11]: UF(8), UFR(3,19), UR(11), UBR(2,18), UB(10), ULB(1,17), UL(9), UFL(0,16)
        8, 3, 19, 11, 2, 18, 10, 1, 17, 9, 0, 16,
        // bot[0..11]: DF(12), DFR(4,20), DR(13), DBR(5,21), DB(14), DBL(6,22), DL(15), DFL(7,23)
        12, 4, 20, 13, 5, 21, 14, 6, 22, 15, 7, 23,
        // midFlipped
        0,
    ];
    function sq1CanSlash(state) {
        return state[0] < 16 && state[6] < 16 && state[12] < 16 && state[18] < 16;
    }
    Twisty.sq1CanSlash = sq1CanSlash;
    function normSq1Angle(n) {
        const m = ((n % 12) + 12) % 12;
        return m > 6 ? m - 12 : m;
    }
    function sq1UdMove(u, d) {
        const nu = normSq1Angle(u), nd = normSq1Angle(d);
        return { token: `(${nu},${nd})`, kind: 'ud', u: nu, d: nd };
    }
    Twisty.sq1UdMove = sq1UdMove;
    Twisty.SQ1_SLASH_MOVE = { token: '/', kind: 'slash' };
    function sq1ApplyMove(state, move) {
        if (move.kind === 'slash' || move.token === '/') {
            if (!sq1CanSlash(state))
                return state;
            const topPieces = [], botPieces = [];
            for (let k = 0; k < 6; k++) {
                if (state[k] < 16)
                    topPieces.push(state[k]);
                if (state[12 + k] < 16)
                    botPieces.push(state[12 + k]);
            }
            topPieces.reverse();
            botPieces.reverse();
            const next = state.slice();
            let tk = 0;
            for (const p of botPieces) {
                next[tk++] = p;
                if (p < 8)
                    next[tk++] = p + 16;
            }
            let bk = 0;
            for (const p of topPieces) {
                next[12 + bk++] = p;
                if (p < 8)
                    next[12 + bk++] = p + 16;
            }
            next[24] = state[24] ^ 1;
            return next;
        }
        const u = ((move.u ?? 0) % 12 + 12) % 12;
        const d = ((move.d ?? 0) % 12 + 12) % 12;
        if (u === 0 && d === 0)
            return state;
        const next = state.slice();
        for (let k = 0; k < 12; k++) {
            next[k] = state[(k + u) % 12];
            next[12 + k] = state[12 + (k - d + 12) % 12];
        }
        return next;
    }
    Twisty.sq1ApplyMove = sq1ApplyMove;
    function sq1PieceQuat(pieceId, onBottom, sector) {
        // Home frame: corners (0..7) built at U sector 1; edges (8..15) built at U sector 0.
        // Around +Y, increasing sector k increases top-down angle theta (from +Z toward +X), which IS +Y right-hand rotation!
        if (!onBottom) {
            const delta = sector - (pieceId < 8 ? 1 : 0);
            return qFromAxisAngle([0, 1, 0], delta * (Math.PI / 6));
        }
        // For bottom layer: first place on U at reversed sector `uSector` such that SQ1_SLASH_Q maps it to D at `sector`!
        // Under SQ1_SLASH_Q (theta -> 150° - theta):
        //   Edge at U sector u_k (midpoint 30*u_k) maps to D midpoint 150 - 30*u_k = 30*(5 - u_k) -> u_k = 5 - sector!
        //   Corner at U sectors (u_k, u_k+1) (midpoint 30*u_k + 15) maps to D midpoint 135 - 30*u_k = 30*(4 - u_k) + 15 -> u_k = 4 - sector!
        const uSector = ((pieceId < 8 ? 4 - sector : 5 - sector) % 12 + 12) % 12;
        const uQuat = qFromAxisAngle([0, 1, 0], (uSector - (pieceId < 8 ? 1 : 0)) * (Math.PI / 6));
        return qMul(SQ1_SLASH_Q, uQuat);
    }
    Twisty.SQ1 = {
        id: 'sq1',
        colors: SIX_COLORS,
        quickMoves: ['/', '(1,0)', '(-1,0)', '(3,0)', '(-3,0)', '(0,1)', '(0,-1)', '(0,3)', '(0,-3)'],
        cameraDist: 8.9,
        pieces: sq1Pieces,
        solved: () => Twisty.SQ1_SOLVED.slice(),
        isSolved(state) {
            if (state[24] !== 0)
                return false;
            // Allow U and D layers to be aligned only when matching solved ring (standard WCA solved Square-1)
            // or whole-cube y-rotation by 0/90/180/270? No: middle equator Left piece is FIXED in color (F/L/B),
            // so a solved Square-1 has a UNIQUE solved ring state SQ1_SOLVED!
            for (let i = 0; i < 24; i++)
                if (state[i] !== Twisty.SQ1_SOLVED[i])
                    return false;
            return true;
        },
        applyMove: sq1ApplyMove,
        applyMoves(state, moves) {
            let s = state;
            for (const m of moves)
                s = sq1ApplyMove(s, m);
            return s;
        },
        canApply(state, move) {
            return (move.kind === 'slash' || move.token === '/') ? sq1CanSlash(state) : true;
        },
        invert(moves) {
            return moves.slice().reverse().map(m => (m.kind === 'slash' || m.token === '/') ? Twisty.SQ1_SLASH_MOVE : sq1UdMove(-(m.u ?? 0), -(m.d ?? 0)));
        },
        format(moves) {
            return moves.map(m => m.token).join(' ');
        },
        simplify(moves) {
            const out = [];
            for (const m of moves) {
                const isSl = m.kind === 'slash' || m.token === '/';
                if (!isSl && (m.u ?? 0) === 0 && (m.d ?? 0) === 0)
                    continue;
                const last = out[out.length - 1];
                if (last) {
                    const lastSl = last.kind === 'slash' || last.token === '/';
                    if (isSl && lastSl) {
                        out.pop();
                        continue;
                    }
                    if (!isSl && !lastSl) {
                        const u = normSq1Angle((last.u ?? 0) + (m.u ?? 0));
                        const d = normSq1Angle((last.d ?? 0) + (m.d ?? 0));
                        out.pop();
                        if (u !== 0 || d !== 0)
                            out.push(sq1UdMove(u, d));
                        continue;
                    }
                }
                out.push(isSl ? Twisty.SQ1_SLASH_MOVE : sq1UdMove(m.u ?? 0, m.d ?? 0));
            }
            return out;
        },
        parse(input, limit = 1000) {
            let i = 0;
            const text = input;
            const out = [];
            const fail = (at) => {
                const m = /^\S+/.exec(text.slice(at));
                return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
            };
            while (i < text.length) {
                while (i < text.length && /\s/.test(text[i]))
                    i++;
                if (i >= text.length)
                    break;
                if (out.length >= limit)
                    return fail(i);
                const ch = text[i];
                if (ch === '/') {
                    out.push(Twisty.SQ1_SLASH_MOVE);
                    i++;
                    continue;
                }
                if (ch === '(') {
                    const m = /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/.exec(text.slice(i));
                    if (!m)
                        return fail(i);
                    const u = Number(m[1]), d = Number(m[2]);
                    if (Math.abs(u) > 99 || Math.abs(d) > 99)
                        return fail(i);
                    const mv = sq1UdMove(u, d);
                    if (mv.u !== 0 || mv.d !== 0)
                        out.push(mv);
                    i += m[0].length;
                    continue;
                }
                // Also support shorthand U, U', D, D' for 30° single steps
                if ("UDud".includes(ch)) {
                    const start = i++;
                    let digits = '';
                    while (i < text.length && /\d/.test(text[i]))
                        digits += text[i++];
                    let prime = false;
                    while (text[i] === "'" || text[i] === '’') {
                        prime = !prime;
                        i++;
                    }
                    const step = (digits ? Number(digits) : 1) * (prime ? -1 : 1);
                    if (Math.abs(step) > 99)
                        return fail(start);
                    const mv = ch.toUpperCase() === 'U' ? sq1UdMove(step, 0) : sq1UdMove(0, step);
                    if (mv.u !== 0 || mv.d !== 0)
                        out.push(mv);
                    continue;
                }
                return fail(i);
            }
            return { ok: true, moves: out };
        },
        scramble(rand = Math.random) {
            let s = Twisty.SQ1_SOLVED;
            const raw = [];
            for (let step = 0; step < 13; step++) {
                // Pick a non-trivial (u, d) that leaves s slashable
                const legal = [];
                for (let u = -5; u <= 6; u++) {
                    for (let d = -5; d <= 6; d++) {
                        if (u === 0 && d === 0 && step > 0)
                            continue;
                        const after = sq1ApplyMove(s, sq1UdMove(u, d));
                        if (sq1CanSlash(after))
                            legal.push([u, d]);
                    }
                }
                const [u, d] = legal[Math.floor(rand() * legal.length)];
                if (u !== 0 || d !== 0) {
                    const mv = sq1UdMove(u, d);
                    raw.push(mv);
                    s = sq1ApplyMove(s, mv);
                }
                raw.push(Twisty.SQ1_SLASH_MOVE);
                s = sq1ApplyMove(s, Twisty.SQ1_SLASH_MOVE);
            }
            return this.simplify(raw);
        },
        poses(state) {
            const out = new Array(18);
            for (let k = 0; k < 12; k++) {
                const tp = state[k];
                if (tp < 16)
                    out[tp] = { meshId: tp, quat: sq1PieceQuat(tp, false, k) };
                const bp = state[12 + k];
                if (bp < 16)
                    out[bp] = { meshId: bp, quat: sq1PieceQuat(bp, true, k) };
            }
            out[16] = { meshId: 16, quat: Twisty.Q_ID };
            out[17] = { meshId: 17, quat: state[24] ? SQ1_SLASH_Q : Twisty.Q_ID };
            return out;
        },
        animFor(state, move) {
            if (move.kind === 'slash' || move.token === '/') {
                if (!sq1CanSlash(state))
                    return { axis: Twisty.SQ1_SLASH_AXIS, angle: 0, movingMeshIds: [] };
                const moving = [17];
                for (let k = 0; k < 6; k++) {
                    if (state[k] < 16)
                        moving.push(state[k]);
                    if (state[12 + k] < 16)
                        moving.push(state[12 + k]);
                }
                return { axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
            }
            const u = move.u ?? 0, d = move.d ?? 0;
            const topIds = [], botIds = [];
            for (let k = 0; k < 12; k++) {
                if (u !== 0 && state[k] < 16)
                    topIds.push(state[k]);
                if (d !== 0 && state[12 + k] < 16)
                    botIds.push(state[12 + k]);
            }
            if (u !== 0 && d !== 0) {
                return {
                    axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds,
                    extra: { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds },
                };
            }
            if (u !== 0)
                return { axis: [0, 1, 0], angle: -u * (Math.PI / 6), movingMeshIds: topIds };
            if (d !== 0)
                return { axis: [0, 1, 0], angle: d * (Math.PI / 6), movingMeshIds: botIds };
            return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
        },
        swipeCandidates(state, meshId) {
            const list = [];
            if (meshId === 16)
                return list;
            if (meshId === 17) {
                if (sq1CanSlash(state)) {
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                }
                return list;
            }
            let inTop = -1, inBot = -1;
            for (let k = 0; k < 12; k++) {
                if (state[k] === meshId)
                    inTop = k;
                if (state[12 + k] === meshId)
                    inBot = k;
            }
            if (inTop >= 0) {
                list.push({ move: sq1UdMove(1, 0), axis: [0, 1, 0], angle: -Math.PI / 6 });
                list.push({ move: sq1UdMove(-1, 0), axis: [0, 1, 0], angle: Math.PI / 6 });
                if (inTop < 6 && sq1CanSlash(state)) {
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                }
            }
            else if (inBot >= 0) {
                list.push({ move: sq1UdMove(0, 1), axis: [0, 1, 0], angle: Math.PI / 6 });
                list.push({ move: sq1UdMove(0, -1), axis: [0, 1, 0], angle: -Math.PI / 6 });
                if (inBot < 6 && sq1CanSlash(state)) {
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                }
            }
            return list;
        },
        serialize: s => s.join(','),
        deserialize(raw) {
            const p = raw.split(',').map(Number);
            if (p.length !== 25)
                return null;
            if (p[24] !== 0 && p[24] !== 1)
                return null;
            const seen = new Set();
            for (const base of [0, 12]) {
                for (let k = 0; k < 12; k++) {
                    const id = p[base + k];
                    if (!Number.isInteger(id) || id < 0 || id >= 24 || seen.has(id))
                        return null;
                    seen.add(id);
                    // A corner can straddle the start of the ring before a slash.
                    if (id < 8 && p[base + (k + 1) % 12] !== id + 16)
                        return null;
                }
            }
            return seen.size === 24 ? p : null;
        },
    };
    Twisty.PUZZLES = {
        pyraminx: Twisty.PYRAMINX,
        mastermorphix: Twisty.MASTERMORPHIX,
        skewb: Twisty.SKEWB,
        sq1: Twisty.SQ1,
    };
})(Twisty || (Twisty = {}));

// --- src/twisty-solver.ts ---
"use strict";
// Offline Web Worker solvers for Pyraminx, Skewb, Mastermorphix, and Square-1.
var TwistySolver;
(function (TwistySolver) {
    const { PYRAMINX, SKEWB, MASTERMORPHIX, SQ1, CUBE_GROUP, MORPH_SLOTS, SQ1_SOLVED, SQ1_SLASH_MOVE, sq1CanSlash, sq1UdMove, sq1ApplyMove, qRot, } = Twisty;
    // ---- 1. Pyraminx Optimal IDA* Solver (<= 11 body moves + <= 4 tips) -----
    let pyraCache = null;
    function ensurePyra() {
        if (pyraCache)
            return pyraCache;
        const baseSolved = PYRAMINX.solved();
        const parse1 = (tok) => {
            const r = PYRAMINX.parse(tok);
            if (!r.ok || !r.moves[0])
                throw Error('Bad pyra token ' + tok);
            return r.moves[0];
        };
        const tipLetters = ['u', 'l', 'r', 'b'];
        const tipPieces = new Set();
        const tips = tipLetters.map(ch => {
            const m1 = parse1(ch), m2 = parse1(ch + "'");
            const after = PYRAMINX.applyMove(baseSolved, m1);
            const piece = after.findIndex((v, i) => v !== baseSolved[i]);
            tipPieces.add(piece);
            return { piece, moves: [null, m1, m2] };
        });
        const layerBases = ['U', 'L', 'R', 'B'];
        const layerMoves = layerBases.flatMap(b => [parse1(b), parse1(b + "'")]).map(move => ({
            move,
            nextOf: (s) => PYRAMINX.applyMove(s, move),
        }));
        // Axial centers are moved by exactly 1 layer base; edges are moved by 2 layer bases.
        const centers = [], edges = [];
        for (let i = 0; i < baseSolved.length; i++) {
            if (tipPieces.has(i))
                continue;
            let movedBy = 0;
            for (const b of layerBases) {
                const after = PYRAMINX.applyMove(baseSolved, parse1(b));
                if (after[i] !== baseSolved[i])
                    movedBy++;
            }
            if (movedBy === 1)
                centers.push(i);
            else
                edges.push(i);
        }
        function buildPrune(keyFn) {
            const dist = new Map();
            const q = [baseSolved];
            dist.set(keyFn(baseSolved), 0);
            for (let h = 0; h < q.length; h++) {
                const cur = q[h];
                const d = dist.get(keyFn(cur));
                for (const lm of layerMoves) {
                    const nxt = lm.nextOf(cur);
                    const k = keyFn(nxt);
                    if (!dist.has(k)) {
                        dist.set(k, d + 1);
                        q.push(nxt);
                    }
                }
            }
            return dist;
        }
        const keyC = (s) => centers.map(i => s[i]).join(',');
        const keyEA = (s) => edges.slice(0, 3).map(i => s[i]).join(',');
        const keyEB = (s) => edges.slice(3, 6).map(i => s[i]).join(',');
        pyraCache = {
            tips, centers, edges, layerMoves,
            pruneC: buildPrune(keyC),
            pruneEA: buildPrune(keyEA),
            pruneEB: buildPrune(keyEB),
        };
        return pyraCache;
    }
    function solvePyraminx(input) {
        if (PYRAMINX.isSolved(input))
            return [];
        const { tips, centers, edges, layerMoves, pruneC, pruneEA, pruneEB } = ensurePyra();
        // A body turn carries its tip with it. Solve the body first, then
        // correct only the relative twists that remain at the four tips.
        const state = input;
        const hOf = (s) => Math.max(pruneC.get(centers.map(i => s[i]).join(',')) ?? 12, pruneEA.get(edges.slice(0, 3).map(i => s[i]).join(',')) ?? 12, pruneEB.get(edges.slice(3, 6).map(i => s[i]).join(',')) ?? 12);
        const bodySolved = (s) => centers.every(i => !s[i]) && edges.every(i => !s[i]);
        const path = [];
        function dfs(s, g, bound, lastBase) {
            const h = hOf(s);
            if (g + h > bound)
                return g + h;
            if (bodySolved(s))
                return -1;
            let min = Infinity;
            for (const lm of layerMoves) {
                if (lm.move.base === lastBase)
                    continue;
                path.push(lm.move);
                const res = dfs(lm.nextOf(s), g + 1, bound, lm.move.base);
                if (res === -1)
                    return -1;
                if (res < min)
                    min = res;
                path.pop();
            }
            return min;
        }
        let bound = hOf(state);
        while (bound <= 11) {
            const res = dfs(state, 0, bound, '');
            if (res === -1) {
                const body = PYRAMINX.applyMoves(state, path);
                for (const { piece, moves } of tips) {
                    if (body[piece] === 0)
                        continue;
                    const tip = [moves[1], moves[2]].find(m => PYRAMINX.applyMove(body, m)[piece] === 0);
                    if (!tip)
                        throw Error('Invalid tip');
                    path.push(tip);
                }
                return path;
            }
            bound = res;
        }
        throw Error('Unreachable Pyraminx state');
    }
    TwistySolver.solvePyraminx = solvePyraminx;
    // ---- 2. Skewb Optimal IDA* Solver (<= 11 moves) -------------------------
    let skewbCache = null;
    function ensureSkewb() {
        if (skewbCache)
            return skewbCache;
        const baseSolved = SKEWB.solved();
        const parse1 = (tok) => {
            const r = SKEWB.parse(tok);
            if (!r.ok || !r.moves[0])
                throw Error('Bad skewb token ' + tok);
            return r.moves[0];
        };
        const centers = [], corners = [];
        let ufrPiece = -1;
        SKEWB.pieces.forEach((p, idx) => {
            if (p.stickers.length === 1)
                centers.push(idx);
            else {
                const c = p.homeCenter;
                if (c[0] > 0 && c[1] > 0 && c[2] > 0)
                    ufrPiece = idx;
                else
                    corners.push(idx);
            }
        });
        const wcaBases = ['R', 'L', 'U', 'B'];
        const allBases = ['R', 'L', 'U', 'B', 'r', 'l', 'd', 'f'];
        const allByAxis = allBases.flatMap(b => [1, 2].map(turns => {
            const move = parse1(b + (turns === 2 ? "'" : ''));
            const anim = SKEWB.animFor(baseSolved, move);
            return { move, axis: anim.axis, turns };
        }));
        const wcaMoves = wcaBases.flatMap(b => [1, 2].map(turns => {
            const move = parse1(b + (turns === 2 ? "'" : ''));
            const anim = SKEWB.animFor(baseSolved, move);
            return { move, axis: anim.axis, turns, nextOf: (s) => SKEWB.applyMove(s, move) };
        }));
        function buildPrune(keyFn) {
            const dist = new Map();
            const q = [baseSolved];
            dist.set(keyFn(baseSolved), 0);
            for (let h = 0; h < q.length; h++) {
                const cur = q[h];
                const d = dist.get(keyFn(cur));
                for (const wm of wcaMoves) {
                    const nxt = wm.nextOf(cur);
                    const k = keyFn(nxt);
                    if (!dist.has(k)) {
                        dist.set(k, d + 1);
                        q.push(nxt);
                    }
                }
            }
            return dist;
        }
        // Center sticker world normal uniquely identifies its face (independent of 180-deg diamond spin!)
        const centerFaceKey = (s) => centers.map(i => {
            const n = qRot(CUBE_GROUP.quats[s[i]], SKEWB.pieces[i].stickers[0].normal);
            return `${Math.round(n[0])},${Math.round(n[1])},${Math.round(n[2])}`;
        }).join('|');
        const cornerKey = (s) => corners.map(i => s[i]).join(',');
        skewbCache = {
            ufrPiece, centers, corners, wcaMoves, allByAxis,
            pruneCenters: buildPrune(centerFaceKey),
            pruneCorners: buildPrune(cornerKey),
        };
        return skewbCache;
    }
    function solveSkewb(input) {
        if (SKEWB.isSolved(input))
            return [];
        const { ufrPiece, centers, corners, wcaMoves, allByAxis, pruneCenters, pruneCorners } = ensureSkewb();
        // Rotate frame by G^{-1} so UFR corner is at identity rotation 0.
        const gRot = input[ufrPiece];
        const gInv = CUBE_GROUP.inv[gRot];
        const aligned = input.map(r => CUBE_GROUP.mul[gInv][r]);
        const centerFaceKey = (s) => centers.map(i => {
            const n = qRot(CUBE_GROUP.quats[s[i]], SKEWB.pieces[i].stickers[0].normal);
            return `${Math.round(n[0])},${Math.round(n[1])},${Math.round(n[2])}`;
        }).join('|');
        const hOf = (s) => Math.max(pruneCenters.get(centerFaceKey(s)) ?? 12, pruneCorners.get(corners.map(i => s[i]).join(',')) ?? 12);
        const path = [];
        function dfs(s, g, bound, lastBase) {
            const h = hOf(s);
            if (g + h > bound)
                return g + h;
            if (SKEWB.isSolved(s))
                return -1;
            let min = Infinity;
            for (const wm of wcaMoves) {
                if (wm.move.base === lastBase)
                    continue;
                path.push({ axis: wm.axis, turns: wm.turns, base: wm.move.base });
                const res = dfs(wm.nextOf(s), g + 1, bound, wm.move.base);
                if (res === -1)
                    return -1;
                if (res < min)
                    min = res;
                path.pop();
            }
            return min;
        }
        let bound = hOf(aligned);
        while (bound <= 11) {
            if (dfs(aligned, 0, bound, '') === -1) {
                // Conjugate each WCA move back by gRot into the actual puzzle orientation
                const gQuat = CUBE_GROUP.quats[gRot];
                return path.map(step => {
                    const worldAxis = qRot(gQuat, step.axis);
                    const match = allByAxis.find(cand => cand.turns === step.turns &&
                        Twisty.vDot(cand.axis, worldAxis) > 0.99);
                    if (!match)
                        throw Error('Missing conjugated Skewb axis');
                    return match.move;
                });
            }
            bound++;
        }
        throw Error('Unreachable Skewb state');
    }
    TwistySolver.solveSkewb = solveSkewb;
    // ---- 3. Mastermorphix Offline Solver (via directed 3x3 Supercube) -------
    function morphToRubikState(state) {
        const faces = Rubik.FACELETS;
        const slotByPos = new Map();
        for (const sl of MORPH_SLOTS)
            slotByPos.set(`${sl.ix},${sl.iy},${sl.iz}`, sl.meshId);
        const faceletByKey = new Map();
        faces.forEach((f, idx) => faceletByKey.set(`${f.pos.join(',')}|${f.normal.join(',')}`, idx));
        const roundVec = (v) => [
            Math.round(v[0]) + 0, Math.round(v[1]) + 0, Math.round(v[2]) + 0,
        ];
        const out = new Array(54);
        faces.forEach((f, srcIdx) => {
            const homeFace = Math.floor(srcIdx / 9);
            const meshId = slotByPos.get(f.pos.join(','));
            const q = CUBE_GROUP.quats[state[meshId]];
            const p2 = roundVec(qRot(q, f.pos));
            const n2 = roundVec(qRot(q, f.normal));
            const r2 = roundVec(qRot(q, Rubik.FACE_FRAMES[homeFace].right));
            const destIdx = faceletByKey.get(`${p2.join(',')}|${n2.join(',')}`);
            const destFace = Math.floor(destIdx / 9);
            const { right: dr, down: dd } = Rubik.FACE_FRAMES[destFace];
            const dotR = r2[0] * dr[0] + r2[1] * dr[1] + r2[2] * dr[2];
            const dotD = r2[0] * dd[0] + r2[1] * dd[1] + r2[2] * dd[2];
            const spin = dotR === 1 ? 0 : dotD === 1 ? 1 : dotR === -1 ? 2 : 3;
            out[destIdx] = Rubik.sticker(homeFace, spin);
        });
        return out;
    }
    // Meet in the middle before the longer two-phase solutions. Search at
    // most two moves from each side, with no knowledge of the scramble.
    function shortSolution(p, input, candidates) {
        function* nearby(start) {
            yield { state: start, path: [] };
            for (const first of candidates) {
                if (p.canApply(start, first))
                    yield { state: p.applyMove(start, first), path: [first] };
            }
            for (const first of candidates) {
                if (!p.canApply(start, first))
                    continue;
                const state = p.applyMove(start, first);
                for (const second of candidates) {
                    if ((first.kind ?? first.base) === (second.kind ?? second.base))
                        continue;
                    if (p.canApply(state, second))
                        yield { state: p.applyMove(state, second), path: [first, second] };
                }
            }
        }
        const goal = new Map();
        for (const { state, path } of nearby(p.solved())) {
            const key = p.serialize(state);
            if (!goal.has(key))
                goal.set(key, path);
        }
        let best;
        for (const { state, path } of nearby(input)) {
            if (best && path.length >= best.length)
                break;
            const back = goal.get(p.serialize(state));
            if (back && (!best || path.length + back.length < best.length))
                best = [...path, ...p.invert(back)];
        }
        return best;
    }
    function solveMastermorphix(input) {
        if (MASTERMORPHIX.isSolved(input))
            return [];
        const turns = MASTERMORPHIX.parse([...'RLUDFBMESxyz'].map(b => b + ' ' + b + "2 " + b + "'").join(' '));
        if (!turns.ok)
            throw Error('Invalid Mastermorphix moves');
        const short = shortSolution(MASTERMORPHIX, input, turns.moves);
        if (short)
            return short;
        const rubikState = morphToRubikState(input);
        const rubikMoves = NxSolver.solve(rubikState);
        const parsed = MASTERMORPHIX.parse(Rubik.format(rubikMoves), 100000);
        if (!parsed.ok)
            throw Error('Mastermorphix move translation failed');
        return MASTERMORPHIX.simplify(parsed.moves);
    }
    TwistySolver.solveMastermorphix = solveMastermorphix;
    // ---- 4. Square-1 Two-Phase Offline Solver -------------------------------
    function sq1ExtractPieces(s) {
        const list = [];
        for (let i = 0; i < 24; i++)
            if (s[i] < 16)
                list.push(s[i]);
        return list;
    }
    const SQ1_HOME_LIST = sq1ExtractPieces(SQ1_SOLVED);
    const SQ1_HOME_PARITY = Rubik.parity(SQ1_HOME_LIST);
    function sq1RelParity(s) {
        return Rubik.parity(sq1ExtractPieces(s)) ^ SQ1_HOME_PARITY;
    }
    function sq1ShapeMask(s) {
        let m = 0;
        for (let i = 0; i < 24; i++)
            if (s[i] >= 16)
                m |= (1 << i);
        return m;
    }
    function sq1Phase1Key(s) {
        return sq1ShapeMask(s) * 4 + s[24] * 2 + sq1RelParity(s);
    }
    let sq1Tables = null;
    // Cube-shape corner slots (sectors 1, 4, 7, 10 on top & bottom) and edge slots (0, 3, 6, 9 on top & bottom)
    const SQ1_CORNER_SECTORS = [1, 4, 7, 10, 13, 16, 19, 22];
    const SQ1_EDGE_SECTORS = [0, 3, 6, 9, 12, 15, 18, 21];
    const SQ1_HOME_CORNERS = SQ1_CORNER_SECTORS.map(k => SQ1_SOLVED[k]); // [3, 2, 1, 0, 4, 5, 6, 7]
    const SQ1_HOME_EDGES = SQ1_EDGE_SECTORS.map(k => SQ1_SOLVED[k]); // [8, 11, 10, 9, 12, 13, 14, 15]
    // Eight 3-bit entries encode the source piece at each destination.
    // Search once from home. Walking back applies the inverse of each macro.
    function pack(perm) {
        return perm.reduce((bits, p, i) => bits | (p << (3 * i)), 0);
    }
    function permute(bits, perm) {
        let next = 0;
        for (let i = 0; i < 8; i++)
            next |= ((bits >>> (3 * perm[i])) & 7) << (3 * i);
        return next;
    }
    function buildTable(macros, count) {
        const home = pack([0, 1, 2, 3, 4, 5, 6, 7]);
        const via = new Map([[home, -1]]);
        const inverse = macros.map(({ moves, perm }) => {
            const back = new Uint8Array(8);
            perm.forEach((p, i) => { back[p] = i; });
            return { moves: SQ1.invert(moves), perm: back };
        });
        // Map iteration visits newly inserted keys in breadth-first order.
        for (const bits of via.keys()) {
            for (let m = 0; m < macros.length; m++) {
                const next = permute(bits, macros[m].perm);
                if (!via.has(next))
                    via.set(next, m);
            }
        }
        if (via.size !== count)
            throw Error('Incomplete SQ-1 table');
        return permutation => {
            let bits = pack(permutation);
            const result = [];
            while (bits !== home) {
                const m = via.get(bits);
                if (m === undefined)
                    throw Error('Unreachable SQ-1 permutation');
                result.push(...inverse[m].moves);
                bits = permute(bits, inverse[m].perm);
            }
            return result;
        };
    }
    function ensureSq1() {
        if (sq1Tables)
            return sq1Tables;
        const goalKey = sq1Phase1Key(SQ1_SOLVED);
        const phase1 = new Map();
        // Seed each slashable alignment of cube shape once.
        const bfsQueue = [SQ1_SOLVED];
        phase1.set(goalKey, { u: 0, d: 0, slashAfter: false });
        for (let u = -5; u <= 6; u++) {
            for (let d = -5; d <= 6; d++) {
                const s = sq1ApplyMove(SQ1_SOLVED, sq1UdMove(u, d));
                if (!sq1CanSlash(s))
                    continue;
                const k = sq1Phase1Key(s);
                if (phase1.has(k))
                    continue;
                phase1.set(k, { u: -u, d: -d, slashAfter: false });
                bfsQueue.push(s);
            }
        }
        for (let head = 0; head < bfsQueue.length; head++) {
            const cur = bfsQueue[head];
            // Reversing a slice and then rotating by (-u,-d) gives a predecessor.
            const beforeSlash = sq1ApplyMove(cur, SQ1_SLASH_MOVE);
            for (let u = -5; u <= 6; u++) {
                // Quick filter on top ring alone before inner d loop!
                const uShift = ((-u) % 12 + 12) % 12;
                if (beforeSlash[uShift] >= 16 || beforeSlash[(6 + uShift) % 12] >= 16)
                    continue;
                for (let d = -5; d <= 6; d++) {
                    const dShift = (d % 12 + 12) % 12; // applying -d to bot uses (k - (-d)) = k + d
                    if (beforeSlash[12 + dShift] >= 16 || beforeSlash[12 + (6 + dShift) % 12] >= 16)
                        continue;
                    const pred = sq1ApplyMove(beforeSlash, sq1UdMove(-u, -d));
                    const pKey = sq1Phase1Key(pred);
                    if (!phase1.has(pKey)) {
                        phase1.set(pKey, { u, d, slashAfter: true });
                        bfsQueue.push(pred);
                    }
                }
            }
        }
        // Compile cube-shape macros for Phase 2b (corners) & Phase 2c (pure edges)
        function parseSq1(str) {
            const r = SQ1.parse(str);
            if (!r.ok)
                throw Error('Bad SQ1 macro: ' + str);
            return r.moves;
        }
        function compileCubeMacro(moves) {
            const after = Twisty.tryMoves(SQ1, SQ1_SOLVED, moves);
            if (!after || sq1Phase1Key(after) !== goalKey)
                throw Error('Invalid SQ-1 macro');
            // cPerm[destSlot] = srcSlot (which of the 8 corner slots moved into destSlot)
            const cPerm = Uint8Array.from(SQ1_CORNER_SECTORS, k => SQ1_HOME_CORNERS.indexOf(after[k]));
            const ePerm = Uint8Array.from(SQ1_EDGE_SECTORS, k => SQ1_HOME_EDGES.indexOf(after[k]));
            return { moves, cPerm, ePerm };
        }
        const m2 = parseSq1('(1,0) / (-1,-1) / (0,1)');
        const mu30 = parseSq1('(1,0) / (3,0) / (-1,0)');
        const mu03 = parseSq1('(1,0) / (0,3) / (-1,0)');
        const md30 = parseSq1('(0,-1) / (3,0) / (0,1)');
        const md03 = parseSq1('(0,-1) / (0,3) / (0,1)');
        const cornerMacroList = [
            parseSq1('(3,0)'), parseSq1('(-3,0)'), parseSq1('(6,0)'),
            parseSq1('(0,3)'), parseSq1('(0,-3)'), parseSq1('(0,6)'),
            mu30, SQ1.invert(mu30),
            mu03, SQ1.invert(mu03),
            md30, SQ1.invert(md30),
            md03, SQ1.invert(md03),
            m2,
        ];
        const cornerMacros = cornerMacroList.map(compileCubeMacro);
        // Pure-edge macros: B + M2 + B^-1 fixes ALL 8 corners for ANY cube-shape sequence B!
        const conj = (b) => SQ1.simplify([...b, ...m2, ...SQ1.invert(b)]);
        const edgeMacroCandidates = [
            m2,
            conj(parseSq1('(3,0)')),
            conj(parseSq1('(0,3)')),
            conj([sq1UdMove(3, 3)]),
            // Break the opposite-pair symmetry to generate all even edge permutations.
            conj([sq1UdMove(6, 0)]),
            conj([sq1UdMove(3, 0), ...mu30]),
            conj(mu30),
            conj(SQ1.invert(mu30)),
            conj(md30),
            conj(SQ1.invert(md30)),
            conj(mu03),
            conj(md03),
        ];
        const edgeMacros = edgeMacroCandidates.map(moves => {
            const c = compileCubeMacro(moves);
            for (let i = 0; i < 8; i++) {
                if (c.cPerm[i] !== i)
                    throw Error('Edge macro moved corner');
            }
            return { moves: c.moves, ePerm: c.ePerm };
        });
        sq1Tables = { goalKey, phase1,
            corners: buildTable(cornerMacros.map(m => ({ moves: m.moves, perm: m.cPerm })), 40320),
            edges: buildTable(edgeMacros.map(m => ({ moves: m.moves, perm: m.ePerm })), 20160),
        };
        return sq1Tables;
    }
    function solveSq1(input) {
        if (SQ1.isSolved(input))
            return [];
        const turns = [SQ1_SLASH_MOVE];
        for (let u = -5; u <= 6; u++) {
            for (let d = -5; d <= 6; d++)
                if (u || d)
                    turns.push(sq1UdMove(u, d));
        }
        const short = shortSolution(SQ1, input, turns);
        if (short)
            return short;
        const { goalKey, phase1, corners, edges } = ensureSq1();
        let state = input;
        const out = [];
        const commit = (moves) => {
            for (const m of moves) {
                state = sq1ApplyMove(state, m);
                out.push(m);
            }
        };
        // Step 0: Ensure slashable if not already at goalKey
        if (sq1Phase1Key(state) !== goalKey && !sq1CanSlash(state)) {
            let aligned = false;
            for (let u = -5; u <= 6 && !aligned; u++) {
                for (let d = -5; d <= 6 && !aligned; d++) {
                    const mv = sq1UdMove(u, d);
                    const cand = sq1ApplyMove(state, mv);
                    if (sq1CanSlash(cand)) {
                        commit([mv]);
                        aligned = true;
                    }
                }
            }
        }
        // Phase 1: Follow table to Cube Shape + midFlipped===0 + even total parity
        let guard = 0;
        while (sq1Phase1Key(state) !== goalKey) {
            if (++guard > 32)
                throw Error('SQ-1 Phase 1 loop');
            const node = phase1.get(sq1Phase1Key(state));
            if (!node)
                throw Error('Unreachable SQ-1 shape');
            if (node.u !== 0 || node.d !== 0)
                commit([sq1UdMove(node.u, node.d)]);
            if (node.slashAfter)
                commit([SQ1_SLASH_MOVE]);
        }
        commit(corners(SQ1_CORNER_SECTORS.map(k => SQ1_HOME_CORNERS.indexOf(state[k]))));
        commit(edges(SQ1_EDGE_SECTORS.map(k => SQ1_HOME_EDGES.indexOf(state[k]))));
        if (!SQ1.isSolved(state))
            throw Error('SQ-1 unsolved after Phase 2');
        return SQ1.simplify(out);
    }
    TwistySolver.solveSq1 = solveSq1;
    function solve(puzzle, state) {
        switch (puzzle) {
            case 'pyraminx': return solvePyraminx(state);
            case 'skewb': return solveSkewb(state);
            case 'mastermorphix': return solveMastermorphix(state);
            case 'sq1': return solveSq1(state);
        }
    }
    TwistySolver.solve = solve;
})(TwistySolver || (TwistySolver = {}));

NxSolver.install();
}
