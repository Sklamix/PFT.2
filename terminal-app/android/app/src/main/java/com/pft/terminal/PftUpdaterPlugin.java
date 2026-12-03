package com.pft.terminal;

import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import android.util.Log;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.util.Locale;

/**
 * User-confirmed APK updates. This plugin NEVER downloads or installs on its
 * own: the UI must call download() only after an explicit tap, and install()
 * only after download() reports success. Android always shows its own install
 * confirmation screen for side-loaded APKs.
 */
@CapacitorPlugin(name = "PftUpdater")
public class PftUpdaterPlugin extends Plugin {

    private static final String TAG = "PftUpdater";
    private static final String APK_URL = "https://professionalfundedtrader.com/downloads/pft-terminal.apk";
    private static final String APK_FILE = "pft-terminal-update.apk";

    private long activeDownloadId = -1;
    private BroadcastReceiver downloadReceiver;

    @PluginMethod
    public void getVersion(PluginCall call) {
        JSObject result = new JSObject();
        String versionName = "";
        int versionCode = 0;
        try {
            PackageManager pm = getContext().getPackageManager();
            PackageInfo info = pm.getPackageInfo(getContext().getPackageName(), 0);
            versionName = info.versionName;
            versionCode = info.versionCode;
        } catch (PackageManager.NameNotFoundException ignored) {
            // Keep defaults; the UI treats zero as "unknown" and hides the prompt.
        }
        result.put("versionName", versionName);
        result.put("versionCode", versionCode);
        result.put("canInstall", canInstall());
        call.resolve(result);
    }

    /** Check whether Android allows this app to install APKs (unknown sources). */
    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", canInstall());
        call.resolve(result);
    }

    /** Open Android's "install unknown apps" settings screen for this app. */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            }
            call.resolve();
        } catch (Exception error) {
            call.reject("Unable to open install settings", error);
        }
    }

    /**
     * Queue the APK download. Resolves immediately with a download id; the UI
     * polls getDownloadStatus() or waits for the pftUpdateDownloaded event.
     */
    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url", APK_URL);
        String sha256 = call.getString("sha256", "");
        if (!url.startsWith("https://professionalfundedtrader.com/")) {
            call.reject("Update URL must be the canonical PFT domain");
            return;
        }
        if (!canInstall()) {
            call.reject("INSTALL_PERMISSION_REQUIRED");
            return;
        }

        Context context = getContext();
        File target = new File(context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), APK_FILE);
        if (target.exists() && !target.delete()) {
            call.reject("Unable to replace previous update file");
            return;
        }

        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
        request.setTitle("PFT Terminal update");
        request.setDescription("Downloading the latest terminal version");
        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
        request.setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, APK_FILE);
        request.setMimeType("application/vnd.android.package-archive");
        request.setAllowedOverMetered(true);
        request.setAllowedOverRoaming(false);

        DownloadManager manager = (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) {
            call.reject("DownloadManager unavailable");
            return;
        }

        activeDownloadId = manager.enqueue(request);
        registerDownloadReceiver(activeDownloadId, sha256);

        JSObject result = new JSObject();
        result.put("downloadId", activeDownloadId);
        result.put("sha256", sha256);
        call.resolve(result);
    }

    @PluginMethod
    public void getDownloadStatus(PluginCall call) {
        long id = call.getLong("downloadId", activeDownloadId);
        if (id < 0) {
            call.reject("No active download");
            return;
        }
        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) {
            call.reject("DownloadManager unavailable");
            return;
        }
        DownloadManager.Query query = new DownloadManager.Query().setFilterById(id);
        JSObject result = new JSObject();
        try (Cursor cursor = manager.query(query)) {
            if (cursor == null || !cursor.moveToFirst()) {
                call.reject("Download not found");
                return;
            }
            int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            int reason = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
            long total = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
            long done = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
            result.put("status", statusName(status));
            result.put("reason", reason);
            result.put("total", total);
            result.put("downloaded", done);
            result.put("complete", status == DownloadManager.STATUS_SUCCESSFUL);
        }
        call.resolve(result);
    }

    /**
     * Start the Android installer. This always ends at a system confirmation
     * screen; there is no silent path for side-loaded APKs.
     */
    @PluginMethod
    public void install(PluginCall call) {
        long id = call.getLong("downloadId", activeDownloadId);
        if (!canInstall()) {
            call.reject("INSTALL_PERMISSION_REQUIRED");
            return;
        }
        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) {
            call.reject("DownloadManager unavailable");
            return;
        }
        if (id < 0) {
            call.reject("No downloaded APK");
            return;
        }
        DownloadManager.Query query = new DownloadManager.Query().setFilterById(id);
        try (Cursor cursor = manager.query(query)) {
            if (cursor == null || !cursor.moveToFirst()) {
                call.reject("Download not found");
                return;
            }
            int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            if (status != DownloadManager.STATUS_SUCCESSFUL) {
                call.reject("Download not complete");
                return;
            }
        }

        File apk = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), APK_FILE);
        if (!apk.exists() || apk.length() == 0) {
            call.reject("APK file missing");
            return;
        }

        Uri apkUri;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            apkUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apk
            );
        } else {
            apkUri = Uri.fromFile(apk);
        }

        Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE);
        intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            Log.e(TAG, "Install intent failed", error);
            call.reject("Unable to start installer", error);
        }
    }

    private boolean canInstall() {
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    private void registerDownloadReceiver(long downloadId, String sha256) {
        unregisterDownloadReceiver();
        downloadReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                if (id != downloadId) return;
                JSObject payload = new JSObject();
                payload.put("downloadId", id);
                payload.put("sha256", sha256);
                notifyListeners("pftUpdateDownloaded", payload);
                unregisterDownloadReceiver();
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getContext().registerReceiver(downloadReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(downloadReceiver, filter);
        }
    }

    private void unregisterDownloadReceiver() {
        if (downloadReceiver == null) return;
        try {
            getContext().unregisterReceiver(downloadReceiver);
        } catch (IllegalArgumentException ignored) {
            // Receiver was never registered or already removed.
        }
        downloadReceiver = null;
    }

    /**
     * Close the app from the web layer (double-Back-to-exit). This only runs when
     * the user explicitly confirms by pressing Back twice; nothing here is
     * automatic. `finishAffinity()` leaves no activity behind, so the next launch
     * is a cold start.
     */
    @PluginMethod
    public void exitApp(PluginCall call) {
        call.resolve();
        android.app.Activity activity = getActivity();
        if (activity == null) return;
        activity.runOnUiThread(activity::finishAffinity);
    }

    private static String statusName(int status) {
        if (status == DownloadManager.STATUS_SUCCESSFUL) return "SUCCESSFUL";
        if (status == DownloadManager.STATUS_FAILED) return "FAILED";
        if (status == DownloadManager.STATUS_PAUSED) return "PAUSED";
        if (status == DownloadManager.STATUS_PENDING) return "PENDING";
        if (status == DownloadManager.STATUS_RUNNING) return "RUNNING";
        return String.format(Locale.US, "UNKNOWN_%d", status);
    }
}
