import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const HOLO_MODELS = {
    detox: { url: '/detox-3d.glb?v=4', accent: 0x34d399, laser: 0x00f0ff, label: 'DETOX 3D' },
    cardio: { url: '/cardio-3d.glb?v=4', accent: 0xf43f5e, laser: 0x00f0ff, label: 'CARDIO 3D' },
    gainer: { url: '/gainer-3d.glb?v=4', accent: 0xfbbf24, laser: 0x00f0ff, label: 'GAINER 3D' },
    desparasitante: { url: '/desparasitante-3d.glb?v=3', accent: 0xf97316, laser: 0x00f0ff, label: 'DESPARASITANTE 3D' },
    black: { url: '/black-3d.glb?v=3', accent: 0x94a3b8, laser: 0x00f0ff, label: 'DARK DETOX 3D' },
    dark_defence: { url: '/dark-defence-3d.glb?v=3', accent: 0x22c55e, laser: 0x00f0ff, label: 'DARK DEFENCE 3D' },
    purple: { url: '/purple-3d.glb?v=3', accent: 0xc084fc, laser: 0x00f0ff, label: 'PURPLE DETOX 3D' },
    quelante: { url: '/quelante-3d.glb?v=3', accent: 0x38bdf8, laser: 0x00f0ff, label: 'QUELANTE 3D' },
    persea_tropical: { url: '/persea-tropical-3d.glb?v=1', accent: 0x84cc16, laser: 0x00f0ff, label: 'PERSEA TROPICAL 3D' },
    persea_tropico: { url: '/persea-tropico-3d.glb?v=1', accent: 0xfacc15, laser: 0x00f0ff, label: 'PERSEA TROPICO 3D' },
    persea_almendra: { url: '/persea-almendra-3d.glb?v=1', accent: 0xd97706, laser: 0x00f0ff, label: 'PERSEA ALMENDRA 3D' },
    persea_mani: { url: '/persea-mani-3d.glb?v=1', accent: 0xf59e0b, laser: 0x00f0ff, label: 'PERSEA MANÍ 3D' }
};

// Caché global compartida entre el catálogo y el asistente
const sharedCache = (window.__RAICES_GLB_CACHE__ = window.__RAICES_GLB_CACHE__ || {});
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
dracoLoader.preload();

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

// Pool de 8 descargas concurrentes para que todas las tarjetas visibles carguen en paralelo al instante
const MAX_CONCURRENT_GLB = 8;
let activeDownloads = 0;
const pendingJobs = [];
function pumpGlbQueue() {
    while (activeDownloads < MAX_CONCURRENT_GLB && pendingJobs.length > 0) {
        const job = pendingJobs.shift();
        activeDownloads++;
        job().finally(() => {
            activeDownloads--;
            pumpGlbQueue();
        });
    }
}

function orientModelUpright(root, urlHint = '') {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);

    const isPulp = /pulpa|pack/i.test(urlHint);
    // Si el modelo viene acostado (ej: bolsas/packs de pulpas horizontales), ponerlo vertical (+Y)
    if (size.y < Math.max(size.x, size.z) * 0.85 || (isPulp && size.y < Math.max(size.x, size.z))) {
        if (size.z >= size.x) {
            root.rotation.x = -Math.PI / 2;
        } else {
            root.rotation.z = Math.PI / 2;
        }
        root.updateMatrixWorld(true);
    }

    const finalBox = new THREE.Box3().setFromObject(root);
    const finalSize = new THREE.Vector3();
    const finalCenter = new THREE.Vector3();
    finalBox.getSize(finalSize);
    finalBox.getCenter(finalCenter);

    let triCount = 0;
    root.traverse((obj) => {
        if (obj.isMesh && obj.geometry) {
            const idx = obj.geometry.index;
            const pos = obj.geometry.attributes?.position;
            triCount += idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
        }
    });

    return { root, size: finalSize, center: finalCenter, triCount };
}

