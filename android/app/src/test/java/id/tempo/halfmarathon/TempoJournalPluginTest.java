package id.tempo.halfmarathon;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.junit.Test;

public class TempoJournalPluginTest {
    @Test
    public void preservesUtf8AndDataAcrossBufferBoundaries() throws IOException {
        String content = "{\"notes\":\"" + "á👟".repeat(5000) + "\"}";
        assertEquals(content, TempoJournalPlugin.readText(new ByteArrayInputStream(content.getBytes(StandardCharsets.UTF_8))));
    }

    @Test
    public void rejectsOversizedDocuments() {
        InputStream source = new InputStream() {
            private long remaining = 48_000_001;

            @Override public int read() {
                if (remaining == 0) return -1;
                remaining--;
                return 0;
            }

            @Override public int read(byte[] buffer, int offset, int length) {
                if (remaining == 0) return -1;
                int count = (int) Math.min(length, remaining);
                remaining -= count;
                return count;
            }
        };
        IOException error = assertThrows(IOException.class, () -> TempoJournalPlugin.readText(source));
        assertTrue(error.getMessage().contains("size limit"));
    }
}
