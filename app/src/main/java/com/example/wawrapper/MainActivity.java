package com.example.wawrapper;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.webkit.UserAgentMetadata;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class MainActivity extends Activity {

    private static final String HOME = "https://web.whatsapp.com/";
    private static final int REQ_FILE = 1, REQ_PERMS = 2, REQ_NOTIF = 3;

    static volatile boolean visible = false;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView web;
    private WebView popup;            // call window (window.open from WhatsApp Web)
    private boolean popupAttached = false;
    private String hookJs = "", maskJs = "";
    private String uaMajor = "124", uaFull = "124.0.0.0";
    private boolean docStartSupported = false;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingWebPermission;

    // ---------------------------------------------------------------- lifecycle

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        hookJs = readAsset("hook.js");
        maskJs = readAsset("mask.js");
        docStartSupported = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT);

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);   // chrome://inspect (debug builds only)
        }

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0F1419"));
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);

        configure(web, true);
        web.addJavascriptInterface(new NotificationBridge(this), "AndroidBridge");

        // mask.js + hook.js before WhatsApp's own scripts (needed for notification/theme hooks and browser masking)
        if (docStartSupported) {
            WebViewCompat.addDocumentStartJavaScript(web, maskJs + "\n" + hookJs,
                    Collections.singleton("https://web.whatsapp.com"));
        }

        if (b != null) web.restoreState(b); else web.loadUrl(HOME);

        startBackgroundSupport();
    }

    /** Settings shared by the main window and the call window. */
    private void configure(final WebView w, final boolean main) {
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(w, true);

        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setBuiltInZoomControls(false);
        s.setSupportZoom(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setLoadsImagesAutomatically(true);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(false);   // skips a per-navigation lookup
        if (main) {
            s.setSupportMultipleWindows(true);                // WhatsApp opens calls with window.open()
            s.setJavaScriptCanOpenWindowsAutomatically(true);
        }

        // Desktop Chrome user agent
        String def = s.getUserAgentString();
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d+)[\\d.]*").matcher(def);
        int major = 0;
        String ver = "124.0.0.0";
        if (m.find()) {
            major = Integer.parseInt(m.group(1));
            if (major >= 100) ver = m.group().substring("Chrome/".length());
        }
        if (main && major < 100) {
            Toast.makeText(this, "Your Android System WebView is outdated (Chrome " + major
                    + "). Update it in the Play Store.", Toast.LENGTH_LONG).show();
        }
        if (main) {
            uaMajor = major >= 100 ? String.valueOf(major) : "124";
            uaFull = ver;
        }
        s.setUserAgentString("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/"
                + ver + " Safari/537.36");
        maskNetworkIdentity(s);

        w.setBackgroundColor(Color.parseColor("#0F1419"));
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setVerticalScrollBarEnabled(false);
        w.setHorizontalScrollBarEnabled(false);

        if (!main && docStartSupported) {                      // call window: only the mask, no layout hooks
            Set<String> any = new HashSet<>();
            any.add("*");
            WebViewCompat.addDocumentStartJavaScript(w, maskJs, any);
        }

        w.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                if (!docStartSupported) v.evaluateJavascript(maskJs, null);
                if (!main && isWhatsApp(url)) attachPopup();
            }
            @Override
            public void onPageFinished(WebView v, String url) {
                if (main && !docStartSupported) v.evaluateJavascript(hookJs, null);
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (isWhatsApp(r.getUrl().toString())) {
                    if (!main) attachPopup();
                    return false;
                }
                if ("about".equals(r.getUrl().getScheme())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignored) { }
                if (!main) ui.post(() -> closeCallWindow());
                return true;
            }
        });

        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = cb;
                try {
                    startActivityForResult(params.createIntent(), REQ_FILE);
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> handleWebPermission(request));
            }

            @Override
            public boolean onCreateWindow(WebView v, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                if (!main) return false;
                closeCallWindow();
                final WebView pop = new WebView(MainActivity.this);
                configure(pop, false);
                popup = pop;
                popupAttached = false;
                WebView.WebViewTransport t = (WebView.WebViewTransport) resultMsg.obj;
                t.setWebView(pop);
                resultMsg.sendToTarget();
                // some pages fill the window with document.write (no navigation callback): show it anyway after a moment
                ui.postDelayed(() -> { if (popup == pop) attachPopup(); }, 1500);
                return true;
            }

            @Override
            public void onCloseWindow(WebView v) {
                if (v == popup) ui.post(() -> closeCallWindow());
            }
        });

        if (main) {
            w.setDownloadListener((url, userAgent, contentDisposition, mime, length) -> {
                if (url.startsWith("blob:") || url.startsWith("data:")) {
                    Toast.makeText(this, "Blob downloads aren't supported yet", Toast.LENGTH_SHORT).show();
                    return;
                }
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                req.setMimeType(mime);
                req.addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url));
                req.addRequestHeader("User-Agent", userAgent);
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                        URLUtil.guessFileName(url, contentDisposition, mime));
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(req);
            });
        }
    }

    /** Hides "this is an Android WebView" from the network layer: client hints + X-Requested-With header. */
    private void maskNetworkIdentity(WebSettings s) {
        try {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.USER_AGENT_METADATA)) {
                List<UserAgentMetadata.BrandVersion> brands = new ArrayList<>();
                brands.add(new UserAgentMetadata.BrandVersion.Builder()
                        .setBrand("Google Chrome").setMajorVersion(uaMajor).setFullVersion(uaFull).build());
                brands.add(new UserAgentMetadata.BrandVersion.Builder()
                        .setBrand("Chromium").setMajorVersion(uaMajor).setFullVersion(uaFull).build());
                brands.add(new UserAgentMetadata.BrandVersion.Builder()
                        .setBrand("Not_A Brand").setMajorVersion("24").setFullVersion("24.0.0.0").build());
                UserAgentMetadata md = new UserAgentMetadata.Builder()
                        .setBrandVersionList(brands)
                        .setFullVersion(uaFull)
                        .setPlatform("Linux")
                        .setPlatformVersion("6.5.0")
                        .setArchitecture("x86")
                        .setBitness(64)
                        .setModel("")
                        .setMobile(false)
                        .setWow64(false)
                        .build();
                WebSettingsCompat.setUserAgentMetadata(s, md);
            }
        } catch (Throwable ignored) { }
        try {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)) {
                WebSettingsCompat.setRequestedWithHeaderOriginAllowList(s, new HashSet<String>());
            }
        } catch (Throwable ignored) { }
    }

    private static boolean isWhatsApp(String url) {
        if (url == null) return false;
        Uri u = Uri.parse(url);
        String host = u.getHost();
        return host != null && (host.endsWith("whatsapp.com") || host.endsWith("whatsapp.net"));
    }

    // ---------------------------------------------------------------- call window

    private void attachPopup() {
        if (popup == null || popupAttached) return;
        popupAttached = true;
        root.addView(popup, new FrameLayout.LayoutParams(-1, -1));
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setVolumeControlStream(AudioManager.STREAM_VOICE_CALL);
        AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        am.setMode(AudioManager.MODE_IN_COMMUNICATION);
        am.setSpeakerphoneOn(true);
        updateService(true);
    }

    private void closeCallWindow() {
        final WebView p = popup;
        popup = null;
        if (p == null) return;
        boolean was = popupAttached;
        popupAttached = false;
        try { if (p.getParent() != null) ((ViewGroup) p.getParent()).removeView(p); } catch (Exception ignored) { }
        p.stopLoading();
        p.destroy();
        if (was) {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            am.setSpeakerphoneOn(false);
            am.setMode(AudioManager.MODE_NORMAL);
            setVolumeControlStream(AudioManager.USE_DEFAULT_STREAM_TYPE);
            updateService(false);
        }
    }

    private void updateService(boolean call) {
        Intent svc = new Intent(this, KeepAliveService.class).putExtra(KeepAliveService.EXTRA_CALL, call);
        try {
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(svc); else startService(svc);
        } catch (Exception ignored) { }
    }

    // ---------------------------------------------------------------- permissions

    private void handleWebPermission(PermissionRequest request) {
        pendingWebPermission = request;
        ArrayList<String> missing = new ArrayList<>();
        for (String r : request.getResources()) {
            if (r.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                    && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
                missing.add(Manifest.permission.RECORD_AUDIO);
            if (r.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
                    && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED)
                missing.add(Manifest.permission.CAMERA);
        }
        if (missing.isEmpty()) {
            request.grant(request.getResources());
            pendingWebPermission = null;
        } else {
            requestPermissions(missing.toArray(new String[0]), REQ_PERMS);
        }
    }

    private void startBackgroundSupport() {
        // Android 13+ needs a runtime permission to show notifications
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
        }

        // Foreground service keeps the process (and the WebView socket) alive
        updateService(false);

        // Ask to be exempt from battery optimisation (Doze)
        if (Build.VERSION.SDK_INT >= 23) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (!pm.isIgnoringBatteryOptimizations(getPackageName())) {
                try {
                    startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) { }
            }
        }
    }

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } catch (Exception e) {
            return "";
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == REQ_PERMS && pendingWebPermission != null) {
            boolean ok = results.length > 0;
            for (int r : results) if (r != PackageManager.PERMISSION_GRANTED) ok = false;
            if (ok) pendingWebPermission.grant(pendingWebPermission.getResources());
            else pendingWebPermission.deny();
            pendingWebPermission = null;
            if (popupAttached) updateService(true);   // now the service may declare microphone/camera
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_FILE && filePathCallback != null) {
            filePathCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            filePathCallback = null;
        }
    }

    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }
    @Override protected void onResume() { super.onResume(); visible = true; web.onResume(); web.resumeTimers(); }

    @Override
    protected void onPause() {
        super.onPause();
        visible = false;
        CookieManager.getInstance().flush();
        // Deliberately NOT calling web.onPause(): it would freeze the page and stop new messages arriving.
    }

    @Override
    protected void onDestroy() {
        closeCallWindow();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (popupAttached) {            // in a call: keep it running in the background
            Toast.makeText(this, "Call keeps running. Reopen the app to return.", Toast.LENGTH_SHORT).show();
            moveTaskToBack(true);
            return;
        }
        // Let the page close the open chat/panel first; otherwise go to the background.
        web.evaluateJavascript("(window.__waBack ? window.__waBack() : false)", value -> {
            if (!"true".equals(value)) {
                if (web.canGoBack()) web.goBack();
                else moveTaskToBack(true);
            }
        });
    }
}
