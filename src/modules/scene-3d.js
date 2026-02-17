/**
 * Scene 3D — Rendering kitchen in 3D using Three.js
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class Scene3D {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.roomGroup = null;
        this.frameId = null;

        this.init();
    }

    init() {
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;

        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a14);

        // Camera
        this.camera = new THREE.PerspectiveCamera(45, width / height, 1, 5000);
        this.camera.position.set(0, 400, 600); // Isometric-ish view
        this.camera.lookAt(0, 0, 0);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.container.appendChild(this.renderer.domElement);

        // Controls
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.minDistance = 100;
        this.controls.maxDistance = 2000;

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(200, 500, 300);
        dirLight.castShadow = true;
        this.scene.add(dirLight);

        // Helpers
        // const grid = new THREE.GridHelper(1000, 20, 0x444444, 0x222222);
        // this.scene.add(grid);

        // Render loop
        this.animate = this.animate.bind(this);
        this.animate();

        // Resize
        window.addEventListener('resize', () => this.onResize());
    }

    renderRoom(roomData, layout) {
        // Clear previous
        if (this.roomGroup) {
            this.scene.remove(this.roomGroup);
            // Dispose geometries/materials to avoid leak (simplified here)
        }

        this.roomGroup = new THREE.Group();
        this.scene.add(this.roomGroup);

        // 1. FLOOR
        const floorShape = new THREE.Shape();
        if (roomData.vertices.length > 0) {
            floorShape.moveTo(roomData.vertices[0].x, -roomData.vertices[0].y); // Invert Y for 3D coordinate system match?
            // Actually, usually canvas Y is down, 3D Y is up. Let's map canvas X->X, canvas Y->Z.
            // So vertex (x, y) -> (x, 0, y).
            // But shape is 2D. 
            // We'll draw on X-Z plane.
        }

        // Let's restart shape logic: move to (x, z)
        floorShape.moveTo(roomData.vertices[0].x, roomData.vertices[0].y);
        for (let i = 1; i < roomData.vertices.length; i++) {
            floorShape.lineTo(roomData.vertices[i].x, roomData.vertices[i].y);
        }
        floorShape.lineTo(roomData.vertices[0].x, roomData.vertices[0].y);

        const floorGeom = new THREE.ExtrudeGeometry(floorShape, { depth: 5, bevelEnabled: false });
        // Rotate to be flat on ground. Extrude goes along Z. We want it flat.
        // By default Extrude creates geometry in XY plane and extrudes in Z.
        // We want floor on XZ plane. So rotate -90 deg X.
        floorGeom.rotateX(Math.PI / 2);
        floorGeom.translate(0, -5, 0); // Move down so floor top is at y=0

        const floorMat = new THREE.MeshStandardMaterial({ color: 0x2d2d44, roughness: 0.8 });
        const floor = new THREE.Mesh(floorGeom, floorMat);
        floor.receiveShadow = true;
        this.roomGroup.add(floor);

        // Center scene
        const box = new THREE.Box3().setFromObject(floor);
        const center = box.getCenter(new THREE.Vector3());
        // Move room group so center is at 0,0,0
        this.roomGroup.position.x = -center.x;
        this.roomGroup.position.z = -center.z;

        // 2. WALLS
        const wallHeight = roomData.roomHeight || 250;
        const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide });

        roomData.walls.forEach((wall, i) => {
            const v1 = wall.start;
            const v2 = wall.end;
            const len = wall.length;
            const angle = Math.atan2(v2.y - v1.y, v2.x - v1.x);

            // Create wall shape
            const wallShape = new THREE.Shape();
            wallShape.moveTo(0, 0);
            wallShape.lineTo(len, 0);
            wallShape.lineTo(len, wallHeight);
            wallShape.lineTo(0, wallHeight);
            wallShape.lineTo(0, 0);

            // Holes (Windows/Doors)
            const holes = [];
            if (wall.openings) {
                wall.openings.forEach(op => {
                    const hole = new THREE.Path();
                    // Window/Door rect in wall coordinates (x=offset, y=elevation)
                    const x = op.offset;
                    const w = op.width;
                    let y = 0, h = 210; // Door defaults
                    if (op.type === 'window') {
                        y = 100; // Window sill
                        h = 120; // Height
                    }

                    hole.moveTo(x, y);
                    hole.lineTo(x + w, y);
                    hole.lineTo(x + w, y + h);
                    hole.lineTo(x, y + h);
                    hole.lineTo(x, y);
                    wallShape.holes.push(hole);
                });
            }

            const wallGeom = new THREE.ExtrudeGeometry(wallShape, { depth: 10, bevelEnabled: false });
            // By default shape is in XY. We want it standing up along the wall line.
            // Wall line is from (v1.x, v1.y) to (v2.x, v2.y) in 2D (which is X, Z in 3D).

            // First, translate geometry so its start is at 0,0.
            // Then rotate Y to align with wall direction.
            // Then translate to v1 position.

            // Shape key: X is horizontal length, Y is vertical height.
            // Extrusion depth is Z (thickness).
            // We want Z (thickness) to go "outwards". 
            // But which way is "out"?
            // Room polygon is usually CCW or CW. Let's assume calculate wall vectors.

            const mesh = new THREE.Mesh(wallGeom, wallMat);

            // Rotate to stand up (X remains X, Y becomes Y-up).
            // Actually Extrude geometry is already in XY plane.
            // We just need to rotate it around Y to match wall angle? 
            // No, the wall is vertical.
            // Shape X axis -> Wall Length direction.
            // Shape Y axis -> Wall Height direction (World Y).
            // We need to rotate the mesh around Y axis so its X axis matches the wall vector.

            mesh.rotation.y = -angle; // ThreeJS rotation is CCW? Canvas is CW Y-down.
            // Canvas Y down means angle increases CW.
            // ThreeJS Y up means angle increases CCW.
            // Conversion:
            // v1 (x, y) -> 3D (x, 0, y).
            // v2 (x2, y2) -> 3D (x2, 0, y2).
            // angle = atan2(y2-y1, x2-x1).
            // In 3D X-Z plane, angle from X is atan2(z, x).
            // So if canvas angle is `a`, 3D angle is `a`.
            // Mesh default orientation: facing +Z. 
            // No, Shape is in XY plane. X=length, Y=height.
            // We need to rotate mesh -90 X to make it stand up? No.
            // It IS standing up (in XY plane).
            // But we need it in XZ plane. 
            // Wait.
            // Shape X = horizontal. Shape Y = vertical.
            // World Y is vertical. So Shape Y matches World Y.
            // Shape X needs to match Wall Vector in XZ plane.
            // Wall Vector angle is `angle`.
            // So we rotate around Y axis by `-angle`.

            mesh.rotation.y = -angle;

            // Wait, canvas Y is down.
            // (10, 10) is "below" (10, 0).
            // In 3D (x, z), (10, 10) is "behind" (10, 0) if +Z is towards viewer?
            // Let's stick to direct mapping: Canvas X -> 3D X. Canvas Y -> 3D Z.
            // Angle in canvas: atan2(dy, dx).
            // Angle in 3D (XZ): atan2(dz, dx).
            // They are identical.

            mesh.position.set(v1.x, 0, v1.y);

            // Thickness handling
            // We want thickness to go "outward".
            // If polygon is CCW, normal is "right" (-dy, dx).
            // We extruded by depth 10 (positive Z in local shape coordinates).
            // Local Z is perpendicular to X(length) and Y(height).
            // So local Z is horizontal perpendicular to wall.
            // If we rotate by -angle, local Z points...

            // Let's rely on DoubleSide material and fix if needed.

            mesh.castShadow = true;
            mesh.receiveShadow = true;
            this.roomGroup.add(mesh);
        });

        // 3. MODULES
        if (layout && layout.modules) {
            layout.modules.forEach(mod => {
                const wall = roomData.walls[mod.wall];
                // Calculate position considering wall angle
                // Canvas: v1 + offset * vector
                const v1 = wall.start;
                const v2 = wall.end;
                const dx = v2.x - v1.x;
                const dy = v2.y - v1.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const ux = dx / dist;
                const uy = dy / dist;

                const mx = v1.x + ux * (mod.offset + mod.width / 2);
                const my = v1.y + uy * (mod.offset + mod.width / 2);

                // Angle
                const angle = Math.atan2(dy, dx);

                // Colors
                let color = 0x6366f1; // base
                if (mod.type === 'tall' || mod.isColumn) color = 0x818cf8;
                if (mod.type === 'sink') color = 0x38bdf8;
                if (mod.type === 'hob') color = 0xf59e0b;
                if (mod.type === 'fridge') color = 0xa78bfa;

                // Geometry
                const height = mod.height || (mod.type === 'base' ? 85 : 220);
                const geom = new THREE.BoxGeometry(mod.width, height, mod.depth);
                const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1 });
                const mesh = new THREE.Mesh(geom, mat);

                // Position
                // Center of box is at (0,0,0).
                // We want bottom of box at Y=0. So Y = height/2.
                // We want center X,Z to be at calculated position adjusted for depth.
                // Module is placed "against" the wall.
                // Wall line is at (mx, my) in 2D.
                // Depth vector is perpendicular to wall inward.
                // Polygon is CCW? If so normal is (-uy, ux).
                // Let's assume standard CCW winding -> Normal is inward (-uy, ux).
                // Center should be: (mx, my) + normal * depth/2.

                // Check polygon winding... assume user draws CCW or algorithm handles it.
                // For now use a fixed normal direction and flip if needed.
                // The walls table usually goes CCW.
                // Normal inward = (-uy, ux).

                const nx = -uy;
                const ny = ux;

                const cx = mx + nx * (mod.depth / 2);
                const cy = my + ny * (mod.depth / 2);

                mesh.position.set(cx, height / 2, cy);
                mesh.rotation.y = -angle;

                mesh.castShadow = true;
                mesh.receiveShadow = true;

                this.roomGroup.add(mesh);

                // Add icon/emoji? Too complex for now. Canvas has it.
            });
        }
    }

    animate() {
        this.frameId = requestAnimationFrame(this.animate);
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    onResize() {
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        this.renderer.setSize(width, height);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
    }

    dispose() {
        cancelAnimationFrame(this.frameId);
        // ... clean up logic
    }
}
