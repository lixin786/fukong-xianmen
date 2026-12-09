package com.fukong.xianmen;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/**
 * 读取 6.2.1 及更早版本（页面运行在 file:///android_asset/ 下）留在 file:// 源 localStorage 中的存档。
 * 新版页面改走 https://appassets.androidplatform.net，localStorage 按源隔离，所以首次启动时用一个隐藏 WebView
 * 打开 file:///android_asset/legacy.html 把 xianxia-* 键读出来交给新页面导入。
 * 只在「同一签名覆盖安装」时才可能读到数据；卸载重装后系统已清空，读到的是空。只运行一次。
 */
final class LegacyReader {
    interface Done { void run(String json); }

    @SuppressLint("SetJavaScriptEnabled")
    static void read(Activity a, Done done) {
        final Handler ui = new Handler(Looper.getMainLooper());
        final boolean[] fired = {false};
        final WebView wv = new WebView(a);
        final Runnable[] finish = new Runnable[1];
        final String[] result = {""};
        finish[0] = () -> {
            if (fired[0]) return;
            fired[0] = true;
            ViewGroup p = (ViewGroup) wv.getParent();
            if (p != null) p.removeView(wv);
            wv.destroy();
            done.run(result[0]);
        };
        wv.getSettings().setJavaScriptEnabled(true);
        wv.getSettings().setDomStorageEnabled(true);
        wv.getSettings().setAllowFileAccess(true);
        wv.setAlpha(0f);
        wv.addJavascriptInterface(new Object() {
            @JavascriptInterface public void done(String json) {
                result[0] = json == null ? "" : json;
                ui.post(finish[0]);
            }
        }, "LegacyHost");
        wv.setWebViewClient(new WebViewClient());
        ViewGroup root = a.findViewById(android.R.id.content);
        if (root != null) root.addView(wv, new FrameLayout.LayoutParams(1, 1));
        wv.loadUrl("file:///android_asset/legacy.html");
        ui.postDelayed(finish[0], 4000);
    }
}
