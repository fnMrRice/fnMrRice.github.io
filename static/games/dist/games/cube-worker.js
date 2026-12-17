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
    function solveMethods(n) {
        return n < 4 ? ['layer', 'fast'] : ['layer', 'reduction', 'fast'];
    }
    Rubik.solveMethods = solveMethods;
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
    function cyclePlanner(orbit, n, width) {
        const { slots } = orbit;
        // For corners and central edges the 24 slots are individual stickers,
        // ordered as in CORNER_FACELETS and EDGE_FACELETS. A-perm only moves
        // corners. The M commutator cycles central edges without touching
        // wings or turning side centers in layers we have already finished.
        const seed = width === 3
            ? { moves: alg3(Rubik.A_PERM), first: 0, second: 6, third: 9 }
            : width === 2
                ? { moves: alg3("M U R U' M' U R' U'"), first: 6, second: 16, third: 15 }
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
        return triplePlanner(slots.length, seed, generators, invert);
    }
    // Conjugate a known three-cycle onto any ordered triple of sticker slots.
    // Search lazily and reuse the same tree for all cycles in the orbit.
    function triplePlanner(size, seed, generators, inverse) {
        const id = (a, b, c) => (a * size + b) * size + c;
        const root = id(seed.first, seed.second, seed.third);
        const prev = new Int32Array(size ** 3).fill(-1), via = new Uint8Array(prev.length);
        const frontier = [root];
        prev[root] = root;
        let head = 0;
        return (a, b, c) => {
            const goal = id(a, b, c);
            while (prev[goal] === -1 && head < frontier.length) {
                const here = frontier[head++];
                const x = Math.floor(here / (size * size)), y = Math.floor(here / size) % size, z = here % size;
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
            return [...inverse(setup), ...seed.moves, ...setup];
        };
    }
    NxSolver.triplePlanner = triplePlanner;
    function pieceParity(dest, width) {
        return parity(dest.filter((_, i) => i % width === 0).map(v => Math.floor(v / width)));
    }
    // Keep the simple permutation-only planner for reduction and fast mode.
    function solveOrbit(orbit, n, dest) {
        if (parity(dest))
            throw Error('Invalid permutation parity');
        const moves = [];
        let plan;
        for (;;) {
            const a = dest.findIndex((v, i) => v !== i);
            if (a < 0)
                return moves;
            const b = dest[a];
            const c = dest[b] !== a ? dest[b] : dest.findIndex((v, i) => v !== i && i !== a && i !== b);
            plan ??= cyclePlanner(orbit, n, 1);
            moves.push(...plan(a, b, c));
            [dest[a], dest[b], dest[c]] = [dest[c], dest[a], dest[b]];
        }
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
    // ---- Layer-by-layer formulas for large cubes (N = 4..17) ----------------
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
    // Work from the lowest unfinished destination up. Each conjugated
    // three-cycle acts on just one orbit, so interleaving the plans by
    // physical height preserves every completed layer at formula boundaries.
    function planLayers(orbit, n, dest, width, emit) {
        const faces = Rubik.facelets(n);
        const height = (i) => faces[orbit.slots[i]].pos[1] + (n + 1) / 2;
        const order = dest.map((_, i) => i).filter(i => i % width === 0).sort((a, b) => height(a) - height(b));
        planCycles(dest, width, order, () => cyclePlanner(orbit, n, width), (i, moves) => emit(height(i), moves));
    }
    // Each piece occupies 'width' consecutive slots in cyclic sticker order.
    // dest[slot] is the home slot of the sticker currently occupying it.
    function planCycles(dest, width, order, makePlan, emit) {
        if (pieceParity(dest, width))
            throw Error('Invalid permutation parity');
        const piece = (i) => Math.floor(i / width);
        const shift = (i, d) => piece(i) * width + (i + d + width) % width;
        let plan;
        function cycle(a, b, c) {
            plan ??= makePlan();
            const moves = plan(a, b, c);
            for (let j = 0; j < width; j++) {
                const x = shift(a, j), y = shift(b, j), z = shift(c, j);
                [dest[x], dest[y], dest[z]] = [dest[z], dest[x], dest[y]];
            }
            return moves;
        }
        for (const b of order) {
            if (dest[b] === b)
                continue;
            const a = dest.indexOf(b);
            if (piece(a) !== piece(b)) {
                // Fill b and, when possible, also put its former occupant home.
                const c = piece(dest[b]) !== piece(a) ? dest[b] :
                    order.find(i => piece(i) !== piece(a) && i !== b && piece(dest[i]) !== piece(i));
                if (c === undefined)
                    throw Error('Unpaired swap');
                emit(b, cycle(a, b, c));
            }
            else {
                // Twist a pair in place. The spare is restored by the second cycle.
                const other = order.find(i => i !== b && dest[i] !== i);
                if (other === undefined)
                    throw Error('Unpaired orientation');
                const spare = order.slice().reverse().find(i => i !== b && i !== other);
                const target = shift(other, b - dest[b]);
                emit(b, [...cycle(b, other, spare), ...cycle(b, spare, target)]);
            }
        }
    }
    NxSolver.planCycles = planCycles;
    function solveLargeLayers(input) {
        const problem = Rubik.validate(input);
        if (problem)
            throw Error(problem);
        const moves = [], stages = [];
        if (Rubik.isSolved(input))
            return { moves, stages };
        const n = Rubik.orderOf(input);
        let state = input;
        function play(phase, sequence, layer) {
            const clean = Rubik.simplify(sequence);
            if (!clean.length)
                return;
            stages.push({ phase, ...(layer ? { layer } : {}), formula: format(clean), start: moves.length, count: clean.length });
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
        // Resolve global parity and fixed arrows before locking in the bottom.
        const orbits = Rubik.orbits(n);
        for (const orbit of orbits) {
            if (orbit.mates.length && parity(destinations(state, orbit))) {
                play('directWingParity', [layerTurn(0, orbit.offsets[0], 1, n)]);
            }
        }
        if (n % 2 && Rubik.directed(state)) {
            for (const seq of fixedCenters(state, n))
                play('arrowCenters', seq);
        }
        const layers = Array.from({ length: n }, () => []);
        const queue = (phase) => (layer, sequence) => {
            layers[layer - 1].push({ phase, sequence });
        };
        planLayers(corners, n, dest, 3, queue('directCorners'));
        if (n % 2) {
            const edges = orientedOrbit(n, 2);
            planLayers(edges, n, orientedTargets(state, edges, 2), 2, queue('directMidges'));
        }
        for (const orbit of orbits) {
            planLayers(orbit, n, destinations(state, orbit), 1, queue(orbit.mates.length ? 'directWings' : 'directCenters'));
        }
        layers.forEach((batch, i) => {
            for (const { phase, sequence } of batch)
                play(phase, sequence, i + 1);
        });
        if (!Rubik.isSolved(state))
            throw Error('Unsolved layer-by-layer state');
        return { moves, stages };
    }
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
    function solveStandard(input) {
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
    NxSolver.solveStandard = solveStandard;
    function install() {
        self.onmessage = ({ data }) => {
            try {
                if (data.puzzle) {
                    const puzzle = data.puzzle;
                    const { moves, stages } = TwistySolver.solveWithStages(puzzle, data.state, data.method);
                    self.postMessage({ id: data.id, ok: true, solution: Twisty.getPuzzle(puzzle).format(moves), stages });
                }
                else {
                    const n = Rubik.orderOf(data.state);
                    const method = data.method ?? 'fast';
                    if (!Rubik.solveMethods(n).includes(method))
                        throw Error('Unsupported solve method');
                    const { moves, stages } = method === 'fast' ? { moves: solve(data.state), stages: [] } :
                        method === 'layer' && n >= 4 ? solveLargeLayers(data.state) : solveStandard(data.state);
                    self.postMessage({ id: data.id, ok: true, solution: format(moves), stages });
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
                : orderMod === 5
                    ? (q === 1 ? '' : q === 2 ? '2' : q === 3 ? "2'" : "'")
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
    // ---- 5. 2-Layer SQ (二层 SQ) & 4-Layer Super SQ-1 (四层 SQ) --------------
    function buildSqSlabPieces(yMin, yMax, idOffset, hideCap) {
        const s = SQ1_S;
        const n15Neg = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
        const ray15ToSmall = [-Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
        const ray15ToLarge = [Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
        const ray75ToSmall = [-Math.sin(Math.PI / 12), 0, Math.cos(Math.PI / 12)];
        const out = [];
        for (let c = 0; c < 8; c++) {
            const [capC, wallSmallC, wallLargeC] = SQ1_CORNER_COLORS[c];
            let poly = makeCubeSolid(s).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: hideCap ? -1 : capC };
                if (f.tag === 2)
                    return { ...f, tag: wallSmallC };
                if (f.tag === 1)
                    return { ...f, tag: wallLargeC };
                return { ...f, tag: -1 };
            });
            poly = clipPolyhedron(poly, [0, 1, 0], yMax);
            poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
            poly = clipPolyhedron(poly, ray15ToSmall, -SQ1_GAP);
            poly = clipPolyhedron(poly, Twisty.vScale(ray75ToSmall, -1), -SQ1_GAP);
            out.push(buildPieceSpec(idOffset + c, poly, 0.034, 0.005));
        }
        for (let e = 0; e < 8; e++) {
            const [capC, wallC] = SQ1_EDGE_COLORS[e];
            let poly = makeCubeSolid(s).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: hideCap ? -1 : capC };
                if (f.tag === 2)
                    return { ...f, tag: wallC };
                return { ...f, tag: -1 };
            });
            poly = clipPolyhedron(poly, [0, 1, 0], yMax);
            poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
            poly = clipPolyhedron(poly, n15Neg, -SQ1_GAP);
            poly = clipPolyhedron(poly, ray15ToLarge, -SQ1_GAP);
            out.push(buildPieceSpec(idOffset + 8 + e, poly, 0.032, 0.005));
        }
        return out;
    }
    const sq2Pieces = buildSqSlabPieces(SQ1_GAP, SQ1_S, 0, false);
    Twisty.SQ2 = {
        ...Twisty.SQ1,
        id: 'sq2',
        pieces: sq2Pieces,
        isSolved(state) {
            for (let i = 0; i < 24; i++)
                if (state[i] !== Twisty.SQ1_SOLVED[i])
                    return false;
            return true;
        },
        poses(state) {
            const out = new Array(16);
            for (let k = 0; k < 12; k++) {
                const tp = state[k];
                if (tp < 16)
                    out[tp] = { meshId: tp, quat: sq1PieceQuat(tp, false, k) };
                const bp = state[12 + k];
                if (bp < 16)
                    out[bp] = { meshId: bp, quat: sq1PieceQuat(bp, true, k) };
            }
            return out;
        },
        animFor(state, move) {
            const anim = Twisty.SQ1.animFor(state, move);
            return {
                ...anim,
                movingMeshIds: anim.movingMeshIds.filter(id => id < 16),
            };
        },
    };
    // 4-Layer Super Square-1:
    //   state[0..23]  = outer top & bottom rings
    //   state[24..47] = inner upper & lower rings
    //   state[48]     = slash parity (0 or 1)
    const sq4Pieces = [
        ...buildSqSlabPieces(SQ1_S / 2 + SQ1_GAP, SQ1_S, 0, false),
        ...buildSqSlabPieces(SQ1_GAP, SQ1_S / 2 - SQ1_GAP, 16, true),
    ];
    Twisty.SQ4_SOLVED = [
        ...Twisty.SQ1_SOLVED.slice(0, 24),
        ...Twisty.SQ1_SOLVED.slice(0, 24),
        0,
    ];
    function sq4CanSlash(state) {
        return state[0] < 16 && state[6] < 16 && state[12] < 16 && state[18] < 16
            && state[24] < 16 && state[30] < 16 && state[36] < 16 && state[42] < 16;
    }
    Twisty.sq4CanSlash = sq4CanSlash;
    function sq4InnerMove(u, d) {
        const nu = normSq1Angle(u), nd = normSq1Angle(d);
        return { token: `[${nu},${nd}]`, kind: 'inner', u: nu, d: nd };
    }
    Twisty.sq4InnerMove = sq4InnerMove;
    function sq4ApplyMove(state, move) {
        if (move.kind === 'slash' || move.token === '/') {
            if (!sq4CanSlash(state))
                return state;
            const outer = sq1ApplyMove([...state.slice(0, 24), 0], Twisty.SQ1_SLASH_MOVE);
            const inner = sq1ApplyMove([...state.slice(24, 48), 0], Twisty.SQ1_SLASH_MOVE);
            return [...outer.slice(0, 24), ...inner.slice(0, 24), state[48] ^ 1];
        }
        const u = move.u ?? 0, d = move.d ?? 0;
        if (u === 0 && d === 0)
            return state;
        if (move.kind === 'inner') {
            const inner = sq1ApplyMove([...state.slice(24, 48), 0], sq1UdMove(u, d));
            return [...state.slice(0, 24), ...inner.slice(0, 24), state[48]];
        }
        const outer = sq1ApplyMove([...state.slice(0, 24), 0], sq1UdMove(u, d));
        return [...outer.slice(0, 24), ...state.slice(24, 48), state[48]];
    }
    Twisty.sq4ApplyMove = sq4ApplyMove;
    Twisty.SQ4 = {
        id: 'sq4',
        colors: SIX_COLORS,
        quickMoves: ['/', '(1,0)', '(-1,0)', '(0,1)', '(0,-1)', '[1,0]', '[-1,0]', '[0,1]', '[0,-1]'],
        cameraDist: 10.8,
        pieces: sq4Pieces,
        solved: () => Twisty.SQ4_SOLVED.slice(),
        isSolved(state) {
            for (let i = 0; i < 48; i++)
                if (state[i] !== Twisty.SQ4_SOLVED[i])
                    return false;
            return true;
        },
        applyMove: sq4ApplyMove,
        applyMoves(state, moves) {
            let s = state;
            for (const m of moves)
                s = sq4ApplyMove(s, m);
            return s;
        },
        canApply(state, move) {
            return (move.kind === 'slash' || move.token === '/') ? sq4CanSlash(state) : true;
        },
        invert(moves) {
            return moves.slice().reverse().map(m => (m.kind === 'slash' || m.token === '/') ? Twisty.SQ1_SLASH_MOVE
                : m.kind === 'inner' ? sq4InnerMove(-(m.u ?? 0), -(m.d ?? 0))
                    : sq1UdMove(-(m.u ?? 0), -(m.d ?? 0)));
        },
        format: moves => moves.map(m => m.token).join(' '),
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
                    if (!isSl && !lastSl && last.kind === m.kind) {
                        const u = normSq1Angle((last.u ?? 0) + (m.u ?? 0));
                        const d = normSq1Angle((last.d ?? 0) + (m.d ?? 0));
                        out.pop();
                        if (u !== 0 || d !== 0)
                            out.push(m.kind === 'inner' ? sq4InnerMove(u, d) : sq1UdMove(u, d));
                        continue;
                    }
                }
                out.push(isSl ? Twisty.SQ1_SLASH_MOVE : m.kind === 'inner' ? sq4InnerMove(m.u ?? 0, m.d ?? 0) : sq1UdMove(m.u ?? 0, m.d ?? 0));
            }
            return out;
        },
        parse(input, limit = 1000) {
            let i = 0;
            const text = input.trim();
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
                if (ch === '(' || ch === '[') {
                    const re = ch === '(' ? /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/ : /^\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/;
                    const m = re.exec(text.slice(i));
                    if (!m)
                        return fail(i);
                    const u = Number(m[1]), d = Number(m[2]);
                    if (Math.abs(u) > 99 || Math.abs(d) > 99)
                        return fail(i);
                    const mv = ch === '[' ? sq4InnerMove(u, d) : sq1UdMove(u, d);
                    if (mv.u !== 0 || mv.d !== 0)
                        out.push(mv);
                    i += m[0].length;
                    continue;
                }
                return fail(i);
            }
            return { ok: true, moves: out };
        },
        scramble(rand = Math.random) {
            let s = Twisty.SQ4_SOLVED;
            const raw = [];
            const pickLayer = (half) => {
                const opts = [];
                for (let u = -5; u <= 6; u++) {
                    for (let d = -5; d <= 6; d++) {
                        const test = sq1ApplyMove([...half, 0], sq1UdMove(u, d));
                        if (sq1CanSlash(test))
                            opts.push([u, d]);
                    }
                }
                return opts[Math.floor(rand() * opts.length)];
            };
            for (let step = 0; step < 12; step++) {
                const [ou, od] = pickLayer(s.slice(0, 24));
                if (ou || od) {
                    const mv = sq1UdMove(ou, od);
                    raw.push(mv);
                    s = sq4ApplyMove(s, mv);
                }
                const [iu, id] = pickLayer(s.slice(24, 48));
                if (iu || id) {
                    const mv = sq4InnerMove(iu, id);
                    raw.push(mv);
                    s = sq4ApplyMove(s, mv);
                }
                raw.push(Twisty.SQ1_SLASH_MOVE);
                s = sq4ApplyMove(s, Twisty.SQ1_SLASH_MOVE);
            }
            return this.simplify(raw);
        },
        poses(state) {
            const out = new Array(32);
            for (let k = 0; k < 12; k++) {
                const otp = state[k];
                if (otp < 16)
                    out[otp] = { meshId: otp, quat: sq1PieceQuat(otp, false, k) };
                const obp = state[12 + k];
                if (obp < 16)
                    out[obp] = { meshId: obp, quat: sq1PieceQuat(obp, true, k) };
                const itp = state[24 + k];
                if (itp < 16)
                    out[16 + itp] = { meshId: 16 + itp, quat: sq1PieceQuat(itp, false, k) };
                const ibp = state[36 + k];
                if (ibp < 16)
                    out[16 + ibp] = { meshId: 16 + ibp, quat: sq1PieceQuat(ibp, true, k) };
            }
            return out;
        },
        animFor(state, move) {
            if (move.kind === 'slash' || move.token === '/') {
                if (!sq4CanSlash(state))
                    return { axis: Twisty.SQ1_SLASH_AXIS, angle: 0, movingMeshIds: [] };
                const moving = [];
                for (let k = 0; k < 6; k++) {
                    if (state[k] < 16)
                        moving.push(state[k]);
                    if (state[12 + k] < 16)
                        moving.push(state[12 + k]);
                    if (state[24 + k] < 16)
                        moving.push(16 + state[24 + k]);
                    if (state[36 + k] < 16)
                        moving.push(16 + state[36 + k]);
                }
                return { axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
            }
            const isInner = move.kind === 'inner';
            const off = isInner ? 24 : 0, idOff = isInner ? 16 : 0;
            const u = move.u ?? 0, d = move.d ?? 0;
            const topIds = [], botIds = [];
            for (let k = 0; k < 12; k++) {
                if (u !== 0 && state[off + k] < 16)
                    topIds.push(idOff + state[off + k]);
                if (d !== 0 && state[off + 12 + k] < 16)
                    botIds.push(idOff + state[off + 12 + k]);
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
            const isInner = meshId >= 16;
            const pid = isInner ? meshId - 16 : meshId;
            const off = isInner ? 24 : 0;
            const mk = isInner ? sq4InnerMove : sq1UdMove;
            let inTop = -1, inBot = -1;
            for (let k = 0; k < 12; k++) {
                if (state[off + k] === pid)
                    inTop = k;
                if (state[off + 12 + k] === pid)
                    inBot = k;
            }
            if (inTop >= 0) {
                list.push({ move: mk(1, 0), axis: [0, 1, 0], angle: -Math.PI / 6 });
                list.push({ move: mk(-1, 0), axis: [0, 1, 0], angle: Math.PI / 6 });
                if (inTop < 6 && sq4CanSlash(state)) {
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                }
            }
            else if (inBot >= 0) {
                list.push({ move: mk(0, 1), axis: [0, 1, 0], angle: Math.PI / 6 });
                list.push({ move: mk(0, -1), axis: [0, 1, 0], angle: -Math.PI / 6 });
                if (inBot < 6 && sq4CanSlash(state)) {
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                }
            }
            return list;
        },
        serialize: s => s.join(','),
        deserialize(raw) {
            const p = raw.split(',').map(Number);
            if (p.length !== 49 || (p[48] !== 0 && p[48] !== 1))
                return null;
            if (!Twisty.SQ1.deserialize([...p.slice(0, 24), 0].join(',')))
                return null;
            if (!Twisty.SQ1.deserialize([...p.slice(24, 48), 0].join(',')))
                return null;
            return p;
        },
    };
    // ---- 6. Mirror Cube (镜面魔方 — Asymmetric 3x3 Shape Mod) -----------------
    const MIRROR_COLORS = ['#e6edf5', '#d9e3ee', '#cfdbe8', '#ecf2f8', '#c6d3e3', '#dee7f1'];
    const MIRROR_GAP = 0.016;
    // Middle layer strictly centered on (0,0,0) so 90° turns align core cleanly with zero overlap.
    const MIRROR_BOUNDS = [
        [-0.90, -0.39, 0.39, 1.38], // X: L=0.51, M=0.78, R=0.99
        [-1.04, -0.42, 0.42, 1.24], // Y: D=0.62, E=0.84, U=0.82
        [-1.14, -0.45, 0.45, 1.12], // Z: B=0.69, S=0.90, F=0.67
    ];
    Twisty.MIRROR_SLOTS = [];
    const mirrorPieces = (() => {
        const out = [];
        for (const ix of [-1, 0, 1]) {
            for (const iy of [-1, 0, 1]) {
                for (const iz of [-1, 0, 1]) {
                    if (ix === 0 && iy === 0 && iz === 0)
                        continue;
                    const x0 = MIRROR_BOUNDS[0][ix + 1] + MIRROR_GAP, x1 = MIRROR_BOUNDS[0][ix + 2] - MIRROR_GAP;
                    const y0 = MIRROR_BOUNDS[1][iy + 1] + MIRROR_GAP, y1 = MIRROR_BOUNDS[1][iy + 2] - MIRROR_GAP;
                    const z0 = MIRROR_BOUNDS[2][iz + 1] + MIRROR_GAP, z1 = MIRROR_BOUNDS[2][iz + 2] - MIRROR_GAP;
                    const faces = [
                        { normal: [0, 1, 0], tag: iy === 1 ? 0 : -1, verts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] },
                        { normal: [1, 0, 0], tag: ix === 1 ? 1 : -1, verts: [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]] },
                        { normal: [0, 0, 1], tag: iz === 1 ? 2 : -1, verts: [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]] },
                        { normal: [0, -1, 0], tag: iy === -1 ? 3 : -1, verts: [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]] },
                        { normal: [-1, 0, 0], tag: ix === -1 ? 4 : -1, verts: [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]] },
                        { normal: [0, 0, -1], tag: iz === -1 ? 5 : -1, verts: [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]] },
                    ];
                    const spec = buildPieceSpec(out.length, faces, 0.036, 0.005);
                    Twisty.MIRROR_SLOTS.push({ meshId: out.length, ix, iy, iz });
                    out.push(spec);
                }
            }
        }
        return out;
    })();
    const mirrorTurnDefs = (() => {
        const specs = [
            { base: 'R', axis: [1, 0, 0], cwSign: -1, selects: c => c[0] > 0.39 },
            { base: 'L', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] < -0.39 },
            { base: 'U', axis: [0, 1, 0], cwSign: -1, selects: c => c[1] > 0.42 },
            { base: 'D', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] < -0.42 },
            { base: 'F', axis: [0, 0, 1], cwSign: -1, selects: c => c[2] > 0.45 },
            { base: 'B', axis: [0, 0, -1], cwSign: -1, selects: c => c[2] < -0.45 },
            { base: 'M', axis: [-1, 0, 0], cwSign: -1, selects: c => Math.abs(c[0]) <= 0.39 },
            { base: 'E', axis: [0, -1, 0], cwSign: -1, selects: c => Math.abs(c[1]) <= 0.42 },
            { base: 'S', axis: [0, 0, 1], cwSign: -1, selects: c => Math.abs(c[2]) <= 0.45 },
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
                defs.push({ token: sp.base + suffix, base: sp.base, turns, axis: sp.axis, angle, rotIdx, selects: sp.selects });
            }
        }
        return defs;
    })();
    Twisty.MIRROR = (() => {
        const base = makePolyAdapter({
            id: 'mirror',
            colors: MIRROR_COLORS,
            cameraDist: 11.4,
            faceCount: 6,
            group: Twisty.CUBE_GROUP,
            pieces: mirrorPieces,
            turnDefs: mirrorTurnDefs,
            quickMoves: ['R', 'L', 'U', 'D', 'F', 'B', "R'", "L'", "U'", "D'", "F'", "B'"],
            orderMod: 4,
            scrambleMoves: ['R', 'L', 'U', 'D', 'F', 'B'],
            scrambleLen: 22,
        });
        return {
            ...base,
            // Mirror Cube is solved when all corners & edges share one global rotation G
            // and every rectangular center is aligned (0° or 180° around its own face normal).
            isSolved(state) {
                const g = state[0]; // (-1,-1,-1) corner sets the global cube frame
                const gInv = Twisty.CUBE_GROUP.inv[g];
                for (let i = 0; i < Twisty.MIRROR_SLOTS.length; i++) {
                    const rel = Twisty.CUBE_GROUP.mul[gInv][state[i]];
                    const sl = Twisty.MIRROR_SLOTS[i];
                    const isCenter = Math.abs(sl.ix) + Math.abs(sl.iy) + Math.abs(sl.iz) === 1;
                    if (!isCenter) {
                        if (rel !== 0)
                            return false;
                    }
                    else {
                        // Center must remain on its own axis and not be rotated by 90°/270°
                        const q = Twisty.CUBE_GROUP.quats[rel];
                        const axis = [sl.ix, sl.iy, sl.iz];
                        const ortho = sl.ix ? [0, 1, 0] : [1, 0, 0];
                        if (Twisty.vDot(qRot(q, axis), axis) < 0.99)
                            return false;
                        if (Math.abs(Twisty.vDot(qRot(q, ortho), ortho)) < 0.99)
                            return false;
                    }
                }
                return true;
            },
            swipeCandidates(state, meshId) {
                return base.swipeCandidates(state, meshId).filter(c => !'xyz'.includes(c.move.base));
            },
        };
    })();
    // ---- 7. Megaminx (五魔方 — 12-Face Regular Dodecahedron) -----------------
    const MEGA_COLORS = [
        '#f8fafc', // 0 U: White
        '#08bc76', // 1 F: Green
        '#ef3344', // 2 R: Red
        '#1874ee', // 3 E: Blue
        '#ffdb19', // 4 C: Yellow
        '#a855f7', // 5 L: Purple
        '#64748b', // 6 D: Grey
        '#ec4899', // 7 b: Pink
        '#f97316', // 8 l: Orange
        '#38bdf8', // 9 r: Sky Blue
        '#bef264', // 10 e: Lime
        '#fbbf24', // 11 c: Cream/Amber
    ];
    const MEGA_COS = 1 / Math.sqrt(5), MEGA_SIN = 2 / Math.sqrt(5);
    Twisty.MEGA_NORMALS = (() => {
        const out = [[0, 1, 0]];
        for (let k = 0; k < 5; k++) {
            const a = (k * 2 * Math.PI) / 5;
            out.push([MEGA_SIN * Math.sin(a), MEGA_COS, MEGA_SIN * Math.cos(a)]);
        }
        out.push([0, -1, 0]);
        for (let k = 0; k < 5; k++) {
            const a = ((k + 2.5) * 2 * Math.PI) / 5;
            out.push([MEGA_SIN * Math.sin(a), -MEGA_COS, MEGA_SIN * Math.cos(a)]);
        }
        return out;
    })();
    Twisty.ICOSA_GROUP = buildRotGroup([
        qFromAxisAngle(Twisty.MEGA_NORMALS[0], -2 * Math.PI / 5),
        qFromAxisAngle(Twisty.MEGA_NORMALS[1], -2 * Math.PI / 5),
    ]);
    const MEGA_R = 1.24;
    const MEGA_CUT = 0.675 * MEGA_R;
    const MEGA_GAP = 0.013;
    const megaPieces = (() => {
        let dodeca = makeCubeSolid(3.0).map(f => ({ ...f, tag: -1 }));
        for (let i = 0; i < 12; i++) {
            dodeca = clipPolyhedron(dodeca, Twisty.MEGA_NORMALS[i], MEGA_R).map(f => f.tag === -1 && Twisty.vDot(f.normal, Twisty.MEGA_NORMALS[i]) > 0.999 ? { ...f, tag: i } : f);
        }
        const adj = Array.from({ length: 12 }, (_, i) => Array.from({ length: 12 }, (__, j) => j).filter(j => j !== i && Twisty.vDot(Twisty.MEGA_NORMALS[i], Twisty.MEGA_NORMALS[j]) > 0.4));
        const out = [];
        const buildFromActive = (active) => {
            const activeSet = new Set(active);
            let poly = dodeca;
            for (const i of active) {
                poly = clipPolyhedron(poly, Twisty.vScale(Twisty.MEGA_NORMALS[i], -1), -(MEGA_CUT + MEGA_GAP));
                if (!poly.length)
                    return;
            }
            // Clip away neighboring layers not in active
            const neigh = new Set();
            for (const i of active)
                for (const j of adj[i])
                    if (!activeSet.has(j))
                        neigh.add(j);
            for (const j of neigh) {
                poly = clipPolyhedron(poly, Twisty.MEGA_NORMALS[j], MEGA_CUT - MEGA_GAP);
                if (!poly.length)
                    return;
            }
            const spec = buildPieceSpec(out.length, poly, 0.032, 0.005);
            if (spec && spec.stickers.length > 0)
                out.push(spec);
        };
        // 12 centers
        for (let i = 0; i < 12; i++)
            buildFromActive([i]);
        // 30 edges
        for (let i = 0; i < 12; i++) {
            for (const j of adj[i])
                if (j > i)
                    buildFromActive([i, j]);
        }
        // 20 corners
        for (let i = 0; i < 12; i++) {
            for (const j of adj[i]) {
                if (j <= i)
                    continue;
                for (const k of adj[j]) {
                    if (k > j && adj[i].includes(k))
                        buildFromActive([i, j, k]);
                }
            }
        }
        return out;
    })();
    const MEGA_BASES = ['U', 'F', 'R', 'E', 'C', 'L', 'D', 'b', 'l', 'r', 'e', 'c'];
    const megaTurnDefs = (() => {
        const defs = [];
        for (let i = 0; i < 12; i++) {
            const base = MEGA_BASES[i], axis = Twisty.MEGA_NORMALS[i];
            for (const turns of [1, 2, 3, 4]) {
                const signed = turns > 2 ? turns - 5 : turns;
                const angle = -signed * (2 * Math.PI / 5);
                const rotIdx = Twisty.ICOSA_GROUP.find(qFromAxisAngle(axis, angle));
                const suffix = turns === 1 ? '' : turns === 2 ? '2' : turns === 3 ? "2'" : "'";
                defs.push({
                    token: base + suffix,
                    base, turns, axis, angle, rotIdx,
                    selects: c => Twisty.vDot(axis, c) > MEGA_CUT,
                });
            }
        }
        return defs;
    })();
    Twisty.MEGAMINX = (() => {
        const base = makePolyAdapter({
            id: 'megaminx',
            colors: MEGA_COLORS,
            cameraDist: 10.6,
            faceCount: 12,
            group: Twisty.ICOSA_GROUP,
            pieces: megaPieces,
            turnDefs: megaTurnDefs,
            quickMoves: ['U', 'F', 'R', 'L', 'E', 'C', "U'", "F'", "R'", "L'", "E'", "C'"],
            orderMod: 5,
            scrambleMoves: [...MEGA_BASES],
            scrambleLen: 24,
        });
        // Override format/invert/parse suffix handling cleanly for order-5 (1='', 2='2', 3="2'", 4="'")
        const mk = (b, t) => {
            const q = ((t % 5) + 5) % 5;
            const suf = q === 1 ? '' : q === 2 ? '2' : q === 3 ? "2'" : "'";
            return { token: b + suf, base: b, turns: q };
        };
        return {
            ...base,
            invert: moves => moves.slice().reverse().map(m => mk(m.base, 5 - (m.turns ?? 1))),
            simplify(moves) {
                const out = [];
                for (const m of moves) {
                    const last = out[out.length - 1];
                    if (last && last.base === m.base) {
                        const q = ((last.turns ?? 1) + (m.turns ?? 1)) % 5;
                        out.pop();
                        if (q > 0)
                            out.push(mk(m.base, q));
                    }
                    else
                        out.push(mk(m.base, m.turns ?? 1));
                }
                return out;
            },
            scramble(rand = Math.random) {
                const out = [];
                let prev = '';
                for (let i = 0; i < 24; i++) {
                    const choices = MEGA_BASES.filter(b => b !== prev);
                    const b = choices[Math.floor(rand() * choices.length)];
                    prev = b;
                    out.push(mk(b, 1 + Math.floor(rand() * 4)));
                }
                return out;
            },
        };
    })();
    // ---- 8. Gear Cube Series (齿轮魔方：正方 / 圆柱 / 球) --------------------
    // State layout (38 ints):
    //   state[0..25]  = CUBE_GROUP rotation index (0..23) of each of the 26 cubies
    //   state[26..37] = local gear-tooth spin (0..5, multiples of 60°) of the 12 edges
    const GEAR_S = 1.08;
    const GEAR_SPLIT = 0.36;
    const GEAR_GAP = 0.018;
    Twisty.GEAR_SCRAMBLE_LENGTH = 12;
    Twisty.GEAR_SLOTS = [];
    Twisty.GEAR_EDGE_INDICES = [];
    const gearPieces = (() => {
        const out = [];
        const bounds = [-GEAR_S, -GEAR_SPLIT, GEAR_SPLIT, GEAR_S];
        for (const ix of [-1, 0, 1]) {
            for (const iy of [-1, 0, 1]) {
                for (const iz of [-1, 0, 1]) {
                    if (ix === 0 && iy === 0 && iz === 0)
                        continue;
                    const x0 = bounds[ix + 1] + GEAR_GAP, x1 = bounds[ix + 2] - GEAR_GAP;
                    const y0 = bounds[iy + 1] + GEAR_GAP, y1 = bounds[iy + 2] - GEAR_GAP;
                    const z0 = bounds[iz + 1] + GEAR_GAP, z1 = bounds[iz + 2] - GEAR_GAP;
                    let faces = [
                        { normal: [0, 1, 0], tag: iy === 1 ? 0 : -1, verts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] },
                        { normal: [1, 0, 0], tag: ix === 1 ? 1 : -1, verts: [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]] },
                        { normal: [0, 0, 1], tag: iz === 1 ? 2 : -1, verts: [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]] },
                        { normal: [0, -1, 0], tag: iy === -1 ? 3 : -1, verts: [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]] },
                        { normal: [-1, 0, 0], tag: ix === -1 ? 4 : -1, verts: [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]] },
                        { normal: [0, 0, -1], tag: iz === -1 ? 5 : -1, verts: [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]] },
                    ];
                    const isEdge = Math.abs(ix) + Math.abs(iy) + Math.abs(iz) === 2;
                    if (isEdge) {
                        // Recessed gear wheel core along the shaft axis; twisty-view adds 6 protruding 3D gear teeth!
                        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
                        const chamfer = 0.30;
                        const dirs = ix === 0
                            ? [[0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1]]
                            : iy === 0
                                ? [[1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1]]
                                : [[1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0]];
                        for (const d of dirs) {
                            const u = vNorm(d);
                            const limit = Twisty.vDot(u, [cx, cy, cz]) + chamfer;
                            faces = clipPolyhedron(faces, u, limit);
                        }
                        Twisty.GEAR_EDGE_INDICES.push(out.length);
                    }
                    const spec = buildPieceSpec(out.length, faces, isEdge ? 0.044 : 0.048, 0.005);
                    Twisty.GEAR_SLOTS.push({ meshId: out.length, ix, iy, iz });
                    out.push(spec);
                }
            }
        }
        return out;
    })();
    const GEAR_EDGE_SLOT_OF = new Map(Twisty.GEAR_EDGE_INDICES.map((m, i) => [m, i]));
    const GEAR_AXES = [
        { base: 'R', axis: [1, 0, 0], coord: 0 },
        { base: 'U', axis: [0, 1, 0], coord: 1 },
        { base: 'F', axis: [0, 0, 1], coord: 2 },
    ];
    function gearApply(state, move) {
        const def = GEAR_AXES.find(a => a.base === move.base);
        if (!def)
            return state;
        const dir = move.turns === 2 ? -1 : 1; // 1 = CW (+180° face, +90° middle, +60° gear spin), 2 (') = inverse
        const rot180 = Twisty.CUBE_GROUP.find(qFromAxisAngle(def.axis, Math.PI));
        const rot90 = Twisty.CUBE_GROUP.find(qFromAxisAngle(def.axis, -dir * Math.PI / 2));
        const next = state.slice();
        for (let i = 0; i < 26; i++) {
            const r = state[i];
            const c = qRot(Twisty.CUBE_GROUP.quats[r], gearPieces[i].homeCenter);
            const val = c[def.coord];
            if (val > GEAR_SPLIT) {
                next[i] = Twisty.CUBE_GROUP.mul[rot180][r];
            }
            else if (Math.abs(val) <= GEAR_SPLIT) {
                next[i] = Twisty.CUBE_GROUP.mul[rot90][r];
                const eIdx = GEAR_EDGE_SLOT_OF.get(i);
                if (eIdx !== undefined) {
                    next[26 + eIdx] = (state[26 + eIdx] + (dir === 1 ? 1 : 5)) % 6;
                }
            }
        }
        return next;
    }
    function makeGearAdapter(id) {
        const mk = (b, t) => ({ token: b + (t === 2 ? "'" : ''), base: b, turns: t });
        return {
            id,
            colors: SIX_COLORS,
            quickMoves: ['R', 'U', 'F', "R'", "U'", "F'"],
            cameraDist: 10.6,
            pieces: gearPieces,
            solved: () => new Array(38).fill(0),
            isSolved(state) {
                // All 12 geared edges must have spin === 0 (or 3 = 180°? No, 180° swaps the 2 edge colors!)
                for (let e = 0; e < 12; e++)
                    if (state[26 + e] !== 0)
                        return false;
                return polyhedralSolved(gearPieces, Twisty.CUBE_GROUP, state.slice(0, 26), 6);
            },
            applyMove: gearApply,
            applyMoves(state, moves) {
                let s = state;
                for (const m of moves)
                    s = gearApply(s, m);
                return s;
            },
            canApply: () => true,
            invert: moves => moves.slice().reverse().map(m => mk(m.base, m.turns === 2 ? 1 : 2)),
            format: moves => moves.map(m => m.token).join(' '),
            simplify(moves) {
                const out = [];
                for (const m of moves) {
                    const last = out[out.length - 1];
                    if (last && last.base === m.base && last.turns !== m.turns)
                        out.pop();
                    else
                        out.push(mk(m.base, m.turns ?? 1));
                }
                return out;
            },
            parse(input, limit = 1000) {
                const text = input.replace(/[’′‘`´]/g, "'").trim();
                let i = 0;
                const out = [];
                const fail = (at) => {
                    const m = /^\S+/.exec(text.slice(at));
                    return { ok: false, index: at, token: m ? m[0] : text.slice(at, at + 1) };
                };
                while (i < text.length) {
                    while (i < text.length && /[\s,;]/.test(text[i]))
                        i++;
                    if (i >= text.length)
                        break;
                    const start = i, ch = text[i];
                    if (!'RUF'.includes(ch))
                        return fail(start);
                    i++;
                    let digits = '';
                    while (i < text.length && /\d/.test(text[i]))
                        digits += text[i++];
                    let prime = false;
                    while (text[i] === "'") {
                        prime = !prime;
                        i++;
                    }
                    const count = digits ? Number(digits) : 1;
                    if (count > 24 || out.length + count > limit)
                        return fail(start);
                    for (let k = 0; k < count; k++)
                        out.push(mk(ch, prime ? 2 : 1));
                }
                return { ok: true, moves: out };
            },
            scramble(rand = Math.random) {
                const out = [];
                let prev = '';
                for (let i = 0; i < Twisty.GEAR_SCRAMBLE_LENGTH; i++) {
                    const choices = ['R', 'U', 'F'].filter(b => b !== prev);
                    const b = choices[Math.floor(rand() * choices.length)];
                    prev = b;
                    out.push(mk(b, rand() < 0.5 ? 1 : 2));
                }
                return out;
            },
            poses(state) {
                return gearPieces.map((_, i) => {
                    const orbitQ = Twisty.CUBE_GROUP.quats[state[i]];
                    const eIdx = GEAR_EDGE_SLOT_OF.get(i);
                    if (eIdx === undefined || state[26 + eIdx] === 0)
                        return { meshId: i, quat: orbitQ };
                    const sl = Twisty.GEAR_SLOTS[i];
                    const shaft = sl.ix === 0 ? [1, 0, 0] : sl.iy === 0 ? [0, 1, 0] : [0, 0, 1];
                    const spinQ = qFromAxisAngle(shaft, -state[26 + eIdx] * (Math.PI / 3));
                    return { meshId: i, quat: orbitQ, spin: spinQ };
                });
            },
            animFor(state, move) {
                const def = GEAR_AXES.find(a => a.base === move.base);
                if (!def)
                    return { axis: [1, 0, 0], angle: 0, movingMeshIds: [] };
                const dir = move.turns === 2 ? -1 : 1;
                const outerIds = [], midIds = [];
                for (let i = 0; i < 26; i++) {
                    const c = qRot(Twisty.CUBE_GROUP.quats[state[i]], gearPieces[i].homeCenter);
                    if (c[def.coord] > GEAR_SPLIT)
                        outerIds.push(i);
                    else if (Math.abs(c[def.coord]) <= GEAR_SPLIT)
                        midIds.push(i);
                }
                return {
                    axis: def.axis,
                    angle: -dir * Math.PI,
                    movingMeshIds: outerIds,
                    extra: { axis: def.axis, angle: -dir * (Math.PI / 2), movingMeshIds: midIds },
                };
            },
            swipeCandidates(state, meshId) {
                const c = qRot(Twisty.CUBE_GROUP.quats[state[meshId]], gearPieces[meshId].homeCenter);
                const list = [];
                for (const def of GEAR_AXES) {
                    if (c[def.coord] > -GEAR_SPLIT) {
                        list.push({ move: mk(def.base, 1), axis: def.axis, angle: -Math.PI });
                        list.push({ move: mk(def.base, 2), axis: def.axis, angle: Math.PI });
                    }
                }
                return list;
            },
            serialize: s => s.join(','),
            deserialize(raw) {
                const p = raw.split(',').map(Number);
                if (p.length !== 38)
                    return null;
                for (let i = 0; i < 26; i++)
                    if (!Number.isInteger(p[i]) || p[i] < 0 || p[i] >= 24)
                        return null;
                for (let i = 26; i < 38; i++)
                    if (!Number.isInteger(p[i]) || p[i] < 0 || p[i] >= 6)
                        return null;
                return p;
            },
        };
    }
    Twisty.GEAR = makeGearAdapter('gear');
    Twisty.GEARCYL = makeGearAdapter('gearcyl');
    Twisty.GEARBALL = makeGearAdapter('gearball');
    // ---- 9. N-Order Pyraminx (2..5) & 2D Triforce Net Projection ------------
    Twisty.PYRA_NET_FACES = [
        { id: 'F', color: 0, normal: Twisty.vScale(Twisty.PYRA_VERTS[3], -1), verts: [Twisty.PYRA_VERTS[0], Twisty.PYRA_VERTS[1], Twisty.PYRA_VERTS[2]] },
        { id: 'R', color: 2, normal: Twisty.vScale(Twisty.PYRA_VERTS[1], -1), verts: [Twisty.PYRA_VERTS[0], Twisty.PYRA_VERTS[2], Twisty.PYRA_VERTS[3]] },
        { id: 'L', color: 1, normal: Twisty.vScale(Twisty.PYRA_VERTS[2], -1), verts: [Twisty.PYRA_VERTS[0], Twisty.PYRA_VERTS[3], Twisty.PYRA_VERTS[1]] },
        { id: 'D', color: 3, normal: Twisty.vScale(Twisty.PYRA_VERTS[0], -1), verts: [Twisty.PYRA_VERTS[3], Twisty.PYRA_VERTS[1], Twisty.PYRA_VERTS[2]] },
    ];
    function makePyraAdapter(order) {
        if (order === 3)
            return Twisty.PYRAMINX;
        const id = ('pyra' + order);
        const scaledVerts = Twisty.PYRA_VERTS.map(v => Twisty.vScale(v, PYRA_S));
        const tagMap = [3, 2, 1, 0];
        const base = makeTetraSolid(scaledVerts).map(f => ({ ...f, tag: tagMap[f.tag] }));
        const cuts = Array.from({ length: order - 1 }, (_, k) => -PYRA_S / 3 + ((k + 1) * 4 * PYRA_S) / (3 * order));
        const gap = order >= 5 ? 0.012 : 0.015;
        const inset = order >= 5 ? 0.026 : order === 4 ? 0.032 : 0.046;
        const pieces = [];
        if (order === 2) {
            const cut = PYRA_S / 3;
            // 4 corner tips (3 stickers each)
            for (let i = 0; i < 4; i++) {
                const poly = clipPolyhedron(base, Twisty.vScale(Twisty.PYRA_VERTS[i], -1), -(cut + gap));
                const spec = buildPieceSpec(pieces.length, poly, inset, 0.005);
                if (spec && spec.stickers.length > 0)
                    pieces.push(spec);
            }
            // 4 face centers (1 sticker each): Voronoi cells of the central octahedron
            let oct = base;
            for (let i = 0; i < 4; i++)
                oct = clipPolyhedron(oct, Twisty.PYRA_VERTS[i], cut - gap);
            for (let j = 0; j < 4; j++) {
                let poly = oct;
                for (let k = 0; k < 4; k++) {
                    if (k === j)
                        continue;
                    poly = clipPolyhedron(poly, vNorm(Twisty.vSub(Twisty.PYRA_VERTS[j], Twisty.PYRA_VERTS[k])), -gap);
                }
                const spec = buildPieceSpec(pieces.length, poly, inset, 0.005);
                if (spec && spec.stickers.length > 0)
                    pieces.push(spec);
            }
        }
        else {
            function genLevels(a, cur) {
                if (a === 4) {
                    let poly = base;
                    for (let i = 0; i < 4 && poly.length; i++) {
                        const lv = cur[i], ax = Twisty.PYRA_VERTS[i];
                        if (lv < order - 1)
                            poly = clipPolyhedron(poly, ax, cuts[lv] - gap);
                        if (lv > 0 && poly.length)
                            poly = clipPolyhedron(poly, Twisty.vScale(ax, -1), -(cuts[lv - 1] + gap));
                    }
                    const spec = buildPieceSpec(pieces.length, poly, inset, 0.005);
                    if (spec && spec.stickers.length > 0)
                        pieces.push(spec);
                    return;
                }
                for (let lv = 0; lv < order; lv++) {
                    cur.push(lv);
                    genLevels(a + 1, cur);
                    cur.pop();
                }
            }
            genLevels(0, []);
        }
        const names = ['U', 'L', 'R', 'B'];
        const tips = ['u', 'l', 'r', 'b'];
        const defs = [];
        const add = (baseName, axis, cut) => {
            for (const turns of [1, 2]) {
                const angle = (turns === 1 ? -1 : 1) * (2 * Math.PI / 3);
                const rotIdx = Twisty.TET_GROUP.find(qFromAxisAngle(axis, angle));
                defs.push({
                    token: baseName + (turns === 2 ? "'" : ''),
                    base: baseName, turns, axis, angle, rotIdx,
                    selects: c => Twisty.vDot(axis, c) > cut,
                });
            }
        };
        for (let i = 0; i < 4; i++) {
            if (order === 2) {
                add(names[i], Twisty.PYRA_VERTS[i], 0);
            }
            else {
                add(tips[i], Twisty.PYRA_VERTS[i], cuts[order - 2]);
                add(names[i], Twisty.PYRA_VERTS[i], cuts[order - 3]);
                if (order >= 4)
                    add(['w', 'x', 'y', 'z'][i], Twisty.PYRA_VERTS[i], cuts[order - 4]);
                if (order >= 5)
                    add(['W', 'X', 'Y', 'Z'][i], Twisty.PYRA_VERTS[i], cuts[order - 5]);
            }
        }
        // Better human-readable tokens for wide layers on 4/5-order Pyraminx:
        // Use single-char internal bases for makePolyAdapter, or clean multi-char tokens:
        // Let's map U/L/R/B (depth 2), u/l/r/b (tip), and for order>=4 use a/c/d/e (3-layer) -> actually keep clean!
        const quick = order === 2
            ? ['U', 'L', 'R', 'B', "U'", "L'", "R'", "B'"]
            : order === 4
                ? ['U', 'L', 'R', 'B', "U'", "L'", "R'", "B'", 'u', 'l', 'r', 'b', 'w', 'x', 'y', 'z']
                : ['U', 'L', 'R', 'B', "U'", "L'", "R'", "B'", 'u', 'l', 'r', 'b', 'w', 'x', 'y', 'z'];
        const scrBases = order === 2
            ? ['U', 'L', 'R', 'B']
            : order === 4
                ? ['U', 'L', 'R', 'B', 'w', 'x', 'y', 'z']
                : ['U', 'L', 'R', 'B', 'w', 'x', 'y', 'z', 'W', 'X', 'Y', 'Z'];
        const adapter = makePolyAdapter({
            id,
            colors: PYRA_COLORS,
            cameraDist: 9.8,
            faceCount: 4,
            group: Twisty.TET_GROUP,
            pieces,
            turnDefs: defs,
            quickMoves: quick,
            orderMod: 3,
            scrambleMoves: scrBases,
            scrambleLen: order === 2 ? 6 : order * 5,
            ...(order >= 4 ? {
                extraScrambles: (rand) => {
                    const out = [];
                    for (const tip of tips) {
                        const r = Math.floor(rand() * 3);
                        if (r === 1)
                            out.push(tip);
                        else if (r === 2)
                            out.push(tip + "'");
                    }
                    return out;
                },
            } : {}),
        });
        return {
            ...adapter,
            swipeCandidates(state, meshId) {
                const all = adapter.swipeCandidates(state, meshId);
                // Prefer the shallowest layer containing this piece (tip > 2-layer > 3-layer > 4-layer)
                const orderPrio = ['ulrb', 'ULRB', 'wxyz', 'WXYZ'];
                for (const grp of orderPrio) {
                    const sub = all.filter(c => grp.includes(c.move.base));
                    if (sub.length)
                        return sub;
                }
                return all;
            },
        };
    }
    /** Computes the 4*N² barycentric 3D centroids for the unfolded Pyraminx net. */
    function pyraNetCenters(order) {
        const out = [];
        for (let f = 0; f < 4; f++) {
            const { verts: [A, B, C], normal } = Twisty.PYRA_NET_FACES[f];
            for (let row = 0; row < order; row++) {
                for (let col = 0; col < 2 * row + 1; col++) {
                    const k = Math.floor(col / 2);
                    const up = col % 2 === 0;
                    const wA = (order - row - (up ? 2 / 3 : 1 / 3)) / order;
                    const wB = (row - k + (up ? 1 / 3 : -1 / 3)) / order;
                    const wC = (k + (up ? 1 / 3 : 2 / 3)) / order;
                    const pos = Twisty.vScale(Twisty.vAdd(Twisty.vAdd(Twisty.vScale(A, wA), Twisty.vScale(B, wB)), Twisty.vScale(C, wC)), PYRA_S);
                    out.push({ face: f, pos, normal });
                }
            }
        }
        return out;
    }
    Twisty.pyraNetCenters = pyraNetCenters;
    /** Projects a 3D Pyraminx state (order 2..5) onto its 4*N² unfolded 2D net colors. */
    function pyraNetColors(order, state) {
        const p = getPuzzle(order === 3 ? 'pyraminx' : ('pyra' + order));
        const slots = pyraNetCenters(order);
        const worldStickers = [];
        for (let i = 0; i < p.pieces.length; i++) {
            const q = Twisty.TET_GROUP.quats[state[i]];
            for (const st of p.pieces[i].stickers) {
                worldStickers.push({ pos: qRot(q, st.center), normal: qRot(q, st.normal), color: st.color });
            }
        }
        return slots.map(sl => {
            let bestDist = Infinity, color = sl.face;
            for (const ws of worldStickers) {
                if (Twisty.vDot(ws.normal, sl.normal) < 0.95)
                    continue;
                const d = Twisty.vLen(Twisty.vSub(ws.pos, sl.pos));
                if (d < bestDist) {
                    bestDist = d;
                    color = ws.color;
                }
            }
            return color;
        });
    }
    Twisty.pyraNetColors = pyraNetColors;
    /** Reconstructs & validates a 3D Pyraminx state from painted 4*N² net colors (order 2 or 3). */
    function pyraFromNetColors(order, colors) {
        const area = order * order;
        if (colors.length !== 4 * area || colors.some(c => !Number.isInteger(c) || c < 0 || c > 3)) {
            return { error: 'unpainted' };
        }
        const counts = [0, 0, 0, 0];
        for (const c of colors)
            counts[c]++;
        if (counts.some(n => n !== area))
            return { error: 'count' };
        const p = getPuzzle(order === 3 ? 'pyraminx' : 'pyra2');
        const slots = pyraNetCenters(order);
        // Map each home sticker of each piece to its net slot index
        const pieceSlotIdx = p.pieces.map(piece => piece.stickers.map(st => {
            let best = 0, bestD = Infinity;
            for (let k = 0; k < slots.length; k++) {
                if (Twisty.vDot(st.normal, slots[k].normal) < 0.95)
                    continue;
                const d = Twisty.vLen(Twisty.vSub(st.center, slots[k].pos));
                if (d < bestD) {
                    bestD = d;
                    best = k;
                }
            }
            return best;
        }));
        const out = new Array(p.pieces.length).fill(-1);
        const sameNormal = (a, b) => Twisty.vDot(a, b) > 0.95;
        if (order === 2) {
            // On 2-order Pyraminx Duo, 4 tips (3 stickers) stay in place & twist; 4 centers (1 sticker) permute.
            const centerIds = [];
            for (let i = 0; i < p.pieces.length; i++) {
                const piece = p.pieces[i];
                if (piece.stickers.length === 1) {
                    centerIds.push(i);
                    continue;
                }
                const want = pieceSlotIdx[i].map(idx => ({ normal: slots[idx].normal, color: colors[idx] }));
                let found = -1;
                for (let r = 0; r < Twisty.TET_GROUP.quats.length; r++) {
                    const q = Twisty.TET_GROUP.quats[r];
                    if (Twisty.vLen(Twisty.vSub(qRot(q, piece.homeCenter), piece.homeCenter)) > 0.05)
                        continue;
                    const ok = piece.stickers.every(st => {
                        const wn = qRot(q, st.normal);
                        return want.some(w => sameNormal(w.normal, wn) && w.color === st.color);
                    });
                    if (ok) {
                        found = r;
                        break;
                    }
                }
                if (found < 0)
                    return { error: 'piece' };
                out[i] = found;
            }
            // Match 4 centers (each has 1 unique color 0..3)
            const perm = [];
            for (let ci = 0; ci < centerIds.length; ci++) {
                const id = centerIds[ci];
                const homeColor = p.pieces[id].stickers[0].color;
                const targetIdx = centerIds.findIndex(other => colors[pieceSlotIdx[other][0]] === homeColor);
                if (targetIdx < 0)
                    return { error: 'piece' };
                perm.push(targetIdx);
                const targetNormal = slots[pieceSlotIdx[centerIds[targetIdx]][0]].normal;
                const r = Twisty.TET_GROUP.quats.findIndex(q => sameNormal(qRot(q, p.pieces[id].stickers[0].normal), targetNormal));
                if (r < 0)
                    return { error: 'piece' };
                out[id] = r;
            }
            if (new Set(perm).size !== 4)
                return { error: 'duplicate' };
            if (Rubik.parity(perm) !== 0)
                return { error: 'parity' };
            return { state: out };
        }
        // Order 3 Pyraminx: 8 fixed-slot 3-sticker pieces (4 tips + 4 axial centers) + 6 moving 2-sticker edges
        const edgeIds = [];
        for (let i = 0; i < p.pieces.length; i++) {
            const piece = p.pieces[i];
            if (piece.stickers.length === 2) {
                edgeIds.push(i);
                continue;
            }
            const want = pieceSlotIdx[i].map(idx => ({ normal: slots[idx].normal, color: colors[idx] }));
            let found = -1;
            for (let r = 0; r < Twisty.TET_GROUP.quats.length; r++) {
                const q = Twisty.TET_GROUP.quats[r];
                if (Twisty.vLen(Twisty.vSub(qRot(q, piece.homeCenter), piece.homeCenter)) > 0.05)
                    continue;
                const ok = piece.stickers.every(st => {
                    const wn = qRot(q, st.normal);
                    return want.some(w => sameNormal(w.normal, wn) && w.color === st.color);
                });
                if (ok) {
                    found = r;
                    break;
                }
            }
            if (found < 0)
                return { error: 'piece' };
            out[i] = found;
        }
        // Match the 6 moving edges: each painted edge slot holds 2 colors -> find unique home edge + rotation r
        const edgePerm = new Array(6).fill(-1);
        const edgeOri = new Array(6).fill(0);
        for (let slotE = 0; slotE < 6; slotE++) {
            const slotPieceId = edgeIds[slotE];
            const sl0 = pieceSlotIdx[slotPieceId][0], sl1 = pieceSlotIdx[slotPieceId][1];
            const c0 = colors[sl0], c1 = colors[sl1];
            const n0 = slots[sl0].normal, n1 = slots[sl1].normal;
            let matchedHome = -1, matchedRot = -1;
            for (let homeE = 0; homeE < 6; homeE++) {
                const hp = p.pieces[edgeIds[homeE]];
                const hc0 = hp.stickers[0].color, hc1 = hp.stickers[1].color;
                if (!((hc0 === c0 && hc1 === c1) || (hc0 === c1 && hc1 === c0)))
                    continue;
                // Find exact TET_GROUP rotation r mapping hp's two (normal, color) pairs to (n0, c0) and (n1, c1)
                const r = Twisty.TET_GROUP.quats.findIndex(q => {
                    const wn0 = qRot(q, hp.stickers[0].normal), wn1 = qRot(q, hp.stickers[1].normal);
                    return (sameNormal(wn0, n0) && hc0 === c0 && sameNormal(wn1, n1) && hc1 === c1)
                        || (sameNormal(wn0, n1) && hc0 === c1 && sameNormal(wn1, n0) && hc1 === c0);
                });
                if (r >= 0) {
                    matchedHome = homeE;
                    matchedRot = r;
                    // Orientation parity relative to canonical home-to-slot TET_GROUP parity:
                    // Notice TET_GROUP is even (A4), so checking reachability via edgeOri = 0 iff sticker[0] maps to canonical n0?
                    // Better: verify exact flip parity by checking if `out` is solvable by TET_GROUP!
                    edgeOri[slotE] = (hc0 === c0 ? 0 : 1);
                    break;
                }
            }
            if (matchedHome < 0)
                return { error: 'piece' };
            edgePerm[slotE] = matchedHome;
            out[edgeIds[matchedHome]] = matchedRot;
        }
        if (new Set(edgePerm).size !== 6)
            return { error: 'duplicate' };
        if (Rubik.parity(edgePerm) !== 0)
            return { error: 'parity' };
        // Invariant under all 4 generators U/L/R/B: sum of (smaller-home-color-face holds larger color) mod 2 === 0.
        let flipSum = 0;
        for (let slotE = 0; slotE < 6; slotE++) {
            const slotPieceId = edgeIds[slotE];
            const sl0 = pieceSlotIdx[slotPieceId][0], sl1 = pieceSlotIdx[slotPieceId][1];
            const hc0 = Twisty.PYRA_NET_FACES[slots[sl0].face].color, hc1 = Twisty.PYRA_NET_FACES[slots[sl1].face].color;
            const cSmallFace = hc0 < hc1 ? colors[sl0] : colors[sl1];
            const cLargeFace = hc0 < hc1 ? colors[sl1] : colors[sl0];
            if (cSmallFace > cLargeFace)
                flipSum ^= 1;
        }
        if (flipSum !== 0)
            return { error: 'flip' };
        return { state: out };
    }
    Twisty.pyraFromNetColors = pyraFromNetColors;
    // ---- 10. N-Order Morphix (2..5 阶粽子魔方) -------------------------------
    const morphSlotCache = new Map();
    function morphSlotsFor(order) {
        return morphSlotCache.get(order) ?? [];
    }
    Twisty.morphSlotsFor = morphSlotsFor;
    function makeMorphAdapter(order) {
        if (order === 3)
            return Twisty.MASTERMORPHIX;
        const id = ('morph' + order);
        const R = order === 2 ? 1.56 : order === 4 ? 1.72 : 1.78;
        const maxSplit = order === 2 ? 0 : order === 4 ? 0.45 : 0.49;
        const cuts = order === 2
            ? [0]
            : Array.from({ length: order - 1 }, (_, k) => -maxSplit + (k * 2 * maxSplit) / (order - 2));
        const gap = order >= 5 ? 0.011 : 0.014;
        const inset = order >= 5 ? 0.025 : order === 4 ? 0.032 : 0.048;
        const verts = [
            [R, R, R], [R, -R, -R], [-R, R, -R], [-R, -R, R],
        ];
        const base = makeTetraSolid(verts);
        const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        const pieces = [];
        const slots = [];
        for (let ix = 0; ix < order; ix++) {
            for (let iy = 0; iy < order; iy++) {
                for (let iz = 0; iz < order; iz++) {
                    if (ix > 0 && ix < order - 1 && iy > 0 && iy < order - 1 && iz > 0 && iz < order - 1)
                        continue;
                    const coords = [ix, iy, iz];
                    let poly = base;
                    for (let a = 0; a < 3 && poly.length; a++) {
                        const c = coords[a], ax = axes[a];
                        if (c < order - 1)
                            poly = clipPolyhedron(poly, ax, cuts[c] - gap);
                        if (c > 0 && poly.length)
                            poly = clipPolyhedron(poly, Twisty.vScale(ax, -1), -(cuts[c - 1] + gap));
                    }
                    const spec = buildPieceSpec(pieces.length, poly, inset, 0.005);
                    if (spec && spec.stickers.length > 0) {
                        slots.push({ meshId: pieces.length, ix, iy, iz });
                        pieces.push(spec);
                    }
                }
            }
        }
        morphSlotCache.set(order, slots);
        const lo = cuts[0], hi = cuts[order - 2];
        const specs = [
            { base: 'R', axis: [1, 0, 0], cwSign: -1, selects: c => c[0] > hi },
            { base: 'L', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] < lo },
            { base: 'U', axis: [0, 1, 0], cwSign: -1, selects: c => c[1] > hi },
            { base: 'D', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] < lo },
            { base: 'F', axis: [0, 0, 1], cwSign: -1, selects: c => c[2] > hi },
            { base: 'B', axis: [0, 0, -1], cwSign: -1, selects: c => c[2] < lo },
            { base: 'x', axis: [1, 0, 0], cwSign: -1, selects: () => true },
            { base: 'y', axis: [0, 1, 0], cwSign: -1, selects: () => true },
            { base: 'z', axis: [0, 0, 1], cwSign: -1, selects: () => true },
        ];
        if (order >= 4) {
            // Wide 2-layer turns r, l, u, d, f, b for inner slices!
            const hi2 = cuts[order - 3], lo2 = cuts[1];
            specs.push({ base: 'r', axis: [1, 0, 0], cwSign: -1, selects: c => c[0] > hi2 }, { base: 'l', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] < lo2 }, { base: 'u', axis: [0, 1, 0], cwSign: -1, selects: c => c[1] > hi2 }, { base: 'd', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] < lo2 }, { base: 'f', axis: [0, 0, 1], cwSign: -1, selects: c => c[2] > hi2 }, { base: 'b', axis: [0, 0, -1], cwSign: -1, selects: c => c[2] < lo2 });
        }
        if (order === 5) {
            specs.push({ base: 'M', axis: [-1, 0, 0], cwSign: -1, selects: c => c[0] > cuts[1] && c[0] < cuts[2] }, { base: 'E', axis: [0, -1, 0], cwSign: -1, selects: c => c[1] > cuts[1] && c[1] < cuts[2] }, { base: 'S', axis: [0, 0, 1], cwSign: -1, selects: c => c[2] > cuts[1] && c[2] < cuts[2] });
        }
        const defs = [];
        for (const sp of specs) {
            for (const turns of [1, 2, 3]) {
                const signedQ = turns === 3 ? -1 : turns;
                const angle = sp.cwSign * signedQ * (Math.PI / 2);
                const rotIdx = Twisty.CUBE_GROUP.find(qFromAxisAngle(sp.axis, angle));
                const suffix = turns === 2 ? '2' : turns === 3 ? "'" : '';
                defs.push({ token: sp.base + suffix, base: sp.base, turns, axis: sp.axis, angle, rotIdx, selects: sp.selects });
            }
        }
        const baseAd = makePolyAdapter({
            id,
            colors: MORPH_COLORS,
            cameraDist: 10.8,
            faceCount: 4,
            group: Twisty.CUBE_GROUP,
            pieces,
            turnDefs: defs,
            quickMoves: order >= 4
                ? ['R', 'L', 'U', 'D', 'F', 'B', 'r', 'l', 'u', 'd', 'f', 'b']
                : ['R', 'L', 'U', 'D', 'F', 'B', "R'", "L'", "U'", "D'", "F'", "B'"],
            orderMod: 4,
            scrambleMoves: order >= 4 ? ['R', 'L', 'U', 'D', 'F', 'B', 'r', 'u', 'f'] : ['R', 'L', 'U', 'D', 'F', 'B'],
            scrambleLen: order === 2 ? 12 : order * 7,
        });
        return {
            ...baseAd,
            swipeCandidates(state, meshId) {
                return baseAd.swipeCandidates(state, meshId).filter(c => !'xyz'.includes(c.move.base));
            },
        };
    }
    // ---- 11. Parameterized Multi-Layer SQ-1 & SQ-2 (2..6 Layers) ------------
    function buildSq2SlabPieces(yMin, yMax, idOffset, hideCap) {
        const s = SQ1_S;
        // Wall colors for sectors k = 0..11 around U ([-15° + 30°k, +15° + 30°k]):
        //   0: F(2), 1: F(2), 2: R(1), 3: R(1), 4: R(1), 5: B(5), 6: B(5), 7: B(5), 8: L(4), 9: L(4), 10: L(4), 11: F(2)
        const wallOf = [2, 2, 1, 1, 1, 5, 5, 5, 4, 4, 4, 2];
        const out = [];
        const buildWedge = (id, sectorK, capC, wallC) => {
            const a0 = (-15 + 30 * sectorK) * (Math.PI / 180);
            const a1 = (15 + 30 * sectorK) * (Math.PI / 180);
            // Outward normal of ray a0 pointing toward smaller theta: (-cos a0, 0, sin a0)
            const nLow = [-Math.cos(a0), 0, Math.sin(a0)];
            // Outward normal of ray a1 pointing toward larger theta: (cos a1, 0, -sin a1)
            const nHigh = [Math.cos(a1), 0, -Math.sin(a1)];
            let poly = makeCubeSolid(s).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: hideCap ? -1 : capC };
                if (f.tag === 3)
                    return { ...f, tag: -1 };
                return { ...f, tag: wallC };
            });
            poly = clipPolyhedron(poly, [0, 1, 0], yMax);
            poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
            poly = clipPolyhedron(poly, nLow, -SQ1_GAP);
            poly = clipPolyhedron(poly, nHigh, -SQ1_GAP);
            return buildPieceSpec(id, poly, 0.028, 0.005);
        };
        // 12 U pieces (idOffset + 0..11) built at home sector k = 0..11
        for (let k = 0; k < 12; k++)
            out.push(buildWedge(idOffset + k, k, 0, wallOf[k]));
        // 12 D pieces (idOffset + 12..23): SQ1_SLASH_Q reflects theta -> 150° - theta, swapping
        // left/right half-corner chirality (sector mod 3: 0->0, 1->2, 2->1) so D forms a true square!
        for (let k = 0; k < 12; k++) {
            const buildK = k % 3 === 0 ? 0 : k % 3 === 1 ? 2 : 1;
            out.push(buildWedge(idOffset + 12 + k, buildK, 3, wallOf[k]));
        }
        return out;
    }
    function buildSqEquatorPieces(yHalf, idLeft, idRight) {
        const s = SQ1_S;
        const n15Pos = [Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
        const n15Neg = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
        const mk = (id, nCut) => {
            let poly = makeCubeSolid(s).map(f => ({ ...f, tag: (f.tag === 0 || f.tag === 3) ? -1 : f.tag }));
            poly = clipPolyhedron(poly, [0, 1, 0], yHalf - SQ1_GAP);
            poly = clipPolyhedron(poly, [0, -1, 0], yHalf - SQ1_GAP);
            poly = clipPolyhedron(poly, nCut, -SQ1_GAP);
            return buildPieceSpec(id, poly, 0.032, 0.005);
        };
        return [mk(idLeft, n15Pos), mk(idRight, n15Neg)];
    }
    function sqMultiPairMove(pair, u, d) {
        const nu = normSq1Angle(u), nd = normSq1Angle(d);
        if (pair === 0)
            return { token: `(${nu},${nd})`, kind: 'ud', u: nu, d: nd };
        if (pair === 1)
            return { token: `[${nu},${nd}]`, kind: 'inner', u: nu, d: nd };
        return { token: `{${nu},${nd}}`, kind: 'mid', u: nu, d: nd };
    }
    Twisty.sqMultiPairMove = sqMultiPairMove;
    function makeSqMultiAdapter(sqKind, layers) {
        if (sqKind === 'sq1' && layers === 3)
            return Twisty.SQ1;
        if (sqKind === 'sq1' && layers === 2)
            return Twisty.SQ2;
        if (sqKind === 'sq1' && layers === 4)
            return Twisty.SQ4;
        const id = `${sqKind}_${layers}`;
        const pairs = Math.floor(layers / 2); // 1, 2, or 3
        const hasMid = layers % 2 === 1;
        const isSq2 = sqKind === 'sq2';
        const piecesPerPair = isSq2 ? 24 : 16;
        const slabH = (2 * SQ1_S) / layers;
        const pieces = [];
        for (let p = 0; p < pairs; p++) {
            const yMax = SQ1_S - p * slabH - (p === 0 ? 0 : SQ1_GAP);
            const yMin = SQ1_S - (p + 1) * slabH + SQ1_GAP;
            const built = isSq2
                ? buildSq2SlabPieces(yMin, yMax, p * piecesPerPair, p > 0)
                : buildSqSlabPieces(yMin, yMax, p * piecesPerPair, p > 0);
            pieces.push(...built);
        }
        const midLeftId = pairs * piecesPerPair;
        const midRightId = midLeftId + 1;
        if (hasMid) {
            const [ml, mr] = buildSqEquatorPieces(slabH / 2, midLeftId, midRightId);
            pieces.push(ml, mr);
        }
        const solvedRing24 = isSq2
            ? Array.from({ length: 24 }, (_, i) => i)
            : Twisty.SQ1_SOLVED.slice(0, 24);
        const solvedState = [];
        for (let p = 0; p < pairs; p++)
            solvedState.push(...solvedRing24);
        solvedState.push(0); // midFlipped / slash parity
        const pairOfKind = (kind) => kind === 'inner' ? 1 : kind === 'mid' ? 2 : 0;
        function canSlash(state) {
            if (isSq2)
                return true;
            for (let p = 0; p < pairs; p++) {
                const off = p * 24;
                if (state[off] >= 16 || state[off + 6] >= 16 || state[off + 12] >= 16 || state[off + 18] >= 16)
                    return false;
            }
            return true;
        }
        function applyOne(state, move) {
            if (move.kind === 'slash' || move.token === '/') {
                if (!canSlash(state))
                    return state;
                const next = state.slice();
                for (let p = 0; p < pairs; p++) {
                    const off = p * 24;
                    if (isSq2) {
                        for (let k = 0; k < 6; k++) {
                            next[off + k] = state[off + 12 + (5 - k)];
                            next[off + 12 + k] = state[off + (5 - k)];
                        }
                    }
                    else {
                        const sub = sq1ApplyMove([...state.slice(off, off + 24), 0], Twisty.SQ1_SLASH_MOVE);
                        for (let i = 0; i < 24; i++)
                            next[off + i] = sub[i];
                    }
                }
                next[pairs * 24] = state[pairs * 24] ^ 1;
                return next;
            }
            const pIdx = pairOfKind(move.kind);
            if (pIdx >= pairs)
                return state;
            const u = ((move.u ?? 0) % 12 + 12) % 12;
            const d = ((move.d ?? 0) % 12 + 12) % 12;
            if (u === 0 && d === 0)
                return state;
            const off = pIdx * 24;
            const next = state.slice();
            for (let k = 0; k < 12; k++) {
                next[off + k] = state[off + (k + u) % 12];
                next[off + 12 + k] = state[off + 12 + (k - d + 12) % 12];
            }
            return next;
        }
        function sq2PieceQuat(pid, onBottom, sector) {
            const homeK = pid < 12 ? pid : ((pid - 12) % 3 === 0 ? 0 : (pid - 12) % 3 === 1 ? 2 : 1);
            if (!onBottom)
                return qFromAxisAngle([0, 1, 0], (sector - homeK) * (Math.PI / 6));
            const uTarget = (5 - sector + 12) % 12;
            return qMul(SQ1_SLASH_Q, qFromAxisAngle([0, 1, 0], (uTarget - homeK) * (Math.PI / 6)));
        }
        const quickMoves = ['/', '(1,0)', '(-1,0)', '(0,1)', '(0,-1)'];
        if (pairs === 1)
            quickMoves.push('(3,0)', '(-3,0)', '(0,3)', '(0,-3)');
        if (pairs >= 2)
            quickMoves.push('[1,0]', '[-1,0]', '[0,1]', '[0,-1]');
        if (pairs >= 3)
            quickMoves.push('{1,0}', '{-1,0}', '{0,1}', '{0,-1}');
        return {
            id,
            colors: SIX_COLORS,
            quickMoves,
            cameraDist: 10.8,
            pieces,
            solved: () => solvedState.slice(),
            isSolved(state) {
                if (hasMid && state[pairs * 24] !== 0)
                    return false;
                for (let i = 0; i < pairs * 24; i++)
                    if (state[i] !== solvedState[i])
                        return false;
                return true;
            },
            applyMove: applyOne,
            applyMoves(state, moves) { let s = state; for (const m of moves)
                s = applyOne(s, m); return s; },
            canApply: (state, move) => (move.kind === 'slash' || move.token === '/') ? canSlash(state) : pairOfKind(move.kind) < pairs,
            invert: moves => moves.slice().reverse().map(m => (m.kind === 'slash' || m.token === '/') ? Twisty.SQ1_SLASH_MOVE : sqMultiPairMove(pairOfKind(m.kind), -(m.u ?? 0), -(m.d ?? 0))),
            format: moves => moves.map(m => m.token).join(' '),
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
                        if (!isSl && !lastSl && last.kind === m.kind) {
                            const u = normSq1Angle((last.u ?? 0) + (m.u ?? 0));
                            const d = normSq1Angle((last.d ?? 0) + (m.d ?? 0));
                            out.pop();
                            if (u !== 0 || d !== 0)
                                out.push(sqMultiPairMove(pairOfKind(m.kind), u, d));
                            continue;
                        }
                    }
                    out.push(isSl ? Twisty.SQ1_SLASH_MOVE : sqMultiPairMove(pairOfKind(m.kind), m.u ?? 0, m.d ?? 0));
                }
                return out;
            },
            parse(input, limit = 1000) {
                let i = 0;
                const text = input.trim();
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
                    const pIdx = ch === '(' ? 0 : ch === '[' ? 1 : ch === '{' ? 2 : -1;
                    if (pIdx >= 0 && pIdx < pairs) {
                        const re = pIdx === 0 ? /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/
                            : pIdx === 1 ? /^\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/
                                : /^\{\s*(-?\d+)\s*,\s*(-?\d+)\s*\}/;
                        const m = re.exec(text.slice(i));
                        if (!m)
                            return fail(i);
                        const u = Number(m[1]), d = Number(m[2]);
                        if (Math.abs(u) > 99 || Math.abs(d) > 99)
                            return fail(i);
                        const mv = sqMultiPairMove(pIdx, u, d);
                        if (mv.u !== 0 || mv.d !== 0)
                            out.push(mv);
                        i += m[0].length;
                        continue;
                    }
                    return fail(i);
                }
                return { ok: true, moves: out };
            },
            scramble(rand = Math.random) {
                let s = solvedState;
                const raw = [];
                for (let step = 0; step < 10 + pairs * 2; step++) {
                    for (let p = 0; p < pairs; p++) {
                        const off = p * 24;
                        const opts = [];
                        for (let u = -5; u <= 6; u++) {
                            for (let d = -5; d <= 6; d++) {
                                if (isSq2)
                                    opts.push([u, d]);
                                else if (sq1CanSlash(sq1ApplyMove([...s.slice(off, off + 24), 0], sq1UdMove(u, d))))
                                    opts.push([u, d]);
                            }
                        }
                        const [u, d] = opts[Math.floor(rand() * opts.length)];
                        if (u || d) {
                            const mv = sqMultiPairMove(p, u, d);
                            raw.push(mv);
                            s = applyOne(s, mv);
                        }
                    }
                    raw.push(Twisty.SQ1_SLASH_MOVE);
                    s = applyOne(s, Twisty.SQ1_SLASH_MOVE);
                }
                return this.simplify(raw);
            },
            poses(state) {
                const out = new Array(pieces.length);
                for (let p = 0; p < pairs; p++) {
                    const off = p * 24, idOff = p * piecesPerPair;
                    for (let k = 0; k < 12; k++) {
                        const tp = state[off + k], bp = state[off + 12 + k];
                        if (isSq2) {
                            out[idOff + tp] = { meshId: idOff + tp, quat: sq2PieceQuat(tp, false, k) };
                            out[idOff + bp] = { meshId: idOff + bp, quat: sq2PieceQuat(bp, true, k) };
                        }
                        else {
                            if (tp < 16)
                                out[idOff + tp] = { meshId: idOff + tp, quat: sq1PieceQuat(tp, false, k) };
                            if (bp < 16)
                                out[idOff + bp] = { meshId: idOff + bp, quat: sq1PieceQuat(bp, true, k) };
                        }
                    }
                }
                if (hasMid) {
                    out[midLeftId] = { meshId: midLeftId, quat: Twisty.Q_ID };
                    out[midRightId] = { meshId: midRightId, quat: state[pairs * 24] ? SQ1_SLASH_Q : Twisty.Q_ID };
                }
                return out;
            },
            animFor(state, move) {
                if (move.kind === 'slash' || move.token === '/') {
                    if (!canSlash(state))
                        return { axis: Twisty.SQ1_SLASH_AXIS, angle: 0, movingMeshIds: [] };
                    const moving = hasMid ? [midRightId] : [];
                    for (let p = 0; p < pairs; p++) {
                        const off = p * 24, idOff = p * piecesPerPair;
                        for (let k = 0; k < 6; k++) {
                            const tp = state[off + k], bp = state[off + 12 + k];
                            if (isSq2 || tp < 16)
                                moving.push(idOff + tp);
                            if (isSq2 || bp < 16)
                                moving.push(idOff + bp);
                        }
                    }
                    return { axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
                }
                const pIdx = pairOfKind(move.kind);
                const off = pIdx * 24, idOff = pIdx * piecesPerPair;
                const u = move.u ?? 0, d = move.d ?? 0;
                const topIds = [], botIds = [];
                for (let k = 0; k < 12; k++) {
                    const tp = state[off + k], bp = state[off + 12 + k];
                    if (u !== 0 && (isSq2 || tp < 16))
                        topIds.push(idOff + tp);
                    if (d !== 0 && (isSq2 || bp < 16))
                        botIds.push(idOff + bp);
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
                if (hasMid && meshId === midLeftId)
                    return list;
                if (hasMid && meshId === midRightId) {
                    if (canSlash(state)) {
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                    }
                    return list;
                }
                const pIdx = Math.floor(meshId / piecesPerPair);
                const pid = meshId % piecesPerPair;
                const off = pIdx * 24;
                let inTop = -1, inBot = -1;
                for (let k = 0; k < 12; k++) {
                    if (state[off + k] === pid)
                        inTop = k;
                    if (state[off + 12 + k] === pid)
                        inBot = k;
                }
                if (inTop >= 0) {
                    list.push({ move: sqMultiPairMove(pIdx, 1, 0), axis: [0, 1, 0], angle: -Math.PI / 6 });
                    list.push({ move: sqMultiPairMove(pIdx, -1, 0), axis: [0, 1, 0], angle: Math.PI / 6 });
                    if (inTop < 6 && canSlash(state)) {
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                    }
                }
                else if (inBot >= 0) {
                    list.push({ move: sqMultiPairMove(pIdx, 0, 1), axis: [0, 1, 0], angle: Math.PI / 6 });
                    list.push({ move: sqMultiPairMove(pIdx, 0, -1), axis: [0, 1, 0], angle: -Math.PI / 6 });
                    if (inBot < 6 && canSlash(state)) {
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                    }
                }
                return list;
            },
            serialize: s => s.join(','),
            deserialize(raw) {
                const arr = raw.split(',').map(Number);
                if (arr.length !== pairs * 24 + 1 || (arr[pairs * 24] !== 0 && arr[pairs * 24] !== 1))
                    return null;
                for (let p = 0; p < pairs; p++) {
                    const slice = arr.slice(p * 24, (p + 1) * 24);
                    if (isSq2) {
                        if (new Set(slice).size !== 24 || slice.some(v => !Number.isInteger(v) || v < 0 || v >= 24))
                            return null;
                    }
                    else if (!Twisty.SQ1.deserialize([...slice, 0].join(',')))
                        return null;
                }
                return arr;
            },
        };
    }
    // ---- 12. Square-0 (SQ-0, 2..6 Layers — 4x90° Oblique 15° Corners) -------
    const SQ0_SLASH_AXIS = Twisty.SQ1_SLASH_AXIS;
    const SQ0_SLASH_Q = SQ1_SLASH_Q;
    function normSq0Angle(n) {
        const m = ((n % 4) + 4) % 4;
        return m === 3 ? -1 : m;
    }
    function sq0PairMove(pair, u, d) {
        const nu = normSq0Angle(u), nd = normSq0Angle(d);
        if (pair === 0)
            return { token: `(${nu},${nd})`, kind: 'ud', u: nu, d: nd };
        if (pair === 1)
            return { token: `[${nu},${nd}]`, kind: 'inner', u: nu, d: nd };
        return { token: `{${nu},${nd}}`, kind: 'mid', u: nu, d: nd };
    }
    Twisty.sq0PairMove = sq0PairMove;
    function buildSq0SlabPieces(yMin, yMax, idOffset, hideCap) {
        const s = SQ1_S;
        // U pieces built in [-15°, +75°] (corner tip at +45°: 60° from -15°, 30° from +75°).
        // D pieces built in [+15°, +105°] (corner tip at +45°: 30° from +15°, 60° from +105°)
        // so after R_y(-30°) + SQ1_SLASH_Q reflection, D aligns to the exact same square as U!
        const nULow = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
        const nUHigh = [Math.sin(Math.PI / 12), 0, -Math.cos(Math.PI / 12)];
        const nDLow = [-Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
        const nDHigh = [-Math.sin(Math.PI / 12), 0, -Math.cos(Math.PI / 12)];
        // [cap, +z wall, +x wall]
        const colors = [
            [0, 2, 1], [0, 1, 5], [0, 5, 4], [0, 4, 2], // U: FR, BR, BL, FL
            [3, 1, 2], [3, 5, 1], [3, 4, 5], [3, 2, 4], // D: FR, BR, BL, FL
        ];
        return colors.map(([capC, zWall, xWall], i) => {
            const isD = i >= 4;
            let poly = makeCubeSolid(s).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: hideCap ? -1 : capC };
                if (f.tag === 2)
                    return { ...f, tag: zWall };
                if (f.tag === 1)
                    return { ...f, tag: xWall };
                return { ...f, tag: -1 };
            });
            poly = clipPolyhedron(poly, [0, 1, 0], yMax);
            poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
            poly = clipPolyhedron(poly, isD ? nDLow : nULow, -SQ1_GAP);
            poly = clipPolyhedron(poly, isD ? nDHigh : nUHigh, -SQ1_GAP);
            return buildPieceSpec(idOffset + i, poly, 0.036, 0.005);
        });
    }
    function buildSq0EquatorPieces(yHalf, idLeft, idRight) {
        return buildSqEquatorPieces(yHalf, idLeft, idRight);
    }
    function makeSq0Adapter(layers) {
        const id = `sq0_${layers}`;
        const pairs = Math.floor(layers / 2);
        const hasMid = layers % 2 === 1;
        const slabH = (2 * SQ1_S) / layers;
        const pieces = [];
        for (let p = 0; p < pairs; p++) {
            const yMax = SQ1_S - p * slabH - (p === 0 ? 0 : SQ1_GAP);
            const yMin = SQ1_S - (p + 1) * slabH + SQ1_GAP;
            pieces.push(...buildSq0SlabPieces(yMin, yMax, p * 8, p > 0));
        }
        const midLeftId = pairs * 8, midRightId = midLeftId + 1;
        if (hasMid) {
            const [ml, mr] = buildSq0EquatorPieces(slabH / 2, midLeftId, midRightId);
            pieces.push(ml, mr);
        }
        const solvedState = [];
        for (let p = 0; p < pairs; p++)
            solvedState.push(0, 1, 2, 3, 4, 5, 6, 7);
        solvedState.push(0);
        const pairOfKind = (kind) => kind === 'inner' ? 1 : kind === 'mid' ? 2 : 0;
        function applyOne(state, move) {
            if (move.kind === 'slash' || move.token === '/') {
                const next = state.slice();
                for (let p = 0; p < pairs; p++) {
                    const off = p * 8;
                    next[off] = state[off + 5];
                    next[off + 1] = state[off + 4];
                    next[off + 4] = state[off + 1];
                    next[off + 5] = state[off];
                }
                next[pairs * 8] = state[pairs * 8] ^ 1;
                return next;
            }
            const pIdx = pairOfKind(move.kind);
            if (pIdx >= pairs)
                return state;
            const u = ((move.u ?? 0) % 4 + 4) % 4;
            const d = ((move.d ?? 0) % 4 + 4) % 4;
            if (u === 0 && d === 0)
                return state;
            const off = pIdx * 8;
            const next = state.slice();
            for (let k = 0; k < 4; k++) {
                next[off + k] = state[off + (k + u) % 4];
                next[off + 4 + k] = state[off + 4 + (k - d + 4) % 4];
            }
            return next;
        }
        function sq0Quat(pid, onBottom, sector) {
            const off = pid >= 4 ? -Math.PI / 6 : 0;
            if (!onBottom)
                return qFromAxisAngle([0, 1, 0], sector * (Math.PI / 2) + off);
            const uTarget = (1 - sector + 4) % 4;
            return qMul(SQ0_SLASH_Q, qFromAxisAngle([0, 1, 0], uTarget * (Math.PI / 2) + off));
        }
        const quickMoves = ['/', '(1,0)', '(-1,0)', '(0,1)', '(0,-1)'];
        if (pairs >= 2)
            quickMoves.push('[1,0]', '[-1,0]', '[0,1]', '[0,-1]');
        if (pairs >= 3)
            quickMoves.push('{1,0}', '{-1,0}', '{0,1}', '{0,-1}');
        return {
            id,
            colors: SIX_COLORS,
            quickMoves,
            cameraDist: 10.2,
            pieces,
            solved: () => solvedState.slice(),
            isSolved(state) {
                if (hasMid && state[pairs * 8] !== 0)
                    return false;
                for (let i = 0; i < pairs * 8; i++)
                    if (state[i] !== solvedState[i])
                        return false;
                return true;
            },
            applyMove: applyOne,
            applyMoves(state, moves) { let s = state; for (const m of moves)
                s = applyOne(s, m); return s; },
            canApply: (_, move) => (move.kind === 'slash' || move.token === '/') ? true : pairOfKind(move.kind) < pairs,
            invert: moves => moves.slice().reverse().map(m => (m.kind === 'slash' || m.token === '/') ? Twisty.SQ1_SLASH_MOVE : sq0PairMove(pairOfKind(m.kind), -(m.u ?? 0), -(m.d ?? 0))),
            format: moves => moves.map(m => m.token).join(' '),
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
                        if (!isSl && !lastSl && last.kind === m.kind) {
                            const u = normSq0Angle((last.u ?? 0) + (m.u ?? 0));
                            const d = normSq0Angle((last.d ?? 0) + (m.d ?? 0));
                            out.pop();
                            if (u !== 0 || d !== 0)
                                out.push(sq0PairMove(pairOfKind(m.kind), u, d));
                            continue;
                        }
                    }
                    out.push(isSl ? Twisty.SQ1_SLASH_MOVE : sq0PairMove(pairOfKind(m.kind), m.u ?? 0, m.d ?? 0));
                }
                return out;
            },
            parse(input, limit = 1000) {
                let i = 0;
                const text = input.trim();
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
                    const pIdx = ch === '(' ? 0 : ch === '[' ? 1 : ch === '{' ? 2 : -1;
                    if (pIdx >= 0 && pIdx < pairs) {
                        const re = pIdx === 0 ? /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/
                            : pIdx === 1 ? /^\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/
                                : /^\{\s*(-?\d+)\s*,\s*(-?\d+)\s*\}/;
                        const m = re.exec(text.slice(i));
                        if (!m)
                            return fail(i);
                        const mv = sq0PairMove(pIdx, Number(m[1]), Number(m[2]));
                        if (mv.u !== 0 || mv.d !== 0)
                            out.push(mv);
                        i += m[0].length;
                        continue;
                    }
                    return fail(i);
                }
                return { ok: true, moves: out };
            },
            scramble(rand = Math.random) {
                const raw = [];
                for (let step = 0; step < 10 + pairs * 2; step++) {
                    for (let p = 0; p < pairs; p++) {
                        const u = Math.floor(rand() * 4) - 1;
                        const d = Math.floor(rand() * 4) - 1;
                        if (u || d)
                            raw.push(sq0PairMove(p, u, d));
                    }
                    raw.push(Twisty.SQ1_SLASH_MOVE);
                }
                return this.simplify(raw);
            },
            poses(state) {
                const out = new Array(pieces.length);
                for (let p = 0; p < pairs; p++) {
                    const off = p * 8, idOff = p * 8;
                    for (let k = 0; k < 4; k++) {
                        const tp = state[off + k], bp = state[off + 4 + k];
                        out[idOff + tp] = { meshId: idOff + tp, quat: sq0Quat(tp, false, k) };
                        out[idOff + bp] = { meshId: idOff + bp, quat: sq0Quat(bp, true, k) };
                    }
                }
                if (hasMid) {
                    out[midLeftId] = { meshId: midLeftId, quat: Twisty.Q_ID };
                    out[midRightId] = { meshId: midRightId, quat: state[pairs * 8] ? SQ0_SLASH_Q : Twisty.Q_ID };
                }
                return out;
            },
            animFor(state, move) {
                if (move.kind === 'slash' || move.token === '/') {
                    const moving = hasMid ? [midRightId] : [];
                    for (let p = 0; p < pairs; p++) {
                        const off = p * 8, idOff = p * 8;
                        moving.push(idOff + state[off], idOff + state[off + 1], idOff + state[off + 4], idOff + state[off + 5]);
                    }
                    return { axis: SQ0_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
                }
                const pIdx = pairOfKind(move.kind), off = pIdx * 8, idOff = pIdx * 8;
                const u = move.u ?? 0, d = move.d ?? 0;
                const topIds = [], botIds = [];
                for (let k = 0; k < 4; k++) {
                    if (u !== 0)
                        topIds.push(idOff + state[off + k]);
                    if (d !== 0)
                        botIds.push(idOff + state[off + 4 + k]);
                }
                if (u !== 0 && d !== 0) {
                    return {
                        axis: [0, 1, 0], angle: -u * (Math.PI / 2), movingMeshIds: topIds,
                        extra: { axis: [0, 1, 0], angle: d * (Math.PI / 2), movingMeshIds: botIds },
                    };
                }
                if (u !== 0)
                    return { axis: [0, 1, 0], angle: -u * (Math.PI / 2), movingMeshIds: topIds };
                if (d !== 0)
                    return { axis: [0, 1, 0], angle: d * (Math.PI / 2), movingMeshIds: botIds };
                return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
            },
            swipeCandidates(state, meshId) {
                const list = [];
                if (hasMid && meshId === midLeftId)
                    return list;
                if (hasMid && meshId === midRightId) {
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: Math.PI });
                    list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: -Math.PI });
                    return list;
                }
                const pIdx = Math.floor(meshId / 8), pid = meshId % 8, off = pIdx * 8;
                let inTop = -1, inBot = -1;
                for (let k = 0; k < 4; k++) {
                    if (state[off + k] === pid)
                        inTop = k;
                    if (state[off + 4 + k] === pid)
                        inBot = k;
                }
                if (inTop >= 0) {
                    list.push({ move: sq0PairMove(pIdx, 1, 0), axis: [0, 1, 0], angle: -Math.PI / 2 });
                    list.push({ move: sq0PairMove(pIdx, -1, 0), axis: [0, 1, 0], angle: Math.PI / 2 });
                    if (inTop < 2) {
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: Math.PI });
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: -Math.PI });
                    }
                }
                else if (inBot >= 0) {
                    list.push({ move: sq0PairMove(pIdx, 0, 1), axis: [0, 1, 0], angle: Math.PI / 2 });
                    list.push({ move: sq0PairMove(pIdx, 0, -1), axis: [0, 1, 0], angle: -Math.PI / 2 });
                    if (inBot < 2) {
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: Math.PI });
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: SQ0_SLASH_AXIS, angle: -Math.PI });
                    }
                }
                return list;
            },
            serialize: s => s.join(','),
            deserialize(raw) {
                const arr = raw.split(',').map(Number);
                if (arr.length !== pairs * 8 + 1 || (arr[pairs * 8] !== 0 && arr[pairs * 8] !== 1))
                    return null;
                for (let p = 0; p < pairs; p++) {
                    const slice = arr.slice(p * 8, (p + 1) * 8);
                    if (new Set(slice).size !== 8 || slice.some(v => !Number.isInteger(v) || v < 0 || v >= 8))
                        return null;
                }
                return arr;
            },
        };
    }
    // ---- 13. Super Square-1 (奇积圆心 SQ, 2..6 Layers + Spinning Center Circle)
    function buildSuperSqDiskPieces(idOffset) {
        const r = SQ1_S * 0.44;
        const y0 = SQ1_S - 0.025, y1 = SQ1_S + 0.034;
        const segs = 16;
        const n15Neg = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
        const mk = (id, capC) => {
            // Base cube must span y1 (> SQ1_S) before clipping to [y0, y1] and the 16-gon cylinder!
            let poly = makeCubeSolid(SQ1_S + 0.08).map(f => ({ ...f, tag: f.tag === 0 ? capC : -1 }));
            poly = clipPolyhedron(poly, [0, 1, 0], y1);
            poly = clipPolyhedron(poly, [0, -1, 0], -y0);
            for (let i = 0; i < segs; i++) {
                const a = (i * 2 * Math.PI) / segs;
                poly = clipPolyhedron(poly, [Math.cos(a), 0, Math.sin(a)], r);
            }
            poly = clipPolyhedron(poly, n15Neg, -SQ1_GAP * 1.4);
            poly = poly.map(f => f.normal[1] > 0.99 ? { ...f, tag: capC } : f);
            return buildPieceSpec(id, poly, 0.036, 0.005);
        };
        // 0,1 = White (top) semicircles; 2,3 = Yellow (bottom) semicircles
        return [mk(idOffset, 0), mk(idOffset + 1, 0), mk(idOffset + 2, 3), mk(idOffset + 3, 3)];
    }
    function sqDiskMove(u, d) {
        const nu = u & 1, nd = d & 1;
        return { token: `<${nu},${nd}>`, kind: 'disk', u: nu, d: nd };
    }
    Twisty.sqDiskMove = sqDiskMove;
    function makeSuperSqAdapter(layers) {
        const id = `ssq_${layers}`;
        const pairs = Math.floor(layers / 2);
        const hasMid = layers % 2 === 1;
        const slabH = (2 * SQ1_S) / layers;
        const pieces = [];
        for (let p = 0; p < pairs; p++) {
            const yMax = SQ1_S - p * slabH - (p === 0 ? 0 : SQ1_GAP);
            const yMin = SQ1_S - (p + 1) * slabH + SQ1_GAP;
            pieces.push(...buildSqSlabPieces(yMin, yMax, p * 16, p > 0));
        }
        const midLeftId = pairs * 16, midRightId = midLeftId + 1;
        if (hasMid) {
            const [ml, mr] = buildSqEquatorPieces(slabH / 2, midLeftId, midRightId);
            pieces.push(ml, mr);
        }
        const diskBaseId = pieces.length;
        pieces.push(...buildSuperSqDiskPieces(diskBaseId));
        const ringBase = Twisty.SQ1_SOLVED.slice(0, 24);
        const solvedState = [];
        for (let p = 0; p < pairs; p++)
            solvedState.push(...ringBase);
        solvedState.push(0, 0, 1, 2, 3); // midFlipped, disk[TL, TR, BL, BR]
        const midIdx = pairs * 24;
        const diskIdx = midIdx + 1;
        const pairOfKind = (kind) => kind === 'inner' ? 1 : kind === 'mid' ? 2 : 0;
        function canSlash(state) {
            for (let p = 0; p < pairs; p++) {
                const off = p * 24;
                if (state[off] >= 16 || state[off + 6] >= 16 || state[off + 12] >= 16 || state[off + 18] >= 16)
                    return false;
            }
            return true;
        }
        function applyOne(state, move) {
            if (move.kind === 'slash' || move.token === '/') {
                if (!canSlash(state))
                    return state;
                const next = state.slice();
                for (let p = 0; p < pairs; p++) {
                    const off = p * 24;
                    const sub = sq1ApplyMove([...state.slice(off, off + 24), 0], Twisty.SQ1_SLASH_MOVE);
                    for (let i = 0; i < 24; i++)
                        next[off + i] = sub[i];
                }
                next[midIdx] = state[midIdx] ^ 1;
                // Swap Top-Right (diskIdx+1) and Bottom-Right (diskIdx+3) semicircles
                next[diskIdx + 1] = state[diskIdx + 3];
                next[diskIdx + 3] = state[diskIdx + 1];
                return next;
            }
            if (move.kind === 'disk') {
                const u = (move.u ?? 0) & 1, d = (move.d ?? 0) & 1;
                if (!u && !d)
                    return state;
                const next = state.slice();
                if (u) {
                    next[diskIdx] = state[diskIdx + 1];
                    next[diskIdx + 1] = state[diskIdx];
                }
                if (d) {
                    next[diskIdx + 2] = state[diskIdx + 3];
                    next[diskIdx + 3] = state[diskIdx + 2];
                }
                return next;
            }
            const pIdx = pairOfKind(move.kind);
            if (pIdx >= pairs)
                return state;
            const u = ((move.u ?? 0) % 12 + 12) % 12;
            const d = ((move.d ?? 0) % 12 + 12) % 12;
            if (u === 0 && d === 0)
                return state;
            const off = pIdx * 24;
            const next = state.slice();
            for (let k = 0; k < 12; k++) {
                next[off + k] = state[off + (k + u) % 12];
                next[off + 12 + k] = state[off + 12 + (k - d + 12) % 12];
            }
            return next;
        }
        const diskSlotQuat = [
            qFromAxisAngle([0, 1, 0], Math.PI), // 0: Top-Left
            Twisty.Q_ID, // 1: Top-Right
            qMul(qFromAxisAngle([0, 1, 0], Math.PI), SQ1_SLASH_Q), // 2: Bottom-Left
            SQ1_SLASH_Q, // 3: Bottom-Right
        ];
        const quickMoves = ['/', '(1,0)', '(-1,0)', '(0,1)', '(0,-1)', '<1,0>', '<0,1>'];
        if (pairs >= 2)
            quickMoves.push('[1,0]', '[-1,0]', '[0,1]', '[0,-1]');
        if (pairs >= 3)
            quickMoves.push('{1,0}', '{-1,0}', '{0,1}', '{0,-1}');
        return {
            id,
            colors: SIX_COLORS,
            quickMoves,
            cameraDist: 10.6,
            pieces,
            solved: () => solvedState.slice(),
            isSolved(state) {
                if (hasMid && state[midIdx] !== 0)
                    return false;
                for (let i = 0; i < midIdx; i++)
                    if (state[i] !== solvedState[i])
                        return false;
                return state[diskIdx] < 2 && state[diskIdx + 1] < 2 && state[diskIdx + 2] >= 2 && state[diskIdx + 3] >= 2;
            },
            applyMove: applyOne,
            applyMoves(state, moves) { let s = state; for (const m of moves)
                s = applyOne(s, m); return s; },
            canApply: (state, move) => (move.kind === 'slash' || move.token === '/') ? canSlash(state)
                : move.kind === 'disk' ? true : pairOfKind(move.kind) < pairs,
            invert: moves => moves.slice().reverse().map(m => (m.kind === 'slash' || m.token === '/') ? Twisty.SQ1_SLASH_MOVE
                : m.kind === 'disk' ? sqDiskMove(m.u ?? 0, m.d ?? 0)
                    : sqMultiPairMove(pairOfKind(m.kind), -(m.u ?? 0), -(m.d ?? 0))),
            format: moves => moves.map(m => m.token).join(' '),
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
                        if (!isSl && !lastSl && last.kind === m.kind) {
                            if (m.kind === 'disk') {
                                const u = ((last.u ?? 0) ^ (m.u ?? 0)) & 1;
                                const d = ((last.d ?? 0) ^ (m.d ?? 0)) & 1;
                                out.pop();
                                if (u || d)
                                    out.push(sqDiskMove(u, d));
                                continue;
                            }
                            const u = normSq1Angle((last.u ?? 0) + (m.u ?? 0));
                            const d = normSq1Angle((last.d ?? 0) + (m.d ?? 0));
                            out.pop();
                            if (u !== 0 || d !== 0)
                                out.push(sqMultiPairMove(pairOfKind(m.kind), u, d));
                            continue;
                        }
                    }
                    out.push(isSl ? Twisty.SQ1_SLASH_MOVE : m.kind === 'disk' ? sqDiskMove(m.u ?? 0, m.d ?? 0) : sqMultiPairMove(pairOfKind(m.kind), m.u ?? 0, m.d ?? 0));
                }
                return out;
            },
            parse(input, limit = 1000) {
                let i = 0;
                const text = input.trim();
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
                    if (ch === '<') {
                        const m = /^<\s*(-?\d+)\s*,\s*(-?\d+)\s*>/.exec(text.slice(i));
                        if (!m)
                            return fail(i);
                        const mv = sqDiskMove(Math.abs(Number(m[1])), Math.abs(Number(m[2])));
                        if (mv.u || mv.d)
                            out.push(mv);
                        i += m[0].length;
                        continue;
                    }
                    const pIdx = ch === '(' ? 0 : ch === '[' ? 1 : ch === '{' ? 2 : -1;
                    if (pIdx >= 0 && pIdx < pairs) {
                        const re = pIdx === 0 ? /^\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/
                            : pIdx === 1 ? /^\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]/
                                : /^\{\s*(-?\d+)\s*,\s*(-?\d+)\s*\}/;
                        const m = re.exec(text.slice(i));
                        if (!m)
                            return fail(i);
                        const mv = sqMultiPairMove(pIdx, Number(m[1]), Number(m[2]));
                        if (mv.u !== 0 || mv.d !== 0)
                            out.push(mv);
                        i += m[0].length;
                        continue;
                    }
                    return fail(i);
                }
                return { ok: true, moves: out };
            },
            scramble(rand = Math.random) {
                let s = solvedState;
                const raw = [];
                for (let step = 0; step < 10 + pairs * 2; step++) {
                    for (let p = 0; p < pairs; p++) {
                        const off = p * 24;
                        const opts = [];
                        for (let u = -5; u <= 6; u++) {
                            for (let d = -5; d <= 6; d++) {
                                if (sq1CanSlash(sq1ApplyMove([...s.slice(off, off + 24), 0], sq1UdMove(u, d))))
                                    opts.push([u, d]);
                            }
                        }
                        const [u, d] = opts[Math.floor(rand() * opts.length)];
                        if (u || d) {
                            const mv = sqMultiPairMove(p, u, d);
                            raw.push(mv);
                            s = applyOne(s, mv);
                        }
                    }
                    const du = rand() < 0.45 ? 1 : 0, dd = rand() < 0.45 ? 1 : 0;
                    if (du || dd) {
                        const dm = sqDiskMove(du, dd);
                        raw.push(dm);
                        s = applyOne(s, dm);
                    }
                    raw.push(Twisty.SQ1_SLASH_MOVE);
                    s = applyOne(s, Twisty.SQ1_SLASH_MOVE);
                }
                return this.simplify(raw);
            },
            poses(state) {
                const out = new Array(pieces.length);
                for (let p = 0; p < pairs; p++) {
                    const off = p * 24, idOff = p * 16;
                    for (let k = 0; k < 12; k++) {
                        const tp = state[off + k], bp = state[off + 12 + k];
                        if (tp < 16)
                            out[idOff + tp] = { meshId: idOff + tp, quat: sq1PieceQuat(tp, false, k) };
                        if (bp < 16)
                            out[idOff + bp] = { meshId: idOff + bp, quat: sq1PieceQuat(bp, true, k) };
                    }
                }
                if (hasMid) {
                    out[midLeftId] = { meshId: midLeftId, quat: Twisty.Q_ID };
                    out[midRightId] = { meshId: midRightId, quat: state[midIdx] ? SQ1_SLASH_Q : Twisty.Q_ID };
                }
                for (let slot = 0; slot < 4; slot++) {
                    const dp = state[diskIdx + slot];
                    out[diskBaseId + dp] = { meshId: diskBaseId + dp, quat: diskSlotQuat[slot] };
                }
                return out;
            },
            animFor(state, move) {
                if (move.kind === 'slash' || move.token === '/') {
                    if (!canSlash(state))
                        return { axis: Twisty.SQ1_SLASH_AXIS, angle: 0, movingMeshIds: [] };
                    const moving = [diskBaseId + state[diskIdx + 1], diskBaseId + state[diskIdx + 3]];
                    if (hasMid)
                        moving.push(midRightId);
                    for (let p = 0; p < pairs; p++) {
                        const off = p * 24, idOff = p * 16;
                        for (let k = 0; k < 6; k++) {
                            if (state[off + k] < 16)
                                moving.push(idOff + state[off + k]);
                            if (state[off + 12 + k] < 16)
                                moving.push(idOff + state[off + 12 + k]);
                        }
                    }
                    return { axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI, movingMeshIds: moving };
                }
                if (move.kind === 'disk') {
                    const u = (move.u ?? 0) & 1, d = (move.d ?? 0) & 1;
                    const topIds = u ? [diskBaseId + state[diskIdx], diskBaseId + state[diskIdx + 1]] : [];
                    const botIds = d ? [diskBaseId + state[diskIdx + 2], diskBaseId + state[diskIdx + 3]] : [];
                    if (u && d) {
                        return {
                            axis: [0, 1, 0], angle: -Math.PI, movingMeshIds: topIds,
                            extra: { axis: [0, 1, 0], angle: Math.PI, movingMeshIds: botIds },
                        };
                    }
                    if (u)
                        return { axis: [0, 1, 0], angle: -Math.PI, movingMeshIds: topIds };
                    if (d)
                        return { axis: [0, 1, 0], angle: Math.PI, movingMeshIds: botIds };
                    return { axis: [0, 1, 0], angle: 0, movingMeshIds: [] };
                }
                const pIdx = pairOfKind(move.kind), off = pIdx * 24, idOff = pIdx * 16;
                const u = move.u ?? 0, d = move.d ?? 0;
                const topIds = [], botIds = [];
                for (let k = 0; k < 12; k++) {
                    if (u !== 0 && state[off + k] < 16)
                        topIds.push(idOff + state[off + k]);
                    if (d !== 0 && state[off + 12 + k] < 16)
                        botIds.push(idOff + state[off + 12 + k]);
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
                if (meshId >= diskBaseId) {
                    const dp = meshId - diskBaseId;
                    const slot = state.slice(diskIdx, diskIdx + 4).indexOf(dp);
                    if (slot === 0 || slot === 1) {
                        list.push({ move: sqDiskMove(1, 0), axis: [0, 1, 0], angle: -Math.PI });
                        list.push({ move: sqDiskMove(1, 0), axis: [0, 1, 0], angle: Math.PI });
                    }
                    else if (slot === 2 || slot === 3) {
                        list.push({ move: sqDiskMove(0, 1), axis: [0, 1, 0], angle: Math.PI });
                        list.push({ move: sqDiskMove(0, 1), axis: [0, 1, 0], angle: -Math.PI });
                    }
                    if ((slot === 1 || slot === 3) && canSlash(state)) {
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                    }
                    return list;
                }
                if (hasMid && meshId === midLeftId)
                    return list;
                if (hasMid && meshId === midRightId) {
                    if (canSlash(state)) {
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                    }
                    return list;
                }
                const pIdx = Math.floor(meshId / 16), pid = meshId % 16, off = pIdx * 24;
                let inTop = -1, inBot = -1;
                for (let k = 0; k < 12; k++) {
                    if (state[off + k] === pid)
                        inTop = k;
                    if (state[off + 12 + k] === pid)
                        inBot = k;
                }
                if (inTop >= 0) {
                    list.push({ move: sqMultiPairMove(pIdx, 1, 0), axis: [0, 1, 0], angle: -Math.PI / 6 });
                    list.push({ move: sqMultiPairMove(pIdx, -1, 0), axis: [0, 1, 0], angle: Math.PI / 6 });
                    if (inTop < 6 && canSlash(state)) {
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                    }
                }
                else if (inBot >= 0) {
                    list.push({ move: sqMultiPairMove(pIdx, 0, 1), axis: [0, 1, 0], angle: Math.PI / 6 });
                    list.push({ move: sqMultiPairMove(pIdx, 0, -1), axis: [0, 1, 0], angle: -Math.PI / 6 });
                    if (inBot < 6 && canSlash(state)) {
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: Math.PI });
                        list.push({ move: Twisty.SQ1_SLASH_MOVE, axis: Twisty.SQ1_SLASH_AXIS, angle: -Math.PI });
                    }
                }
                return list;
            },
            serialize: s => s.join(','),
            deserialize(raw) {
                const arr = raw.split(',').map(Number);
                if (arr.length !== midIdx + 5 || (arr[midIdx] !== 0 && arr[midIdx] !== 1))
                    return null;
                for (let p = 0; p < pairs; p++) {
                    if (!Twisty.SQ1.deserialize([...arr.slice(p * 24, (p + 1) * 24), 0].join(',')))
                        return null;
                }
                const ds = arr.slice(diskIdx, diskIdx + 4);
                if (new Set(ds).size !== 4 || ds.some(v => !Number.isInteger(v) || v < 0 || v >= 4))
                    return null;
                return arr;
            },
        };
    }
    const SKEWB_FACE_BASES = [
        { normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] }, // 0 U
        { normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] }, // 1 R
        { normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] }, // 2 F
        { normal: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] }, // 3 D
        { normal: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] }, // 4 L
        { normal: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] }, // 5 B
    ];
    const skewbNetSlots = (() => {
        const out = [];
        // Order per face: 0=center, 1=TL, 2=TR, 3=BR, 4=BL
        const offsets = [[0, 0], [-0.72, -0.72], [0.72, -0.72], [0.72, 0.72], [-0.72, 0.72]];
        for (let f = 0; f < 6; f++) {
            const { normal, right, down } = SKEWB_FACE_BASES[f];
            for (const [ox, oy] of offsets) {
                const pos = Twisty.vAdd(Twisty.vScale(normal, SKEWB_S), Twisty.vAdd(Twisty.vScale(right, ox * SKEWB_S), Twisty.vScale(down, oy * SKEWB_S)));
                out.push({ face: f, pos, normal });
            }
        }
        return out;
    })();
    function skewbNetColors(state) {
        const worldStickers = [];
        for (let i = 0; i < Twisty.SKEWB.pieces.length; i++) {
            const q = Twisty.CUBE_GROUP.quats[state[i]];
            for (const st of Twisty.SKEWB.pieces[i].stickers) {
                worldStickers.push({ pos: qRot(q, st.center), normal: qRot(q, st.normal), color: st.color });
            }
        }
        return skewbNetSlots.map(sl => {
            let bestDist = Infinity, color = sl.face;
            for (const ws of worldStickers) {
                if (Twisty.vDot(ws.normal, sl.normal) < 0.95)
                    continue;
                const d = Twisty.vLen(Twisty.vSub(ws.pos, sl.pos));
                if (d < bestDist) {
                    bestDist = d;
                    color = ws.color;
                }
            }
            return color;
        });
    }
    Twisty.skewbNetColors = skewbNetColors;
    function skewbFromNetColors(colors) {
        if (colors.length !== 30 || colors.some(c => !Number.isInteger(c) || c < 0 || c > 5)) {
            return { error: 'unpainted' };
        }
        const counts = [0, 0, 0, 0, 0, 0];
        for (const c of colors)
            counts[c]++;
        if (counts.some(n => n !== 5))
            return { error: 'count' };
        const sameNormal = (a, b) => Twisty.vDot(a, b) > 0.95;
        const pieceSlotIdx = Twisty.SKEWB.pieces.map(piece => piece.stickers.map(st => {
            let best = 0, bestD = Infinity;
            for (let k = 0; k < skewbNetSlots.length; k++) {
                if (Twisty.vDot(st.normal, skewbNetSlots[k].normal) < 0.95)
                    continue;
                const d = Twisty.vLen(Twisty.vSub(st.center, skewbNetSlots[k].pos));
                if (d < bestD) {
                    bestD = d;
                    best = k;
                }
            }
            return best;
        }));
        const out = new Array(Twisty.SKEWB.pieces.length).fill(-1);
        const centerIds = [], cornerIds = [];
        for (let i = 0; i < Twisty.SKEWB.pieces.length; i++) {
            if (Twisty.SKEWB.pieces[i].stickers.length === 1)
                centerIds.push(i);
            else
                cornerIds.push(i);
        }
        // Match 6 centers
        const centerPerm = [];
        for (let ci = 0; ci < centerIds.length; ci++) {
            const id = centerIds[ci];
            const homeColor = Twisty.SKEWB.pieces[id].stickers[0].color;
            const targetIdx = centerIds.findIndex(other => colors[pieceSlotIdx[other][0]] === homeColor);
            if (targetIdx < 0)
                return { error: 'piece' };
            centerPerm.push(targetIdx);
            const targetNormal = skewbNetSlots[pieceSlotIdx[centerIds[targetIdx]][0]].normal;
            const r = Twisty.CUBE_GROUP.quats.findIndex(q => sameNormal(qRot(q, Twisty.SKEWB.pieces[id].stickers[0].normal), targetNormal));
            if (r < 0)
                return { error: 'piece' };
            out[id] = r;
        }
        if (new Set(centerPerm).size !== 6)
            return { error: 'duplicate' };
        if (Rubik.parity(centerPerm) !== 0)
            return { error: 'parity' };
        // Match 8 corners (each has 3 stickers)
        const cornerPerm = [];
        const orbitPos = [], orbitNeg = [];
        const signOf = (c) => (c[0] * c[1] * c[2] >= 0 ? 1 : -1);
        for (let si = 0; si < cornerIds.length; si++) {
            const slotId = cornerIds[si];
            const want = pieceSlotIdx[slotId].map(idx => ({ normal: skewbNetSlots[idx].normal, color: colors[idx] }));
            let matchedHome = -1, matchedRot = -1;
            for (let hi = 0; hi < cornerIds.length; hi++) {
                const hp = Twisty.SKEWB.pieces[cornerIds[hi]];
                const r = Twisty.CUBE_GROUP.quats.findIndex(q => hp.stickers.every(st => {
                    const wn = qRot(q, st.normal);
                    return want.some(w => sameNormal(w.normal, wn) && w.color === st.color);
                }));
                if (r >= 0) {
                    matchedHome = hi;
                    matchedRot = r;
                    break;
                }
            }
            if (matchedHome < 0)
                return { error: 'piece' };
            if (signOf(Twisty.SKEWB.pieces[cornerIds[matchedHome]].homeCenter) !== signOf(Twisty.SKEWB.pieces[slotId].homeCenter)) {
                return { error: 'parity' };
            }
            cornerPerm.push(matchedHome);
            if (signOf(Twisty.SKEWB.pieces[slotId].homeCenter) > 0)
                orbitPos.push(matchedHome);
            else
                orbitNeg.push(matchedHome);
            out[cornerIds[matchedHome]] = matchedRot;
        }
        if (new Set(cornerPerm).size !== 8)
            return { error: 'duplicate' };
        const rankPerm = (arr) => {
            const sorted = arr.slice().sort((a, b) => a - b);
            return arr.map(v => sorted.indexOf(v));
        };
        if (Rubik.parity(rankPerm(orbitPos)) !== 0 || Rubik.parity(rankPerm(orbitNeg)) !== 0) {
            return { error: 'parity' };
        }
        return { state: out };
    }
    Twisty.skewbFromNetColors = skewbFromNetColors;
    // Megaminx 12-face x 11-sticker 2D net slots (0=center, 1..5=edges CCW, 6..10=corners CCW)
    const megaNetSlots = (() => {
        const out = [];
        for (let f = 0; f < 12; f++) {
            const n = Twisty.MEGA_NORMALS[f];
            const ref = f === 0 ? [0, 0, 1]
                : f === 6 ? [0, 0, -1]
                    : f <= 5 ? Twisty.MEGA_NORMALS[0] : Twisty.MEGA_NORMALS[6];
            const proj = Twisty.vSub(ref, Twisty.vScale(n, Twisty.vDot(ref, n)));
            const uAx = vNorm(proj);
            const vAx = Twisty.vCross(n, uAx);
            const neigh = Array.from({ length: 12 }, (_, j) => j)
                .filter(j => j !== f && Twisty.vDot(n, Twisty.MEGA_NORMALS[j]) > 0.4)
                .sort((a, b) => {
                const da = Twisty.MEGA_NORMALS[a], db = Twisty.MEGA_NORMALS[b];
                const angA = (Math.atan2(Twisty.vDot(da, vAx), Twisty.vDot(da, uAx)) + 2 * Math.PI) % (2 * Math.PI);
                const angB = (Math.atan2(Twisty.vDot(db, vAx), Twisty.vDot(db, uAx)) + 2 * Math.PI) % (2 * Math.PI);
                return angA - angB;
            });
            const faceCenter = Twisty.vScale(n, MEGA_R);
            out.push({ face: f, pos: faceCenter, normal: n });
            const edgeDir = (j) => {
                const d = Twisty.vSub(Twisty.MEGA_NORMALS[j], Twisty.vScale(n, Twisty.vDot(Twisty.MEGA_NORMALS[j], n)));
                return vNorm(d);
            };
            // 5 edges (slots 1..5)
            for (let k = 0; k < 5; k++) {
                out.push({ face: f, pos: Twisty.vAdd(faceCenter, Twisty.vScale(edgeDir(neigh[k]), 0.56 * MEGA_R)), normal: n });
            }
            // 5 corners (slots 6..10) between neigh[k] and neigh[(k+1)%5]
            for (let k = 0; k < 5; k++) {
                const cDir = vNorm(Twisty.vAdd(edgeDir(neigh[k]), edgeDir(neigh[(k + 1) % 5])));
                out.push({ face: f, pos: Twisty.vAdd(faceCenter, Twisty.vScale(cDir, 0.72 * MEGA_R)), normal: n });
            }
        }
        return out;
    })();
    function megaNetColors(state) {
        const worldStickers = [];
        for (let i = 0; i < Twisty.MEGAMINX.pieces.length; i++) {
            const q = Twisty.ICOSA_GROUP.quats[state[i]];
            for (const st of Twisty.MEGAMINX.pieces[i].stickers) {
                worldStickers.push({ pos: qRot(q, st.center), normal: qRot(q, st.normal), color: st.color });
            }
        }
        return megaNetSlots.map(sl => {
            let bestDist = Infinity, color = sl.face;
            for (const ws of worldStickers) {
                if (Twisty.vDot(ws.normal, sl.normal) < 0.95)
                    continue;
                const d = Twisty.vLen(Twisty.vSub(ws.pos, sl.pos));
                if (d < bestDist) {
                    bestDist = d;
                    color = ws.color;
                }
            }
            return color;
        });
    }
    Twisty.megaNetColors = megaNetColors;
    function megaFromNetColors(colors) {
        if (colors.length !== 132 || colors.some(c => !Number.isInteger(c) || c < 0 || c > 11)) {
            return { error: 'unpainted' };
        }
        const counts = new Array(12).fill(0);
        for (const c of colors)
            counts[c]++;
        if (counts.some(n => n !== 11))
            return { error: 'count' };
        const sameNormal = (a, b) => Twisty.vDot(a, b) > 0.95;
        const pieceSlotIdx = Twisty.MEGAMINX.pieces.map(piece => piece.stickers.map(st => {
            let best = 0, bestD = Infinity;
            for (let k = 0; k < megaNetSlots.length; k++) {
                if (Twisty.vDot(st.normal, megaNetSlots[k].normal) < 0.95)
                    continue;
                const d = Twisty.vLen(Twisty.vSub(st.center, megaNetSlots[k].pos));
                if (d < bestD) {
                    bestD = d;
                    best = k;
                }
            }
            return best;
        }));
        // 1. Find global ICOSA_GROUP rotation matching all 12 fixed centers
        const centerIds = [], edgeIds = [], cornerIds = [];
        for (let i = 0; i < Twisty.MEGAMINX.pieces.length; i++) {
            const len = Twisty.MEGAMINX.pieces[i].stickers.length;
            if (len === 1)
                centerIds.push(i);
            else if (len === 2)
                edgeIds.push(i);
            else
                cornerIds.push(i);
        }
        const centerRot = Twisty.ICOSA_GROUP.quats.findIndex(q => centerIds.every(id => {
            const st = Twisty.MEGAMINX.pieces[id].stickers[0];
            const wn = qRot(q, st.normal);
            const faceIdx = Twisty.MEGA_NORMALS.findIndex(n => sameNormal(n, wn));
            return faceIdx >= 0 && colors[faceIdx * 11] === st.color;
        }));
        if (centerRot < 0)
            return { error: 'piece' };
        const out = new Array(Twisty.MEGAMINX.pieces.length).fill(-1);
        for (const id of centerIds)
            out[id] = centerRot;
        // 2. Match 30 edges (2 stickers each) & 20 corners (3 stickers each)
        const matchGroup = (ids) => {
            const perm = [];
            for (let si = 0; si < ids.length; si++) {
                const slotId = ids[si];
                const want = pieceSlotIdx[slotId].map(idx => ({ normal: megaNetSlots[idx].normal, color: colors[idx] }));
                let matchedHome = -1, matchedRot = -1;
                for (let hi = 0; hi < ids.length; hi++) {
                    const hp = Twisty.MEGAMINX.pieces[ids[hi]];
                    // Quick color-set filter before scanning ICOSA_GROUP (60 quats)
                    if (!hp.stickers.every(st => want.some(w => w.color === st.color)))
                        continue;
                    const r = Twisty.ICOSA_GROUP.quats.findIndex(q => hp.stickers.every(st => {
                        const wn = qRot(q, st.normal);
                        return want.some(w => sameNormal(w.normal, wn) && w.color === st.color);
                    }));
                    if (r >= 0) {
                        matchedHome = hi;
                        matchedRot = r;
                        break;
                    }
                }
                if (matchedHome < 0)
                    return { error: 'piece' };
                perm.push(matchedHome);
                out[ids[matchedHome]] = matchedRot;
            }
            if (new Set(perm).size !== ids.length)
                return { error: 'duplicate' };
            if (Rubik.parity(perm) !== 0)
                return { error: 'parity' };
            return { perm };
        };
        const eRes = matchGroup(edgeIds);
        if (eRes.error)
            return { error: eRes.error };
        const cRes = matchGroup(cornerIds);
        if (cRes.error)
            return { error: cRes.error };
        return { state: out };
    }
    Twisty.megaFromNetColors = megaFromNetColors;
    const dynamicCache = new Map();
    function getPuzzle(id) {
        const cached = dynamicCache.get(id);
        if (cached)
            return cached;
        let built;
        switch (id) {
            case 'pyraminx':
                built = Twisty.PYRAMINX;
                break;
            case 'pyra2':
                built = makePyraAdapter(2);
                break;
            case 'pyra4':
                built = makePyraAdapter(4);
                break;
            case 'pyra5':
                built = makePyraAdapter(5);
                break;
            case 'mastermorphix':
                built = Twisty.MASTERMORPHIX;
                break;
            case 'morph2':
                built = makeMorphAdapter(2);
                break;
            case 'morph4':
                built = makeMorphAdapter(4);
                break;
            case 'morph5':
                built = makeMorphAdapter(5);
                break;
            case 'skewb':
                built = Twisty.SKEWB;
                break;
            case 'sq0_2':
                built = makeSq0Adapter(2);
                break;
            case 'sq0_3':
                built = makeSq0Adapter(3);
                break;
            case 'sq0_4':
                built = makeSq0Adapter(4);
                break;
            case 'sq0_5':
                built = makeSq0Adapter(5);
                break;
            case 'sq0_6':
                built = makeSq0Adapter(6);
                break;
            case 'sq1':
                built = Twisty.SQ1;
                break;
            case 'sq2':
            case 'sq1_2':
                built = Twisty.SQ2;
                break;
            case 'sq4':
            case 'sq1_4':
                built = Twisty.SQ4;
                break;
            case 'sq1_5':
                built = makeSqMultiAdapter('sq1', 5);
                break;
            case 'sq1_6':
                built = makeSqMultiAdapter('sq1', 6);
                break;
            case 'sq2_2':
                built = makeSqMultiAdapter('sq2', 2);
                break;
            case 'sq2_3':
                built = makeSqMultiAdapter('sq2', 3);
                break;
            case 'sq2_4':
                built = makeSqMultiAdapter('sq2', 4);
                break;
            case 'sq2_5':
                built = makeSqMultiAdapter('sq2', 5);
                break;
            case 'sq2_6':
                built = makeSqMultiAdapter('sq2', 6);
                break;
            case 'ssq_2':
                built = makeSuperSqAdapter(2);
                break;
            case 'ssq_3':
                built = makeSuperSqAdapter(3);
                break;
            case 'ssq_4':
                built = makeSuperSqAdapter(4);
                break;
            case 'ssq_5':
                built = makeSuperSqAdapter(5);
                break;
            case 'ssq_6':
                built = makeSuperSqAdapter(6);
                break;
            case 'mirror':
                built = Twisty.MIRROR;
                break;
            case 'megaminx':
                built = Twisty.MEGAMINX;
                break;
            case 'gear':
                built = Twisty.GEAR;
                break;
            case 'gearcyl':
                built = Twisty.GEARCYL;
                break;
            case 'gearball':
                built = Twisty.GEARBALL;
                break;
        }
        dynamicCache.set(id, built);
        return built;
    }
    Twisty.getPuzzle = getPuzzle;
    Twisty.PUZZLES = {
        pyraminx: Twisty.PYRAMINX,
        mastermorphix: Twisty.MASTERMORPHIX,
        skewb: Twisty.SKEWB,
        sq1: Twisty.SQ1,
        sq2: Twisty.SQ2,
        sq4: Twisty.SQ4,
        mirror: Twisty.MIRROR,
        megaminx: Twisty.MEGAMINX,
        gear: Twisty.GEAR,
        gearcyl: Twisty.GEARCYL,
        gearball: Twisty.GEARBALL,
    };
})(Twisty || (Twisty = {}));

// --- src/twisty-solver.ts ---
"use strict";
// Offline Web Worker solvers for Pyraminx, Skewb, Mastermorphix, and Square-1.
var TwistySolver;
(function (TwistySolver) {
    const { PYRAMINX, SKEWB, MASTERMORPHIX, SQ1, SQ2, SQ4, MIRROR, MEGAMINX, GEAR, CUBE_GROUP, MORPH_SLOTS, MIRROR_SLOTS, SQ1_SOLVED, SQ1_SLASH_MOVE, sq1CanSlash, sq4CanSlash, sq1UdMove, sq4InnerMove, sq1ApplyMove, sq4ApplyMove, qRot, } = Twisty;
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
    function cubiesToRubikState(state, slots) {
        const faces = Rubik.FACELETS;
        const slotByPos = new Map();
        for (const sl of slots)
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
    function morphToRubikState(state) {
        return cubiesToRubikState(state, MORPH_SLOTS);
    }
    // Short 8-move M/E/S commutators that twist a pair of adjacent 3x3 centers by ±90° (leaving all edges/corners fixed).
    const MIRROR_CENTER_PAIR_ALGS = [
        [0, 1, "M E' M' U M E M' U'"], // U, R
        [0, 4, "M E M' U M E' M' U'"], // U, L
        [0, 2, "S E S' U S E' S' U'"], // U, F
        [0, 5, "S E' S' U S E S' U'"], // U, B
        [3, 1, "M' E' M D M' E M D'"], // D, R
        [3, 4, "M' E M D M' E' M D'"], // D, L
        [3, 2, "S' E S D S' E' S D'"], // D, F
        [3, 5, "S' E' S D S' E S D'"], // D, B
        [2, 1, "M' S' M F M' S M F'"], // F, R
        [2, 4, "M' S M F M' S' M F'"], // F, L
        [5, 1, "M S' M' B M S M' B'"], // B, R
        [5, 4, "M S M' B M S' M' B'"], // B, L
    ];
    function solveMirror(input, method) {
        if (MIRROR.isSolved(input))
            return { moves: [], stages: [] };
        const rubikState = cubiesToRubikState(input, MIRROR_SLOTS);
        if (method === 'layer' || method === 'reduction') {
            const { moves: rm, stages } = NxSolver.solveStandard(rubikState);
            const parsed = MIRROR.parse(Rubik.format(rm), 100000);
            if (!parsed.ok)
                throw Error('Mirror move translation failed');
            return { moves: parsed.moves, stages };
        }
        // Fast mode: solve plain 3x3 via Kociemba (~18-20 moves), then fix only 90°-twisted centers
        // (180° center twists are physically symmetric/flush on Mirror Cube) using 8-move M/E/S commutators.
        const plain = rubikState.map(v => v % 6);
        const baseMoves = NxSolver.solve(plain);
        let cur = Rubik.applyMoves(rubikState, baseMoves);
        const outTokens = baseMoves.length ? [Rubik.format(baseMoves)] : [];
        const oddFaces = () => [0, 1, 2, 3, 4, 5].filter(f => (Rubik.angle(cur[f * 9 + 4]) & 1) === 1);
        const applyAlg = (alg) => {
            const p = Rubik.parse(alg, 3);
            if (!p.ok)
                throw Error('Mirror center alg failed');
            cur = Rubik.applyMoves(cur, p.moves);
            outTokens.push(alg);
        };
        const findPairAlg = (a, b) => MIRROR_CENTER_PAIR_ALGS.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.[2];
        for (let guard = 0; guard < 6; guard++) {
            const odds = oddFaces();
            if (odds.length < 2)
                break;
            let applied = false;
            for (let i = 0; i < odds.length && !applied; i++) {
                for (let j = i + 1; j < odds.length && !applied; j++) {
                    const alg = findPairAlg(odds[i], odds[j]);
                    if (alg) {
                        applyAlg(alg);
                        applied = true;
                    }
                }
            }
            if (!applied) {
                // Remaining odd pair is opposite faces (e.g. U & D): bridge through an adjacent face (F)
                const a = odds[0], b = odds[1];
                const mid = [2, 1, 0].find(f => f !== a && f !== b);
                applyAlg(findPairAlg(a, mid));
                applyAlg(findPairAlg(mid, b));
            }
        }
        const parsed = MIRROR.parse(outTokens.join(' '), 100000);
        if (!parsed.ok)
            throw Error('Mirror move translation failed');
        return { moves: MIRROR.simplify(parsed.moves), stages: [] };
    }
    TwistySolver.solveMirror = solveMirror;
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
    function solveSq1Staged(input, allowFormula = true) {
        if (SQ1.isSolved(input))
            return { moves: [], stages: [] };
        if (!allowFormula) {
            const turns = [SQ1_SLASH_MOVE];
            for (let u = -5; u <= 6; u++) {
                for (let d = -5; d <= 6; d++)
                    if (u || d)
                        turns.push(sq1UdMove(u, d));
            }
            const short = shortSolution(SQ1, input, turns);
            if (short)
                return { moves: short, stages: [] };
        }
        const { goalKey, phase1, corners, edges } = ensureSq1();
        let state = input;
        const allMoves = [];
        const stages = [];
        function pushStage(phase, formula, raw) {
            const clean = SQ1.simplify(raw);
            if (!clean.length)
                return;
            for (const m of clean)
                state = sq1ApplyMove(state, m);
            stages.push({ phase, formula, start: allMoves.length, count: clean.length });
            allMoves.push(...clean);
        }
        // Phase 1: Cubeshape + Equator + Total Parity
        const p1Moves = [];
        let p1State = state;
        if (sq1Phase1Key(p1State) !== goalKey && !sq1CanSlash(p1State)) {
            let aligned = false;
            for (let u = -5; u <= 6 && !aligned; u++) {
                for (let d = -5; d <= 6 && !aligned; d++) {
                    const mv = sq1UdMove(u, d);
                    const cand = sq1ApplyMove(p1State, mv);
                    if (sq1CanSlash(cand)) {
                        p1Moves.push(mv);
                        p1State = cand;
                        aligned = true;
                    }
                }
            }
        }
        let guard = 0;
        while (sq1Phase1Key(p1State) !== goalKey) {
            if (++guard > 32)
                throw Error('SQ-1 Phase 1 loop');
            const node = phase1.get(sq1Phase1Key(p1State));
            if (!node)
                throw Error('Unreachable SQ-1 shape');
            if (node.u !== 0 || node.d !== 0) {
                const mv = sq1UdMove(node.u, node.d);
                p1Moves.push(mv);
                p1State = sq1ApplyMove(p1State, mv);
            }
            if (node.slashAfter) {
                p1Moves.push(SQ1_SLASH_MOVE);
                p1State = sq1ApplyMove(p1State, SQ1_SLASH_MOVE);
            }
        }
        pushStage('sqShape', 'sqShapeAlg', p1Moves);
        // Phase 2: Corner Permutation (CP)
        const cMoves = corners(SQ1_CORNER_SECTORS.map(k => SQ1_HOME_CORNERS.indexOf(state[k])));
        pushStage('sqCorners', 'sqCornerAlg', cMoves);
        // Phase 3: Edge Permutation (EP via M2 & conjugates)
        const eMoves = edges(SQ1_EDGE_SECTORS.map(k => SQ1_HOME_EDGES.indexOf(state[k])));
        pushStage('sqEdges', 'sqEdgeAlg', eMoves);
        if (!SQ1.isSolved(state))
            throw Error('SQ-1 unsolved after Phase 2');
        return allowFormula ? { moves: allMoves, stages } : { moves: SQ1.simplify(allMoves), stages: [] };
    }
    TwistySolver.solveSq1Staged = solveSq1Staged;
    function solveSq1(input) {
        return solveSq1Staged(input, false).moves;
    }
    TwistySolver.solveSq1 = solveSq1;
    function solveSq2Staged(input, allowFormula = true) {
        if (SQ2.isSolved(input))
            return { moves: [], stages: [] };
        const a = solveSq1Staged([...input.slice(0, 24), 0], allowFormula);
        const b = solveSq1Staged([...input.slice(0, 24), 1], allowFormula);
        return a.moves.length <= b.moves.length ? a : b;
    }
    TwistySolver.solveSq2Staged = solveSq2Staged;
    function solveSq4Staged(input, allowFormula = true) {
        if (SQ4.isSolved(input))
            return { moves: [], stages: [] };
        let state = input;
        const allMoves = [];
        const stages = [];
        // 1. Solve outer layer (inserting inner slashable alignment before each '/' when needed)
        const outerPlan = solveSq1Staged([...state.slice(0, 24), 0], false).moves;
        const outerOut = [];
        let s1 = state;
        for (const mv of outerPlan) {
            if (mv.kind === 'slash' || mv.token === '/') {
                if (!sq4CanSlash(s1)) {
                    const innerSlice = [...s1.slice(24, 48), 0];
                    let found;
                    for (let u = -5; u <= 6 && !found; u++) {
                        for (let d = -5; d <= 6 && !found; d++) {
                            if (sq1CanSlash(sq1ApplyMove(innerSlice, sq1UdMove(u, d))))
                                found = sq4InnerMove(u, d);
                        }
                    }
                    if (!found)
                        throw Error('SQ-4 inner alignment failed');
                    outerOut.push(found);
                    s1 = sq4ApplyMove(s1, found);
                }
            }
            outerOut.push(mv);
            s1 = sq4ApplyMove(s1, mv);
        }
        const cleanOuter = SQ4.simplify(outerOut);
        if (cleanOuter.length) {
            state = SQ4.applyMoves(state, cleanOuter);
            stages.push({ phase: 'sq4Outer', formula: 'sqCornerAlg', start: allMoves.length, count: cleanOuter.length });
            allMoves.push(...cleanOuter);
        }
        // 2. Solve inner layer with an EVEN number of slashes (midFlipped=0 -> 0), keeping outer 100% intact!
        const innerPlan = solveSq1Staged([...state.slice(24, 48), 0], false).moves;
        const innerMapped = SQ4.simplify(innerPlan.map(m => (m.kind === 'slash' || m.token === '/') ? SQ1_SLASH_MOVE : sq4InnerMove(m.u ?? 0, m.d ?? 0)));
        if (innerMapped.length) {
            state = SQ4.applyMoves(state, innerMapped);
            stages.push({ phase: 'sq4Inner', formula: 'sqEdgeAlg', start: allMoves.length, count: innerMapped.length });
            allMoves.push(...innerMapped);
        }
        if (!SQ4.isSolved(state))
            throw Error('SQ-4 unsolved');
        return allowFormula ? { moves: allMoves, stages } : { moves: SQ4.simplify(allMoves), stages: [] };
    }
    TwistySolver.solveSq4Staged = solveSq4Staged;
    // ---- 5. Gear Cube Exact Bidirectional Optimal BFS Solver ----------------
    function solveGear(input) {
        if (GEAR.isSolved(input))
            return [];
        const gens = ['R', "R'", 'U', "U'", 'F', "F'"].map(tok => {
            const p = GEAR.parse(tok);
            if (!p.ok || !p.moves[0])
                throw Error('Bad gear token');
            return p.moves[0];
        });
        const keyOf = (s) => s.join(',');
        const startKey = keyOf(input), goal = GEAR.solved(), goalKey = keyOf(goal);
        const fwd = new Map([[startKey, { prev: null, move: null, state: input }]]);
        const bwd = new Map([[goalKey, { prev: null, move: null, state: goal }]]);
        let fFront = [startKey], bFront = [goalKey];
        const trace = (map, hit) => {
            const out = [];
            let k = hit;
            while (k) {
                const node = map.get(k);
                if (node.move)
                    out.push(node.move);
                k = node.prev;
            }
            out.reverse();
            return out;
        };
        // Each expansion adds one turn to the combined search radius.
        for (let depth = 0; depth < Twisty.GEAR_SCRAMBLE_LENGTH; depth++) {
            const expandFwd = fFront.length <= bFront.length;
            const src = expandFwd ? fwd : bwd;
            const dst = expandFwd ? bwd : fwd;
            const front = expandFwd ? fFront : bFront;
            const nextFront = [];
            for (const k of front) {
                const cur = src.get(k).state;
                for (const mv of gens) {
                    const nxt = GEAR.applyMove(cur, mv);
                    const nk = keyOf(nxt);
                    if (src.has(nk))
                        continue;
                    src.set(nk, { prev: k, move: mv, state: nxt });
                    if (dst.has(nk)) {
                        const fMoves = trace(fwd, nk);
                        const bMoves = GEAR.invert(trace(bwd, nk));
                        return GEAR.simplify([...fMoves, ...bMoves]);
                    }
                    nextFront.push(nk);
                }
            }
            if (expandFwd)
                fFront = nextFront;
            else
                bFront = nextFront;
        }
        throw Error('Gear Cube search limit reached');
    }
    TwistySolver.solveGear = solveGear;
    // ---- 6. Megaminx -------------------------------------------------------
    function megaOrbit(width, turns, formula) {
        const { MEGA_NORMALS: normals, ICOSA_GROUP, vCross, vDot } = Twisty;
        const faces = ICOSA_GROUP.quats.map(q => normals.map(n => {
            const rotated = qRot(q, n);
            return normals.findIndex(f => vDot(f, rotated) > 0.999);
        }));
        // An ordered pair of adjacent faces identifies one edge sticker, or
        // one corner sticker when all corners follow the same winding.
        const pieces = MEGAMINX.pieces.filter(p => p.stickers.length === width);
        const slots = pieces.flatMap(p => {
            const colors = p.stickers.map(s => s.color);
            const [x, y, z] = p.stickers;
            if (z && vDot(vCross(x.normal, y.normal), z.normal) < 0)
                colors.reverse();
            return colors.map((a, i) => ({ id: p.id, a, b: colors[(i + 1) % width] }));
        });
        const key = (a, b) => a * normals.length + b;
        const home = new Map(slots.map(({ a, b }, i) => [key(a, b), i]));
        function permutation(state) {
            return slots.map(({ id, a, b }) => {
                const rotation = faces[state[id]];
                return home.get(key(rotation[a], rotation[b]));
            });
        }
        const seed = MEGAMINX.parse(formula);
        if (!seed.ok)
            throw Error('Invalid Megaminx cycle');
        const solved = MEGAMINX.solved();
        const cycle = permutation(MEGAMINX.applyMoves(solved, seed.moves));
        const first = cycle.findIndex((to, i) => to !== i), second = cycle[first], third = cycle[second];
        const generators = turns.map(move => ({ move, dest: permutation(MEGAMINX.applyMove(solved, move)) }));
        const plan = NxSolver.triplePlanner(slots.length, { moves: seed.moves, first, second, third }, generators, MEGAMINX.invert);
        const order = pieces.map((_, i) => i * width);
        return (state) => {
            const dest = new Array(slots.length).fill(-1);
            permutation(state).forEach((to, i) => { dest[to] = i; });
            if (dest.includes(-1))
                throw Error('Invalid Megaminx position');
            const moves = [];
            NxSolver.planCycles(dest, width, order, () => plan, (_, sequence) => moves.push(...sequence));
            return moves;
        };
    }
    let megaEdges;
    let megaCorners;
    function solveMegaminx(input) {
        if (MEGAMINX.isSolved(input))
            return [];
        const bases = ['U', 'F', 'R', 'E', 'C', 'L', 'D', 'b', 'l', 'r', 'e', 'c'];
        const turns = bases.flatMap(b => [b, b + "'", b + '2', b + "2'"]).map(t => MEGAMINX.parse(t)).flatMap(r => r.ok ? r.moves : []);
        const short = shortSolution(MEGAMINX, input, turns);
        if (short)
            return short;
        // The first commutator cycles three edges and can disturb corners.
        // The second cycles only corners, so it preserves every solved edge.
        megaEdges ??= megaOrbit(2, turns, "U F U' F'");
        megaCorners ??= megaOrbit(3, turns, "U F' r F U' F' r' F");
        const edges = megaEdges(input);
        const corners = megaCorners(MEGAMINX.applyMoves(input, edges));
        const moves = MEGAMINX.simplify([...edges, ...corners]);
        if (!MEGAMINX.isSolved(MEGAMINX.applyMoves(input, moves)))
            throw Error('Invalid Megaminx state');
        return moves;
    }
    TwistySolver.solveMegaminx = solveMegaminx;
    function solvePyra2(input) {
        const p = Twisty.getPuzzle('pyra2');
        if (p.isSolved(input))
            return [];
        const gens = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'"].map(t => p.parse(t)).flatMap(r => r.ok ? r.moves : []);
        const keyOf = (s) => s.join(',');
        const seen = new Set([keyOf(input)]);
        const q = [input];
        const prev = [-1], via = [null];
        for (let h = 0; h < q.length; h++) {
            const cur = q[h];
            for (const mv of gens) {
                const nxt = p.applyMove(cur, mv);
                const k = keyOf(nxt);
                if (seen.has(k))
                    continue;
                seen.add(k);
                q.push(nxt);
                prev.push(h);
                via.push(mv);
                if (p.isSolved(nxt)) {
                    const out = [];
                    for (let at = q.length - 1; at > 0; at = prev[at])
                        out.push(via[at]);
                    return out.reverse();
                }
            }
        }
        throw Error('Unreachable 2x2 Pyraminx state');
    }
    TwistySolver.solvePyra2 = solvePyra2;
    function solveMorph2(input) {
        const p = Twisty.getPuzzle('morph2');
        if (p.isSolved(input))
            return [];
        const slots = Twisty.morphSlotsFor(2);
        const faces = Rubik.facelets(2);
        const slotByPos = new Map();
        for (const sl of slots)
            slotByPos.set(`${sl.ix - 0.5},${sl.iy - 0.5},${sl.iz - 0.5}`, sl.meshId);
        const faceletByKey = new Map();
        faces.forEach((f, idx) => faceletByKey.set(`${f.pos.join(',')}|${f.normal.join(',')}`, idx));
        const roundHalf = (v) => [
            Math.round(v[0] * 2) / 2, Math.round(v[1] * 2) / 2, Math.round(v[2] * 2) / 2,
        ];
        const roundInt = (v) => [Math.round(v[0]) + 0, Math.round(v[1]) + 0, Math.round(v[2]) + 0];
        const rubik2 = new Array(24);
        faces.forEach((f, srcIdx) => {
            const homeFace = Math.floor(srcIdx / 4);
            const meshId = slotByPos.get(f.pos.join(','));
            const q = CUBE_GROUP.quats[input[meshId]];
            const p2 = roundHalf(qRot(q, f.pos));
            const n2 = roundInt(qRot(q, f.normal));
            const destIdx = faceletByKey.get(`${p2.join(',')}|${n2.join(',')}`);
            rubik2[destIdx] = homeFace;
        });
        const rm = NxSolver.solve(rubik2);
        const parsed = p.parse(Rubik.format(rm), 100000);
        if (!parsed.ok)
            throw Error('Morph2 translation failed');
        return p.simplify(parsed.moves);
    }
    TwistySolver.solveMorph2 = solveMorph2;
    function solveSqMultiStaged(id, input, allowFormula = true) {
        const p = Twisty.getPuzzle(id);
        if (p.isSolved(input))
            return { moves: [], stages: [] };
        const pairs = id === 'sq1_5' ? 2 : 3;
        const hasMid = id === 'sq1_5';
        let state = input;
        const allMoves = [];
        const stages = [];
        for (let pairIdx = 0; pairIdx < pairs; pairIdx++) {
            const off = pairIdx * 24;
            const isLast = pairIdx === pairs - 1;
            const targetMid = isLast && hasMid ? state[pairs * 24] : 0;
            const plan = solveSq1Staged([...state.slice(off, off + 24), targetMid], false).moves;
            const pairOut = [];
            let cur = state;
            for (const mv of plan) {
                if (mv.kind === 'slash' || mv.token === '/') {
                    // Ensure all remaining unsolved inner pairs (j > pairIdx) are slashable before '/'
                    for (let j = pairIdx + 1; j < pairs; j++) {
                        const jOff = j * 24;
                        const jSlice = [...cur.slice(jOff, jOff + 24), 0];
                        if (!sq1CanSlash(jSlice)) {
                            let found;
                            for (let u = -5; u <= 6 && !found; u++) {
                                for (let d = -5; d <= 6 && !found; d++) {
                                    if (sq1CanSlash(sq1ApplyMove(jSlice, sq1UdMove(u, d))))
                                        found = Twisty.sqMultiPairMove(j, u, d);
                                }
                            }
                            if (!found)
                                throw Error('Multi-SQ inner alignment failed');
                            pairOut.push(found);
                            cur = p.applyMove(cur, found);
                        }
                    }
                    pairOut.push(SQ1_SLASH_MOVE);
                    cur = p.applyMove(cur, SQ1_SLASH_MOVE);
                }
                else {
                    const mapped = Twisty.sqMultiPairMove(pairIdx, mv.u ?? 0, mv.d ?? 0);
                    pairOut.push(mapped);
                    cur = p.applyMove(cur, mapped);
                }
            }
            const clean = p.simplify(pairOut);
            if (clean.length) {
                state = p.applyMoves(state, clean);
                stages.push({
                    phase: pairIdx === 0 ? 'sq4Outer' : 'sq4Inner',
                    formula: pairIdx === 0 ? 'sqCornerAlg' : 'sqEdgeAlg',
                    start: allMoves.length,
                    count: clean.length,
                });
                allMoves.push(...clean);
            }
        }
        if (!p.isSolved(state))
            throw Error(id + ' unsolved');
        return allowFormula ? { moves: allMoves, stages } : { moves: p.simplify(allMoves), stages: [] };
    }
    TwistySolver.solveSqMultiStaged = solveSqMultiStaged;
    function solveSq0(id, input) {
        const p = Twisty.getPuzzle(id);
        if (p.isSolved(input))
            return [];
        const hasMid = id === 'sq0_3';
        const keyOf = (s) => hasMid ? s.join(',') : s.slice(0, 8).join(',');
        const allUd = [];
        for (const u of [0, 1, -1, 2]) {
            for (const d of [0, 1, -1, 2]) {
                if (u || d)
                    allUd.push(Twisty.sq0PairMove(0, u, d));
            }
        }
        // Check 0-slash alignment first
        for (const m of allUd) {
            if (p.isSolved(p.applyMove(input, m)))
                return [m];
        }
        const fwd = new Map();
        const bwd = new Map();
        const goal = p.solved();
        const startKey = keyOf(input), goalKey = keyOf(goal);
        fwd.set(startKey, { state: input, step: [] });
        bwd.set(goalKey, { state: goal, step: [] });
        // Also seed goal with all 0-slash (u,d) twists for fast meeting
        let fq = [startKey], bq = [goalKey];
        const trace = (map, k) => {
            const chunks = [];
            let cur = k;
            while (cur) {
                const node = map.get(cur);
                if (node.step.length)
                    chunks.push(node.step);
                cur = node.prev;
            }
            chunks.reverse();
            return chunks.flat();
        };
        const expand = (queue, mine, other, isFwd) => {
            const nextQ = [];
            for (const k of queue) {
                const s = mine.get(k).state;
                for (const u of [0, 1, -1, 2]) {
                    for (const d of [0, 1, -1, 2]) {
                        const step = [];
                        let ns = s;
                        if (u || d) {
                            const m = Twisty.sq0PairMove(0, u, d);
                            step.push(m);
                            ns = p.applyMove(ns, m);
                        }
                        step.push(SQ1_SLASH_MOVE);
                        ns = p.applyMove(ns, SQ1_SLASH_MOVE);
                        const nk = keyOf(ns);
                        if (other.has(nk)) {
                            const a = isFwd ? [...trace(mine, k), ...step] : [...trace(other, nk), ...p.invert([...trace(mine, k), ...step])];
                            const b = isFwd ? p.invert(trace(other, nk)) : [];
                            return p.simplify([...a, ...b]);
                        }
                        // Also check if a final (u,d) reaches any state in `other`
                        for (const endM of allUd) {
                            const es = p.applyMove(ns, endM);
                            const ek = keyOf(es);
                            if (other.has(ek)) {
                                const full = [...trace(mine, k), ...step, endM];
                                return isFwd
                                    ? p.simplify([...full, ...p.invert(trace(other, ek))])
                                    : p.simplify([...trace(other, ek), ...p.invert(full)]);
                            }
                        }
                        if (!mine.has(nk)) {
                            mine.set(nk, { state: ns, prev: k, step });
                            nextQ.push(nk);
                        }
                    }
                }
            }
            queue.length = 0;
            queue.push(...nextQ);
            return null;
        };
        for (let depth = 0; depth < 6; depth++) {
            const res = fq.length <= bq.length
                ? expand(fq, fwd, bwd, true)
                : expand(bq, bwd, fwd, false);
            if (res)
                return res;
        }
        throw Error(id + ' search limit reached');
    }
    TwistySolver.solveSq0 = solveSq0;
    function solveSq0Staged(id, input, allowFormula = true) {
        const p = Twisty.getPuzzle(id);
        if (p.isSolved(input))
            return { moves: [], stages: [] };
        if (!allowFormula)
            return { moves: solveSq0(id, input), stages: [] };
        // Stage 1: solve all 8 corners (ignoring equator parity)
        const cMoves = solveSq0('sq0_2', input);
        const allMoves = [...cMoves];
        const stages = [];
        let state = p.applyMoves(input, cMoves);
        if (cMoves.length) {
            stages.push({ phase: 'sqCorners', formula: 'sqCornerAlg', start: 0, count: cMoves.length });
        }
        // Stage 2 (3-layer only): flip equator if midFlipped === 1
        if (id === 'sq0_3' && state[8] === 1) {
            const midFlip = p.parse('/ (2,0) / (2,0) / (2,0)');
            if (midFlip.ok) {
                stages.push({ phase: 'sqEdges', formula: 'sqMidAlg', start: allMoves.length, count: midFlip.moves.length });
                allMoves.push(...midFlip.moves);
                state = p.applyMoves(state, midFlip.moves);
            }
        }
        if (!p.isSolved(state))
            return { moves: solveSq0(id, input), stages: [] };
        return { moves: allMoves, stages };
    }
    TwistySolver.solveSq0Staged = solveSq0Staged;
    function solveSuperSqStaged(id, input, allowFormula = true) {
        const p = Twisty.getPuzzle(id);
        if (p.isSolved(input))
            return { moves: [], stages: [] };
        const layers = Number(id.slice(4));
        const sqId = (layers === 3 ? 'sq1' : `sq1_${layers}`);
        const midIdx = Math.floor(layers / 2) * 24;
        const outerState = input.slice(0, midIdx + 1);
        const diskStart = input.slice(midIdx + 1, midIdx + 5).map(v => (v < 2 ? 0 : 1)); // 0=White, 1=Yellow
        // Solve outer/inner SQ-1 rings first (with staged CS -> CO+CP -> EO+EP)
        const outerRes = solveWithStages(sqId, outerState, allowFormula ? 'layer' : 'fast');
        const baseMoves = outerRes.moves;
        // 6-state DP over the existing '/' slashes in baseMoves to steer the 4 semicircle center discs
        // into [0,0,1,1] (top 2 White, bottom 2 Yellow) by inserting minimal <u,d> moves before slashes!
        const slashIndices = [];
        baseMoves.forEach((m, i) => { if (m.kind === 'slash' || m.token === '/')
            slashIndices.push(i); });
        const enc = (d) => d[0] * 8 + d[1] * 4 + d[2] * 2 + d[3];
        const dec = (k) => [(k >> 3) & 1, (k >> 2) & 1, (k >> 1) & 1, k & 1];
        const applyDisk = (k, u, d, slash) => {
            const a = dec(k);
            if (u) {
                const t = a[0];
                a[0] = a[1];
                a[1] = t;
            }
            if (d) {
                const t = a[2];
                a[2] = a[3];
                a[3] = t;
            }
            if (slash) {
                const t = a[1];
                a[1] = a[3];
                a[3] = t;
            }
            return enc(a);
        };
        const startK = enc(diskStart);
        const K = slashIndices.length;
        const dp = [new Map([[startK, { prev: -1, u: 0, d: 0, cost: 0 }]])];
        for (let s = 0; s < K; s++) {
            const nextMap = new Map();
            for (const [curK, info] of dp[s]) {
                for (const [u, d] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
                    const nk = applyDisk(curK, u, d, true);
                    const cost = info.cost + (u || d ? 1 : 0);
                    const prev = nextMap.get(nk);
                    if (!prev || cost < prev.cost)
                        nextMap.set(nk, { prev: curK, u, d, cost });
                }
            }
            dp.push(nextMap);
        }
        const insertBefore = new Map();
        let tailMoves = [];
        let endK = 3; // [0,0,1,1]
        if (!dp[K].has(3)) {
            // Try landing on [1,1,0,0] (enc=12) and appending 4-move / <1,0> <0,1> / (preserves outer rings!)
            if (dp[K].has(12)) {
                endK = 12;
                tailMoves = [SQ1_SLASH_MOVE, Twisty.sqDiskMove(1, 1), SQ1_SLASH_MOVE];
            }
            else {
                throw Error('Super SQ-1 center parity requires opposite outer slash parity');
            }
        }
        let traceK = endK;
        for (let s = K; s >= 1; s--) {
            const step = dp[s].get(traceK);
            if (step.u || step.d)
                insertBefore.set(slashIndices[s - 1], Twisty.sqDiskMove(step.u, step.d));
            traceK = step.prev;
        }
        // Splice <u,d> moves into baseMoves while keeping stage boundaries accurate
        const outMoves = [];
        const oldToNew = new Array(baseMoves.length + 1);
        for (let i = 0; i < baseMoves.length; i++) {
            oldToNew[i] = outMoves.length;
            const ins = insertBefore.get(i);
            if (ins)
                outMoves.push(ins);
            outMoves.push(baseMoves[i]);
        }
        oldToNew[baseMoves.length] = outMoves.length;
        const stages = outerRes.stages.map(st => ({
            ...st,
            start: oldToNew[st.start],
            count: oldToNew[st.start + st.count] - oldToNew[st.start],
        })).filter(st => st.count > 0);
        if (tailMoves.length) {
            stages.push({ phase: 'sqEdges', formula: 'sqMidAlg', start: outMoves.length, count: tailMoves.length });
            outMoves.push(...tailMoves);
        }
        const endState = Twisty.tryMoves(p, input, outMoves);
        if (!endState || !p.isSolved(endState))
            throw Error(id + ' unsolved');
        return allowFormula ? { moves: outMoves, stages } : { moves: p.simplify(outMoves), stages: [] };
    }
    TwistySolver.solveSuperSqStaged = solveSuperSqStaged;
    function solveWithStages(puzzle, state, method) {
        const formula = method === 'layer' || method === 'reduction';
        switch (puzzle) {
            case 'pyra2': return { moves: solvePyra2(state), stages: [] };
            case 'pyraminx': return { moves: solvePyraminx(state), stages: [] };
            case 'skewb': return { moves: solveSkewb(state), stages: [] };
            case 'morph2': return { moves: solveMorph2(state), stages: [] };
            case 'mastermorphix': return { moves: solveMastermorphix(state), stages: [] };
            case 'sq0_2':
            case 'sq0_3': return solveSq0Staged(puzzle, state, formula);
            case 'sq1': return solveSq1Staged(state, formula);
            case 'sq2':
            case 'sq1_2': return solveSq2Staged(state, formula);
            case 'sq4':
            case 'sq1_4': return solveSq4Staged(state, formula);
            case 'sq1_5':
            case 'sq1_6': return solveSqMultiStaged(puzzle, state, formula);
            case 'ssq_2':
            case 'ssq_3':
            case 'ssq_4':
            case 'ssq_5':
            case 'ssq_6': return solveSuperSqStaged(puzzle, state, formula);
            case 'mirror': return solveMirror(state, method);
            case 'gear':
            case 'gearcyl':
            case 'gearball': return { moves: solveGear(state), stages: [] };
            case 'megaminx': return { moves: solveMegaminx(state), stages: [] };
            default: {
                const p = Twisty.getPuzzle(puzzle);
                if (p.isSolved(state))
                    return { moves: [], stages: [] };
                throw Error('Deep state requires move history');
            }
        }
    }
    TwistySolver.solveWithStages = solveWithStages;
    function solve(puzzle, state) {
        return solveWithStages(puzzle, state, 'fast').moves;
    }
    TwistySolver.solve = solve;
})(TwistySolver || (TwistySolver = {}));

NxSolver.install();
}
