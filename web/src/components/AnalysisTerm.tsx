import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export function AnalysisTerm({
  children,
  definition,
  subnote,
}: {
  children: ReactNode;
  definition: string;
  subnote?: string | null;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  return (
    <span ref={rootRef} className="analysis-term relative inline-flex items-center">
      <button
        type="button"
        aria-describedby={id}
        aria-expanded={open}
        className="group inline-flex items-center gap-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0044cc]"
        onClick={(event) => {
          event.stopPropagation();
          setOpen((previous) => !previous);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            setOpen(false);
            event.preventDefault();
          }
        }}
      >
        <span>{children}</span>
        <span
          aria-hidden="true"
          className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-[#d4d4d8] font-mono text-[9px] leading-none text-[#71717a] transition group-hover:border-[#0a0a0a] group-hover:text-[#0a0a0a]"
        >
          ?
        </span>
      </button>
      <span id={id} role="tooltip" className="analysis-definition" data-open={open}>
        <span className="block text-[12px] leading-[1.45] text-[#18181b]">{definition}</span>
        {subnote && (
          <span className="mt-1 block font-mono text-[10px] text-[#71717a]">{subnote}</span>
        )}
      </span>
    </span>
  );
}
