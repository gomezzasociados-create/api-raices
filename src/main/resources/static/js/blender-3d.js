import * as THREE from 'three';
import { loadSharedGlb } from './catalog-holo-3d.js?v=20';

const BLENDER_GLB_URL = '/licuadora-3d.glb?v=1';

const INGREDIENT_COLORS = [
    { keys: ['espinaca', 'matcha', 'aloe', 'cilantro', 'espirulina', 'verde', 'palta', 'aguacate'], color: 0x22c55e },
    { keys: ['frutilla', 'fresa', 'arandano', 'arándano', 'mora', 'betarraga', 'remolacha'], color: 0xe11d48 },
    { keys: ['uva', 'acai', 'açaí', 'morado', 'purple'], color: 0x9333ea },
    { keys: ['pina', 'piña', 'mango', 'naranja', 'zanahoria', 'curcuma', 'cúrcuma', 'jengibre', 'calabaza', 'zapallo', 'miel'], color: 0xf59e0b },
    { keys: ['cacao', 'chocolate', 'cafe', 'café', 'canela', 'mani', 'maní', 'nuez', 'nueces', 'pistacho'], color: 0x92400e },
    { keys: ['platano', 'plátano', 'banana', 'avena', 'leche', 'kefir', 'kéfir', 'coco', 'proteina', 'proteína', 'agua', 'chia', 'chía', 'linaza', 'stevia'], color: 0xfef3c7 }
];

function guessIngredientColor(name) {
    const n = String(name || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    for (const entry of INGREDIENT_COLORS) {
        if (entry.keys.some((k) => n.includes(k))) return entry.color;
    }
    return 0x34d399;
}

function applyCrystalJarShader(material, minY, maxY) {
    if (!material) return;
    const h = Math.max(0.001, maxY - minY);
    const jarStart = minY + h * 0.37;
    const jarEnd = minY + h * 0.85;

    material.transparent = true;
    material.roughness = Math.min(typeof material.roughness === 'number' ? material.roughness : 0.25, 0.28);
    material.needsUpdate = true;

    material.onBeforeCompile = (shader) => {
        shader.uniforms.uJarStart = { value: jarStart };
        shader.uniforms.uJarEnd = { value: jarEnd };

        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                `#include <common>
                varying float vBlenderLocalY;`
            )
            .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                vBlenderLocalY = position.y;`
            );

        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
                uniform float uJarStart;
                uniform float uJarEnd;
                varying float vBlenderLocalY;`
            )
            .replace(
                '#include <dithering_fragment>',
                `#include <dithering_fragment>
                float inJar = smoothstep(uJarStart - 0.02, uJarStart + 0.03, vBlenderLocalY)
                            * (1.0 - smoothstep(uJarEnd - 0.03, uJarEnd + 0.02, vBlenderLocalY));
                if (inJar > 0.01) {
                    vec3 nrm = normalize(vNormal);
                    vec3 viewD = normalize(vViewPosition);
                    float fresnel = pow(1.0 - abs(dot(nrm, viewD)), 2.1);
                    vec3 crystalTint = vec3(0.75, 0.97, 1.0);
                    gl_FragColor.rgb = mix(gl_FragColor.rgb, crystalTint, fresnel * 0.68 * inJar);
                    gl_FragColor.rgb += crystalTint * fresnel * 0.25 * inJar;
                    float glassAlpha = mix(1.0, clamp(0.20 + fresnel * 0.62, 0.20, 0.86), inJar);
                    gl_FragColor.a *= glassAlpha;
                }`
            );
    };
}

let activeInstance = null;

