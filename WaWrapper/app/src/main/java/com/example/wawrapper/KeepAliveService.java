package com.example.wawrapper;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

public class KeepAliveService extends Service {
    static final String CHANNEL_SVC = "service";
    private PowerManager.WakeLock wl;

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        NotificationBridge.ensureChannels(this);
        int flags = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        PendingIntent pi = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), flags);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL_SVC)
                : new Notification.Builder(this).setPriority(Notification.PRIORITY_MIN);
        b.setSmallIcon(android.R.drawable.stat_notify_sync_noanim)
                .setContentTitle("WA Web is running")
                .setContentText("Keeping the connection open for new messages")
                .setContentIntent(pi)
                .setOngoing(true);
        startForeground(1, b.build());

        if (wl == null) {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "wawrapper:keepalive");
            wl.acquire();
        }
        return START_STICKY;
    }

    @Override public void onDestroy() {
        if (wl != null && wl.isHeld()) wl.release();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
