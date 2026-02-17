/**
 * Main Orchestrator v3 — 3D & Advanced Physics Engine
 */

import { PolygonEditor } from './modules/polygon-editor.js';
import { generateLayouts } from './engine/layout-engine.js';
import { rankLayouts } from './engine/scoring.js';
import { KitchenRenderer } from './modules/renderer.js';
import { Scene3D } from './modules/scene-3d.js';
import { generateRecommendations } from './modules/recommendations.js';
import { generateBudget } from './modules/budget.js';
import './style.css';

let editor = null;
let renderer2D = null;
let scene3D = null;
let currentRoomData = null;
let currentDesigns = [];
let selectedDesignIdx = 0;
let currentView = '2d'; // '2d' or '3d'

function init() {
  // Init polygon editor
  editor = new PolygonEditor('editor-canvas', 'editor-tooltip');
  renderer2D = new KitchenRenderer('kitchen-canvas', 'canvas-tooltip');

  // Preset buttons
  document.getElementById('preset-rect').addEventListener('click', () => setPreset('rectangle'));
  document.getElementById('preset-lshape').addEventListener('click', () => setPreset('lshape'));
  document.getElementById('preset-pentagon').addEventListener('click', () => setPreset('pentagon'));
  document.getElementById('add-vertex-btn').addEventListener('click', () => editor.addVertex());
  document.getElementById('remove-vertex-btn').addEventListener('click', () => editor.removeVertex());

  // Opening buttons
  document.getElementById('add-door-btn').addEventListener('click', () => addOpeningUI('door'));
  document.getElementById('add-window-btn').addEventListener('click', () => addOpeningUI('window'));

  // Generate
  document.getElementById('generate-btn').addEventListener('click', generateDesigns);

  // View Toggle
  document.getElementById('view-2d-btn').addEventListener('click', () => switchView('2d'));
  document.getElementById('view-3d-btn').addEventListener('click', () => switchView('3d'));

  // Listen for editor changes
  editor.onChange = (roomData) => {
    currentRoomData = roomData;
    updateWallsTable(roomData);
    updateOpeningsList(roomData);
  };

  // Trigger initial render
  currentRoomData = editor.getRoomData();
  updateWallsTable(currentRoomData);
  updateOpeningsList(currentRoomData);

  // Handle resize
  window.addEventListener('resize', () => {
    if (editor) editor.render();
  });
}

function switchView(view) {
  currentView = view;
  document.getElementById('view-2d-btn').classList.toggle('active', view === '2d');
  document.getElementById('view-3d-btn').classList.toggle('active', view === '3d');

  document.getElementById('view-2d-content').classList.toggle('hidden-view', view !== '2d');
  document.getElementById('view-3d-content').classList.toggle('hidden-view', view !== '3d');

  if (view === '3d') {
    if (!scene3D) {
      scene3D = new Scene3D('view-3d-content');
    }
    if (currentRoomData && currentDesigns[selectedDesignIdx]) {
      scene3D.onResize(); // Ensure size is correct after unhide
      scene3D.renderRoom(currentRoomData, currentDesigns[selectedDesignIdx]);
    }
  }
}

function setPreset(type) {
  document.querySelectorAll('.editor-toolbar .btn-sm').forEach(b => b.classList.remove('active'));
  const map = { rectangle: 'preset-rect', lshape: 'preset-lshape', pentagon: 'preset-pentagon' };
  document.getElementById(map[type])?.classList.add('active');
  editor.loadPreset(type);
}

function updateWallsTable(roomData) {
  const container = document.getElementById('walls-table');
  const walls = roomData.walls;

  container.innerHTML = walls.map(w => {
    const isDiag = (() => {
      const dx = w.end.x - w.start.x, dy = w.end.y - w.start.y;
      const isH = Math.abs(dx) > Math.abs(dy) * 3;
      const isV = Math.abs(dy) > Math.abs(dx) * 3;
      return !isH && !isV;
    })();
    return `<div class="wall-row">
      <span class="wall-badge">P${w.index + 1}</span>
      <span class="wall-length">${w.length} cm</span>
      ${isDiag ? '<span class="wall-tag diagonal">Diagonal</span>' : ''}
      ${w.openings.length > 0 ? w.openings.map(o => `<span class="wall-tag ${o.type}">${o.type === 'door' ? '🚪' : '🪟'} ${o.width}cm</span>`).join('') : ''}
    </div>`;
  }).join('');
}

