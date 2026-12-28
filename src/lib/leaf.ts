// The leaf the whole identity is drawn from. It grows straight up from 0,0, so it can be turned into any place on a coin.
export function leafPath(length: number, width: number) {
  const f = (n: number) => Math.round(n * 10) / 10;
  return `M0 0C${f(-width)} ${f(-length * 0.28)} ${f(-width * 0.9)} ${f(-length * 0.72)} 0 ${f(-length)}C${f(width * 0.9)} ${f(-length * 0.72)} ${f(width)} ${f(-length * 0.28)} 0 0Z`;
}
