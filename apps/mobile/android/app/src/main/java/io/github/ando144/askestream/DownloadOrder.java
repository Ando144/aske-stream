package io.github.ando144.askestream;

import java.util.List;

/**
 * Who downloads first. The queue is kept sorted from the highest level to the lowest, and by
 * arrival inside a level. Pure (no android.*), so it has plain JUnit tests.
 */
final class DownloadOrder {

    /** The same numbers as PRIORITY in the web app (downloads/types.ts). */
    static final int NORMAL = 0, MIX = 1, SOON = 2, NOW = 3;
    /** A running download this far along is left to finish. */
    static final int PREEMPT_BELOW_PCT = 70;

    interface Item {
        String id();

        int priority();

        void setPriority(int value);
    }

    private DownloadOrder() {}

    /** Adds the item last of its level. There is only one NOW: the newest; the others become SOON. */
    static <T extends Item> void insert(List<T> queue, T item) {
        if (item.priority() == NOW) demoteNow(queue);
        int i = 0;
        while (i < queue.size() && queue.get(i).priority() >= item.priority()) i++;
        queue.add(i, item);
    }

    /** Moves a queued item up to a higher level. Never lowers it; false if nothing changed. */
    static <T extends Item> boolean raise(List<T> queue, String id, int priority) {
        for (int i = 0; i < queue.size(); i++) {
            T item = queue.get(i);
            if (!item.id().equals(id)) continue;
            if (priority <= item.priority()) return false;
            queue.remove(i);
            item.setPriority(priority);
            insert(queue, item);
            return true;
        }
        return false;
    }

    /** Returns an interrupted item: first of its level, ahead of those that arrived later. */
    static <T extends Item> void putBack(List<T> queue, T item) {
        int i = 0;
        while (i < queue.size() && queue.get(i).priority() > item.priority()) i++;
        queue.add(i, item);
    }

    static <T extends Item> void demoteNow(List<T> queue) {
        for (T item : queue) if (item.priority() == NOW) item.setPriority(SOON);
    }

    /** Only NOW interrupts a running download, and only a lower one that is not nearly done. */
    static boolean shouldPreempt(int running, int incoming, int pct) {
        return incoming == NOW && running < NOW && pct < PREEMPT_BELOW_PCT;
    }

    /** Whether to stop the running download now; one that was already stopped is left alone. */
    static boolean shouldInterrupt(boolean urgentWaiting, boolean alreadyInterrupted, int running, int pct) {
        return urgentWaiting && !alreadyInterrupted && shouldPreempt(running, NOW, pct);
    }

    /** The pause after a network failure. An urgent song waiting its turn does not serve another's. */
    static long retryDelay(boolean urgentWaiting, long delayMs) {
        return urgentWaiting ? 0 : delayMs;
    }
}