function resolveFastUrl(url) {
    if (!url) return url;
    if (/PULPAS_DETOX_3D\.glb/i.test(url)) return '/pulpas-detox-3d.glb?v=1';
    if (/PULPAS_ANTIOX_3D\.glb/i.test(url)) return '/pulpas-antiox-3d.glb?v=1';
    if (/PULPAS_CARDIO_3D\.glb/i.test(url)) return '/pulpas-cardio-3d.glb?v=1';
    if (/PULPAS_QUELANTES_3D\.glb/i.test(url)) return '/pulpas-quelantes-3d.glb?v=1';
    if (/PULPAS_GAINER_3D\.glb/i.test(url)) return '/pulpas-gainer-3d.glb?v=1';
    if (/PERSEA_TROPICAL_3D\.glb/i.test(url)) return '/persea-tropical-3d.glb?v=1';
    if (/PERSEA_TROPICO_3D\.glb/i.test(url)) return '/persea-tropico-3d.glb?v=1';
    if (/PERSEA_ALMENDRA_3D\.glb/i.test(url)) return '/persea-almendra-3d.glb?v=1';
    if (/PERSEA_MANI_3D\.glb/i.test(url)) return '/persea-mani-3d.glb?v=1';
    return url;
}

export function loadSharedGlb(rawUrl) {
    const url = resolveFastUrl(rawUrl);
    if (sharedCache[url]) return sharedCache[url];

    const promise = new Promise((resolve, reject) => {
        pendingJobs.push(
            () =>
                new Promise((done) => {
                    gltfLoader.load(
                        url,
                        (gltf) => {
                            const prepared = orientModelUpright(gltf.scene, url);
                            resolve(prepared);
                            done();
                        },
                        undefined,
                        (err) => {
                            delete sharedCache[url];
                            reject(err);
                            done();
                        }
                    );
                })
        );
        pumpGlbQueue();
    });

    sharedCache[url] = promise;
    return promise;
}

window.RaicesSharedGlbLoader = loadSharedGlb;

export function detectCatalogHoloKey(nombre, categoria) {
    const cat = String(categoria || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const nom = String(nombre || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    if (nom.includes('persea') && nom.includes('tropical')) return 'persea_tropical';
    if (nom.includes('persea') && nom.includes('tropico')) return 'persea_tropico';
    if (nom.includes('persea') && nom.includes('almendra')) return 'persea_almendra';
    if (nom.includes('persea') && nom.includes('mani')) return 'persea_mani';

    if (cat && !cat.includes('500') && !cat.includes('elixir')) return null;
    if ((nom.includes('dark') && nom.includes('detox')) || nom.includes('black')) return 'black';
    if (nom.includes('purple')) return 'purple';
    if (nom.includes('dark') || nom.includes('defence') || nom.includes('defense') || nom.includes('matcha')) return 'dark_defence';
    if (nom.includes('desparasit') || nom.includes('antiox')) return 'desparasitante';
    if (nom.includes('cardio')) return 'cardio';
    if (nom.includes('gainer') || nom.includes('pro-biota') || nom.includes('probiota')) return 'gainer';
    if (nom.includes('quelante')) return 'quelante';
    if (nom.includes('detox')) return 'detox';
    return null;
}

// =========================================================================
// MOTOR WEBGL ÚNICO COMPARTIDO (1 CONTEXTO PARA TODAS LAS TARJETAS -> 0 LAG)
// =========================================================================
let sharedWebGLRenderer = null;
function getSharedRenderer() {
    if (!sharedWebGLRenderer) {
        sharedWebGLRenderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance'
        });
        const maxPr = window.innerWidth <= 768 ? 1 : 1.25;
        sharedWebGLRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));
        sharedWebGLRenderer.outputColorSpace = THREE.SRGBColorSpace;
        sharedWebGLRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        sharedWebGLRenderer.toneMappingExposure = 1.10;
        sharedWebGLRenderer.localClippingEnabled = true;
    }
    return sharedWebGLRenderer;
}

const activeCardEngines = new Set();
let sharedLoopRaf = null;
let lastFrameTime = 0;

function ensureSharedLoop() {
    if (sharedLoopRaf) return;
    const tick = (now) => {
        if (activeCardEngines.size === 0) {
            sharedLoopRaf = null;
            return;
        }
        sharedLoopRaf = requestAnimationFrame(tick);
        if (document.hidden) return;
        // ~33 fps suaves para tarjetas del catálogo (reduce carga GPU a la mitad)
        if (now - lastFrameTime < 28) return;
        const dt = Math.min((now - (lastFrameTime || now)) / 1000, 0.05);
        lastFrameTime = now;

        const renderer = getSharedRenderer();
        activeCardEngines.forEach((eng) => eng.renderFrame(renderer, dt, now / 1000));
    };
    sharedLoopRaf = requestAnimationFrame(tick);
}

