import { useId, useState, type ReactNode } from 'react';

export function AnalysisTerm({ children, definition }: { children: ReactNode; definition: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <span className="analysis-term relative inline-block" onBlur={() => setOpen(false)}>
      <button
        type="button"
        aria-describedby={id}
        aria-expanded={open}
        className="inline-flex min-h-6 cursor-help items-center gap-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0044cc]"
        onClick={() => setOpen((previous) => !previous)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            setOpen(false);
            event.preventDefault();
          }
        }}
      >
        <span>{children}</span>
        <span aria-hidden="true" className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-current font-mono text-[10px] leading-none">
          ?
        </span>
      </button>
      <span id={id} className="analysis-definition" data-open={open}>
        {definition}
      </span>
    </span>
  );
}
