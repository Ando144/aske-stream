package io.github.ando144.askestream;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.provider.AlarmClock;
import android.provider.Settings;
import android.telecom.TelecomManager;
import android.view.inputmethod.InputMethodInfo;
import android.view.inputmethod.InputMethodManager;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** The parts of the phone the study guard never, or always, sends the user back from. */
final class SystemPackages {

    /** Calls, system dialogs and the file and photo pickers, by the names the usual phones give them. */
    private static final String[] FIXED = {
        "android",
        "com.android.systemui",
        "com.android.intentresolver",
        "com.android.server.telecom",
        "com.android.phone",
        "com.android.incallui",
        "com.samsung.android.incallui",
        "com.google.android.dialer",
        "com.google.android.gms",
        "com.android.permissioncontroller",
        "com.google.android.permissioncontroller",
        "com.android.documentsui",
        "com.google.android.documentsui",
        "com.android.providers.media.module",
        "com.google.android.providers.media.module",
    };

    private SystemPackages() {}

    /** This app, the home screen, the keyboards, the phone, the clock and the system pieces above. */
    static Set<String> alwaysAllowed(Context ctx) {
        Set<String> packages = new HashSet<>(Arrays.asList(FIXED));
        packages.add(ctx.getPackageName());
        PackageManager pm = ctx.getPackageManager();
        Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        add(packages, pm.resolveActivity(home, PackageManager.MATCH_DEFAULT_ONLY));
        for (ResolveInfo clock : pm.queryIntentActivities(new Intent(AlarmClock.ACTION_SHOW_ALARMS), 0)) {
            add(packages, clock);
        }
        InputMethodManager keyboards = ctx.getSystemService(InputMethodManager.class);
        if (keyboards != null) {
            for (InputMethodInfo keyboard : keyboards.getEnabledInputMethodList()) {
                packages.add(keyboard.getPackageName());
            }
        }
        TelecomManager phone = ctx.getSystemService(TelecomManager.class);
        String dialer = phone == null ? null : phone.getDefaultDialerPackage();
        if (dialer != null) packages.add(dialer);
        return packages;
    }

    /** Settings: from there the guard's permissions could be taken away. */
    static Set<String> blocked(Context ctx) {
        Set<String> packages = new HashSet<>();
        packages.add("com.android.settings");
        add(packages, ctx.getPackageManager().resolveActivity(new Intent(Settings.ACTION_SETTINGS), 0));
        // "android" is the "open with" chooser, not a Settings app.
        packages.remove("android");
        return packages;
    }

    private static void add(Set<String> packages, ResolveInfo info) {
        if (info != null && info.activityInfo != null) packages.add(info.activityInfo.packageName);
    }
}
