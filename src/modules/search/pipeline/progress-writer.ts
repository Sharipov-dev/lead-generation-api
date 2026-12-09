/**
 * Writes a run's progress. Stages write at once (`save`); a stage that reports
 * very often — coverage of a big area takes minutes and reports every cell —
 * uses `saveSoon`, which writes at most every `minIntervalMs` and never two
 * writes at once.
 */
export class ProgressWriter {
  private lastSoon = Date.now();
  private inFlight: Promise<void> | null = null;

  constructor(
    private readonly write: () => Promise<void>,
    private readonly onError: (error: Error) => void,
    private readonly minIntervalMs: number,
  ) {}

  save(): Promise<void> {
    return this.write();
  }

  /** Doesn't wait and never throws: a lost intermediate write only delays what the user sees. */
  saveSoon(): void {
    if (this.inFlight || Date.now() - this.lastSoon < this.minIntervalMs)
      return;
    this.lastSoon = Date.now();
    this.inFlight = this.write()
      .catch(this.onError)
      .finally(() => {
        this.inFlight = null;
      });
  }

  /** Waits for a `saveSoon` write still in flight, then writes, so the last state wins. */
  async flush(): Promise<void> {
    await this.inFlight;
    await this.write();
  }
}