function createHoloScene({ key, modelUrl = '', targetH = 1.18, maxFoot = 0.85, onTap, target2dCanvas = null, targetWebGLCanvas = null }) {
    const cfg = HOLO_MODELS[key] || {
        url: modelUrl,
        accent: 0x34d399,
        laser: 0x00f0ff,
        label: 'MODELO 3D'
    };
    const resolvedUrl = modelUrl && modelUrl.trim() ? modelUrl.trim() : cfg.url;
    if (!resolvedUrl) return null;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0.20, 2.55);
    camera.lookAt(0, 0.04, 0);

    // Iluminación difusa de estudio sin destellos ni pérdida de color
    scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 1.45));
    const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.45);
    keyLight.position.set(1.6, 2.2, 2.6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf1f5f9, 1.05);
    fillLight.position.set(-1.8, 1.0, 2.2);
    scene.add(fillLight);

    const frontLight = new THREE.DirectionalLight(0xffffff, 0.65);
    frontLight.position.set(0, 0.3, 3.0);
    scene.add(frontLight);

    const rimLight = new THREE.DirectionalLight(cfg.accent, 0.55);
    rimLight.position.set(-1.5, 1.1, -1.8);
    scene.add(rimLight);

    const holoPoint = new THREE.PointLight(cfg.laser, 1.4, 2.6);
    holoPoint.position.set(0, -0.5, 0.8);
    scene.add(holoPoint);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const baseY = -0.60;
    const outerRingMat = new THREE.MeshBasicMaterial({
        color: cfg.laser,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.46, 40), outerRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = baseY;
    stageGroup.add(outerRing);

    const innerRingMat = new THREE.MeshBasicMaterial({
        color: cfg.accent,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.31, 32), innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = baseY + 0.002;
    stageGroup.add(innerRing);

    const beamMat = new THREE.MeshBasicMaterial({
        color: cfg.laser,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const beamCone = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.36, 1.28, 24, 1, true), beamMat);
    beamCone.position.y = baseY + 0.64;
    stageGroup.add(beamCone);

    const scanRingMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const scanRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 10, 36), scanRingMat);
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.y = baseY;
    scanRing.visible = false;
    stageGroup.add(scanRing);

    const pCount = 28;
    const pPositions = new Float32Array(pCount * 3);
    const pSpeeds = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 0.22 + Math.random() * 0.28;
        pPositions[i * 3] = Math.cos(ang) * rad;
        pPositions[i * 3 + 1] = baseY + Math.random() * 1.25;
        pPositions[i * 3 + 2] = Math.sin(ang) * rad;
        pSpeeds[i] = 0.35 + Math.random() * 0.55;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
        color: 0x7df9ff,
        size: 0.032,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const particles = new THREE.Points(pGeo, pMat);
    stageGroup.add(particles);

    const realClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1.0);
    const holoClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.0);

    const cupPivot = new THREE.Group();
    stageGroup.add(cupPivot);

    const holoMaterials = [];
    let modelReady = false;
    let isVisible = false;
    let disposed = false;
    let animElapsed = 0;
    let sequenceStarted = false;
    let userDragSpin = 0;
    let manualYawOffset = 0;
    let dragState = { down: false, lastX: 0, moved: false };
    let viewW = 200;
    let viewH = 175;

    const interactCanvas = target2dCanvas || targetWebGLCanvas;
    if (interactCanvas) {
        interactCanvas.addEventListener('pointerdown', (ev) => {
            dragState = { down: true, lastX: ev.clientX, moved: false };
            interactCanvas.style.cursor = 'grabbing';
        });
        interactCanvas.addEventListener('pointermove', (ev) => {
            if (!dragState.down) return;
            const dx = ev.clientX - dragState.lastX;
            dragState.lastX = ev.clientX;
            if (Math.abs(dx) > 2) dragState.moved = true;
            userDragSpin += dx * 0.015;
        });
        const endDrag = () => {
            dragState.down = false;
            interactCanvas.style.cursor = 'grab';
        };
        interactCanvas.addEventListener('pointerup', endDrag);
        interactCanvas.addEventListener('pointerleave', endDrag);
        interactCanvas.addEventListener('click', (ev) => {
            if (dragState.moved) {
                ev.stopPropagation();
                ev.preventDefault();
                dragState.moved = false;
                return;
            }
            if (typeof onTap === 'function') {
                ev.stopPropagation();
                ev.preventDefault();
                onTap();
            }
        });
    }

    function stepAndRender(renderer, dt, t) {
        if (disposed || !modelReady || !isVisible) return;
        if (!sequenceStarted) sequenceStarted = true;
        animElapsed += dt;

        const holoEnd = 0.25;
        const scanEnd = 0.75;

        let scanY = -0.68;
        let holoPhaseAlpha = 0;
        let realReady = false;

        if (animElapsed < holoEnd) {
            const p = animElapsed / holoEnd;
            scanY = -0.68;
            holoPhaseAlpha = 0.65 + 0.35 * Math.sin(t * 18.0);
            const pop = THREE.MathUtils.smoothstep(p, 0, 0.55);
            cupPivot.scale.setScalar(0.35 + 0.65 * pop);
            scanRing.visible = true;
            scanRing.position.y = baseY + 0.04;
            scanRingMat.opacity = 0.65 + 0.35 * Math.sin(t * 20);
        } else if (animElapsed < scanEnd) {
            const p = (animElapsed - holoEnd) / (scanEnd - holoEnd);
            const eased = 1 - Math.pow(1 - p, 2);
            scanY = THREE.MathUtils.lerp(-0.62, 0.72, eased);
            holoPhaseAlpha = (1 - p * 0.25) * (0.75 + 0.25 * Math.sin(t * 22));
            cupPivot.scale.setScalar(1);
            scanRing.visible = true;
            scanRing.position.y = scanY;
            scanRingMat.opacity = 0.98;
        } else {
            realReady = true;
            const fade = Math.max(0, 1 - (animElapsed - scanEnd) / 0.50);
            scanY = 2.0;
            holoPhaseAlpha = fade * 0.4;
            cupPivot.scale.setScalar(1);
            scanRing.visible = fade > 0.02;
            scanRingMat.opacity = fade * 0.8;
        }

        realClipPlane.constant = scanY;
        holoClipPlane.constant = -scanY;

        let holoModelRef = null;
        holoMaterials.forEach((m) => {
            m.opacity = Math.max(0, holoPhaseAlpha * 0.78);
            m.visible = m.opacity > 0.01;
        });
        if (holoModelRef) {
            holoModelRef.visible = holoPhaseAlpha > 0.01;
        }

        outerRing.rotation.z += dt * (realReady ? 0.5 : 2.2);
        innerRing.rotation.z -= dt * (realReady ? 0.8 : 3.0);
        outerRingMat.opacity = realReady ? 0.18 : 0.88;
        innerRingMat.opacity = realReady ? 0.14 : 0.82;
        beamMat.opacity = realReady ? 0.0 : 0.17 + 0.04 * Math.sin(t * 14);
        holoPoint.intensity = realReady ? 0.0 : 1.5;

        particles.visible = !realReady;
        if (!realReady) {
            pMat.opacity = 0.90;
            const posArr = pGeo.attributes.position.array;
            for (let i = 0; i < pCount; i++) {
                posArr[i * 3 + 1] += dt * pSpeeds[i] * 1.25;
                if (posArr[i * 3 + 1] > 0.68) posArr[i * 3 + 1] = baseY;
            }
            pGeo.attributes.position.needsUpdate = true;
        }

        // Mantener el logo de frente mientras se forma el holograma; luego oscilar suavemente frente a cámara
        if (Math.abs(userDragSpin) > 0.0005) {
            manualYawOffset += userDragSpin * 0.22;
            userDragSpin *= 0.85;
        }
        const idleSway = realReady ? Math.sin((animElapsed - scanEnd) * 0.75) * 0.32 : 0;
        const targetYaw = manualYawOffset + idleSway;
        cupPivot.rotation.y = THREE.MathUtils.lerp(cupPivot.rotation.y, targetYaw, realReady ? 0.12 : 0.28);
        cupPivot.position.y = Math.sin(t * 2.1) * 0.022;

        camera.aspect = Math.max(0.4, viewW / Math.max(1, viewH));
        camera.updateProjectionMatrix();

        if (target2dCanvas) {
            renderer.setSize(viewW, viewH, false);
            renderer.render(scene, camera);
            const ctx = target2dCanvas.getContext('2d');
            if (ctx) {
                const cw = renderer.domElement.width;
                const ch = renderer.domElement.height;
                if (target2dCanvas.width !== cw || target2dCanvas.height !== ch) {
                    target2dCanvas.width = cw;
                    target2dCanvas.height = ch;
                }
                ctx.clearRect(0, 0, cw, ch);
                ctx.drawImage(renderer.domElement, 0, 0, cw, ch);
            }
        } else {
            renderer.setSize(viewW, viewH, false);
            renderer.render(scene, camera);
        }
    }

    const engineHandle = {
        renderFrame: stepAndRender,
        setSize: (w, h) => {
            viewW = Math.max(120, Math.round(w));
            viewH = Math.max(120, Math.round(h));
        },
        setVisible: (v) => {
            isVisible = v;
            if (target2dCanvas) {
                if (v && modelReady) {
                    activeCardEngines.add(engineHandle);
                    ensureSharedLoop();
                } else {
                    activeCardEngines.delete(engineHandle);
                }
            }
            if (v && !sequenceStarted && modelReady) {
                animElapsed = 0;
                sequenceStarted = true;
            }
        },
        replay: () => {
            animElapsed = 0;
            sequenceStarted = true;
            manualYawOffset = 0;
            userDragSpin = 0;
            cupPivot.rotation.y = 0;
        },
        loadAndStart: (onReady, onError) => {
            const fallbackUrl = HOLO_MODELS[key] ? HOLO_MODELS[key].url : '';
            loadSharedGlb(resolvedUrl)
                .catch((err) => {
                    if (fallbackUrl && resolveFastUrl(resolvedUrl) !== fallbackUrl) {
                        return loadSharedGlb(fallbackUrl);
                    }
                    throw err;
                })
                .then(({ root, size, center, triCount }) => {
                    if (disposed) return;

                    const scaleByH = size.y > 0 ? targetH / size.y : 1;
                    const maxXZ = Math.max(size.x, size.z, 0.001);
                    const normScale = Math.min(scaleByH, maxFoot / maxXZ);

                    const realModel = root.clone();
                    realModel.scale.setScalar(normScale);
                    realModel.position.set(
                        -center.x * normScale,
                        -center.y * normScale,
                        -center.z * normScale
                    );
                    realModel.traverse((obj) => {
                        if (obj.isMesh && obj.material) {
                            const mat = obj.material.clone();
                            if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
                            mat.emissive = new THREE.Color(0x000000);
                            mat.emissiveMap = null;
                            mat.emissiveIntensity = 0;
                            mat.roughness = Math.max(typeof mat.roughness === 'number' ? mat.roughness : 0.78, 0.78);
                            mat.metalness = Math.min(typeof mat.metalness === 'number' ? mat.metalness : 0.04, 0.04);
                            mat.clippingPlanes = [realClipPlane];
                            mat.clipShadows = true;
                            mat.needsUpdate = true;
                            obj.material = mat;
                        }
                    });

                    cupPivot.add(realModel);
                    if (triCount <= 50000) {
                        const holoModel = root.clone();
                        holoModel.scale.setScalar(normScale * 1.012);
                        holoModel.position.set(
                            -center.x * normScale * 1.012,
                            -center.y * normScale * 1.012,
                            -center.z * normScale * 1.012
                        );
                        const useWireframe = triCount < 35000;
                        holoModel.traverse((obj) => {
                            if (obj.isMesh) {
                                const hMat = new THREE.MeshBasicMaterial({
                                    color: cfg.laser,
                                    wireframe: useWireframe,
                                    transparent: true,
                                    opacity: useWireframe ? 0.72 : 0.42,
                                    blending: THREE.AdditiveBlending,
                                    depthWrite: false,
                                    clippingPlanes: [holoClipPlane]
                                });
                                obj.material = hMat;
                                holoMaterials.push(hMat);
                            }
                        });
                        cupPivot.add(holoModel);
                    }
                    modelReady = true;
                    animElapsed = 0;
                    sequenceStarted = true;

                    if (typeof onReady === 'function') onReady();
                    if (target2dCanvas && isVisible) {
                        activeCardEngines.add(engineHandle);
                        stepAndRender(getSharedRenderer(), 0.016, performance.now() / 1000);
                        ensureSharedLoop();
                    }
                })
                .catch((err) => {
                    console.warn('[RAICES Holo3D] Error cargando', resolvedUrl, err);
                    if (typeof onError === 'function') onError(err);
                });
        },
        dispose: () => {
            if (disposed) return;
            disposed = true;
            activeCardEngines.delete(engineHandle);
        }
    };

    return engineHandle;
}

