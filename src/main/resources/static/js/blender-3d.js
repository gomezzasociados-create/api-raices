import * as THREE from 'three';
import { loadSharedGlb } from './catalog-holo-3d.js?v=20';

const BLENDER_GLB_URL = '/licuadora-3d.glb?v=1';

const CUP_MODELS_BY_TONE = {
    green: '/detox-3d.glb?v=4',
    red: '/cardio-3d.glb?v=4',
    purple: '/purple-3d.glb?v=3',
    orange: '/desparasitante-3d.glb?v=3',
    cream: '/gainer-3d.glb?v=4',
    dark: '/black-3d.glb?v=3'
};

function classifyIngredient(name) {
    const n = String(name || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    if (n.includes('leche') || n.includes('kefir') || n.includes('agua')) {
        const isWater = n.includes('agua');
        return { kind: 'liquid', color: isWater ? 0xbae6fd : 0xfef9e7, tone: 'cream', count: 1 };
    }
    if (n.includes('platano') || n.includes('banana')) {
        return { kind: 'banana', color: 0xfde047, innerColor: 0xfef9c3, tone: 'cream', count: 3 };
    }
    if (n.includes('pina')) {
        return { kind: 'wedge', color: 0xfacc15, innerColor: 0xfef08a, tone: 'orange', count: 3 };
    }
    if (n.includes('mango') || n.includes('naranja') || n.includes('durazno') || n.includes('papaya') || n.includes('calabaza') || n.includes('zapallo') || n.includes('zanahoria')) {
        return { kind: 'wedge', color: 0xf97316, innerColor: 0xfdba74, tone: 'orange', count: 3 };
    }
    if (n.includes('frutilla') || n.includes('fresa')) {
        return { kind: 'berry', color: 0xef4444, innerColor: 0xfca5a5, tone: 'red', count: 3 };
    }
    if (n.includes('arandano') || n.includes('mora') || n.includes('acai') || n.includes('uva')) {
        return { kind: 'small_berry', color: 0x6d28d9, innerColor: 0xa78bfa, tone: 'purple', count: 4 };
    }
    if (n.includes('betarraga') || n.includes('remolacha')) {
        return { kind: 'cube', color: 0xbe123c, innerColor: 0xf43f5e, tone: 'red', count: 3 };
    }
    if (n.includes('espinaca') || n.includes('aloe') || n.includes('cilantro') || n.includes('matcha') || n.includes('espirulina')) {
        return { kind: 'leaf', color: 0x16a34a, innerColor: 0x4ade80, tone: 'green', count: 3 };
    }
    if (n.includes('palta') || n.includes('aguacate')) {
        return { kind: 'wedge', color: 0x84cc16, innerColor: 0xd9f99d, tone: 'green', count: 2 };
    }
    if (n.includes('manzana')) {
        const isGreen = n.includes('verde');
        return { kind: 'wedge', color: isGreen ? 0x65a30d : 0xdc2626, innerColor: 0xfef9c3, tone: isGreen ? 'green' : 'red', count: 3 };
    }
    if (n.includes('cacao') || n.includes('chocolate') || n.includes('cafe')) {
        return { kind: 'powder', color: 0x5c2d16, innerColor: 0x92400e, tone: 'dark', count: 4 };
    }
    if (n.includes('chia') || n.includes('linaza')) {
        return { kind: 'seeds', color: 0x1f2937, innerColor: 0x4b5563, tone: 'cream', count: 5 };
    }
    if (n.includes('avena') || n.includes('cereal') || n.includes('nuez') || n.includes('mani') || n.includes('pistacho')) {
        return { kind: 'flakes', color: 0xd97706, innerColor: 0xfde68a, tone: 'cream', count: 4 };
    }
    if (n.includes('miel') || n.includes('curcuma') || n.includes('jengibre')) {
        return { kind: 'drop', color: 0xf59e0b, innerColor: 0xfcd34d, tone: 'orange', count: 3 };
    }
    return { kind: 'berry', color: 0x22c55e, innerColor: 0x86efac, tone: 'green', count: 3 };
}

function createProceduralIngredientMesh(spec) {
    const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: spec.kind === 'drop' || spec.kind === 'liquid' ? 0.15 : 0.55,
        metalness: 0.04
    });

    if (spec.kind === 'banana') {
        const g = new THREE.CylinderGeometry(0.036, 0.036, 0.022, 14);
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: spec.innerColor, roughness: 0.5 }));
        m.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
        return m;
    }
    if (spec.kind === 'leaf') {
        const g = new THREE.SphereGeometry(0.048, 10, 8);
        g.scale(1.2, 0.16, 0.8);
        const m = new THREE.Mesh(g, mat);
        m.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
        return m;
    }
    if (spec.kind === 'wedge') {
        const g = new THREE.BoxGeometry(0.055, 0.038, 0.045);
        const m = new THREE.Mesh(g, mat);
        m.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
        return m;
    }
    if (spec.kind === 'small_berry' || spec.kind === 'seeds') {
        const r = spec.kind === 'seeds' ? 0.015 : 0.028;
        return new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), mat);
    }
    if (spec.kind === 'flakes' || spec.kind === 'powder') {
        const g = new THREE.DodecahedronGeometry(spec.kind === 'powder' ? 0.022 : 0.030, 0);
        g.scale(1.1, 0.45, 1.0);
        return new THREE.Mesh(g, mat);
    }
    if (spec.kind === 'cube') {
        return new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.044, 0.044), mat);
    }
    if (spec.kind === 'drop') {
        const g = new THREE.SphereGeometry(0.03, 12, 12);
        g.scale(0.85, 1.25, 0.85);
        return new THREE.Mesh(g, mat);
    }
    // berry default
    const g = new THREE.ConeGeometry(0.036, 0.056, 12);
    const m = new THREE.Mesh(g, mat);
    m.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
    return m;
}

