import type { ReactNode } from 'react';

export interface FuzzyTextProps {
  children: ReactNode;
  fontSize?: number | string;
  fontWeight?: string | number;
  fontFamily?: string;
  color?: string;
  enableHover?: boolean;
  baseIntensity?: number;
  hoverIntensity?: number;
  fuzzRange?: number;
  fps?: number;
  direction?: 'horizontal' | 'vertical' | 'both';
  transitionDuration?: number;
  clickEffect?: boolean;
  glitchMode?: boolean;
  glitchInterval?: number;
  glitchDuration?: number;
  gradient?: string[] | null;
  letterSpacing?: number;
  sliceSize?: number;
  trigger?: 'hover' | 'always' | 'click';
  intro?: boolean;
  introDuration?: number;
  colorSplit?: number;
  className?: string;
}

export default function FuzzyText(props: FuzzyTextProps): ReactNode;
