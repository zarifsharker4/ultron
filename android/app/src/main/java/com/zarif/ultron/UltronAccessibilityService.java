package com.zarif.ultron;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.graphics.Path;
import android.graphics.Rect;
import android.os.Build;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class UltronAccessibilityService extends AccessibilityService {
    private static volatile UltronAccessibilityService instance;

    private volatile String lastPackage = "";
    private volatile String lastSnapshot = "{}";
    private volatile long lastSnapshotAt = 0L;

    public static UltronAccessibilityService getInstance() {
        return instance;
    }

    public static boolean isEnabled() {
        return instance != null;
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null) return;
        if (event.getPackageName() != null) lastPackage = String.valueOf(event.getPackageName());
        updateSnapshot();
    }

    @Override
    public void onInterrupt() {
        // No-op: the service stays available.
    }

    @Override
    public void onDestroy() {
        instance = null;
        super.onDestroy();
    }

    private void updateSnapshot() {
        try {
            AccessibilityNodeInfo root = getRootInActiveWindow();
            JSONObject out = new JSONObject();
            out.put("package", lastPackage);
            out.put("updatedAt", System.currentTimeMillis());
            JSONArray nodes = new JSONArray();
            collectNodes(root, nodes, 0);
            out.put("nodes", nodes);
            lastSnapshot = out.toString();
            lastSnapshotAt = System.currentTimeMillis();
        } catch (Exception e) {
            try {
                JSONObject err = new JSONObject();
                err.put("package", lastPackage);
                err.put("error", e.getMessage() == null ? e.toString() : e.getMessage());
                lastSnapshot = err.toString();
            } catch (Exception ignored) {
            }
        }
    }

    private void collectNodes(AccessibilityNodeInfo node, JSONArray out, int depth) {
        if (node == null || depth > 80 || out.length() > 500) return;
        try {
            JSONObject o = new JSONObject();
            o.put("depth", depth);
            o.put("className", node.getClassName() == null ? "" : String.valueOf(node.getClassName()));
            o.put("text", node.getText() == null ? "" : String.valueOf(node.getText()));
            o.put("contentDescription", node.getContentDescription() == null ? "" : String.valueOf(node.getContentDescription()));
            o.put("viewId", node.getViewIdResourceName() == null ? "" : String.valueOf(node.getViewIdResourceName()));
            o.put("clickable", node.isClickable());
            o.put("editable", node.isEditable());
            o.put("enabled", node.isEnabled());
            Rect r = new Rect();
            node.getBoundsInScreen(r);
            o.put("left", r.left);
            o.put("top", r.top);
            o.put("right", r.right);
            o.put("bottom", r.bottom);
            out.put(o);
            int childCount = node.getChildCount();
            for (int i = 0; i < childCount; i++) {
                collectNodes(node.getChild(i), out, depth + 1);
            }
        } catch (Exception ignored) {
        }
    }

    public String getSnapshotJson() {
        if (lastSnapshotAt == 0L) updateSnapshot();
        return lastSnapshot;
    }

    public String getPackageName() {
        return lastPackage;
    }

    private AccessibilityNodeInfo findNodeByText(String query) {
        if (query == null || query.trim().isEmpty()) return null;
        String q = query.trim().toLowerCase();
        AccessibilityNodeInfo root = getRootInActiveWindow();
        return findNodeByText(root, q);
    }

    private AccessibilityNodeInfo findNodeByText(AccessibilityNodeInfo node, String q) {
        if (node == null) return null;
        String text = node.getText() == null ? "" : String.valueOf(node.getText()).toLowerCase();
        String desc = node.getContentDescription() == null ? "" : String.valueOf(node.getContentDescription()).toLowerCase();
        if (text.contains(q) || desc.contains(q)) return node;
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo found = findNodeByText(node.getChild(i), q);
            if (found != null) return found;
        }
        return null;
    }

    public boolean tapByText(String query, boolean dryRun) {
        AccessibilityNodeInfo node = findNodeByText(query);
        if (node == null) return false;
        if (dryRun) return true;
        if (node.isClickable()) {
            return node.performAction(AccessibilityNodeInfo.ACTION_CLICK);
        }
        Rect r = new Rect();
        node.getBoundsInScreen(r);
        return tapAt((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    }

    public boolean tapAt(int x, int y) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false;
        try {
            Path path = new Path();
            path.moveTo(x, y);
            GestureDescription.Builder builder = new GestureDescription.Builder();
            GestureDescription.StrokeDescription stroke = new GestureDescription.StrokeDescription(path, 0, 40);
            builder.addStroke(stroke);
            return dispatchGesture(builder.build(), null, null);
        } catch (Exception e) {
            return false;
        }
    }

    public boolean swipe(int x1, int y1, int x2, int y2, long duration) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false;
        try {
            Path path = new Path();
            path.moveTo(x1, y1);
            path.lineTo(x2, y2);
            GestureDescription.Builder builder = new GestureDescription.Builder();
            GestureDescription.StrokeDescription stroke = new GestureDescription.StrokeDescription(path, 0, Math.max(80, duration));
            builder.addStroke(stroke);
            return dispatchGesture(builder.build(), null, null);
        } catch (Exception e) {
            return false;
        }
    }

    public boolean pressBack() {
        return performGlobalAction(GLOBAL_ACTION_BACK);
    }

    public boolean pressHome() {
        return performGlobalAction(GLOBAL_ACTION_HOME);
    }

    public boolean typeText(String text) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        AccessibilityNodeInfo target = findEditableNode(root);
        if (target == null) return false;
        android.os.Bundle args = new android.os.Bundle();
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text == null ? "" : text);
        return target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
    }

    private AccessibilityNodeInfo findEditableNode(AccessibilityNodeInfo node) {
        if (node == null) return null;
        if (node.isEditable() && node.isFocused()) return node;
        if (node.isEditable()) return node;
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo found = findEditableNode(node.getChild(i));
            if (found != null) return found;
        }
        return null;
    }

    public boolean openApp(String packageName) {
        if (packageName == null || packageName.trim().isEmpty()) return false;
        try {
            android.content.Intent intent = getContext().getPackageManager().getLaunchIntentForPackage(packageName.trim());
            if (intent == null) return false;
            intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private android.content.Context getContext() {
        return this;
    }
}