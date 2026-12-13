package id.tempo.halfmarathon;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RuntimeShader;
import android.graphics.Shader;
import android.os.Build;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.annotation.RequiresApi;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;

/** Render only the sky below the transparent WebView. Text and controls never enter the shader. */
@CapacitorPlugin(name = "SkyGlass")
public class SkyGlassPlugin extends Plugin {
    private View sky;
    // Only the serial Capacitor plugin thread reads/writes the one-image cache.
    // A queued hide() can remove a view before show() runs on the UI thread.
    private Bitmap cachedImage;
    private boolean cachedDark;

    private JSObject mode(Configuration config) {
        return new JSObject().put("dark",
            (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
    }

    @PluginMethod
    public void systemTheme(PluginCall call) {
        call.resolve(mode(getContext().getResources().getConfiguration()));
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration config) {
        notifyListeners("systemThemeChange", mode(config));
    }

    @PluginMethod
    public void show(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33) {
            call.resolve(new JSObject().put("active", false));
            return;
        }
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark"));
        if (cachedImage == null || cachedDark != dark) {
            String asset = dark ? "public/welcome/night.webp" : "public/welcome/day.webp";
            try (InputStream stream = getContext().getAssets().open(asset)) {
                cachedImage = BitmapFactory.decodeStream(stream);
                cachedDark = dark;
            } catch (IOException ignored) {
                cachedImage = null;
            }
        }
        Bitmap image = cachedImage;
        getActivity().runOnUiThread(() -> {
            WebView web = getBridge().getWebView();
            if (!web.isHardwareAccelerated() || !(web.getParent() instanceof ViewGroup parent)) {
                call.resolve(new JSObject().put("active", false));
                return;
            }
            try {
                if (image == null) {
                    removeSky();
                } else if (!(sky instanceof LensView current) || current.image != image) {
                    removeSky();
                    sky = new LensView(getContext(), image);
                    parent.addView(sky, parent.indexOfChild(web),
                        new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                    web.setBackgroundColor(Color.TRANSPARENT);
                }
                if (sky instanceof LensView lens) {
                    lens.place(call.getFloat("x", .5f), call.getFloat("y", .35f), call.getFloat("radius", .28f), call.getFloat("halfWidth", 0f));
                }
            } catch (RuntimeException unavailable) {
                removeSky();
            }
            call.resolve(new JSObject().put("active", sky != null));
        });
    }

    @PluginMethod
    public void hide(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            removeSky();
            call.resolve();
        });
    }

    private void removeSky() {
        if (sky != null && sky.getParent() instanceof ViewGroup parent) parent.removeView(sky);
        sky = null;
    }

    @RequiresApi(33)
    private static final class LensView extends View {
        private static final String AGSL = """
            uniform shader sky;
            uniform float2 center;
            uniform float radius;
            uniform float halfWidth;
            half4 main(float2 p) {
                float2 offset = p - center;
                offset.x -= clamp(offset.x, -halfWidth, halfWidth);
                float r = length(offset) / radius;
                float edge = smoothstep(0.65, 1.0, r);
                float bend = (0.12 + 0.34 * edge) * (1.0 - smoothstep(0.91, 1.0, r));
                float2 samplePoint = p - offset * bend;
                half4 c = sky.eval(samplePoint);
                c.r = sky.eval(samplePoint + offset * (0.013 * edge)).r;
                c.b = sky.eval(samplePoint - offset * (0.013 * edge)).b;
                return c;
            }
            """;
        private final RuntimeShader glass = new RuntimeShader(AGSL);
        private final BitmapShader background;
        private final Bitmap image;
        private final Paint fill = new Paint(Paint.FILTER_BITMAP_FLAG);
        private final Paint lens = new Paint(Paint.ANTI_ALIAS_FLAG);
        private float x, y, radius, halfWidth;

        LensView(Context context, Bitmap image) {
            super(context);
            this.image = image;
            background = new BitmapShader(image, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            background.setFilterMode(BitmapShader.FILTER_MODE_LINEAR);
            lens.setShader(glass);
            fill.setShader(background);
            setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        }

        void place(float x, float y, float radius, float halfWidth) {
            this.x = x;
            this.y = y;
            this.radius = radius;
            this.halfWidth = halfWidth;
            invalidate();
        }

        @Override protected void onSizeChanged(int w, int h, int oldWidth, int oldHeight) {
            super.onSizeChanged(w, h, oldWidth, oldHeight);
            if (w <= 0 || h <= 0) return;
            Matrix scale = new Matrix();
            scale.setScale((float) w / image.getWidth(), (float) h / image.getHeight());
            background.setLocalMatrix(scale);
            glass.setInputShader("sky", background);
        }

        @Override protected void onDraw(Canvas canvas) {
            canvas.drawPaint(fill);
            float cx = x * getWidth(), cy = y * getHeight(), r = radius * getWidth();
            if (r <= 0 || !canvas.isHardwareAccelerated()) return;
            glass.setFloatUniform("center", cx, cy);
            glass.setFloatUniform("radius", r);
            float dx = halfWidth * getWidth();
            glass.setFloatUniform("halfWidth", dx);
            canvas.drawRoundRect(cx - dx - r, cy - r, cx + dx + r, cy + r, r, r, lens);
        }
    }
}
