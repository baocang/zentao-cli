/**
 * Shared per-id batch runner for the CLI (`--ids`) and MCP (`ids`) paths:
 * sequential execution, fail-fast skip accounting and per-item error capture,
 * with callers mapping outcomes to their own render shapes.
 */
export type BatchOutcome<T> = { id: number; ok: true; value: T } | { id: number; ok: false; error: unknown };

export interface IdBatchOptions<T> {
    ids: number[];
    failFast: boolean;
    /** Called before each item and in the catch path, so abort semantics stay caller-owned. */
    throwIfAborted?: () => void;
    /** Rethrow inside to escape the loop before the item is counted as failed. */
    onError?: (id: number, error: unknown) => void;
    execute: (id: number) => Promise<T>;
}

export interface IdBatchResult<T> {
    outcomes: BatchOutcome<T>[];
    failed: number;
    skipped: number[];
}

export async function runIdBatch<T>(options: IdBatchOptions<T>): Promise<IdBatchResult<T>> {
    const outcomes: BatchOutcome<T>[] = [];
    let failed = 0;
    let skipped: number[] = [];
    for (let index = 0; index < options.ids.length; index++) {
        const id = options.ids[index];
        options.throwIfAborted?.();
        try {
            outcomes.push({ id, ok: true, value: await options.execute(id) });
        } catch (error) {
            options.onError?.(id, error);
            options.throwIfAborted?.();
            failed++;
            outcomes.push({ id, ok: false, error });
            if (options.failFast) {
                skipped = options.ids.slice(index + 1);
                break;
            }
        }
    }
    return { outcomes, failed, skipped };
}
