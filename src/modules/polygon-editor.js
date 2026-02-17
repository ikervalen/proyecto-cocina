/**
 * Polygon Editor — Interactive room shape editor  
 * Supports draggable vertices, preset shapes, and door/window placement on walls.
 */

export class PolygonEditor {
    constructor(canvasId, tooltipId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.tooltip = document.getElementById(tooltipId);

        // Room polygon — array of {x, y} in cm
        this.vertices = [];
        // Openings (doors/windows) on walls
        this.openings = [];

        // Interaction state
        this.dragIndex = -1;
        this.hoverIndex = -1;
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.padding = 70;

        // Callbacks
        this.onChange = null;

        // Bind events
        this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('mouseup', () => this.onMouseUp());
        this.canvas.addEventListener('mouseleave', () => { this.dragIndex = -1; this.hideTooltip(); });

        // Set default pentagon shape (user's kitchen)
        this.loadPreset('pentagon');
    }

    /**
     * Load a preset shape 
     */
    loadPreset(type) {
        this.openings = [];

        switch (type) {
            case 'rectangle':
                this.vertices = [
                    { x: 0, y: 0 },
                    { x: 350, y: 0 },
                    { x: 350, y: 280 },
                    { x: 0, y: 280 },
                ];
                this.openings = [
                    { type: 'door', wall: 0, offset: 20, width: 80 },
                    { type: 'window', wall: 2, offset: 80, width: 120 },
                ];
                break;

            case 'lshape':
                this.vertices = [
                    { x: 0, y: 0 },
                    { x: 400, y: 0 },
                    { x: 400, y: 200 },
                    { x: 200, y: 200 },
                    { x: 200, y: 350 },
                    { x: 0, y: 350 },
                ];
                this.openings = [
                    { type: 'door', wall: 1, offset: 30, width: 80 },
                    { type: 'window', wall: 4, offset: 50, width: 120 },
                ];
                break;

            case 'pentagon':
                // User's kitchen: Corrected Orientation (Pointing UP)
                // Y-coordinates inverted for Canvas (0 is top)
                this.vertices = [
                    { x: 0, y: 319.3 },      // V1 Bottom-Left
                    { x: 220, y: 319.3 },    // V2 Bottom-Right
                    { x: 220, y: 100.3 },    // V3 Top-Right Corner (2.19m wall)
                    { x: 135.7, y: 0 },      // V4 Peak (1.31m from V3)
                    { x: 0, y: 137.3 },      // V5 Top-Left Corner (1.93m from V4)
                ];
                // Window on right wall (Wall 1), Door on top-right slanted (Wall 2)
                this.openings = [
                    { type: 'window', wall: 1, offset: 74, width: 137 },
                    { type: 'door', wall: 2, offset: 37, width: 69 },
                ];
                break;
        }

        this.render();
        this.notifyChange();
    }

    /**
     * Add a new vertex at the midpoint of the longest wall
     */
    addVertex() {
        if (this.vertices.length >= 10) return;

        // Find longest wall
        let maxLen = 0, maxIdx = 0;
        for (let i = 0; i < this.vertices.length; i++) {
            const j = (i + 1) % this.vertices.length;
            const len = this.wallLength(i);
            if (len > maxLen) { maxLen = len; maxIdx = i; }
        }

        const j = (maxIdx + 1) % this.vertices.length;
        const midX = (this.vertices[maxIdx].x + this.vertices[j].x) / 2;
        const midY = (this.vertices[maxIdx].y + this.vertices[j].y) / 2;

        // Update opening wall indices
        for (const op of this.openings) {
            if (op.wall > maxIdx) op.wall++;
        }

        this.vertices.splice(maxIdx + 1, 0, { x: midX, y: midY });
        this.render();
        this.notifyChange();
    }

    /**
     * Remove the last vertex (min 3)
     */
    removeVertex() {
        if (this.vertices.length <= 3) return;

        const removedIdx = this.vertices.length - 1;
        this.vertices.pop();

        // Remove openings on removed wall and adjust indices
        this.openings = this.openings.filter(op => op.wall < this.vertices.length);
        for (const op of this.openings) {
            if (op.wall >= this.vertices.length) op.wall = this.vertices.length - 1;
        }

        this.render();
        this.notifyChange();
    }

