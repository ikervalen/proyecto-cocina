/**
 * Layout Engine V6 — "Professional Interior Designer"
 *
 * Design philosophy:
 *  1. EMPTY walls are the MOST VALUABLE — they accept everything (base, columns, wall units)
 *  2. WINDOW walls are SECONDARY — only base modules fit under windows, wall units only outside window zone
 *  3. COLUMNS (fridge, oven) go FIRST — they need full height and constrain the layout
 *  4. HOB goes on non-window walls (needs hood above)
 *  5. SINK under window is a BONUS, not a requirement
 *  6. DISHWASHER always adjacent to sink
 *  7. Fill remaining gaps, then add wall units where height allows
 */

import { CATALOG } from '../data/catalog.js';

// ─── CONSTANTS ───────────────────────────────────────────────────────
const DIAGONAL_THRESHOLD = 15;   // degrees
const MIN_USABLE_LENGTH = 60;    // cm
const MIN_SINK_HOB_DIST = 60;    // cm between sink center and hob center
const CORNER_MODULE_SIZE = 93;   // cm for L-corner reservation
const STANDARD_SILL_HEIGHT = 90; // cm — assumed window sill height
const DOOR_CLEARANCE = 80;       // cm — clearance needed near door opening
const HOB_PREP_SPACE = 40;       // cm — minimum prep space beside hob

// ─── GAMA PROFILES ──────────────────────────────────────────────────
const GAMA_PROFILES = {
    economic: {
        label: 'Económica',
        preferredModules: [60, 45, 40, 30],
        sinkWidth: 60,
        hobWidth: 60,
        includeOvenColumn: false,
        includePantry: false,
        wallUnitHeight: 70,
        moduleStyle: 'doors',
        description: 'Optimizada en coste: módulos estándar con puertas',
    },
    medium: {
        label: 'Media',
        preferredModules: [60, 90, 45, 40, 30],
        sinkWidth: 60,
        hobWidth: 60,
        includeOvenColumn: true,
        includePantry: false,
        wallUnitHeight: 70,
        moduleStyle: 'drawers',
        description: 'Equilibrada: cajones de extracción total y electrodomésticos integrados',
    },
    premium: {
        label: 'Premium',
        preferredModules: [90, 60, 45, 30],
        sinkWidth: 90,
        hobWidth: 60,
        includeOvenColumn: true,
        includePantry: true,
        wallUnitHeight: 90,
        moduleStyle: 'premium',
        description: 'Alta gama: cajones amortiguados, columnas despensero, accesorios integrados',
    },
};

// ─── MAIN EXPORT ─────────────────────────────────────────────────────
export function generateLayouts(roomData, priceRange = 'medium') {
    const gama = GAMA_PROFILES[priceRange] || GAMA_PROFILES.medium;
    const analysis = analyzeRoom(roomData);
    const sequences = findWallSequences(analysis);
    const layouts = [];

    for (const seq of sequences) {
        try {
            const variants = generateVariants(seq, analysis, roomData, gama, priceRange);
            layouts.push(...variants);
        } catch (e) {
            console.warn('[V6] Variant error:', e.message);
        }
    }

    return layouts;
}

// ═══════════════════════════════════════════════════════════════════════
//  STEP 1: ROOM ANALYSIS — Classify every wall by its POTENTIAL
// ═══════════════════════════════════════════════════════════════════════

