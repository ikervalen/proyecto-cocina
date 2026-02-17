/**
 * Kitchen 2D Renderer v2 — Polygon-aware rendering
 * Draws polygon room, wall segments, openings, and placed modules.
 */

const MODULE_COLORS = {
    base: '#4f46e5', sink: '#0891b2', hob: '#ef4444', oven: '#f97316',
    fridge: '#6366f1', dishwasher: '#8b5cf6', column: '#7c3aed',
    filler: '#94a3b8', default: '#6366f1',
};

const MODULE_LABELS = {
    sink: '🚰', hob: '🔥', oven: '♨️', fridge: '🧊', dishwasher: '🫧', base: '🗄️',
};

export class KitchenRenderer {
    constructor(canvasId, tooltipId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.tooltip = document.getElementById(tooltipId);
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.padding = 60;
        this.moduleRects = [];

        this.canvas.addEventListener('mousemove', (e) => this.handleHover(e));
        this.canvas.addEventListener('mouseleave', () => this.hideTooltip());
    }

    render(layout, roomData) {
        this.moduleRects = [];
        const vertices = roomData.vertices;

        const dpr = window.devicePixelRatio || 1;
        const containerWidth = this.canvas.parentElement.clientWidth - 48;
        const maxHeight = 550;

        // Bounding box
        const xs = vertices.map(v => v.x);
        const ys = vertices.map(v => v.y);
        const minX = Math.min(...xs), maxX = Math.max(...xs);
        const minY = Math.min(...ys), maxY = Math.max(...ys);
        const roomW = maxX - minX || 1;
        const roomH = maxY - minY || 1;

        const scaleX = (containerWidth - this.padding * 2) / roomW;
        const scaleY = (maxHeight - this.padding * 2) / roomH;
        this.scale = Math.min(scaleX, scaleY);

        const drawWidth = roomW * this.scale + this.padding * 2;
        const drawHeight = roomH * this.scale + this.padding * 2;

        this.offsetX = this.padding - minX * this.scale;
        this.offsetY = this.padding - minY * this.scale;

        this.canvas.width = drawWidth * dpr;
        this.canvas.height = drawHeight * dpr;
        this.canvas.style.width = drawWidth + 'px';
        this.canvas.style.height = drawHeight + 'px';
        this.ctx.scale(dpr, dpr);

        // Clear
        this.ctx.fillStyle = '#0f0f1a';
        this.ctx.fillRect(0, 0, drawWidth, drawHeight);

        // Draw room polygon
        this.drawRoom(vertices);

        // Draw openings
        this.drawOpenings(roomData);

        // Draw modules
        this.drawModules(layout, roomData);

        // Draw wall dimension labels
        this.drawWallDimensions(roomData);

        // Draw legend
        this.drawLegend(layout);
    }

    toCanvas(x, y) {
        return {
            x: this.offsetX + x * this.scale,
            y: this.offsetY + y * this.scale,
        };
    }

    drawRoom(vertices) {
        // Grid
        const xs = vertices.map(v => v.x);
        const ys = vertices.map(v => v.y);
        const minX = Math.min(...xs), maxX = Math.max(...xs);
        const minY = Math.min(...ys), maxY = Math.max(...ys);

        this.ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        this.ctx.lineWidth = 0.5;
        for (let gx = Math.floor(minX / 50) * 50; gx <= maxX; gx += 50) {
            const p1 = this.toCanvas(gx, minY);
            const p2 = this.toCanvas(gx, maxY);
            this.ctx.beginPath(); this.ctx.moveTo(p1.x, p1.y); this.ctx.lineTo(p2.x, p2.y); this.ctx.stroke();
        }
        for (let gy = Math.floor(minY / 50) * 50; gy <= maxY; gy += 50) {
            const p1 = this.toCanvas(minX, gy);
            const p2 = this.toCanvas(maxX, gy);
            this.ctx.beginPath(); this.ctx.moveTo(p1.x, p1.y); this.ctx.lineTo(p2.x, p2.y); this.ctx.stroke();
        }

        // Fill
        this.ctx.beginPath();
        const first = this.toCanvas(vertices[0].x, vertices[0].y);
        this.ctx.moveTo(first.x, first.y);
        for (let i = 1; i < vertices.length; i++) {
            const p = this.toCanvas(vertices[i].x, vertices[i].y);
            this.ctx.lineTo(p.x, p.y);
        }
        this.ctx.closePath();
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fill();

        // Walls
        this.ctx.strokeStyle = '#e2e8f0';
        this.ctx.lineWidth = 3;
        this.ctx.stroke();
    }