function updateOpeningsList(roomData) {
  const container = document.getElementById('openings-list');
  const openings = roomData.openings;
  const walls = roomData.walls;

  if (openings.length === 0) {
    container.innerHTML = '<p class="text-muted">Sin puertas ni ventanas. Añade una desde los botones de abajo.</p>';
    return;
  }

  container.innerHTML = openings.map((op, idx) => {
    const wall = walls[op.wall];
    const maxOffset = wall ? Math.max(0, wall.length - op.width) : 200;
    return `<div class="opening-item">
      <div class="opening-header">
        <span>${op.type === 'door' ? '🚪 Puerta' : '🪟 Ventana'} en Pared ${op.wall + 1}</span>
        <button class="btn-icon" data-remove-opening="${idx}" title="Eliminar">✕</button>
      </div>
      <div class="opening-fields">
        <label>Pared:
          <select data-opening-wall="${idx}">
            ${walls.map(w => `<option value="${w.index}" ${w.index === op.wall ? 'selected' : ''}>P${w.index + 1} (${w.length}cm)</option>`).join('')}
          </select>
        </label>
        <label>Offset:
          <input type="number" value="${op.offset}" min="0" max="${maxOffset}" data-opening-offset="${idx}" />
        </label>
        <label>Ancho:
          <input type="number" value="${op.width}" min="40" max="250" data-opening-width="${idx}" />
        </label>
      </div>
    </div>`;
  }).join('');

  // Bind events
  container.querySelectorAll('[data-remove-opening]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.removeOpening);
      editor.removeOpening(idx);
    });
  });

  container.querySelectorAll('[data-opening-wall]').forEach(sel => {
    sel.addEventListener('change', () => {
      const idx = parseInt(sel.dataset.openingWall);
      editor.updateOpening(idx, { wall: parseInt(sel.value) });
    });
  });

  container.querySelectorAll('[data-opening-offset]').forEach(inp => {
    inp.addEventListener('change', () => {
      const idx = parseInt(inp.dataset.openingOffset);
      editor.updateOpening(idx, { offset: parseInt(inp.value) || 0 });
    });
  });

  container.querySelectorAll('[data-opening-width]').forEach(inp => {
    inp.addEventListener('change', () => {
      const idx = parseInt(inp.dataset.openingWidth);
      editor.updateOpening(idx, { width: parseInt(inp.value) || 60 });
    });
  });
}

function addOpeningUI(type) {
  const walls = currentRoomData.walls;
  const defaultWall = walls.reduce((best, w) =>
    w.length > (best?.length || 0) ? w : best, null);
  const wallIdx = defaultWall ? defaultWall.index : 0;
  const defaultWidth = type === 'door' ? 70 : 120;

  editor.addOpening(type, wallIdx, 30, defaultWidth);
}

function generateDesigns() {
  currentRoomData = editor.getRoomData();

  // Read selected price range
  const priceRangeEl = document.querySelector('input[name="priceRange"]:checked');
  const priceRange = priceRangeEl ? priceRangeEl.value : 'medium';

  // Generate and score layouts WITH price range
  const rawLayouts = generateLayouts(currentRoomData, priceRange);

  if (rawLayouts.length === 0) {
    alert('No se han podido generar diseños válidos para esta forma. Intenta mover huecos o verificar que haya paredes de al menos 60cm libres.');
    return;
  }

  currentDesigns = rankLayouts(rawLayouts, currentRoomData, 4);
  selectedDesignIdx = 0;

  // Show sections
  document.getElementById('disenos').classList.remove('hidden-section');
  document.getElementById('recomendaciones').classList.remove('hidden-section');
  document.getElementById('presupuesto').classList.remove('hidden-section');

  // Render tabs
  renderDesignTabs();

  // Select first
  selectDesign(0);

  // Scroll to designs
  document.getElementById('disenos').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderDesignTabs() {
  const container = document.getElementById('designs-tabs');
  container.innerHTML = currentDesigns.map((d, i) => `
    <button class="design-tab ${i === selectedDesignIdx ? 'active' : ''}" data-idx="${i}">
      <span class="tab-emoji">${d.emoji} ${d.gamaEmoji || ''}</span>
      <span class="tab-name">${d.name}</span>
      <span class="tab-score">${d.scores.total} pts</span>
    </button>
  `).join('');

  container.querySelectorAll('.design-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.idx);
      selectDesign(idx);
    });
  });
}

