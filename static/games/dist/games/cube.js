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
    const affected = new WeakMap();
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
        const moved = [];
        const area = n * n;
        faces.forEach((f, i) => {
            if (!layers.includes(f.pos[axis])) {
                perm[i] = i;
                return;
            }
            moved.push(i);
            const dest = index.get(key(rotate(f.pos, axis, q), rotate(f.normal, axis, q)));
            perm[i] = dest;
            const right = rotate(Rubik.FACE_FRAMES[Math.floor(i / area)].right, axis, q);
            const frame = Rubik.FACE_FRAMES[Math.floor(dest / area)];
            const dot = (v) => v[0] * right[0] + v[1] * right[1] + v[2] * right[2];
            deltas[i] = dot(frame.right) === 1 ? 0 : dot(frame.down) === 1 ? 1 : dot(frame.right) === -1 ? 2 : 3;
        });
        spins.set(perm, deltas);
        affected.set(perm, Uint16Array.from(moved));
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
        if (moves.length < 2)
            return moves.length ? applyMove(state, moves[0]) : state.slice();
        // A high-order solution can contain thousands of slice turns. Only copy
        // the selected stickers, including centers that rotate in place.
        const n = Rubik.orderOf(state), arrows = Rubik.directed(state);
        const result = state.slice(), scratch = new Array(state.length);
        for (const move of moves) {
            const perm = permutation(move, n);
            const ids = affected.get(perm);
            const delta = arrows ? spins.get(perm) : undefined;
            for (let i = 0; i < ids.length; i++)
                scratch[i] = result[ids[i]];
            for (let i = 0; i < ids.length; i++) {
                const src = ids[i];
                const value = scratch[i] + (delta ? 6 * delta[src] : 0);
                result[perm[src]] = delta && value >= 30 ? value - 24 : value;
            }
        }
        return result;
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
        morphHelp: '按三阶记号转动。M、E、S 转中层，x、y、z 整体旋转。四面颜色和外形都要复原。',
        pyraHelp: 'U、L、R、B 分别转动上、左、右、后整层。小写只转尖角，加 ′ 反向。',
        skewbHelp: 'R、L、U、B 沿四条体对角线各转 120°，加 ′ 反向。拖动色块也能转动另一半。',
        sqHelp: '(上,下) 每格 30°，负数反转。上下切缝对齐后，用 / 翻转右半边。',
        sq2Help: '二层 SQ 无中层，仅顶底两层按 30° 步进，切缝对齐后用 / 翻转右半边。',
        sq4Help: '四层 SQ：(上,下) 转外层，[上,下] 转内层，四层切缝同时对齐后用 / 翻转右半边。',
        mirrorHelp: '按三阶记号转动。每个块厚度不同，还原为完整立方体外形即过关（中心 90° 偏转会凸出）。',
        megaHelp: '十二面体五魔方：U F R E C L 为上半 6 面，D b l r e c 为下半 6 面，每次旋转 72°（支持 ′ / 2 / 2′）。',
        gearHelp: '齿轮魔方：R / U / F 每次转 180°，中层齿轮联动转 90° 且棱齿轮同步自转 60°。',
        sq2Label: '2 层 SQ',
        sq3Label: '3 层 SQ-1',
        sq4Label: '4 层 SQ',
        gearCubeLabel: '齿轮正方',
        gearCylLabel: '齿轮圆柱',
        gearBallLabel: '齿轮球',
        sqType1: 'SQ-1',
        sqType2: 'SQ-2',
        sqLayerOpt: '{n} 层',
        orderOpt: '{n} 阶',
        sq0Help: 'SQ-0 每层由 4 个 90° 大角块组成，(u,d) 每次转 90°，切缝永不卡住，/ 翻转右半边。',
        ssqHelp: '奇积圆心 SQ（Super SQ-1）：外圈同 SQ-1。<1,1> 使上下圆心同步同向旋转 180°，/ 翻转右半边及其半圆。',
        sq2TypeHelp: 'SQ-2 将每个 60° 角块一分为二变成 12 个 30° 小块，切缝永不阻挡，任意角度都可用 / 翻转右半边。',
        pyraPaintHelp: '点击或拖动给展开图涂色（上 F 绿、左下 L 蓝、右下 R 红、中 D 黄），应用后可直接在 3D 中游玩或求解。',
        pyraNetReadOnly: '当前展开图实时同步 3D 状态；2～3 阶金字塔支持涂色编辑，4～5 阶请使用「打乱公式」开局。',
        pyraString: '状态字符串（FRLD 顺序 {count} 位，. 表示未涂色）',
        skewbPaintHelp: '选择颜色后点击或拖动斜转 6 面展开图填色（每面 1 菱形中心 + 4 角块），应用前会自动校验可解性。',
        skewbString: '状态字符串（URFDLB 顺序 {count} 位，. 表示未涂色）',
        megaPaintHelp: '选择 12 色之一后点击或拖动十二面体双花瓣展开图填色（每面 11 块），应用前会自动校验拼块与奇偶。',
        megaString: '状态字符串（A–L 顺序 {count} 位，. 表示未涂色）',
        sqFormulasTitle: 'SQ 魔方常用公式',
        sqFormulaGroup: '复形、归位与换棱公式',
        phaseSqShape: '复形 (CS · 变回正方)',
        phaseSqCorners: '角块归位 (CO + CP)',
        phaseSqEdges: '棱块归位 (EO + EP)',
        phaseSq4Outer: '多层 SQ · 外层复形与归位 (CS → CP → EP)',
        phaseSq4Inner: '多层 SQ · 内层归位（保持外层）',
        algSqCycle: '四角循环',
        algSqSwap: '交叉换角',
        algSqDiagonal: '对角互换',
        descSqCycle: '在上下两层之间循环移动四个角块。',
        descSqSwap: '将上层的一对对角块与下层的一对对角块交叉互换。',
        descSqDiagonal: '上层和下层各交换一对对角块。',
        algSqCorner: '角棱循环',
        algSqEdge: 'M2 换棱',
        algSqOpp: '双对棱',
        algSqMid: '中层翻正 (Equator Flip)',
        descSqCorner: '从标准正方形开始，四个角块和四个棱块分别循环换位。',
        descSqEdge: '保持角块不动，将上层前、后棱分别与下层后、前棱互换。',
        descSqOpp: '保持所有角块不动，同时互换顶层前后对棱与底层前后对棱。',
        descSqMid: '保持上下两层完全不变，单独将中层翻转 180°。',
        blocked: '切缝未对齐，请先转动上层或下层。',
        twistySolve: '根据当前局面离线求解，可单步查看、自动播放或直接还原。',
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
        helpSolver: '层先法从底层开始，逐层还原。最少步骤会尽量缩短步骤数（不保证严格最短），并显示每步的验证依据。',
        helpLargeSolver: '层先法用三循环从底向上逐层还原，显示每段的目标层和公式。降阶法先拼中心、合并棱块，再按三阶还原。最少步骤会尽量缩短步骤数（不保证严格最短），并显示每步的验证依据。',
        viewOnly: '仅转视角',
        viewOnlyHelp: '开启后在画布上拖动魔方只旋转视角，不拧动魔方层',
        solveMethod: '求解方式',
        methodLayer: '层先法',
        methodSqFormula: '公式解法',
        methodReduction: '降阶法',
        methodFast: '最少步骤',
        layerProgress: '第 {i}/{n} 层',
        formulasBtn: '公式表',
        formulasTitle: 'N 阶通用与降阶公式',
        formulasUniversal: '层先与三循环公式',
        formulasReduction: '高阶降阶与方向公式（4 阶及以上 / 箭头）',
        formulaFill: '填入',
        quickFill: '一键填入',
        fillStage: '填入本段',
        fillSolution: '填入解法',
        fillChunk: '本次填入 {n} 步，执行后可继续填入余下步骤。',
        stageRemaining: '本段还剩 {n} 步',
        whyReverse: '把打乱和操作合并后倒序撤销。{move} 抵消 {undo}，剩余序列已验证能复原。',
        whySequence: '已模拟整段解法。执行 {move} 后，与最终状态不同的位置数从 {a} 变为 {b}。中间步骤可能暂时打乱已对齐的位置。',
        whyLast: '只剩 {move}。模拟这一步后，全部还原条件都成立。',
        formulaRun: '执行',
        stageProgress: '阶段 {i}/{total} · {phase}',
        phaseDirectParity: '调整角块奇偶性',
        phaseDirectCorners: '角块三循环',
        phaseDirectMidges: '中棱三循环',
        phaseDirectWingParity: '调整翼棱奇偶性',
        phaseDirectWings: '翼棱逐块归位',
        phaseDirectCenters: '中心块逐块归位',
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
        algCenterComm: '中心块三循环',
        algOllParity: '高阶翻棱奇偶',
        algEdgeComm: '翼棱三循环',
        algSliceFlip: '切片翻棱配对',
        algCross: '底层四棱归位 (Cross)',
        algSexy: '右手式',
        algMidEdge: '中层归棱',
        algTopCross: '顶层十字',
        algSune: '小鱼',
        algTPerm: 'T-Perm',
        algPllParity: '偶数阶换棱奇偶',
        algAPerm: '角块三循环（A Perm）',
        descAPerm: '循环交换三个顶层角块，保持棱块不动。层先法会在前后加入准备动作和逆动作，选中需要交换的三个角块。',
        algUPerm: '三换棱（U-Perm）',
        algCenterTwist: '中心转向 180°',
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
        morphHelp: '使用三階記號。M、E、S 轉中層，x、y、z 整體旋轉。四面顏色及外形都要復原。',
        pyraHelp: 'U、L、R、B 分別轉動上、左、右、後整層。小寫只轉尖角，加 ′ 反向。',
        skewbHelp: 'R、L、U、B 沿四條體對角線各轉 120°，加 ′ 反向。拖曳色塊也能轉動另一半。',
        sqHelp: '(上,下) 每格 30°，負數反轉。上下切縫對齊後，用 / 翻轉右半邊。',
        sq2Help: '二層 SQ 無中層，僅頂底兩層按 30° 步進，切縫對齊後用 / 翻轉右半邊。',
        sq4Help: '四層 SQ：(上,下) 轉外層，[上,下] 轉內層，四層切縫同時對齊後用 / 翻轉右半邊。',
        mirrorHelp: '按三階記號轉動。每塊厚度不同，還原為完整立方體外形即過關（中心 90° 偏轉會凸出）。',
        megaHelp: '十二面體五魔術方塊：U F R E C L 為上半 6 面，D b l r e c 為下半 6 面，每次旋轉 72°（支援 ′ / 2 / 2′）。',
        gearHelp: '齒輪魔術方塊：R / U / F 每次轉 180°，中層齒輪聯動轉 90° 且邊齒輪同步自轉 60°。',
        sq2Label: '2 層 SQ',
        sq3Label: '3 層 SQ-1',
        sq4Label: '4 層 SQ',
        gearCubeLabel: '齒輪正方',
        gearCylLabel: '齒輪圓柱',
        gearBallLabel: '齒輪球',
        sqType1: 'SQ-1',
        sqType2: 'SQ-2',
        sqLayerOpt: '{n} 層',
        orderOpt: '{n} 階',
        sq0Help: 'SQ-0 每層由 4 個 90° 大角塊組成，(u,d) 每次轉 90°，切縫永不卡住，/ 翻轉右半邊。',
        ssqHelp: '奇積圓心 SQ（Super SQ-1）：外圈同 SQ-1。<1,1> 使上下圓心同步同向旋轉 180°，/ 翻轉右半邊及其半圓。',
        sq2TypeHelp: 'SQ-2 將每個 60° 角塊一分為二變成 12 個 30° 小塊，切縫永不阻擋，任意角度都可用 / 翻轉右半邊。',
        pyraPaintHelp: '點擊或拖動給展開圖塗色（上 F 綠、左下 L 藍、右下 R 紅、中 D 黃），套用後可直接在 3D 中遊玩或求解。',
        pyraNetReadOnly: '目前展開圖即時同步 3D 狀態；2～3 階金字塔支援塗色編輯，4～5 階請使用「打亂公式」開局。',
        pyraString: '狀態字串（FRLD 順序 {count} 位，. 表示未塗色）',
        skewbPaintHelp: '選擇顏色後點擊或拖動斜轉 6 面展開圖填色（每面 1 菱形中心 + 4 角塊），套用前會自動校驗可解性。',
        skewbString: '狀態字串（URFDLB 順序 {count} 位，. 表示未塗色）',
        megaPaintHelp: '選擇 12 色之一後點擊或拖動十二面體雙花瓣展開圖填色（每面 11 塊），套用前會自動校驗拼塊與奇偶。',
        megaString: '狀態字串（A–L 順序 {count} 位，. 表示未塗色）',
        sqFormulasTitle: 'SQ 魔術方塊常用公式',
        sqFormulaGroup: '復形、歸位與換邊公式',
        phaseSqShape: '復形 (CS · 變回正方)',
        phaseSqCorners: '角塊歸位 (CO + CP)',
        phaseSqEdges: '邊塊歸位 (EO + EP)',
        phaseSq4Outer: '多層 SQ · 外層復形與歸位 (CS → CP → EP)',
        phaseSq4Inner: '多層 SQ · 內層歸位（保持外層）',
        algSqCycle: '四角循環',
        algSqSwap: '交叉換角',
        algSqDiagonal: '對角互換',
        descSqCycle: '在上下兩層之間循環移動四個角塊。',
        descSqSwap: '將上層的一對對角塊與下層的一對對角塊交叉互換。',
        descSqDiagonal: '上層和下層各交換一對對角塊。',
        algSqCorner: '角邊循環',
        algSqEdge: 'M2 換邊',
        algSqOpp: '雙對邊',
        algSqMid: '中層翻正 (Equator Flip)',
        descSqCorner: '從標準正方形開始，四個角塊和四個邊塊分別循環換位。',
        descSqEdge: '保持角塊不動，將上層前、後邊分別與下層後、前邊互換。',
        descSqOpp: '保持所有角塊不動，同時互換頂層前後對邊與底層前後對邊。',
        descSqMid: '保持上下兩層完全不變，單獨將中層翻轉 180°。',
        blocked: '切縫未對齊，請先轉動上層或下層。',
        twistySolve: '依目前局面離線求解，可單步查看、自動播放或直接還原。',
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
        helpSolver: '層先法從底層開始，逐層還原。最少步數會盡量縮短步數（不保證嚴格最短），並顯示每步的驗證依據。',
        helpLargeSolver: '層先法用三循環從底向上逐層還原，顯示每段的目標層和公式。降階法先拼中心、合併邊塊，再按三階還原。最少步數會盡量縮短步數（不保證嚴格最短），並顯示每步的驗證依據。',
        viewOnly: '僅轉視角',
        viewOnlyHelp: '開啟後在畫布上拖動方塊只旋轉視角，不轉動方塊層',
        solveMethod: '求解方式',
        methodLayer: '層先法',
        methodSqFormula: '公式解法',
        methodReduction: '降階法',
        methodFast: '最少步數',
        layerProgress: '第 {i}/{n} 層',
        formulasBtn: '公式表',
        formulasTitle: 'N 階通用與降階公式',
        formulasUniversal: '層先與三循環公式',
        formulasReduction: '高階降階與方向公式（4 階及以上 / 箭頭）',
        formulaFill: '填入',
        quickFill: '一鍵填入',
        fillStage: '填入本段',
        fillSolution: '填入解法',
        fillChunk: '本次填入 {n} 步，執行後可繼續填入剩餘步驟。',
        stageRemaining: '本段還剩 {n} 步',
        whyReverse: '把打亂和操作合併後倒序撤銷。{move} 抵消 {undo}，剩餘序列已驗證能復原。',
        whySequence: '已模擬整段解法。執行 {move} 後，與最終狀態不同的位置數從 {a} 變為 {b}。中間步驟可能暫時打亂已對齊的位置。',
        whyLast: '只剩 {move}。模擬這一步後，全部還原條件都成立。',
        formulaRun: '執行',
        stageProgress: '階段 {i}/{total} · {phase}',
        phaseDirectParity: '調整角塊奇偶性',
        phaseDirectCorners: '角塊三循環',
        phaseDirectMidges: '中邊三循環',
        phaseDirectWingParity: '調整翼邊奇偶性',
        phaseDirectWings: '翼邊逐塊歸位',
        phaseDirectCenters: '中心塊逐塊歸位',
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
        algCenterComm: '中心塊三循環',
        algOllParity: '高階翻邊奇偶',
        algEdgeComm: '翼邊三循環',
        algSliceFlip: '切片翻邊配對',
        algCross: '底層四邊歸位 (Cross)',
        algSexy: '右手式',
        algMidEdge: '中層歸邊',
        algTopCross: '頂層十字',
        algSune: '小魚',
        algTPerm: 'T-Perm',
        algPllParity: '偶數階換邊奇偶',
        algAPerm: '角塊三循環（A Perm）',
        descAPerm: '循環交換三個頂層角塊，保持邊塊不動。層先法會加入準備動作和逆動作，選中要交換的三個角塊。',
        algUPerm: '三換邊（U-Perm）',
        algCenterTwist: '中心轉向 180°',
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
        morphHelp: 'Use 3×3 turns, M/E/S slices and x/y/z rotations. Restore the shape and all four colors.',
        pyraHelp: 'U, L, R and B turn the top, left, right and back layers. Lowercase turns just the tip. Add ′ to reverse.',
        skewbHelp: 'R, L, U and B turn 120° about the diagonals. Add ′ to reverse. Drag a sticker to turn the opposite half.',
        sqHelp: '(top,bottom) counts 30° turns. Negative numbers reverse direction. Align both cuts and use / to flip the right half.',
        sq2Help: '2-Layer SQ has no middle equator. Turn top/bottom in 30° steps and slice with / when cuts align.',
        sq4Help: '4-Layer SQ: (U,D) turns outer layers, [u,d] turns inner layers, and / flips the right half when all 4 layers align.',
        mirrorHelp: 'Uses standard 3×3 turns. Restore the full rectangular cube shape — every piece has a unique thickness.',
        megaHelp: '12-face dodecahedron: U F R E C L for upper faces, D b l r e c for lower faces, 72° per turn (supports ′ / 2 / 2′).',
        gearHelp: 'Gear Cube: R / U / F turns 180°, driving the middle slice 90° and spinning geared edges 60°.',
        sq2Label: '2-Layer SQ',
        sq3Label: '3-Layer SQ-1',
        sq4Label: '4-Layer SQ',
        gearCubeLabel: 'Gear Cube',
        gearCylLabel: 'Gear Cylinder',
        gearBallLabel: 'Gear Ball',
        sqType1: 'SQ-1',
        sqType2: 'SQ-2',
        sqLayerOpt: '{n} Layers',
        orderOpt: '{n}×{n}',
        sq0Help: 'Square-0 has four 90° corners per layer: (u,d) turns in 90° steps and / flips the right half without bandaging.',
        ssqHelp: 'Super Square-1 uses SQ-1 outer turns. <1,1> turns both centers together by 180°. / flips the right half including both right semicircles.',
        sq2TypeHelp: 'Square-2 splits every 60° corner into two 30° wedges, so / is never bandaged and works at any angle.',
        pyraPaintHelp: 'Click or drag to paint the unfolded tetrahedron (F green, R red, L blue, D yellow). Apply to play or solve in 3D.',
        pyraNetReadOnly: 'Live unfolded net of the current 3D state. Painting is supported for 2×2 and 3×3; use Scramble for 4×4–5×5.',
        pyraString: 'State string ({count} chars in FRLD order, . = unpainted)',
        skewbPaintHelp: 'Pick a color and click or drag across the 6-face Skewb net (1 center diamond + 4 corners per face).',
        skewbString: 'State string ({count} chars in URFDLB order, . = unpainted)',
        megaPaintHelp: 'Pick one of 12 colors and click or drag across the 12-pentagon Megaminx net (11 stickers per face).',
        megaString: 'State string ({count} chars in A–L order, . = unpainted)',
        sqFormulasTitle: 'Square-1 Formulas',
        sqFormulaGroup: 'Cubeshape, Corner & Edge Formulas',
        phaseSqShape: 'Cubeshape (CS)',
        phaseSqCorners: 'Corner Orientation & Perm (CO + CP)',
        phaseSqEdges: 'Edge Orientation & Perm (EO + EP)',
        phaseSq4Outer: 'Multi-Layer SQ · Outer Layers (CS → CP → EP)',
        phaseSq4Inner: 'Multi-Layer SQ · Inner Layers (Preserve Outer)',
        algSqCycle: '4-cycle',
        algSqSwap: 'Cross swap',
        algSqDiagonal: 'Diagonals',
        descSqCycle: 'Cycles four corners between the top and bottom layers.',
        descSqSwap: 'Swaps a diagonal pair of top corners with the opposite corners below.',
        descSqDiagonal: 'Swaps two diagonally opposite corners on each outer layer.',
        algSqCorner: '4-cycle',
        algSqEdge: 'M2',
        algSqOpp: 'Opp-Opp',
        algSqMid: 'Equator Flip (Middle Layer)',
        descSqCorner: 'From the standard cube shape, cycles four corners and four edges.',
        descSqEdge: 'Swaps UF with DB and UB with DF while keeping all corners in place.',
        descSqOpp: 'Swaps opposite edges on both U and D layers while leaving all 8 corners fixed.',
        descSqMid: 'Flips the middle equator piece by 180° without altering the U or D layers.',
        blocked: 'Cuts misaligned. Turn the top or bottom before slicing.',
        twistySolve: 'Solve offline from the current position. Step through the moves, play or finish immediately.',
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
        helpSolver: 'Layer by layer starts at the bottom and works up. Minimum steps tries to shorten the solution (not guaranteed strictly shortest) and explains how moves were verified.',
        helpLargeSolver: 'Layer by layer uses three-cycles from the bottom up and shows the target layer and moves. Reduction solves centers and pairs edges before using 3×3 formulas. Minimum steps tries to shorten the solution (not guaranteed strictly shortest) and explains how moves were verified.',
        viewOnly: 'View only',
        viewOnlyHelp: 'Drag anywhere on the cube to orbit the camera without turning layers',
        solveMethod: 'Solver mode',
        methodLayer: 'Layer by layer',
        methodSqFormula: 'Formula solve',
        methodReduction: 'Reduction',
        methodFast: 'Minimum steps',
        layerProgress: 'Layer {i}/{n}',
        formulasBtn: 'Formulas',
        formulasTitle: 'Universal & Reduction Formulas',
        formulasUniversal: 'Layer-by-layer formulas and three-cycles',
        formulasReduction: 'Big-Cube Reduction & Supercube Formulas (4×4+ / Arrows)',
        formulaFill: 'Fill',
        quickFill: 'Quick fill',
        fillStage: 'Fill stage',
        fillSolution: 'Fill moves',
        fillChunk: 'Filled the next {n} moves. Run them to fill the next batch.',
        stageRemaining: '{n} moves left in this stage',
        whyReverse: 'Undo the combined scramble and moves in reverse order. {move} cancels {undo}. The remaining sequence has been verified.',
        whySequence: 'Simulating {move} changes the number of positions differing from the verified final state from {a} to {b}. A sequence can temporarily disturb aligned positions.',
        whyLast: 'Simulating the last move {move} satisfies every solved-state condition.',
        formulaRun: 'Run',
        stageProgress: 'Stage {i}/{total} · {phase}',
        phaseDirectParity: 'Adjust corner parity',
        phaseDirectCorners: 'Cycle corners',
        phaseDirectMidges: 'Cycle central edges',
        phaseDirectWingParity: 'Adjust wing parity',
        phaseDirectWings: 'Place wings',
        phaseDirectCenters: 'Place centers',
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
        algCenterComm: 'Center commutator',
        algOllParity: 'OLL wing parity',
        algEdgeComm: 'Wing 3-cycle',
        algSliceFlip: 'Slice-flip-slice',
        algCross: 'Bottom Cross Insertion',
        algSexy: 'Right trigger',
        algMidEdge: 'Middle edge insert',
        algTopCross: 'Top cross',
        algSune: 'Sune',
        algTPerm: 'T-Perm',
        algPllParity: 'Even-cube PLL parity',
        algAPerm: 'Corner 3-cycle (A-perm)',
        descAPerm: 'Cycles three top corners without moving edges. Layer-by-layer mode uses setup moves and their inverses to select the three target corners.',
        algUPerm: '3-edge cycle (U-perm)',
        algCenterTwist: 'Center 180° twist',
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
        morphHelp: '3×3 と同じ記号で回します。M・E・S は中層、x・y・z は全体回転。形と4面の色を揃えます。',
        pyraHelp: 'U・L・R・B は上・左・右・奥の層を回します。小文字は先端のみ、′ は逆回転です。',
        skewbHelp: 'R・L・U・B は対角線を軸に120°回します。′ は逆回転。反対側もドラッグで回せます。',
        sqHelp: '(上,下) は30°単位で、負数は逆回転です。切れ目を揃え、/ で右半分を反転します。',
        sq2Help: '2層SQは中段なし。上下を30°単位で回し、切れ目が揃ったら / で右半分を反転します。',
        sq4Help: '4層SQ：(上,下)で外層、[上,下]で内層を回し、全4層の切れ目が揃ったら / で反転します。',
        mirrorHelp: '3×3と同じ記号で回します。各パーツの厚みが異なり、完全な立方体の形に戻せばクリアです。',
        megaHelp: '12面体メガミンクス：上半分 U F R E C L、下半分 D b l r e c を72°ずつ回転（′ / 2 / 2′ 対応）。',
        gearHelp: 'ギアキューブ：R・U・F は180°回転し、中層が90°、ギアエッジが60°連動回転します。',
        sq2Label: '2層 SQ',
        sq3Label: '3層 SQ-1',
        sq4Label: '4層 SQ',
        gearCubeLabel: 'ギア正方',
        gearCylLabel: 'ギア円柱',
        gearBallLabel: 'ギア球',
        sqType1: 'SQ-1',
        sqType2: 'SQ-2',
        sqLayerOpt: '{n} 層',
        orderOpt: '{n} 階',
        sq0Help: 'SQ-0 は各層 4 つの 90° コーナーで構成され、(u,d) は 90° 単位で回転し、/ は常に詰まらず右半分を反転できます。',
        ssqHelp: 'スーパー SQ-1 の外周は SQ-1 と同じです。<1,1> で上下の円盤が同じ方向に 180° 回転し、/ で半円を含む右半分が反転します。',
        sq2TypeHelp: 'SQ-2 は 60° コーナーを 30° ずつ 2 分割した構造で、切れ目が詰まらず任意の角度で / 反転できます。',
        pyraPaintHelp: '展開図をクリックまたはドラッグして塗ります（F 緑・R 赤・L 青・D 黄）。適用すると 3D で操作・自動解法できます。',
        pyraNetReadOnly: '現在の 3D 状態の展開図です。2～3 階は色塗り編集に対応、4～5 階は手順入力をご利用ください。',
        pyraString: '状態文字列（FRLD 順 {count} 文字、. は未塗装）',
        skewbPaintHelp: '色を選んでスキューブ 6 面展開図（各面 中心1＋コーナー4）をクリックまたはドラッグで塗ります。',
        skewbString: '状態文字列（URFDLB 順 {count} 文字、. は未塗装）',
        megaPaintHelp: '12 色から選んで十二面体展開図（各面 11 枚）をクリックまたはドラッグで塗ります。',
        megaString: '状態文字列（A–L 順 {count} 文字、. は未塗装）',
        sqFormulasTitle: 'SQ よく使う公式集',
        sqFormulaGroup: '復形・コーナー・エッジ公式',
        phaseSqShape: '復形 (CS · 立方体化)',
        phaseSqCorners: 'コーナー揃え (CO + CP)',
        phaseSqEdges: 'エッジ揃え (EO + EP)',
        phaseSq4Outer: '多層 SQ · 外層の復形と揃え (CS → CP → EP)',
        phaseSq4Inner: '多層 SQ · 内層の揃え（外層維持）',
        algSqCycle: '角の4巡回',
        algSqSwap: '上下交換',
        algSqDiagonal: '対角交換',
        descSqCycle: '上下層の間で4つのコーナーを巡回させます。',
        descSqSwap: '上層の対角の2つを下層の反対側のコーナーと交換します。',
        descSqDiagonal: '上下層でそれぞれ対角のコーナーを交換します。',
        algSqCorner: '4巡回',
        algSqEdge: 'M2',
        algSqOpp: '対辺交換',
        algSqMid: '中層反転 (Equator Flip)',
        descSqCorner: '標準の立方体の形からコーナーとエッジを4つずつ巡回させます。',
        descSqEdge: 'コーナーを保ったまま、UF と DB、UB と DF を交換します。',
        descSqOpp: 'コーナーを崩さず上下層の向かい合うエッジを同時に交換します。',
        descSqMid: '上下層を変えずに中層だけを 180° 反転させます。',
        blocked: '切れ目が揃っていません。上段か下段を回してください。',
        twistySolve: '現在の配置からオフラインで解きます。1手ずつ確認、自動再生、一括で揃えることができます。',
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
        helpSolver: '層先法は下から順に揃えます。最短手順は手数をなるべく短くし（厳密な最短は保証しません）、各手の検証内容を表示します。',
        helpLargeSolver: '層先法は3巡回で下から順に揃え、対象の層と公式を表示します。降階法はセンターとエッジを揃えてから3×3として解きます。最短手順は手数をなるべく短くし（厳密な最短は保証しません）、各手の検証内容を表示します。',
        viewOnly: '視点のみ',
        viewOnlyHelp: 'オンの間はキューブ上をドラッグしても層を回さず視点のみ回転します',
        solveMethod: '解法モード',
        methodLayer: '層先法',
        methodSqFormula: '公式解法',
        methodReduction: '降階法',
        methodFast: '最短手順',
        layerProgress: '{i}/{n} 層目',
        formulasBtn: '公式集',
        formulasTitle: 'N×N 基本公式・降階公式集',
        formulasUniversal: '層別の公式と3巡回',
        formulasReduction: '多分割降階・矢印公式（4×4 以上 / 矢印）',
        formulaFill: '入力',
        quickFill: '簡単入力',
        fillStage: 'この段を入力',
        fillSolution: '解法を入力',
        fillChunk: '次の {n} 手を入力しました。実行後に残りの手順を入力できます。',
        stageRemaining: 'この段は残り {n} 手',
        whyReverse: 'スクランブルと操作をまとめて逆順に戻します。{move} は {undo} を打ち消します。残りの手順も検証済みです。',
        whySequence: '{move} を試すと、検証済みの最終状態と異なる位置は {a} から {b} に変わります。途中で一時的に揃った位置を崩す場合があります。',
        whyLast: '最後の {move} を試すと、すべての完成条件を満たします。',
        formulaRun: '実行',
        stageProgress: 'ステップ {i}/{total} · {phase}',
        phaseDirectParity: 'コーナーのパリティ調整',
        phaseDirectCorners: 'コーナーの3巡回',
        phaseDirectMidges: '中央エッジの3巡回',
        phaseDirectWingParity: 'ウィングのパリティ調整',
        phaseDirectWings: 'ウィングを配置',
        phaseDirectCenters: 'センターを配置',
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
        algCenterComm: 'センターの3巡回',
        algOllParity: 'OLL パリティ',
        algEdgeComm: 'ウィングの3巡回',
        algSliceFlip: 'スライス・反転・戻し',
        algCross: '下層クロス挿入',
        algSexy: '右手基本',
        algMidEdge: '中層エッジ挿入',
        algTopCross: '上層クロス',
        algSune: 'スーン',
        algTPerm: 'T パーム',
        algPllParity: '偶数階 PLL パリティ',
        algAPerm: 'コーナーの3巡回（A パーム）',
        descAPerm: 'エッジを動かさずに上層のコーナー3個を巡回します。層先法では準備手順とその逆手順で対象を選びます。',
        algUPerm: 'エッジの3巡回（U パーム）',
        algCenterTwist: 'センター180°回転',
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
    // Pointer events often arrive faster than the display refreshes. A turn
    // rendered in the meantime also consumes the latest camera position.
    function viewport(canvas, renderer, camera, position, render) {
        let frame = 0, width = 0, height = 0, ratio = 0;
        function draw() {
            if (frame) {
                cancelAnimationFrame(frame);
                frame = 0;
                position();
            }
            render();
        }
        function schedule() {
            if (!frame)
                frame = requestAnimationFrame(draw);
        }
        function resize() {
            const w = canvas.clientWidth, h = canvas.clientHeight;
            if (!w || !h)
                return;
            const scale = renderer ? Math.min(devicePixelRatio, 2) : Math.min(1, 800 / Math.max(w, h));
            if (width === w && height === h && ratio === scale)
                return;
            width = w;
            height = h;
            ratio = scale;
            if (renderer)
                renderer.setDrawingBufferSize(w, h, scale);
            else {
                canvas.width = Math.floor(w * scale);
                canvas.height = Math.floor(h * scale);
            }
            camera.aspect = w / h;
            position();
            draw();
        }
        new ResizeObserver(resize).observe(canvas);
        resize();
        canvas.addEventListener('webglcontextrestored', () => { width = 0; resize(); });
        return { draw, schedule };
    }
    Rubik.viewport = viewport;
    function stickerShape(curveSegments) {
        const path = new THREE.Shape();
        const r = .453, k = .335;
        path.moveTo(-k, -r).lineTo(k, -r).quadraticCurveTo(r, -r, r, -k)
            .lineTo(r, k).quadraticCurveTo(r, r, k, r)
            .lineTo(-k, r).quadraticCurveTo(-r, r, -r, k)
            .lineTo(-r, -k).quadraticCurveTo(-r, -r, -k, -r);
        return new THREE.ShapeGeometry(path, curveSegments);
    }
    function createView(canvas, turn) {
        const { facelets, moveAxis, quarterTurns, layerTurn, rotate } = Rubik;
        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        const scene = new THREE.Scene(), pivot = new THREE.Group();
        const camera = new THREE.PerspectiveCamera(32, 1, 1, 250);
        const sun = new THREE.DirectionalLight(0xffffff, 2.0);
        sun.position.set(4, 8, 5);
        const fill = new THREE.DirectionalLight(0xdbeaff, 1.0);
        fill.position.set(-4, 1, -5);
        scene.add(pivot, sun, fill, new THREE.AmbientLight(0xffffff, 1.75));
        // Adaptive LOD geometries keep low-order cubes rounded and high-order cubes lightweight.
        const bodyGeos = [
            new THREE.RoundedBoxGeometry(.984, .984, .984, 2, .078),
            new THREE.RoundedBoxGeometry(.984, .984, .984, 1, .072),
            new THREE.BoxGeometry(.984, .984, .984),
        ];
        const stickerGeos = [
            stickerShape(4),
            stickerShape(2),
            new THREE.PlaneGeometry(.9, .9),
        ];
        const arrowPath = new THREE.Shape();
        arrowPath.moveTo(0, .29).lineTo(.25, .025).lineTo(.085, .025).lineTo(.085, -.24)
            .lineTo(-.085, -.24).lineTo(-.085, .025).lineTo(-.25, .025).lineTo(0, .29);
        const arrowGeo = new THREE.ShapeGeometry(arrowPath);
        // Push plastic slightly back and pull arrows slightly forward to prevent Z-fighting at any order.
        const plastic = new THREE.MeshLambertMaterial({
            color: '#151a23',
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1,
        });
        const stickerMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
        const arrowMat = new THREE.MeshLambertMaterial({
            color: 0xffffff,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
        });
        const palette = Rubik.colors.map(c => new THREE.Color(c));
        const lightInk = new THREE.Color('#ffffff');
        const darkInk = new THREE.Color('#112031');
        const arrowRotZ = [0, 1, 2, 3].map(a => new THREE.Matrix4().makeRotationZ(-a * Math.PI / 2));
        const unitScale = new THREE.Vector3(1, 1, 1);
        const tmpPos = new THREE.Vector3();
        const tmpEuler = new THREE.Euler();
        const tmpQuat = new THREE.Quaternion();
        let n = 0;
        let faces = [];
        let pieceCoords = [];
        let pieceMatrices = [];
        let stickerMatrices = [];
        let arrowBaseMatrices = [];
        let stickerColors = [];
        let arrowMatrices = [];
        let arrowColors = [];
        let marked = false;
        let animating = false;
        let previous;
        const bodyHoles = [], stickerHoles = [];
        // Pack moving instances into the pivot. Fill the holes left at the
        // front with stationary instances from the tail. The untouched majority
        // of a 17x17 cube stays in place throughout a narrow turn.
        function partition(total, moving, holes, move, fill) {
            let count = 0;
            for (let i = 0; i < total; i++) {
                if (moving(i)) {
                    holes.push(i);
                    move(i, count++);
                }
            }
            let tail = total - 1;
            for (let i = 0; i < holes.length; i++) {
                if (holes[i] >= total - count) {
                    holes.length = i;
                    break;
                }
                while (moving(tail))
                    tail--;
                fill(tail--, holes[i]);
            }
            return count;
        }
        let staticBodies;
        let movingBodies;
        let staticStickers;
        let movingStickers;
        let staticArrows;
        let movingArrows;
        function disposeMesh(mesh, parent) {
            if (!mesh)
                return;
            parent.remove(mesh);
            mesh.dispose();
        }
        function makeInstanced(geo, mat, capacity, initColor) {
            const mesh = new THREE.InstancedMesh(geo, mat, capacity);
            mesh.frustumCulled = false;
            if (initColor && capacity > 0) {
                for (let i = 0; i < capacity; i++)
                    mesh.setColorAt(i, initColor);
                if (mesh.instanceColor)
                    mesh.instanceColor.needsUpdate = true;
            }
            return mesh;
        }
        function rebuild(order) {
            n = order;
            animating = false;
            previous = undefined;
            bodyHoles.length = stickerHoles.length = 0;
            pivot.rotation.set(0, 0, 0);
            disposeMesh(staticBodies, scene);
            disposeMesh(movingBodies, pivot);
            disposeMesh(staticStickers, scene);
            disposeMesh(movingStickers, pivot);
            disposeMesh(staticArrows, scene);
            disposeMesh(movingArrows, pivot);
            const lod = n <= 5 ? 0 : n <= 9 ? 1 : 2;
            const bodyGeo = bodyGeos[lod];
            const stickerGeo = stickerGeos[lod];
            pieceCoords = [];
            pieceMatrices = [];
            const r = (n - 1) / 2;
            for (let x = -r; x <= r; x++)
                for (let y = -r; y <= r; y++)
                    for (let z = -r; z <= r; z++) {
                        if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < r)
                            continue;
                        pieceCoords.push([x, y, z]);
                        pieceMatrices.push(new THREE.Matrix4().makeTranslation(x, y, z));
                    }
            faces = facelets(n);
            stickerMatrices = [];
            arrowBaseMatrices = [];
            stickerColors = new Array(faces.length);
            arrowMatrices = new Array(faces.length);
            arrowColors = new Array(faces.length);
            faces.forEach(({ pos, normal }, index) => {
                const [nx, ny, nz] = normal;
                // Match the URFDLB face frames, including the two poles.
                tmpEuler.set(-ny * Math.PI / 2, nz < 0 ? Math.PI : nx * Math.PI / 2, 0);
                tmpQuat.setFromEuler(tmpEuler);
                tmpPos.set(pos[0] + nx * .4975, pos[1] + ny * .4975, pos[2] + nz * .4975);
                stickerMatrices.push(new THREE.Matrix4().compose(tmpPos, tmpQuat, unitScale));
                tmpPos.set(pos[0] + nx * .4995, pos[1] + ny * .4995, pos[2] + nz * .4995);
                arrowBaseMatrices.push(new THREE.Matrix4().compose(tmpPos, tmpQuat, unitScale));
                arrowMatrices[index] = new THREE.Matrix4();
                stickerColors[index] = palette[Math.floor(index / (n * n))];
                arrowColors[index] = darkInk;
            });
            const bodyCount = pieceMatrices.length;
            const stickerCount = faces.length;
            staticBodies = makeInstanced(bodyGeo, plastic, bodyCount);
            movingBodies = makeInstanced(bodyGeo, plastic, bodyCount);
            movingBodies.count = 0;
            for (let i = 0; i < bodyCount; i++)
                staticBodies.setMatrixAt(i, pieceMatrices[i]);
            staticBodies.instanceMatrix.needsUpdate = true;
            staticStickers = makeInstanced(stickerGeo, stickerMat, stickerCount, palette[0]);
            movingStickers = makeInstanced(stickerGeo, stickerMat, stickerCount, palette[0]);
            movingStickers.count = 0;
            for (let i = 0; i < stickerCount; i++)
                staticStickers.setMatrixAt(i, stickerMatrices[i]);
            staticStickers.instanceMatrix.needsUpdate = true;
            staticStickers.computeBoundingSphere();
            staticArrows = makeInstanced(arrowGeo, arrowMat, stickerCount, darkInk);
            movingArrows = makeInstanced(arrowGeo, arrowMat, stickerCount, darkInk);
            staticArrows.visible = false;
            movingArrows.visible = false;
            movingArrows.count = 0;
            scene.add(staticBodies, staticStickers, staticArrows);
            pivot.add(movingBodies, movingStickers, movingArrows);
            zoom = 1;
        }
        let yaw = .62, pitch = .49, zoom = 1;
        const { draw, schedule } = viewport(canvas, renderer, camera, orbit, () => {
            if (n)
                renderer.render(scene, camera);
        });
        function orbit() {
            const order = n || 3;
            const r = 10.9 * order / 3 / (Math.min(1, camera.aspect) * zoom);
            const radius = order * .9;
            camera.near = Math.max(.2, r - radius * 1.15);
            camera.far = r + radius * 1.25 + 10;
            camera.updateProjectionMatrix();
            camera.position.set(r * Math.sin(yaw) * Math.cos(pitch), r * Math.sin(pitch), r * Math.cos(yaw) * Math.cos(pitch));
            camera.lookAt(0, 0, 0);
        }
        function reset() { yaw = .62; pitch = .49; zoom = 1; orbit(); draw(); }
        // Only the temporary pivot moves. Recolor fixed slots after each turn
        // so the rendered cube never accumulates floating-point rotations.
        function show(state) {
            pivot.rotation.set(0, 0, 0);
            const changed = faces.length !== state.length;
            if (changed)
                rebuild(Rubik.orderOf(state));
            else if (animating && staticBodies && movingBodies && staticStickers && movingStickers && movingArrows) {
                animating = false;
                movingBodies.count = 0;
                movingStickers.count = 0;
                movingArrows.count = 0;
                movingArrows.visible = false;
                staticBodies.count = pieceMatrices.length;
                for (const i of bodyHoles)
                    staticBodies.setMatrixAt(i, pieceMatrices[i]);
                if (bodyHoles.length)
                    staticBodies.instanceMatrix.needsUpdate = true;
                staticStickers.count = stickerMatrices.length;
                for (const i of stickerHoles)
                    staticStickers.setMatrixAt(i, stickerMatrices[i]);
                if (stickerHoles.length)
                    staticStickers.instanceMatrix.needsUpdate = true;
            }
            marked = Rubik.directed(state);
            if (staticStickers && staticArrows) {
                let hole = 0;
                for (let i = 0; i < state.length; i++) {
                    if (stickerHoles[hole] === i)
                        hole++;
                    else if (previous?.[i] === state[i])
                        continue;
                    const v = state[i], color = v % 6;
                    const col = palette[color];
                    stickerColors[i] = col;
                    staticStickers.setColorAt(i, col);
                    if (marked) {
                        const ink = color === 5 || color === 1 ? lightInk : darkInk;
                        arrowColors[i] = ink;
                        const mat = arrowMatrices[i];
                        mat.copy(arrowBaseMatrices[i]).multiply(arrowRotZ[Rubik.angle(v) & 3]);
                        staticArrows.setMatrixAt(i, mat);
                        staticArrows.setColorAt(i, ink);
                    }
                }
                if (staticStickers.instanceColor)
                    staticStickers.instanceColor.needsUpdate = true;
                staticArrows.visible = marked;
                if (marked) {
                    staticArrows.count = faces.length;
                    staticArrows.instanceMatrix.needsUpdate = true;
                    if (staticArrows.instanceColor)
                        staticArrows.instanceColor.needsUpdate = true;
                }
            }
            previous = state;
            bodyHoles.length = stickerHoles.length = 0;
            if (changed)
                orbit();
            draw();
        }
        let rotationKey = 'x', rotationAngle = 0;
        function animate(move, progress) {
            if (!staticBodies || !movingBodies || !staticStickers || !movingStickers || !staticArrows || !movingArrows)
                return;
            if (!animating) {
                const { axis, layers } = moveAxis(move, n);
                rotationKey = ['x', 'y', 'z'][axis];
                rotationAngle = quarterTurns(move) * Math.PI / 2;
                animating = true;
                const movingLayer = new Set(layers);
                const mb = partition(pieceCoords.length, i => movingLayer.has(pieceCoords[i][axis]), bodyHoles, (i, j) => movingBodies.setMatrixAt(j, pieceMatrices[i]), (i, j) => staticBodies.setMatrixAt(j, pieceMatrices[i]));
                staticBodies.count = pieceCoords.length - mb;
                movingBodies.count = mb;
                if (bodyHoles.length)
                    staticBodies.instanceMatrix.needsUpdate = true;
                movingBodies.instanceMatrix.needsUpdate = true;
                function copySticker(stickers, arrows, i, j) {
                    stickers.setMatrixAt(j, stickerMatrices[i]);
                    stickers.setColorAt(j, stickerColors[i]);
                    if (marked) {
                        arrows.setMatrixAt(j, arrowMatrices[i]);
                        arrows.setColorAt(j, arrowColors[i]);
                    }
                }
                const ms = partition(faces.length, i => movingLayer.has(faces[i].pos[axis]), stickerHoles, (i, j) => copySticker(movingStickers, movingArrows, i, j), (i, j) => copySticker(staticStickers, staticArrows, i, j));
                const ss = faces.length - ms;
                staticStickers.count = ss;
                movingStickers.count = ms;
                if (stickerHoles.length)
                    staticStickers.instanceMatrix.needsUpdate = true;
                movingStickers.instanceMatrix.needsUpdate = true;
                if (staticStickers.instanceColor)
                    staticStickers.instanceColor.needsUpdate = true;
                if (movingStickers.instanceColor)
                    movingStickers.instanceColor.needsUpdate = true;
                staticArrows.visible = marked && ss > 0;
                movingArrows.visible = marked && ms > 0;
                if (marked) {
                    staticArrows.count = ss;
                    movingArrows.count = ms;
                    staticArrows.instanceMatrix.needsUpdate = true;
                    movingArrows.instanceMatrix.needsUpdate = true;
                    if (staticArrows.instanceColor)
                        staticArrows.instanceColor.needsUpdate = true;
                    if (movingArrows.instanceColor)
                        movingArrows.instanceColor.needsUpdate = true;
                }
            }
            pivot.rotation[rotationKey] = rotationAngle * progress * progress * (3 - 2 * progress);
            draw();
        }
        const ray = new THREE.Raycaster();
        const candidate = new THREE.Mesh(stickerGeos[0], stickerMat);
        const point = new THREE.Vector3();
        function pick(e) {
            if (animating || !staticStickers)
                return undefined;
            const rect = canvas.getBoundingClientRect();
            if (!rect.width || !rect.height)
                return undefined;
            ray.setFromCamera(new THREE.Vector2(2 * (e.clientX - rect.left) / rect.width - 1, 1 - 2 * (e.clientY - rect.top) / rect.height), camera);
            // Intersect the six face planes, then test just the candidate sticker
            // against its actual rounded geometry (including the gaps between tiles).
            const { origin, direction } = ray.ray;
            const dot = (v, axis) => v.x * axis[0] + v.y * axis[1] + v.z * axis[2];
            for (const [face, frame] of Rubik.FACE_FRAMES.entries()) {
                const speed = dot(direction, frame.n);
                if (speed >= 0)
                    continue;
                const t = (n / 2 - .0025 - dot(origin, frame.n)) / speed;
                if (t <= 0)
                    continue;
                point.copy(direction).multiplyScalar(t).add(origin);
                const col = Math.floor(dot(point, frame.right) + n / 2);
                const row = Math.floor(dot(point, frame.down) + n / 2);
                if (row < 0 || row >= n || col < 0 || col >= n)
                    continue;
                const instanceId = (face * n + row) * n + col;
                candidate.geometry = staticStickers.geometry;
                candidate.matrixWorld.copy(stickerMatrices[instanceId]);
                const hit = ray.intersectObjects([candidate], false)[0];
                if (hit)
                    return { ...hit, instanceId };
            }
            return undefined;
        }
        // Compare the swipe with the two possible positive rotation tangents
        // projected at the actual hit point, including perspective foreshortening.
        function swipe(hit, dx, dy) {
            const face = faces[hit.instanceId];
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
                if (!animating)
                    swipe(drag.hit, dx, dy);
                drag = undefined;
            }
            else {
                drag.x = e.clientX;
                drag.y = e.clientY;
                yaw -= dx * .009;
                pitch = Math.max(-1.56, Math.min(1.56, pitch + dy * .009));
                schedule();
            }
        };
        canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId)
            drag = undefined; };
        canvas.ondblclick = e => { if (locked || !pick(e))
            reset(); };
        canvas.onwheel = e => {
            e.preventDefault();
            zoom = Math.max(.72, Math.min(n > 5 ? 2.5 : 1.48, zoom * Math.exp(-e.deltaY * .001)));
            schedule();
        };
        return { show, animate, reset, lock };
    }
    Rubik.createView = createView;
})(Rubik || (Rubik = {}));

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
    function sqHalfHeight(layers) {
        return layers === 2 ? SQ1_S / 2 : SQ1_S;
    }
    // Lower the cap before clipping to preserve its sticker tag.
    function sqSlabSolid(s, height) {
        return makeCubeSolid(s).map(face => ({
            ...face, verts: face.verts.map(([x, y, z]) => [x, y > 0 ? height : y, z]),
        }));
    }
    function buildSqSlabPieces(yMin, yMax, idOffset, hideCap) {
        const s = SQ1_S;
        const n15Neg = [-Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
        const ray15ToSmall = [-Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12)];
        const ray15ToLarge = [Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)];
        const ray75ToSmall = [-Math.sin(Math.PI / 12), 0, Math.cos(Math.PI / 12)];
        const out = [];
        for (let c = 0; c < 8; c++) {
            const [capC, wallSmallC, wallLargeC] = SQ1_CORNER_COLORS[c];
            let poly = sqSlabSolid(s, yMax).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: hideCap ? -1 : capC };
                if (f.tag === 2)
                    return { ...f, tag: wallSmallC };
                if (f.tag === 1)
                    return { ...f, tag: wallLargeC };
                return { ...f, tag: -1 };
            });
            poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
            poly = clipPolyhedron(poly, ray15ToSmall, -SQ1_GAP);
            poly = clipPolyhedron(poly, Twisty.vScale(ray75ToSmall, -1), -SQ1_GAP);
            out.push(buildPieceSpec(idOffset + c, poly, 0.034, 0.005));
        }
        for (let e = 0; e < 8; e++) {
            const [capC, wallC] = SQ1_EDGE_COLORS[e];
            let poly = sqSlabSolid(s, yMax).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: hideCap ? -1 : capC };
                if (f.tag === 2)
                    return { ...f, tag: wallC };
                return { ...f, tag: -1 };
            });
            poly = clipPolyhedron(poly, [0, -1, 0], -yMin);
            poly = clipPolyhedron(poly, n15Neg, -SQ1_GAP);
            poly = clipPolyhedron(poly, ray15ToLarge, -SQ1_GAP);
            out.push(buildPieceSpec(idOffset + 8 + e, poly, 0.032, 0.005));
        }
        return out;
    }
    const sq2Pieces = buildSqSlabPieces(SQ1_GAP, sqHalfHeight(2), 0, false);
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
                    const faces = [
                        { normal: [0, 1, 0], tag: iy === 1 ? 0 : -1, verts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] },
                        { normal: [1, 0, 0], tag: ix === 1 ? 1 : -1, verts: [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]] },
                        { normal: [0, 0, 1], tag: iz === 1 ? 2 : -1, verts: [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]] },
                        { normal: [0, -1, 0], tag: iy === -1 ? 3 : -1, verts: [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]] },
                        { normal: [-1, 0, 0], tag: ix === -1 ? 4 : -1, verts: [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]] },
                        { normal: [0, 0, -1], tag: iz === -1 ? 5 : -1, verts: [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]] },
                    ];
                    const isEdge = Math.abs(ix) + Math.abs(iy) + Math.abs(iz) === 2;
                    if (isEdge)
                        Twisty.GEAR_EDGE_INDICES.push(out.length);
                    const spec = buildPieceSpec(out.length, faces);
                    Twisty.GEAR_SLOTS.push({ meshId: out.length, ix, iy, iz });
                    out.push(spec);
                }
            }
        }
        return out;
    })();
    const GEAR_EDGE_SLOT_OF = new Map(Twisty.GEAR_EDGE_INDICES.map((m, i) => [m, i]));
    const GEAR_STEP = Math.PI / 3;
    // A four-tooth center turns one tooth opposite its six-tooth neighbors.
    // Its local quarter turn fits in the existing cubie rotation index.
    const GEAR_CENTER_STEP = Math.PI / 2;
    const gearCenterTurns = gearPieces.map(p => p.stickers.length === 1
        ? [1, -1].map(dir => Twisty.CUBE_GROUP.find(qFromAxisAngle(p.stickers[0].normal, dir * GEAR_CENTER_STEP)))
        : undefined);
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
                else {
                    const local = gearCenterTurns[i][dir === 1 ? 0 : 1];
                    next[i] = Twisty.CUBE_GROUP.mul[next[i]][local];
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
                    const spinQ = qFromAxisAngle(vNorm(gearPieces[i].homeCenter), -state[26 + eIdx] * GEAR_STEP);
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
                    spins: midIds.map(meshId => ({
                        meshId, axis: vNorm(gearPieces[meshId].homeCenter),
                        angle: dir * (gearCenterTurns[meshId] ? GEAR_CENTER_STEP : -GEAR_STEP),
                    })),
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
            let poly = sqSlabSolid(s, yMax).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: hideCap ? -1 : capC };
                if (f.tag === 3)
                    return { ...f, tag: -1 };
                return { ...f, tag: wallC };
            });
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
        const halfHeight = sqHalfHeight(layers);
        const slabH = (2 * halfHeight) / layers;
        const pieces = [];
        for (let p = 0; p < pairs; p++) {
            const yMax = halfHeight - p * slabH - (p === 0 ? 0 : SQ1_GAP);
            const yMin = halfHeight - (p + 1) * slabH + SQ1_GAP;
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
            let poly = sqSlabSolid(s, yMax).map(f => {
                if (f.tag === 0)
                    return { ...f, tag: hideCap ? -1 : capC };
                if (f.tag === 2)
                    return { ...f, tag: zWall };
                if (f.tag === 1)
                    return { ...f, tag: xWall };
                return { ...f, tag: -1 };
            });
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
        const halfHeight = sqHalfHeight(layers);
        const slabH = (2 * halfHeight) / layers;
        const pieces = [];
        for (let p = 0; p < pairs; p++) {
            const yMax = halfHeight - p * slabH - (p === 0 ? 0 : SQ1_GAP);
            const yMin = halfHeight - (p + 1) * slabH + SQ1_GAP;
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
    function buildSuperSqDiskPieces(idOffset, height) {
        const r = SQ1_S * 0.44;
        const y0 = height - 0.025, y1 = height + 0.034;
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
    Twisty.SQ_DISK_MOVE = { token: '<1,1>', kind: 'disk', u: 1, d: 1 };
    function makeSuperSqAdapter(layers) {
        const id = `ssq_${layers}`;
        const pairs = Math.floor(layers / 2);
        const hasMid = layers % 2 === 1;
        const halfHeight = sqHalfHeight(layers);
        const slabH = (2 * halfHeight) / layers;
        const pieces = [];
        for (let p = 0; p < pairs; p++) {
            const yMax = halfHeight - p * slabH - (p === 0 ? 0 : SQ1_GAP);
            const yMin = halfHeight - (p + 1) * slabH + SQ1_GAP;
            pieces.push(...buildSqSlabPieces(yMin, yMax, p * 16, p > 0));
        }
        const midLeftId = pairs * 16, midRightId = midLeftId + 1;
        if (hasMid) {
            const [ml, mr] = buildSqEquatorPieces(slabH / 2, midLeftId, midRightId);
            pieces.push(ml, mr);
        }
        const diskBaseId = pieces.length;
        pieces.push(...buildSuperSqDiskPieces(diskBaseId, halfHeight));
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
                const next = state.slice();
                for (const i of [diskIdx, diskIdx + 2]) {
                    next[i] = state[i + 1];
                    next[i + 1] = state[i];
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
        const quickMoves = ['/', '(1,0)', '(-1,0)', '(0,1)', '(0,-1)', Twisty.SQ_DISK_MOVE.token];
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
                : m.kind === 'disk' ? Twisty.SQ_DISK_MOVE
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
                                out.pop();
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
                    out.push(isSl ? Twisty.SQ1_SLASH_MOVE : m.kind === 'disk' ? Twisty.SQ_DISK_MOVE : sqMultiPairMove(pairOfKind(m.kind), m.u ?? 0, m.d ?? 0));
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
                        const u = Number(m[1]) & 1, d = Number(m[2]) & 1;
                        if (u !== d)
                            return fail(i);
                        if (u)
                            out.push(Twisty.SQ_DISK_MOVE);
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
                    if (rand() < 0.45) {
                        raw.push(Twisty.SQ_DISK_MOVE);
                        s = applyOne(s, Twisty.SQ_DISK_MOVE);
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
                    return {
                        axis: [0, 1, 0], angle: -Math.PI,
                        movingMeshIds: state.slice(diskIdx, diskIdx + 4).map(dp => diskBaseId + dp),
                    };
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
                    list.push({ move: Twisty.SQ_DISK_MOVE, axis: [0, 1, 0], angle: -Math.PI });
                    list.push({ move: Twisty.SQ_DISK_MOVE, axis: [0, 1, 0], angle: Math.PI });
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

// --- src/twisty-view.ts ---
"use strict";
var Twisty;
(function (Twisty) {
    // Radial/cylindrical/spherical maps commute with axis turns and produce
    // pillowed Mastermorphix, Gear Cylinder, and Gear Ball without seam gaps.
    function polyGeometry(faces, warp, shift = [0, 0, 0]) {
        const pos = [], nrm = [];
        const { vAdd, vScale, vSub, vLen, vNorm } = Twisty;
        function mapPoint(v, n) {
            if (warp === 'morph') {
                const k = 0.48;
                return [
                    vScale(v, 1.7 / Math.sqrt(1 + k * Twisty.vDot(v, v))),
                    vNorm(vAdd(n, vScale(v, k * Twisty.vDot(v, n)))),
                ];
            }
            if (warp === 'cyl') {
                const rxz = Math.hypot(v[0], v[2]);
                const s = rxz > 1e-4 ? (1.14 / Math.sqrt(0.32 + 0.68 * (rxz * rxz))) : 1;
                return [[v[0] * s, v[1], v[2] * s], vNorm([n[0] + v[0] * 0.4, n[1], n[2] + v[2] * 0.4])];
            }
            if (warp === 'ball') {
                const r2 = Twisty.vDot(v, v);
                const s = 1.48 / Math.sqrt(0.45 + 0.55 * r2);
                return [vScale(v, s), vNorm(vAdd(n, vScale(v, 0.55 * Twisty.vDot(v, n))))];
            }
            return [v, n];
        }
        function vertex(v, n) {
            const [mv, mn] = mapPoint(v, n);
            pos.push(mv[0] - shift[0], mv[1] - shift[1], mv[2] - shift[2]);
            nrm.push(...mn);
        }
        const mid = (a, b) => vScale(vAdd(a, b), 0.5);
        function triangle(a, b, c, normal, depth) {
            if (!depth) {
                vertex(a, normal);
                vertex(b, normal);
                vertex(c, normal);
                return;
            }
            const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
            triangle(a, ab, ca, normal, depth - 1);
            triangle(ab, b, bc, normal, depth - 1);
            triangle(ca, bc, c, normal, depth - 1);
            triangle(ab, bc, ca, normal, depth - 1);
        }
        const subdiv = warp !== 'none';
        for (const { verts, normal } of faces) {
            const a = verts[0];
            for (let i = 1; i + 1 < verts.length; i++) {
                const b = verts[i], c = verts[i + 1];
                const span = Math.max(vLen(vSub(a, b)), vLen(vSub(a, c)), vLen(vSub(b, c)));
                // Adjacent gear sectors must share the same samples along their
                // radial seams, otherwise the curved projection opens pinholes.
                const depth = warp === 'ball' || warp === 'cyl' ? 1
                    : subdiv ? Math.max(0, Math.min(3, Math.ceil(Math.log2(span / 0.14)))) : 0;
                triangle(a, b, c, normal, depth);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
        return geo;
    }
    // Fold the six-tooth outline along the cube edge. Each color occupies
    // one continuous plane parallel to its cube face, including all three tips.
    function gearWheel(piece) {
        const { vNorm, vSub, vCross, vAdd, vScale } = Twisty;
        const { homeCenter, stickers } = piece;
        const axis = vNorm(homeCenter);
        const ridge = vAdd(homeCenter, vScale(axis, 0.484));
        const back = vAdd(homeCenter, vScale(axis, -0.21));
        const body = [], caps = [];
        const half = 0.21 / Math.sqrt(3);
        const tooth = [
            [0.21, -half], [0.224, -0.1], [0.33, -0.087], [0.37, -0.069],
            [0.38, -0.045], [0.38, 0.045], [0.37, 0.069], [0.33, 0.087], [0.224, 0.1],
        ];
        const outline = [];
        for (const angle of [-Math.PI / 3, 0, Math.PI / 3]) {
            for (const [r, t] of tooth) {
                outline.push([r * Math.cos(angle) - t * Math.sin(angle),
                    r * Math.sin(angle) + t * Math.cos(angle)]);
            }
        }
        outline.push([0, 2 * half]);
        for (const { normal, color } of stickers) {
            const u = vNorm(vSub(normal, vScale(axis, Math.SQRT1_2)));
            const v = vCross(axis, u);
            const across = vSub(u, axis);
            const hub = vAdd(ridge, vScale(across, 0.015));
            const ink = vAdd(hub, vScale(normal, 0.006));
            const top = outline.map(([x, y]) => vAdd(ridge, vAdd(vScale(across, x), vScale(v, y))));
            const base = outline.map(([x, y]) => vAdd(back, vAdd(vScale(u, x), vScale(v, y))));
            const paint = outline.map(([x, y]) => vAdd(ink, vAdd(vScale(across, x * 0.9), vScale(v, y * 0.92))));
            for (let i = 1; i < top.length; i++) {
                const a = top[i - 1], b = top[i], c = base[i - 1], d = base[i];
                body.push({ verts: [ridge, a, b], normal, tag: -1 });
                body.push({ verts: [back, d, c], normal: vScale(axis, -1), tag: -1 });
                body.push({ verts: [a, c, d, b], normal: vNorm(vCross(vSub(c, a), vSub(b, a))), tag: -1 });
                const p = paint[i - 1], q = paint[i];
                caps.push({ verts: [ink, p, q], normal, color, center: vScale(vAdd(ink, vAdd(p, q)), 1 / 3) });
            }
        }
        return { id: piece.id, homeCenter, body, stickers: caps };
    }
    // One side of the corner, from the outer tip through the socket to the
    // tooth next to the center. Reflect it to meet the other edge wheel.
    const cornerSide = [
        [0.304, 0.304], [-0.178, 0.304], [-0.197, 0.273], [-0.186, 0.222],
        [-0.131, 0.181], [-0.119, 0.125], [-0.14, 0.06], [-0.202, 0.017],
        [-0.31, -0.01], [-0.424, -0.078], [-0.438, -0.144], [-0.41, -0.187],
        [-0.31, -0.21], [-0.205, -0.205],
    ];
    const cornerRim = cornerSide.concat(cornerSide.slice(1, -1).reverse().map(([x, y]) => [y, x]));
    const centerRim = Array.from({ length: 64 }, (_, i) => {
        const a = i * Math.PI / 32;
        const r = 0.09 + 0.29 * Math.abs(Math.sin(2 * a)) ** 2.8;
        return [r * Math.cos(a), r * Math.sin(a)];
    });
    function gearMesh(piece) {
        if (piece.stickers.length === 2)
            return gearWheel(piece);
        const { vAdd, vScale, vCross, vDot, vSub, vNorm } = Twisty;
        const corner = piece.stickers.length === 3;
        const rim = corner ? cornerRim : centerRim;
        const body = [], stickers = [];
        function side(a, b, c, d) {
            const normal = vNorm(vCross(vSub(b, a), vSub(c, a)));
            body.push({ verts: [a, b, c, d], normal, tag: -1 });
        }
        for (const { normal, color, center } of piece.stickers) {
            // Orient both positive axes toward the outside corner on every face.
            let u = normal[0] === 0 ? [1, 0, 0] : [0, 1, 0];
            let v = vCross(normal, u);
            if (corner) {
                if (vDot(u, center) < 0)
                    u = vScale(u, -1);
                if (vDot(v, center) < 0)
                    v = vScale(v, -1);
                if (vDot(vCross(u, v), normal) < 0)
                    [u, v] = [v, u];
            }
            const point = (x, y, z) => vAdd(center, vAdd(vAdd(vScale(u, x), vScale(v, y)), vScale(normal, z)));
            // The offset fan origin keeps all triangles inside the concave socket.
            const offset = corner ? 0.08 : 0;
            const hub = point(offset, offset, 0.018);
            const top = rim.map(([x, y]) => point(x, y, 0.018));
            // Build a closed tooth profile instead of leaving a box behind the paint.
            // The three corner faces meet along their outer edges. Center teeth
            // taper to a round shaft, leaving clearance between the lobes.
            const outer = cornerSide[0][0];
            const depth = vDot(vSub(center, piece.homeCenter), normal);
            const lip = rim.map(([x, y]) => {
                const scale = corner ? depth / outer : 1 + 0.044 / Math.hypot(x, y);
                return point(x * scale, y * scale, 0);
            });
            const shoulder = lip.map(p => corner
                ? vAdd(piece.homeCenter, vScale(vSub(p, piece.homeCenter), 0.72))
                : vSub(p, vScale(normal, 0.19)));
            const root = corner ? vScale(piece.homeCenter, 0.67) : point(0, 0, -0.67);
            const shaft = corner ? [] : rim.map(([x, y]) => {
                const scale = 0.135 / Math.hypot(x, y);
                return point(x * scale, y * scale, -0.67);
            });
            for (let i = 0; i < rim.length; i++) {
                const j = (i + 1) % rim.length;
                const a = top[i], b = top[j], c = lip[i], d = lip[j];
                stickers.push({ verts: [hub, a, b], normal, color, center: vScale(vAdd(hub, vAdd(a, b)), 1 / 3) });
                side(a, c, d, b);
                const e = shoulder[i], f = shoulder[j];
                // Adjacent panels already meet here. Avoid internal walls at the seam.
                if (corner && rim[i].some((x, k) => x === outer && rim[j][k] === outer))
                    continue;
                side(c, e, f, d);
                if (corner) {
                    body.push({ verts: [e, root, f], normal: vNorm(vCross(vSub(root, e), vSub(f, e))), tag: -1 });
                }
                else {
                    side(e, shaft[i], shaft[j], f);
                    body.push({ verts: [root, shaft[j], shaft[i]], normal: vScale(normal, -1), tag: -1 });
                }
            }
        }
        return { ...piece, body, stickers };
    }
    // Canvas fallback uses the same scene transforms, ray picking and animation.
    function drawProjection(ctx, camera, puzzle, pieces, groups, spins, image, depth) {
        const { width, height } = ctx.canvas;
        image.data.fill(0);
        depth.fill(Infinity);
        const colors = puzzle.colors.map(hex => Number.parseInt(hex.slice(1), 16));
        // Average face depth is ambiguous for overlapping cuts. Interpolate
        // projected depth per pixel instead, including the unpainted plastic.
        function triangle(a, b, c, color) {
            const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
            const det = bx * cy - by * cx;
            if (det >= 0)
                return;
            const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)));
            const x1 = Math.min(width - 1, Math.floor(Math.max(a.x, b.x, c.x)));
            const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)));
            const y1 = Math.min(height - 1, Math.floor(Math.max(a.y, b.y, c.y)));
            for (let y = y0; y <= y1; y++) {
                for (let x = x0; x <= x1; x++) {
                    const u = ((x - a.x) * cy - (y - a.y) * cx) / det;
                    const v = ((y - a.y) * bx - (x - a.x) * by) / det;
                    if (u < 0 || v < 0 || u + v > 1)
                        continue;
                    const z = a.z + u * (b.z - a.z) + v * (c.z - a.z);
                    const i = y * width + x;
                    if (depth[i] <= z)
                        continue;
                    depth[i] = z;
                    image.data[4 * i] = color >> 16;
                    image.data[4 * i + 1] = (color >> 8) & 255;
                    image.data[4 * i + 2] = color & 255;
                    image.data[4 * i + 3] = 255;
                }
            }
        }
        const points = [];
        for (const [id, group] of groups.entries()) {
            const piece = pieces[id];
            const spin = spins[id];
            const transform = (spin ?? group).matrixWorld;
            for (const face of [...piece.body, ...piece.stickers]) {
                for (let i = 0; i < face.verts.length; i++) {
                    const p = points[i] ??= new THREE.Vector3();
                    p.set(...face.verts[i]);
                    if (spin) {
                        p.x -= piece.homeCenter[0];
                        p.y -= piece.homeCenter[1];
                        p.z -= piece.homeCenter[2];
                    }
                    p.applyMatrix4(transform).project(camera);
                    p.x = (1 + p.x) * width / 2;
                    p.y = (1 - p.y) * height / 2;
                }
                const color = 'color' in face ? colors[face.color] : 0x151a23;
                for (let i = 2; i < face.verts.length; i++)
                    triangle(points[0], points[i - 1], points[i], color);
            }
        }
        ctx.putImageData(image, 0, 0);
    }
    function createTwistyView(canvas, onTurn) {
        const { PYRAMINX, vNorm, vScale, vCross, vLen } = Twisty;
        const renderer = canvas.getContext('webgl2', { alpha: true, antialias: true })
            ? new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }) : undefined;
        const fallback = renderer ? null : canvas.getContext('2d');
        const scene = new THREE.Scene();
        // These groups are transform sources for the two batches, not visible
        // meshes. Keep them out of the renderer's per-frame scene traversal.
        const rest = new THREE.Group(), pivotA = new THREE.Group(), pivotB = new THREE.Group();
        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 250);
        const sun = new THREE.DirectionalLight(0xffffff, 2.1);
        sun.position.set(4, 8, 5);
        const fill = new THREE.DirectionalLight(0xdbeaff, 1.15);
        fill.position.set(-4, -2, -5);
        scene.add(sun, fill, new THREE.AmbientLight(0xffffff, 1.85));
        const plastic = new THREE.MeshStandardMaterial({
            color: '#151a23',
            roughness: 0.39,
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1,
        });
        let paint;
        const batches = [];
        const instances = [];
        let image, depth = new Float32Array(0);
        let anim;
        let poses = [];
        let meshes = [];
        let pieceGroups = [];
        let spinGroups = [];
        let stickerMeshes = [];
        let adapter = PYRAMINX;
        let currentState = adapter.solved();
        let locked = false;
        let yaw = 0.58, pitch = 0.46, zoom = 1;
        function render() {
            if (!meshes.length)
                return;
            if (renderer)
                renderer.render(scene, camera);
            else if (fallback) {
                camera.updateMatrixWorld(true);
                if (!image || image.width !== canvas.width || image.height !== canvas.height) {
                    image = fallback.createImageData(canvas.width, canvas.height);
                    depth = new Float32Array(canvas.width * canvas.height);
                }
                drawProjection(fallback, camera, adapter, meshes, pieceGroups, spinGroups, image, depth);
            }
        }
        function orbit() {
            const r = (fallback && adapter.id === 'mastermorphix' ? 11.4 : adapter.cameraDist) / (Math.min(1, camera.aspect) * zoom);
            camera.near = Math.max(0.2, r - 4.5);
            camera.far = r + 12;
            camera.updateProjectionMatrix();
            camera.position.set(r * Math.sin(yaw) * Math.cos(pitch), r * Math.sin(pitch), r * Math.cos(yaw) * Math.cos(pitch));
            camera.lookAt(0, 0, 0);
        }
        const { draw, schedule } = Rubik.viewport(canvas, renderer, camera, orbit, render);
        function resetCamera() {
            const isPyra = adapter.id === 'pyraminx' || adapter.id.startsWith('pyra');
            const isMorph = adapter.id === 'mastermorphix' || adapter.id.startsWith('morph');
            yaw = isPyra ? 0.93 : isMorph ? 0.75 : 0.62;
            pitch = isPyra ? 0.22 : isMorph ? 0.58 : 0.48;
            zoom = 1;
            orbit();
        }
        function reset() { resetCamera(); draw(); }
        // Group all plastic and all paint into two batches. Instance transforms
        // follow the existing piece pivots, including independently spinning gears.
        function batch(parts, material, pickable) {
            if (!parts.length)
                return;
            const vertices = parts.reduce((sum, p) => sum + p.geometry.getAttribute('position').count, 0);
            const mesh = new THREE.BatchedMesh(parts.length, vertices, 0, material);
            mesh.frustumCulled = mesh.perObjectFrustumCulled = mesh.sortObjects = false;
            const ids = [];
            for (const part of parts) {
                const index = mesh.addInstance(mesh.addGeometry(part.geometry));
                ids[index] = part.id;
                (instances[part.id] ??= []).push({ mesh, index });
                if (part.color)
                    mesh.setColorAt(index, part.color);
                part.geometry.dispose();
            }
            mesh.userData.ids = ids;
            batches.push(mesh);
            if (pickable)
                stickerMeshes.push(mesh);
            scene.add(mesh);
        }
        function updatePiece(id) {
            const world = (spinGroups[id] ?? pieceGroups[id]).matrixWorld;
            for (const { mesh, index } of instances[id] ?? [])
                mesh.setMatrixAt(index, world);
        }
        function updatePivot(pivot, ids) {
            pivot.updateMatrixWorld(true);
            for (const id of ids)
                updatePiece(id);
        }
        function detachPivots() {
            anim = undefined;
            pivotA.quaternion.identity();
            pivotB.quaternion.identity();
            if (pivotA.children.length)
                rest.add(...pivotA.children);
            if (pivotB.children.length)
                rest.add(...pivotB.children);
        }
        function clearMeshes() {
            detachPivots();
            if (pieceGroups.length)
                rest.remove(...pieceGroups);
            for (const mesh of batches) {
                scene.remove(mesh);
                mesh.dispose();
            }
            batches.length = 0;
            instances.length = 0;
            paint?.dispose();
            pieceGroups = [];
            spinGroups = [];
            stickerMeshes = [];
        }
        function rebuild(nextAdapter) {
            clearMeshes();
            adapter = nextAdapter;
            const isMirror = adapter.id === 'mirror';
            const isGear = adapter.id === 'gear' || adapter.id === 'gearcyl' || adapter.id === 'gearball';
            const palette = adapter.colors.map(color => new THREE.Color(color));
            const bodies = [], stickers = [];
            paint = new THREE.MeshStandardMaterial({
                roughness: isMirror ? 0.24 : 0.52,
                metalness: isMirror ? 0.56 : 0,
            });
            const isMorph = adapter.id === 'mastermorphix' || adapter.id.startsWith('morph');
            const warp = !renderer ? 'none'
                : isMorph ? 'morph'
                    : adapter.id === 'gearcyl' ? 'cyl'
                        : adapter.id === 'gearball' ? 'ball'
                            : 'none';
            meshes = isGear
                ? adapter.pieces.map(gearMesh)
                : adapter.pieces;
            for (const spec of meshes) {
                const group = new THREE.Group();
                const shift = isGear ? spec.homeCenter : [0, 0, 0];
                const target = isGear ? new THREE.Group() : group;
                if (isGear) {
                    target.position.set(shift[0], shift[1], shift[2]);
                    group.add(target);
                }
                if (spec.body.length && (renderer || isGear)) {
                    bodies.push({ geometry: polyGeometry(spec.body, warp, shift), id: spec.id });
                }
                const byColor = new Map();
                for (const st of spec.stickers) {
                    const faces = byColor.get(st.color);
                    if (faces)
                        faces.push(st);
                    else
                        byColor.set(st.color, [st]);
                }
                for (const [color, faces] of byColor) {
                    stickers.push({ geometry: polyGeometry(faces, warp, shift), id: spec.id, color: palette[color] });
                }
                pieceGroups.push(group);
                spinGroups.push(isGear ? target : undefined);
                rest.add(group);
            }
            batch(bodies, plastic, isGear);
            batch(stickers, paint, true);
            resetCamera();
        }
        function show(nextAdapter, state) {
            const changed = nextAdapter.id !== adapter.id || pieceGroups.length !== nextAdapter.pieces.length;
            if (changed)
                rebuild(nextAdapter);
            else
                detachPivots();
            currentState = state;
            poses = adapter.poses(state);
            for (const pose of poses) {
                const grp = pieceGroups[pose.meshId];
                if (grp)
                    grp.quaternion.set(pose.quat[0], pose.quat[1], pose.quat[2], pose.quat[3]);
                const sg = spinGroups[pose.meshId];
                if (sg) {
                    if (pose.spin)
                        sg.quaternion.set(pose.spin[0], pose.spin[1], pose.spin[2], pose.spin[3]);
                    else
                        sg.quaternion.identity();
                }
            }
            rest.updateMatrixWorld(true);
            for (const pose of poses)
                updatePiece(pose.meshId);
            draw();
        }
        const tmpAxisA = new THREE.Vector3(), tmpAxisB = new THREE.Vector3();
        function animate(move, progress) {
            if (!anim) {
                anim = adapter.animFor(currentState, move);
                tmpAxisA.set(...anim.axis).normalize();
                if (anim.extra)
                    tmpAxisB.set(...anim.extra.axis).normalize();
                for (const id of anim.movingMeshIds) {
                    const grp = pieceGroups[id];
                    if (grp)
                        pivotA.add(grp);
                }
                if (anim.extra) {
                    for (const id of anim.extra.movingMeshIds) {
                        const grp = pieceGroups[id];
                        if (grp)
                            pivotB.add(grp);
                    }
                }
            }
            const ease = progress * progress * (3 - 2 * progress);
            if (anim.movingMeshIds.length) {
                pivotA.quaternion.setFromAxisAngle(tmpAxisA, anim.angle * ease);
            }
            if (anim.extra && anim.extra.movingMeshIds.length) {
                pivotB.quaternion.setFromAxisAngle(tmpAxisB, anim.extra.angle * ease);
            }
            if (anim.spins?.length) {
                for (const { meshId, axis, angle } of anim.spins) {
                    const group = spinGroups[meshId];
                    if (!group)
                        continue;
                    const start = poses[meshId]?.spin;
                    const delta = Twisty.qFromAxisAngle(axis, angle * ease);
                    group.quaternion.set(...(start ? Twisty.qMul(start, delta) : delta));
                }
            }
            updatePivot(pivotA, anim.movingMeshIds);
            if (anim.extra)
                updatePivot(pivotB, anim.extra.movingMeshIds);
            draw();
        }
        const ray = new THREE.Raycaster();
        function pick(e) {
            if (pivotA.children.length || pivotB.children.length)
                return undefined;
            const rect = canvas.getBoundingClientRect();
            if (!rect.width || !rect.height)
                return undefined;
            ray.setFromCamera(new THREE.Vector2((2 * (e.clientX - rect.left)) / rect.width - 1, 1 - (2 * (e.clientY - rect.top)) / rect.height), camera);
            return ray.intersectObjects(stickerMeshes, false)[0];
        }
        function swipe(hit, dx, dy) {
            const meshId = hit.object.userData.ids[hit.batchId];
            const candidates = adapter.swipeCandidates(currentState, meshId);
            if (!candidates.length)
                return;
            const p = [hit.point.x, hit.point.y, hit.point.z];
            const from = hit.point.clone().project(camera);
            let best = 0.15;
            let chosen;
            const dragLen = Math.hypot(dx, dy) || 1;
            const ndx = dx / dragLen, ndy = dy / dragLen;
            for (const cand of candidates) {
                const omega = vScale(vNorm(cand.axis), Math.sign(cand.angle) || 1);
                const vel = vCross(omega, p);
                if (vLen(vel) < 1e-4)
                    continue;
                const step = vScale(vNorm(vel), 0.25);
                const to = new THREE.Vector3(p[0] + step[0], p[1] + step[1], p[2] + step[2]).project(camera);
                const sx = (to.x - from.x) * camera.aspect, sy = from.y - to.y;
                const slen = Math.hypot(sx, sy);
                if (slen < 1e-4)
                    continue;
                const score = (ndx * sx + ndy * sy) / slen;
                if (score > best) {
                    best = score;
                    chosen = cand.move;
                }
            }
            if (chosen)
                onTurn(chosen);
        }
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
                if (!pivotA.children.length && !pivotB.children.length)
                    swipe(drag.hit, dx, dy);
                drag = undefined;
            }
            else {
                drag.x = e.clientX;
                drag.y = e.clientY;
                yaw -= dx * 0.009;
                pitch = Math.max(-1.56, Math.min(1.56, pitch + dy * 0.009));
                schedule();
            }
        };
        canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId)
            drag = undefined; };
        canvas.ondblclick = e => { if (locked || !pick(e))
            reset(); };
        canvas.onwheel = e => {
            e.preventDefault();
            zoom = Math.max(0.72, Math.min(1.65, zoom * Math.exp(-e.deltaY * 0.001)));
            schedule();
        };
        function lock(value) {
            locked = value;
        }
        return { show, animate, reset, lock };
    }
    Twisty.createTwistyView = createTwistyView;
})(Twisty || (Twisty = {}));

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
    function makePyraNet(host, order, paint) {
        const colors = Twisty.PYRAMINX.colors;
        const faceLetters = ['F', 'R', 'L', 'D'];
        const h = 138.564;
        // Exact Triforce unfolded coordinates matching PYRA_NET_FACES [A, B, C]:
        const tris = [
            [[180, 16], [100, 16 + h], [260, 16 + h]], // 0 F: [U, L, R]
            [[340, 16 + 2 * h], [260, 16 + h], [180, 16 + 2 * h]], // 1 R: [U, R, B]
            [[20, 16 + 2 * h], [180, 16 + 2 * h], [100, 16 + h]], // 2 L: [U, B, L]
            [[180, 16 + 2 * h], [100, 16 + h], [260, 16 + h]], // 3 D: [B, L, R]
        ];
        const NS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 360 310');
        svg.classList.add('pyra-net-svg');
        const polys = [];
        const pt = (tri, r, c) => {
            const wA = (order - r) / order, wB = (r - c) / order, wC = c / order;
            return [
                tri[0][0] * wA + tri[1][0] * wB + tri[2][0] * wC,
                tri[0][1] * wA + tri[1][1] * wB + tri[2][1] * wC,
            ];
        };
        let idx = 0;
        for (let f = 0; f < 4; f++) {
            const tri = tris[f];
            const bg = document.createElementNS(NS, 'polygon');
            bg.setAttribute('points', tri.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
            bg.setAttribute('fill', '#1a2230');
            bg.setAttribute('stroke', '#1a2230');
            bg.setAttribute('stroke-width', '5');
            bg.setAttribute('stroke-linejoin', 'round');
            svg.append(bg);
            for (let row = 0; row < order; row++) {
                for (let col = 0; col < 2 * row + 1; col++) {
                    const k = Math.floor(col / 2);
                    const up = col % 2 === 0;
                    const v0 = pt(tri, row, k);
                    const v1 = up ? pt(tri, row + 1, k) : pt(tri, row, k + 1);
                    const v2 = pt(tri, row + 1, k + 1);
                    const poly = document.createElementNS(NS, 'polygon');
                    poly.setAttribute('points', [v0, v1, v2].map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
                    poly.setAttribute('stroke', '#1a2230');
                    poly.setAttribute('stroke-width', order >= 5 ? '1.8' : '2.4');
                    poly.setAttribute('stroke-linejoin', 'round');
                    poly.dataset.cell = String(idx);
                    if (paint) {
                        const cellIdx = idx;
                        poly.style.cursor = 'pointer';
                        poly.onclick = () => paint(cellIdx);
                    }
                    svg.append(poly);
                    polys.push(poly);
                    idx++;
                }
            }
        }
        // Face badges (F, R, L, D)
        const badges = [
            ['F', 180, 12], ['L', 14, 298], ['R', 346, 298], ['D', 180, 306],
        ];
        for (const [lbl, x, y] of badges) {
            const el = document.createElementNS(NS, 'text');
            el.setAttribute('x', String(x));
            el.setAttribute('y', String(y));
            el.setAttribute('text-anchor', 'middle');
            el.setAttribute('font-size', '12');
            el.setAttribute('font-weight', '700');
            el.setAttribute('fill', 'var(--muted)');
            el.textContent = lbl;
            svg.append(el);
        }
        host.replaceChildren(svg);
        if (paint) {
            const dab = (e) => {
                const target = document.elementFromPoint(e.clientX, e.clientY);
                if (target instanceof SVGPolygonElement && target.dataset.cell !== undefined && host.contains(target)) {
                    paint(Number(target.dataset.cell));
                }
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
        const drawCell = (vals, i) => {
            const v = vals[i];
            const poly = polys[i];
            poly.setAttribute('fill', v >= 0 && v < 4 ? colors[v] : 'var(--key)');
            poly.setAttribute('aria-label', faceLetters[Math.floor(i / (order * order))] + (i % (order * order) + 1));
        };
        return (vals, changed) => {
            if (changed !== undefined)
                drawCell(vals, changed);
            else
                for (let i = 0; i < polys.length; i++)
                    drawCell(vals, i);
        };
    }
    Rubik.makePyraNet = makePyraNet;
    function setupPyraminx(order, puzzle, current, helpText, exampleAlg, apply) {
        const c = Rubik.text();
        const colors = Twisty.PYRAMINX.colors;
        const LETTERS = 'FLRD';
        const area = order * order;
        const canPaint = order === 2 || order === 3;
        modal(c.setupTitle + ' · ' + order + '×' + order);
        content.innerHTML = `
      <div class="cube-editor">
        <div class="cube-row"><button id="cubeAlgTab">${c.tabAlg}</button><button id="cubePaintTab">${c.tabPaint}</button></div>
        <div id="cubeAlgPane">
          <p>${helpText}</p>
          <textarea id="cubeAlg" rows="3" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${exampleAlg}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
        </div>
        <div id="cubePaintPane" hidden>
          <p>${canPaint ? c.pyraPaintHelp : c.pyraNetReadOnly}</p>
          <div id="cubePalette" class="cube-row" ${canPaint ? '' : 'hidden'}></div>
          <div id="cubePaint" class="pyra-net"></div>
          <div class="cube-row" ${canPaint ? '' : 'hidden'}>
            <button id="cubeLoad">${c.loadCurrent}</button><button id="cubeClear">${c.clearAll}</button>
            <button id="cubeSolved">${c.solvedPreset}</button>
          </div>
          <label for="cubeString" ${canPaint ? '' : 'hidden'}>${c.pyraString.replace('{count}', String(area * 4))}</label>
          <textarea id="cubeString" rows="2" spellcheck="false" maxlength="200" ${canPaint ? '' : 'hidden'}></textarea>
        </div>
        <div class="cube-error" role="alert" id="cubeSetupError"></div>
        <button id="cubeApply" class="primary">${c.apply}</button>
      </div>`;
        const alg = get('#cubeAlg'), raw = get('#cubeString');
        const error = get('#cubeSetupError');
        let painting = false, brush = 0;
        let draft = Twisty.pyraNetColors(order, current);
        const toStr = (arr) => arr.map(v => v < 0 ? '.' : LETTERS[v]).join('');
        const parseStr = (str) => {
            const clean = str.replace(/\s+/g, '').toUpperCase();
            if (clean.length !== area * 4)
                return null;
            const out = [];
            for (const ch of clean) {
                if ('.?-'.includes(ch))
                    out.push(-1);
                else {
                    const k = LETTERS.indexOf(ch);
                    if (k < 0)
                        return null;
                    out.push(k);
                }
            }
            return out;
        };
        function tab(paint) {
            painting = paint;
            get('#cubeAlgPane').hidden = paint;
            get('#cubePaintPane').hidden = !paint;
            button('cubeAlgTab').setAttribute('aria-pressed', String(!paint));
            button('cubePaintTab').setAttribute('aria-pressed', String(paint));
            button('cubeApply').hidden = paint && !canPaint;
            error.textContent = '';
        }
        button('cubeAlgTab').onclick = () => tab(false);
        button('cubePaintTab').onclick = () => tab(true);
        button('cubeRandom').onclick = () => { alg.value = puzzle.format(puzzle.scramble()); error.textContent = ''; };
        alg.oninput = () => { error.textContent = ''; };
        const palette = get('#cubePalette');
        for (let i = 0; i <= 4; i++) {
            const swatch = document.createElement('button');
            swatch.style.background = colors[i] ?? 'var(--key)';
            swatch.style.color = i === 2 ? 'white' : i === 4 ? 'var(--ink)' : '#17212c';
            swatch.setAttribute('aria-pressed', String(i === brush));
            if (i === 4) {
                swatch.innerHTML = '<svg><use href="#eraser"/></svg>';
                swatch.setAttribute('aria-label', c.eraser);
            }
            else
                swatch.textContent = LETTERS[i];
            swatch.onclick = () => {
                brush = i === 4 ? -1 : i;
                for (const el of palette.children)
                    el.setAttribute('aria-pressed', String(el === swatch));
            };
            palette.append(swatch);
        }
        const draw = makePyraNet(get('#cubePaint'), order, canPaint ? i => {
            if (draft[i] === brush)
                return;
            draft[i] = brush;
            error.textContent = '';
            raw.value = toStr(draft);
            draw(draft, i);
        } : undefined);
        function update(vals) {
            draft = vals.slice();
            raw.value = toStr(draft);
            error.textContent = '';
            draw(draft);
        }
        raw.oninput = () => {
            const parsed = parseStr(raw.value);
            error.textContent = parsed ? '' : c.invalidString;
            if (parsed) {
                draft = parsed;
                draw(draft);
            }
        };
        button('cubeLoad').onclick = () => update(Twisty.pyraNetColors(order, current));
        button('cubeClear').onclick = () => update(new Array(area * 4).fill(-1));
        button('cubeSolved').onclick = () => update(Twisty.pyraNetColors(order, puzzle.solved()));
        button('cubeApply').onclick = () => {
            if (painting) {
                if (!canPaint)
                    return;
                const parsed = parseStr(raw.value);
                if (!parsed) {
                    error.textContent = c.invalidString;
                    return;
                }
                const res = Twisty.pyraFromNetColors(order, parsed);
                if (res.error || !res.state) {
                    const errMap = {
                        unpainted: c.errUnpainted,
                        count: c.errCount.replace('{area}', String(area)),
                        piece: c.errPiece,
                        duplicate: c.errDuplicate,
                        flip: c.errFlip,
                        parity: c.errParity,
                        twist: c.errTwist,
                    };
                    error.textContent = errMap[res.error ?? 'piece'];
                    return;
                }
                apply(res.state, '');
            }
            else {
                const parsed = puzzle.parse(alg.value);
                if (!parsed.ok) {
                    error.textContent = parseError(parsed);
                    return;
                }
                const base = Twisty.tryMoves(puzzle, puzzle.solved(), parsed.moves);
                if (!base) {
                    error.textContent = c.blocked;
                    return;
                }
                apply(base, puzzle.format(parsed.moves));
            }
            closeModal();
        };
        update(draft);
        tab(true);
    }
    Rubik.setupPyraminx = setupPyraminx;
    function makeSkewbNet(host, paint) {
        const colors = Twisty.SKEWB.colors;
        const NS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 360 270');
        svg.classList.add('pyra-net-svg');
        const polys = [];
        // Cross net positions [col, row] for U(0), R(1), F(2), D(3), L(4), B(5)
        const gridPos = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [3, 1]];
        const names = ['U', 'R', 'F', 'D', 'L', 'B'];
        const sz = 84, pad = 12;
        for (let f = 0; f < 6; f++) {
            const [gx, gy] = gridPos[f];
            const x0 = pad + gx * sz, y0 = pad + gy * sz;
            const x1 = x0 + sz - 4, y1 = y0 + sz - 4;
            const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
            // 0: center diamond, 1: TL, 2: TR, 3: BR, 4: BL
            const shapes = [
                [[xm, y0], [x1, ym], [xm, y1], [x0, ym]],
                [[x0, y0], [xm, y0], [x0, ym]],
                [[xm, y0], [x1, y0], [x1, ym]],
                [[x1, ym], [x1, y1], [xm, y1]],
                [[x0, ym], [xm, y1], [x0, y1]],
            ];
            shapes.forEach((pts, localIdx) => {
                const idx = f * 5 + localIdx;
                const poly = document.createElementNS(NS, 'polygon');
                poly.setAttribute('points', pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
                poly.setAttribute('stroke', '#1a2230');
                poly.setAttribute('stroke-width', '2.5');
                poly.setAttribute('stroke-linejoin', 'round');
                poly.dataset.cell = String(idx);
                if (paint) {
                    poly.style.cursor = 'pointer';
                    poly.onclick = () => paint(idx);
                }
                svg.append(poly);
                polys.push(poly);
            });
            const lbl = document.createElementNS(NS, 'text');
            lbl.setAttribute('x', xm.toFixed(1));
            lbl.setAttribute('y', (ym + 4).toFixed(1));
            lbl.setAttribute('text-anchor', 'middle');
            lbl.setAttribute('font-size', '11');
            lbl.setAttribute('font-weight', '800');
            lbl.setAttribute('fill', '#17222e');
            lbl.setAttribute('pointer-events', 'none');
            lbl.textContent = names[f];
            svg.append(lbl);
        }
        host.replaceChildren(svg);
        if (paint) {
            const dab = (e) => {
                const target = document.elementFromPoint(e.clientX, e.clientY);
                if (target instanceof SVGPolygonElement && target.dataset.cell !== undefined && host.contains(target)) {
                    paint(Number(target.dataset.cell));
                }
            };
            host.onpointerdown = e => { if (e.button === 0) {
                host.setPointerCapture(e.pointerId);
                dab(e);
            } };
            host.onpointermove = e => { if (host.hasPointerCapture(e.pointerId))
                dab(e); };
        }
        const drawCell = (vals, i) => {
            const v = vals[i];
            polys[i].setAttribute('fill', v >= 0 && v < 6 ? colors[v] : 'var(--key)');
        };
        return (vals, changed) => {
            if (changed !== undefined)
                drawCell(vals, changed);
            else
                for (let i = 0; i < polys.length; i++)
                    drawCell(vals, i);
        };
    }
    Rubik.makeSkewbNet = makeSkewbNet;
    function makeMegaNet(host, paint) {
        const colors = Twisty.MEGAMINX.colors;
        const NS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 460 240');
        svg.classList.add('pyra-net-svg');
        const polys = [];
        // Two 6-pentagon flowers: left = U(0) + upper ring(1..5), right = D(6) + lower ring(7..11)
        const R = 36;
        const apothem = R * Math.cos(Math.PI / 5);
        const ringDist = 2 * apothem + 3;
        const centers = []; // [cx, cy, baseAngle (direction of slot 1 edge)]
        const leftCx = 115, rightCx = 345, midY = 120;
        // 0: U center (edge 0 points down toward F=1, angle = +PI/2)
        centers[0] = [leftCx, midY, Math.PI / 2];
        for (let k = 0; k < 5; k++) {
            // Upper ring f = 1..5 arranged around U matching CCW order
            const a = Math.PI / 2 - (k * 2 * Math.PI) / 5;
            centers[1 + k] = [leftCx + ringDist * Math.cos(a), midY + ringDist * Math.sin(a), a + Math.PI];
        }
        // 6: D center (edge 0 points up toward b=7, angle = -PI/2)
        centers[6] = [rightCx, midY, -Math.PI / 2];
        for (let k = 0; k < 5; k++) {
            const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
            centers[7 + k] = [rightCx + ringDist * Math.cos(a), midY + ringDist * Math.sin(a), a + Math.PI];
        }
        const rIn = R * 0.44;
        for (let f = 0; f < 12; f++) {
            const [cx, cy, baseA] = centers[f];
            const pPt = (r, ang) => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
            // Outer pentagon vertices lie at baseA + (k ± 0.5) * 72°; edge k faces baseA + k * 72°
            const step = (2 * Math.PI) / 5;
            const vOut = Array.from({ length: 5 }, (_, k) => pPt(R, baseA + (k - 0.5) * step));
            const vIn = Array.from({ length: 5 }, (_, k) => pPt(rIn, baseA + (k - 0.5) * step));
            const lerp = (a, b, t) => [
                a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t,
            ];
            const addPoly = (idx, pts) => {
                const poly = document.createElementNS(NS, 'polygon');
                poly.setAttribute('points', pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
                poly.setAttribute('stroke', '#1a2230');
                poly.setAttribute('stroke-width', '1.4');
                poly.setAttribute('stroke-linejoin', 'round');
                poly.dataset.cell = String(idx);
                if (paint) {
                    poly.style.cursor = 'pointer';
                    poly.onclick = () => paint(idx);
                }
                svg.append(poly);
                polys[idx] = poly;
            };
            // 0: center pentagon
            addPoly(f * 11, vIn);
            // 1..5: 5 edges (between vOut[k] and vOut[k+1], middle 44% of each side)
            for (let k = 0; k < 5; k++) {
                const kn = (k + 1) % 5;
                addPoly(f * 11 + 1 + k, [
                    lerp(vIn[k], vIn[kn], 0.2),
                    lerp(vIn[k], vIn[kn], 0.8),
                    lerp(vOut[k], vOut[kn], 0.72),
                    lerp(vOut[k], vOut[kn], 0.28),
                ]);
            }
            // 6..10: 5 corners (at vertex k+1, between edge k and edge k+1)
            for (let k = 0; k < 5; k++) {
                const kn = (k + 1) % 5, knn = (k + 2) % 5;
                addPoly(f * 11 + 6 + k, [
                    vIn[kn],
                    lerp(vOut[k], vOut[kn], 0.72),
                    vOut[kn],
                    lerp(vOut[kn], vOut[knn], 0.28),
                ]);
            }
        }
        host.replaceChildren(svg);
        if (paint) {
            const dab = (e) => {
                const target = document.elementFromPoint(e.clientX, e.clientY);
                if (target instanceof SVGPolygonElement && target.dataset.cell !== undefined && host.contains(target)) {
                    paint(Number(target.dataset.cell));
                }
            };
            host.onpointerdown = e => { if (e.button === 0) {
                host.setPointerCapture(e.pointerId);
                dab(e);
            } };
            host.onpointermove = e => { if (host.hasPointerCapture(e.pointerId))
                dab(e); };
        }
        const drawCell = (vals, i) => {
            const v = vals[i];
            polys[i].setAttribute('fill', v >= 0 && v < 12 ? colors[v] : 'var(--key)');
        };
        return (vals, changed) => {
            if (changed !== undefined)
                drawCell(vals, changed);
            else
                for (let i = 0; i < polys.length; i++)
                    drawCell(vals, i);
        };
    }
    Rubik.makeMegaNet = makeMegaNet;
    function setupTwistyPainter(opts) {
        const c = Rubik.text();
        const { puzzle, current, letters, perColor } = opts;
        const total = letters.length * perColor;
        modal(opts.title);
        content.innerHTML = `
      <div class="cube-editor">
        <div class="cube-row"><button id="cubeAlgTab">${c.tabAlg}</button><button id="cubePaintTab">${c.tabPaint}</button></div>
        <div id="cubeAlgPane">
          <p>${opts.helpText}</p>
          <textarea id="cubeAlg" rows="3" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${opts.exampleAlg}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
        </div>
        <div id="cubePaintPane" hidden>
          <p>${opts.paintHelp}</p>
          <div id="cubePalette" class="cube-row cube-palette-wrap"></div>
          <div id="cubePaint" class="${opts.netClass}"></div>
          <div class="cube-row">
            <button id="cubeLoad">${c.loadCurrent}</button><button id="cubeClear">${c.clearAll}</button>
            <button id="cubeSolved">${c.solvedPreset}</button>
          </div>
          <label for="cubeString">${opts.stringLabel.replace('{count}', String(total))}</label>
          <textarea id="cubeString" rows="2" spellcheck="false" maxlength="${total + 60}"></textarea>
        </div>
        <div class="cube-error" role="alert" id="cubeSetupError"></div>
        <button id="cubeApply" class="primary">${c.apply}</button>
      </div>`;
        const alg = get('#cubeAlg'), raw = get('#cubeString');
        const error = get('#cubeSetupError');
        let painting = false, brush = 0;
        let draft = opts.toNet(current);
        const toStr = (arr) => arr.map(v => v < 0 ? '.' : letters[v]).join('');
        const parseStr = (str) => {
            const clean = str.replace(/\s+/g, '').toUpperCase();
            if (clean.length !== total)
                return null;
            const out = [];
            for (const ch of clean) {
                if ('.?-'.includes(ch))
                    out.push(-1);
                else {
                    const k = letters.indexOf(ch);
                    if (k < 0)
                        return null;
                    out.push(k);
                }
            }
            return out;
        };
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
        button('cubeRandom').onclick = () => { alg.value = puzzle.format(puzzle.scramble()); error.textContent = ''; };
        const palette = get('#cubePalette');
        const swatches = [
            ...Array.from({ length: letters.length }, (_, i) => ({
                color: puzzle.colors[i], value: i, text: letters[i],
                ink: i === 0 || puzzle.colors[i] === '#ffdb19' || puzzle.colors[i] === '#bef264' || puzzle.colors[i] === '#fbbf24' ? '#17222e' : '#ffffff',
            })),
            { color: 'var(--key)', value: -1, text: c.eraser, ink: 'var(--ink)' },
        ];
        for (const item of swatches) {
            const swatch = document.createElement('button');
            swatch.textContent = item.text;
            swatch.style.background = item.color;
            swatch.style.color = item.ink;
            swatch.setAttribute('aria-pressed', String(item.value === brush));
            swatch.onclick = () => {
                brush = item.value;
                for (const el of palette.children)
                    el.setAttribute('aria-pressed', String(el === swatch));
            };
            palette.append(swatch);
        }
        const draw = opts.mountNet(get('#cubePaint'), i => {
            if (draft[i] === brush)
                return;
            draft[i] = brush;
            error.textContent = '';
            raw.value = toStr(draft);
            draw(draft, i);
        });
        function update(vals) {
            draft = vals.slice();
            raw.value = toStr(draft);
            error.textContent = '';
            draw(draft);
        }
        raw.oninput = () => {
            const parsed = parseStr(raw.value);
            error.textContent = parsed ? '' : c.invalidString;
            if (parsed) {
                draft = parsed;
                draw(draft);
            }
        };
        button('cubeLoad').onclick = () => update(opts.toNet(current));
        button('cubeClear').onclick = () => update(new Array(total).fill(-1));
        button('cubeSolved').onclick = () => update(opts.toNet(puzzle.solved()));
        button('cubeApply').onclick = () => {
            if (painting) {
                const parsed = parseStr(raw.value);
                if (!parsed) {
                    error.textContent = c.invalidString;
                    return;
                }
                const res = opts.fromNet(parsed);
                if (res.error || !res.state) {
                    const errMap = {
                        unpainted: c.errUnpainted,
                        count: c.errCount.replace('{area}', String(perColor)),
                        piece: c.errPiece,
                        duplicate: c.errDuplicate,
                        flip: c.errFlip,
                        parity: c.errParity,
                        twist: c.errTwist,
                    };
                    error.textContent = errMap[res.error ?? 'piece'];
                    return;
                }
                opts.apply(res.state, '');
            }
            else {
                const parsed = puzzle.parse(alg.value);
                if (!parsed.ok) {
                    error.textContent = parseError(parsed);
                    return;
                }
                const base = Twisty.tryMoves(puzzle, puzzle.solved(), parsed.moves);
                if (!base) {
                    error.textContent = c.blocked;
                    return;
                }
                opts.apply(base, puzzle.format(parsed.moves));
            }
            closeModal();
        };
        update(draft);
        tab(true);
    }
    function setupSkewb(current, helpText, exampleAlg, apply) {
        const c = Rubik.text();
        setupTwistyPainter({
            title: c.setupTitle + ' · ' + cubeTitles.skewb[activeLocale()],
            puzzle: Twisty.SKEWB,
            current,
            helpText,
            paintHelp: c.skewbPaintHelp,
            stringLabel: c.skewbString,
            exampleAlg,
            letters: 'URFDLB',
            perColor: 5,
            toNet: Twisty.skewbNetColors,
            fromNet: Twisty.skewbFromNetColors,
            mountNet: makeSkewbNet,
            netClass: 'skewb-net',
            apply,
        });
    }
    Rubik.setupSkewb = setupSkewb;
    function setupMegaminx(current, helpText, exampleAlg, apply) {
        const c = Rubik.text();
        setupTwistyPainter({
            title: c.setupTitle + ' · ' + cubeTitles.megaminx[activeLocale()],
            puzzle: Twisty.MEGAMINX,
            current,
            helpText,
            paintHelp: c.megaPaintHelp,
            stringLabel: c.megaString,
            exampleAlg,
            letters: 'ABCDEFGHIJKL',
            perColor: 11,
            toNet: Twisty.megaNetColors,
            fromNet: Twisty.megaFromNetColors,
            mountNet: makeMegaNet,
            netClass: 'mega-net',
            apply,
        });
    }
    Rubik.setupMegaminx = setupMegaminx;
})(Rubik || (Rubik = {}));

// --- src/cube-ui.ts ---
"use strict";
var Rubik;
(function (Rubik) {
    const speeds = [490, 240, 115, 0];
    function clock(ms) {
        const seconds = Math.floor(ms / 1000);
        return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    }
    function notation(puzzle) {
        const c = Rubik.text();
        const id = puzzle.id;
        if (id === 'mastermorphix' || id.startsWith('morph'))
            return { help: c.morphHelp, example: id === 'morph4' || id === 'morph5' ? "R U r' u F2" : "R U R' U' M2" };
        if (id === 'pyraminx' || id.startsWith('pyra'))
            return { help: c.pyraHelp, example: id === 'pyra2' ? "U L' R B" : "R U L' B u r'" };
        if (id === 'skewb')
            return { help: c.skewbHelp, example: "R U R' B L'" };
        if (id.startsWith('sq0_'))
            return { help: c.sq0Help, example: id === 'sq0_2' || id === 'sq0_3' ? '(1,0) / (0,1) / (-1,2)' : '(1,0) [1,0] / (-1,0)' };
        if (id.startsWith('ssq_'))
            return { help: c.ssqHelp, example: id === 'ssq_2' || id === 'ssq_3' ? '(1,0) / <1,1> /' : '(1,0) [1,0] / <1,1> /' };
        if (id.startsWith('sq2_'))
            return { help: c.sq2TypeHelp, example: id === 'sq2_2' || id === 'sq2_3' ? '(1,0) / (3,0) / (-1,0)' : '(1,0) [1,0] / (-1,0)' };
        if (id === 'sq1' || id.startsWith('sq1_') || id === 'sq2' || id === 'sq4') {
            if (id === 'sq2' || id === 'sq1_2')
                return { help: c.sq2Help, example: '(1,0) / (-1,-1) / (0,1)' };
            if (id === 'sq4' || id === 'sq1_4' || id === 'sq1_5' || id === 'sq1_6')
                return { help: c.sq4Help, example: '(1,0) [1,0] / (-1,0) [-1,0]' };
            return { help: c.sqHelp, example: '(1,0) / (3,0) / (-1,0)' };
        }
        if (id === 'mirror')
            return { help: c.mirrorHelp, example: "R U R' U' F2" };
        if (id === 'megaminx')
            return { help: c.megaHelp, example: "U R F' L2 E'" };
        return { help: c.gearHelp, example: "R U F R' U'" };
    }
    const isSq0Puzzle = (p) => !!p && p.id.startsWith('sq0_');
    const isSuperSqPuzzle = (p) => !!p && p.id.startsWith('ssq_');
    const isSq2Puzzle = (p) => !!p && p.id.startsWith('sq2_');
    const isSq1Puzzle = (p) => !!p && (p.id === 'sq1' || p.id.startsWith('sq1_') || p.id === 'sq2' || p.id === 'sq4');
    const isSqPuzzle = (p) => isSq0Puzzle(p) || isSq1Puzzle(p) || isSq2Puzzle(p) || isSuperSqPuzzle(p);
    const isPyraPuzzle = (p) => !!p && (p.id === 'pyraminx' || p.id.startsWith('pyra'));
    const isMorphPuzzle = (p) => !!p && (p.id === 'mastermorphix' || p.id.startsWith('morph'));
    const entryIdOf = (p) => !p ? 'cube' : isSq0Puzzle(p) ? 'sq0' : isSuperSqPuzzle(p) ? 'ssq' : isSq2Puzzle(p) ? 'sq2' : isSq1Puzzle(p) ? 'sq1' : isPyraPuzzle(p) ? 'pyraminx' : isMorphPuzzle(p) ? 'mastermorphix' : p.id;
    const pyraOrderOf = (p) => p.id === 'pyra2' ? 2 : p.id === 'pyra4' ? 4 : p.id === 'pyra5' ? 5 : 3;
    function games() {
        // The lazy build transpiles each namespace file independently.
        const { solved, isSolved, moveAxis, format, toColorString, parseColorString, parse, validate, applyMoves, applyMove, scrambleFor, invert, FACES, colors, createView, makeNet, setup, text, parseError } = Rubik;
        const host = get('#cube');
        host.innerHTML = `
      <section class="panel cube-stage">
        <canvas id="twistyCanvas" role="img" hidden></canvas>
        <canvas id="cubeCanvas" role="img"></canvas>
        <div id="cubeFallback" hidden><div class="cube-net"></div><p></p></div>
        <button id="cubeView"><svg><use href="#cubeViewIcon"/></svg></button>
        <div class="cube-modes">
          <select id="cubeOrder"></select>
          <button id="cubeLock"><svg><use href="#cubeLockIcon"/></svg><span></span></button>
          <button id="cubeArrows"><svg><use href="#cubeArrowsIcon"/></svg><span></span></button>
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
          <small id="cubeCut" hidden></small>
          <div class="cube-commands">
            <div id="cubeShortcuts" class="cube-shortcuts"><span></span><div id="cubeQuick"></div></div>
            <div id="cubeSolution" hidden>
              <div class="row">
                <b></b>
                <button id="cubeFillSolution"></button>
                <button id="cubeClose"><svg><use href="#cross"/></svg></button>
              </div>
              <div id="cubeStage" hidden><strong></strong><span></span></div>
              <small id="cubeReason"></small>
              <div id="cubeSteps"></div>
              <div class="cube-row"><button id="cubeStep"></button><button id="cubePlay" class="primary"></button><button id="cubeFinish"></button></div>
            </div>
            <small id="cubeChunk" hidden></small>
            <form id="cubeForm" class="cube-row">
              <textarea id="cubeCommand" rows="1" enterkeyhint="go" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="4000"></textarea>
              <button id="cubeRun"></button>
            </form>
            <div class="cube-error" role="alert" id="cubeError"></div>
          </div>
          <div class="cube-row" id="cubeSolveBar">
            <select id="cubeMethod"></select>
            <button id="cubeSolve"><svg><use href="#bulb"/></svg><span></span></button>
            <button id="cubeBook"><svg><use href="#cubeBookIcon"/></svg><span></span></button>
          </div>
        </section>
      </div>`;
        const order = get('#cubeOrder');
        const methodSelect = get('#cubeMethod');
        let { n, arrows } = cubeOrder();
        if (!Rubik.validOrder(n))
            n = 3;
        // Keep selections in memory when browser storage is unavailable.
        const selectedVariants = new Map();
        let initialized = false;
        let puzzle;
        let viewOnly = read('cube.lock') === true;
        let preferred = read('cube.solveMethod');
        let method = 'layer';
        function refreshOrderSelect() {
            const c = text();
            if (!puzzle) {
                order.replaceChildren(...Array.from({ length: Rubik.MAX_ORDER - 1 }, (_, i) => new Option((i + 2) + ' × ' + (i + 2), String(i + 2))));
                order.value = String(n);
                return;
            }
            const id = entryIdOf(puzzle);
            if (!hasCubeVariants(id))
                return;
            const ids = cubeVariants[id].ids;
            const label = isSqPuzzle(puzzle) ? c.sqLayerOpt : c.orderOpt;
            order.replaceChildren(...ids.map((_, i) => new Option(label.replace('{n}', String(i + 2)), String(i + 2))));
            order.selectedIndex = ids.indexOf(puzzle.id);
        }
        function availableMethods() {
            if (!puzzle)
                return Rubik.solveMethods(n);
            if (puzzle.id === 'mirror')
                return ['layer', 'fast'];
            if (isSqPuzzle(puzzle)) {
                const formula = puzzle.id === 'sq0_2' || puzzle.id === 'sq0_3' ||
                    isSq1Puzzle(puzzle) || isSuperSqPuzzle(puzzle);
                return formula ? ['layer', 'fast'] : ['fast'];
            }
            return [];
        }
        function refreshMethods() {
            const c = text();
            const names = {
                layer: isSqPuzzle(puzzle) ? c.methodSqFormula : c.methodLayer,
                reduction: c.methodReduction,
                fast: c.methodFast,
            };
            const available = availableMethods();
            if (!available.length) {
                method = 'fast';
                methodSelect.replaceChildren();
                return;
            }
            method = available.find(id => id === preferred) ?? (available.includes('layer') ? 'layer' : available[0]);
            methodSelect.replaceChildren(...available.map(id => new Option(names[id], id)));
            methodSelect.value = method;
        }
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
        const twistyCanvas = get('#twistyCanvas');
        let twistyView;
        let solution = [], stages = [], step = 0, autoplay = false;
        // Exclusive end of the editable selection and of the submitted batch.
        let filledUntil = 0, playUntil = 0;
        let verifiedEnd;
        let reverseSolution = false;
        let worker, request = 0, solving = false;
        let queue = [], undoing = false;
        const atHome = (s) => puzzle ? puzzle.isSolved(s) : isSolved(s);
        const playing = () => !atHome(state);
        const won = () => !playing() && history.some(m => 'token' in m ? !'xyz'.includes(m.token[0]) : moveAxis(m, n).layers.length < n);
        const describe = (moves) => puzzle ? puzzle.format(moves) : format(moves);
        const parseCommand = (alg) => puzzle ? puzzle.parse(alg) : parse(alg, n);
        const canRun = (moves) => !puzzle || !!Twisty.tryMoves(puzzle, state, moves);
        const turn = (s, move) => 'token' in move ? puzzle.applyMove(s, move) : applyMove(s, move);
        const currentView = () => puzzle ? twistyView : view;
        const elapsedMs = () => elapsed + (since === undefined ? 0 : performance.now() - since);
        function tick() { displayTime(get('#cubeTime'), clock(elapsedMs())); }
        function syncClock() {
            if (active && !host.inert && !dialog.open && !document.hidden && (playing() || queue.length)) {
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
        dialog.addEventListener('toggle', () => { if (active)
            syncClock(); });
        function slot() { return cubeSlot(puzzle?.id ?? 'cube', { n, arrows }); }
        let savedInitial, encodedInitial = '';
        function persist() {
            // A full arrow position can have 1,734 stickers. The starting state
            // is immutable for the whole game, including undo and playback.
            if (initial !== savedInitial) {
                encodedInitial = puzzle ? puzzle.serialize(initial) : toColorString(initial);
                savedInitial = initial;
            }
            save(slot(), { initial: encodedInitial,
                algorithm, history: describe(history), elapsed: elapsedMs(), assisted, playing: playing() });
        }
        function restore(data) {
            if (!isObject(data) || typeof data.initial !== 'string' || typeof data.history !== 'string')
                return false;
            const alg = typeof data.algorithm === 'string' ? data.algorithm : '';
            if (puzzle) {
                // Reconstruct either algorithm-based starts or painted Pyraminx states cleanly.
                const setup = puzzle.parse(alg), moves = puzzle.parse(data.history, 100000);
                if (!setup.ok || !moves.ok)
                    return false;
                const base = alg
                    ? Twisty.tryMoves(puzzle, puzzle.solved(), setup.moves)
                    : puzzle.deserialize(data.initial);
                if (!base || puzzle.serialize(base) !== data.initial)
                    return false;
                const end = Twisty.tryMoves(puzzle, base, moves.moves);
                if (!end)
                    return false;
                initial = base;
                state = end;
                history = moves.moves;
            }
            else {
                const base = parseColorString(data.initial, n, arrows);
                const moves = parse(data.history, n, 100000);
                if (!base || validate(base) || !moves.ok)
                    return false;
                initial = base;
                history = moves.moves;
                state = applyMoves(initial, moves.moves);
            }
            algorithm = alg;
            assisted = data.assisted === true;
            elapsed = typeof data.elapsed === 'number' && data.elapsed >= 0 ? data.elapsed : 0;
            return true;
        }
        function changeMode(size, marked, next) {
            if (initialized && size === n && marked === arrows && puzzle === next)
                return;
            if (active)
                persist();
            initialized = true;
            if (size !== n || marked !== arrows)
                save('cube.order', { n: size, arrows: marked });
            n = size;
            arrows = marked;
            puzzle = next;
            refreshOrderSelect();
            refreshMethods();
            refreshFormulas();
            since = undefined;
            input.value = '';
            if (fallback && !puzzle)
                fallback = makeNet(get('#cubeFallback .cube-net'), n);
            if (!restore(read(slot())))
                start(puzzle ? puzzle.solved() : solved(n, arrows), '');
            else {
                stop();
                status();
            }
        }
        order.onchange = () => {
            if (!puzzle) {
                changeMode(Number(order.value), arrows);
                return;
            }
            const id = entryIdOf(puzzle);
            if (!hasCubeVariants(id))
                return;
            const { key, ids } = cubeVariants[id];
            const size = Number(order.value);
            const next = ids[size - 2];
            if (!next)
                return;
            selectedVariants.set(id, next);
            save(key, size);
            changeMode(n, arrows, Twisty.getPuzzle(next));
        };
        methodSelect.onchange = () => {
            const selected = availableMethods().find(id => id === methodSelect.value);
            if (!selected)
                return;
            preferred = method = selected;
            save('cube.solveMethod', method);
        };
        button('cubeLock').onclick = () => {
            viewOnly = !viewOnly;
            save('cube.lock', viewOnly);
            currentView()?.lock(viewOnly);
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
            if (!active)
                return;
            twistyCanvas.hidden = !puzzle;
            canvas.hidden = !!puzzle || !!fallback;
            get('#cubeFallback').hidden = !!puzzle || !fallback;
            button('cubeView').hidden = !puzzle && !!fallback;
            if (puzzle) {
                twistyView ??= Twisty.createTwistyView(twistyCanvas, move => execute([move]));
                twistyView.lock(viewOnly);
                twistyView.show(puzzle, state);
                return;
            }
            if (!view && !fallback) {
                try {
                    view = createView(canvas, move => execute([move]));
                }
                catch (err) {
                    console.warn(err);
                    canvas.hidden = button('cubeView').hidden = true;
                    get('#cubeFallback').hidden = false;
                    fallback = makeNet(get('#cubeFallback .cube-net'), n);
                }
            }
            view?.lock(viewOnly);
            view?.show(state);
            refreshTurns();
            fallback?.(state);
            for (const [el, face] of faceButtons) {
                const color = n % 2 ? state[face * n * n + (n * n - 1) / 2] % 6 : face;
                el.style.setProperty('--face', colors[color]);
            }
        }
        function phaseLabel(phase, c) {
            const map = {
                directParity: c.phaseDirectParity, directCorners: c.phaseDirectCorners, directMidges: c.phaseDirectMidges,
                directWingParity: c.phaseDirectWingParity, directWings: c.phaseDirectWings, directCenters: c.phaseDirectCenters,
                orient: c.phaseOrient, centers: c.phaseCenters, ollParity: c.phaseOllParity, edges: c.phaseEdges,
                cross: c.phaseCross, f2lCorners: c.phaseCorners1, middleEdges: c.phaseMiddle, topCross: c.phaseTopCross,
                topCornersOrient: c.phaseTopOrient, topCornersPerm: c.phaseTopCorners, pllParity: c.phasePllParity,
                topEdgesPerm: c.phaseTopEdges, arrowCenters: c.phaseArrows,
                sqShape: c.phaseSqShape, sqCorners: c.phaseSqCorners, sqEdges: c.phaseSqEdges,
                sq4Outer: c.phaseSq4Outer, sq4Inner: c.phaseSq4Inner,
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
        function solutionReason(c) {
            const move = solution[step];
            if (!move || !verifiedEnd)
                return '';
            const token = describe([move]);
            if (step === solution.length - 1)
                return c.whyLast.replace('{move}', token);
            if (reverseSolution) {
                const undo = puzzle ? puzzle.invert([move]) : invert([move]);
                return c.whyReverse.replace('{move}', token).replace('{undo}', describe(undo));
            }
            // Compare with this verified end, not a fixed orientation or a shortest-distance estimate.
            const target = verifiedEnd;
            const difference = (s) => s.reduce((sum, v, i) => sum + Number(v !== target[i]), 0);
            return c.whySequence.replace('{move}', token).replace('{a}', String(difference(state)))
                .replace('{b}', String(difference(turn(state, move))));
        }
        function updateHistory() {
            get('#cubeCount').textContent = String(history.length);
            get('#cubeHistory').textContent = describe(history.slice(isSqPuzzle(puzzle) ? -5 : -10));
        }
        function status() {
            const c = text(), done = won(), busy = !!queue.length;
            const showing = solving || solution.length > 0;
            const isSq = isSqPuzzle(puzzle);
            const hasMethods = availableMethods().length > 0;
            const hasBook = formulas.length > 0;
            syncClock();
            refreshTurns();
            order.hidden = !!puzzle && !hasCubeVariants(entryIdOf(puzzle));
            button('cubeArrows').hidden = !!puzzle;
            methodSelect.hidden = !hasMethods;
            button('cubeBook').hidden = !hasBook;
            get('#cubeShortcuts').hidden = showing || !hasBook;
            input.placeholder = puzzle ? notation(puzzle).example : c.commandPlaceholder;
            button('cubeLock').setAttribute('aria-pressed', String(viewOnly));
            button('cubeArrows').setAttribute('aria-pressed', String(arrows));
            updateHistory();
            if (active)
                roundControls(host, {
                    level: order.hidden ? '' : order.selectedOptions[0]?.text ?? n + '×' + n, time: clock(elapsedMs()),
                    finished: done || busy || solving, sync: syncClock,
                    newGame: chooseScramble,
                    restart: () => start(initial, algorithm),
                    details: () => {
                        modal(document.title + ' · ' + t.boardInfo);
                        if (!order.hidden)
                            paragraph(c.order + ' · ' + order.selectedOptions[0]?.text);
                        paragraph(c.moves + ' · ' + history.length + '　' + t.time + ' · ' + clock(elapsedMs()));
                        if (algorithm)
                            paragraph(c.scrambleDesc.replace('{alg}', algorithm));
                        action(t.newGame, chooseScramble);
                    },
                });
            get('#cubeMessage h2').textContent = done ? c.wonTitle :
                !puzzle && playing() ? c.playingTitle : cubeTitles[entryIdOf(puzzle)][activeLocale()];
            get('#cubeMessage p').hidden = showing && !done;
            get('#cubeMessage p').textContent = done ?
                (assisted ? c.wonAssisted : c.wonDesc).replace('{n}', String(history.length)).replace('{time}', clock(elapsedMs())) :
                puzzle ? notation(puzzle).help : arrows ? c.directionHelp : playing() ? c.playingDesc : c.idleDesc;
            get('#cubeMessage small').textContent = algorithm ? c.scrambleDesc.replace('{alg}', algorithm) :
                !atHome(initial) ? c.customDesc : '';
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
            get('#cubeForm').hidden = showing && !filledUntil;
            if (!filledUntil)
                get('#cubeChunk').hidden = true;
            const slashAllowed = !isSq || puzzle.canApply(state, Twisty.SQ1_SLASH_MOVE);
            for (const el of get('#cubeTurns').querySelectorAll('button')) {
                el.disabled = undoing || (!!puzzle && busy) || (el.textContent === '/' && !slashAllowed);
            }
            get('#cubeCut').hidden = !isSq || showing || slashAllowed;
            get('#cubeCut').textContent = c.blocked;
            get('#cubeSolution').hidden = !showing;
            if (!showing)
                return;
            get('#cubeSolution b').textContent = solving ? c.solving : step === solution.length ? c.solutionDone :
                c.solutionTitle.replace('{n}', String(solution.length)) + ' · ' + (step + 1) + '/' + solution.length;
            const stageBox = get('#cubeStage');
            get('#cubeReason').textContent = solutionReason(c);
            const activeIdx = stages.findIndex(s => step < s.start + s.count);
            const activeStage = stages[activeIdx];
            stageBox.hidden = !activeStage;
            if (activeStage) {
                const layer = activeStage.layer ? c.layerProgress
                    .replace('{i}', String(activeStage.layer)).replace('{n}', String(n)) + ' · ' : '';
                const phase = activeStage.formula === 'sqMidAlg' ? c.algSqMid : phaseLabel(activeStage.phase, c);
                stageBox.querySelector('strong').textContent = c.stageProgress
                    .replace('{i}', String(activeIdx + 1)).replace('{total}', String(stages.length))
                    .replace('{phase}', layer + phase);
                const remaining = c.stageRemaining.replace('{n}', String(activeStage.start + activeStage.count - step));
                stageBox.querySelector('span').textContent = isSq ? remaining :
                    formulaLabel(activeStage.formula, c) + ' · ' + remaining;
            }
            const fill = button('cubeFillSolution');
            fill.hidden = step >= solution.length;
            fill.disabled = busy || autoplay || fill.hidden;
            fill.textContent = activeStage ? c.fillStage : c.fillSolution;
            fill.onclick = () => fillSolution(activeStage ? activeStage.start + activeStage.count : solution.length);
            const steps = get('#cubeSteps');
            steps.replaceChildren();
            if (solving && !worker && (puzzle || method === 'fast'))
                steps.textContent = c.initSolver;
            const windowSize = isSq ? 16 : 36;
            const first = Math.min(Math.max(0, solution.length - windowSize), Math.max(0, step - 6));
            if (first > 0)
                steps.append('…');
            solution.slice(first, first + windowSize).forEach((move, offset) => {
                const i = first + offset;
                const token = document.createElement('span');
                token.textContent = describe([move]);
                const inStage = activeStage && i >= activeStage.start && i < activeStage.start + activeStage.count;
                token.className = i < step ? 'past' : i === step ? 'next' : inStage ? 'stage' : '';
                steps.append(token);
            });
            if (solution.length > first + windowSize)
                steps.append('…');
            button('cubeFinish').disabled = step >= solution.length;
            button('cubeStep').disabled = busy || autoplay || step >= solution.length;
            button('cubePlay').disabled = step >= solution.length;
            button('cubePlay').textContent = autoplay ? c.pause : c.play;
        }
        function clearSolution() {
            request++;
            solving = autoplay = false;
            playUntil = filledUntil = 0;
            solution = [];
            verifiedEnd = undefined;
            reverseSolution = false;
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
        function chooseScramble() {
            modal(t.newGame);
            const select = document.createElement('select');
            if (!order.hidden) {
                select.setAttribute('aria-label', text().order);
                select.className = 'round-order';
                for (const option of order.options)
                    select.add(new Option(option.text, option.value));
                select.value = order.value;
                content.append(select);
            }
            action(text().scramble, () => {
                closeModal();
                if (host.inert)
                    pauseRound(host, false);
                if (!order.hidden && order.value !== select.value) {
                    order.value = select.value;
                    order.dispatchEvent(new Event('change'));
                }
                scramble();
            });
        }
        function scramble() {
            if (puzzle) {
                const moves = puzzle.scramble();
                start(puzzle.applyMoves(puzzle.solved(), moves), puzzle.format(moves));
                return;
            }
            const moves = scrambleFor(n);
            start(applyMoves(solved(n, arrows), moves), format(moves));
        }
        // Commit one move only when its animation completes. Reset, exit and
        // cancelling a solution can always snap back to the last committed state.
        function advance(startTime = performance.now()) {
            const move = queue[0];
            const duration = currentView() ? speeds[speed] * (move.turns === 2 ? 1.35 : 1) : 0;
            function renderTurn(now) {
                if (now - startTime < duration) {
                    const progress = Math.max(0, (now - startTime) / duration);
                    if ('token' in move)
                        twistyView.animate(move, progress);
                    else
                        view.animate(move, progress);
                    frame = requestAnimationFrame(renderTurn);
                    return;
                }
                do {
                    const next = queue.shift();
                    state = turn(state, next);
                    if (undoing)
                        history.pop();
                    else
                        history.push(next);
                    undoing = false;
                    if (solution.length)
                        step++;
                } while (!duration && queue.length);
                draw();
                if (queue.length) {
                    // While a formula is running the controls stay locked. Rebuild
                    // the complete status once at the end, including victory checks.
                    updateHistory();
                    persist();
                    advance(now);
                    return;
                }
                if (step >= (playUntil || solution.length)) {
                    autoplay = false;
                    playUntil = 0;
                }
                persist();
                if (autoplay && duration) {
                    queue.push(solution[step]);
                    status();
                    advance(now);
                    return;
                }
                status();
                if (autoplay)
                    frame = requestAnimationFrame(() => { if (autoplay)
                        nextStep(); });
                else if (won()) {
                    tone(660);
                    tone(880, .12);
                }
                else if (duration)
                    tone(320);
            }
            if (duration)
                frame = requestAnimationFrame(renderTurn);
            else
                renderTurn(startTime);
        }
        function execute(moves, undo = false) {
            if (!moves.length || solving || undoing || (queue.length && (solution.length || puzzle)))
                return;
            if (!canRun(moves)) {
                error.textContent = text().blocked;
                return;
            }
            clearSolution();
            const running = queue.length > 0;
            undoing = undo;
            queue.push(...moves);
            if (!running) {
                status();
                advance();
            }
        }
        function clearFill() {
            if (filledUntil)
                input.value = '';
            filledUntil = 0;
            error.textContent = '';
        }
        function nextStep() {
            if (queue.length || step >= solution.length)
                return;
            clearFill();
            if (autoplay && playUntil && (!currentView() || !speeds[speed])) {
                queue.push(...solution.slice(step, playUntil));
            }
            else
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
        function offer(moves, end, stageList, reversed = false) {
            solving = false;
            assisted = true;
            verifiedEnd = end;
            reverseSolution = reversed;
            solution = moves;
            stages = stageList;
            persist();
            status();
        }
        async function loadSolver() {
            if (worker)
                return worker;
            await loadScript('dist/games/cube-worker.js');
            if (worker)
                return worker;
            const url = URL.createObjectURL(new Blob(['(', cubeWorkerMain.toString(), ')();'], { type: 'text/javascript' }));
            try {
                worker = new Worker(url);
            }
            finally {
                URL.revokeObjectURL(url);
            }
            worker.onerror = e => {
                if (solving)
                    failure(e.message || text().solve);
                else {
                    worker?.terminate();
                    worker = undefined;
                }
            };
            worker.onmessage = ({ data }) => {
                if (data.id !== request)
                    return;
                const parsed = data.ok && typeof data.solution === 'string'
                    ? (puzzle ? puzzle.parse(data.solution, 100000) : parse(data.solution, n, 100000)) : null;
                const end = parsed?.ok && (puzzle
                    ? Twisty.tryMoves(puzzle, state, parsed.moves)
                    : applyMoves(state, parsed.moves));
                if (!parsed?.ok || !end || !atHome(end)) {
                    // A saved history can be stale. Discard the shortcut and ask
                    // for a solution from the stickers alone, once.
                    if (data.reversed)
                        worker.postMessage({ id: request, state, method, puzzle: puzzle?.id });
                    else
                        failure(data.error || text().solve);
                    return;
                }
                const stageList = Array.isArray(data.stages) ? data.stages : [];
                offer(parsed.moves, end, stageList, data.reversed === true);
            };
            return worker;
        }
        // Hide WASM startup behind explicit interest in solving. A failed
        // speculative load is handled normally if the user later clicks.
        function warmSolver() {
            if (solving || !playing() || queue.length)
                return;
            void loadSolver().then(w => {
                if (solving || w !== worker || !playing())
                    return;
                const fast = method === 'fast';
                const warmup = fast && !puzzle && n === 3 && !arrows ? '333'
                    : fast && puzzle?.id === 'sq1' ? 'sq1' : 'engine';
                w.postMessage({ warmup });
            }).catch(() => { });
        }
        button('cubeSolve').onpointerenter = warmSolver;
        button('cubeSolve').onfocus = warmSolver;
        async function solve() {
            if (!playing() || solving || queue.length)
                return;
            clearSolution();
            const id = request;
            solving = true;
            status();
            try {
                const solver = await loadSolver();
                if (id !== request)
                    return;
                const useHistory = method === 'fast' && (puzzle || n !== 3 || arrows) && (algorithm || atHome(initial));
                solver.postMessage({ id, state, method, puzzle: puzzle?.id,
                    history: useHistory ? algorithm + ' ' + describe(history) : '' });
            }
            catch (err) {
                if (id === request)
                    failure(String(err));
            }
        }
        let turnsFor = '';
        function refreshTurns() {
            const mode = puzzle?.id ?? 'plain';
            if (mode === turnsFor)
                return;
            turnsFor = mode;
            const pad = get('#cubeTurns');
            pad.replaceChildren();
            faceButtons.clear();
            pad.dataset.puzzle = mode;
            const add = (move) => {
                const el = document.createElement('button');
                el.textContent = describe([move]);
                el.onclick = () => execute([move]);
                pad.append(el);
                return el;
            };
            if (puzzle) {
                for (const token of puzzle.quickMoves) {
                    const parsed = puzzle.parse(token);
                    if (parsed.ok)
                        add(parsed.moves[0]);
                }
            }
            else {
                for (const turns of [1, 3, 2]) {
                    for (const base of 'RLUDFB') {
                        const el = add({ base, turns });
                        if (turns === 1)
                            faceButtons.set(el, FACES.indexOf(base));
                    }
                }
            }
        }
        function fillCommand(alg) {
            error.textContent = '';
            input.value = alg;
            input.focus();
            input.select();
        }
        function fillSolution(end) {
            if (queue.length || autoplay || step >= end)
                return;
            // Stage labels can be examples. Use the verified moves, including setups
            // and inverses, and split long reductions only between complete moves.
            const tokens = [];
            let length = 0;
            for (let i = step; i < end && tokens.length < 1000; i++) {
                const token = describe([solution[i]]);
                length += token.length + (tokens.length ? 1 : 0);
                if (length > input.maxLength)
                    break;
                tokens.push(token);
            }
            filledUntil = step + tokens.length;
            const chunk = get('#cubeChunk');
            chunk.hidden = filledUntil === end;
            chunk.textContent = text().fillChunk.replace('{n}', String(tokens.length));
            get('#cubeForm').hidden = false;
            fillCommand(tokens.join(' '));
        }
        get('#cubeForm').onsubmit = e => {
            e.preventDefault();
            if (queue.length || solving)
                return;
            const parsed = parseCommand(input.value);
            if (!parsed.ok) {
                error.textContent = parseError(parsed);
                input.focus();
                input.setSelectionRange(parsed.index, parsed.index + parsed.token.length);
            }
            else if (filledUntil && describe(parsed.moves) === describe(solution.slice(step, filledUntil))) {
                playUntil = filledUntil;
                autoplay = true;
                nextStep();
            }
            else {
                error.textContent = '';
                execute(parsed.moves);
                input.select();
            }
        };
        input.oninput = () => { error.textContent = ''; get('#cubeChunk').hidden = true; };
        input.onkeydown = e => {
            if (e.key !== 'Enter' || e.shiftKey || e.isComposing)
                return;
            e.preventDefault();
            input.form.requestSubmit();
        };
        button('cubeView').onclick = () => currentView()?.reset();
        button('cubeScramble').onclick = scramble;
        button('cubeReset').onclick = () => start(initial, algorithm);
        button('cubeUndo').onclick = () => {
            const last = history.at(-1);
            if (last)
                execute('token' in last ? puzzle.invert([last]) : invert([last]), true);
        };
        button('cubeCustom').onclick = () => {
            if (!puzzle) {
                setup(state, start);
                addSetupShortcuts();
                return;
            }
            const p = puzzle, c = text(), { example, help } = notation(p);
            if (isPyraPuzzle(p)) {
                Rubik.setupPyraminx(pyraOrderOf(p), p, state, help, example, start);
                return;
            }
            if (p.id === 'skewb') {
                Rubik.setupSkewb(state, help, example, start);
                return;
            }
            if (p.id === 'megaminx') {
                Rubik.setupMegaminx(state, help, example, start);
                return;
            }
            modal(c.setupTitle + ' · ' + cubeTitles[entryIdOf(p)][activeLocale()]);
            content.innerHTML = `
        <div class="cube-editor">
          <p>${help}</p>
          <textarea id="cubeAlg" rows="4" maxlength="4000" spellcheck="false" aria-label="${c.tabAlg}" placeholder="${example}"></textarea>
          <button id="cubeRandom">${c.randomAlg}</button>
          <div class="cube-error" role="alert" id="cubeSetupError"></div>
          <button id="cubeApply" class="primary">${c.apply}</button>
        </div>`;
            const alg = get('#cubeAlg'), msg = get('#cubeSetupError');
            addSetupShortcuts();
            alg.oninput = () => { msg.textContent = ''; };
            button('cubeRandom').onclick = () => { alg.value = p.format(p.scramble()); msg.textContent = ''; };
            button('cubeApply').onclick = () => {
                const parsed = p.parse(alg.value);
                if (!parsed.ok) {
                    msg.textContent = parseError(parsed);
                    return;
                }
                const base = Twisty.tryMoves(p, p.solved(), parsed.moves);
                if (!base) {
                    msg.textContent = c.blocked;
                    return;
                }
                closeModal();
                start(base, p.format(parsed.moves));
            };
        };
        button('cubeSolve').onclick = () => { void solve(); };
        button('cubeClose').onclick = () => { stop(); status(); };
        button('cubeStep').onclick = nextStep;
        button('cubeFinish').onclick = () => {
            if (!verifiedEnd)
                return;
            cancelAnimationFrame(frame);
            queue = [];
            playUntil = 0;
            autoplay = false;
            clearFill();
            const rest = solution.slice(step);
            state = verifiedEnd;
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
        let formulas = [];
        function formulaGroups() {
            const c = text();
            if (isSqPuzzle(puzzle)) {
                const cornersOnly = isSq0Puzzle(puzzle);
                const items = cornersOnly ? [
                    { name: c.algSqCycle, alg: '(1,0) / (-1,0) / (-1,0)', desc: c.descSqCycle, quick: true },
                    { name: c.algSqSwap, alg: '(1,0) / (-1,-1) / (0,1)', desc: c.descSqSwap, quick: true },
                    { name: c.algSqDiagonal, alg: '(1,0) / (-1,-1) / (-1,1) / (-1,-1) / (2,1)', desc: c.descSqDiagonal, quick: true },
                ] : [
                    { name: c.algSqCorner, alg: '(1,0) / (3,0) / (-1,0)', desc: c.descSqCorner, quick: true },
                    { name: c.algSqEdge, alg: '(1,0) / (-1,-1) / (0,1)', desc: c.descSqEdge, quick: true },
                    { name: c.algSqOpp, alg: '(1,0) / (-1,-1) / (-5,1) / (-1,-1) / (6,1)', desc: c.descSqOpp, quick: true },
                ];
                const id = puzzle.id;
                if (!isSuperSqPuzzle(puzzle) && (id === 'sq1' || id.endsWith('_3') || id.endsWith('_5'))) {
                    const half = cornersOnly ? 2 : 6;
                    const turn = `/ (${half},0)` + (id.endsWith('_5') ? ` [${half},0]` : '');
                    items.push({ name: c.algSqMid, alg: [turn, turn, turn].join(' '), desc: c.descSqMid });
                }
                return [{ heading: cornersOnly ? c.phaseSqCorners : c.sqFormulaGroup, items }];
            }
            if (puzzle && puzzle.id !== 'mirror')
                return [];
            const size = puzzle ? 3 : n;
            const basic = [
                { name: c.algSexy, alg: "R U R' U'", desc: c.descSexy, quick: true },
                { name: c.algSune, alg: "R U R' U R U2 R'", desc: c.descSune, quick: true },
                { name: c.algTPerm, alg: "R U R' U' R' F R2 U' R' U' R U R' F'", desc: c.descTPerm, quick: true },
                { name: c.algAPerm, alg: Rubik.A_PERM, desc: c.descAPerm },
            ];
            if (size >= 3)
                basic.push({ name: c.algMidEdge, alg: "U R U' R' U' F' U F", desc: c.descMidEdge }, { name: c.algTopCross, alg: "F R U R' U' F'", desc: c.descTopCross }, { name: c.algUPerm, alg: Rubik.U_PERM, desc: c.descUPerm });
            const extra = [];
            if (size >= 4) {
                extra.push({ name: c.algCenterComm, alg: "2R U 2L' U' 2R' U 2L U'", desc: c.descCenterComm }, { name: c.algEdgeComm, alg: "2R U R U' 2R' U R' U'", desc: c.descEdgeComm }, { name: c.algSliceFlip, alg: "Uw R U R' F R' F' R Uw'", desc: c.descSliceFlip }, { name: c.algOllParity, alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", desc: c.descOllParity });
                if (size % 2 === 0) {
                    const k = size / 2;
                    const h = Array.from({ length: k - 1 }, (_, i) => (i + 2) + 'R2').join(' ');
                    const w = (k === 2 ? '' : String(k)) + 'Uw2';
                    extra.push({ name: c.algPllParity, alg: `${h} U2 ${h} ${w} ${h} ${w} U2`, desc: c.descPllParity });
                }
            }
            if (!puzzle && arrows && size >= 3) {
                extra.push({ name: c.algCenterTwist, alg: "(R L U2 R' L' U)2", desc: c.descCenterTwist });
            }
            return [
                { heading: c.formulasUniversal, items: basic },
                { heading: size >= 4 ? c.formulasReduction : c.phaseArrows, items: extra },
            ];
        }
        function shortcutButtons(fill) {
            return formulas.flatMap(group => group.items).filter(item => item.quick).map(({ name, alg }) => {
                const el = document.createElement('button');
                el.textContent = name;
                el.title = alg;
                el.setAttribute('aria-label', text().formulaFill + ' · ' + name + ' · ' + alg);
                el.onclick = () => fill(alg);
                return el;
            });
        }
        function refreshFormulas() {
            formulas = formulaGroups();
            get('#cubeShortcuts span').textContent = text().quickFill;
            get('#cubeQuick').replaceChildren(...shortcutButtons(fillCommand));
        }
        function addSetupShortcuts() {
            if (!formulas.length)
                return;
            const alg = get('#cubeAlg');
            const row = document.createElement('div');
            row.className = 'cube-shortcuts';
            const label = document.createElement('span'), buttons = document.createElement('div');
            label.textContent = text().quickFill;
            buttons.append(...shortcutButtons(value => {
                alg.value = value;
                get('#cubeSetupError').textContent = '';
                alg.focus();
                alg.select();
            }));
            row.append(label, buttons);
            alg.before(row);
        }
        function showFormulas() {
            const c = text(), size = puzzle ? 3 : n;
            modal(isSqPuzzle(puzzle) ? c.sqFormulasTitle :
                (size >= 4 ? c.formulasTitle : c.formulasBtn) + ' · ' + size + '×' + size);
            const wrap = document.createElement('div');
            wrap.className = 'cube-formulas';
            for (const { heading, items } of formulas) {
                if (!items.length)
                    continue;
                const h3 = document.createElement('h3');
                h3.textContent = heading;
                wrap.append(h3);
                for (const item of items) {
                    const card = document.createElement('div');
                    card.className = 'cube-formula-card';
                    const head = document.createElement('div');
                    head.className = 'cube-formula-head';
                    const title = document.createElement('strong');
                    title.textContent = item.name;
                    const actions = document.createElement('div');
                    actions.className = 'cube-formula-actions';
                    const parsed = parseCommand(item.alg);
                    const fillBtn = document.createElement('button');
                    fillBtn.textContent = c.formulaFill;
                    fillBtn.disabled = !parsed.ok;
                    fillBtn.onclick = () => { closeModal(); fillCommand(item.alg); };
                    const runBtn = document.createElement('button');
                    runBtn.className = 'primary';
                    runBtn.textContent = c.formulaRun;
                    runBtn.disabled = !parsed.ok || !!queue.length || solving || !canRun(parsed.moves);
                    runBtn.onclick = () => {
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
            refreshOrderSelect();
            get('#cubeLock span').textContent = c.viewOnly;
            button('cubeLock').title = c.viewOnlyHelp;
            get('#cubeArrows span').textContent = c.arrows;
            label('cubeMethod', c.solveMethod);
            refreshMethods();
            refreshFormulas();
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
            twistyCanvas.setAttribute('aria-label', c.helpControls);
            get('#cubeFallback p').textContent = c.webglFailed;
            if (!queue.length)
                draw();
            status();
        }
        function launchGame(options) {
            if (puzzle) {
                if (options.state) {
                    error.textContent = text().invalidString;
                    return;
                }
                if (options.start) {
                    const parsed = puzzle.parse(options.start);
                    if (!parsed.ok) {
                        error.textContent = parseError(parsed);
                        return;
                    }
                    const base = Twisty.tryMoves(puzzle, puzzle.solved(), parsed.moves);
                    if (!base) {
                        error.textContent = text().blocked;
                        return;
                    }
                    start(base, puzzle.format(parsed.moves));
                }
                else if (options.fresh)
                    scramble();
                return;
            }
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
        }
        // Share the canvases and controller. A deep link can launch before the first render.
        return cubeEntries.map(({ id, view, titles, preview, resumable }) => {
            const resolveAdapter = () => id === 'cube' ? undefined
                : Twisty.getPuzzle(selectedVariants.get(id) ?? cubePuzzleId(id));
            const select = () => changeMode(n, arrows, resolveAdapter());
            const title = () => titles[activeLocale()];
            return {
                id, view, title, preview, resumable, newGame: chooseScramble,
                category: () => t.catCube,
                description: () => {
                    const ad = resolveAdapter();
                    return ad ? notation(ad).help : text().intro;
                },
                render() { select(); render(); },
                launch(options) { select(); launchGame(options); },
                leave() {
                    active = false;
                    stop();
                    syncClock();
                    persist();
                },
                help() {
                    const c = text();
                    modal(title());
                    const ad = resolveAdapter();
                    if (ad) {
                        const { help, example } = notation(ad);
                        [help, example, c.helpControls, c.twistySolve].forEach(paragraph);
                    }
                    else {
                        [c.helpRules, c.helpControls, c.helpNotation, c.layersHelp, c.directionHelp, n >= 4 ? c.helpLargeSolver : c.helpSolver].forEach(paragraph);
                    }
                },
            };
        });
    }
    Rubik.games = games;
})(Rubik || (Rubik = {}));
registerBundle('cube', Rubik.games);