export function mountBlenderStage(containerEl) {
    if (!containerEl) return null;
    if (activeInstance) {
        activeInstance.dispose();
        activeInstance = null;
    }

    containerEl.innerHTML = '';

    const loaderEl = document.createElement('div');
    loaderEl.style.cssText =
        'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;pointer-events:none;z-index:2;';
    loaderEl.innerHTML =
        '<div style="width:46px;height:46px;border-radius:50%;border:3px solid rgba(0,240,255,0.2);border-top-color:#00f0ff;box-shadow:0 0 18px rgba(0,240,255,0.5);animation:spin 0.8s linear infinite;"></div>' +
        '<span style="font-family:Orbitron,sans-serif;font-size:0.75rem;color:#7df9ff;letter-spacing:1.2px;">CARGANDO LICUADORA 3D...</span>';
    containerEl.appendChild(loaderEl);

    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:100%;height:100%;display:block;cursor:grab;touch-action:pan-y;position:relative;z-index:1;';
    containerEl.appendChild(canvas);

    const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
    });
    const maxPr = window.innerWidth <= 768 ? 1 : 1.35;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0.35, 3.35);
    camera.lookAt(0, 0.05, 0);

    // Iluminación de estudio + neón
    scene.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.45));
    const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.6);
    keyLight.position.set(2.2, 3.0, 2.8);
    scene.add(keyLight);

    const rimCyan = new THREE.DirectionalLight(0x00f0ff, 1.1);
    rimCyan.position.set(-2.2, 1.5, -1.6);
    scene.add(rimCyan);

    const rimGold = new THREE.DirectionalLight(0xffd700, 0.65);
    rimGold.position.set(2.0, -0.5, -1.8);
    scene.add(rimGold);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Anillo neón en la base
    const baseY = -0.92;
    const ringMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.66, 64), ringMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = baseY;
    stageGroup.add(baseRing);

    const blenderPivot = new THREE.Group();
    stageGroup.add(blenderPivot);

    // Contenido interno de la jarra: líquido + cuchillas + trozos de ingredientes
    const jarContentGroup = new THREE.Group();
    blenderPivot.add(jarContentGroup);

    const liquidMat = new THREE.MeshPhysicalMaterial({
        color: 0x22c55e,
        roughness: 0.18,
        metalness: 0.0,
        transparent: true,
        opacity: 0.88,
        clearcoat: 0.85
    });
    const liquidGeo = new THREE.CylinderGeometry(0.24, 0.17, 1.0, 32);
    liquidGeo.translate(0, 0.5, 0); // pivote en la base del líquido
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
    liquidMesh.position.y = -0.18;
    liquidMesh.scale.y = 0.001;
    liquidMesh.visible = false;
    jarContentGroup.add(liquidMesh);

    // Cuchillas metálicas en la base del vaso
    const bladesGroup = new THREE.Group();
    bladesGroup.position.y = -0.15;
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
    for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.04), bladeMat);
        b.rotation.y = (i * Math.PI) / 2;
        b.rotation.z = i % 2 === 0 ? 0.25 : -0.25;
        b.position.x = Math.cos((i * Math.PI) / 2) * 0.07;
        b.position.z = Math.sin((i * Math.PI) / 2) * 0.07;
        bladesGroup.add(b);
    }
    jarContentGroup.add(bladesGroup);

    // Grupo de trozos 3D de ingredientes
    const chunksGroup = new THREE.Group();
    jarContentGroup.add(chunksGroup);
    const chunkItems = [];

    let targetFill = 0;
    let currentFill = 0;
    let targetLiquidColor = new THREE.Color(0x22c55e);
    let blendingUntil = 0;
    let blendResolve = null;

    // Control de rotación táctil / mouse
    let dragging = false;
    let lastX = 0;
    let manualYaw = 0;
    let dragVel = 0;

    canvas.addEventListener('pointerdown', (e) => {
        dragging = true;
        lastX = e.clientX;
        canvas.style.cursor = 'grabbing';
        canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        dragVel = dx * 0.012;
        manualYaw += dragVel;
    });
    const endDrag = () => {
        dragging = false;
        canvas.style.cursor = 'grab';
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    function syncIngredients(items) {
        const list = Array.isArray(items) ? items : [];
        let totalPortions = 0;
        let rSum = 0, gSum = 0, bSum = 0;
        const desiredChunks = [];

        list.forEach((it) => {
            const qty = Math.max(0, Number(it.cantidad) || 0);
            if (qty <= 0) return;
            totalPortions += qty;
            const hex = guessIngredientColor(it.nombre);
            const c = new THREE.Color(hex);
            rSum += c.r * qty;
            gSum += c.g * qty;
            bSum += c.b * qty;
            const countForItem = Math.min(qty * 2, 6);
            for (let k = 0; k < countForItem; k++) {
                desiredChunks.push(hex);
            }
        });

        targetFill = Math.min(1.0, totalPortions / 6);
        if (totalPortions > 0) {
            targetLiquidColor.setRGB(rSum / totalPortions, gSum / totalPortions, bSum / totalPortions);
        }

        // Ajustar trozos 3D visibles dentro del vaso
        while (chunkItems.length > desiredChunks.length) {
            const rem = chunkItems.pop();
            chunksGroup.remove(rem.mesh);
            rem.mesh.geometry.dispose();
            rem.mesh.material.dispose();
        }
        while (chunkItems.length < desiredChunks.length && chunkItems.length < 24) {
            const idx = chunkItems.length;
            const hex = desiredChunks[idx];
            const geo = idx % 2 === 0
                ? new THREE.SphereGeometry(0.042, 12, 12)
                : new THREE.DodecahedronGeometry(0.045, 0);
            const mat = new THREE.MeshStandardMaterial({
                color: hex,
                roughness: 0.45,
                metalness: 0.05
            });
            const mesh = new THREE.Mesh(geo, mat);
            const angle = Math.random() * Math.PI * 2;
            const rad = 0.04 + Math.random() * 0.12;
            mesh.position.set(Math.cos(angle) * rad, 0.72, Math.sin(angle) * rad);
            chunksGroup.add(mesh);
            chunkItems.push({
                mesh,
                angle,
                radius: rad,
                targetY: -0.10 + Math.min(0.62, targetFill * 0.58) * (0.25 + Math.random() * 0.7),
                speed: 1.4 + Math.random() * 1.4,
                phase: Math.random() * Math.PI * 2
            });
        }
    }

    function triggerBlend(durationMs = 2000) {
        return new Promise((resolve) => {
            blendingUntil = performance.now() + durationMs;
            blendResolve = resolve;
        });
    }

    let modelLoaded = false;
    loadSharedGlb(BLENDER_GLB_URL)
        .then(({ root, size, center }) => {
            if (disposed) return;
            const model = root.clone();
            const targetH = 1.85;
            const scale = size.y > 0 ? targetH / size.y : 1;

            // Medir bounding box original en espacio local del mesh para el shader de cristal
            const rawBox = new THREE.Box3().setFromObject(model);
            model.traverse((obj) => {
                if (obj.isMesh && obj.material) {
                    const mat = obj.material.clone();
                    if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
                    applyCrystalJarShader(mat, rawBox.min.y, rawBox.max.y);
                    obj.material = mat;
                    obj.renderOrder = 2;
                }
            });

            model.scale.setScalar(scale);
            model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
            blenderPivot.add(model);
            modelLoaded = true;
            if (loaderEl.parentNode) loaderEl.remove();
        })
        .catch((err) => {
            console.warn('[RAICES Blender3D] Error cargando licuadora:', err);
            if (loaderEl.parentNode) {
                loaderEl.innerHTML = '<i class="bi bi-cup-straw text-info" style="font-size:3rem;"></i>';
            }
        });

    let disposed = false;
    let rafId = null;
    const clock = new THREE.Clock();

    function resize() {
        const w = Math.max(200, containerEl.clientWidth || 340);
        const h = Math.max(220, containerEl.clientHeight || 340);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
    }
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(containerEl);

    function animate() {
        if (disposed) return;
        rafId = requestAnimationFrame(animate);
        if (document.hidden) return;

        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.elapsedTime;
        const now = performance.now();
        const isBlending = now < blendingUntil;

        if (!isBlending && blendResolve) {
            const done = blendResolve;
            blendResolve = null;
            done();
        }

        // Nivel y color del líquido interno
        currentFill = THREE.MathUtils.lerp(currentFill, targetFill, dt * 4.5);
        liquidMesh.visible = currentFill > 0.015;
        if (liquidMesh.visible) {
            liquidMesh.scale.y = Math.max(0.02, currentFill * 0.72);
            const rScale = 1 + currentFill * 0.14;
            liquidMesh.scale.x = rScale;
            liquidMesh.scale.z = rScale;
            liquidMat.color.lerp(targetLiquidColor, dt * 4.0);
        }

        // Cuchillas y remolino de ingredientes
        bladesGroup.rotation.y += dt * (isBlending ? 28.0 : 1.2);
        chunkItems.forEach((ch) => {
            if (isBlending) {
                ch.angle += dt * (8.5 + ch.speed);
                const vortexR = Math.max(0.05, ch.radius * 0.9);
                ch.mesh.position.x = Math.cos(ch.angle) * vortexR;
                ch.mesh.position.z = Math.sin(ch.angle) * vortexR;
                const swirlY = -0.08 + Math.min(0.55, currentFill * 0.55) * (0.5 + 0.5 * Math.sin(t * 9 + ch.phase));
                ch.mesh.position.y = THREE.MathUtils.lerp(ch.mesh.position.y, swirlY, dt * 8);
                ch.mesh.rotation.x += dt * 7;
                ch.mesh.rotation.y += dt * 6;
            } else {
                const floatY = ch.targetY + Math.sin(t * 2.2 + ch.phase) * 0.018;
                ch.mesh.position.y = THREE.MathUtils.lerp(ch.mesh.position.y, floatY, dt * 5);
                ch.mesh.rotation.y += dt * 0.6;
            }
        });

        // Vibración sutil al licuar + rotación suave
        if (!dragging) {
            dragVel *= 0.9;
            manualYaw += dragVel;
        }
        const idleSway = Math.sin(t * 0.55) * 0.22;
        blenderPivot.rotation.y = manualYaw + idleSway;
        blenderPivot.position.x = isBlending ? Math.sin(t * 65) * 0.012 : 0;
        blenderPivot.position.z = isBlending ? Math.cos(t * 58) * 0.012 : 0;

        ringMat.opacity = isBlending ? 0.95 : 0.6 + 0.18 * Math.sin(t * 2.5);
        baseRing.rotation.z += dt * (isBlending ? 4.0 : 0.5);

        if (modelLoaded || chunkItems.length > 0) {
            renderer.render(scene, camera);
        }
    }
    animate();

    const handle = {
        syncIngredients,
        triggerBlend,
        dispose: () => {
            disposed = true;
            if (rafId) cancelAnimationFrame(rafId);
            ro?.disconnect();
            renderer.dispose();
        }
    };
    activeInstance = handle;
    return handle;
}

window.RaicesBlender3D = {
    mount: mountBlenderStage
};
