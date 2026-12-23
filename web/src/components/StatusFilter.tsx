import Icon from "./Icon";

type Props<T extends string> = {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

export default function StatusFilter<T extends string>({ value, options, onChange }: Props<T>) {
  return (
    <div className="select-wrap">
      <select aria-label="Filter status" value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <Icon name="down" size={14} />
    </div>
  );
}
