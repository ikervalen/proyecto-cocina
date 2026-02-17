/**
 * Market Intelligence Engine
 * Provides reference market prices and search links for comparison.
 * Data based on Q1 2026 market analysis (Spain).
 */

const MARKET_DATA = {
    // Furniture (Base 60cm with door and hinges, average across IKEA/Leroy/DIY)
    furniture: {
        economic: 45,  // Basic kit white melamine
        medium: 85,    // Standard color/texture
        premium: 140,  // High gloss/lacquer + soft close
    },
    // Worktops (Per linear meter, depth 60cm)
    worktop: {
        laminate: { economic: 25, medium: 45, premium: 80 },
        wood: { economic: 60, medium: 120, premium: 180 },
        stone: { economic: 250, medium: 380, premium: 550 }, // Porcelain/Quartz 
    },
    // Appliances (Average market price for decent brands like Balay/Bosch/Tekka)
    appliances: {
        hob: { economic: 200, medium: 350, premium: 700 }, // Induction
        oven: { economic: 250, medium: 400, premium: 800 },
        fridge: { economic: 400, medium: 750, premium: 1400 },
        hood: { economic: 100, medium: 250, premium: 600 },
        dishwasher: { economic: 300, medium: 500, premium: 900 },
        microwave: { economic: 80, medium: 180, premium: 400 },
    },
    // Services
    assembly: { rate: 0.15 }, // 15% of furniture value
};

export const MARKET_URLS = {
    googleShopping: "https://www.google.com/search?tbm=shop&q=",
};

/**
 * Returns estimated market price for a category and quality
 */
export function getMarketPrice(category, subcategory, quality) {
    // Normalize quality
    const q = quality === 'economic' ? 'economic' : quality === 'premium' ? 'premium' : 'medium';

    if (category === 'furniture') {
        return MARKET_DATA.furniture[q];
    }
    if (category === 'worktop') {
        // Assume laminate for eco, stone for premium
        const material = subcategory || (q === 'premium' ? 'stone' : 'laminate');
        return MARKET_DATA.worktop[material]?.[q] || 50;
    }
    if (category === 'appliance') {
        return MARKET_DATA.appliances[subcategory]?.[q] || 300;
    }
    return 0;
}

/**
 * Generates a Google Shopping search URL for a specific item
 */
export function getSearchUrl(itemType, quality) {
    const qMap = {
        economic: 'barato',
        medium: 'calidad precio',
        premium: 'gama alta',
    };

    const terms = {
        hob: 'placa inducción',
        oven: 'horno multifunción',
        fridge: 'frigorífico combi',
        hood: 'campana extractora',
        dishwasher: 'lavavajillas integrable',
        sink: 'fregadero cocina',
        tap: 'grifo cocina extraible',
    };

    const term = terms[itemType] || itemType;
    const query = `${term} cocina ${qMap[quality] || ''} oferta`;
    return `${MARKET_URLS.googleShopping}${encodeURIComponent(query)}`;
}

/**
 * Compares our budget total with estimated market average
 * Returns { difference, percentage, isCheaper }
 */
export function compareWithMarket(ourTotal, quality, items) {
    let marketTotal = 0;

    // Furniture estimation
    marketTotal += (items.modules || 10) * MARKET_DATA.furniture[quality];

    // Worktop
    marketTotal += (items.linearMeters || 3) * getMarketPrice('worktop', null, quality);

    // Appliances
    if (items.appliances) {
        items.appliances.forEach(app => {
            marketTotal += getMarketPrice('appliance', app, quality);
        });
    }

    // Services
    marketTotal += marketTotal * MARKET_DATA.assembly.rate;

    const diff = marketTotal - ourTotal;
    const percentage = Math.round((diff / marketTotal) * 100);

    return {
        marketTotal,
        diff,
        percentage,
        isCheaper: ourTotal < marketTotal
    };
}
