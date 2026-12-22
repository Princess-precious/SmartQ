import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type DialState = 'waiting' | 'almost' | 'paused' | 'stale';

const SIZE = 340;
const C = SIZE / 2;
const TRACK_R = 145;
const BEZEL_R = 112;
const ARC_LENGTH = 2 * Math.PI * TRACK_R;

function polar(radius: number, turns: number) {
  const angle = turns * 2 * Math.PI - Math.PI / 2;
  return { x: C + radius * Math.cos(angle), y: C + radius * Math.sin(angle) };
}

function Tick({ turns, from, to, width, className }: { turns: number; from: number; to: number; width: number; className?: string }) {
  const a = polar(from, turns);
  const b = polar(to, turns);
  return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={width} strokeLinecap="round" className={className} />;
}

interface DialProps {
  /** Share of the queue passed since joining, 0–1. */
  progress: number;
  state: DialState;
  children: ReactNode;
}

/**
 * The bezel dial from reference image 2. The thick arc grows from 12 o'clock as
 * people ahead are served, so the ring closes toward your turn. Decorative:
 * the same facts are in the text beside it.
 */
export function Dial({ progress, state, children }: DialProps) {
  const fraction = Math.min(1, Math.max(0.015, progress));
  const almost = state === 'almost';
  return (
    <div className="@container relative mx-auto aspect-square w-full max-w-[min(84vw,22.5rem)]" data-state={state}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className={cn('size-full transition-opacity duration-(--dur-slow)', state === 'stale' && 'opacity-40')} aria-hidden="true">
        {/* Outer glass track with fine hairlines */}
        <circle cx={C} cy={C} r={TRACK_R} fill="none" stroke="var(--surface-glass)" strokeWidth="34" />
        <g stroke="var(--fg)" className="opacity-25">
          {Array.from({ length: 120 }, (_, i) => (
            <Tick key={i} turns={i / 120} from={133} to={157} width={0.75} />
          ))}
        </g>
        {/* Progress arc */}
        <circle
          cx={C}
          cy={C}
          r={TRACK_R}
          fill="none"
          strokeWidth="26"
          strokeLinecap="round"
          transform={`rotate(-90 ${C} ${C})`}
          strokeDasharray={`${ARC_LENGTH} ${ARC_LENGTH}`}
          strokeDashoffset={ARC_LENGTH * (1 - fraction)}
          className={cn(
            'transition-[stroke-dashoffset,stroke] duration-(--dur-figure) ease-standard',
            almost ? 'stroke-accent' : state === 'paused' ? 'stroke-fg-subtle' : 'stroke-fg',
          )}
        />
        {/* "Now" marker at the arc's leading end */}
        <g
          style={{ transform: `rotate(${fraction * 360}deg)`, transformOrigin: 'center' }}
          className="transition-transform duration-(--dur-figure) ease-standard"
        >
          <Tick turns={0} from={124} to={128} width={3} className={almost ? 'stroke-accent' : 'stroke-fg-subtle'} />
        </g>
        {/* White bezel with major and minor ticks */}
        <circle cx={C} cy={C} r={BEZEL_R} fill="none" stroke="var(--snow)" strokeWidth="22" />
        <g stroke="var(--ink-950)">
          {Array.from({ length: 60 }, (_, i) =>
            i % 5 === 0 ? (
              <Tick key={i} turns={i / 60} from={104} to={115} width={2.5} />
            ) : (
              <Tick key={i} turns={i / 60} from={108} to={115} width={1.25} />
            ),
          )}
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
