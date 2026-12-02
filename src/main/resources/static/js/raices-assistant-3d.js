import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

const h = React.createElement;

export const AVATAR_STATES = {
    IDLE: 'IDLE',
    LISTENING: 'LISTENING',
    THINKING: 'THINKING',
    TALKING: 'TALKING',
    CELEBRATING: 'CELEBRATING'
};

const CLIENT_SESSION_ID = 'raices-kiosk-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);

function normalizarTexto(s) {
    if (!s) return '';
    return String(s)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function formatearCLP(n) {
    return '$' + Math.round(Number(n) || 0).toLocaleString('es-CL');
}

const SMOOTHIE_CATALOG = {
    detox: { key: 'detox', label: 'Detox', emoji: '🥬', color: '#22c55e', url: '/detox-3d.glb?v=3' },
    cardio: { key: 'cardio', label: 'Cardio', emoji: '❤️', color: '#ef4444', url: '/cardio-3d.glb?v=3' },
    gainer: { key: 'gainer', label: 'Gainer', emoji: '💪', color: '#f59e0b', url: '/gainer-3d.glb?v=3' }
};

function detectSmoothieKeysFromText(text) {
    const norm = normalizarTexto(text);
    if (!norm) return null;
    const found = [];
    if (/\bdetox\b|espinaca|depur|limpieza/.test(norm)) found.push('detox');
    if (/\bcardio\b|betarraga|remolacha|corazon|circulacion/.test(norm)) found.push('cardio');
    if (/\bgainer\b|proteina|masa|muscul|volumen/.test(norm)) found.push('gainer');
    if (found.length > 0) return found;
    if (/\b(batidos?|smoothies?|jugos?|licuados?)\b/.test(norm)) {
        return ['detox', 'cardio', 'gainer'];
    }
    return null;
}

/**
 * Luz Slim estilo Siri / Apple Intelligence encima del título RAÍCES.
 * Se mueve suavemente en reposo y vibra con ondas luminosas al escuchar o hablar.
 */
function Kiosk3DStage({ avatarState, audioLevel, onStageTap }) {
    const containerRef = useRef(null);
    const canvasRef = useRef(null);
    const stateRef = useRef(avatarState);
    const audioRef = useRef(audioLevel);

    useEffect(() => { stateRef.current = avatarState; }, [avatarState]);
    useEffect(() => { audioRef.current = audioLevel; }, [audioLevel]);

    useEffect(() => {
        const container = containerRef.current;
        const canvas = canvasRef.current;
        if (!container || !canvas) return;

        const ctx = canvas.getContext('2d');
        let w = 440;
        let hPx = 48;

        function resize() {
            w = Math.max(220, container.clientWidth || 440);
            hPx = Math.max(40, container.clientHeight || 48);
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(hPx * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
        if (ro) ro.observe(container);

        let rafId = null;
        let t = 0;
        let last = performance.now();
        let smoothAmp = 0.06;

        const ribbons = [
            { color: 'rgba(0, 240, 255, 0.92)', freq: 2.4, speed: 3.4, phase: 0.0, weight: 2.6 },
            { color: 'rgba(0, 255, 170, 0.82)', freq: 3.3, speed: -2.8, phase: 1.5, weight: 2.2 },
            { color: 'rgba(56, 189, 248, 0.72)', freq: 4.2, speed: 4.1, phase: 3.1, weight: 1.8 },
            { color: 'rgba(250, 204, 21, 0.65)', freq: 2.9, speed: -3.9, phase: 4.4, weight: 1.6 }
        ];

        function draw(now) {
            rafId = requestAnimationFrame(draw);
            if (document.hidden) return;
            const dt = Math.min((now - last) / 1000, 0.05);
            last = now;
            t += dt;

            const st = stateRef.current;
            const lvl = Number(audioRef.current) || 0;
            const isTalking = st === AVATAR_STATES.TALKING;
            const isListening = st === AVATAR_STATES.LISTENING;
            const isThinking = st === AVATAR_STATES.THINKING;
            const isCelebrating = st === AVATAR_STATES.CELEBRATING;

            const targetAmp = isTalking
                ? Math.min(1.0, 0.28 + lvl * 1.15)
                : isListening
                ? 0.45 + 0.16 * Math.sin(t * 5.2)
                : isThinking
                ? 0.34
                : isCelebrating
                ? 0.85
                : 0.06;
            smoothAmp += (targetAmp - smoothAmp) * 0.24;

            ctx.clearRect(0, 0, w, hPx);

            const midY = hPx / 2;
            const padX = 16;
            const spanW = w - padX * 2;

            // Halo slim de fondo a lo largo de la línea
            const haloGrad = ctx.createLinearGradient(padX, 0, w - padX, 0);
            haloGrad.addColorStop(0, 'rgba(0, 240, 255, 0)');
            haloGrad.addColorStop(0.25, isCelebrating ? 'rgba(250, 204, 21, 0.25)' : 'rgba(0, 240, 255, 0.28)');
            haloGrad.addColorStop(0.5, isListening ? 'rgba(0, 240, 255, 0.48)' : 'rgba(0, 255, 170, 0.38)');
            haloGrad.addColorStop(0.75, isCelebrating ? 'rgba(250, 204, 21, 0.25)' : 'rgba(0, 240, 255, 0.28)');
            haloGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');

            ctx.fillStyle = haloGrad;
            ctx.beginPath();
            ctx.ellipse(w / 2, midY, spanW * 0.48, 4 + smoothAmp * 14, 0, 0, Math.PI * 2);
            ctx.fill();

            // Ondas luminosas Siri sobre la línea slim
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const steps = 84;
            const maxH = (hPx * 0.40) * smoothAmp;

            ribbons.forEach((rb, rIdx) => {
                ctx.beginPath();
                for (let i = 0; i <= steps; i++) {
                    const u = i / steps;
                    const x = padX + u * spanW;
                    // Envolvente suave que se atenúa a 0 en los extremos izquierdo y derecho
                    const env = Math.pow(Math.sin(u * Math.PI), 1.6);
                    const speedMult = isThinking ? 2.2 : isTalking ? 1.6 : 1.0;
                    const wave =
                        Math.sin(u * Math.PI * 2 * rb.freq + t * rb.speed * speedMult + rb.phase) * 0.7 +
                        Math.cos(u * Math.PI * 2 * (rb.freq + 1.5) - t * 2.4 + rIdx) * 0.3;
                    const y = midY + wave * maxH * env;
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.strokeStyle = rb.color;
                ctx.lineWidth = rb.weight;
                ctx.shadowColor = rb.color;
                ctx.shadowBlur = isTalking || isListening ? 14 : 6;
                ctx.stroke();
            });

            // Núcleo slim central brillante
            const coreGrad = ctx.createLinearGradient(padX, 0, w - padX, 0);
            coreGrad.addColorStop(0, 'rgba(255,255,255,0)');
            coreGrad.addColorStop(0.5, isCelebrating ? '#fef08a' : '#e0f2fe');
            coreGrad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.strokeStyle = coreGrad;
            ctx.lineWidth = isTalking || isListening ? 2.2 : 1.4;
            ctx.beginPath();
            ctx.moveTo(padX, midY);
            ctx.lineTo(w - padX, midY);
            ctx.stroke();

            // Pulso viajero cuando está pensando
            if (isThinking) {
                const px = padX + ((Math.sin(t * 4.5) * 0.5 + 0.5) * spanW);
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.arc(px, midY, 4.5, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        rafId = requestAnimationFrame(draw);
        return () => {
            if (rafId) cancelAnimationFrame(rafId);
            if (ro) ro.disconnect();
        };
    }, []);

    return h(
        'div',
        {
            ref: containerRef,
            onClick: () => { if (onStageTap) onStageTap(); },
            title: 'Toca la luz para hablar con el asistente RAÍCES',
            style: {
                width: '100%',
                height: '46px',
                cursor: 'pointer',
                position: 'relative',
                background: 'transparent'
            }
        },
        h('canvas', {
            ref: canvasRef,
            style: { width: '100%', height: '100%', display: 'block' }
        })
    );
}

function selectBestBrowserVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const es = voices.filter((v) => /^es([-_]|$)/i.test(v.lang));
    if (es.length === 0) return null;
    return (
        es.find((v) => /tomas|lorenzo|alonso|alvaro|jorge|natural|neural|online/i.test(v.name)) ||
        es.find((v) => /sabina|dalia|elena|google español/i.test(v.name)) ||
        es[0]
    );
}

/**
 * Pantalla Verde "Escaneá y Pagá con QR" integrada en el Kiosco (igual al video de referencia)
 */
function KioskQrOverlay({ total, qrUrl, onConfirmPaid, onRequestDelivery, onCancelQr }) {
    const qrImgSrc = `https://api.qrserver.com/v1/create-qr-code/?size=210x210&margin=8&data=${encodeURIComponent(
        qrUrl || window.location.origin + '/menu-clasico'
    )}`;

    return h(
        'div',
        {
            style: {
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '18px 16px 14px',
                background: 'linear-gradient(165deg, #0d9f5f 0%, #065f39 60%, #043922 100%)',
                color: '#fff',
                textAlign: 'center'
            }
        },
        h(
            'div',
            null,
            h(
                'div',
                {
                    style: {
                        fontFamily: "'Rajdhani', sans-serif",
                        fontSize: '1.75rem',
                        fontWeight: 800,
                        lineHeight: 1.1,
                        textShadow: '0 2px 10px rgba(0,0,0,0.35)'
                    }
                },
                '¡Escaneá y pagá!'
            ),
            h(
                'div',
                { style: { fontSize: '0.88rem', opacity: 0.92, marginTop: '3px' } },
                'Con tu billetera, WebPay o transferencia'
            )
        ),
        h(
            'div',
            {
                style: {
                    background: '#fff',
                    padding: '12px',
                    borderRadius: '18px',
                    boxShadow: '0 12px 30px rgba(0,0,0,0.4)',
                    margin: '10px 0'
                }
            },
            h('img', {
                src: qrImgSrc,
                alt: 'Código QR de pago RAÍCES',
                style: { width: '176px', height: '176px', display: 'block', borderRadius: '8px' }
            }),
            h(
                'div',
                {
                    style: {
                        color: '#064e2b',
                        fontFamily: "'Orbitron', sans-serif",
                        fontWeight: 900,
                        fontSize: '1.15rem',
                        marginTop: '6px'
                    }
                },
                `TOTAL ${formatearCLP(total)}`
            )
        ),
        h(
            'div',
            { style: { width: '100%', display: 'flex', flexDirection: 'column', gap: '7px' } },
            h(
                'button',
                {
                    type: 'button',
                    onClick: onConfirmPaid,
                    style: {
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '12px',
                        border: 'none',
                        background: '#ffd700',
                        color: '#042b17',
                        fontFamily: "'Orbitron', sans-serif",
                        fontWeight: 900,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        boxShadow: '0 4px 14px rgba(0,0,0,0.35)'
                    }
                },
                '✅ CONFIRMAR COMPRA AHORA'
            ),
            h(
                'div',
                { style: { display: 'flex', gap: '6px' } },
                h(
                    'button',
                    {
                        type: 'button',
                        onClick: onRequestDelivery,
                        style: {
                            flex: 1,
                            padding: '7px 8px',
                            borderRadius: '10px',
                            border: '1px solid rgba(255,255,255,0.55)',
                            background: 'rgba(0,0,0,0.25)',
                            color: '#fff',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                        }
                    },
                    '🛵 Envío a domicilio'
                ),
                h(
                    'button',
                    {
                        type: 'button',
                        onClick: onCancelQr,
                        style: {
                            padding: '7px 12px',
                            borderRadius: '10px',
                            border: '1px solid rgba(255,255,255,0.35)',
                            background: 'transparent',
                            color: '#fff',
                            fontSize: '0.76rem',
                            cursor: 'pointer'
                        }
                    },
                    'Volver'
                )
            )
        )
    );
}

function RaicesKioskAssistantApp() {
    const [isOpen, setIsOpen] = useState(true);
    const [avatarState, setAvatarState] = useState(AVATAR_STATES.IDLE);
    const [audioLevel, setAudioLevel] = useState(0);
    const [assistantSubtitle, setAssistantSubtitle] = useState('¡Hola, buenas! ¿Qué te puedo ofrecer?');
    const [userSubtitle, setUserSubtitle] = useState('');
    const [cartSnapshot, setCartSnapshot] = useState([]);
    const [qrMode, setQrMode] = useState(null); // { total, qrUrl, metodo }
    const [showTextInput, setShowTextInput] = useState(false);
    const [inputText, setInputText] = useState('');
    const [handsFree, setHandsFree] = useState(true);
    const [gestureSignal, setGestureSignal] = useState(null);
    const [openaiActive, setOpenaiActive] = useState(false);
    const [fullBodyView, setFullBodyView] = useState(false);
    const [showcaseProducts, setShowcaseProducts] = useState(null);

    const wsRef = useRef(null);
    const recognitionRef = useRef(null);
    const audioCtxRef = useRef(null);
    const activeSourceRef = useRef(null);
    const rafMeterRef = useRef(null);
    const autoListenTimerRef = useRef(null);
    const showcaseTimerRef = useRef(null);
    const showcaseActiveRef = useRef(false);
    const greetedOnceRef = useRef(false);

    const openShowcase = useCallback((keys, autoCloseMs = 0) => {
        clearTimeout(showcaseTimerRef.current);
        if (!keys || keys.length === 0) {
            showcaseActiveRef.current = false;
            setShowcaseProducts(null);
            return;
        }
        showcaseActiveRef.current = true;
        setShowcaseProducts(keys);
        if (autoCloseMs > 0) {
            showcaseTimerRef.current = setTimeout(() => {
                if (!isSpeakingRef.current) {
                    showcaseActiveRef.current = false;
                    setShowcaseProducts(null);
                }
            }, autoCloseMs);
        }
    }, []);

    const closeShowcase = useCallback(() => {
        clearTimeout(showcaseTimerRef.current);
        showcaseActiveRef.current = false;
        setShowcaseProducts(null);
    }, []);

    const handsFreeRef = useRef(handsFree);
    const conversationActiveRef = useRef(true);
    const isSpeakingRef = useRef(false);
    const silentRetriesRef = useRef(0);
    const startListeningFnRef = useRef(null);

    useEffect(() => { handsFreeRef.current = handsFree; }, [handsFree]);

    // Sincronizar el mini-ticket inferior del mostrador con el carrito real de menu-clasico
    const syncCartTicket = useCallback(() => {
        if (window.RaicesMenuBridge) {
            setCartSnapshot(window.RaicesMenuBridge.getCart());
        }
    }, []);

    useEffect(() => {
        syncCartTicket();
        const id = setInterval(syncCartTicket, 700);
        fetch('/api/asistente/status')
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => { if (j && j.openaiActive) setOpenaiActive(true); })
            .catch(() => {});
        return () => clearInterval(id);
    }, [syncCartTicket]);

    const stopAudioMeter = useCallback(() => {
        if (rafMeterRef.current) {
            cancelAnimationFrame(rafMeterRef.current);
            rafMeterRef.current = null;
        }
        setAudioLevel(0);
    }, []);

    const stopRecognitionSafely = useCallback(() => {
        clearTimeout(autoListenTimerRef.current);
        if (recognitionRef.current) {
            try {
                recognitionRef.current.onend = null;
                recognitionRef.current.abort();
            } catch (e) {}
            recognitionRef.current = null;
        }
    }, []);

    const finishSpeakingAndMaybeListen = useCallback((expectingReply = true) => {
        isSpeakingRef.current = false;
        stopAudioMeter();
        setAvatarState(AVATAR_STATES.IDLE);
        const bgAudio = document.getElementById('mainAudio');
        if (bgAudio && !bgAudio.paused) bgAudio.volume = 0.14;

        if (showcaseActiveRef.current) {
            clearTimeout(showcaseTimerRef.current);
            showcaseTimerRef.current = setTimeout(() => {
                if (!isSpeakingRef.current) {
                    showcaseActiveRef.current = false;
                    setShowcaseProducts(null);
                }
            }, 7500);
        }

        if (expectingReply && conversationActiveRef.current && handsFreeRef.current) {
            clearTimeout(autoListenTimerRef.current);
            autoListenTimerRef.current = setTimeout(() => {
                if (!isSpeakingRef.current && conversationActiveRef.current && handsFreeRef.current && startListeningFnRef.current) {
                    startListeningFnRef.current(true);
                }
            }, 350);
        }
    }, [stopAudioMeter]);

    /**
     * Reproduce el audio neural humano MP3 (Base64) enviado por Spring Boot y alimenta
     * la mandíbula/boca del personaje 3D con la onda acústica real (AnalyserNode).
     */
    const playNeuralAudioBase64 = useCallback(async (base64Audio, { celebrate = false, expectingReply = true } = {}) => {
        if (!base64Audio) return false;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return false;
            if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
            if (audioCtxRef.current.state === 'suspended') {
                await audioCtxRef.current.resume();
            }

            if (activeSourceRef.current) {
                try { activeSourceRef.current.stop(); } catch (e) {}
                activeSourceRef.current = null;
            }

            const binary = atob(base64Audio);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

            const buffer = await audioCtxRef.current.decodeAudioData(bytes.buffer.slice(0));
            const source = audioCtxRef.current.createBufferSource();
            source.buffer = buffer;
            activeSourceRef.current = source;

            const analyser = audioCtxRef.current.createAnalyser();
            analyser.fftSize = 256;
            const gainNode = audioCtxRef.current.createGain();
            gainNode.gain.value = 3.2;
            const limiter = audioCtxRef.current.createDynamicsCompressor();
            limiter.threshold.value = -2;
            limiter.knee.value = 4;
            limiter.ratio.value = 12;
            limiter.attack.value = 0.002;
            limiter.release.value = 0.15;

            const bgAudio = document.getElementById('mainAudio');
            if (bgAudio && !bgAudio.paused) bgAudio.volume = 0.03;

            source.connect(analyser);
            analyser.connect(gainNode);
            gainNode.connect(limiter);
            limiter.connect(audioCtxRef.current.destination);

            const timeData = new Uint8Array(analyser.frequencyBinCount);
            isSpeakingRef.current = true;
            setAvatarState(celebrate ? AVATAR_STATES.CELEBRATING : AVATAR_STATES.TALKING);

            if (celebrate) {
                setTimeout(() => {
                    if (isSpeakingRef.current) setAvatarState(AVATAR_STATES.TALKING);
                }, 850);
            }

            const tickMeter = () => {
                if (!isSpeakingRef.current) return;
                analyser.getByteTimeDomainData(timeData);
                let sum = 0;
                for (let i = 0; i < timeData.length; i++) {
                    const v = (timeData[i] - 128) / 128;
                    sum += v * v;
                }
                const rms = Math.sqrt(sum / timeData.length);
                setAudioLevel(Math.min(1.1, rms * 4.2));
                rafMeterRef.current = requestAnimationFrame(tickMeter);
            };
            tickMeter();

            source.onended = () => {
                activeSourceRef.current = null;
                finishSpeakingAndMaybeListen(expectingReply);
            };

            source.start(0);
            return true;
        } catch (err) {
            return false;
        }
    }, [finishSpeakingAndMaybeListen]);

    /**
     * Habla como humano: usa primero el audio neural del backend (o lo pide a /api/asistente/tts)
     * y si el navegador bloquea autoplay o está sin red usa la mejor voz natural disponible.
     */
    const speakHuman = useCallback(async (text, { audioBase64 = null, celebrate = false, expectingReply = true } = {}) => {
        if (!text) return;
        setAssistantSubtitle(text);
        stopRecognitionSafely();
        isSpeakingRef.current = true;

        const spokenSmoothies = detectSmoothieKeysFromText(text);
        if (spokenSmoothies) {
            openShowcase(spokenSmoothies, 0);
        }

        let b64 = audioBase64;
        if (!b64) {
            try {
                const r = await fetch('/api/asistente/tts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ text })
                });
                if (r.ok) {
                    const j = await r.json();
                    b64 = j.audioBase64 || null;
                }
            } catch (e) {}
        }

        if (b64) {
            const ok = await playNeuralAudioBase64(b64, { celebrate, expectingReply });
            if (ok) return;
        }

        if (!('speechSynthesis' in window)) {
            setAvatarState(celebrate ? AVATAR_STATES.CELEBRATING : AVATAR_STATES.TALKING);
            setTimeout(() => finishSpeakingAndMaybeListen(expectingReply), 2200);
            return;
        }

        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        const v = selectBestBrowserVoice();
        if (v) {
            utt.voice = v;
            utt.lang = v.lang;
        } else {
            utt.lang = 'es-AR';
        }
        utt.rate = 1.30;
        utt.pitch = 1.02;
        utt.volume = 1.0;

        utt.onstart = () => setAvatarState(celebrate ? AVATAR_STATES.CELEBRATING : AVATAR_STATES.TALKING);
        utt.onboundary = () => setAudioLevel(0.35 + Math.random() * 0.55);
        utt.onend = () => finishSpeakingAndMaybeListen(expectingReply);
        utt.onerror = () => finishSpeakingAndMaybeListen(expectingReply);
        window.speechSynthesis.speak(utt);
    }, [finishSpeakingAndMaybeListen, openShowcase, playNeuralAudioBase64, stopRecognitionSafely]);

    const openQrPaymentScreen = useCallback(async (metodo = 'MercadoPago') => {
        const bridge = window.RaicesMenuBridge;
        const items = bridge ? bridge.getCart() : [];
        const total = items.reduce((s, i) => s + (Number(i.precio) || 0), 0);
        let qrUrl = window.location.origin + '/menu-clasico';

        if (metodo === 'MercadoPago' && items.length > 0) {
            try {
                const pais = document.getElementById('sucursal-activa')?.value || 'Antofagasta';
                const res = await fetch('/api/pagos/mercadopago', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        cliente: { nombre: 'Cliente Kiosco', direccion: 'Mostrador RAÍCES', telefono: 'Kiosco' },
                        items,
                        origen: 'Kiosco 3D QR',
                        pais
                    })
                });
                if (res.ok) {
                    const link = (await res.text()).trim();
                    if (link.startsWith('http')) qrUrl = link;
                }
            } catch (e) {}
        }

        setQrMode({ total, qrUrl, metodo });
    }, []);

    const handleAssistantResponse = useCallback(async (data) => {
        if (!data) return;
        if (data.type === 'STATE_CHANGE' && data.state) {
            setAvatarState(data.state);
            return;
        }

        if (data.aiEngine === 'openai') {
            setOpenaiActive(true);
        }
        if (data.gesture) {
            setGestureSignal({ type: data.gesture, ts: Date.now() });
        }

        const bridge = window.RaicesMenuBridge;
        const act = data.action;

        if (act === 'ADD_ITEMS' && Array.isArray(data.items)) {
            if (bridge) bridge.addItems(data.items);
            syncCartTicket();
        } else if (act === 'ADD_TO_CART' && data.product) {
            if (bridge) bridge.addItems([data.product]);
            syncCartTicket();
        } else if (act === 'REMOVE_ITEM' && typeof data.removeIndex === 'number') {
            if (bridge) bridge.removeItem(data.removeIndex);
            syncCartTicket();
        } else if (act === 'CLEAR_CART') {
            if (bridge) bridge.clearCart();
            setQrMode(null);
            syncCartTicket();
        } else if (act === 'OPEN_CART') {
            if (bridge) bridge.openCart();
        } else if (act === 'CLOSE_CART') {
            if (bridge) bridge.closeCart();
        } else if (act === 'SHOW_QR_PAYMENT') {
            await openQrPaymentScreen(data.paymentMethod || 'MercadoPago');
        } else if (act === 'CLOSE_QR') {
            setQrMode(null);
        } else if (act === 'FILTER_CATEGORY' && data.category) {
            if (bridge) bridge.filterCategory(data.category);
        } else if (act === 'HIGHLIGHT_PRODUCT' && data.product?.id) {
            if (bridge) bridge.highlightProduct(data.product.id);
        } else if (act === 'FILL_CHECKOUT' && data.checkoutData) {
            if (bridge) bridge.fillCheckoutFields(data.checkoutData);
        } else if (act === 'SUBMIT_ORDER') {
            setQrMode(null);
            if (bridge) {
                const od = data.orderData || {};
                await bridge.submitOrder({
                    nombre: od.nombre || 'Cliente Kiosco',
                    direccion: od.direccion || 'Retiro en Mostrador RAÍCES',
                    telefono: od.telefono || 'Mostrador',
                    medioPago: od.medioPago || 'Efectivo'
                });
                syncCartTicket();
            }
        }

        if (data.text) {
            const celebrate = data.state === 'CELEBRATING' || act === 'ADD_ITEMS' || act === 'SUBMIT_ORDER';
            await speakHuman(data.text, {
                audioBase64: data.audioBase64 || null,
                celebrate,
                expectingReply: data.expectingReply !== false
            });
        }
    }, [openQrPaymentScreen, speakHuman, syncCartTicket]);

    // Conexión WebSocket con Spring Boot (/ws/asistente)
    useEffect(() => {
        let unmounted = false;
        let retryTimer = null;
        let attempt = 0;

        function connect() {
            if (unmounted) return;
            const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            try {
                const ws = new WebSocket(`${proto}//${window.location.host}/ws/asistente`);
                wsRef.current = ws;

                ws.onopen = () => { attempt = 0; };
                ws.onmessage = (ev) => {
                    if (unmounted) return;
                    try { handleAssistantResponse(JSON.parse(ev.data)); } catch (e) {}
                };
                ws.onclose = () => {
                    if (unmounted) return;
                    retryTimer = setTimeout(connect, Math.min(6000, 1200 * Math.pow(1.5, attempt++)));
                };
                ws.onerror = () => ws.close();
            } catch (e) {}
        }

        connect();
        return () => {
            unmounted = true;
            clearTimeout(retryTimer);
            stopRecognitionSafely();
            stopAudioMeter();
            if (wsRef.current) wsRef.current.close();
        };
    }, [handleAssistantResponse, stopAudioMeter, stopRecognitionSafely]);

    const sendUtteranceToBrain = useCallback(async (rawText, { silentUserBubble = false } = {}) => {
        const txt = (rawText || '').trim();
        if (!txt) return;

        if (!silentUserBubble) {
            setUserSubtitle(txt);
        }
        const askedSmoothies = detectSmoothieKeysFromText(txt);
        if (askedSmoothies) {
            openShowcase(askedSmoothies, 18000);
        }
        setAvatarState(AVATAR_STATES.THINKING);
        setAssistantSubtitle('🔍 Consultando en el monitor POS...');
        setGestureSignal({ type: 'POS_TAP', ts: Date.now() });

        const bridge = window.RaicesMenuBridge;
        const payload = {
            sessionId: CLIENT_SESSION_ID,
            type: 'USER_MESSAGE',
            text: txt,
            sucursal: document.getElementById('sucursal-activa')?.value || 'Antofagasta',
            cart: bridge ? bridge.getCart() : [],
            customer: bridge ? bridge.getCustomer() : {}
        };

        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(payload));
            return;
        }

        try {
            const res = await fetch('/api/asistente/conversar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                await handleAssistantResponse(await res.json());
            }
        } catch (e) {
            setAvatarState(AVATAR_STATES.IDLE);
        }
    }, [handleAssistantResponse, openShowcase]);

    const handleFridgeTap = useCallback(() => {
        if (showcaseActiveRef.current && Array.isArray(showcaseProducts) && showcaseProducts.length === 3) {
            closeShowcase();
            return;
        }
        openShowcase(['detox', 'cardio', 'gainer'], 15000);
        setGestureSignal({ type: 'FRIDGE_REACH', ts: Date.now() });
        if (!isSpeakingRef.current) {
            speakHuman('¡Aquí tienes nuestra nevera RAÍCES! Tenemos Detox, Cardio y Gainer. Toca cualquiera para verlo en 3D o pedírmelo.', {
                expectingReply: true
            });
        }
    }, [closeShowcase, openShowcase, showcaseProducts, speakHuman]);

    const handleProductTap = useCallback((key) => {
        const info = SMOOTHIE_CATALOG[key];
        if (!info) return;
        openShowcase([key], 18000);
        setGestureSignal({ type: 'FRIDGE_REACH', ts: Date.now() });
        sendUtteranceToBrain(`Cuéntame sobre el batido ${info.label}`);
    }, [openShowcase, sendUtteranceToBrain]);

    const startListening = useCallback((isAutoReopen = false) => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            if (!isAutoReopen) setShowTextInput(true);
            return;
        }

        stopRecognitionSafely();
        if (!isAutoReopen) {
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
            if (activeSourceRef.current) {
                try { activeSourceRef.current.stop(); } catch (e) {}
                activeSourceRef.current = null;
            }
            isSpeakingRef.current = false;
        }

        conversationActiveRef.current = true;
        const rec = new SR();
        rec.lang = 'es-CL';
        rec.continuous = false;
        rec.interimResults = true;
        recognitionRef.current = rec;

        let capturedFinal = '';

        rec.onstart = () => {
            setAvatarState(AVATAR_STATES.LISTENING);
        };

        rec.onresult = (ev) => {
            let interim = '';
            let finalPiece = '';
            for (let i = ev.resultIndex; i < ev.results.length; i++) {
                const tr = ev.results[i][0].transcript;
                if (ev.results[i].isFinal) finalPiece += tr;
                else interim += tr;
            }
            if (interim) setUserSubtitle(interim);
            if (finalPiece.trim()) {
                capturedFinal = finalPiece.trim();
                silentRetriesRef.current = 0;
                sendUtteranceToBrain(capturedFinal);
            }
        };

        rec.onerror = (ev) => {
            if (ev.error === 'no-speech' && isAutoReopen && silentRetriesRef.current < 2 && handsFreeRef.current && conversationActiveRef.current) {
                silentRetriesRef.current += 1;
                autoListenTimerRef.current = setTimeout(() => {
                    if (!isSpeakingRef.current && conversationActiveRef.current && handsFreeRef.current) {
                        startListening(true);
                    }
                }, 350);
                return;
            }
            if (ev.error === 'not-allowed') conversationActiveRef.current = false;
            setAvatarState(AVATAR_STATES.IDLE);
        };

        rec.onend = () => {
            if (!capturedFinal && !isSpeakingRef.current) {
                setAvatarState((prev) => (prev === AVATAR_STATES.LISTENING ? AVATAR_STATES.IDLE : prev));
            }
        };

        try {
            rec.start();
        } catch (e) {
            setAvatarState(AVATAR_STATES.IDLE);
        }
    }, [sendUtteranceToBrain, stopRecognitionSafely]);

    useEffect(() => { startListeningFnRef.current = startListening; }, [startListening]);

    const toggleMicrophone = useCallback(() => {
        setIsOpen(true);
        // Desbloquear AudioContext en el gesto del usuario para audio neural cristalino
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx && !audioCtxRef.current) audioCtxRef.current = new AudioCtx();
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
            audioCtxRef.current.resume().catch(() => {});
        }

        if (avatarState === AVATAR_STATES.LISTENING) {
            conversationActiveRef.current = false;
            stopRecognitionSafely();
            setAvatarState(AVATAR_STATES.IDLE);
            return;
        }
        silentRetriesRef.current = 0;
        startListening(false);
    }, [avatarState, startListening, stopRecognitionSafely]);

    // Eventos globales: Saludo humano automático al abrir el kiosco + reacciones al carrito
    useEffect(() => {
        const onKioskGreet = () => {
            if (greetedOnceRef.current) return;
            greetedOnceRef.current = true;
            setIsOpen(true);
            setHandsFree(true);
            conversationActiveRef.current = true;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx && !audioCtxRef.current) audioCtxRef.current = new AudioCtx();
            if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
                audioCtxRef.current.resume().catch(() => {});
            }
            sendUtteranceToBrain('__saludo_inicial__', { silentUserBubble: true });
        };

        const onCartAddedManual = (e) => {
            syncCartTicket();
            const nombre = e.detail?.nombre || 'eso';
            setGestureSignal({ type: 'POS_TAP', ts: Date.now() });
            speakHuman(`¡Listo, ya te sumé ${nombre} al carrito!`, {
                celebrate: true,
                expectingReply: conversationActiveRef.current
            });
        };

        const onVoiceStart = () => {
            setIsOpen(true);
            setHandsFree(true);
            startListening(false);
        };

        const onCheckoutVoice = () => {
            setIsOpen(true);
            setHandsFree(true);
            sendUtteranceToBrain('¿Y cómo pago?');
        };

        window.addEventListener('raices:kiosk-greet', onKioskGreet);
        window.addEventListener('raices:cart-item-added', onCartAddedManual);
        window.addEventListener('raices:assistant-voice-start', onVoiceStart);
        window.addEventListener('raices:assistant-checkout-voice', onCheckoutVoice);
        window.addEventListener('raices:assistant-toggle', () => setIsOpen((v) => !v));

        return () => {
            window.removeEventListener('raices:kiosk-greet', onKioskGreet);
            window.removeEventListener('raices:cart-item-added', onCartAddedManual);
            window.removeEventListener('raices:assistant-voice-start', onVoiceStart);
            window.removeEventListener('raices:assistant-checkout-voice', onCheckoutVoice);
        };
    }, [sendUtteranceToBrain, speakHuman, startListening, syncCartTicket]);

    const totalCarrito = cartSnapshot.reduce((s, i) => s + (Number(i.precio) || 0), 0);

    // Agrupar ítems para el ticket limpio estilo mostrador
    const groupedTicketItems = [];
    const mapTicket = new Map();
    cartSnapshot.forEach((it) => {
        const k = it.nombre;
        if (!mapTicket.has(k)) {
            const obj = { nombre: it.nombre, cantidad: 1, subtotal: Number(it.precio) || 0 };
            mapTicket.set(k, obj);
            groupedTicketItems.push(obj);
        } else {
            const obj = mapTicket.get(k);
            obj.cantidad += 1;
            obj.subtotal += Number(it.precio) || 0;
        }
    });

    const isActiveVoice =
        avatarState === AVATAR_STATES.LISTENING ||
        avatarState === AVATAR_STATES.TALKING ||
        avatarState === AVATAR_STATES.THINKING ||
        avatarState === AVATAR_STATES.CELEBRATING;

    return h(
        'div',
        {
            'aria-label': 'Asistente de Voz RAÍCES',
            style: {
                width: 'min(94vw, 540px)',
                margin: '0 auto 4px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
                position: 'relative',
                zIndex: 30
            }
        },
        // Luz slim animada encima del título RAÍCES
        h(Kiosk3DStage, {
            avatarState,
            audioLevel,
            onStageTap: toggleMicrophone
        }),

        // Controles slim + estado en una sola línea sutil
        h(
            'div',
            {
                style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexWrap: 'wrap',
                    gap: '8px'
                }
            },
            h(
                'button',
                {
                    type: 'button',
                    onClick: toggleMicrophone,
                    style: {
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '3px 12px',
                        borderRadius: '999px',
                        border:
                            avatarState === AVATAR_STATES.LISTENING
                                ? '1px solid #00f0ff'
                                : '1px solid rgba(0, 240, 255, 0.35)',
                        background:
                            avatarState === AVATAR_STATES.LISTENING
                                ? 'rgba(0, 240, 255, 0.16)'
                                : 'rgba(2, 16, 14, 0.55)',
                        color: avatarState === AVATAR_STATES.LISTENING ? '#7df9ff' : '#cbd5e1',
                        fontFamily: "'Orbitron', sans-serif",
                        fontSize: '0.64rem',
                        fontWeight: 800,
                        letterSpacing: '0.8px',
                        cursor: 'pointer',
                        backdropFilter: 'blur(4px)'
                    }
                },
                h('i', {
                    className: avatarState === AVATAR_STATES.LISTENING ? 'bi bi-soundwave' : 'bi bi-mic-fill',
                    style: { color: avatarState === AVATAR_STATES.LISTENING ? '#00f0ff' : '#22ffa3' }
                }),
                avatarState === AVATAR_STATES.LISTENING
                    ? 'ESCUCHANDO...'
                    : avatarState === AVATAR_STATES.THINKING
                    ? 'PROCESANDO...'
                    : avatarState === AVATAR_STATES.TALKING
                    ? 'HABLANDO...'
                    : 'ASISTENTE DE VOZ · TOCA PARA HABLAR'
            ),
            h(
                'button',
                {
                    type: 'button',
                    onClick: () => setShowTextInput((s) => !s),
                    title: 'Escribir al asistente',
                    style: {
                        padding: '3px 9px',
                        borderRadius: '999px',
                        border: '1px solid rgba(255,255,255,0.2)',
                        background: 'rgba(2, 16, 14, 0.55)',
                        color: '#cbd5e1',
                        fontSize: '0.72rem',
                        cursor: 'pointer'
                    }
                },
                h('i', { className: 'bi bi-keyboard' })
            ),
            groupedTicketItems.length > 0
                ? h(
                      'button',
                      {
                          type: 'button',
                          onClick: () => sendUtteranceToBrain('¿Y cómo pago?'),
                          style: {
                              padding: '3px 10px',
                              borderRadius: '999px',
                              border: '1px solid rgba(250, 204, 21, 0.55)',
                              background: 'rgba(20, 16, 2, 0.6)',
                              color: '#fde047',
                              fontFamily: "'Orbitron', sans-serif",
                              fontSize: '0.62rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                          }
                      },
                      `PAGAR (${formatearCLP(totalCarrito)})`
                  )
                : null
        ),

        // Subtítulo limpio solo cuando está activo o respondiendo
        (isActiveVoice || userSubtitle || assistantSubtitle) && (userSubtitle || assistantSubtitle)
            ? h(
                  'div',
                  {
                      style: {
                          maxWidth: '520px',
                          textAlign: 'center',
                          padding: '2px 10px',
                          fontFamily: "'Rajdhani', sans-serif",
                          fontSize: '0.95rem',
                          fontWeight: 700,
                          color: '#e2e8f0',
                          textShadow: '0 2px 8px #000'
                      }
                  },
                  userSubtitle
                      ? h(
                            'span',
                            { style: { color: '#7df9ff', marginRight: '8px', fontSize: '0.85rem' } },
                            `Tú: “${userSubtitle}”`
                        )
                      : null,
                  assistantSubtitle ? h('span', null, assistantSubtitle) : null
              )
            : null,

        // Input de texto opcional
        showTextInput
            ? h(
                  'form',
                  {
                      onSubmit: (e) => {
                          e.preventDefault();
                          if (!inputText.trim()) return;
                          sendUtteranceToBrain(inputText);
                          setInputText('');
                      },
                      style: {
                          display: 'flex',
                          gap: '6px',
                          width: 'min(92vw, 420px)',
                          marginTop: '2px'
                      }
                  },
                  h('input', {
                      type: 'text',
                      value: inputText,
                      onChange: (e) => setInputText(e.target.value),
                      placeholder: 'Pregúntale al asistente RAÍCES...',
                      style: {
                          flex: 1,
                          borderRadius: '999px',
                          border: '1px solid rgba(0, 240, 255, 0.45)',
                          background: 'rgba(4, 20, 18, 0.88)',
                          color: '#fff',
                          padding: '5px 14px',
                          fontSize: '0.84rem',
                          outline: 'none'
                      }
                  }),
                  h(
                      'button',
                      {
                          type: 'submit',
                          style: {
                              borderRadius: '999px',
                              border: 'none',
                              padding: '5px 14px',
                              background: '#00f0ff',
                              color: '#021614',
                              fontFamily: "'Orbitron', sans-serif",
                              fontWeight: 800,
                              fontSize: '0.72rem',
                              cursor: 'pointer'
                          }
                      },
                      'ENVIAR'
                  )
              )
            : null,

        // Modal limpio solo cuando pide pagar por QR
        qrMode
            ? h(
                  'div',
                  {
                      style: {
                          position: 'fixed',
                          inset: 0,
                          zIndex: 99998,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'rgba(0, 0, 0, 0.78)',
                          backdropFilter: 'blur(6px)',
                          padding: '16px'
                      },
                      onClick: () => setQrMode(null)
                  },
                  h(
                      'div',
                      {
                          style: {
                              width: 'min(360px, 94vw)',
                              borderRadius: '20px',
                              overflow: 'hidden',
                              border: '2px solid #22ffa3',
                              boxShadow: '0 20px 60px rgba(0,0,0,0.9)'
                          },
                          onClick: (ev) => ev.stopPropagation()
                      },
                      h(KioskQrOverlay, {
                          total: qrMode.total,
                          qrUrl: qrMode.qrUrl,
                          onConfirmPaid: () => sendUtteranceToBrain('Listo, confirmar compra'),
                          onRequestDelivery: () => sendUtteranceToBrain('Quiero envío a domicilio'),
                          onCancelQr: () => {
                              setQrMode(null);
                              sendUtteranceToBrain('Seguir comprando');
                          }
                      })
                  )
              )
            : null
    );
}

// Montar la Luz Slim Siri encima del título RAÍCES
const rootEl = document.getElementById('raices-assistant-3d-root');
if (rootEl) {
    createRoot(rootEl).render(h(RaicesKioskAssistantApp));
}
