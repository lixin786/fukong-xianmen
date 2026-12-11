package com.fukong.xianmen;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.Iterator;

/**
 * 读取旧 WebView 版（6.x）留在 localStorage 的 xianxia-* 键（存档与备份槽）。
 * localStorage 按源隔离，所以分两个源各跑一次隐藏 WebView：
 *   A. file:///android_asset/legacy.html —— 6.2.1 及更早（页面运行在 file:// 源）；
 *   B. https://appassets.androidplatform.net/legacy.html —— 6.2.2~6.9.6（拦截请求吐同一份 HTML，
 *      让脚本在 appassets 源下执行，读到的就是 6.9.6 的存档）。
 * 只有「同一签名覆盖安装」才能读到旧数据；卸载重装后系统已清空，读到的是空。
 * 由 GDScript 侧标记文件保证至多尝试一次。两个源出现同名键时以 B（较新版本所在源）为准。
 */
final class LegacyReader {
    interface Done { void run(String json); }

    private static final String FILE_URL = "file:///android_asset/legacy.html";
    private static final String APP_URL = "https://appassets.androidplatform.net/legacy.html";
    private static final String APP_ORIGIN = "https://appassets.androidplatform.net/";
    private static final long PHASE_TIMEOUT_MS = 4000;

    private LegacyReader() {}

    static void read(Activity activity, Done done) {
        if (activity == null) { done.run(""); return; }
        final byte[] html;
        try (InputStream in = activity.getAssets().open("legacy.html")) {
            html = in.readAllBytes();
        } catch (Exception e) {
            done.run("");
            return;
        }
        final Handler ui = new Handler(Looper.getMainLooper());
        final JSONObject[] merged = { new JSONObject() };
        readPhase(activity, FILE_URL, html, false, ui, json -> {
            mergeInto(merged[0], json);
            readPhase(activity, APP_URL, html, true, ui, json2 -> {
                mergeInto(merged[0], json2);
                ui.post(() -> done.run(merged[0].length() == 0 ? "" : merged[0].toString()));
            });
        });
    }

    private static void mergeInto(JSONObject dst, String json) {
        if (json == null || json.isEmpty()) return;
        try {
            JSONObject src = new JSONObject(json);
            Iterator<String> it = src.keys();
            while (it.hasNext()) {
                String k = it.next();
                dst.put(k, src.get(k));
            }
        } catch (Exception ignored) {
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private static void readPhase(Activity activity, String url, byte[] html, boolean intercept,
                                  Handler ui, Done done) {
        ui.post(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) { done.run(""); return; }
            final Handler h = new Handler(Looper.getMainLooper());
            final boolean[] fired = { false };
            final WebView[] holder = { null };
            final Runnable[] finish = { null };
            finish[0] = () -> {
                if (fired[0]) return;
                fired[0] = true;
                h.removeCallbacksAndMessages(null);
                WebView wv = holder[0];
                if (wv != null) {
                    ViewGroup p = (ViewGroup) wv.getParent();
                    if (p != null) p.removeView(wv);
                    wv.destroy();
                    holder[0] = null;
                }
                done.run("");
            };
            try {
                WebView wv = new WebView(activity);
                holder[0] = wv;
                wv.getSettings().setJavaScriptEnabled(true);
                wv.getSettings().setDomStorageEnabled(true);
                wv.getSettings().setAllowFileAccess(true);
                wv.setAlpha(0f);
                wv.addJavascriptInterface(new Object() {
                    @JavascriptInterface public void done(String json) {
                        String v = json == null ? "" : json;
                        h.post(() -> {
                            if (fired[0]) return;
                            fired[0] = true;
                            h.removeCallbacksAndMessages(null);
                            WebView w = holder[0];
                            if (w != null) {
                                ViewGroup p = (ViewGroup) w.getParent();
                                if (p != null) p.removeView(w);
                                w.destroy();
                                holder[0] = null;
                            }
                            done.run(v);
                        });
                    }
                }, "LegacyHost");
                if (intercept) {
                    wv.setWebViewClient(new WebViewClient() {
                        @Override public WebResourceResponse shouldInterceptRequest(WebView view, String u) {
                            if (u != null && u.startsWith(APP_ORIGIN)) {
                                return new WebResourceResponse("text/html", "UTF-8", new ByteArrayInputStream(html));
                            }
                            return null;
                        }
                    });
                } else {
                    wv.setWebViewClient(new WebViewClient());
                }
                ViewGroup root = activity.findViewById(android.R.id.content);
                if (root == null) { finish[0].run(); return; }
                root.addView(wv, new FrameLayout.LayoutParams(1, 1));
                h.postDelayed(finish[0], PHASE_TIMEOUT_MS);
                wv.loadUrl(url);
            } catch (Exception e) {
                finish[0].run();
            }
        });
    }
}
