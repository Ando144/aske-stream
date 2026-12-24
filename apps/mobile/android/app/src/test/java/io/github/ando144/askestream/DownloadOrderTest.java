package io.github.ando144.askestream;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.ArrayList;
import java.util.List;
import org.junit.Test;

public class DownloadOrderTest {

    private static final class Song implements DownloadOrder.Item {
        private final String id;
        private int priority;

        Song(String id, int priority) {
            this.id = id;
            this.priority = priority;
        }

        @Override
        public String id() {
            return id;
        }

        @Override
        public int priority() {
            return priority;
        }

        @Override
        public void setPriority(int value) {
            priority = value;
        }
    }

    private static List<Song> queueOf(Song... songs) {
        List<Song> queue = new ArrayList<>();
        for (Song s : songs) DownloadOrder.insert(queue, s);
        return queue;
    }

    /** "id:priority" of every song, in download order. */
    private static String order(List<Song> queue) {
        StringBuilder b = new StringBuilder();
        for (Song s : queue) b.append(s.id).append(':').append(s.priority).append(' ');
        return b.toString().trim();
    }

    private static Song normal(String id) {
        return new Song(id, DownloadOrder.NORMAL);
    }

    @Test
    public void higherLevelsGoFirstAndEachLevelKeepsArrivalOrder() {
        List<Song> queue = queueOf(normal("a"), normal("b"),
            new Song("mix", DownloadOrder.MIX), new Song("soon", DownloadOrder.SOON), new Song("now", DownloadOrder.NOW));
        assertEquals("now:3 soon:2 mix:1 a:0 b:0", order(queue));
        DownloadOrder.insert(queue, new Song("soon2", DownloadOrder.SOON));
        assertEquals("now:3 soon:2 soon2:2 mix:1 a:0 b:0", order(queue));
    }

    @Test
    public void onlyTheLastNowStaysNow() {
        List<Song> queue = queueOf(new Song("s", DownloadOrder.SOON),
            new Song("first", DownloadOrder.NOW), new Song("last", DownloadOrder.NOW));
        assertEquals("last:3 first:2 s:2", order(queue));
    }

    @Test
    public void raiseMovesASongUp() {
        List<Song> queue = queueOf(normal("a"), new Song("m", DownloadOrder.MIX), normal("b"));
        assertTrue(DownloadOrder.raise(queue, "b", DownloadOrder.SOON));
        assertEquals("b:2 m:1 a:0", order(queue));
        assertTrue(DownloadOrder.raise(queue, "a", DownloadOrder.NOW));
        assertTrue(DownloadOrder.raise(queue, "m", DownloadOrder.NOW));
        assertEquals("m:3 a:2 b:2", order(queue));
    }

    @Test
    public void raiseNeverLowersAndIgnoresUnknownIds() {
        List<Song> queue = queueOf(new Song("s", DownloadOrder.SOON), normal("a"));
        assertFalse(DownloadOrder.raise(queue, "s", DownloadOrder.MIX));
        assertFalse(DownloadOrder.raise(queue, "s", DownloadOrder.SOON));
        assertFalse(DownloadOrder.raise(queue, "nope", DownloadOrder.NOW));
        assertEquals("s:2 a:0", order(queue));
    }

    @Test
    public void putBackGoesFirstOfItsLevel() {
        List<Song> queue = queueOf(new Song("s", DownloadOrder.SOON), new Song("m", DownloadOrder.MIX), normal("a"));
        DownloadOrder.putBack(queue, new Song("back", DownloadOrder.MIX));
        assertEquals("s:2 back:1 m:1 a:0", order(queue));
        DownloadOrder.putBack(queue, normal("last"));
        assertEquals("s:2 back:1 m:1 last:0 a:0", order(queue));
    }

    @Test
    public void demoteNowTurnsTheUrgentSongIntoSoon() {
        List<Song> queue = queueOf(new Song("n", DownloadOrder.NOW), normal("a"));
        DownloadOrder.demoteNow(queue);
        assertEquals("n:2 a:0", order(queue));
    }

    @Test
    public void onlyNowPreemptsALowerLevelBelow70Percent() {
        assertTrue(DownloadOrder.shouldPreempt(DownloadOrder.NORMAL, DownloadOrder.NOW, 0));
        assertTrue(DownloadOrder.shouldPreempt(DownloadOrder.SOON, DownloadOrder.NOW, 69));
        assertFalse(DownloadOrder.shouldPreempt(DownloadOrder.NORMAL, DownloadOrder.NOW, 70));
        assertFalse(DownloadOrder.shouldPreempt(DownloadOrder.NOW, DownloadOrder.NOW, 10));
        assertFalse(DownloadOrder.shouldPreempt(DownloadOrder.NORMAL, DownloadOrder.SOON, 10));
        assertFalse(DownloadOrder.shouldPreempt(DownloadOrder.MIX, DownloadOrder.SOON, 10));
    }

    @Test
    public void interruptsOnceAndOnlyForAWaitingUrgentSong() {
        assertTrue(DownloadOrder.shouldInterrupt(true, false, DownloadOrder.SOON, 0));
        assertFalse(DownloadOrder.shouldInterrupt(false, false, DownloadOrder.SOON, 0));
        assertFalse(DownloadOrder.shouldInterrupt(true, true, DownloadOrder.SOON, 0));
        assertFalse(DownloadOrder.shouldInterrupt(true, false, DownloadOrder.NOW, 0));
        assertFalse(DownloadOrder.shouldInterrupt(true, false, DownloadOrder.SOON, 70));
    }

    @Test
    public void anUrgentSongDoesNotInheritARetryWait() {
        assertEquals(0L, DownloadOrder.retryDelay(true, 15_000L));
        assertEquals(15_000L, DownloadOrder.retryDelay(false, 15_000L));
    }
}
