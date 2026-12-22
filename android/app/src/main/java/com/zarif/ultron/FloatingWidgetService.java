package com.zarif.ultron;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.IBinder;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

public class FloatingWidgetService extends Service {
    public static final String EXTRA_TEXT = "text";
    public static final String ACTION_UPDATE = "com.zarif.ultron.widget.UPDATE";

    private static volatile FloatingWidgetService instance;
    private WindowManager windowManager;
    private View bubble;
    private View panel;
    private TextView statusText;
    private String currentText = "Ultron is ready";

    public static boolean isRunning() {
        return instance != null;
    }

    public static void updateText(String text) {
        FloatingWidgetService s = instance;
        if (s != null) s.setStatus(text);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        createNotificationChannel();
        startForeground(4102, buildNotification(currentText));
        showBubble();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && intent.hasExtra(EXTRA_TEXT)) {
            setStatus(intent.getStringExtra(EXTRA_TEXT));
        }
        if (intent != null && ACTION_UPDATE.equals(intent.getAction()) && intent.hasExtra(EXTRA_TEXT)) {
            setStatus(intent.getStringExtra(EXTRA_TEXT));
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        instance = null;
        if (bubble != null && windowManager != null) windowManager.removeView(bubble);
        if (panel != null && windowManager != null) windowManager.removeView(panel);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void setStatus(String text) {
        currentText = (text == null || text.trim().isEmpty()) ? currentText : text.trim();
        if (statusText != null) statusText.setText(currentText);
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(4102, buildNotification(currentText));
    }

    private void showBubble() {
        if (windowManager == null) return;
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        bubble = new TextView(this);
        ((TextView) bubble).setText("U");
        ((TextView) bubble).setTextSize(16);
        ((TextView) bubble).setGravity(Gravity.CENTER);
        bubble.setBackgroundColor(0xFF9B1C31);

        WindowManager.LayoutParams bubbleParams = new WindowManager.LayoutParams(
                96, 96, type, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        bubbleParams.gravity = Gravity.TOP | Gravity.START;
        bubbleParams.x = 40;
        bubbleParams.y = 240;

        bubble.setOnTouchListener(new View.OnTouchListener() {
            private int initialX, initialY;
            private float initialTouchX, initialTouchY;
            private boolean moved;
            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        initialX = bubbleParams.x;
                        initialY = bubbleParams.y;
                        initialTouchX = event.getRawX();
                        initialTouchY = event.getRawY();
                        moved = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = (int) (event.getRawX() - initialTouchX);
                        int dy = (int) (event.getRawY() - initialTouchY);
                        if (Math.abs(dx) > 8 || Math.abs(dy) > 8) moved = true;
                        bubbleParams.x = initialX + dx;
                        bubbleParams.y = initialY + dy;
                        windowManager.updateViewLayout(bubble, bubbleParams);
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) togglePanel(bubbleParams);
                        return true;
                    default:
                        return false;
                }
            }
        });

        windowManager.addView(bubble, bubbleParams);
    }

    private void togglePanel(WindowManager.LayoutParams anchor) {
        if (panel != null) {
            windowManager.removeView(panel);
            panel = null;
            return;
        }
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setBackgroundColor(0xFFF7F1F2);
        layout.setPadding(24, 24, 24, 24);

        TextView title = new TextView(this);
        title.setText("Ultron");
        title.setTextSize(14);
        layout.addView(title);

        statusText = new TextView(this);
        statusText.setText(currentText);
        statusText.setTextSize(12);
        layout.addView(statusText);

        TextView stop = new TextView(this);
        stop.setText("Stop");
        stop.setOnClickListener(v -> {
            UltronAccessibilityService svc = UltronAccessibilityService.getInstance();
            if (svc != null) svc.pressBack();
            setStatus("Stopped");
        });
        layout.addView(stop);

        TextView hide = new TextView(this);
        hide.setText("Hide");
        hide.setOnClickListener(v -> {
            if (panel != null) {
                windowManager.removeView(panel);
                panel = null;
            }
        });
        layout.addView(hide);

        panel = layout;
        WindowManager.LayoutParams panelParams = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
                PixelFormat.TRANSLUCENT);
        panelParams.gravity = Gravity.TOP | Gravity.START;
        panelParams.x = anchor.x;
        panelParams.y = anchor.y + 110;
        windowManager.addView(panel, panelParams);
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    "ultron_widget", "Ultron widget", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Shows what Ultron is doing.");
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(channel);
        }
    }

    private Notification buildNotification(String text) {
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            builder = new Notification.Builder(this, "ultron_widget");
        } else {
            builder = new Notification.Builder(this);
        }
        return builder
                .setContentTitle("Ultron")
                .setContentText(text == null ? "Ready" : text)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setOngoing(true)
                .build();
    }
}