package com.pft.terminal;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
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
import java.io.FileInputStream;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * User-confirmed APK updates. This plugin NEVER downloads or installs on its
 * own: the UI must call download() only after an explicit tap, and install()
 * only after download() reports success. Android always shows its own install
 * confirmation screen for side-loaded APKs.
 *
 * Install permission ("install unknown apps") is only required at install time,
 * not at download time: gating the download on it stranded every user who had
 * not granted it yet, because the settings screen can only be reached from the
 * UI after the download step.
 */
@CapacitorPlugin(name = "PftUpdater")
public class PftUpdaterPlugin extends Plugin {

    private static final String TAG = "PftUpdater";
    private static final String APK_URL = "https://professionalfundedtrader.com/downloads/pft-terminal.apk";
    private static final String APK_FILE = "pft-terminal-update.apk";

    private long activeDownloadId = -1;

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
     * polls getDownloadStatus() until the file is complete.
     *
     * No runtime BroadcastReceiver: DownloadManager completion is polled by the
     * web layer, and a runtime receiver for ACTION_DOWNLOAD_COMPLETE is both
     * unnecessary and a source of SecurityException on recent Android versions.
     */
    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url", APK_URL);
        if (url == null || !url.startsWith("https://professionalfundedtrader.com/")) {
            call.reject("Update URL must be the canonical PFT domain");
            return;
        }

        Context context = getContext();
        File dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) {
            call.reject("STORAGE_UNAVAILABLE");
            return;
        }
        File target = new File(dir, APK_FILE);
        if (target.exists() && !target.delete()) {
            call.reject("Unable to replace previous update file");
            return;
        }

        DownloadManager manager = (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) {
            call.reject("DownloadManager unavailable");
            return;
        }

        try {
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setTitle("PFT Terminal update");
            request.setDescription("Downloading the latest terminal version");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, APK_FILE);
            request.setMimeType("application/vnd.android.package-archive");
            request.setAllowedOverMetered(true);
            request.setAllowedOverRoaming(false);
            activeDownloadId = manager.enqueue(request);
        } catch (Exception error) {
            Log.e(TAG, "Download enqueue failed", error);
            call.reject("Unable to start the download", error);
            return;
        }

        JSObject result = new JSObject();
        result.put("downloadId", activeDownloadId);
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
     * Verify the downloaded file against the manifest checksum, then start the
     * Android installer. Nothing is installed silently: the system always shows
     * its own confirmation screen.
     */
    @PluginMethod
    public void install(PluginCall call) {
        long id = call.getLong("downloadId", activeDownloadId);
        if (id < 0) {
            call.reject("No downloaded APK");
            return;
        }
        if (!canInstall()) {
            call.reject("INSTALL_PERMISSION_REQUIRED");
            return;
        }

        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) {
            call.reject("DownloadManager unavailable");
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

        File dir = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) {
            call.reject("STORAGE_UNAVAILABLE");
            return;
        }
        File apk = new File(dir, APK_FILE);
        if (!apk.exists() || apk.length() == 0) {
            call.reject("APK file missing");
            return;
        }

        String expected = call.getString("sha256", "");
        if (expected != null && !expected.isEmpty()) {
            String actual = sha256(apk);
            if (actual == null || !actual.equalsIgnoreCase(expected)) {
                call.reject("CHECKSUM_MISMATCH");
                return;
            }
        }

        try {
            Uri apkUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apk
            );
            Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE);
            intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            Log.e(TAG, "Install intent failed", error);
            call.reject("Unable to start installer", error);
        }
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

    private boolean canInstall() {
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    private static String sha256(File file) {
        try (InputStream input = new FileInputStream(file)) {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) > 0) {
                digest.update(buffer, 0, read);
            }
            StringBuilder hex = new StringBuilder();
            for (byte value : digest.digest()) {
                hex.append(String.format(Locale.US, "%02x", value));
            }
            return hex.toString();
        } catch (Exception error) {
            Log.e(TAG, "Checksum failed", error);
            return null;
        }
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
