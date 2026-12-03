import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import { numericRanges } from '../model/schema';
import type { ColorKey, LayerName, NumberKey, NumericRange } from '../model/schema';
import { useSkyStore } from '../state/skyStore';
import type { EditKey } from '../state/skyStore';

interface IconButtonProps {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
}

export function IconButton({ label, children, onClick, disabled, pressed, className = '' }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`icon-button ${className}`}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

interface CommitInputProps {
  label: string;
  value: string;
  onCommit: (value: string) => void;
  maxLength: number;
  className?: string;
  id?: string;
}

export function CommitInput({ label, value, onCommit, maxLength, className, id }: CommitInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancel = useRef(false);

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      cancel.current = event.key === 'Escape';
      event.currentTarget.blur();
    }
  }

  return (
    <input
      className={className}
      id={id}
      type="text"
      aria-label={label}
      title={label}
      spellCheck={false}
      maxLength={maxLength}
      value={draft ?? value}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onKeyDown={handleKey}
      onBlur={() => {
        if (!cancel.current && draft?.trim() && draft !== value) onCommit(draft);
        setDraft(null);
        cancel.current = false;
      }}
    />
  );
}

export function ColorField<L extends LayerName>({ layer, name, label }: {
  layer: L;
  name: ColorKey<L>;
  label: string;
}) {
  const color = useSkyStore((state) => state.project[layer][name] as string);
  return (
    <ColorControl
      color={color}
      label={label}
      editKey={`${layer}.${name}`}
      onChange={(value) => useSkyStore.getState().setColor(layer, name, value)}
    />
  );
}

export function ColorControl({ color, label, editKey, onChange }: {
  color: string;
  label: string;
  editKey: EditKey;
  onChange: (value: string) => void;
}) {
  useEffect(() => () => useSkyStore.getState().commitEdit(editKey), [editKey]);
  return (
    <label className="color-field">
      <span className="color-label">{label}</span>
      <span className="color-well">
        <span className="color-sample" style={{ backgroundColor: color }} />
        <span className="color-value">{color}</span>
        <input
          type="color"
          aria-label={label}
          title={`Edit ${label.toLowerCase()} color`}
          value={color}
          onFocus={() => useSkyStore.getState().beginEdit(editKey)}
          onBlur={() => useSkyStore.getState().commitEdit(editKey)}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      </span>
    </label>
  );
}

const adjustmentKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];

interface RangeFieldProps<L extends LayerName> {
  layer: L;
  name: NumberKey<L>;
  label: string;
  description: string;
  unit?: string;
}

export function RangeField<L extends LayerName>({ layer, name, label, description, unit }: RangeFieldProps<L>) {
  const value = useSkyStore((state) => state.project[layer][name] as number);
  return (
    <NumericControl
      fieldId={`field-${layer}-${name}`}
      editKey={`${layer}.${name}`}
      label={label}
      description={description}
      unit={unit}
      range={numericRanges[layer][name]}
      value={value}
      onChange={(number) => useSkyStore.getState().setNumber(layer, name, number)}
    />
  );
}

interface NumericControlProps {
  fieldId: string;
  editKey: EditKey;
  label: string;
  description: string;
  unit?: string;
  range: NumericRange;
  value: number;
  onChange: (value: number) => void;
}

export function NumericControl({ fieldId, editKey, label, description, unit, range, value, onChange }: NumericControlProps) {
  const { min, max, step } = range;
  const decimals = step >= 1 ? 0 : step === 0.1 || step === 0.5 ? 1 : 2;
  const [draft, setDraft] = useState<string | null>(null);
  const stopPointer = useRef<AbortController | null>(null);
  const cancelNumber = useRef(false);
  const amount = ((value - min) / (max - min)) * 100;

  useEffect(() => () => {
    stopPointer.current?.abort();
    useSkyStore.getState().commitEdit(editKey);
  }, [editKey]);

  function commitNumber() {
    const number = Number(draft);
    if (!cancelNumber.current && draft?.trim() && Number.isFinite(number)) {
      onChange(number);
    }
    cancelNumber.current = false;
    setDraft(null);
  }

  function beginPointer(pointerId: number) {
    useSkyStore.getState().beginEdit(editKey);
    stopPointer.current?.abort();
    const pointer = new AbortController();
    stopPointer.current = pointer;
    function finish(event?: PointerEvent) {
      if (event && event.pointerId !== pointerId) return;
      useSkyStore.getState().commitEdit(editKey);
      pointer.abort();
    }
    window.addEventListener('pointerup', finish, { signal: pointer.signal });
    window.addEventListener('pointercancel', finish, { signal: pointer.signal });
    window.addEventListener('blur', () => finish(), { signal: pointer.signal });
  }

  return (
    <div className="range-field" title={description}>
      <div className="range-heading">
        <label htmlFor={fieldId}>{label}</label>
        <span className="number-well">
          <input
            aria-label={`${label} value`}
            value={draft ?? value.toFixed(decimals)}
            type="number"
            min={min}
            max={max}
            step={step}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onBlur={commitNumber}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === 'Escape') {
                event.preventDefault();
                cancelNumber.current = event.key === 'Escape';
                event.currentTarget.blur();
              }
            }}
          />
          {unit && <span aria-hidden="true">{unit}</span>}
        </span>
      </div>
      <input
        id={fieldId}
        className="range-track"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={`${value}${unit ?? ''}`}
        style={{ '--range-fill': `${amount}%` } as CSSProperties}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
        onPointerDown={(event) => {
          if (event.button === 0) beginPointer(event.pointerId);
        }}
        onKeyDown={(event) => {
          if (adjustmentKeys.includes(event.key)) useSkyStore.getState().beginEdit(editKey);
        }}
        onKeyUp={(event) => {
          if (adjustmentKeys.includes(event.key)) useSkyStore.getState().commitEdit(editKey);
        }}
        onBlur={() => {
          if (stopPointer.current?.signal.aborted !== false) useSkyStore.getState().commitEdit(editKey);
        }}
      />
    </div>
  );
}

export function PanelSection({
  id, title, icon, reset, children, active, onActiveChange,
}: {
  id: string;
  title: string;
  icon: ReactNode;
  reset?: () => void;
  children: ReactNode;
  active?: boolean;
  onActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const expanded = active !== false && open;
  return (
    <section className="inspector-section">
      <div className="section-heading">
        <h3>
          <button
            className="section-toggle"
            type="button"
            aria-expanded={expanded}
            disabled={active === false}
            aria-controls={id}
            onClick={() => setOpen(!open)}
          >
            {icon}
            {title}
            <ChevronDown className={expanded ? 'section-chevron' : 'section-chevron closed'} size={15} />
          </button>
        </h3>
        {active !== undefined && (
          <label className="layer-switch" title={`Enable ${title.toLowerCase()}`}>
            <input
              type="checkbox"
              role="switch"
              aria-label={`Enable ${title.toLowerCase()}`}
              checked={active}
              onChange={(event) => {
                if (event.currentTarget.checked) setOpen(true);
                onActiveChange?.(event.currentTarget.checked);
              }}
            />
            <span aria-hidden="true" />
          </label>
        )}
        {reset && (
          <IconButton label={`Reset ${title.toLowerCase()}`} onClick={reset}><RotateCcw size={14} /></IconButton>
        )}
      </div>
      <div id={id} className="inspector-fields" hidden={!expanded}>{children}</div>
    </section>
  );
}
