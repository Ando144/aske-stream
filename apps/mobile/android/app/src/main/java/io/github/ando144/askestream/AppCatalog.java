package io.github.ando144.askestream;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.io.ByteArrayOutputStream;
import java.text.Collator;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** The apps with an icon that the user can choose to keep using while studying. */
final class AppCatalog {

    private static final int ICON_PX = 72;
    private static final int ICON_QUALITY = 80;

    private static final class Entry {

        final ApplicationInfo app;
        final String label;

        Entry(ApplicationInfo app, String label) {
            this.app = app;
            this.label = label;
        }
    }

    private AppCatalog() {}

    /** Sorted by name, as {id, label, icon}. With `only` not null, just those apps. */
    static JSArray list(Context ctx, Set<String> only) {
        PackageManager pm = ctx.getPackageManager();
        JSArray apps = new JSArray();
        for (Entry entry : choosable(ctx, only)) {
            JSObject app = new JSObject();
            app.put("id", entry.app.packageName);
            app.put("label", entry.label);
            app.put("icon", icon(pm, entry.app));
            apps.put(app);
        }
        return apps;
    }

    /** Leaves out Settings and what is always allowed (Aske among it): there is nothing to choose. */
    private static List<Entry> choosable(Context ctx, Set<String> only) {
        PackageManager pm = ctx.getPackageManager();
        Set<String> excluded = SystemPackages.alwaysAllowed(ctx);
        excluded.addAll(SystemPackages.blocked(ctx));
        Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        Map<String, Entry> found = new HashMap<>();
        for (ResolveInfo info : pm.queryIntentActivities(launcher, 0)) {
            ApplicationInfo app = info.activityInfo.applicationInfo;
            String id = app.packageName;
            if (excluded.contains(id) || found.containsKey(id)) continue;
            if (only != null && !only.contains(id)) continue;
            found.put(id, new Entry(app, pm.getApplicationLabel(app).toString()));
        }
        List<Entry> sorted = new ArrayList<>(found.values());
        Collator collator = Collator.getInstance();
        sorted.sort((a, b) -> collator.compare(a.label, b.label));
        return sorted;
    }

    /** A small data URI, or '' if this icon cannot be drawn. */
    @SuppressWarnings("deprecation") // WEBP_LOSSY needs API 30; below 100, WEBP is lossy too.
    private static String icon(PackageManager pm, ApplicationInfo app) {
        try {
            Drawable drawable = pm.getApplicationIcon(app);
            Bitmap bitmap = Bitmap.createBitmap(ICON_PX, ICON_PX, Bitmap.Config.ARGB_8888);
            drawable.setBounds(0, 0, ICON_PX, ICON_PX);
            drawable.draw(new Canvas(bitmap));
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            boolean compressed = bitmap.compress(Bitmap.CompressFormat.WEBP, ICON_QUALITY, out);
            bitmap.recycle();
            if (!compressed) return "";
            return "data:image/webp;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (RuntimeException | OutOfMemoryError e) {
            // Not logged: it would name an installed app. The list shows it without an icon.
            return "";
        }
    }
}
