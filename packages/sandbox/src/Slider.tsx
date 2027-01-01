type SliderProps = {
  label: string;
  min?: number;
  max: number;
  value: number;
  text?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
};

export function Slider({ label, min = 0, max, value, text, disabled, onChange }: SliderProps) {
  return (
    <label className="slider">
      {label}
      <span aria-hidden="true">{text ?? value}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        aria-valuetext={text}
        onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
}