function analyzeRoom(roomData) {
    const { vertices, openings } = roomData;
    const n = vertices.length;
    const walls = [];

    // Find the door wall (needed for fridge proximity logic)
    let doorWallIndex = -1;

    for (let i = 0; i < n; i++) {
        const v1 = vertices[i];
        const v2 = vertices[(i + 1) % n];
        const dx = v2.x - v1.x;
        const dy = v2.y - v1.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angleRad = Math.atan2(dy, dx);
        const angleDeg = Math.abs(angleRad * 180 / Math.PI);

        // Is this wall axis-aligned (horizontal or vertical)?
        const isHorizontal = angleDeg < DIAGONAL_THRESHOLD || angleDeg > (180 - DIAGONAL_THRESHOLD);
        const isVertical = Math.abs(angleDeg - 90) < DIAGONAL_THRESHOLD || Math.abs(angleDeg + 90) < DIAGONAL_THRESHOLD || Math.abs(angleDeg - 270) < DIAGONAL_THRESHOLD;
        const isAxisAligned = isHorizontal || isVertical;

        // Openings on this wall
        const wallOpenings = openings.filter(o => o.wall === i);
        const hasWindow = wallOpenings.some(o => o.type === 'window');
        const hasDoor = wallOpenings.some(o => o.type === 'door');
        const windowData = wallOpenings.find(o => o.type === 'window');
        const doorData = wallOpenings.find(o => o.type === 'door');

        if (hasDoor) doorWallIndex = i;

        // Door coverage check
        const doorCoverage = wallOpenings
            .filter(o => o.type === 'door')
            .reduce((sum, o) => sum + o.width, 0);
        const doorBlocksWall = doorCoverage > length * 0.5;

        // ─── CLASSIFY BY POTENTIAL ───
        let potential;
        if (!isAxisAligned) {
            potential = 'DIAGONAL';
        } else if (length < MIN_USABLE_LENGTH) {
            potential = 'SHORT';
        } else if (doorBlocksWall) {
            potential = 'BLOCKED';
        } else if (hasDoor && !hasWindow) {
            potential = 'DOOR_WALL';
        } else if (hasWindow && !hasDoor) {
            potential = 'WINDOW_WALL';
        } else if (hasWindow && hasDoor) {
            potential = 'MIXED'; // treat as limited
        } else {
            potential = 'FULL_HEIGHT'; // NO openings = maximum potential
        }

        // Calculate usable segments (avoiding door zones)
        let usableStart = 5; // small clearance at corners
        let usableEnd = Math.round(length) - 5;

        // If there's a door, compute the usable zone AWAY from the door
        if (doorData) {
            const doorStart = doorData.offset;
            const doorEnd = doorData.offset + doorData.width + DOOR_CLEARANCE;
            // Usable zone is the part of the wall NOT blocked by the door
            if (doorStart < length / 2) {
                // Door is on the left side — usable zone is to the right
                usableStart = Math.max(usableStart, Math.round(doorEnd));
            } else {
                // Door is on the right — usable zone is to the left
                usableEnd = Math.min(usableEnd, Math.round(doorStart));
            }
        }

        walls.push({
            index: i,
            start: v1,
            end: v2,
            length: Math.round(length),
            angleDeg,
            angleRad,
            potential,
            openings: wallOpenings,
            hasWindow,
            hasDoor,
            windowData,
            doorData,
            usableStart,
            usableEnd,
            usableLength: Math.max(0, usableEnd - usableStart),
            // For window walls: define the "window zone" (where only base modules fit)
            windowZone: windowData ? {
                start: windowData.offset,
                end: windowData.offset + windowData.width,
                sillHeight: windowData.sillHeight || STANDARD_SILL_HEIGHT,
            } : null,
        });
    }

    return { walls, doorWallIndex, vertices };
}

// ═══════════════════════════════════════════════════════════════════════
//  STEP 2: FIND VALID WALL SEQUENCES (Linear, L, U)
// ═══════════════════════════════════════════════════════════════════════

function findWallSequences(analysis) {
    const { walls } = analysis;
    const n = walls.length;
    const sequences = [];

    const isPlaceable = (w) => ['FULL_HEIGHT', 'WINDOW_WALL', 'DOOR_WALL'].includes(w.potential) && w.usableLength >= 60;

    // Single wall = linear
    for (const w of walls) {
        if (isPlaceable(w) && w.usableLength >= 120) {
            sequences.push({ type: 'linear', walls: [w] });
        }
    }

    // L-shape: two adjacent placeable walls
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (isPlaceable(walls[i]) && isPlaceable(walls[j])) {
            sequences.push({ type: 'l-shape', walls: [walls[i], walls[j]] });
        }
    }

    // U-shape: three adjacent placeable walls
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const k = (i + 2) % n;
        if (isPlaceable(walls[i]) && isPlaceable(walls[j]) && isPlaceable(walls[k])) {
            sequences.push({ type: 'u-shape', walls: [walls[i], walls[j], walls[k]] });
        }
    }

    return sequences;
}

