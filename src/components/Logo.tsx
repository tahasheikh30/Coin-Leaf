import { leafPath } from "@/lib/leaf";

// The CoinLeaf mark: a small coin made of leaves, the same drawing as the month on the dashboard.
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`logo ${className}`}>
      <svg className="logo-mark" width="34" height="34" viewBox="-20 -20 40 40" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} className={i === 1 ? "logo-hot" : undefined} transform={`rotate(${i * 40}) translate(0 -5)`} d={leafPath(14, 5)} />
        ))}
      </svg>
      <span className="logo-word">CoinLeaf</span>
    </span>
  );
}
