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
    const FACE_FRAMES = [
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
        for (const { n, right, down } of FACE_FRAMES) {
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
            const right = rotate(FACE_FRAMES[Math.floor(i / area)].right, axis, q);
            const frame = FACE_FRAMES[Math.floor(dest / area)];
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
    function cyclePlanner(orbit, n) {
        const { slots } = orbit;
        const seed = seedCycle(orbit, n);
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
            // A transposition must be paired with another non-trivial cycle.
            const c = dest[b] !== a ? dest[b] : dest.findIndex((v, i) => v !== i && i !== a && i !== b);
            plan ??= cyclePlanner(orbit, n);
            moves.push(...plan(a, b, c));
            [dest[a], dest[b], dest[c]] = [dest[c], dest[a], dest[b]];
        }
    }
    /** Restore the six fixed center arrows with sequences that leave the
     * 3x3 skeleton intact. Odd quarter-turns always occur in pairs. */
    function fixedCenters(state, n) {
        const angles = Array.from({ length: 6 }, (_, f) => Rubik.angle(state[f * n * n + (n * n - 1) / 2]));
        const out = [];
        const face = (i) => Rubik.FACES[i];
        function pair(a, b) {
            // Rotate the U,R,F frame so its U and F coincide with a and b.
            const triples = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
            const middle = triples.flatMap(t => [t, t.slice(1) + t[0], t[2] + t.slice(0, 2)])
                .find(t => t[0] === face(a) && t[2] === face(b))[1];
            for (let j = 0; j < 7; j++)
                out.push(move(face(a)), move(middle), move(face(b)), move(middle, 3));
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
            for (let j = 0; j < 2; j++)
                out.push(move(a), move(face(b)), move(face(b + 3)), move(a, 2), move(face(b), 3), move(face(b + 3), 3));
        });
        return out;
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
            commit(fixedCenters(state, n));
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
    function solveFormula(input) {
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
                alg3("R2 U R U R' U' R' U' R' U R'"),
                alg3("R U' R U R U R U' R' U' R2"),
            ]);
            const permEdges = macroBfs(s3, s => `${cornerLoc(s, 0)}|${[0, 1, 2, 3].map(p => edgeLoc(s, p)).join(',')}`, s => cornerLoc(s, 0) === 0 && [0, 1, 2, 3].every(p => edgeLoc(s, p) === p * 2), uPermMacros);
            pushStage('topEdgesPerm', 'uPermAlg', permEdges);
        }
        // 4. Arrow Mode Post-Alignment (Fixed center arrow twists & same-face center slots)
        if (arrows && !Rubik.isSolved(state)) {
            if (n % 2 === 1) {
                pushStage('arrowCenters', 'centerTwistAlg', fixedCenters(state, n));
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
    NxSolver.solveFormula = solveFormula;
    function install() {
        self.onmessage = ({ data }) => {
            try {
                if (data.method === 'formula') {
                    const { moves, stages } = solveFormula(data.state);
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

NxSolver.install();
}
