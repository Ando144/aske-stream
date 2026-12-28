package io.github.ando144.askestream;

import android.Manifest;
import android.app.AppOpsManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;

/** The two permissions the study guard needs, both granted by the user in the system settings. */
final class GuardPermissions {

    private GuardPermissions() {}

    /** "Usage access": lets the guard know which app is in front. */
    static boolean usage(Context ctx) {
        AppOpsManager ops = ctx.getSystemService(AppOpsManager.class);
        if (ops == null) return false;
        String op = AppOpsManager.OPSTR_GET_USAGE_STATS;
        int uid = Process.myUid();
        String self = ctx.getPackageName();
        int mode = Build.VERSION.SDK_INT >= 29
            ? ops.unsafeCheckOpNoThrow(op, uid, self)
            : ops.checkOpNoThrow(op, uid, self);
        if (mode == AppOpsManager.MODE_DEFAULT) {
            int granted = ctx.checkCallingOrSelfPermission(Manifest.permission.PACKAGE_USAGE_STATS);
            return granted == PackageManager.PERMISSION_GRANTED;
        }
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    /** "Display over other apps": needed to open Aske from the background since Android 10. */
    static boolean overlay(Context ctx) {
        return Build.VERSION.SDK_INT < 29 || Settings.canDrawOverlays(ctx);
    }

    static boolean all(Context ctx) {
        return usage(ctx) && overlay(ctx);
    }
}
