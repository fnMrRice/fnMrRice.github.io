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

// --- src/cube-i18n.ts ---
"use strict";
const cubeText = {
    'zh-CN': {
        title: 'N 阶魔方',
        order: '魔方阶数',
        arrows: '箭头模式',
        finish: '直接还原',
        directionHelp: '每张贴纸的箭头都要和初始方向一致。整体旋转不影响判定。',
        layersHelp: '2R 表示右起第二层，3Rw 表示右侧三层。偶数阶的 M、E、S 转动中间两层。',
        paintArrows: '选择箭头方向后涂色，状态串中每个颜色字母后用 0、1、2、3 分别表示 ↑、→、↓、←。',
        errDirection: '贴纸方向与所在块不符，或中心方向无法还原。',
        badOrder: '请选择有效的阶数。',
        intro: '支持切换阶数、方向、公式开局、贴纸编辑和离线求解。',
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
        idleTitle: 'N 阶魔方',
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
        paintHelp: '拖动涂色。奇数阶正中央的颜色固定。展开图按 U 在上、L F R B 横排、D 在下排列。',
        loadCurrent: '载入当前',
        clearAll: '全部清空',
        solvedPreset: '还原状态',
        eraser: '橡皮擦',
        faceletString: '状态字符串（URFDLB 顺序 {count} 位，. 表示未涂色）',
        invalidString: '状态串格式不正确，请检查长度、颜色和方向。',
        errUnpainted: '还有贴纸未涂色。',
        errCount: '每种颜色必须恰好 {area} 块。',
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
        helpControls: '在画布上拖动贴纸可转动所在层，拖动空白处旋转视角，滚轮缩放，双击空白处重置视角。开启「仅转视角」后拖动魔方也不会误触拧层。也可以在指令框中输入公式按回车执行，或点击右侧按钮。',
        helpSolver: '自动求解支持「公式解法」（高阶先用通用换心、拼棱与奇偶公式降阶为三阶，再用层先通用公式分步还原）与「快速解法」（机器最短搜索）。可单步、播放或直接还原。',
        viewOnly: '仅转视角',
        viewOnlyHelp: '开启后在画布上拖动魔方只旋转视角，不拧动魔方层',
        solveMethod: '求解方式',
        methodFormula: '公式解法',
        methodFast: '快速解法',
        formulasBtn: '公式表',
        formulasTitle: 'N 阶通用与降阶公式',
        formulasUniversal: '通用层先公式（2～N 阶适用）',
        formulasReduction: '高阶降阶与方向公式（4 阶及以上 / 箭头）',
        formulaFill: '填入',
        formulaRun: '执行',
        stageProgress: '阶段 {i}/{total} · {phase}',
        phaseOrient: '整体摆正',
        phaseCenters: '降阶 · 拼六面中心',
        phaseOllParity: '降阶 · 单棱奇偶校正',
        phaseEdges: '降阶 · 拼合十二棱',
        phaseCross: '层先 · 底层十字',
        phaseCorners1: '层先 · 底层四角',
        phaseMiddle: '层先 · 中层四棱',
        phaseTopCross: '层先 · 顶层十字',
        phaseTopOrient: '层先 · 顶面翻色',
        phaseTopCorners: '层先 · 顶角归位',
        phasePllParity: '降阶 · 对棱奇偶校正',
        phaseTopEdges: '层先 · 顶棱归位',
        phaseArrows: '进阶 · 中心方向归位',
        algXyz: '整体旋转 x / y / z',
        algCenterComm: "通用换心公式 [iR, U jL' U']",
        algOllParity: "高阶翻棱奇偶 r2 B2 U2 l U2 r' U2 r U2 F2 r F2 l' B2 r2",
        algEdgeComm: "通用三循环拼棱 [iR, U R U']",
        algSliceFlip: "切-翻-回拼棱 Uw (R U R' F R' F' R) Uw'",
        algCross: '底层四棱归位 (Cross)',
        algSexy: "右手通用公式（上左下右）R U R' U'",
        algMidEdge: "中层归棱公式 U R U' R' U' F' U F",
        algTopCross: "顶层十字公式 F R U R' U' F'",
        algSune: "小鱼公式 (Sune) R U R' U R U2 R'",
        algTPerm: "顶角归位公式 (T-Perm) R U R' U' R' F R2 U' R' U' R U R' F'",
        algPllParity: '偶数阶换棱奇偶 2R2 U2 2R2 Uw2 2R2 Uw2 U2',
        algUPerm: "三换棱公式 (U-Perm) R2 U R U R' U' R' U' R' U R'",
        algCenterTwist: "中心转向公式 (R L U2 R' L' U)2",
        descSexy: '最核心的四步通用触发器，反复套用可将顶层角块归入底层并调整朝向。',
        descMidEdge: '不破坏底层，将顶层棱块向右切入中层对应棱槽。',
        descTopCross: '依次将顶面中心点、小拐角、一字横线翻转为顶层十字。',
        descSune: '保持顶层十字不变，翻转顶层三个角块的顶面颜色。',
        descTPerm: '交换顶层右侧两角与前左/前右两棱，用于顶层角块定位。',
        descUPerm: '保持四角不动，逆/顺时针三循环顶层三个棱块完成收尾。',
        descCenterComm: '高阶万用内层换位子，仅三循环三个中心块，不破坏已拼好的其他面中心。',
        descEdgeComm: '不破坏六面中心与角块，精准三循环任意内层轨道上的三块翼棱。',
        descSliceFlip: '高阶经典「切过去、翻棱、切回来」配对套路，保持六面中心不变。',
        descOllParity: '高阶降阶遇到单组翼棱原地翻转（三阶不可能出现）时的必背校正公式。',
        descPllParity: '偶数阶降阶到最后顶层出现单独两条大棱互换时的对棱奇偶公式。',
        descCenterTwist: '箭头模式下保持角棱位置不变，将顶面固定中心块原地旋转 180°。',
    },
    'zh-TW': {
        title: 'N 階魔術方塊',
        order: '方塊階數',
        arrows: '箭頭模式',
        finish: '直接還原',
        directionHelp: '每張貼紙的箭頭都要和初始方向一致。整體旋轉不影響判定。',
        layersHelp: '2R 表示右起第二層，3Rw 表示右側三層。偶數階的 M、E、S 轉動中間兩層。',
        paintArrows: '選擇箭頭方向後塗色，狀態字串中每個顏色字母後用 0、1、2、3 分別表示 ↑、→、↓、←。',
        errDirection: '貼紙方向與所在塊不符，或中心方向無法還原。',
        badOrder: '請選擇有效的階數。',
        intro: '支援切換階數、方向、公式開局、貼紙編輯和離線求解。',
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
        idleTitle: 'N 階魔術方塊',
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
        paintHelp: '拖動塗色。奇數階正中央的顏色固定。展開圖按 U 在上、L F R B 橫排、D 在下排列。',
        loadCurrent: '載入目前',
        clearAll: '全部清空',
        solvedPreset: '還原狀態',
        eraser: '橡皮擦',
        faceletString: '狀態字串（URFDLB 順序 {count} 位，. 表示未塗色）',
        invalidString: '狀態字串格式不正確，請檢查長度、顏色和方向。',
        errUnpainted: '還有貼紙未塗色。',
        errCount: '每種顏色必須恰好 {area} 塊。',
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
        helpControls: '在畫布上拖動貼紙可轉動所在層，拖動空白處旋轉視角，滾輪縮放，雙擊空白處重置視角。開啟「僅轉視角」後拖動方塊也不會誤觸轉層。也可以在指令框輸入公式按 Enter 執行，或點擊右側按鈕。',
        helpSolver: '自動求解支援「公式解法」（高階先以通用換心、拼邊與奇偶公式降階為三階，再以層先通用公式分步還原）與「快速解法」（機器最短搜尋）。可單步、播放或直接還原。',
        viewOnly: '僅轉視角',
        viewOnlyHelp: '開啟後在畫布上拖動方塊只旋轉視角，不轉動方塊層',
        solveMethod: '求解方式',
        methodFormula: '公式解法',
        methodFast: '快速解法',
        formulasBtn: '公式表',
        formulasTitle: 'N 階通用與降階公式',
        formulasUniversal: '通用層先公式（2～N 階適用）',
        formulasReduction: '高階降階與方向公式（4 階及以上 / 箭頭）',
        formulaFill: '填入',
        formulaRun: '執行',
        stageProgress: '階段 {i}/{total} · {phase}',
        phaseOrient: '整體擺正',
        phaseCenters: '降階 · 拼六面中心',
        phaseOllParity: '降階 · 單邊奇偶校正',
        phaseEdges: '降階 · 拼合十二邊',
        phaseCross: '層先 · 底層十字',
        phaseCorners1: '層先 · 底層四角',
        phaseMiddle: '層先 · 中層四邊',
        phaseTopCross: '層先 · 頂層十字',
        phaseTopOrient: '層先 · 頂面翻色',
        phaseTopCorners: '層先 · 頂角歸位',
        phasePllParity: '降階 · 對邊奇偶校正',
        phaseTopEdges: '層先 · 頂邊歸位',
        phaseArrows: '進階 · 中心方向歸位',
        algXyz: '整體旋轉 x / y / z',
        algCenterComm: "通用換心公式 [iR, U jL' U']",
        algOllParity: "高階翻邊奇偶 r2 B2 U2 l U2 r' U2 r U2 F2 r F2 l' B2 r2",
        algEdgeComm: "通用三循環拼邊 [iR, U R U']",
        algSliceFlip: "切-翻-回拼邊 Uw (R U R' F R' F' R) Uw'",
        algCross: '底層四邊歸位 (Cross)',
        algSexy: "右手通用公式（上左下右）R U R' U'",
        algMidEdge: "中層歸邊公式 U R U' R' U' F' U F",
        algTopCross: "頂層十字公式 F R U R' U' F'",
        algSune: "小魚公式 (Sune) R U R' U R U2 R'",
        algTPerm: "頂角歸位公式 (T-Perm) R U R' U' R' F R2 U' R' U' R U R' F'",
        algPllParity: '偶數階換邊奇偶 2R2 U2 2R2 Uw2 2R2 Uw2 U2',
        algUPerm: "三換邊公式 (U-Perm) R2 U R U R' U' R' U' R' U R'",
        algCenterTwist: "中心轉向公式 (R L U2 R' L' U)2",
        descSexy: '最核心的四步通用公式，反覆套用可將頂層角塊歸入底層並調整朝向。',
        descMidEdge: '不破壞底層，將頂層邊塊向右切入中層對應槽位。',
        descTopCross: '依序將頂面中心點、小拐角、一字線翻轉為頂層十字。',
        descSune: '保持頂層十字不變，翻轉頂層三個角塊的頂面顏色。',
        descTPerm: '交換頂層右側兩角與兩邊塊，用於頂層角塊定位。',
        descUPerm: '保持四角不動，三循環頂層三個邊塊完成收尾。',
        descCenterComm: '高階萬用內層換位子，僅三循環三個中心塊，不破壞已拼好的其他中心。',
        descEdgeComm: '不破壞六面中心與角塊，精準三循環任意內層軌道上的三塊翼邊。',
        descSliceFlip: '高階經典「切過去、翻邊、切回來」配對公式，保持六面中心不變。',
        descOllParity: '高階降階遇到單組翼邊原地翻轉（三階不可能出現）時的校正公式。',
        descPllParity: '偶數階降階到最後頂層出現單獨兩條大邊互換時的對邊奇偶公式。',
        descCenterTwist: '箭頭模式下保持角邊位置不變，將頂面固定中心塊原地旋轉 180°。',
    },
    en: {
        title: 'N×N Cube',
        order: 'Cube size',
        arrows: 'Arrows',
        finish: 'Finish now',
        directionHelp: 'Match all arrows to their starting directions. Rotating the whole cube still counts as solved.',
        layersHelp: '2R turns the second layer from the right. 3Rw turns the three rightmost layers. M, E and S turn both middle layers on even cubes.',
        paintArrows: 'Pick an arrow before painting. In the state string, follow each color with 0, 1, 2 or 3 for ↑, →, ↓ or ←.',
        errDirection: 'Sticker directions are inconsistent or the center orientations cannot be solved.',
        badOrder: 'Select a supported cube size.',
        intro: 'Choose a size, turn layers, paint stickers and solve offline.',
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
        idleTitle: 'N×N Cube',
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
        paintHelp: 'Drag to paint. The exact center color is fixed on odd cubes. The net has U above, L F R B across and D below.',
        loadCurrent: 'Load current',
        clearAll: 'Clear all',
        solvedPreset: 'Solved',
        eraser: 'Eraser',
        faceletString: 'State string ({count} chars in URFDLB order, . = unpainted)',
        invalidString: 'Check the length, colors and directions in the state string.',
        errUnpainted: 'Some stickers are not painted yet.',
        errCount: 'Each color must appear exactly {area} times.',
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
        helpControls: 'Drag a sticker to turn its layer, drag empty space to orbit, scroll to zoom and double-click empty space to reset the view. Turn on View only to orbit anywhere without twisting layers. You can also type moves or use the buttons.',
        helpSolver: 'Choose Formula mode (Reduction with center/edge commutators & parity formulas on 4×4+, followed by Layer-by-Layer universal formulas) or Fast mode (shortest machine search). Step, play or finish immediately.',
        viewOnly: 'View only',
        viewOnlyHelp: 'Drag anywhere on the cube to orbit the camera without turning layers',
        solveMethod: 'Solver mode',
        methodFormula: 'Formula (LBL/Reduction)',
        methodFast: 'Fast (Shortest)',
        formulasBtn: 'Formulas',
        formulasTitle: 'Universal & Reduction Formulas',
        formulasUniversal: 'Universal Layer-by-Layer Formulas (2×2–N×N)',
        formulasReduction: 'Big-Cube Reduction & Supercube Formulas (4×4+ / Arrows)',
        formulaFill: 'Fill',
        formulaRun: 'Run',
        stageProgress: 'Stage {i}/{total} · {phase}',
        phaseOrient: 'Orient Cube',
        phaseCenters: 'Reduction · Solve 6 Centers',
        phaseOllParity: 'Reduction · OLL Wing Parity',
        phaseEdges: 'Reduction · Pair 12 Edges',
        phaseCross: 'LBL · Bottom Cross',
        phaseCorners1: 'LBL · First-Layer Corners',
        phaseMiddle: 'LBL · Middle-Layer Edges',
        phaseTopCross: 'LBL · Top Cross',
        phaseTopOrient: 'LBL · Orient Top Corners',
        phaseTopCorners: 'LBL · Permute Top Corners',
        phasePllParity: 'Reduction · PLL Edge Parity',
        phaseTopEdges: 'LBL · Permute Top Edges',
        phaseArrows: 'Supercube · Orient Centers',
        algXyz: 'Whole-cube rotation x / y / z',
        algCenterComm: "Center Commutator [iR, U jL' U']",
        algOllParity: "OLL Wing Parity r2 B2 U2 l U2 r' U2 r U2 F2 r F2 l' B2 r2",
        algEdgeComm: "Wing 3-Cycle [iR, U R U']",
        algSliceFlip: "Slice-Flip-Slice Uw (R U R' F R' F' R) Uw'",
        algCross: 'Bottom Cross Insertion',
        algSexy: "Right Trigger (Sexy Move) R U R' U'",
        algMidEdge: "Middle Edge Insert U R U' R' U' F' U F",
        algTopCross: "Top Cross F R U R' U' F'",
        algSune: "Sune R U R' U R U2 R'",
        algTPerm: "T-Perm R U R' U' R' F R2 U' R' U' R U R' F'",
        algPllParity: 'Even-Cube PLL Parity 2R2 U2 2R2 Uw2 2R2 Uw2 U2',
        algUPerm: "3-Edge Cycle (U-Perm) R2 U R U R' U' R' U' R' U R'",
        algCenterTwist: "Center 180° Twist (R L U2 R' L' U)2",
        descSexy: 'Universal 4-move trigger used repeatedly to insert and orient first-layer corners.',
        descMidEdge: 'Inserts a top-layer edge into the front-right middle slot without disturbing the bottom layer.',
        descTopCross: 'Advances the top center from dot → L-shape → line → full top cross.',
        descSune: 'Preserves the top cross while twisting three top-layer corners.',
        descTPerm: 'Swaps two adjacent top corners and two edges to position all top corners.',
        descUPerm: 'Cycles three top-layer edges while leaving all corners untouched.',
        descCenterComm: 'Universal inner-slice Niklas commutator cycling 3 centers without breaking solved faces.',
        descEdgeComm: 'Cycles 3 wing pieces on any inner orbit while preserving all centers and corners.',
        descSliceFlip: 'Classic slice-flip-slice edge pairing formula that keeps all 6 centers intact.',
        descOllParity: 'Flips a single wing pair in place when an inner slice has odd permutation parity.',
        descPllParity: 'Swaps two opposite composite edges on even-order cubes at the end of reduction.',
        descCenterTwist: 'Rotates the U fixed center by 180° in Arrow mode while keeping all pieces solved.',
    },
    ja: {
        title: 'N×N キューブ',
        order: 'サイズ',
        arrows: '矢印モード',
        finish: '一括で揃える',
        directionHelp: '各ステッカーの矢印も初期の向きに揃えます。全体の持ち替えは完成に影響しません。',
        layersHelp: '2R は右から 2 層目、3Rw は右の 3 層を回します。偶数サイズの M・E・S は中央の 2 層を回します。',
        paintArrows: '矢印を選んで塗ります。文字列では各色の後に 0、1、2、3 で ↑、→、↓、← を指定します。',
        errDirection: 'ステッカーの向きが不正か、センターの向きを揃えられません。',
        badOrder: '対応するサイズを選択してください。',
        intro: 'サイズ変更、矢印、手順入力、色塗りとオフライン解法に対応。',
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
        idleTitle: 'N×N キューブ',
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
        paintHelp: 'ドラッグで塗ります。奇数サイズは各面の中央色が固定です。上に U、横に L F R B、下に D が並びます。',
        loadCurrent: '現在の状態',
        clearAll: 'すべて消去',
        solvedPreset: '完成状態',
        eraser: '消しゴム',
        faceletString: '状態文字列（URFDLB 順 {count} 文字、. は未塗装）',
        invalidString: '文字列の長さ、色、向きを確認してください。',
        errUnpainted: '未塗装のステッカーがあります。',
        errCount: '各色はちょうど {area} 枚必要です。',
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
        helpControls: 'ステッカーをドラッグでその層を回転、空白のドラッグで視点回転、ホイールでズーム、空白のダブルクリックで視点リセット。「視点のみ」をオンにするとキューブ上をドラッグしても誤回転しません。',
        helpSolver: '自動解法は「公式解法」（4×4 以上はセンター・エッジペアリング・パリティ公式で 3×3 に降階し、LBL 基本公式で段階的に揃える）と「高速解法」（最短探索）を選択できます。',
        viewOnly: '視点のみ',
        viewOnlyHelp: 'オンの間はキューブ上をドラッグしても層を回さず視点のみ回転します',
        solveMethod: '解法モード',
        methodFormula: '公式解法',
        methodFast: '高速解法',
        formulasBtn: '公式集',
        formulasTitle: 'N×N 基本公式・降階公式集',
        formulasUniversal: '基本 LBL 公式（2×2～N×N 共通）',
        formulasReduction: '多分割降階・矢印公式（4×4 以上 / 矢印）',
        formulaFill: '入力',
        formulaRun: '実行',
        stageProgress: 'ステップ {i}/{total} · {phase}',
        phaseOrient: '全体の向き合わせ',
        phaseCenters: '降階 · 6 面センター揃え',
        phaseOllParity: '降階 · 単一エッジ反転パリティ',
        phaseEdges: '降階 · 12 エッジのペアリング',
        phaseCross: 'LBL · 下層クロス',
        phaseCorners1: 'LBL · 下層コーナー',
        phaseMiddle: 'LBL · 中層エッジ',
        phaseTopCross: 'LBL · 上層クロス',
        phaseTopOrient: 'LBL · 上面コーナー向き',
        phaseTopCorners: 'LBL · 上層コーナー位置',
        phasePllParity: '降階 · 2 エッジ交換パリティ',
        phaseTopEdges: 'LBL · 上層エッジ位置',
        phaseArrows: '矢印 · センター向き揃え',
        algXyz: '全体回転 x / y / z',
        algCenterComm: "汎用センター交換 [iR, U jL' U']",
        algOllParity: "OLL パリティ r2 B2 U2 l U2 r' U2 r U2 F2 r F2 l' B2 r2",
        algEdgeComm: "汎用エッジ 3 巡回 [iR, U R U']",
        algSliceFlip: "スライス・フリップ戻し Uw (R U R' F R' F' R) Uw'",
        algCross: '下層クロス挿入',
        algSexy: "基本トリガー（セクシームーブ）R U R' U'",
        algMidEdge: "中層エッジ挿入 U R U' R' U' F' U F",
        algTopCross: "上層クロス公式 F R U R' U' F'",
        algSune: "スーン (Sune) R U R' U R U2 R'",
        algTPerm: "T パーム R U R' U' R' F R2 U' R' U' R U R' F'",
        algPllParity: '偶数階 PLL パリティ 2R2 U2 2R2 Uw2 2R2 Uw2 U2',
        algUPerm: "3 エッジ巡回 (U パーム) R2 U R U R' U' R' U' R' U R'",
        algCenterTwist: "センター 180° 回転 (R L U2 R' L' U)2",
        descSexy: '最も基本的な 4 手トリガー。繰り返すことで下層コーナーの挿入と向き合わせができます。',
        descMidEdge: '下層を崩さずに上層エッジを中層の右スロットへ挿入します。',
        descTopCross: '上面の点 → L 字 → 直線の順に上層クロスを完成させます。',
        descSune: '上層クロスを保ったまま上層 3 コーナーの向きを回転させます。',
        descTPerm: '上層の隣接 2 コーナーと 2 エッジを交換し、コーナー位置を揃えます。',
        descUPerm: 'コーナーを崩さず上層の 3 エッジを巡回させて完成させます。',
        descCenterComm: '完成済みの面を崩さず 3 つのセンターパーツだけを巡回させる汎用コミュテータ。',
        descEdgeComm: 'センターとコーナーを保ったまま任意軌道のウィングエッジ 3 個を巡回させます。',
        descSliceFlip: '内層をずらして反転し戻す定番のエッジペアリング手順。',
        descOllParity: '多分割で単一エッジペアが反転した際に使う定番 OLL パリティ公式。',
        descPllParity: '偶数サイズで最後に 2 組のエッジ交換が残った際の PLL パリティ公式。',
        descCenterTwist: '矢印モードで他のパーツを崩さず上面センターを 180° 回転させます。',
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
        const { facelets, moveAxis, quarterTurns, layerTurn, rotate } = Rubik;
        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        const scene = new THREE.Scene(), pivot = new THREE.Group();
        const camera = new THREE.PerspectiveCamera(32, 1, .1, 250);
        const sun = new THREE.DirectionalLight(0xffffff, 2.1);
        sun.position.set(4, 8, 5);
        const fill = new THREE.DirectionalLight(0xdbeaff, 1.1);
        fill.position.set(-4, 1, -5);
        scene.add(pivot, sun, fill, new THREE.AmbientLight(0xffffff, 1.85));
        const body = new THREE.RoundedBoxGeometry(.987, .987, .987, 3, .078);
        const plastic = new THREE.MeshStandardMaterial({ color: '#151a23', roughness: .39 });
        const pieces = [], stickers = [], arrows = [];
        const shape = stickerShape();
        const materials = Rubik.colors.map(color => new THREE.MeshStandardMaterial({ color, roughness: .54 }));
        const lightInk = new THREE.MeshStandardMaterial({ color: '#ffffff' });
        const darkInk = new THREE.MeshStandardMaterial({ color: '#112031' });
        const path = new THREE.Shape();
        path.moveTo(0, .29).lineTo(.25, .025).lineTo(.085, .025).lineTo(.085, -.24)
            .lineTo(-.085, -.24).lineTo(-.085, .025).lineTo(-.25, .025).lineTo(0, .29);
        const arrowShape = new THREE.ShapeGeometry(path);
        let n = 3;
        function rebuild(order) {
            n = order;
            if (pieces.length)
                scene.remove(...pieces, ...stickers);
            pieces.length = stickers.length = arrows.length = 0;
            const r = (n - 1) / 2;
            for (let x = -r; x <= r; x++)
                for (let y = -r; y <= r; y++)
                    for (let z = -r; z <= r; z++) {
                        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < r)
                            continue;
                        const piece = new THREE.Mesh(body, plastic);
                        piece.position.set(x, y, z);
                        pieces.push(piece);
                        scene.add(piece);
                    }
            facelets(n).forEach(({ pos, normal }, index) => {
                const sticker = new THREE.Mesh(shape, materials[Math.floor(index / (n * n))]);
                const [x, y, z] = normal;
                sticker.position.set(pos[0] + x * .495, pos[1] + y * .495, pos[2] + z * .495);
                // Match the URFDLB face frames, including the two poles.
                sticker.rotation.set(-y * Math.PI / 2, z < 0 ? Math.PI : x * Math.PI / 2, 0);
                sticker.userData.index = index;
                const arrow = new THREE.Mesh(arrowShape, darkInk);
                arrow.position.z = .003;
                sticker.add(arrow);
                arrows.push(arrow);
                stickers.push(sticker);
                scene.add(sticker);
            });
            zoom = 1;
        }
        let yaw = .62, pitch = .49, zoom = 1;
        function draw() { renderer.render(scene, camera); }
        function orbit() {
            const r = 10.9 * n / 3 / (Math.min(1, camera.aspect) * zoom);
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
            const changed = stickers.length !== state.length;
            if (changed)
                rebuild(Rubik.orderOf(state));
            const marked = Rubik.directed(state);
            stickers.forEach((mesh, i) => {
                const v = state[i], color = v % 6;
                mesh.material = materials[color];
                const arrow = arrows[i];
                arrow.visible = marked;
                if (marked) {
                    arrow.material = color === 5 || color === 1 ? lightInk : darkInk;
                    arrow.rotation.z = -Rubik.angle(v) * Math.PI / 2;
                }
            });
            if (changed)
                orbit();
            else
                draw();
        }
        function animate(move, progress) {
            const { axis, layers } = moveAxis(move, n);
            const key = ['x', 'y', 'z'][axis];
            if (!pivot.children.length) {
                for (const piece of pieces)
                    if (layers.includes(piece.position[key]))
                        pivot.add(piece);
                stickers.forEach((mesh, i) => {
                    if (layers.includes(facelets(n)[i].pos[axis]))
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
            const face = facelets(n)[hit.object.userData.index];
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
                    move = layerTurn(axis, face.pos[axis], Math.sign(score), n);
                }
            }
            if (move)
                turn(move);
        }
        let locked = false;
        function lock(value) { locked = value; }
        let drag;
        canvas.onpointerdown = e => {
            if (drag || e.button !== 0)
                return;
            canvas.setPointerCapture(e.pointerId);
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, hit: locked ? undefined : pick(e) };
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
        canvas.ondblclick = e => { if (locked || !pick(e))
            reset(); };
        canvas.onwheel = e => {
            e.preventDefault();
            zoom = Math.max(.72, Math.min(n > 5 ? 2.5 : 1.48, zoom * Math.exp(-e.deltaY * .001)));
            orbit();
        };
        return { show, animate, reset, lock };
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
    function makeNet(host, n, paint) {
        const { colors, FACES } = Rubik;
        host.replaceChildren();
        host.style.setProperty('--order', String(n));
        host.classList.toggle('dense', n > 5);
        const area = n * n;
        const cells = [];
        const positions = ['2 / 1', '3 / 2', '2 / 2', '2 / 3', '1 / 2', '4 / 2'];
        for (let f = 0; f < 6; f++) {
            const face = document.createElement('div');
            face.dataset.face = FACES[f];
            const [col, row] = positions[f].split(' / ');
            face.style.gridColumn = col;
            face.style.gridRow = row;
            host.append(face);
            for (let j = 0; j < area; j++) {
                const i = f * area + j;
                const cell = document.createElement(paint ? 'button' : 'span');
                cell.dataset.cell = String(i);
                if (paint)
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
        function drawCell(state, i) {
            const cell = cells[i];
            const v = state[i], color = v % 6;
            cell.textContent = v >= 6 ? '↑→↓←'[Rubik.angle(v)] :
                i % area === (area - 1) / 2 ? FACES[Math.floor(i / area)] : '';
            cell.style.background = colors[color] ?? 'var(--key)';
            cell.style.color = color === 5 ? 'white' : '#17212c';
            cell.setAttribute('aria-label', FACES[Math.floor(i / area)] + (i % area + 1) + ' · ' + (FACES[color] ?? '–') + (v >= 6 ? cell.textContent : ''));
        }
        return (state, changed) => {
            if (changed !== undefined)
                drawCell(state, changed);
            else
                for (let i = 0; i < cells.length; i++)
                    drawCell(state, i);
        };
    }
    Rubik.makeNet = makeNet;
    function setup(current, apply) {
        const { colors, FACES, format, scrambleFor, parseColorString, toColorString, solved, validate, parse, applyMoves } = Rubik;
        const c = Rubik.text();
        const n = Rubik.orderOf(current), arrows = Rubik.directed(current), area = n * n;
        const center = (i) => i % area === (area - 1) / 2;
        modal(c.setupTitle + ' · ' + n + '×' + n);
        content.innerHTML = `
      <div class="cube-editor">
        <div class="cube-row"><button id="cubeAlgTab">${c.tabAlg}</button><button id="cubePaintTab">${c.tabPaint}</button></div>
        <div id="cubeAlgPane">
          <p>${c.algHelp} ${c.layersHelp}</p>
          <textarea id="cubeAlg" rows="3" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${c.commandPlaceholder}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
        </div>
        <div id="cubePaintPane" hidden>
          <p>${c.paintHelp} ${arrows ? c.paintArrows : ''}</p>
          <div id="cubePalette" class="cube-row"></div>
          <div id="cubeAngles" class="cube-row" hidden></div>
          <div id="cubeFaces" class="cube-row" hidden></div>
          <div id="cubePaint" class="cube-net"></div>
          <div class="cube-row">
            <button id="cubeLoad">${c.loadCurrent}</button><button id="cubeClear">${c.clearAll}</button>
            <button id="cubeSolved">${c.solvedPreset}</button>
          </div>
          <label for="cubeString">${c.faceletString.replace('{count}', String(area * (arrows ? 12 : 6)))}</label>
          <textarea id="cubeString" rows="2" spellcheck="false" maxlength="8000"></textarea>
        </div>
        <div class="cube-error" role="alert" id="cubeSetupError"></div>
        <button id="cubeApply" class="primary">${c.apply}</button>
      </div>`;
        const alg = get('#cubeAlg'), raw = get('#cubeString');
        const error = get('#cubeSetupError');
        let painting = false, color = 0, direction = 0, draft = current.slice();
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
        button('cubeRandom').onclick = () => { alg.value = format(scrambleFor(n)); error.textContent = ''; };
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
        const net = get('#cubePaint');
        const draw = makeNet(net, n, i => {
            if (center(i) && !arrows)
                return;
            const value = center(i) ? (draft[i] < 0 ? Math.floor(i / area) : draft[i] % 6) : color;
            const next = value < 0 || !arrows ? value : Rubik.sticker(value, direction);
            if (draft[i] === next)
                return;
            draft[i] = next;
            error.textContent = '';
            raw.value = toColorString(draft);
            draw(draft, i);
        });
        function choices(host, labels, select) {
            host.hidden = false;
            Array.from(labels).forEach((name, i) => {
                const btn = document.createElement('button');
                btn.textContent = name;
                btn.onclick = () => {
                    for (const el of host.children)
                        el.setAttribute('aria-pressed', String(el === btn));
                    select(i);
                };
                host.append(btn);
            });
            host.firstElementChild.click();
        }
        if (arrows)
            choices(get('#cubeAngles'), '↑→↓←', i => { direction = i; });
        if (n > 4)
            choices(get('#cubeFaces'), '⊞' + FACES, i => {
                net.classList.toggle('single', i !== 0);
                Array.from(net.children).forEach((el, f) => { el.hidden = i !== 0 && f !== i - 1; });
            });
        function update(state) {
            draft = state.slice();
            raw.value = toColorString(draft);
            error.textContent = '';
            draw(draft);
        }
        raw.oninput = () => {
            const parsed = parseColorString(raw.value, n, arrows);
            error.textContent = parsed ? '' : c.invalidString;
            if (parsed) {
                draft = parsed;
                draw(draft);
            }
        };
        button('cubeLoad').onclick = () => update(current);
        button('cubeClear').onclick = () => update(solved(n, arrows).map((v, i) => center(i) ? v : -1));
        button('cubeSolved').onclick = () => update(solved(n, arrows));
        button('cubeApply').onclick = () => {
            if (painting) {
                const state = parseColorString(raw.value, n, arrows);
                if (!state) {
                    error.textContent = c.invalidString;
                    return;
                }
                const problem = validate(state);
                if (problem) {
                    const errors = {
                        unpainted: c.errUnpainted, direction: c.errDirection, count: c.errCount.replace('{area}', String(area)), centers: c.errCenters, piece: c.errPiece,
                        duplicate: c.errDuplicate, twist: c.errTwist, flip: c.errFlip, parity: c.errParity,
                    };
                    error.textContent = errors[problem];
                    return;
                }
                apply(state, '');
            }
            else {
                const parsed = parse(alg.value, n);
                if (!parsed.ok) {
                    error.textContent = parseError(parsed);
                    return;
                }
                apply(applyMoves(solved(n, arrows), parsed.moves), format(parsed.moves));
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
        const { solved, isSolved, moveAxis, format, toColorString, parseColorString, parse, validate, applyMoves, applyMove, scrambleFor, invert, FACES, colors, createView, makeNet, setup, text, parseError } = Rubik;
        const host = get('#cube');
        host.innerHTML = `
      <section class="panel cube-stage">
        <canvas id="cubeCanvas" role="img"></canvas>
        <div id="cubeFallback" hidden><div class="cube-net"></div><p></p></div>
        <button id="cubeView"><svg viewBox="0 0 24 24"><path d="M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M7 9l5-3 5 3v6l-5 3-5-3zM7 9l5 3 5-3M12 12v6"/></svg></button>
        <div class="cube-modes">
          <select id="cubeOrder"></select>
          <button id="cubeLock"><svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg><span></span></button>
          <button id="cubeArrows"><svg viewBox="0 0 24 24"><path d="M12 20V4m-7 7 7-7 7 7"/></svg><span></span></button>
        </div>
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
          <div class="cube-row" id="cubeSolveBar">
            <select id="cubeMethod">
              <option value="formula"></option>
              <option value="fast"></option>
            </select>
            <button id="cubeSolve"><svg><use href="#bulb"/></svg><span></span></button>
            <button id="cubeBook"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13ZM4 18.5A2.5 2.5 0 0 1 6.5 16H20"/></svg><span></span></button>
          </div>
          <div id="cubeSolution" hidden>
            <div class="row"><b></b><button id="cubeClose"><svg><use href="#cross"/></svg></button></div>
            <div id="cubeStage" hidden><strong></strong><span></span></div>
            <div id="cubeSteps"></div>
            <div class="cube-row"><button id="cubeStep"></button><button id="cubePlay" class="primary"></button><button id="cubeFinish"></button></div>
          </div>
        </section>
      </div>`;
        const order = get('#cubeOrder');
        const methodSelect = get('#cubeMethod');
        for (let i = 2; i <= Rubik.MAX_ORDER; i++)
            order.add(new Option(i + ' × ' + i, String(i)));
        let n = 3, arrows = false;
        let viewOnly = read('cube.lock') === true;
        let method = read('cube.method') === 'fast' ? 'fast' : 'formula';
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
        let solution = [], stages = [], step = 0, autoplay = false;
        let worker, request = 0, solving = false;
        let queue = [], undoing = false;
        const playing = () => !isSolved(state);
        const won = () => !playing() && history.some(m => moveAxis(m, n).layers.length < n);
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
        function slot() { return key + '.' + n + (arrows ? '.arrows' : '.plain'); }
        function persist(target = key) {
            save(target, { n, arrows, initial: toColorString(initial), algorithm, history: format(history),
                elapsed: elapsedMs(), assisted, playing: playing() });
        }
        function restore(data) {
            if (!isObject(data) || typeof data.initial !== 'string' || typeof data.history !== 'string')
                return false;
            const size = typeof data.n === 'number' ? data.n : 3, marked = data.arrows === true;
            if (!Rubik.validOrder(size))
                return false;
            const base = parseColorString(data.initial, size, marked);
            const moves = parse(data.history, size, 100000);
            if (!base || validate(base) || !moves.ok)
                return false;
            n = size;
            arrows = marked;
            initial = base;
            history = moves.moves;
            state = applyMoves(initial, history);
            algorithm = typeof data.algorithm === 'string' ? data.algorithm : '';
            assisted = data.assisted === true;
            elapsed = typeof data.elapsed === 'number' && data.elapsed >= 0 ? data.elapsed : 0;
            return true;
        }
        restore(read(key));
        function changeMode(size, marked) {
            if (size === n && marked === arrows)
                return;
            persist(slot());
            n = size;
            arrows = marked;
            since = undefined;
            input.value = '';
            if (fallback)
                fallback = makeNet(get('#cubeFallback .cube-net'), n);
            if (!restore(read(slot())))
                start(solved(n, arrows), '');
            else {
                stop();
                status();
                persist();
            }
        }
        order.onchange = () => changeMode(Number(order.value), arrows);
        methodSelect.onchange = () => {
            method = methodSelect.value === 'fast' ? 'fast' : 'formula';
            save('cube.method', method);
        };
        button('cubeLock').onclick = () => {
            viewOnly = !viewOnly;
            save('cube.lock', viewOnly);
            view?.lock(viewOnly);
            status();
        };
        button('cubeArrows').onclick = () => changeMode(n, !arrows);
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
            for (const [el, face] of faceButtons) {
                const color = n % 2 ? state[face * n * n + (n * n - 1) / 2] % 6 : face;
                el.style.setProperty('--face', colors[color]);
            }
        }
        function phaseLabel(phase, c) {
            const map = {
                orient: c.phaseOrient, centers: c.phaseCenters, ollParity: c.phaseOllParity, edges: c.phaseEdges,
                cross: c.phaseCross, f2lCorners: c.phaseCorners1, middleEdges: c.phaseMiddle, topCross: c.phaseTopCross,
                topCornersOrient: c.phaseTopOrient, topCornersPerm: c.phaseTopCorners, pllParity: c.phasePllParity,
                topEdgesPerm: c.phaseTopEdges, arrowCenters: c.phaseArrows,
            };
            return map[phase] ?? phase;
        }
        function formulaLabel(formula, c) {
            const map = {
                xyz: c.algXyz, centerComm: c.algCenterComm, ollParityAlg: c.algOllParity, edgeComm: c.algEdgeComm,
                crossAlg: c.algCross, sexyMove: c.algSexy, midEdgeAlg: c.algMidEdge, topCrossAlg: c.algTopCross,
                suneAlg: c.algSune, tPermAlg: c.algTPerm, pllParityAlg: c.algPllParity, uPermAlg: c.algUPerm,
                centerTwistAlg: c.algCenterTwist,
            };
            return map[formula] ?? formula;
        }
        function status() {
            const c = text(), done = won(), busy = !!queue.length;
            const showing = solving || solution.length > 0;
            syncClock();
            order.value = String(n);
            methodSelect.value = method;
            button('cubeLock').setAttribute('aria-pressed', String(viewOnly));
            button('cubeArrows').setAttribute('aria-pressed', String(arrows));
            get('#cubeCount').textContent = String(history.length);
            get('#cubeHistory').textContent = format(history.slice(-10));
            get('#cubeMessage h2').textContent = done ? c.wonTitle : playing() ? c.playingTitle : c.idleTitle;
            get('#cubeMessage p').hidden = showing && !done;
            get('#cubeMessage p').textContent = done ?
                (assisted ? c.wonAssisted : c.wonDesc).replace('{n}', String(history.length)).replace('{time}', clock(elapsedMs())) :
                arrows ? c.directionHelp : playing() ? c.playingDesc : c.idleDesc;
            get('#cubeMessage small').textContent = algorithm ? c.scrambleDesc.replace('{alg}', algorithm) :
                !isSolved(initial) ? c.customDesc : '';
            get('#cubeScramble span').textContent = done ? c.again : c.scramble;
            button('cubeUndo').disabled = busy || solving || !history.length;
            button('cubeReset').disabled = !busy && !solving && !history.length && !showing;
            button('cubeCustom').disabled = busy || solving;
            button('cubeRun').disabled = busy || solving;
            get('#cubeSolveBar').hidden = showing;
            methodSelect.disabled = busy || solving;
            button('cubeSolve').disabled = busy || !playing();
            button('cubeBook').disabled = busy || solving;
            get('#cubeTurns').hidden = showing;
            get('#cubeForm').hidden = showing;
            for (const el of get('#cubeTurns').querySelectorAll('button'))
                el.disabled = undoing;
            get('#cubeSolution').hidden = !showing;
            if (!showing)
                return;
            get('#cubeSolution b').textContent = solving ? c.solving : step === solution.length ? c.solutionDone :
                c.solutionTitle.replace('{n}', String(solution.length)) + ' · ' + (step + 1) + '/' + solution.length;
            const stageBox = get('#cubeStage');
            const activeIdx = !solving && stages.length ? stages.findIndex(s => step < s.start + s.count) : -1;
            const activeStage = !solving && stages.length ? stages[activeIdx >= 0 ? activeIdx : stages.length - 1] : undefined;
            stageBox.hidden = !activeStage;
            if (activeStage) {
                const pos = (activeIdx >= 0 ? activeIdx : stages.length - 1) + 1;
                stageBox.querySelector('strong').textContent = c.stageProgress
                    .replace('{i}', String(pos)).replace('{total}', String(stages.length))
                    .replace('{phase}', phaseLabel(activeStage.phase, c));
                stageBox.querySelector('span').textContent = formulaLabel(activeStage.formula, c);
            }
            const steps = get('#cubeSteps');
            steps.replaceChildren();
            if (solving && !worker && method === 'fast')
                steps.textContent = c.initSolver;
            const first = Math.min(Math.max(0, solution.length - 36), Math.max(0, step - 8));
            if (first > 0)
                steps.append('…');
            solution.slice(first, first + 36).forEach((move, offset) => {
                const i = first + offset;
                const token = document.createElement('span');
                token.textContent = format([move]);
                const inStage = activeStage && i >= activeStage.start && i < activeStage.start + activeStage.count;
                token.className = i < step ? 'past' : i === step ? 'next' : inStage ? 'stage' : '';
                steps.append(token);
            });
            if (solution.length > first + 36)
                steps.append('…');
            button('cubeFinish').disabled = step >= solution.length;
            button('cubeStep').disabled = busy || step >= solution.length;
            button('cubePlay').disabled = step >= solution.length;
            button('cubePlay').textContent = autoplay ? c.pause : c.play;
        }
        function clearSolution() {
            request++;
            solving = autoplay = false;
            solution = [];
            stages = [];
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
            const moves = scrambleFor(n);
            start(applyMoves(solved(n, arrows), moves), format(moves));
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
        function offer(moves, stageList = []) {
            solving = false;
            assisted = true;
            solution = moves;
            stages = stageList;
            persist();
            status();
        }
        async function solve() {
            if (!playing() || solving || queue.length)
                return;
            clearSolution();
            // A verified reverse path is often much shorter than thousands of
            // piece cycles in Fast mode. Formula mode always generates human stages.
            if (method === 'fast' && (n !== 3 || arrows)) {
                const startMoves = parse(algorithm, n);
                if (startMoves.ok && (algorithm || isSolved(initial))) {
                    const back = Rubik.simplify(invert([...startMoves.moves, ...history]));
                    if (back.length && back.length <= Math.max(12, n * n * 8) && isSolved(applyMoves(state, back))) {
                        offer(back);
                        return;
                    }
                }
            }
            const id = request;
            solving = true;
            status();
            try {
                if (!worker) {
                    await Promise.all([loadScript('dist/vendor/cube-solver.js'), loadScript('dist/games/cube-worker.js')]);
                    if (id !== request)
                        return;
                    const url = URL.createObjectURL(new Blob(['(', cubeSolverWorker.toString(), ').call(self);(', cubeWorkerMain.toString(), ')();'], { type: 'text/javascript' }));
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
                        const result = data.ok && typeof data.solution === 'string' ? parse(data.solution, n, 100000) : null;
                        if (!result?.ok || !isSolved(applyMoves(state, result.moves))) {
                            failure(data.error || text().solve);
                            return;
                        }
                        const stageList = Array.isArray(data.stages) ? data.stages : [];
                        offer(result.moves, stageList);
                    };
                }
                worker.postMessage({ id, state, method });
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
                    faceButtons.set(el, FACES.indexOf(base));
                el.textContent = format([move]);
                el.onclick = () => execute([move]);
                get('#cubeTurns').append(el);
            }
        }
        get('#cubeForm').onsubmit = e => {
            e.preventDefault();
            if (queue.length || solving)
                return;
            const parsed = parse(input.value, n);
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
        button('cubeFinish').onclick = () => {
            cancelAnimationFrame(frame);
            queue = [];
            autoplay = false;
            const rest = solution.slice(step);
            state = applyMoves(state, rest);
            history.push(...rest);
            step = solution.length;
            draw();
            status();
            persist();
            tone(880);
        };
        button('cubePlay').onclick = () => {
            autoplay = !autoplay;
            if (autoplay && !queue.length)
                nextStep();
            else
                status();
        };
        function showFormulas() {
            const c = text();
            const evenK = n >= 4 && n % 2 === 0 ? n / 2 : 2;
            const pllH = Array.from({ length: evenK - 1 }, (_, i) => (i + 2) + 'R2').join(' ');
            const pllW = (evenK === 2 ? '' : String(evenK)) + 'Uw2';
            const pllAlg = `${pllH} U2 ${pllH} ${pllW} ${pllH} ${pllW} U2`;
            const groups = [
                {
                    heading: c.formulasUniversal,
                    items: [
                        { name: c.algSexy, alg: "R U R' U'", desc: c.descSexy, min: 2 },
                        { name: c.algMidEdge, alg: "U R U' R' U' F' U F", desc: c.descMidEdge, min: 2 },
                        { name: c.algTopCross, alg: "F R U R' U' F'", desc: c.descTopCross, min: 2 },
                        { name: c.algSune, alg: "R U R' U R U2 R'", desc: c.descSune, min: 2 },
                        { name: c.algTPerm, alg: "R U R' U' R' F R2 U' R' U' R U R' F'", desc: c.descTPerm, min: 2 },
                        { name: c.algUPerm, alg: "R2 U R U R' U' R' U' R' U R'", desc: c.descUPerm, min: 2 },
                    ],
                },
                {
                    heading: c.formulasReduction,
                    items: [
                        { name: c.algCenterComm, alg: "2R U 2L' U' 2R' U 2L U'", desc: c.descCenterComm, min: 4 },
                        { name: c.algEdgeComm, alg: "2R U R U' 2R' U R' U'", desc: c.descEdgeComm, min: 4 },
                        { name: c.algSliceFlip, alg: "Uw R U R' F R' F' R Uw'", desc: c.descSliceFlip, min: 4 },
                        { name: c.algOllParity, alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", desc: c.descOllParity, min: 4 },
                        { name: c.algPllParity, alg: pllAlg, desc: c.descPllParity, min: 4 },
                        { name: c.algCenterTwist, alg: "(R L U2 R' L' U)2", desc: c.descCenterTwist, min: 2 },
                    ],
                },
            ];
            modal(c.formulasTitle + ' · ' + n + '×' + n);
            const wrap = document.createElement('div');
            wrap.className = 'cube-formulas';
            for (const group of groups) {
                const h3 = document.createElement('h3');
                h3.textContent = group.heading;
                wrap.append(h3);
                for (const item of group.items) {
                    const card = document.createElement('div');
                    card.className = 'cube-formula-card';
                    const head = document.createElement('div');
                    head.className = 'cube-formula-head';
                    const title = document.createElement('strong');
                    title.textContent = item.name;
                    const actions = document.createElement('div');
                    actions.className = 'cube-formula-actions';
                    const ok = n >= item.min && parse(item.alg, n).ok;
                    const fillBtn = document.createElement('button');
                    fillBtn.textContent = c.formulaFill;
                    fillBtn.disabled = !ok;
                    fillBtn.onclick = () => {
                        input.value = item.alg;
                        error.textContent = '';
                        closeModal();
                        input.focus();
                    };
                    const runBtn = document.createElement('button');
                    runBtn.className = 'primary';
                    runBtn.textContent = c.formulaRun;
                    runBtn.disabled = !ok || queue.length > 0 || solving;
                    runBtn.onclick = () => {
                        const parsed = parse(item.alg, n);
                        if (!parsed.ok)
                            return;
                        closeModal();
                        execute(parsed.moves);
                    };
                    actions.append(fillBtn, runBtn);
                    head.append(title, actions);
                    const code = document.createElement('code');
                    code.textContent = item.alg;
                    const desc = document.createElement('p');
                    desc.textContent = item.desc;
                    card.append(head, code, desc);
                    wrap.append(card);
                }
            }
            content.replaceChildren(wrap);
        }
        button('cubeBook').onclick = showFormulas;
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
            label('cubeOrder', c.order);
            get('#cubeLock span').textContent = c.viewOnly;
            button('cubeLock').title = c.viewOnlyHelp;
            get('#cubeArrows span').textContent = c.arrows;
            label('cubeMethod', c.solveMethod);
            methodSelect.options[0].textContent = c.methodFormula;
            methodSelect.options[1].textContent = c.methodFast;
            get('#cubeBook span').textContent = c.formulasBtn;
            get('#cubeFinish').textContent = c.finish;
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
                    view.lock(viewOnly);
                }
                catch (err) {
                    console.warn(err);
                    canvas.hidden = button('cubeView').hidden = true;
                    get('#cubeFallback').hidden = false;
                    fallback = makeNet(get('#cubeFallback .cube-net'), n);
                }
            }
            else
                view?.lock(viewOnly);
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
                const size = options.size ?? n;
                if (!Rubik.validOrder(size)) {
                    error.textContent = text().badOrder;
                    return;
                }
                const marked = options.mode === undefined ? arrows : options.mode === 'arrows';
                if (options.state) {
                    const base = parseColorString(options.state, size, marked);
                    if (!base || validate(base)) {
                        error.textContent = text().invalidString;
                        return;
                    }
                    changeMode(size, marked);
                    start(base, '');
                }
                else if (options.start) {
                    const parsed = parse(options.start, size);
                    if (!parsed.ok) {
                        error.textContent = parseError(parsed);
                        return;
                    }
                    changeMode(size, marked);
                    start(applyMoves(solved(n, arrows), parsed.moves), format(parsed.moves));
                }
                else {
                    changeMode(size, marked);
                    if (options.fresh)
                        scramble();
                }
            },
            help() {
                const c = text();
                modal(c.title);
                [c.helpRules, c.helpControls, c.helpNotation, c.layersHelp, c.directionHelp, c.helpSolver].forEach(paragraph);
            },
        };
    }
    Rubik.game = game;
})(Rubik || (Rubik = {}));
registerBundle('cube', () => [Rubik.game()]);