function applyCrystalJarShader(material, minY, maxY) {
    if (!material) return;
    const h = Math.max(0.001, maxY - minY);
    const jarStart = minY + h * 0.37;
    const jarEnd = minY + h * 0.85;

    material.transparent = true;
    material.roughness = Math.min(typeof material.roughness === 'number' ? material.roughness : 0.22, 0.24);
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
                    vec3 crystalTint = vec3(0.78, 0.97, 1.0);
                    gl_FragColor.rgb = mix(gl_FragColor.rgb, crystalTint, fresnel * 0.68 * inJar);
                    gl_FragColor.rgb += crystalTint * fresnel * 0.26 * inJar;
                    float glassAlpha = mix(1.0, clamp(0.18 + fresnel * 0.64, 0.18, 0.86), inJar);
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

    const statusBadge = document.createElement('div');
    statusBadge.style.cssText =
        'position:absolute;bottom:10px;left:50%;transform:translateX(-50%);z-index:4;padding:4px 14px;' +
        'border-radius:999px;background:rgba(2,18,14,0.82);border:1px solid rgba(0,240,255,0.45);' +
        'color:#7df9ff;font-family:Orbitron,sans-serif;font-size:0.7rem;font-weight:800;letter-spacing:0.8px;' +
        'pointer-events:none;display:none;white-space:nowrap;box-shadow:0 0 14px rgba(0,240,255,0.28);';
    containerEl.appendChild(statusBadge);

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

    scene.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.5));
    const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.6);
    keyLight.position.set(2.2, 3.0, 2.8);
    scene.add(keyLight);

    const rimCyan = new THREE.DirectionalLight(0x00f0ff, 1.1);
    rimCyan.position.set(-2.2, 1.5, -1.6);
    scene.add(rimCyan);

    const rimGold = new THREE.DirectionalLight(0xffd700, 0.7);
    rimGold.position.set(2.0, -0.5, -1.8);
    scene.add(rimGold);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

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

    const jarContentGroup = new THREE.Group();
    blenderPivot.add(jarContentGroup);

    // Líquido principal dentro del vaso
    const liquidMat = new THREE.MeshPhysicalMaterial({
        color: 0x22c55e,
        roughness: 0.16,
        metalness: 0.0,
        transparent: true,
        opacity: 0.88,
        clearcoat: 0.9
    });
    const liquidGeo = new THREE.CylinderGeometry(0.24, 0.17, 1.0, 32);
    liquidGeo.translate(0, 0.5, 0);
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
    liquidMesh.position.y = -0.18;
    liquidMesh.scale.y = 0.001;
    liquidMesh.visible = false;
    jarContentGroup.add(liquidMesh);

    // Remolino / vórtice de sabor 3D (espiral + espuma superior)
    const vortexGroup = new THREE.Group();
    vortexGroup.position.y = -0.15;
    vortexGroup.visible = false;
    jarContentGroup.add(vortexGroup);

    const foamMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.35,
        transparent: true,
        opacity: 0.75
    });
    const foamRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.032, 10, 32), foamMat);
    foamRing.rotation.x = Math.PI / 2;
    vortexGroup.add(foamRing);

    const swirlStreaks = [];
    for (let s = 0; s < 5; s++) {
        const streakGeo = new THREE.TorusGeometry(0.11 + s * 0.022, 0.014, 8, 24, Math.PI * 1.35);
        const streakMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.65
        });
        const streak = new THREE.Mesh(streakGeo, streakMat);
        streak.rotation.x = Math.PI / 2;
        streak.position.y = 0.06 + s * 0.085;
        streak.rotation.z = s * 1.1;
        vortexGroup.add(streak);
        swirlStreaks.push({ mesh: streak, mat: streakMat, baseY: streak.position.y, speed: 9 + s * 2.2 });
    }

    // Cuchillas metálicas
    const bladesGroup = new THREE.Group();
    bladesGroup.position.y = -0.15;
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16 });
    for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.04), bladeMat);
        b.rotation.y = (i * Math.PI) / 2;
        b.rotation.z = i % 2 === 0 ? 0.25 : -0.25;
        b.position.x = Math.cos((i * Math.PI) / 2) * 0.07;
        b.position.z = Math.sin((i * Math.PI) / 2) * 0.07;
        bladesGroup.add(b);
    }
    jarContentGroup.add(bladesGroup);

    const chunksGroup = new THREE.Group();
    jarContentGroup.add(chunksGroup);
    const chunkItems = [];

    // Vaso 3D oficial RAÍCES para el servido final
    const servedCupGroup = new THREE.Group();
    servedCupGroup.position.set(0.62, -0.32, 0.18);
    servedCupGroup.scale.setScalar(0.001);
    servedCupGroup.visible = false;
    stageGroup.add(servedCupGroup);

    // Chorro líquido 3D al servir de la licuadora al vaso RAÍCES
    const pourCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, 0.34, 0.06),
        new THREE.Vector3(0.32, 0.28, 0.12),
        new THREE.Vector3(0.56, 0.02, 0.17),
        new THREE.Vector3(0.62, -0.28, 0.18)
    ]);
    const pourStreamMat = new THREE.MeshPhysicalMaterial({
        color: 0x22c55e,
        roughness: 0.15,
        transparent: true,
        opacity: 0.92
    });
    const pourStreamMesh = new THREE.Mesh(new THREE.TubeGeometry(pourCurve, 24, 0.032, 10, false), pourStreamMat);
    pourStreamMesh.visible = false;
    stageGroup.add(pourStreamMesh);

    let targetFill = 0;
    let currentFill = 0;
    let targetLiquidColor = new THREE.Color(0x22c55e);
    let dominantTone = 'green';
    let lastIngredientKey = '';

    // Estados de animación: 'IDLE' | 'BLENDING' | 'POURING' | 'SERVED'
    let animPhase = 'IDLE';
    let phaseStart = 0;
    let blendResolve = null;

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

    function clearServedCup() {
        while (servedCupGroup.children.length > 0) {
            servedCupGroup.remove(servedCupGroup.children[0]);
        }
        servedCupGroup.visible = false;
        servedCupGroup.scale.setScalar(0.001);
        pourStreamMesh.visible = false;
        blenderPivot.position.set(0, 0, 0);
        blenderPivot.rotation.z = 0;
    }

    function syncIngredients(items) {
        const list = Array.isArray(items) ? items : [];
        let totalPortions = 0;
        let rSum = 0, gSum = 0, bSum = 0;
        const toneCounts = {};
        const desiredSpecs = [];

        list.forEach((it) => {
            const qty = Math.max(0, Number(it.cantidad) || 0);
            if (qty <= 0) return;
            totalPortions += qty;
            const spec = classifyIngredient(it.nombre);
            const c = new THREE.Color(spec.color);
            rSum += c.r * qty;
            gSum += c.g * qty;
            bSum += c.b * qty;
            toneCounts[spec.tone] = (toneCounts[spec.tone] || 0) + qty;

            const nMeshes = Math.min(qty * spec.count, 8);
            for (let k = 0; k < nMeshes; k++) {
                desiredSpecs.push({ ...spec, nombre: it.nombre });
            }
        });

        let bestTone = 'green';
        let bestScore = -1;
        for (const [tone, score] of Object.entries(toneCounts)) {
            if (score > bestScore) {
                bestScore = score;
                bestTone = tone;
            }
        }
        dominantTone = bestTone;

        targetFill = Math.min(1.0, totalPortions / 5.5);
        if (totalPortions > 0) {
            targetLiquidColor.setRGB(rSum / totalPortions, gSum / totalPortions, bSum / totalPortions);
            // Colorear las vetas del remolino con los ingredientes reales
            swirlStreaks.forEach((st, idx) => {
                const sp = desiredSpecs[idx % Math.max(1, desiredSpecs.length)];
                st.mat.color.setHex(sp ? sp.color : 0xffffff);
            });
        }

        const keyNow = list.map((x) => `${x.nombre}:${x.cantidad}`).join('|');
        if (keyNow !== lastIngredientKey) {
            lastIngredientKey = keyNow;
            while (chunkItems.length > 0) {
                const rem = chunkItems.pop();
                chunksGroup.remove(rem.mesh);
                rem.mesh.geometry.dispose();
                rem.mesh.material.dispose();
            }
            desiredSpecs.slice(0, 28).forEach((spec) => {
                const mesh = createProceduralIngredientMesh(spec);
                const angle = Math.random() * Math.PI * 2;
                const rad = 0.03 + Math.random() * 0.13;
                mesh.position.set(Math.cos(angle) * rad, 0.72 + Math.random() * 0.15, Math.sin(angle) * rad);
                chunksGroup.add(mesh);
                chunkItems.push({
                    mesh,
                    angle,
                    radius: rad,
                    baseScale: 1,
                    targetY: -0.10 + Math.min(0.60, targetFill * 0.56) * (0.20 + Math.random() * 0.75),
                    speed: 1.5 + Math.random() * 1.8,
                    phase: Math.random() * Math.PI * 2
                });
            });
        }
    }

    function triggerBlend(durationMs = 3400) {
        return new Promise((resolve) => {
            clearServedCup();
            animPhase = 'BLENDING';
            phaseStart = performance.now();
            blendResolve = resolve;

            // Pre-cargar el vaso oficial RAÍCES acorde al color del batido
            const cupUrl = CUP_MODELS_BY_TONE[dominantTone] || CUP_MODELS_BY_TONE.green;
            loadSharedGlb(cupUrl)
                .then(({ root, size, center }) => {
                    if (disposed) return;
                    const cupModel = root.clone();
                    const scale = size.y > 0 ? 1.15 / size.y : 1;
                    cupModel.scale.setScalar(scale);
                    cupModel.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
                    servedCupGroup.add(cupModel);
                })
                .catch(() => {});
        });
    }

    let modelLoaded = false;
    loadSharedGlb(BLENDER_GLB_URL)
        .then(({ root, size, center }) => {
            if (disposed) return;
            const model = root.clone();
            const targetH = 1.85;
            const scale = size.y > 0 ? targetH / size.y : 1;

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
        const elapsedPhase = (now - phaseStart) / 1000;

        if (animPhase === 'BLENDING') {
            statusBadge.style.display = 'block';
            statusBadge.textContent = '🌀 LICUANDO INGREDIENTES...';
            if (elapsedPhase >= 1.75) {
                animPhase = 'POURING';
                phaseStart = now;
            }
        } else if (animPhase === 'POURING') {
            statusBadge.style.display = 'block';
            statusBadge.textContent = '🥤 SIRVIENDO EN VASO RAÍCES...';
            if (elapsedPhase >= 1.25) {
                animPhase = 'SERVED';
                phaseStart = now;
            }
        } else if (animPhase === 'SERVED') {
            statusBadge.style.display = 'block';
            statusBadge.textContent = '✅ ¡BATIDO RAÍCES LISTO!';
            if (elapsedPhase >= 0.75) {
                animPhase = 'IDLE';
                statusBadge.style.display = 'none';
                if (blendResolve) {
                    const done = blendResolve;
                    blendResolve = null;
                    done();
                }
            }
        } else {
            statusBadge.style.display = 'none';
        }

        const isBlending = animPhase === 'BLENDING';
        const isPouring = animPhase === 'POURING';
        const isServed = animPhase === 'SERVED';

        // Nivel de líquido en la jarra (baja al servir)
        const effectiveTargetFill = isPouring
            ? Math.max(0.05, targetFill * (1 - Math.min(1, elapsedPhase / 1.15)))
            : isServed
            ? 0.02
            : targetFill;
        currentFill = THREE.MathUtils.lerp(currentFill, effectiveTargetFill, dt * 5.0);

        liquidMesh.visible = currentFill > 0.015;
        if (liquidMesh.visible) {
            liquidMesh.scale.y = Math.max(0.02, currentFill * 0.72);
            const rScale = 1 + currentFill * 0.14;
            liquidMesh.scale.x = rScale;
            liquidMesh.scale.z = rScale;
            liquidMat.color.lerp(targetLiquidColor, dt * 5.0);
        }

        // Remolino de sabor durante el licuado
        vortexGroup.visible = isBlending && currentFill > 0.02;
        if (vortexGroup.visible) {
            foamMat.color.copy(liquidMat.color).lerp(new THREE.Color(0xffffff), 0.55);
            foamRing.position.y = Math.max(0.08, currentFill * 0.68);
            foamRing.rotation.z += dt * 12;
            swirlStreaks.forEach((st) => {
                st.mesh.rotation.z += dt * st.speed;
                st.mesh.position.y = Math.min(currentFill * 0.65, st.baseY) + Math.sin(t * 14 + st.speed) * 0.02;
            });
        }

        // Cuchillas y trozos 3D
        bladesGroup.rotation.y += dt * (isBlending ? 38.0 : 1.1);
        chunkItems.forEach((ch) => {
            if (isBlending) {
                ch.angle += dt * (11.0 + ch.speed);
                const vortexR = Math.max(0.03, ch.radius * (1 - Math.min(0.65, elapsedPhase * 0.35)));
                ch.mesh.position.x = Math.cos(ch.angle) * vortexR;
                ch.mesh.position.z = Math.sin(ch.angle) * vortexR;
                const swirlY = -0.06 + Math.min(0.55, currentFill * 0.55) * (0.45 + 0.45 * Math.sin(t * 11 + ch.phase));
                ch.mesh.position.y = THREE.MathUtils.lerp(ch.mesh.position.y, swirlY, dt * 9);
                ch.mesh.rotation.x += dt * 10;
                ch.mesh.rotation.y += dt * 8;
                // Se van integrando al licuado
                const shrink = Math.max(0.18, 1 - elapsedPhase * 0.45);
                ch.mesh.scale.setScalar(shrink);
            } else if (isPouring || isServed) {
                ch.mesh.visible = false;
            } else {
                ch.mesh.visible = true;
                ch.mesh.scale.setScalar(1);
                const floatY = ch.targetY + Math.sin(t * 2.2 + ch.phase) * 0.018;
                ch.mesh.position.y = THREE.MathUtils.lerp(ch.mesh.position.y, floatY, dt * 5);
                ch.mesh.rotation.y += dt * 0.6;
            }
        });

        // Servido en el Vaso 3D RAÍCES
        if (isPouring || isServed) {
            blenderPivot.position.x = THREE.MathUtils.lerp(blenderPivot.position.x, -0.45, dt * 6);
            blenderPivot.rotation.z = THREE.MathUtils.lerp(blenderPivot.rotation.z, isPouring ? -0.32 : -0.08, dt * 6);

            servedCupGroup.visible = true;
            const cupScaleTarget = isServed ? 1.12 : 1.0;
            const curS = THREE.MathUtils.lerp(servedCupGroup.scale.x, cupScaleTarget, dt * 7);
            servedCupGroup.scale.setScalar(curS);
            servedCupGroup.rotation.y = Math.sin(t * 2.2) * 0.25;

            pourStreamMesh.visible = isPouring && elapsedPhase > 0.15;
            pourStreamMat.color.copy(liquidMat.color);
        } else {
            blenderPivot.position.x = isBlending ? Math.sin(t * 68) * 0.014 : THREE.MathUtils.lerp(blenderPivot.position.x, 0, dt * 6);
            blenderPivot.position.z = isBlending ? Math.cos(t * 60) * 0.014 : 0;
            blenderPivot.rotation.z = THREE.MathUtils.lerp(blenderPivot.rotation.z, 0, dt * 6);
            pourStreamMesh.visible = false;
            if (!dragging) {
                dragVel *= 0.9;
                manualYaw += dragVel;
            }
            const idleSway = Math.sin(t * 0.55) * 0.22;
            blenderPivot.rotation.y = manualYaw + idleSway;
        }

        ringMat.opacity = isBlending || isPouring ? 0.95 : 0.6 + 0.18 * Math.sin(t * 2.5);
        baseRing.rotation.z += dt * (isBlending ? 4.5 : 0.5);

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
