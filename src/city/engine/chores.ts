/**
 * Engine: long work done a little at a time, so no frame waits for it. A job is a generator that yields
 * between its small steps. Each frame the jobs get a few milliseconds, the one allowed most of them first:
 * what the player waits for goes ahead of what is only made ready beforehand.
 */
export type Job = Generator<unknown, void, unknown>;

export class Chores {
  private jobs: { job: Job; ms: number }[] = [];
  constructor(private readonly clock: () => number = () => performance.now()) {}

  get idle() { return !this.jobs.length; }
  /** `ms`: how much of a frame it may take. */
  add(job: Job, ms = 2) {
    const i = this.jobs.findIndex((j) => j.ms < ms);
    this.jobs.splice(i < 0 ? this.jobs.length : i, 0, { job, ms });
  }

  /** A frame's share: one step at least, then more while the time allowed lasts. */
  run() {
    const t0 = this.clock();
    while (this.jobs.length) {
      const at = this.jobs[0];
      if (this.clock() - t0 >= at.ms) return;
      let done = true;
      // A job that throws is dropped, or it would throw again every frame.
      try { done = !!at.job.next().done; } finally { if (done) this.jobs.splice(this.jobs.indexOf(at), 1); }
    }
  }
}

/** The game's own. */
export const chores = new Chores();
