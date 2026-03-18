/**
 * Offline queue for Free Mode report submissions.
 * Stores pending reports in localStorage and syncs when back online.
 */

const QUEUE_KEY = "brg_offline_queue";

export interface QueuedReport {
  id: string;
  payload: Record<string, unknown>;
  queuedAt: string;
  status: "pending" | "syncing" | "failed";
  errorMessage?: string;
}

export function getQueue(): QueuedReport[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveQueue(queue: QueuedReport[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export function enqueue(payload: Record<string, unknown>): QueuedReport {
  const item: QueuedReport = {
    id: crypto.randomUUID?.() || Date.now().toString(36),
    payload,
    queuedAt: new Date().toISOString(),
    status: "pending",
  };
  const queue = getQueue();
  queue.push(item);
  saveQueue(queue);
  return item;
}

export function removeFromQueue(id: string) {
  saveQueue(getQueue().filter((q) => q.id !== id));
}

export function updateQueueItem(id: string, updates: Partial<QueuedReport>) {
  const queue = getQueue().map((q) => (q.id === id ? { ...q, ...updates } : q));
  saveQueue(queue);
}

export function getPendingCount(): number {
  return getQueue().filter((q) => q.status === "pending").length;
}

/**
 * Try to submit all pending items. Returns number of successfully synced items.
 */
export async function syncQueue(submitFn: (payload: Record<string, unknown>) => Promise<{ ok: boolean; ticket?: string; error?: string }>): Promise<number> {
  const queue = getQueue();
  const pending = queue.filter((q) => q.status === "pending" || q.status === "failed");
  let synced = 0;

  for (const item of pending) {
    updateQueueItem(item.id, { status: "syncing" });
    try {
      const result = await submitFn(item.payload);
      if (result.ok) {
        removeFromQueue(item.id);
        synced++;
      } else {
        updateQueueItem(item.id, { status: "failed", errorMessage: result.error });
      }
    } catch {
      updateQueueItem(item.id, { status: "failed", errorMessage: "Network error" });
    }
  }

  return synced;
}