// ═══════════════════════════════════════════════════════════════════════
//  STEP 3: GENERATE DISTINCT VARIANTS
// ═══════════════════════════════════════════════════════════════════════

function generateVariants(sequence, analysis, roomData, gama, priceRange) {
    const variants = [];
    const { walls } = sequence;

    // Strategy A: Fridge on left end, Sink centered or under window
    const a = buildProfessionalLayout(walls, analysis, roomData, gama, priceRange, {
        fridgeSide: 'left',
        label: 'A',
    });
    if (a) variants.push(a);

    // Strategy B: Fridge on right end
    if (walls.length > 1 || walls[0].usableLength >= 240) {
        const b = buildProfessionalLayout(walls, analysis, roomData, gama, priceRange, {
            fridgeSide: 'right',
            label: 'B',
        });
        if (b) variants.push(b);
    }

    // Strategy C: for multi-wall, try fridge on secondary wall
    if (walls.length >= 2) {
        const c = buildProfessionalLayout(walls, analysis, roomData, gama, priceRange, {
            fridgeSide: 'secondary',
            label: 'C',
        });
        if (c) variants.push(c);
    }

    return variants;
}

// ═══════════════════════════════════════════════════════════════════════
//  THE CORE: Professional Layout Builder
//  Thinks like a designer: Columns → Hob → Sink → Fill → Wall Units
// ═══════════════════════════════════════════════════════════════════════

