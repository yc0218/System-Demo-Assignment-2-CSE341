export function Tabs<T extends string>({ tabs, selected, onSelect }: { tabs: Record<T, string>; selected: T; onSelect: (tab: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {(Object.keys(tabs) as T[]).map((id) => (
        <button key={id} type="button" role="tab" aria-selected={id === selected} onClick={() => onSelect(id)}>
          {tabs[id]}
        </button>
      ))}
    </div>
  );
}
