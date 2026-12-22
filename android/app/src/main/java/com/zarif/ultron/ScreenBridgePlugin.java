package com.zarif.ultron;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "UltronScreen")
public class ScreenBridgePlugin extends Plugin {
    @PluginMethod
    public void accessibilityEnabled(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("enabled", UltronAccessibilityService.isEnabled());
        call.resolve(ret);
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    @PluginMethod
    public void getScreenSnapshot(PluginCall call) {
        UltronAccessibilityService svc = UltronAccessibilityService.getInstance();
        if (svc == null) {
            call.reject("Accessibility service is not enabled.");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("snapshot", svc.getSnapshotJson());
        ret.put("package", svc.getPackageName());
        call.resolve(ret);
    }

    @PluginMethod
    public void tapText(PluginCall call) {
        UltronAccessibilityService svc = UltronAccessibilityService.getInstance();
        if (svc == null) {
            call.reject("Accessibility service is not enabled.");
            return;
        }
        String text = call.getString("text", "");
        boolean dryRun = Boolean.TRUE.equals(call.getBoolean("dryRun", false));
        boolean ok = svc.tapByText(text, dryRun);
        JSObject ret = new JSObject();
        ret.put("ok", ok);
        ret.put("dryRun", dryRun);
        call.resolve(ret);
    }

    @PluginMethod
    public void tapAt(PluginCall call) {
        UltronAccessibilityService svc = UltronAccessibilityService.getInstance();
        if (svc == null) {
            call.reject("Accessibility service is not enabled.");
            return;
        }
        int x = call.getInt("x", 0);
        int y = call.getInt("y", 0);
        boolean ok = svc.tapAt(x, y);
        JSObject ret = new JSObject();
        ret.put("ok", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void swipe(PluginCall call) {
        UltronAccessibilityService svc = UltronAccessibilityService.getInstance();
        if (svc == null) {
            call.reject("Accessibility service is not enabled.");
            return;
        }
        int x1 = call.getInt("x1", 0);
        int y1 = call.getInt("y1", 0);
        int x2 = call.getInt("x2", 0);
        int y2 = call.getInt("y2", 0);
        long duration = call.getInt("duration", 300);
        boolean ok = svc.swipe(x1, y1, x2, y2, duration);
        JSObject ret = new JSObject();
        ret.put("ok", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void pressBack(PluginCall call) {
        UltronAccessibilityService svc = UltronAccessibilityService.getInstance();
        if (svc == null) {
            call.reject("Accessibility service is not enabled.");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("ok", svc.pressBack());
        call.resolve(ret);
    }

    @PluginMethod
    public void pressHome(PluginCall call) {
        UltronAccessibilityService svc = UltronAccessibilityService.getInstance();
        if (svc == null) {
            call.reject("Accessibility service is not enabled.");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("ok", svc.pressHome());
        call.resolve(ret);
    }

    @PluginMethod
    public void typeText(PluginCall call) {
        UltronAccessibilityService svc = UltronAccessibilityService.getInstance();
        if (svc == null) {
            call.reject("Accessibility service is not enabled.");
            return;
        }
        String text = call.getString("text", "");
        JSObject ret = new JSObject();
        ret.put("ok", svc.typeText(text));
        call.resolve(ret);
    }

    @PluginMethod
    public void openApp(PluginCall call) {
        UltronAccessibilityService svc = UltronAccessibilityService.getInstance();
        // Opening an app does not require the accessibility service, but screen context does.
        String packageName = call.getString("package", "");
        boolean ok;
        if (svc != null) ok = svc.openApp(packageName);
        else {
            try {
                Intent intent = getContext().getPackageManager().getLaunchIntentForPackage(packageName);
                if (intent == null) ok = false;
                else {
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(intent);
                    ok = true;
                }
            } catch (Exception e) {
                ok = false;
            }
        }
        JSObject ret = new JSObject();
        ret.put("ok", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void startWidget(PluginCall call) {
        String text = call.getString("text", "Ultron is ready");
        Intent intent = new Intent(getContext(), FloatingWidgetService.class);
        intent.putExtra(FloatingWidgetService.EXTRA_TEXT, text);
        try {
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                getContext().startForegroundService(intent);
            } else {
                getContext().startService(intent);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    @PluginMethod
    public void stopWidget(PluginCall call) {
        try {
            getContext().stopService(new Intent(getContext(), FloatingWidgetService.class));
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    @PluginMethod
    public void updateWidget(PluginCall call) {
        String text = call.getString("text", "");
        FloatingWidgetService.updateText(text);
        Intent intent = new Intent(getContext(), FloatingWidgetService.class);
        intent.setAction(FloatingWidgetService.ACTION_UPDATE);
        intent.putExtra(FloatingWidgetService.EXTRA_TEXT, text);
        try {
            getContext().startService(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    @PluginMethod
    public void canDrawOverlays(PluginCall call) {
        JSObject ret = new JSObject();
        boolean ok = android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.M || Settings.canDrawOverlays(getContext());
        ret.put("ok", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }
}