/**
 * Proyección holográfica flotante en el aire (sin fondo de tarjeta) + descripción abajo.
 */
export function openFloatingHoloModal({ key, modelUrl = '', nombre, precioTexto = '', descripcion = '', onAdd = null, onInfo = null }) {
    if (!HOLO_MODELS[key] && !modelUrl) return;
    const cfgLabel = (HOLO_MODELS[key] && HOLO_MODELS[key].label) || 'ELÍXIR 3D';

    const existing = document.getElementById('raices-floating-holo-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'raices-floating-holo-overlay';
    overlay.style.cssText =
        'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;' +
        'justify-content:center;padding:18px 16px;background:radial-gradient(circle at 50% 38%, rgba(0,240,255,0.10) 0%, rgba(2,14,11,0.80) 55%, rgba(1,6,5,0.92) 100%);' +
        'backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px);opacity:0;transition:opacity 0.25s ease;';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.innerHTML = '✕';
    closeBtn.title = 'Cerrar proyección';
    closeBtn.style.cssText =
        'position:absolute;top:16px;right:18px;width:40px;height:40px;border-radius:999px;' +
        'border:1px solid rgba(0,240,255,0.45);background:rgba(4,24,20,0.72);color:#e2e8f0;' +
        'font-size:1.1rem;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;' +
        'box-shadow:0 0 16px rgba(0,240,255,0.22);';
    overlay.appendChild(closeBtn);

    const stageBox = document.createElement('div');
    stageBox.style.cssText =
        'width:min(92vw, 420px);height:min(48vh, 390px);position:relative;background:transparent;' +
        'border:none;box-shadow:none;pointer-events:auto;';
    overlay.appendChild(stageBox);

    const accentHex = (HOLO_MODELS[key] && HOLO_MODELS[key].accent)
        ? '#' + HOLO_MODELS[key].accent.toString(16).padStart(6, '0')
        : '#00f0ff';

    const neonBacklight = document.createElement('div');
    neonBacklight.style.cssText =
        'position:absolute;inset:8% 12%;border-radius:50%;pointer-events:none;z-index:0;' +
        `background:radial-gradient(circle at 50% 48%, rgba(0,240,255,0.48) 0%, ${accentHex}44 38%, rgba(0,255,170,0.16) 62%, transparent 76%);` +
        'filter:blur(22px);box-shadow:0 0 60px rgba(0,240,255,0.45), 0 0 110px rgba(0,255,170,0.22);';
    stageBox.appendChild(neonBacklight);

    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:100%;height:100%;display:block;cursor:grab;touch-action:pan-y;background:transparent;position:relative;z-index:1;';
    stageBox.appendChild(canvas);

    const divider = document.createElement('div');
    divider.style.cssText =
        'width:min(82vw, 380px);height:1px;margin:2px 0 12px;' +
        'background:linear-gradient(90deg, transparent, rgba(0,240,255,0.75), rgba(52,211,153,0.75), transparent);';
    overlay.appendChild(divider);

    const infoWrap = document.createElement('div');
    infoWrap.style.cssText =
        'width:min(92vw, 540px);text-align:center;color:#f8fafc;display:flex;flex-direction:column;align-items:center;gap:8px;';

    const titleRow = document.createElement('div');
    titleRow.style.cssText = 'display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:10px;';

    const titleEl = document.createElement('h3');
    titleEl.textContent = nombre || cfgLabel;
    titleEl.style.cssText =
        'margin:0;font-family:Cinzel,Orbitron,sans-serif;font-size:clamp(1.35rem, 3.2vw, 1.9rem);' +
        'font-weight:800;color:#ffffff;text-shadow:0 0 18px rgba(0,240,255,0.45);letter-spacing:0.5px;';
    titleRow.appendChild(titleEl);

    if (precioTexto) {
        const priceEl = document.createElement('span');
        priceEl.textContent = precioTexto;
        priceEl.style.cssText =
            'padding:4px 12px;border-radius:999px;background:rgba(250,204,21,0.16);' +
            'border:1px solid rgba(250,204,21,0.6);color:#fde047;font-family:Orbitron,sans-serif;' +
            'font-size:0.95rem;font-weight:800;';
        titleRow.appendChild(priceEl);
    }
    infoWrap.appendChild(titleRow);

    if (descripcion) {
        const descEl = document.createElement('p');
        descEl.innerHTML = descripcion;
        descEl.style.cssText =
            'margin:0;max-height:130px;overflow-y:auto;padding:0 8px;color:#ffffff;font-weight:700;' +
            'font-size:clamp(1.02rem, 2.8vw, 1.15rem);line-height:1.5;letter-spacing:0.2px;' +
            'text-shadow:0 2px 10px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.85);';
        infoWrap.appendChild(descEl);
    }

    const actionsRow = document.createElement('div');
    actionsRow.style.cssText = 'display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:10px;margin-top:6px;';

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.innerHTML = '<i class="bi bi-stars"></i> REPETIR HOLOGRAMA';
    replayBtn.style.cssText =
        'padding:8px 16px;border-radius:999px;border:1px solid rgba(0,240,255,0.65);' +
        'background:rgba(0,40,48,0.65);color:#7df9ff;font-family:Orbitron,sans-serif;' +
        'font-size:0.74rem;font-weight:800;cursor:pointer;box-shadow:0 0 14px rgba(0,240,255,0.22);';
    actionsRow.appendChild(replayBtn);

    if (typeof onInfo === 'function') {
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.innerHTML = '<i class="bi bi-info-circle"></i> BIO-ANÁLISIS';
        infoBtn.style.cssText =
            'padding:8px 14px;border-radius:999px;border:1px solid rgba(250,204,21,0.55);' +
            'background:rgba(30,22,4,0.65);color:#fde047;font-family:Orbitron,sans-serif;' +
            'font-size:0.72rem;font-weight:800;cursor:pointer;';
        infoBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            closeOverlay();
            onInfo();
        });
        actionsRow.appendChild(infoBtn);
    }

    if (typeof onAdd === 'function') {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.innerHTML = '<i class="bi bi-plus-lg"></i> AGREGAR AL PEDIDO';
        addBtn.style.cssText =
            'padding:9px 20px;border-radius:999px;border:none;' +
            'background:linear-gradient(135deg,#10b981,#059669);color:#ffffff;font-family:Orbitron,sans-serif;' +
            'font-size:0.78rem;font-weight:800;cursor:pointer;box-shadow:0 6px 20px rgba(16,185,129,0.4);';
        addBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            onAdd();
            closeOverlay();
        });
        actionsRow.appendChild(addBtn);
    }

    infoWrap.appendChild(actionsRow);
    overlay.appendChild(infoWrap);
    infoWrap.addEventListener('click', (ev) => ev.stopPropagation());

    const modalRenderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
    });
    modalRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    modalRenderer.outputColorSpace = THREE.SRGBColorSpace;
    modalRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    modalRenderer.toneMappingExposure = 1.10;
    modalRenderer.localClippingEnabled = true;

    const engine = createHoloScene({
        key,
        modelUrl,
        targetH: 1.24,
        maxFoot: 0.90,
        targetWebGLCanvas: canvas
    });

    let modalRaf = null;
    let modalClock = new THREE.Clock();
    let closed = false;

    function renderModalLoop() {
        if (closed) return;
        modalRaf = requestAnimationFrame(renderModalLoop);
        if (engine) {
            engine.setSize(stageBox.clientWidth || 380, stageBox.clientHeight || 360);
            engine.renderFrame(modalRenderer, Math.min(modalClock.getDelta(), 0.05), modalClock.elapsedTime);
        }
    }

    function closeOverlay() {
        if (closed) return;
        closed = true;
        document.removeEventListener('keydown', onEsc);
        if (modalRaf) cancelAnimationFrame(modalRaf);
        overlay.style.opacity = '0';
        setTimeout(() => {
            if (engine) engine.dispose();
            modalRenderer.dispose();
            if (overlay.parentNode) overlay.remove();
        }, 240);
    }
    function onEsc(ev) {
        if (ev.key === 'Escape') closeOverlay();
    }

    closeBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        closeOverlay();
    });
    overlay.addEventListener('click', closeOverlay);
    document.addEventListener('keydown', onEsc);
    replayBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (engine) engine.replay();
    });

    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
        overlay.style.opacity = '1';
    });

    if (engine) {
        engine.setVisible(true);
        engine.loadAndStart(() => {
            renderModalLoop();
        });
    }
}

