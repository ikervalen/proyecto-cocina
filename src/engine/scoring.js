/**
 * Scoring V3 — Architect-aware layout scoring
 * Evaluates layouts based on real kitchen design principles.
 */

const WEIGHTS = { ergonomy: 0.30, storage: 0.25, price: 0.25, aesthetics: 0.20 };

/**
 * Score a layout and return detailed scores
 */
function scoreLayout(layout, roomData) {
    const ergo = scoreErgonomy(layout, roomData);
    const storage = scoreStorage(layout, roomData);
    const price = scorePriceEfficiency(layout, roomData);
    const aesthetics = scoreAesthetics(layout, roomData);

    const total = Math.round(
        ergo * WEIGHTS.ergonomy +
        storage * WEIGHTS.storage +
        price * WEIGHTS.price +
        aesthetics * WEIGHTS.aesthetics
    );

    return { total, ergonomy: ergo, storage, price, aesthetics };
}

function scoreErgonomy(layout, roomData) {
    let score = 30;
    const mods = layout.modules;
    const walls = roomData.walls;

    // ─── Work Triangle ───
    const sink = mods.find(m => m.type === 'sink');
    const hob = mods.find(m => m.type === 'hob');
    const fridge = mods.find(m => m.type === 'fridge');

    const getPos = (mod) => {
        const wall = walls[mod.wall];
        if (!wall) return { x: 0, y: 0 };
        const dx = wall.end.x - wall.start.x;
        const dy = wall.end.y - wall.start.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const t = (mod.offset + mod.width / 2) / len;
        return { x: wall.start.x + dx * t, y: wall.start.y + dy * t };
    };

    if (sink && hob && fridge) {
        const pSink = getPos(sink), pHob = getPos(hob), pFridge = getPos(fridge);
        const dist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
        const perimeter = dist(pSink, pHob) + dist(pHob, pFridge) + dist(pFridge, pSink);

        // Ideal: 400-600cm
        if (perimeter >= 400 && perimeter <= 600) score += 30;
        else if (perimeter >= 300 && perimeter <= 700) score += 15;
        else if (perimeter >= 200) score += 5;
    } else if (sink && hob) {
        score += 10; // At least wet and hot zones exist
    }

    // ─── Sink under window bonus ───
    if (sink && sink.underWindow) score += 15;

    // ─── Dishwasher adjacent to sink ───
    const dw = mods.find(m => m.type === 'dishwasher');
    if (sink && dw && dw.wall === sink.wall) {
        const adjacent = Math.abs(dw.offset - (sink.offset + sink.width)) < 5 ||
            Math.abs(sink.offset - (dw.offset + dw.width)) < 5;
        if (adjacent) score += 10;
    }

    // ─── Prep space between sink and hob ───
    if (sink && hob && sink.wall === hob.wall) {
        const gap = Math.abs(hob.offset - (sink.offset + sink.width));
        if (gap >= 40 && gap <= 100) score += 10;
        else if (gap >= 20) score += 5;
    }

    // ─── Penalty: hob too close to sink (<40cm) ───
    if (sink && hob && sink.wall === hob.wall) {
        const sinkCenter = sink.offset + sink.width / 2;
        const hobCenter = hob.offset + hob.width / 2;
        const dist = Math.abs(sinkCenter - hobCenter);
        if (dist < 60) score -= 15;
    }

    return Math.max(0, Math.min(100, score));
}

function scoreStorage(layout, roomData) {
    let score = 30;
    const mods = layout.modules;

    // Base modules count
    const baseMods = mods.filter(m => m.type === 'base');
    score += Math.min(25, baseMods.length * 6);

    // Wall units count
    const wallUnits = mods.filter(m => m.isWallUnit || m.type === 'wall');
    score += Math.min(15, wallUnits.length * 4);

    // Column units (oven, pantry, fridge)
    const columns = mods.filter(m => m.isColumn);
    score += Math.min(15, columns.length * 7);

    // Total base coverage
    const totalBase = baseMods.reduce((s, m) => s + m.width, 0);
    if (totalBase >= 300) score += 10;
    else if (totalBase >= 200) score += 5;

    // Multi-wall coverage
    const usedWalls = new Set(mods.map(m => m.wall));
    score += usedWalls.size * 3;

    return Math.min(100, score);
}

function scorePriceEfficiency(layout, roomData) {
    let score = 50;
    const mods = layout.modules.filter(m => !m.isWallUnit);

    // Fewer modules = cheaper
    if (mods.length <= 5) score += 25;
    else if (mods.length <= 7) score += 15;
    else if (mods.length <= 10) score += 5;

    // Linear is cheapest
    if (layout.type === 'linear') score += 15;
    else if (layout.type === 'l-shape') score += 5;

    // Fewer columns = cheaper
    const columns = mods.filter(m => m.isColumn);
    if (columns.length <= 1) score += 10;

    return Math.min(100, score);
}

function scoreAesthetics(layout, roomData) {
    let score = 40;

    // Sink under window is beautiful
    const sink = layout.modules.find(m => m.type === 'sink');
    if (sink && sink.underWindow) score += 20;

    // Symmetry bonus for U/galley
    if (layout.type === 'u-shape') score += 15;
    if (layout.type === 'l-shape') score += 10;

    // Fewer fillers = cleaner look
    const fillers = layout.modules.filter(m => m.type === 'filler');
    if (fillers.length === 0) score += 15;
    else if (fillers.length <= 2) score += 5;

    // Bonus for consistent module widths
    const bases = layout.modules.filter(m => m.type === 'base');
    const widths = bases.map(m => m.width);
    const uniqueWidths = new Set(widths);
    if (uniqueWidths.size <= 2) score += 10;
    else if (uniqueWidths.size <= 3) score += 5;

    return Math.min(100, score);
}

/**
 * Rank layouts and return top N
 */
export function rankLayouts(layouts, roomData, topN = 4) {
    const scored = layouts.map(layout => ({
        ...layout,
        scores: scoreLayout(layout, roomData),
    }));

    scored.sort((a, b) => b.scores.total - a.scores.total);

    return scored.slice(0, topN);
}
