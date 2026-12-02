/** Paid Places calls are switched off (PLACES_PAID_ENABLED is not true). */
export class PaidCallsDisabledError extends Error {
  constructor() {
    super('Paid Places calls are disabled (set PLACES_PAID_ENABLED=true to allow them)');
    this.name = 'PaidCallsDisabledError';
  }
}

/** The run would spend more than its cap. */
export class BudgetExceededError extends Error {
  constructor(
    readonly spentUsd: number,
    readonly maxUsd: number,
  ) {
    super(`Places budget of $${maxUsd.toFixed(2)} for this run is used up (spent $${spentUsd.toFixed(4)})`);
    this.name = 'BudgetExceededError';
  }
}

/**
 * Spend guard for one search run. Prices are list prices before Google's free
 * monthly usage, so the real bill is lower or zero; the cap is deliberately
 * conservative.
 */
export class PlacesBudget {
  private spent = 0;

  constructor(
    readonly paidEnabled: boolean,
    readonly maxUsd: number,
  ) {}

  get spentUsd(): number {
    return this.spent;
  }

  /** Whether a call of this price may be made now. */
  canSpend(costUsd: number): boolean {
    if (costUsd <= 0) return true;
    return this.paidEnabled && this.spent + costUsd <= this.maxUsd + 1e-9;
  }

  /** Throws when a paid call isn't allowed; call before the request. */
  assertCanSpend(costUsd: number): void {
    if (costUsd <= 0) return;
    if (!this.paidEnabled) throw new PaidCallsDisabledError();
    if (this.spent + costUsd > this.maxUsd + 1e-9) throw new BudgetExceededError(this.spent, this.maxUsd);
  }

  /** Records a call Google will bill for (after it succeeded). */
  charge(costUsd: number): void {
    this.spent += costUsd;
  }
}

/** A budget for free calls only. */
export const FREE_ONLY = (): PlacesBudget => new PlacesBudget(false, 0);