function buildProfessionalLayout(seqWalls, analysis, roomData, gama, priceRange, strategy) {
    const placedModules = [];

    // ─── Sort walls by potential: FULL_HEIGHT first, then WINDOW/DOOR ───
    const sortedByPotential = [...seqWalls].sort((a, b) => {
        const order = { FULL_HEIGHT: 0, DOOR_WALL: 1, WINDOW_WALL: 2, MIXED: 3 };
        return (order[a.potential] ?? 9) - (order[b.potential] ?? 9);
    });

    const primaryWall = sortedByPotential[0]; // Best wall (empty, no openings)
    const windowWall = seqWalls.find(w => w.hasWindow);

    // Track free space per wall
    const spaces = seqWalls.map(w => ({
        wallIndex: w.index,
        start: w.usableStart,
        end: w.usableEnd,
        wall: w,
    }));

    const addModule = (mod) => placedModules.push(mod);

    // Collision check against placed modules and door openings
    const hasCollision = (wallIdx, offset, width) => {
        const space = spaces.find(s => s.wallIndex === wallIdx);
        if (!space) return true;
        if (offset < space.start - 1 || offset + width > space.end + 1) return true;

        for (const m of placedModules) {
            if (m.wall !== wallIdx || m.isWallUnit) continue;
            if (offset < m.offset + m.width && offset + width > m.offset) return true;
        }
        return false;
    };

    // ═══════════════════════════════════════════════════════════════
    //  PHASE 1: CORNER MODULES (only for L/U shapes)
    // ═══════════════════════════════════════════════════════════════
    if (seqWalls.length > 1) {
        for (let k = 0; k < seqWalls.length - 1; k++) {
            const w1 = seqWalls[k];
            const w2 = seqWalls[k + 1];
            const cornerOffset = w1.length - CORNER_MODULE_SIZE;

            addModule({
                type: 'corner', name: 'Esquinero L',
                width: CORNER_MODULE_SIZE, offset: cornerOffset,
                wall: w1.index, icon: '🔲', isCorner: true,
                prices: CATALOG.baseModules.corner_L?.prices || CATALOG.baseModules.large?.prices,
            });

            // Reserve space so nothing overlaps the corner
            const sp1 = spaces.find(s => s.wallIndex === w1.index);
            if (sp1) sp1.end = Math.min(sp1.end, cornerOffset);
            const sp2 = spaces.find(s => s.wallIndex === w2.index);
            if (sp2) sp2.start = Math.max(sp2.start, CORNER_MODULE_SIZE);
        }
    }

    // ═══════════════════════════════════════════════════════════════
    //  PHASE 2: COLUMNS — Fridge near door, then Oven, then Pantry
    //  These go on FULL_HEIGHT walls ONLY, at the ENDS of runs
    // ═══════════════════════════════════════════════════════════════

    // Determine which end is closest to the room entry (door)
    const doorWall = analysis.walls[analysis.doorWallIndex];
    const fridgeOnWall = decideFridgeWall(seqWalls, doorWall, strategy);
    const fridgeSpace = spaces.find(s => s.wallIndex === fridgeOnWall.index);

    let fridgePlaced = false;
    if (fridgeSpace && fridgeOnWall.potential !== 'WINDOW_WALL') {
        const fridgeW = 60;
        // Place fridge at the end closest to door
        let fridgePos;
        if (strategy.fridgeSide === 'right' || strategy.fridgeSide === 'secondary') {
            fridgePos = fridgeSpace.end - fridgeW;
        } else {
            fridgePos = fridgeSpace.start;
        }

        if (!hasCollision(fridgeOnWall.index, fridgePos, fridgeW)) {
            addModule({
                ...CATALOG.columnModules.fridge,
                type: 'fridge', name: 'Col. Frigorífico',
                offset: fridgePos, wall: fridgeOnWall.index,
                icon: '🧊', isColumn: true,
            });
            fridgePlaced = true;
        }
    }

    // Fridge fallback: try any FULL_HEIGHT wall end
    if (!fridgePlaced) {
        for (const w of sortedByPotential) {
            if (w.potential !== 'FULL_HEIGHT') continue;
            const sp = spaces.find(s => s.wallIndex === w.index);
            if (!sp) continue;
            const pos = sp.end - 60;
            if (!hasCollision(w.index, pos, 60)) {
                addModule({
                    ...CATALOG.columnModules.fridge,
                    type: 'fridge', name: 'Col. Frigorífico',
                    offset: pos, wall: w.index,
                    icon: '🧊', isColumn: true,
                });
                fridgePlaced = true;
                break;
            }
        }
    }

    // Oven column (Medium/Premium) — on a FULL_HEIGHT wall, at an end
    if (gama.includeOvenColumn) {
        for (const w of sortedByPotential) {
            if (w.potential !== 'FULL_HEIGHT') continue;
            const sp = spaces.find(s => s.wallIndex === w.index);
            if (!sp) continue;

            // Try the opposite end from the fridge
            const fridgeOnThisWall = placedModules.find(m => m.type === 'fridge' && m.wall === w.index);
            let ovenPos;
            if (fridgeOnThisWall) {
                // Fridge is on this wall — put oven at opposite end
                if (fridgeOnThisWall.offset < w.length / 2) {
                    ovenPos = sp.end - 60;
                } else {
                    ovenPos = sp.start;
                }
            } else {
                ovenPos = sp.start; // Default to start
            }

            if (!hasCollision(w.index, ovenPos, 60)) {
                addModule({
                    ...CATALOG.columnModules.oven,
                    type: 'oven', name: 'Col. Horno',
                    offset: ovenPos, wall: w.index,
                    icon: '♨️', isColumn: true,
                });
                break;
            }
        }
    }

    // Pantry column (Premium only)
    if (gama.includePantry) {
        for (const w of sortedByPotential) {
            if (w.potential !== 'FULL_HEIGHT') continue;
            const gaps = computeGaps(spaces, placedModules, seqWalls);
            const wallGaps = gaps.filter(g => g.wallIndex === w.index && g.length >= 60);
            if (wallGaps.length > 0) {
                const gap = wallGaps[wallGaps.length - 1]; // Take last gap (end position)
                const pos = gap.start + gap.length - 60;
                if (!hasCollision(w.index, pos, 60)) {
                    addModule({
                        type: 'column', name: 'Despensero',
                        width: 60, offset: pos, wall: w.index,
                        icon: '🗄️', isColumn: true,
                        prices: CATALOG.columnModules.oven?.prices,
                    });
                    break;
                }
            }
        }
    }

    // ═══════════════════════════════════════════════════════════════
    //  PHASE 3: HOB — On FULL_HEIGHT wall (needs hood above, NO window)
    //  Centered in the largest available gap with prep space
    // ═══════════════════════════════════════════════════════════════
    let hobPlaced = false;
    const hobW = gama.hobWidth;

    // Prefer FULL_HEIGHT walls for hob (hood needs clear wall above)
    const hobCandidateWalls = seqWalls
        .filter(w => w.potential === 'FULL_HEIGHT')
        .sort((a, b) => b.usableLength - a.usableLength);

    // Fallback: if no FULL_HEIGHT, try any non-window zone
    if (hobCandidateWalls.length === 0) {
        hobCandidateWalls.push(...seqWalls.filter(w => w.potential !== 'DIAGONAL'));
    }

    for (const candidateWall of hobCandidateWalls) {
        if (hobPlaced) break;
        const gaps = computeGaps(spaces, placedModules, seqWalls);
        const wallGaps = gaps
            .filter(g => g.wallIndex === candidateWall.index && g.length >= hobW + HOB_PREP_SPACE * 2)
            .sort((a, b) => b.length - a.length);

        for (const gap of wallGaps) {
            // Center the hob in the gap, leaving prep space on both sides
            let hobPos = Math.round(gap.start + (gap.length - hobW) / 2);

            // Make sure it's NOT under a window
            if (candidateWall.windowZone) {
                const wz = candidateWall.windowZone;
                const hobEnd = hobPos + hobW;
                if (hobPos < wz.end && hobEnd > wz.start) {
                    // Overlaps window — push it outside
                    if (gap.start + hobW <= wz.start) {
                        hobPos = gap.start + HOB_PREP_SPACE;
                    } else if (wz.end + hobW <= gap.start + gap.length) {
                        hobPos = wz.end + HOB_PREP_SPACE;
                    } else {
                        continue; // Can't fit without overlapping window
                    }
                }
            }

            if (!hasCollision(candidateWall.index, hobPos, hobW)) {
                addModule({
                    type: 'hob', name: 'Placa/Encimera',
                    width: hobW, offset: hobPos,
                    wall: candidateWall.index, icon: '🔥',
                    prices: CATALOG.appliances?.hob?.prices || CATALOG.baseModules.standard.prices,
                });
                hobPlaced = true;
                break;
            }
        }
    }

    // ═══════════════════════════════════════════════════════════════
    //  PHASE 4: SINK — Under window if available, otherwise on best gap
    //  Window is a BONUS, not a requirement
    // ═══════════════════════════════════════════════════════════════
    let sinkPlaced = false;
    let sinkWall = -1;
    let sinkOffset = 0;
    const sinkW = gama.sinkWidth;

    // Option A: Under window (if window sill allows base module: sill ≥ 85cm)
    if (windowWall && windowWall.windowZone) {
        const wz = windowWall.windowZone;
        const baseModuleHeight = 85; // Standard base module height in cm

        if (wz.sillHeight >= baseModuleHeight) {
            // Window sill is high enough for a base module underneath
            const idealPos = Math.round(wz.start + (wz.end - wz.start - sinkW) / 2);

            if (idealPos >= 0 && !hasCollision(windowWall.index, idealPos, sinkW)) {
                addModule({
                    type: 'sink', name: `Fregadero ${sinkW}`,
                    width: sinkW, offset: idealPos,
                    wall: windowWall.index, icon: '🚰',
                    underWindow: true,
                    prices: CATALOG.baseModules.standard.prices,
                });
                sinkPlaced = true;
                sinkWall = windowWall.index;
                sinkOffset = idealPos;
            }
        }
    }

    // Option B: Place sink on the largest available gap (prefer non-fridge wall)
    if (!sinkPlaced) {
        const allGaps = computeGaps(spaces, placedModules, seqWalls);
        // Sort by gap size descending
        allGaps.sort((a, b) => b.length - a.length);

        for (const gap of allGaps) {
            if (gap.length < sinkW) continue;

            const wall = seqWalls.find(w => w.index === gap.wallIndex);
            if (!wall) continue;

            // Center sink in the gap
            let sinkPos = Math.round(gap.start + (gap.length - sinkW) / 2);

            // Check minimum distance from hob
            const hobOnSameWall = placedModules.find(m => m.type === 'hob' && m.wall === gap.wallIndex);
            if (hobOnSameWall) {
                const sinkCenter = sinkPos + sinkW / 2;
                const hobCenter = hobOnSameWall.offset + hobOnSameWall.width / 2;
                if (Math.abs(sinkCenter - hobCenter) < MIN_SINK_HOB_DIST) {
                    // Push sink to opposite side of gap from hob
                    if (hobCenter < gap.start + gap.length / 2) {
                        sinkPos = gap.start + gap.length - sinkW;
                    } else {
                        sinkPos = gap.start;
                    }
                    sinkPos = Math.round(sinkPos);
                }
            }

            if (!hasCollision(gap.wallIndex, sinkPos, sinkW)) {
                addModule({
                    type: 'sink', name: `Fregadero ${sinkW}`,
                    width: sinkW, offset: sinkPos,
                    wall: gap.wallIndex, icon: '🚰',
                    underWindow: false,
                    prices: CATALOG.baseModules.standard.prices,
                });
                sinkPlaced = true;
                sinkWall = gap.wallIndex;
                sinkOffset = sinkPos;
                break;
            }
        }
    }

    // ═══════════════════════════════════════════════════════════════
    //  PHASE 5: DISHWASHER — Always adjacent to sink
    // ═══════════════════════════════════════════════════════════════
    if (sinkPlaced) {
        const dwW = 60;
        const rightPos = sinkOffset + sinkW;
        const leftPos = sinkOffset - dwW;

        if (!hasCollision(sinkWall, rightPos, dwW)) {
            addModule({
                type: 'dishwasher', name: 'Lavavajillas 60',
                width: dwW, offset: rightPos,
                wall: sinkWall, icon: '🫧',
                prices: CATALOG.baseModules.standard.prices,
            });
        } else if (!hasCollision(sinkWall, leftPos, dwW)) {
            addModule({
                type: 'dishwasher', name: 'Lavavajillas 60',
                width: dwW, offset: leftPos,
                wall: sinkWall, icon: '🫧',
                prices: CATALOG.baseModules.standard.prices,
            });
        }
    }

    // ═══════════════════════════════════════════════════════════════
    //  PHASE 6: FILL REMAINING GAPS with base modules
    // ═══════════════════════════════════════════════════════════════
    const fillGaps = computeGaps(spaces, placedModules, seqWalls);

    for (const gap of fillGaps) {
        let remaining = gap.length;
        let pos = gap.start;

        while (remaining >= 1) {
            let width = chooseBestModule(remaining, gama.preferredModules);
            if (width <= 0) break;

            if (width < 15) {
                // Tiny filler strip
                addModule({
                    type: 'filler', name: `Regleta ${Math.round(width)}cm`,
                    width: Math.round(width), offset: Math.round(pos),
                    wall: gap.wallIndex, icon: '📏',
                    prices: CATALOG.hardware?.filler?.prices,
                });
            } else if (width < 30) {
                // Small filler panel
                addModule({
                    type: 'filler', name: `Regleta ${Math.round(width)}cm`,
                    width: Math.round(width), offset: Math.round(pos),
                    wall: gap.wallIndex, icon: '📏',
                    prices: CATALOG.hardware?.filler?.prices,
                });
            } else {
                // Standard base module (door or drawer depending on gama)
                const mod = catalogModuleForWidth(width, gama);
                addModule({
                    ...mod,
                    type: 'base',
                    offset: Math.round(pos),
                    wall: gap.wallIndex,
                });
            }

            pos += width;
            remaining -= width;
        }
    }

    // Sort modules by wall index then offset
    placedModules.sort((a, b) => a.wall === b.wall ? a.offset - b.offset : a.wall - b.wall);

    // ═══════════════════════════════════════════════════════════════
    //  PHASE 7: WALL UNITS — Only where ceiling height allows
    //  - NO wall units in window zone
    //  - Hood ALWAYS above hob
    //  - Skip columns (fridge, oven, pantry) — they're full height
    // ═══════════════════════════════════════════════════════════════
    const wallUnits = [];

    for (const m of placedModules) {
        if (m.isWallUnit || m.isCorner || m.isColumn) continue;
        if (m.type === 'filler' || m.type === 'fridge' || m.type === 'oven' || m.type === 'column') continue;

        const wall = seqWalls.find(w => w.index === m.wall) || analysis.walls[m.wall];
        if (!wall) continue;

        // Check: is this module under a window?
        const underWindow = wall.windowZone &&
            m.offset < wall.windowZone.end && m.offset + m.width > wall.windowZone.start;

        if (underWindow) continue; // NO wall unit under window

        let unit;
        if (m.type === 'hob') {
            // Hood above hob
            unit = {
                type: 'wall', name: 'Campana', icon: '🌬️',
                width: m.width, offset: m.offset, wall: m.wall,
                height: gama.wallUnitHeight, isWallUnit: true,
                prices: CATALOG.appliances?.hood?.prices || CATALOG.wallModules?.standard?.prices,
            };
        } else if (m.type === 'sink' && m.underWindow) {
            continue; // Sink under window = no wall unit above
        } else {
            // Standard wall unit
            let proto = CATALOG.wallModules?.standard;
            if (m.width <= 40) proto = CATALOG.wallModules?.small || proto;
            else if (m.width >= 80) proto = CATALOG.wallModules?.large || proto;

            unit = {
                ...proto,
                type: 'wall', name: `Alto ${m.width}`,
                width: m.width, offset: m.offset, wall: m.wall,
                height: gama.wallUnitHeight, isWallUnit: true, icon: '📦',
            };
        }

        if (unit) wallUnits.push(unit);
    }

    placedModules.push(...wallUnits);

    // ═══════════════════════════════════════════════════════════════
    //  BUILD RESULT
    // ═══════════════════════════════════════════════════════════════
    const totalBaseLength = placedModules
        .filter(m => !m.isWallUnit && m.type !== 'filler' && m.type !== 'panel')
        .reduce((s, m) => s + (m.width || 0), 0);

    if (totalBaseLength < 60) return null;

    const layoutType = seqWalls.length === 1 ? 'linear' : seqWalls.length === 2 ? 'l-shape' : 'u-shape';
    const typeNames = { linear: 'Diseño Lineal', 'l-shape': 'Diseño en L', 'u-shape': 'Diseño en U' };
    const typeEmojis = { linear: '📏', 'l-shape': '📐', 'u-shape': '🔲' };
    const gamaEmojis = { economic: '🏷️', medium: '⭐', premium: '👑' };

    return {
        type: layoutType,
        name: `${typeNames[layoutType]} ${strategy.label}`,
        emoji: typeEmojis[layoutType],
        gamaEmoji: gamaEmojis[priceRange] || '⭐',
        description: `${gama.description}. Distribución ${typeNames[layoutType].toLowerCase()}, variante ${strategy.label}.`,
        priceRange,
        usedWalls: seqWalls.map(w => w.index),
        modules: placedModules,
        totalBaseLength,
    };
}

