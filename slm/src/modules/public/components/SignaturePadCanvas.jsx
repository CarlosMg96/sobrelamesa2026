import React, {
    forwardRef,
    useCallback,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from 'react';

const SignaturePadCanvas = forwardRef(({ onChange, disabled = false }, ref) => {
    const canvasRef = useRef(null);
    const isDrawingRef = useRef(false);
    const lastPointRef = useRef(null);
    const hasStrokesRef = useRef(false);
    const [isEmpty, setIsEmpty] = useState(true);

    const configureContext = useCallback((ctx) => {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.25;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }, []);

    const resizeCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const dpr = window.devicePixelRatio || 1;
        const previousData = hasStrokesRef.current
            ? canvas.toDataURL('image/png')
            : null;

        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);

        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        configureContext(ctx);

        if (previousData) {
            const img = new Image();
            img.onload = () => {
                ctx.drawImage(img, 0, 0, rect.width, rect.height);
            };
            img.src = previousData;
        }
    }, [configureContext]);

    useEffect(() => {
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);
        return () => window.removeEventListener('resize', resizeCanvas);
    }, [resizeCanvas]);

    const getPoint = (event) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        return {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
        };
    };

    const handlePointerDown = (event) => {
        if (disabled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;

        event.preventDefault();
        if (canvas.setPointerCapture) {
            try {
                canvas.setPointerCapture(event.pointerId);
            } catch {
                // Ignorar si el navegador no soporta pointer capture en este evento
            }
        }

        const point = getPoint(event);
        isDrawingRef.current = true;
        lastPointRef.current = point;

        const ctx = canvas.getContext('2d');
        configureContext(ctx);
        ctx.beginPath();
        ctx.arc(point.x, point.y, 1.1, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();

        if (!hasStrokesRef.current) {
            hasStrokesRef.current = true;
            setIsEmpty(false);
            if (onChange) onChange(false);
        }
    };

    const handlePointerMove = (event) => {
        if (!isDrawingRef.current || disabled) return;
        const canvas = canvasRef.current;
        if (!canvas || !lastPointRef.current) return;

        event.preventDefault();
        const point = getPoint(event);
        const ctx = canvas.getContext('2d');
        configureContext(ctx);

        ctx.beginPath();
        ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();

        lastPointRef.current = point;
    };

    const finishStroke = () => {
        isDrawingRef.current = false;
        lastPointRef.current = null;
    };

    const clear = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
        hasStrokesRef.current = false;
        setIsEmpty(true);
        if (onChange) onChange(true);
    }, [onChange]);

    useImperativeHandle(
        ref,
        () => ({
            clear,
            isEmpty: () => !hasStrokesRef.current,
            toDataURL: () => {
                const canvas = canvasRef.current;
                if (!canvas || !hasStrokesRef.current) return '';
                return canvas.toDataURL('image/png');
            },
        }),
        [clear]
    );

    return (
        <div>
            <div className="slm-signature-canvas-wrap">
                <canvas
                    ref={canvasRef}
                    className="slm-signature-canvas"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishStroke}
                    onPointerCancel={finishStroke}
                    onPointerLeave={finishStroke}
                />
                {isEmpty && (
                    <div className="slm-signature-placeholder">
                        <i className="bi bi-pen me-2" />
                        Dibuja tu firma aquí (mouse o pantalla táctil)
                    </div>
                )}
            </div>
            <div className="d-flex justify-content-between align-items-center mt-2">
                <small className="text-muted">
                    Usa tu dedo o cursor para firmar dentro del recuadro.
                </small>
                <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={clear}
                    disabled={disabled || isEmpty}
                >
                    <i className="bi bi-eraser me-1" />
                    Limpiar firma
                </button>
            </div>
        </div>
    );
});

SignaturePadCanvas.displayName = 'SignaturePadCanvas';

export default SignaturePadCanvas;
