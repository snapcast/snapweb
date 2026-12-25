import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';

const PATHS = {
  rooms: 'M3 11l9-8 9 8v10H3zM9 21v-7h6v7',
  devices: 'M6 2h12v20H6zM12 6h.01M12 12a3.5 3.5 0 100 7 3.5 3.5 0 000-7z',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4a3 3 0 100 6 3 3 0 000-6zM8 14a3 3 0 100 6 3 3 0 000-6z',
  volume: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11',
  muted: 'M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  previous: 'M19 5L9 12l10 7zM5 5v14',
  next: 'M5 5l10 7-10 7zM19 5v14',
  listen: 'M4 18v-5a8 8 0 0116 0v5M4 14h3v6H4zM17 14h3v6h-3z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} strokeWidth={name === 'more' ? 3.5 : undefined} /></svg>;
}

export function IconButton({ icon, label, onClick, className = '', pressed, disabled }:
  { icon: IconName, label: string, onClick: () => void, className?: string, pressed?: boolean, disabled?: boolean }) {
  return <button type="button" className={'ico ' + className} aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}><Icon name={icon} /></button>;
}

export function MuteButton({ muted, label, onClick }: { muted: boolean, label: string, onClick: () => void }) {
  return <IconButton icon={muted ? 'muted' : 'volume'} label={label} pressed={muted} className={muted ? 'muted' : ''} onClick={onClick} />;
}

type RangeProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: number;
  /// called for every change while dragging
  onSlide?: (_value: number) => void;
  /// called once, when the slider is released
  onCommit?: (_value: number) => void;
};

/// Slider that keeps its own value while it is dragged, so updates from the server don't move it
export function Range({ value, onSlide, onCommit, ...rest }: RangeProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState<number | null>(null);

  // React's onChange is the DOM's "input" event, there is no prop for the DOM's "change"
  useEffect(() => {
    const input = ref.current!;
    const commit = () => {
      onCommit?.(Number(input.value));
      setDrag(null);
    };
    input.addEventListener('change', commit);
    return () => input.removeEventListener('change', commit);
  }, [onCommit]);

  return <input ref={ref} type="range" {...rest} value={drag ?? value}
    onChange={event => { setDrag(Number(event.target.value)); onSlide?.(Number(event.target.value)); }} />;
}

export function Switch({ label, checked, onChange }: { label: string, checked: boolean, onChange: (_checked: boolean) => void }) {
  return <label className="sw">{label}<input type="checkbox" role="switch" checked={checked} onChange={event => onChange(event.target.checked)} /></label>;
}

export function Card({ title, info, children }: { title: string, info?: ReactNode, children?: ReactNode }) {
  return <section className="card"><div><h2>{title}</h2>{info && <p className="dim">{info}</p>}</div>{children}</section>;
}
