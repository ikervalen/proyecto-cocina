/**
 * Recommendations v2 — Polygon-aware interior design tips
 */

export function generateRecommendations(layout, roomData) {
    const tips = [];
    const mods = layout.modules;
    const area = roomData.area / 10000; // m²
    const usedWalls = new Set(mods.map(m => m.wall));
    const unusedWalls = roomData.walls.filter(w => !usedWalls.has(w.index));

    // Sink under window
    const sink = mods.find(m => m.type === 'sink');
    if (sink && sink.underWindow) {
        tips.push({
            icon: '☀️', title: 'Fregadero bajo ventana: ¡excelente!',
            text: 'Fregar con luz natural y vistas mejora la experiencia. Elige un grifo de bajo perfil o abatible si la ventana abre hacia dentro.',
            tag: 'Estética',
        });
    }

    // Work triangle tip
    const hob = mods.find(m => m.type === 'hob');
    const fridge = mods.find(m => m.type === 'fridge');
    if (sink && hob && fridge) {
        tips.push({
            icon: '📐', title: 'Triángulo de trabajo optimizado',
            text: 'El fregadero, placa y frigorífico están posicionados para minimizar desplazamientos. Mantén al menos 40cm de encimera libre entre cada zona de trabajo.',
            tag: 'Ergonomía',
        });
    }

    // Multi-wall coverage
    if (usedWalls.size >= 2) {
        tips.push({
            icon: '🏛️', title: `Distribución en ${usedWalls.size} paredes`,
            text: `Tu cocina aprovecha ${usedWalls.size} paredes, lo que maximiza el almacenamiento y la zona de trabajo disponible.`,
            tag: 'Almacenamiento',
        });
    }

    // Passage space for U-shape
    if (layout.type === 'u-shape') {
        tips.push({
            icon: '🚶', title: 'Paso central amplio',
            text: 'Asegúrate de mantener al menos 120cm de paso libre en el centro. Si es posible, 150cm es ideal para que puedan trabajar dos personas simultáneamente.',
            tag: 'Ergonomía',
        });
    }

    // Room area tips
    if (area >= 9) {
        tips.push({
            icon: '🏝️', title: 'Considera una isla central',
            text: `Con ${area.toFixed(1)}m² de superficie, podrías añadir una isla o península para ganar zona de trabajo y almacenamiento extra.`,
            tag: 'Almacenamiento',
        });
    } else if (area < 6) {
        tips.push({
            icon: '💡', title: 'Maximiza el espacio visual',
            text: 'En cocinas de menos de 6m², usa colores claros en muebles altos y encimera. Considera vitrinas de cristal para no cerrar visualmente.',
            tag: 'Estética',
        });
    }

    // Work surface
    if (sink && hob && sink.wall === hob.wall) {
        tips.push({
            icon: '🫗', title: 'Zona de trabajo mínima',
            text: 'Asegúrate de tener al menos 60cm de encimera libre entre la placa de cocción y el fregadero para la preparación de alimentos.',
            tag: 'Ergonomía',
        });
    }

    // Unused walls
    if (unusedWalls.length > 0) {
        const longUnused = unusedWalls.filter(w => w.length >= 100);
        if (longUnused.length > 0) {
            tips.push({
                icon: '📦', title: 'Paredes aprovechables',
                text: `Las paredes ${longUnused.map(w => `P${w.index + 1} (${w.length}cm)`).join(', ')} están libres. Puedes poner estanterías, percheros o muebles auxiliares.`,
                tag: 'Almacenamiento',
            });
        }
    }

    // Diagonal wall note
    const diagonalWalls = roomData.walls.filter(w => {
        const dx = w.end.x - w.start.x, dy = w.end.y - w.start.y;
        const isH = Math.abs(dx) > Math.abs(dy) * 3;
        const isV = Math.abs(dy) > Math.abs(dx) * 3;
        return !isH && !isV;
    });
    if (diagonalWalls.length > 0) {
        tips.push({
            icon: '📏', title: 'Pared diagonal',
            text: 'Las paredes en ángulo limitan la colocación de muebles estándar. Puedes aprovecharlas con estanterías a medida o dejarlas libres para una mejor circulación.',
            tag: 'Ergonomía',
        });
    }

    // Price tip
    tips.push({
        icon: '💰', title: 'Ahorra sin perder calidad',
        text: 'Invierte en buenos tiradores y una buena encimera — son los elementos de más impacto visual. Ahorra en módulos interiores eligiendo melamina de calidad.',
        tag: 'Precio',
    });

    // Extraction
    tips.push({
        icon: '🌬️', title: 'Extracción adecuada',
        text: 'La campana debe tener al menos el mismo ancho que la placa y una capacidad mínima de extracción de 400 m³/h. Monta a 65cm sobre la placa.',
        tag: 'Ergonomía',
    });

    return tips;
}