    drawOpenings(roomData) {
        for (const op of roomData.openings) {
            const wall = roomData.walls[op.wall];
            if (!wall) continue;

            const dx = wall.end.x - wall.start.x;
            const dy = wall.end.y - wall.start.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) continue;

            const ux = dx / len, uy = dy / len;
            const s1x = wall.start.x + ux * op.offset;
            const s1y = wall.start.y + uy * op.offset;
            const s2x = s1x + ux * op.width;
            const s2y = s1y + uy * op.width;

            const p1 = this.toCanvas(s1x, s1y);
            const p2 = this.toCanvas(s2x, s2y);

            // Clear wall
            this.ctx.strokeStyle = '#0f0f1a';
            this.ctx.lineWidth = 5;
            this.ctx.beginPath(); this.ctx.moveTo(p1.x, p1.y); this.ctx.lineTo(p2.x, p2.y); this.ctx.stroke();

            const nx = -uy, ny = ux;

            if (op.type === 'door') {
                this.ctx.strokeStyle = '#f59e0b';
                this.ctx.lineWidth = 1.5;
                this.ctx.setLineDash([4, 4]);
                const arcR = op.width * this.scale;
                const baseAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
                this.ctx.beginPath();
                this.ctx.arc(p1.x, p1.y, arcR, baseAngle - Math.PI / 2, baseAngle);
                this.ctx.stroke();
                this.ctx.setLineDash([]);

                const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
                this.ctx.font = '16px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('🚪', mx + nx * 20, my + ny * 20);
            } else {
                const t = 5;
                this.ctx.strokeStyle = '#38bdf8';
                this.ctx.lineWidth = 2;
                this.ctx.beginPath(); this.ctx.moveTo(p1.x + nx * t, p1.y + ny * t); this.ctx.lineTo(p2.x + nx * t, p2.y + ny * t); this.ctx.stroke();
                this.ctx.beginPath(); this.ctx.moveTo(p1.x - nx * t, p1.y - ny * t); this.ctx.lineTo(p2.x - nx * t, p2.y - ny * t); this.ctx.stroke();
                this.ctx.beginPath(); this.ctx.moveTo(p1.x + nx * t, p1.y + ny * t); this.ctx.lineTo(p1.x - nx * t, p1.y - ny * t); this.ctx.stroke();
                this.ctx.beginPath(); this.ctx.moveTo(p2.x + nx * t, p2.y + ny * t); this.ctx.lineTo(p2.x - nx * t, p2.y - ny * t); this.ctx.stroke();
                const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
                this.ctx.beginPath(); this.ctx.moveTo(mx + nx * t, my + ny * t); this.ctx.lineTo(mx - nx * t, my - ny * t); this.ctx.stroke();
                this.ctx.font = '14px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('🪟', mx + nx * 20, my + ny * 20);
            }
        }
    }

    drawModules(layout, roomData) {
        const moduleDepth = 60;

        for (const mod of layout.modules) {
            const wall = roomData.walls[mod.wall];
            if (!wall) continue;

            const dx = wall.end.x - wall.start.x;
            const dy = wall.end.y - wall.start.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) continue;

            const ux = dx / len, uy = dy / len;         // Along wall
            const nx = uy, ny = -ux;                      // Inward normal (into room)

            // Module rectangle corners along wall
            const sx = wall.start.x + ux * mod.offset;
            const sy = wall.start.y + uy * mod.offset;
            const ex = sx + ux * mod.width;
            const ey = sy + uy * mod.width;

            // Determine inward direction
            const midRoomX = roomData.vertices.reduce((s, v) => s + v.x, 0) / roomData.vertices.length;
            const midRoomY = roomData.vertices.reduce((s, v) => s + v.y, 0) / roomData.vertices.length;
            const wallMidX = (wall.start.x + wall.end.x) / 2;
            const wallMidY = (wall.start.y + wall.end.y) / 2;
            const toCenter = { x: midRoomX - wallMidX, y: midRoomY - wallMidY };
            const dot = toCenter.x * nx + toCenter.y * ny;
            const inX = dot >= 0 ? nx : -nx;
            const inY = dot >= 0 ? ny : -ny;

            // Four corners of the module
            const corners = [
                this.toCanvas(sx, sy),
                this.toCanvas(ex, ey),
                this.toCanvas(ex + inX * moduleDepth, ey + inY * moduleDepth),
                this.toCanvas(sx + inX * moduleDepth, sy + inY * moduleDepth),
            ];

            // Fill
            const color = MODULE_COLORS[mod.type] || MODULE_COLORS.default;
            this.ctx.fillStyle = color + 'cc';
            this.ctx.beginPath();
            this.ctx.moveTo(corners[0].x, corners[0].y);
            for (let i = 1; i < 4; i++) this.ctx.lineTo(corners[i].x, corners[i].y);
            this.ctx.closePath();
            this.ctx.fill();

            // Border
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = 1.5;
            this.ctx.stroke();

            // Icon
            const cx = (corners[0].x + corners[2].x) / 2;
            const cy = (corners[0].y + corners[2].y) / 2;
            const icon = MODULE_LABELS[mod.type] || '🗄️';
            this.ctx.font = '14px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(icon, cx, cy);

            // Store for hover
            this.moduleRects.push({
                corners,
                cx, cy,
                module: mod,
            });
        }
    }

    drawWallDimensions(roomData) {
        this.ctx.font = '11px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';

        for (const wall of roomData.walls) {
            const mid = this.toCanvas(
                (wall.start.x + wall.end.x) / 2,
                (wall.start.y + wall.end.y) / 2
            );
            const dx = wall.end.x - wall.start.x;
            const dy = wall.end.y - wall.start.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) continue;

            const nx = -dy / len, ny = dx / len;
            const lx = mid.x + nx * 22;
            const ly = mid.y + ny * 22;

            this.ctx.fillStyle = '#94a3b8';
            this.ctx.fillText(`${Math.round(len)} cm`, lx, ly);
        }
    }

    drawLegend(layout) {
        const types = [...new Set(layout.modules.map(m => m.type))];
        const names = { base: 'Módulo base', sink: 'Fregadero', hob: 'Placa', oven: 'Horno', fridge: 'Frigorífico', dishwasher: 'Lavavajillas' };

        const dpr = window.devicePixelRatio || 1;
        const startY = this.canvas.height / dpr - 18;
        let x = this.padding;

        this.ctx.font = '10px Inter, sans-serif';
        this.ctx.textAlign = 'left';
        this.ctx.textBaseline = 'middle';

        for (const type of types) {
            const color = MODULE_COLORS[type] || MODULE_COLORS.default;
            this.ctx.fillStyle = color + 'cc';
            this.ctx.fillRect(x, startY - 5, 10, 10);
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = 1;
            this.ctx.strokeRect(x, startY - 5, 10, 10);
            this.ctx.fillStyle = '#94a3b8';
            const label = names[type] || type;
            this.ctx.fillText(label, x + 14, startY);
            x += this.ctx.measureText(label).width + 28;
        }
    }

    handleHover(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        let found = null;
        for (const mr of this.moduleRects) {
            const dx = mx - mr.cx, dy = my - mr.cy;
            if (Math.abs(dx) < 30 && Math.abs(dy) < 30) {
                found = mr;
                break;
            }
        }

        if (found) {
            this.showTooltip(e, found.module);
        } else {
            this.hideTooltip();
        }
    }

    showTooltip(e, mod) {
        const containerRect = this.canvas.parentElement.getBoundingClientRect();
        this.tooltip.innerHTML = `<strong>${mod.icon || '📦'} ${mod.name}</strong><br/><span style="color:#9898b0">${mod.width}cm</span>`;
        this.tooltip.className = 'canvas-tooltip visible';
        this.tooltip.style.left = (e.clientX - containerRect.left + 15) + 'px';
        this.tooltip.style.top = (e.clientY - containerRect.top - 30) + 'px';
    }

    hideTooltip() {
        this.tooltip.className = 'canvas-tooltip';
    }
}
