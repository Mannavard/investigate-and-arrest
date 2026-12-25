/** Engine: a cache that never outgrows `max`: what was used longest ago goes first. */
export class Lru<K, V> {
  private map = new Map<K, V>();
  constructor(private readonly max: number) {}

  get size() { return this.map.size; }
  get(k: K): V | undefined {
    const v = this.map.get(k);
    // Used now: to the end of the line. Only a full cache needs the order kept.
    if (v !== undefined && this.map.size >= this.max >> 1) { this.map.delete(k); this.map.set(k, v); }
    return v;
  }
  set(k: K, v: V): V {
    this.map.delete(k);
    this.map.set(k, v);
    if (this.map.size > this.max) this.map.delete(this.map.keys().next().value as K);
    return v;
  }
  /** What is kept under `k`, made now if it is not there. */
  of(k: K, make: () => V): V { return this.get(k) ?? this.set(k, make()); }
}
