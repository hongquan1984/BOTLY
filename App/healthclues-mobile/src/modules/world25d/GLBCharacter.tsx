import type { ReactNode } from 'react';

type Props = {
  moving: boolean;
  facingAngle?: number;
  fallback: ReactNode;
};

/** TypeScript fallback; Metro still prefers the platform-specific implementation. */
export function GLBCharacter({ fallback }: Props) {
  return <>{fallback}</>;
}
