package com.example.wawrapper;

import android.Manifest;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

public class KeepAliveService extends Service {
    static final String CHANNEL_SVC = "service";
    static final String EXTRA_CALL = "call";
    private PowerManager.WakeLock wl;

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        boolean call = i != null && i.getBooleanExtra(EXTRA_CALL, false);
        NotificationBridge.ensureChannels(this);
        int flags = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        PendingIntent pi = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), flags);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL_SVC)
                : new Notification.Builder(this).setPriority(Notification.PRIORITY_MIN);
        b.setSmallIcon(android.R.drawable.stat_notify_sync_noanim)
                .setContentTitle(call ? "WA Web: call in progress" : "WA Web is running")
                .setContentText(call ? "Tap to return to the call" : "Keeping the connection open for new messages")
                .setContentIntent(pi)
                .setOngoing(true);
        startFg(b.build(), call);

        if (wl == null) {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "wawrapper:keepalive");
            wl.acquire();
        }
        return START_STICKY;
    }

    /** Declares microphone/camera types only during a call and only for permissions already granted. */
    private void startFg(Notification n, boolean call) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                int type = 0;
                if (Build.VERSION.SDK_INT >= 34) type = ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
                if (call && Build.VERSION.SDK_INT >= 30) {
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED)
                        type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
                        type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA;
                }
                startForeground(1, n, type);
            } else {
                startForeground(1, n);
            }
        } catch (Exception e) {
            try { startForeground(1, n); } catch (Exception ignored) { stopSelf(); }
        }
    }

    @Override public void onDestroy() {
        if (wl != null && wl.isHeld()) wl.release();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
