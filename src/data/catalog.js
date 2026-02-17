/**
 * Catálogo de muebles de cocina y electrodomésticos
 * Tres gamas de precio: económica, media, premium
 * Precios referenciados al mercado español 2024-2025
 */

export const CATALOG = {
  // ============ MÓDULOS BASE (bajo encimera) ============
  baseModules: {
    micro: {
      name: 'Módulo base 30cm',
      width: 30,
      depth: 60,
      height: 85,
      type: 'base',
      icon: '🗄️',
      prices: { economic: 55, medium: 110, premium: 220 },
    },
    small: {
      name: 'Módulo base 40cm',
      width: 40,
      depth: 60,
      height: 85,
      type: 'base',
      icon: '🗄️',
      prices: { economic: 65, medium: 140, premium: 280 },
    },
    medium: {
      name: 'Módulo base 45cm',
      width: 45,
      depth: 60,
      height: 85,
      type: 'base',
      icon: '🗄️',
      prices: { economic: 70, medium: 155, premium: 310 },
    },
    standard: {
      name: 'Módulo base 60cm',
      width: 60,
      depth: 60,
      height: 85,
      type: 'base',
      icon: '🗄️',
      prices: { economic: 89, medium: 185, premium: 380 },
    },
    large: {
      name: 'Módulo base 80cm',
      width: 80,
      depth: 60,
      height: 85,
      type: 'base',
      icon: '🗄️',
      prices: { economic: 110, medium: 230, premium: 460 },
    },
    large_90: {
      name: 'Módulo base 90cm',
      width: 90,
      depth: 60,
      height: 85,
      type: 'base',
      icon: '🗄️',
      prices: { economic: 125, medium: 260, premium: 520 },
    },
    corner: {
      name: 'Rincón Ciego 110cm',
      width: 110, // Occupies 110 on one wall, enables connection on other
      depth: 60,
      height: 85,
      type: 'base',
      isCorner: true,
      icon: '📐',
      prices: { economic: 140, medium: 320, premium: 600 },
    },
    corner_L: {
      name: 'Rincón L 93x93cm',
      width: 93,
      depth: 93,
      height: 85,
      type: 'base',
      isCorner: true,
      icon: '🔲',
      prices: { economic: 180, medium: 450, premium: 850 },
    },
    drawer: {
      name: 'Módulo cajones 60cm',
      width: 60,
      depth: 60,
      height: 85,
      type: 'base',
      icon: '🗃️',
      prices: { economic: 120, medium: 260, premium: 520 },
    },
    drawer_90: {
      name: 'Módulo cajones 90cm',
      width: 90,
      depth: 60,
      height: 85,
      type: 'base',
      icon: '🗃️',
      prices: { economic: 160, medium: 340, premium: 680 },
    },
  },

  // ============ MÓDULOS ALTOS (pared) ============
  wallModules: {
    small: {
      name: 'Módulo alto 40cm',
      width: 40,
      depth: 35,
      height: 70,
      type: 'wall',
      icon: '📦',
      prices: { economic: 45, medium: 95, premium: 200 },
    },
    standard: {
      name: 'Módulo alto 60cm',
      width: 60,
      depth: 35,
      height: 70,
      type: 'wall',
      icon: '📦',
      prices: { economic: 59, medium: 125, premium: 260 },
    },
    large: {
      name: 'Módulo alto 80cm',
      width: 80,
      depth: 35,
      height: 70,
      type: 'wall',
      icon: '📦',
      prices: { economic: 75, medium: 155, premium: 320 },
    },
  },

  // ============ MÓDULOS COLUMNA ============
  columnModules: {
    oven: {
      name: 'Columna horno 60cm',
      width: 60,
      depth: 60,
      height: 220,
      type: 'column',
      icon: '🏗️',
      prices: { economic: 180, medium: 380, premium: 720 },
    },
    fridge: {
      name: 'Columna frigorífico 60cm',
      width: 60,
      depth: 60,
      height: 220,
      type: 'column',
      icon: '🏗️',
      prices: { economic: 160, medium: 340, premium: 650 },
    },
  },

  // ============ ENCIMERA ============
  countertops: {
    laminate: {
      name: 'Encimera laminada',
      pricePerMeter: { economic: 45, medium: 80, premium: 120 },
      material: 'Laminado HPL',
      icon: '🪵',
    },
    quartz: {
      name: 'Encimera de cuarzo',
      pricePerMeter: { economic: 120, medium: 200, premium: 350 },
      material: 'Cuarzo compacto',
      icon: '💎',
    },
    granite: {
      name: 'Encimera de granito',
      pricePerMeter: { economic: 100, medium: 180, premium: 320 },
      material: 'Granito natural',
      icon: '🪨',
    },
  },

  // ============ ELECTRODOMÉSTICOS ============
  appliances: {
    hob: {
      name: 'Placa de cocción',
      width: 60,
      depth: 52,
      type: 'appliance',
      icon: '🔥',
      prices: { economic: 149, medium: 350, premium: 890 },
      variants: {
        economic: 'Vitrocerámica 4 fuegos',
        medium: 'Inducción 4 zonas',
        premium: 'Inducción flex con aspiración integrada',
      },
    },
    oven: {
      name: 'Horno',
      width: 60,
      depth: 55,
      type: 'appliance',
      icon: '♨️',
      prices: { economic: 179, medium: 420, premium: 1200 },
      variants: {
        economic: 'Horno multifunción A',
        medium: 'Horno pirolítico A+',
        premium: 'Horno vapor + pirolítico A++',
      },
    },
    hood: {
      name: 'Campana extractora',
      width: 60,
      depth: 50,
      type: 'appliance',
      icon: '🌬️',
      prices: { economic: 89, medium: 250, premium: 750 },
      variants: {
        economic: 'Campana telescópica 60cm',
        medium: 'Campana decorativa 60cm',
        premium: 'Campana integrada grupo filtrante premium',
      },
    },
    fridge: {
      name: 'Frigorífico',
      width: 60,
      depth: 60,
      type: 'appliance',
      icon: '🧊',
      prices: { economic: 349, medium: 650, premium: 1800 },
      variants: {
        economic: 'Combi No Frost A+',
        medium: 'Combi No Frost A++ integrable',
        premium: 'French Door No Frost A+++ integrable',
      },
    },
    dishwasher: {
      name: 'Lavavajillas',
      width: 60,
      depth: 55,
      type: 'appliance',
      icon: '🫧',
      prices: { economic: 249, medium: 480, premium: 950 },
      variants: {
        economic: 'Lavavajillas 12 cubiertos A+',
        medium: 'Lavavajillas integrable A++',
        premium: 'Lavavajillas Zeolitas integrable A+++',
      },
    },
    microwave: {
      name: 'Microondas',
      width: 60,
      depth: 35,
      type: 'appliance',
      icon: '📡',
      prices: { economic: 69, medium: 180, premium: 450 },
      variants: {
        economic: 'Microondas libre instalación',
        medium: 'Microondas empotrable',
        premium: 'Microondas + grill empotrable',
      },
    },
  },

  // ============ FREGADERO ============
  sinks: {
    single: {
      name: 'Fregadero 1 seno',
      width: 50,
      depth: 40,
      type: 'sink',
      icon: '🚰',
      prices: { economic: 45, medium: 120, premium: 320 },
    },
    double: {
      name: 'Fregadero 2 senos 80cm',
      width: 80,
      depth: 40,
      type: 'sink',
      icon: '🚰',
      prices: { economic: 75, medium: 180, premium: 450 },
    },
    large: {
      name: 'Fregadero XL 90cm',
      width: 90,
      depth: 40,
      type: 'sink',
      icon: '🚰',
      prices: { economic: 110, medium: 250, premium: 580 },
    },
    withDrainer: {
      name: 'Fregadero con escurridor',
      width: 100,
      depth: 50,
      type: 'sink',
      icon: '🚰',
      prices: { economic: 95, medium: 220, premium: 520 },
    },
  },

  // ============ GRIFERÍA ============
  faucets: {
    standard: {
      name: 'Grifo monomando',
      type: 'faucet',
      icon: '🚿',
      prices: { economic: 25, medium: 85, premium: 280 },
    },
    pullout: {
      name: 'Grifo extraíble',
      type: 'faucet',
      icon: '🚿',
      prices: { economic: 55, medium: 140, premium: 420 },
    },
  },

  // ============ COMPARATIVA DE CALIDADES ============
  finishDescriptions: {
    economic: {
      description: 'La opción ideal para segundas residencias o alquiler.',
      features: [
        'Cascos de melamina 16mm',
        'Cajones con guías metálicas básicas',
        'Bisagras estándar sin freno',
        'Puertas laminadas (cantos PVC)',
      ],
    },
    medium: {
      description: 'Equilibrio perfecto entre calidad y precio para uso diario.',
      features: [
        'Cascos de 19mm para mayor robustez',
        'Cajones de extracción total con freno',
        'Bisagras con cierre amortiguado (Soft-close)',
        'Puertas lacadas o estratificadas anti-huellas',
      ],
    },
    premium: {
      description: 'Acabados de alta gama y durabilidad superior.',
      features: [
        'Cascos hidrófugos de 19mm (resistentes al agua)',
        'Cajones "Legrabox" (guías ocultas, 40kg carga)',
        'Herrajes Blum/Hettich de gama alta',
        'Puertas de madera natural, fenix o laca alto brillo',
        'Interior de muebles en color diseño',
      ],
    },
  },

  // ============ ELEMENTOS TÉCNICOS ADICIONALES ============
  hardware: {
    filler: {
      name: 'Regleta de ajuste',
      width: 10, // Average width
      type: 'filler',
      prices: { economic: 25, medium: 45, premium: 80 }, // Material + mechanism
    },
    sidePanel: {
      name: 'Costado visto decorativo',
      type: 'panel',
      prices: { economic: 45, medium: 90, premium: 180 }, // Same finish as door
    },
    plinth: {
      name: 'Zócalo de aluminio/PVC',
      unit: 'metro lineal',
      prices: { economic: 15, medium: 25, premium: 45 },
    },
    legs: {
      name: 'Juego de patas regulables',
      unit: 'por módulo',
      prices: { economic: 5, medium: 10, premium: 15 },
    },
    hanger: {
      name: 'Colgadores ocultos (mueble alto)',
      unit: 'por módulo',
      prices: { economic: 8, medium: 15, premium: 25 },
    },
  },

  // ============ SERVICIOS Y MONTAJE ============
  services: {
    worktopCut: {
      name: 'Corte de encimera (fregadero/placa)',
      prices: { economic: 30, medium: 50, premium: 80 }, // Complexity/Risk
    },
    worktopEdging: {
      name: 'Canteado y remates de encimera',
      prices: { economic: 50, medium: 100, premium: 200 },
    },
    transport: {
      name: 'Transporte y subida a domicilio',
      prices: { economic: 150, medium: 250, premium: 350 },
    },
    assembly: {
      name: 'Montaje profesional',
      description: 'Instalación completa, nivelado y ajuste de puertas',
      prices: { economic: 600, medium: 950, premium: 1500 }, // Base fee, improved by module count calculation later?
    },
  },
};

/**
 * Devuelve el counterop recomendado según la gama
 */
export function getRecommendedCountertop(priceRange) {
  const mapping = {
    economic: 'laminate',
    medium: 'quartz',
    premium: 'granite',
  };
  return CATALOG.countertops[mapping[priceRange]];
}

/**
 * Devuelve el fregadero recomendado según el ancho disponible y la gama
 */
export function getRecommendedSink(availableWidth, priceRange) {
  if (availableWidth >= 95) return { key: 'large', ...CATALOG.sinks.large };
  if (availableWidth >= 80) return { key: 'withDrainer', ...CATALOG.sinks.withDrainer };
  if (availableWidth >= 75) return { key: 'double', ...CATALOG.sinks.double };
  return { key: 'single', ...CATALOG.sinks.single };
}

/**
 * Devuelve el grifo recomendado según la gama
 */
export function getRecommendedFaucet(priceRange) {
  return priceRange === 'economic'
    ? { key: 'standard', ...CATALOG.faucets.standard }
    : { key: 'pullout', ...CATALOG.faucets.pullout };
}
