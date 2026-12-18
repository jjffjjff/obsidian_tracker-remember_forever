import { useLayoutEffect, useRef } from 'react';
import { setIcon } from 'obsidian';

/** Lucide icon, drawn by Obsidian so it inherits the theme's icon sizing. */
export function Icon({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (ref.current) setIcon(ref.current, name);
  }, [name]);
  return <span ref={ref} className="tvh-icon" />;
}
