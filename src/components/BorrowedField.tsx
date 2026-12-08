// Marks money coming in as borrowed: it can be spent, but budget percentages and tax skip it.
export default function BorrowedField({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="savings-box">
      <label className="check">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        This is borrowed money
      </label>
      {checked && <p className="muted fs-sm">You can spend it, but budget percentages and tax set-aside will not be taken from it, and it is not counted as earned.</p>}
    </div>
  );
}