function mountHoloSlot(slotEl) {
    if (!slotEl || slotEl.dataset.holoMounted === '1') return;
    const key = slotEl.dataset.holoKey || '';
    const modelUrl = slotEl.dataset.holoUrl || '';
    if (!HOLO_MODELS[key] && !modelUrl) return;

    slotEl.dataset.holoMounted = '1';
    const fallbackImg = slotEl.querySelector('.holo-fallback-img');
    if (fallbackImg) fallbackImg.remove();

    const loaderEl = document.createElement('div');
    loaderEl.style.cssText =
        'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:1;';
    loaderEl.innerHTML =
        '<div style="width:42px;height:42px;border-radius:50%;border:2px solid rgba(0,240,255,0.22);border-top-color:#00f0ff;box-shadow:0 0 14px rgba(0,240,255,0.45);animation:spin 0.9s linear infinite;"></div>';
    slotEl.appendChild(loaderEl);

    const canvas2d = document.createElement('canvas');
    canvas2d.style.width = '100%';
    canvas2d.style.height = '100%';
    canvas2d.style.display = 'none';
    canvas2d.style.position = 'relative';
    canvas2d.style.zIndex = '2';
    canvas2d.style.cursor = 'grab';
    canvas2d.style.touchAction = 'pan-y';
    slotEl.appendChild(canvas2d);

    const badge = document.createElement('button');
    badge.type = 'button';
    badge.title = 'Repetir proyección holográfica 3D';
    badge.innerHTML = '<i class="bi bi-stars"></i> HOLO 3D';
    badge.style.cssText =
        'position:absolute;bottom:2px;right:4px;z-index:5;padding:2px 8px;border-radius:999px;' +
        'border:1px solid rgba(0,240,255,0.55);background:rgba(4,24,20,0.82);color:#7df9ff;' +
        'font-family:Orbitron,sans-serif;font-size:0.62rem;font-weight:800;letter-spacing:0.6px;' +
        'cursor:pointer;backdrop-filter:blur(4px);box-shadow:0 0 10px rgba(0,240,255,0.28);display:none;';
    slotEl.appendChild(badge);

    const openFloatingFromSlot = () => {
        const prodId = slotEl.dataset.holoId || '';
        const nombre = slotEl.dataset.holoNombre || (HOLO_MODELS[key] && HOLO_MODELS[key].label) || 'ELÍXIR 3D';
        const precioTexto = slotEl.dataset.holoPrecio || '';
        const descripcion = slotEl.dataset.holoDesc || '';
        const onAdd =
            typeof window.__RAICES_HOLO_ADD__ === 'function' && prodId
                ? () => window.__RAICES_HOLO_ADD__(prodId)
                : null;
        const onInfo =
            typeof window.__RAICES_HOLO_INFO__ === 'function' && prodId
                ? () => window.__RAICES_HOLO_INFO__(prodId)
                : null;
        openFloatingHoloModal({ key, modelUrl, nombre, precioTexto, descripcion, onAdd, onInfo });
    };

    const engine = createHoloScene({
        key,
        modelUrl,
        targetH: 1.18,
        maxFoot: 0.85,
        onTap: openFloatingFromSlot,
        target2dCanvas: canvas2d
    });

    if (engine) {
        const updateSize = () => engine.setSize(slotEl.clientWidth || 200, slotEl.clientHeight || 175);
        updateSize();
        if (typeof ResizeObserver !== 'undefined') {
            new ResizeObserver(updateSize).observe(slotEl);
        }
    }

    badge.addEventListener('click', (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        if (engine) engine.replay();
    });

    let requested = false;
    function requestLoad() {
        if (requested || !engine) return;
        requested = true;
        if (!document.body.contains(slotEl)) return;
        engine.loadAndStart(
            () => {
                canvas2d.style.display = 'block';
                badge.style.display = 'inline-block';
                if (loaderEl && loaderEl.parentNode) loaderEl.remove();
            },
            () => {
                if (loaderEl && loaderEl.parentNode) {
                    loaderEl.innerHTML = '<i class="bi bi-cup-straw text-info" style="font-size:2.6rem;opacity:0.75;"></i>';
                }
            }
        );
    }

    if (typeof IntersectionObserver !== 'undefined') {
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!document.body.contains(slotEl)) {
                        if (engine) engine.dispose();
                        io.disconnect();
                        return;
                    }
                    if (engine) engine.setVisible(entry.isIntersecting);
                    if (entry.isIntersecting) requestLoad();
                });
            },
            { threshold: 0.01, rootMargin: '450px 0px' }
        );
        io.observe(slotEl);
    } else {
        if (engine) engine.setVisible(true);
        requestLoad();
    }
}

export function mountAllCatalogHolo3D() {
    const slots = document.querySelectorAll('.raices-holo-slot');
    slots.forEach((slot) => mountHoloSlot(slot));
}

window.RaicesCatalogHolo3D = {
    detectKey: detectCatalogHoloKey,
    mountAll: mountAllCatalogHolo3D,
    openFloating: openFloatingHoloModal
};

// Pre-calentar los vasos principales en memoria apenas carga el script (300-430 KB c/u)
setTimeout(() => {
    ['gainer', 'dark_defence', 'detox', 'cardio'].forEach((k) => {
        if (HOLO_MODELS[k]) loadSharedGlb(HOLO_MODELS[k].url).catch(() => {});
    });
}, 80);

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountAllCatalogHolo3D);
} else {
    mountAllCatalogHolo3D();
}