// ═══════════════════════════════════════════════════════════════════════
//  HELPER: Decide which wall gets the fridge
// ═══════════════════════════════════════════════════════════════════════

function decideFridgeWall(seqWalls, doorWall, strategy) {
    // If we know where the door is, fridge should be on the closest wall to the door
    if (doorWall && strategy.fridgeSide !== 'secondary') {
        // Find the sequence wall closest to the door wall
        let bestWall = seqWalls[0];
        let bestDist = Infinity;

        for (const w of seqWalls) {
            if (w.potential !== 'FULL_HEIGHT') continue; // Fridge needs full height
            const dist = Math.abs(w.index - doorWall.index);
            const wrapDist = Math.min(dist, seqWalls.length - dist);
            if (wrapDist < bestDist) {
                bestDist = wrapDist;
                bestWall = w;
            }
        }
        return bestWall;
    }

    // Strategy-based fallback
    if (strategy.fridgeSide === 'right') return seqWalls[seqWalls.length - 1];
    if (strategy.fridgeSide === 'secondary' && seqWalls.length > 1) return seqWalls[1];
    return seqWalls[0];
}

// ═══════════════════════════════════════════════════════════════════════
//  HELPER: Compute available gaps on all walls
// ═══════════════════════════════════════════════════════════════════════

