/** BullMQ queue of search runs: HTTP only enqueues, a worker does the work. */
export const SEARCH_RUNS_QUEUE = 'search-runs';

export interface SearchRunJob {
  runId: string;
}
