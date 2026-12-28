package id.tempo.halfmarathon;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.AtomicFile;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.UUID;

@CapacitorPlugin(name = "TempoJournal")
public class TempoJournalPlugin extends Plugin {
    private static final int MAX_BYTES = 48_000_000;
    private static final String JSON = "application/json";
    private static final String CALENDAR = "text/calendar";
    private final Object journalLock = new Object();

    @PluginMethod
    public void read(PluginCall call) {
        synchronized (journalLock) {
            AtomicFile journal = journal();
            try (InputStream stream = journal.openRead()) {
                call.resolve(new JSObject().put("text", readText(stream)));
            } catch (FileNotFoundException e) {
                File file = journal.getBaseFile();
                if (file.exists() || new File(file.getPath() + ".bak").exists()) {
                    call.reject("JOURNAL_READ", e);
                } else {
                    call.resolve(new JSObject());
                }
            } catch (IOException e) {
                call.reject("JOURNAL_READ", e);
            }
        }
    }

    @PluginMethod
    public void save(PluginCall call) {
        synchronized (journalLock) {
            AtomicFile journal = journal();
            FileOutputStream stream = null;
            try {
                byte[] bytes = readPayload(call);
                stream = journal.startWrite();
                stream.write(bytes);
                stream.getFD().sync();
                journal.finishWrite(stream);
                call.resolve();
            } catch (IOException e) {
                if (stream != null) journal.failWrite(stream);
                call.reject("JOURNAL_WRITE", e);
            }
        }
    }

    @PluginMethod
    public void prepareExport(PluginCall call) {
        File cache = getContext().getCacheDir();
        File[] abandoned = cache.listFiles((dir, name) -> name.startsWith("tempo-export-"));
        if (abandoned != null) {
            long expiry = System.currentTimeMillis() - 86_400_000;
            for (File file : abandoned) {
                if (file.lastModified() < expiry) file.delete();
            }
        }

        String id = UUID.randomUUID().toString();
        File staged = exportFile(id);
        try {
            Files.write(staged.toPath(), readPayload(call));
            call.resolve(new JSObject().put("id", id));
        } catch (IOException e) {
            staged.delete();
            call.reject("DOCUMENT_PREPARE", e);
        }
    }

    static boolean acceptsDocument(String mime, String filename) {
        if (filename == null || !filename.matches("[a-z0-9-]{1,64}\\.(json|ics|gpx)")) return false;
        return (JSON.equals(mime) && filename.endsWith(".json"))
            || (CALENDAR.equals(mime) && filename.endsWith(".ics"))
            || ("application/gpx+xml".equals(mime) && filename.endsWith(".gpx"));
    }

    @PluginMethod
    public void exportDocument(PluginCall call) {
        String id = call.getString("id", "");
        String mime = call.getString("mime", "");
        String filename = call.getString("filename", "");
        if (!id.matches("[a-f0-9-]{36}") || !exportFile(id).isFile() ||
            !acceptsDocument(mime, filename)) {
            call.reject("DOCUMENT_ARGUMENT");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime)
            .putExtra(Intent.EXTRA_TITLE, filename);
        try {
            startActivityForResult(call, intent, "finishExport");
        } catch (ActivityNotFoundException e) {
            exportFile(id).delete();
            call.reject("DOCUMENT_PICKER", e);
        }
    }

    @PluginMethod
    public void importDocument(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("*/*");
        try {
            startActivityForResult(call, intent, "finishImport");
        } catch (ActivityNotFoundException e) {
            call.reject("DOCUMENT_PICKER", e);
        }
    }

    @ActivityCallback
    private void finishExport(PluginCall call, ActivityResult result) {
        if (call == null) return;
        File staged = exportFile(call.getString("id", ""));
        Uri uri = documentUri(result);
        if (uri == null) {
            staged.delete();
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        getBridge().execute(() -> {
            try (InputStream source = new FileInputStream(staged);
                 OutputStream destination = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (destination == null) throw new IOException("Document provider did not open output");
                transfer(source, destination);
                destination.flush();
            } catch (IOException | SecurityException e) {
                try {
                    DocumentsContract.deleteDocument(getContext().getContentResolver(), uri);
                } catch (FileNotFoundException | SecurityException | UnsupportedOperationException ignored) {
                    // The provider may own cleanup of the incomplete document.
                }
                call.reject("DOCUMENT_WRITE", e);
                return;
            } finally {
                staged.delete();
            }
            call.resolve(new JSObject().put("saved", true));
        });
    }

    @ActivityCallback
    private void finishImport(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = documentUri(result);
        if (uri == null) {
            call.resolve(new JSObject());
            return;
        }
        getBridge().execute(() -> {
            try (InputStream source = getContext().getContentResolver().openInputStream(uri)) {
                if (source == null) throw new IOException("Document provider did not open input");
                call.resolve(new JSObject().put("text", readText(source)));
            } catch (IOException | SecurityException e) {
                call.reject("DOCUMENT_READ", e);
            }
        });
    }

    private AtomicFile journal() {
        return new AtomicFile(new File(getContext().getFilesDir(), "tempo-progress.json"));
    }

    private File exportFile(String id) {
        return new File(getContext().getCacheDir(), "tempo-export-" + id);
    }

    private static Uri documentUri(ActivityResult result) {
        Intent data = result.getData();
        return result.getResultCode() == Activity.RESULT_OK && data != null ? data.getData() : null;
    }

    private static byte[] readPayload(PluginCall call) throws IOException {
        String text = call.getString("text");
        if (text == null || text.length() > MAX_BYTES) throw new IOException("Invalid document length");
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_BYTES) throw new IOException("Invalid document length");
        return bytes;
    }

    static String readText(InputStream source) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        transfer(source, output);
        return output.toString(StandardCharsets.UTF_8.name());
    }

    private static void transfer(InputStream source, OutputStream destination) throws IOException {
        int total = 0;
        byte[] buffer = new byte[16_384];
        for (int size; (size = source.read(buffer)) != -1; ) {
            total += size;
            if (total > MAX_BYTES) throw new IOException("Document exceeds size limit");
            destination.write(buffer, 0, size);
        }
    }
}