function computeGaps(spaces, placed, seqWalls) {
    const gaps = [];

    for (const space of spaces) {
        const wallIdx = space.wallIndex;
        const obstacles = placed
            .filter(m => m.wall === wallIdx && !m.isWallUnit)
            .map(m => ({ s: m.offset, e: m.offset + m.width }));

        // Also block door openings
        const wall = seqWalls.find(w => w.index === wallIdx);
        if (wall) {
            for (const op of wall.openings || []) {
                if (op.type === 'door') {
                    obstacles.push({ s: op.offset, e: op.offset + op.width + DOOR_CLEARANCE });
                }
            }
        }

        obstacles.sort((a, b) => a.s - b.s);

        let cursor = space.start;
        for (const ob of obstacles) {
            if (ob.s > cursor + 1) {
                gaps.push({ wallIndex: wallIdx, start: Math.round(cursor), length: Math.round(ob.s - cursor) });
            }
            cursor = Math.max(cursor, ob.e);
        }
        if (space.end > cursor + 1) {
            gaps.push({ wallIndex: wallIdx, start: Math.round(cursor), length: Math.round(space.end - cursor) });
        }
    }

    return gaps;
}

// ═══════════════════════════════════════════════════════════════════════
//  HELPER: Choose best module width from catalog
// ═══════════════════════════════════════════════════════════════════════

function chooseBestModule(remaining, preferredModules) {
    for (const size of preferredModules) {
        if (remaining >= size) {
            const leftover = remaining - size;
            if (leftover < 1 || leftover >= 15 || leftover >= 30) return size;
        }
    }
    // Fallback sizes
    for (const size of [60, 45, 40, 30, 15]) {
        if (remaining >= size) return size;
    }
    return remaining; // Whatever is left becomes a filler
}

function catalogModuleForWidth(width, gama) {
    const isDrawer = gama.moduleStyle === 'drawers' || gama.moduleStyle === 'premium';
    const suffix = isDrawer ? ' cajones' : '';

    const moduleMap = {
        90: CATALOG.baseModules.large_90 || CATALOG.baseModules.large,
        80: CATALOG.baseModules.large,
        60: CATALOG.baseModules.standard,
        45: CATALOG.baseModules.medium,
        40: CATALOG.baseModules.small,
        30: CATALOG.baseModules.micro,
    };

    const base = moduleMap[width] || CATALOG.baseModules.standard;
    return {
        ...base,
        width,
        name: `${isDrawer ? 'Cajones' : 'Módulo'} ${width}${suffix}`,
        icon: isDrawer ? '🗃️' : '🗄️',
    };
}