    /**
     * Get wall data for all walls
     */
    getWalls() {
        return this.vertices.map((v, i) => {
            const j = (i + 1) % this.vertices.length;
            const next = this.vertices[j];
            const length = Math.round(Math.sqrt(
                (next.x - v.x) ** 2 + (next.y - v.y) ** 2
            ));
            const angle = Math.atan2(next.y - v.y, next.x - v.x);
            const openings = this.openings.filter(op => op.wall === i);
            return {
                index: i,
                start: { ...v },
                end: { ...next },
                length,
                angle,
                openings,
            };
        });
    }

    /**
     * Get room data for the engine
     */
    getRoomData() {
        return {
            vertices: this.vertices.map(v => ({ ...v })),
            walls: this.getWalls(),
            openings: this.openings.map(o => ({ ...o })),
            area: this.computeArea(),
            roomHeight: parseInt(document.getElementById('room-height').value) || 260,
        };
    }

    /**
     * Compute area using shoelace formula
     */
    computeArea() {
        let area = 0;
        const n = this.vertices.length;
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            area += this.vertices[i].x * this.vertices[j].y;
            area -= this.vertices[j].x * this.vertices[i].y;
        }
        return Math.abs(area / 2); // cm²
    }

    wallLength(i) {
        const j = (i + 1) % this.vertices.length;
        const dx = this.vertices[j].x - this.vertices[i].x;
        const dy = this.vertices[j].y - this.vertices[i].y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    // ===== Rendering =====

    render() {
        const dpr = window.devicePixelRatio || 1;
        const cw = this.canvas.parentElement.clientWidth - 4;
        const ch = 500;

        this.canvas.width = cw * dpr;
        this.canvas.height = ch * dpr;
        this.canvas.style.width = cw + 'px';
        this.canvas.style.height = ch + 'px';
        this.ctx.scale(dpr, dpr);

        // Compute bounding box
        const xs = this.vertices.map(v => v.x);
        const ys = this.vertices.map(v => v.y);
        const minX = Math.min(...xs), maxX = Math.max(...xs);
        const minY = Math.min(...ys), maxY = Math.max(...ys);
        const roomW = maxX - minX || 1;
        const roomH = maxY - minY || 1;

        const scaleX = (cw - this.padding * 2) / roomW;
        const scaleY = (ch - this.padding * 2) / roomH;
        this.scale = Math.min(scaleX, scaleY);
        this.offsetX = this.padding + (cw - this.padding * 2 - roomW * this.scale) / 2 - minX * this.scale;
        this.offsetY = this.padding + (ch - this.padding * 2 - roomH * this.scale) / 2 - minY * this.scale;

        // Clear
        this.ctx.fillStyle = '#0f0f1a';
        this.ctx.fillRect(0, 0, cw, ch);

        // Draw grid
        this.drawGrid(cw, ch, minX, minY, maxX, maxY);

        // Draw room polygon
        this.drawPolygon();

        // Draw openings
        this.drawOpenings();

        // Draw wall labels
        this.drawWallLabels();

        // Draw vertices
        this.drawVertices();

        // Draw area
        const area = this.computeArea() / 10000; // m²
        this.ctx.fillStyle = '#6366f1';
        this.ctx.font = 'bold 14px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        const cx = this.vertices.reduce((s, v) => s + v.x, 0) / this.vertices.length;
        const cy = this.vertices.reduce((s, v) => s + v.y, 0) / this.vertices.length;
        const cp = this.toCanvas(cx, cy);
        this.ctx.fillText(`${area.toFixed(1)} m²`, cp.x, cp.y);
    }

    toCanvas(x, y) {
        return {
            x: this.offsetX + x * this.scale,
            y: this.offsetY + y * this.scale,
        };
    }

    fromCanvas(cx, cy) {
        return {
            x: (cx - this.offsetX) / this.scale,
            y: (cy - this.offsetY) / this.scale,
        };
    }

    drawGrid(cw, ch, minX, minY, maxX, maxY) {
        this.ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        this.ctx.lineWidth = 0.5;
        const step = 50; // 50cm grid
        for (let gx = Math.floor(minX / step) * step; gx <= maxX + step; gx += step) {
            const p = this.toCanvas(gx, 0);
            this.ctx.beginPath();
            this.ctx.moveTo(p.x, 0);
            this.ctx.lineTo(p.x, ch);
            this.ctx.stroke();
        }
        for (let gy = Math.floor(minY / step) * step; gy <= maxY + step; gy += step) {
            const p = this.toCanvas(0, gy);
            this.ctx.beginPath();
            this.ctx.moveTo(0, p.y);
            this.ctx.lineTo(cw, p.y);
            this.ctx.stroke();
        }
    }

    drawPolygon() {
        if (this.vertices.length < 3) return;

        this.ctx.beginPath();
        const first = this.toCanvas(this.vertices[0].x, this.vertices[0].y);
        this.ctx.moveTo(first.x, first.y);
        for (let i = 1; i < this.vertices.length; i++) {
            const p = this.toCanvas(this.vertices[i].x, this.vertices[i].y);
            this.ctx.lineTo(p.x, p.y);
        }
        this.ctx.closePath();

        // Fill
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fill();

        // Walls
        this.ctx.strokeStyle = '#e2e8f0';
        this.ctx.lineWidth = 3;
        this.ctx.stroke();
    }

    drawWallLabels() {
        this.ctx.font = '11px Inter, sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';

        for (let i = 0; i < this.vertices.length; i++) {
            const j = (i + 1) % this.vertices.length;
            const v1 = this.vertices[i], v2 = this.vertices[j];
            const midX = (v1.x + v2.x) / 2;
            const midY = (v1.y + v2.y) / 2;
            const mid = this.toCanvas(midX, midY);

            const dx = v2.x - v1.x, dy = v2.y - v1.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            // Normal direction (perpendicular outward)
            const nx = -dy / len, ny = dx / len;

            const labelDist = 18;
            const lx = mid.x + nx * labelDist;
            const ly = mid.y + ny * labelDist;

            // Wall index badge
            this.ctx.fillStyle = 'rgba(99, 102, 241, 0.25)';
            const text = `P${i + 1}: ${Math.round(len)} cm`;
            const tw = this.ctx.measureText(text).width + 12;
            this.ctx.beginPath();
            this.ctx.roundRect(lx - tw / 2, ly - 9, tw, 18, 4);
            this.ctx.fill();

            this.ctx.fillStyle = '#c7c7e0';
            this.ctx.fillText(text, lx, ly);
        }
    }

    drawVertices() {
        for (let i = 0; i < this.vertices.length; i++) {
            const p = this.toCanvas(this.vertices[i].x, this.vertices[i].y);
            const isHover = i === this.hoverIndex;
            const isDrag = i === this.dragIndex;

            // Outer glow
            if (isHover || isDrag) {
                this.ctx.fillStyle = 'rgba(99, 102, 241, 0.3)';
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
                this.ctx.fill();
            }

            // Main dot
            this.ctx.fillStyle = isDrag ? '#a78bfa' : isHover ? '#8b5cf6' : '#6366f1';
            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
            this.ctx.fill();

            // White border
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();

            // Vertex label
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 9px Inter, sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(`V${i + 1}`, p.x, p.y);
        }
    }

    drawOpenings() {
        for (const op of this.openings) {
            if (op.wall >= this.vertices.length) continue;
            const j = (op.wall + 1) % this.vertices.length;
            const v1 = this.vertices[op.wall];
            const v2 = this.vertices[j];

            const dx = v2.x - v1.x, dy = v2.y - v1.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) continue;

            const ux = dx / len, uy = dy / len;

            // Start and end of opening along the wall
            const s1x = v1.x + ux * op.offset;
            const s1y = v1.y + uy * op.offset;
            const s2x = s1x + ux * op.width;
            const s2y = s1y + uy * op.width;

            const p1 = this.toCanvas(s1x, s1y);
            const p2 = this.toCanvas(s2x, s2y);

            // Clear wall segment
            this.ctx.strokeStyle = '#0f0f1a';
            this.ctx.lineWidth = 5;
            this.ctx.beginPath();
            this.ctx.moveTo(p1.x, p1.y);
            this.ctx.lineTo(p2.x, p2.y);
            this.ctx.stroke();

            if (op.type === 'door') {
                // Door arc
                this.ctx.strokeStyle = '#f59e0b';
                this.ctx.lineWidth = 1.5;
                this.ctx.setLineDash([4, 4]);
                const arcR = op.width * this.scale;
                const baseAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
                this.ctx.beginPath();
                this.ctx.arc(p1.x, p1.y, arcR, baseAngle - Math.PI / 2, baseAngle);
                this.ctx.stroke();
                this.ctx.setLineDash([]);

                // Label
                const midx = (p1.x + p2.x) / 2, midy = (p1.y + p2.y) / 2;
                const nx = -uy, ny = ux;
                this.ctx.font = '14px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('🚪', midx + nx * 18 * this.scale / Math.abs(this.scale), midy + ny * 18 * this.scale / Math.abs(this.scale));
            } else {
                // Window — double line
                const nx = -uy, ny = ux;
                const t = 5;
                this.ctx.strokeStyle = '#38bdf8';
                this.ctx.lineWidth = 2;
                // Outer
                this.ctx.beginPath();
                this.ctx.moveTo(p1.x + nx * t, p1.y + ny * t);
                this.ctx.lineTo(p2.x + nx * t, p2.y + ny * t);
                this.ctx.stroke();
                // Inner
                this.ctx.beginPath();
                this.ctx.moveTo(p1.x - nx * t, p1.y - ny * t);
                this.ctx.lineTo(p2.x - nx * t, p2.y - ny * t);
                this.ctx.stroke();
                // Caps
                this.ctx.beginPath();
                this.ctx.moveTo(p1.x + nx * t, p1.y + ny * t);
                this.ctx.lineTo(p1.x - nx * t, p1.y - ny * t);
                this.ctx.stroke();
                this.ctx.beginPath();
                this.ctx.moveTo(p2.x + nx * t, p2.y + ny * t);
                this.ctx.lineTo(p2.x - nx * t, p2.y - ny * t);
                this.ctx.stroke();
                // Center divider
                const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
                this.ctx.beginPath();
                this.ctx.moveTo(mx + nx * t, my + ny * t);
                this.ctx.lineTo(mx - nx * t, my - ny * t);
                this.ctx.stroke();

                // Label
                this.ctx.font = '13px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('🪟', mx + nx * 18, my + ny * 18);
            }
        }
    }

    // ===== Interaction =====

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        return {
            x: (e.clientX - rect.left),
            y: (e.clientY - rect.top),
        };
    }

    findVertex(mx, my) {
        const threshold = 15;
        for (let i = 0; i < this.vertices.length; i++) {
            const p = this.toCanvas(this.vertices[i].x, this.vertices[i].y);
            const dist = Math.sqrt((mx - p.x) ** 2 + (my - p.y) ** 2);
            if (dist < threshold) return i;
        }
        return -1;
    }

    onMouseDown(e) {
        const { x, y } = this.getMousePos(e);
        const idx = this.findVertex(x, y);
        if (idx >= 0) {
            this.dragIndex = idx;
            this.canvas.style.cursor = 'grabbing';
        }
    }

    onMouseMove(e) {
        const { x, y } = this.getMousePos(e);

        if (this.dragIndex >= 0) {
            // Dragging a vertex
            const pos = this.fromCanvas(x, y);
            // Snap to grid (10cm)
            this.vertices[this.dragIndex].x = Math.round(pos.x / 10) * 10;
            this.vertices[this.dragIndex].y = Math.round(pos.y / 10) * 10;
            this.render();
            this.notifyChange();
        } else {
            // Hover detection
            const idx = this.findVertex(x, y);
            if (idx !== this.hoverIndex) {
                this.hoverIndex = idx;
                this.canvas.style.cursor = idx >= 0 ? 'grab' : 'default';
                this.render();
            }
        }
    }

    onMouseUp() {
        this.dragIndex = -1;
        this.canvas.style.cursor = this.hoverIndex >= 0 ? 'grab' : 'default';
    }

    hideTooltip() {
        if (this.tooltip) this.tooltip.className = 'canvas-tooltip';
    }

    notifyChange() {
        if (this.onChange) this.onChange(this.getRoomData());
    }

    /**
     * Add an opening (door or window) to a wall
     */
    addOpening(type, wallIndex, offset, width) {
        this.openings.push({ type, wall: wallIndex, offset, width });
        this.render();
        this.notifyChange();
    }

    /**
     * Remove an opening by index
     */
    removeOpening(index) {
        this.openings.splice(index, 1);
        this.render();
        this.notifyChange();
    }

    /**
     * Update an existing opening
     */
    updateOpening(index, props) {
        Object.assign(this.openings[index], props);
        this.render();
        this.notifyChange();
    }
}