function selectDesign(idx) {
  try {
    selectedDesignIdx = idx;
    const design = currentDesigns[idx];
    if (!design) return;

    // Update tabs
    document.querySelectorAll('.design-tab').forEach((t, i) => {
      t.classList.toggle('active', i === idx);
    });

    // Render 2D
    renderer2D.render(design, currentRoomData);

    // Update 3D if visible
    if (currentView === '3d' && scene3D) {
      scene3D.renderRoom(currentRoomData, design);
    }

    // Info panel
    const info = document.getElementById('design-info');
    const s = design.scores;
    const gamaLabels = { economic: '🏷️ Económica', medium: '⭐ Media', premium: '👑 Premium' };
    info.innerHTML = `
      <h3>${design.emoji} ${design.name}</h3>
      <p class="design-gama-label">${gamaLabels[design.priceRange] || gamaLabels.medium}</p>
      <p>${design.description}</p>
      <div class="score-bar"><span class="score-label">Ergonomía</span><div class="bar"><div class="fill fill-ergo" style="width:${s.ergonomy}%"></div></div><span class="score-val">${s.ergonomy}</span></div>
      <div class="score-bar"><span class="score-label">Almacenamiento</span><div class="bar"><div class="fill fill-store" style="width:${s.storage}%"></div></div><span class="score-val">${s.storage}</span></div>
      <div class="score-bar"><span class="score-label">Precio</span><div class="bar"><div class="fill fill-price" style="width:${s.price}%"></div></div><span class="score-val">${s.price}</span></div>
      <div class="score-bar"><span class="score-label">Estética</span><div class="bar"><div class="fill fill-aest" style="width:${s.aesthetics}%"></div></div><span class="score-val">${s.aesthetics}</span></div>
      <div class="total-score"><strong>Total: ${s.total} pts</strong></div>
      <p class="mod-count">${design.modules.length} módulos · ${design.totalBaseLength}cm lineales</p>
    `;

    // Recommendations
    const tips = generateRecommendations(design, currentRoomData);
    const recContainer = document.getElementById('recommendations-list');
    if (recContainer) {
      recContainer.innerHTML = tips.map(tip => `
        <div class="tip-card">
          <div class="tip-icon">${tip.icon}</div>
          <h4>${tip.title}</h4>
          <p>${tip.text}</p>
          <span class="tip-tag tag-${tip.tag.toLowerCase()}">${tip.tag.toUpperCase()}</span>
        </div>
      `).join('');
    }

    // Budget
    const budgetData = generateBudget(design, currentRoomData);
    const budgetContainer = document.getElementById('budget-container');
    if (budgetContainer) {
      budgetContainer.innerHTML = budgetData.ranges.map(r => `
        <div class="budget-card ${r.recommended ? 'recommended' : ''}">
          <div class="budget-bar-top" style="background: ${r.barColor}"></div>
          <div class="budget-card-inner">
            <div class="budget-emoji">${r.emoji}</div>
            <h3>${r.name}</h3>
            <div class="budget-desc">${r.description || ''}</div>
            <ul class="budget-features">
              ${(r.features || []).map(f => `<li>${f}</li>`).join('')}
            </ul>
            <div class="budget-total">${r.totalIVA.toLocaleString('es-ES')} €</div>
            <div class="budget-iva">IVA incluido (21%)</div>
            
            <div class="budget-lines">
              ${r.lines.map(l => `
                <div class="budget-line-wrapper">
                  <div class="budget-line">
                    <span>${l.label}</span>
                    <span>${l.value.toLocaleString('es-ES')} €</span>
                  </div>
                  ${l.detail ? `<div class="budget-detail">${l.detail}</div>` : ''}
                </div>
              `).join('')}
            </div>

            ${r.marketComparison ? `
              <div class="market-comparison">
                <span class="market-label">Precio medio mercado: <span class="market-price">${r.marketComparison.marketPrice.toLocaleString('es-ES')} €</span></span>
                <span class="market-saving">Ahorras un ${r.marketComparison.percent}% (-${r.marketComparison.saving.toLocaleString('es-ES')} €)</span>
              </div>
            ` : ''}
          </div>
        </div>
      `).join('');
    }

  } catch (err) {
    console.error("Critical error in selectDesign:", err);
  }
}

document.addEventListener('DOMContentLoaded', init);
