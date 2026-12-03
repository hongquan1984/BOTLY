import type { ReactNode } from 'react';

type Props = {
  moving: boolean;
  facingAngle?: number;
  fallback: ReactNode;
};

/** Native-safe fallback: the existing sprite remains the visible character. */
export function GLBCharacter({ fallback }: Props) {
  return <>{fallback}</>;
}
