package io.github.ando144.askestream;

import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // App-specific native features: keep-awake, in-app updates, YouTube downloads, Google Drive, study mode, notifications, radio song titles.
        registerPlugin(ShareTargetPlugin.class);
        registerPlugin(AskeNativePlugin.class);
        registerPlugin(DownloaderPlugin.class);
        registerPlugin(GoogleDrivePlugin.class);
        registerPlugin(QrScannerPlugin.class);
        registerPlugin(CloudflareApiPlugin.class);
        registerPlugin(StudyLockPlugin.class);
        registerPlugin(AskeAutoPlugin.class);
        registerPlugin(WidgetPlugin.class);
        registerPlugin(StudyGuardPlugin.class);
        registerPlugin(NoticesPlugin.class);
        registerPlugin(IcyPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        disableZoom();
    }

    /** The screens keep their size. The system's large text setting is still respected. */
    private void disableZoom() {
        // No bridge when the phone has no usable web view.
        if (getBridge() == null) return;
        WebSettings settings = getBridge().getWebView().getSettings();
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
    }
}
