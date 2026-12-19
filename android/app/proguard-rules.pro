# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Keep the Capacitor and llama bridge classes used from the WebView.
-keep class com.zarif.ultron.** { *; }
