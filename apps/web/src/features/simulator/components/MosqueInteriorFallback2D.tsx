import { cn } from "@/lib/cn";
import type { ComputedLightingState, MosqueZone } from "@/three/mosque/types";

interface MosqueInteriorFallback2DProps {
  lighting?: ComputedLightingState;
  zone?: MosqueZone;
  className?: string;
}

/**
 * Fallback 2D kompleks masjid monumental (Eksterior Pelataran & Interior Aula)
 * yang dipakai saat WebGL tidak tersedia atau `?3d=off`.
 */
export function MosqueInteriorFallback2D({ lighting, zone = "exterior", className }: MosqueInteriorFallback2DProps) {
  const isNight = lighting?.isNight ?? false;
  const winGlow = lighting?.windowGlowColor ?? "#fff3d6";
  const beamColor = lighting?.beamColor ?? "#ffe8ba";
  const beamOpacity = Math.min(0.45, (lighting?.beamOpacity ?? 0.24) * 1.4);
  const wallTint = isNight ? "#3a352c" : lighting?.phase === "maghrib" ? "#917257" : lighting?.phase === "fajr" ? "#6d7482" : "#d9cbb1";
  const wallShade = isNight ? "#22201c" : lighting?.phase === "maghrib" ? "#5c4536" : lighting?.phase === "fajr" ? "#464d59" : "#b8a484";
  const marbleTint = isNight ? "#403c35" : "#e6dcc7";

  if (zone === "exterior") {
    const skyTop = lighting?.skyTopColor ?? "#3368a3";
    const skyMid = lighting?.skyMidColor ?? "#92b3cc";
    const skyHor = lighting?.skyHorizonColor ?? "#fae0b4";
    return (
      <div
        data-testid="hero-fallback"
        className={cn("relative h-full w-full overflow-hidden bg-[#121820] transition-colors duration-700", className)}
      >
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="ext-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={skyTop} />
              <stop offset="52%" stopColor={skyMid} />
              <stop offset="100%" stopColor={skyHor} />
            </linearGradient>
            <linearGradient id="ext-pool" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isNight ? "#0d1624" : "#3b4c5e"} />
              <stop offset="100%" stopColor={isNight ? "#1b283b" : "#8ea4b8"} />
            </linearGradient>
          </defs>
          <rect width="1440" height="580" fill="url(#ext-sky)" />
          {/* 4 Menara */}
          {[330, 500, 940, 1110].map((mx, i) => (
            <g key={mx} fill={wallTint} stroke={wallShade} strokeWidth="2">
              <rect x={mx - (i === 0 || i === 3 ? 22 : 14)} y={i === 0 || i === 3 ? 80 : 165} width={i === 0 || i === 3 ? 44 : 28} height={380} />
              <rect x={mx - (i === 0 || i === 3 ? 30 : 20)} y={i === 0 || i === 3 ? 150 : 230} width={i === 0 || i === 3 ? 60 : 40} height="18" fill={wallShade} />
            </g>
          ))}
          {/* Kubah Agung Berusuk */}
          <path d="M 605 340 Q 720 145 835 340 Z" fill={wallTint} stroke={wallShade} strokeWidth="3" />
          <circle cx="720" cy="185" r="9" fill="none" stroke="#d4b26a" strokeWidth="3" />
          {/* Fasad Utama + Gerbang Pishtaq */}
          <rect x="440" y="340" width="560" height="225" fill={wallTint} stroke={wallShade} strokeWidth="2" />
          <path d="M 675 565 L 675 435 Q 720 370 765 435 L 765 565 Z" fill="#ffc978" opacity="0.9" />
          {/* Arkade Barat */}
          <polygon points="0,120 440,360 440,565 0,680" fill={wallShade} />
          {/* Pelataran Marmer */}
          <polygon points="0,680 440,565 1000,565 1440,680 1440,900 0,900" fill={marbleTint} />
          {/* Kolam Refleksi Tengah */}
          <polygon points="480,900 610,645 830,645 960,900" fill="url(#ext-pool)" stroke="#8f7e65" strokeWidth="4" />
          <ellipse cx="720" cy="790" rx="75" ry="42" fill={wallTint} opacity="0.32" />
        </svg>
      </div>
    );
  }

  return (
    <div
      data-testid="hero-fallback"
      className={cn("relative h-full w-full overflow-hidden bg-[#121820] transition-colors duration-700", className)}
    >
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
        <defs>
          <linearGradient id="fb-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={wallTint} />
            <stop offset="100%" stopColor={wallShade} />
          </linearGradient>
          <linearGradient id="fb-carpet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isNight ? "#0a2a1f" : "#114c37"} />
            <stop offset="100%" stopColor={isNight ? "#071f16" : "#0d3b2b"} />
          </linearGradient>
          <linearGradient id="fb-beam" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={beamColor} stopOpacity={beamOpacity} />
            <stop offset="100%" stopColor={beamColor} stopOpacity="0" />
          </linearGradient>
          <radialGradient id="fb-lantern" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffe5a3" stopOpacity={isNight ? 0.85 : 0.35} />
            <stop offset="100%" stopColor="#ffba5c" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Latar dinding belakang kiblat */}
        <rect width="1440" height="900" fill="url(#fb-wall)" />

        {/* Kubah atas */}
        <path d="M 380 260 Q 720 -60 1060 260 Z" fill={wallShade} opacity="0.7" />
        <ellipse cx="720" cy="245" rx="340" ry="38" fill="none" stroke="#d4b26a" strokeOpacity="0.45" strokeWidth="3" />

        {/* Dinding samping perspektif */}
        <polygon points="0,0 380,220 380,620 0,760" fill={wallShade} />
        <polygon points="1440,0 1060,220 1060,620 1440,760" fill={wallShade} />

        {/* Jendela lengkung monumental sisi kanan & kiri */}
        {[
          { x: 1120, y: 260, w: 92, h: 250 },
          { x: 1255, y: 210, w: 120, h: 320 },
          { x: 228, y: 260, w: 92, h: 250 },
          { x: 65, y: 210, w: 120, h: 320 },
        ].map((win, idx) => (
          <g key={idx}>
            <path
              d={`M ${win.x} ${win.y + win.h} L ${win.x} ${win.y + win.h * 0.35} Q ${win.x + win.w / 2} ${win.y - 25} ${win.x + win.w} ${win.y + win.h * 0.35} L ${win.x + win.w} ${win.y + win.h} Z`}
              fill={winGlow}
              stroke="#6b543a"
              strokeWidth="6"
            />
          </g>
        ))}

        {/* Lantai marmer samping */}
        <polygon points="0,760 380,620 1060,620 1440,760 1440,900 0,900" fill={marbleTint} />

        {/* Hamparan karpet zamrud tengah dengan garis shaf emas */}
        <polygon points="210,900 450,625 990,625 1230,900" fill="url(#fb-carpet)" stroke="#c9ab67" strokeWidth="3" />
        {[660, 705, 755, 815, 875].map((y, idx) => {
          const t = (y - 625) / 275;
          const xL = 450 - t * 240;
          const xR = 990 + t * 240;
          return <line key={idx} x1={xL} y1={y} x2={xR} y2={y} stroke="#d4b26a" strokeOpacity="0.48" strokeWidth={1.2 + t * 1.4} />;
        })}

        {/* Mihrab sentral */}
        <rect x="615" y="340" width="210" height="285" fill={wallTint} stroke="#c9a861" strokeWidth="3" />
        <path d="M 655 625 L 655 465 Q 720 375 785 465 L 785 625 Z" fill="#3a271a" stroke="#d4b26a" strokeWidth="4" />
        <path d="M 672 625 L 672 478 Q 720 408 768 478 L 768 625 Z" fill="#231810" />

        {/* Mimbar kayu di kanan Mihrab */}
        <polygon points="850,625 850,490 925,445 925,625" fill="#593822" stroke="#c9a861" strokeWidth="2" />
        <polygon points="888,445 918,385 948,445" fill="#6b442a" />

        {/* Deretan pilar kiri & kanan */}
        {[380, 1060, 260, 1180].map((cx, idx) => (
          <g key={cx}>
            <rect x={cx - (idx < 2 ? 16 : 24)} y={idx < 2 ? 235 : 140} width={idx < 2 ? 32 : 48} height={idx < 2 ? 395 : 530} fill={marbleTint} stroke="#8f7d63" strokeWidth="2" />
            <rect x={cx - (idx < 2 ? 22 : 32)} y={idx < 2 ? 220 : 120} width={idx < 2 ? 44 : 64} height="22" fill="#c9b490" />
          </g>
        ))}

        {/* Lampu gantung kuningan tengah */}
        <line x1="720" y1="0" x2="720" y2="335" stroke="#b8934a" strokeWidth="4" />
        <ellipse cx="720" cy="335" rx="165" ry="26" fill="none" stroke="#c9a355" strokeWidth="6" />
        <ellipse cx="720" cy="295" rx="105" ry="18" fill="none" stroke="#c9a355" strokeWidth="4" />
        <circle cx="720" cy="330" r="190" fill="url(#fb-lantern)" />

        {/* Berkas cahaya matahari diagonal menembus aula */}
        {!isNight && (
          <>
            <polygon points="1220,240 1350,350 760,900 480,900" fill="url(#fb-beam)" />
            <polygon points="1130,290 1210,360 660,790 520,790" fill="url(#fb-beam)" />
          </>
        )}
      </svg>
    </div>
  );
}
