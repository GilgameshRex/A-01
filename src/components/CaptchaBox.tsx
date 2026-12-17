import { useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { audioEngine } from '../utils/audio';

const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateCaptchaCode(length = 5): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CAPTCHA_CHARS[Math.floor(Math.random() * CAPTCHA_CHARS.length)];
  }
  return out;
}

interface CaptchaBoxProps {
  code: string;
  refreshLabel: string;
  onRefresh: () => void;
}

export function CaptchaBox({ code, refreshLabel, onRefresh }: CaptchaBoxProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // Warm cream background
    ctx.fillStyle = '#FFF5F7';
    ctx.fillRect(0, 0, w, h);

    // Subtle noise lines
    const lineColors = ['#FDA4AF', '#FDE68A', '#BAE6FD', '#C4B5FD'];
    for (let i = 0; i < 6; i += 1) {
      ctx.strokeStyle = lineColors[i % lineColors.length];
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(Math.random() * w, Math.random() * h);
      ctx.lineTo(Math.random() * w, Math.random() * h);
      ctx.stroke();
    }

    // Subtle dots
    for (let i = 0; i < 24; i += 1) {
      ctx.fillStyle = lineColors[i % lineColors.length];
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw characters with slight rotation
    const charColors = ['#BE123C', '#0369A1', '#7C3AED', '#B45309', '#047857'];
    const step = (w - 20) / code.length;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    for (let i = 0; i < code.length; i += 1) {
      const ch = code[i];
      const x = 14 + step * i + step / 2;
      const y = h / 2 + (Math.random() * 6 - 3);
      const angle = (Math.random() - 0.5) * 0.42;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.font = 'bold 22px "JetBrains Mono", monospace';
      ctx.fillStyle = charColors[i % charColors.length];
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }
  }, [code]);

  return (
    <div className="flex items-center gap-2 shrink-0">
      <canvas
        ref={canvasRef}
        width={142}
        height={44}
        className="rounded-xl border-2 border-rose-200 select-none"
        aria-label="CAPTCHA"
      />
      <button
        type="button"
        onClick={() => {
          audioEngine.playClick();
          onRefresh();
        }}
        title={refreshLabel}
        aria-label={refreshLabel}
        className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 transition-colors shrink-0"
      >
        <RefreshCw className="w-4 h-4" />
      </button>
    </div>
  );
}
