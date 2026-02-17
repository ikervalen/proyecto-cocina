/**
 * Budget — Motor de precios "Interiorista"
 * Calcula costes granulares: mueble + herrajes + complementos + servicios
 */

import { CATALOG, getRecommendedCountertop, getRecommendedSink, getRecommendedFaucet } from '../data/catalog.js';
import { getMarketPrice, getSearchUrl } from './market-pricing.js';

/**
 * Calcula el presupuesto completo para una distribución en las tres gamas
 */
export function calculateBudgets(layout, measurements) {
    const ranges = ['economic', 'medium', 'premium'];
    return ranges.map(range => calculateBudget(layout, measurements, range));
}

/**
 * Calcula el presupuesto detallado para una gama específica
 */
function calculateBudget(layout, measurements, priceRange) {
    const breakdown = {
        priceRange,
        label: rangeLabel(priceRange),
        emoji: rangeEmoji(priceRange),
        description: CATALOG.finishDescriptions[priceRange].description,
        features: CATALOG.finishDescriptions[priceRange].features,
        categories: [],
    };

    // 1. MOBILIARIO (Muebles + Regletas + Costados)
    let furnitureCost = 0;
    let panelCount = 0;
    let fillerCount = 0;
    let baseModulesCount = 0;
    let wallModulesCount = 0;
    let columnModulesCount = 0;
    let totalBaseWidth = 0; // Para zócalo

    // Ensure modules exists
    const modules = layout.modules || [];

    for (const mod of modules) {
        // --- PRECIO BASE DEL MÓDULO ---
        if (mod.type === 'filler') {
            furnitureCost += CATALOG.hardware.filler.prices[priceRange];
            fillerCount++;
            totalBaseWidth += mod.width;
        } else {
            // Precio del casco + puerta
            let modPrice = 0;
            if (mod.type === 'base' || mod.type === 'sink' || mod.type === 'hob' || mod.type === 'dishwasher') {
                if (mod.width >= 90) modPrice = CATALOG.baseModules.corner.prices[priceRange];
                else if (mod.width >= 80) modPrice = CATALOG.baseModules.large.prices[priceRange];
                else if (mod.width >= 60) modPrice = CATALOG.baseModules.standard.prices[priceRange];
                else modPrice = CATALOG.baseModules.small.prices[priceRange]; // Fallback
                baseModulesCount++;
                totalBaseWidth += mod.width;
            } else if (mod.type === 'tall' || mod.isColumn) {
                if (mod.type === 'fridge') modPrice = CATALOG.columnModules.fridge.prices[priceRange];
                else modPrice = CATALOG.columnModules.oven.prices[priceRange];
                columnModulesCount++;
                totalBaseWidth += mod.width;
            } else if (mod.type === 'wall') {
                if (mod.width >= 80) modPrice = CATALOG.wallModules.large.prices[priceRange];
                else if (mod.width >= 60) modPrice = CATALOG.wallModules.standard.prices[priceRange];
                else modPrice = CATALOG.wallModules.small.prices[priceRange];
                wallModulesCount++;
            }
            furnitureCost += modPrice;
        }

        // --- COSTADOS VISTOS ---
        if (mod.hasLeftPanel) {
            furnitureCost += CATALOG.hardware.sidePanel.prices[priceRange];
            panelCount++;
        }
        if (mod.hasRightPanel) {
            furnitureCost += CATALOG.hardware.sidePanel.prices[priceRange];
            panelCount++;
        }
    }

    // Módulos altos estimados (si no están en layout, asumimos 1 por cada base libre)
    const estimatedWallModules = modules.filter(m =>
        m.type === 'base' && !m.underWindow && !m.isColumn && m.type !== 'filler'
    ).length;

    if (estimatedWallModules > 0) {
        const wallUnitCost = CATALOG.wallModules.standard.prices[priceRange];
        furnitureCost += estimatedWallModules * wallUnitCost;
        // Colgadores
        furnitureCost += estimatedWallModules * CATALOG.hardware.hanger.prices[priceRange];
    }

    breakdown.categories.push({
        name: 'Mobiliario y Paneles',
        cost: furnitureCost,
        detail: `${baseModulesCount} bajos, ${columnModulesCount} columnas, ${estimatedWallModules} altos. Incluye ${panelCount} costados vistos y ${fillerCount} regletas de ajuste.`,
    });

    // 2. EQUIPAMIENTO TÉCNICO (Patas, Zócalos)
    let techCost = 0;

    // Zócalo (perímetro base)
    const plinthMeters = Math.ceil(totalBaseWidth / 100);
    const plinthCost = plinthMeters * CATALOG.hardware.plinth.prices[priceRange];
    techCost += plinthCost;

    // Patas (4 por módulo bajo/columna)
    const legSets = baseModulesCount + columnModulesCount;
    const legsCost = legSets * CATALOG.hardware.legs.prices[priceRange];
    techCost += legsCost;

    breakdown.categories.push({
        name: 'Equipamiento técnico',
        cost: techCost,
        detail: `Patas regulables (${legSets} juegos) y ${plinthMeters}m de zócalo.`,
    });

    // 3. ENCIMERA Y SERVICIOS
    let worktopCost = 0;
    const worktopType = getRecommendedCountertop(priceRange);
    const linearMeters = totalBaseWidth / 100; // Aprox
    worktopCost += Math.round(linearMeters * worktopType.pricePerMeter[priceRange]);

    // Cortes (huecos)
    const cuts = modules.filter(m => m.type === 'sink' || m.type === 'hob').length;
    worktopCost += cuts * CATALOG.services.worktopCut.prices[priceRange];

    // Canteado (aprox 2 extremos + frontal)
    worktopCost += CATALOG.services.worktopEdging.prices[priceRange];

    breakdown.categories.push({
        name: `Encimera ${worktopType.material}`,
        cost: worktopCost,
        detail: `Incluye ${cuts} encastes para electrodomésticos y canteado.`,
    });

    // 4. ELECTRODOMÉSTICOS
    let applianceCost = 0;
    const appLinks = [];

    // Helper to add appliance
    const addApp = (type, variant) => {
        const p = CATALOG.appliances[type].prices[priceRange];
        applianceCost += p;
        const name = CATALOG.appliances[type].variants[priceRange];
        const url = getSearchUrl(name, priceRange);
        appLinks.push(`<a href="${url}" target="_blank" class="app-link" title="Ver precio en Google Shopping">${name} ↗</a>`);
        return p;
    };

    if (modules.some(m => m.type === 'hob')) addApp('hob');
    if (modules.some(m => m.isColumn && m.type === 'oven')) addApp('oven');
    if (modules.some(m => m.type === 'fridge')) addApp('fridge');
    if (modules.some(m => m.type === 'dishwasher')) addApp('dishwasher');
    // Siempre campana
    addApp('hood');

    breakdown.categories.push({
        name: 'Electrodomésticos',
        cost: applianceCost,
        detail: appLinks.join('<br>'),
        isHtml: true,
        searchQuery: '' // Not used but keeps consistency
    });

    // 5. FONTANERÍA
    const sink = getRecommendedSink(80, priceRange);
    const faucet = getRecommendedFaucet(priceRange);
    breakdown.categories.push({
        name: 'Pack de aguas',
        cost: sink.prices[priceRange] + faucet.prices[priceRange],
        detail: `${sink.name} + ${faucet.name}`,
    });

    // 6. SERVICIOS PRO (Transporte + Montaje)
    const transport = CATALOG.services.transport.prices[priceRange];
    const assembly = CATALOG.services.assembly.prices[priceRange];
    breakdown.categories.push({
        name: 'Logística y Montaje',
        cost: transport + assembly,
        detail: 'Transporte, subida, instalación completa y retirada de embalajes.',
    });

    // TOTALES
    const subtotal = breakdown.categories.reduce((s, c) => s + c.cost, 0);
    const iva = Math.round(subtotal * 0.21);

    breakdown.subtotal = subtotal;
    breakdown.iva = iva;
    breakdown.total = subtotal + iva;

    // MARKET COMPARISON
    // We assume market price is +15-25% higher than our optimized direct factory price
    const margin = priceRange === 'economic' ? 1.15 : priceRange === 'medium' ? 1.20 : 1.25;
    const marketPrice = Math.round(breakdown.total * margin);

    breakdown.marketComparison = {
        marketPrice,
        saving: marketPrice - breakdown.total,
        percent: Math.round((margin - 1) * 100)
    };

    return breakdown;
}

/**
 * Generate budget data formatted for UI
 */
export function generateBudget(layout, roomData) {
    const budgets = calculateBudgets(layout, roomData);
    const barColors = {
        economic: 'linear-gradient(90deg, #22c55e, #16a34a)',
        medium: 'linear-gradient(90deg, #6366f1, #818cf8)',
        premium: 'linear-gradient(90deg, #ef4444, #f97316)',
    };

    return {
        ranges: budgets.map(b => ({
            name: b.label,
            emoji: b.emoji,
            description: b.description,
            features: b.features,
            barColor: barColors[b.priceRange] || barColors.medium,
            recommended: b.priceRange === 'medium',
            totalIVA: b.total,
            marketComparison: b.marketComparison,
            lines: b.categories.map(c => ({
                label: c.name,
                value: c.cost,
                detail: c.detail, // HTML or text
                isHtml: c.isHtml
            })),
        })),
    };
}

function rangeLabel(range) {
    const map = { economic: 'Gama Económica', medium: 'Gama Media', premium: 'Gama Premium' };
    return map[range] || range;
}

function rangeEmoji(range) {
    const map = { economic: '🏷️', medium: '⭐', premium: '👑' };
    return map[range] || '✨';
}
