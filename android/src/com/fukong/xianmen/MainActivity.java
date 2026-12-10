package com.fukong.xianmen;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

import org.json.JSONObject;

/**
 * 浮空仙门 v6.3 外壳：单 WebView，资源经 https://appassets.androidplatform.net/assets/ 从 APK 内读取（不开放 file:// 访问）。
 * - 返回键先交给 JS 的 window.__game.back()，它返回 false 时才询问是否退出（Android 13+ 走 OnBackInvokedCallback）。
 * - 渲染进程被系统回收/崩溃时重建 WebView 并重新加载，不闪退。
 * - 沉浸式全屏（WindowInsetsController / 旧版 systemUiVisibility），刘海安全区通过 CSS 变量传给页面。
 * - JS 桥 AndroidHost：振动、启动完成、版本号、复制、分享、旧版存档迁移。
 * - v6.5：云端天道 / NPC 对话的原生 HTTP 通道（绕开 WebView 跨域限制）与 API Key 保险箱（Android Keystore 加密）。
 * - v6.5：软键盘高度通过 CSS 变量 --kb 传给页面，对话输入框不被遮挡。
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String START_URL = "https://" + HOST + "/assets/index.html";
    static final int REQ_FILE = 41;
    static final int BG = 0xFF0B1626;

    private FrameLayout root;
    private WebView web;
    private View splash;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private ValueCallback<Uri[]> fileCb;
    private AlertDialog exitDialog;
    private int[] safe = new int[4]; // top right bottom left, css px
    private String legacy = null;     // 旧版 file:// 存档（JSON），只在首次启动读取一次
    private boolean backBusy = false;
    private final AiHttp http = new AiHttp();
    private KeyVault vault;
    private int kbPx = -1;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);

        root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        splash = buildSplash();
        root.addView(splash, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        vault = new KeyVault(this);
        root.setOnApplyWindowInsetsListener((v, insets) -> { readInsets(insets); return insets; });
        root.getViewTreeObserver().addOnGlobalLayoutListener(this::checkKeyboardLegacy);
        immersive();
        if (Build.VERSION.SDK_INT >= 33) Api33.registerBack(this);

        // 页面不复用 savedInstanceState：每次都完整加载，避免后台回收后黑屏
        SharedPreferences sp = getSharedPreferences("shell", MODE_PRIVATE);
        if (!sp.getBoolean("legacyChecked", false)) {
            LegacyReader.read(this, json -> {
                legacy = json;
                sp.edit().putBoolean("legacyChecked", true).apply();
                startGame();
            });
        } else startGame();
        ui.postDelayed(this::hideSplash, 15000); // 兜底：页面未报告就绪也不要一直挡住
    }

    private void startGame() {
        if (web != null) return;
        web = createWebView();
        root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(START_URL);
    }

    private View buildSplash() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(BG);
        box.setClickable(true);
        ImageView iv = new ImageView(this);
        iv.setImageResource(R.mipmap.ic_launcher);
        int s = (int) (96 * getResources().getDisplayMetrics().density);
        box.addView(iv, new LinearLayout.LayoutParams(s, s));
        TextView tv = new TextView(this);
        tv.setText("浮空仙门 · 云海初开");
        tv.setTextColor(0xFFE7C77B);
        tv.setTextSize(15);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setPadding(0, (int) (14 * getResources().getDisplayMetrics().density), 0, 0);
        box.addView(tv);
        return box;
    }

    private void hideSplash() {
        if (splash == null) return;
        final View v = splash;
        splash = null;
        v.animate().alpha(0f).setDuration(280).withEndAction(() -> root.removeView(v)).start();
    }

    @SuppressWarnings("SetJavaScriptEnabled")
    private WebView createWebView() {
        WebView wv = new WebView(this);
        wv.setBackgroundColor(BG);
        wv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        wv.setVerticalScrollBarEnabled(false);
        wv.setHorizontalScrollBarEnabled(false);
        wv.setHapticFeedbackEnabled(false);
        wv.setLongClickable(false);
        wv.setOnLongClickListener(v -> true); // 禁止长按选字菜单，长按交给游戏
        WebSettings st = wv.getSettings();
        st.setJavaScriptEnabled(true);
        st.setDomStorageEnabled(true);
        st.setDatabaseEnabled(true);
        st.setMediaPlaybackRequiresUserGesture(false);
        st.setTextZoom(100);
        st.setSupportZoom(false);
        st.setBuiltInZoomControls(false);
        st.setAllowFileAccess(false);
        st.setAllowContentAccess(true); // 导入存档时读取用户选择的文件（content://）
        st.setCacheMode(WebSettings.LOAD_NO_CACHE);
        st.setOffscreenPreRaster(false);
        wv.addJavascriptInterface(new Bridge(), "AndroidHost");
        wv.setWebViewClient(new Client());
        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "选择存档文件"), REQ_FILE);
                } catch (Exception e) {
                    fileCb = null;
                    cb.onReceiveValue(null);
                    return false;
                }
                return true;
            }
        });
        return wv;
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_FILE && fileCb != null) {
            Uri[] r = null;
            if (res == RESULT_OK && data != null && data.getData() != null) r = new Uri[]{data.getData()};
            fileCb.onReceiveValue(r);
            fileCb = null;
        }
    }

    /** 资源加载：只服务 /assets/ 下的 APK 内文件，其他一律拒绝。 */
    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!HOST.equals(u.getHost())) return deny(403);
            String path = u.getPath();
            if (path == null || !path.startsWith("/assets/") || path.contains("..")) return deny(404);
            String rel = path.substring("/assets/".length());
            try {
                InputStream in = getAssets().open(rel, android.content.res.AssetManager.ACCESS_STREAMING);
                Map<String, String> h = new HashMap<>();
                h.put("Cache-Control", "no-cache");
                String mime = mime(rel);
                return new WebResourceResponse(mime, mime.startsWith("text/") || mime.endsWith("javascript") ? "utf-8" : null, 200, "OK", h, in);
            } catch (IOException e) {
                return deny(404);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return !HOST.equals(req.getUrl().getHost()); // 不跳转到外部页面
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            pushInsets();
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // 渲染进程崩溃或被系统回收：丢弃旧 WebView，重建并重新加载（存档在 localStorage，不受影响）
            if (view != web) return true;
            root.removeView(view);
            view.destroy();
            web = null;
            startGame();
            Toast.makeText(MainActivity.this, "画面进程已重启，进度已从存档恢复", Toast.LENGTH_SHORT).show();
            return true;
        }
    }

    private static WebResourceResponse deny(int code) {
        return new WebResourceResponse("text/plain", "utf-8", code, code == 404 ? "Not Found" : "Forbidden",
                new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    private static String mime(String p) {
        String s = p.toLowerCase();
        if (s.endsWith(".html")) return "text/html";
        if (s.endsWith(".js")) return "application/javascript";
        if (s.endsWith(".css")) return "text/css";
        if (s.endsWith(".webp")) return "image/webp";
        if (s.endsWith(".png")) return "image/png";
        if (s.endsWith(".jpg") || s.endsWith(".jpeg")) return "image/jpeg";
        if (s.endsWith(".json")) return "application/json";
        if (s.endsWith(".glb")) return "model/gltf-binary";
        if (s.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    /** JS 桥（在 Binder 线程调用，凡涉及界面一律切回主线程） */
    private class Bridge {
        @JavascriptInterface public void vibrate(int ms) {
            int d = Math.max(1, Math.min(ms, 200));
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(d);
        }
        @JavascriptInterface public void ready() { ui.post(() -> { hideSplash(); pushInsets(); }); }
        @JavascriptInterface public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "6.3.0"; }
        }
        @JavascriptInterface public void copyText(String t) {
            ui.post(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("浮空仙门存档", t));
                if (Build.VERSION.SDK_INT < 33) Toast.makeText(MainActivity.this, "已复制", Toast.LENGTH_SHORT).show();
            });
        }
        @JavascriptInterface public void shareText(String t, String title) {
            ui.post(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, t);
                i.putExtra(Intent.EXTRA_SUBJECT, title);
                try { startActivity(Intent.createChooser(i, "分享存档码")); } catch (Exception ignored) { }
            });
        }
        /** 旧版（file:// 页面）localStorage 中的存档，JSON 对象字符串；没有则返回空串。取走后即清空。 */
        @JavascriptInterface public String legacySave() {
            String s = legacy == null ? "" : legacy;
            legacy = null;
            return s;
        }
        @JavascriptInterface public void exitApp() { ui.post(MainActivity.this::finish); }

        /* ---------- v6.5 云端 AI ---------- */
        /** 异步 POST；完成后回调 window.__aiNative(id, status, body, err)。headers 里的 {{KEY}} 由原生层替换为已保存的 Key。 */
        @JavascriptInterface public void httpPost(int id, String url, String headersJson, String body, int timeoutMs) {
            Map<String, String> h = prepHeaders(id, url, headersJson);
            if (h != null) http.post(id, url, h, body, timeoutMs, MainActivity.this::deliver);
        }
        /** v6.9.6 流式：每段回调 window.__aiChunk(id, text)，结束仍回调 __aiNative；httpCancel 可随时中断 */
        @JavascriptInterface public void httpStream(int id, String url, String headersJson, String body, int timeoutMs) {
            Map<String, String> h = prepHeaders(id, url, headersJson);
            if (h != null) http.postStream(id, url, h, body, timeoutMs, MainActivity.this::deliverChunk, MainActivity.this::deliver);
        }
        private Map<String, String> prepHeaders(int id, String url, String headersJson) {
            Map<String, String> h = new HashMap<>();
            boolean needKey = false;
            try {
                JSONObject o = new JSONObject(headersJson == null || headersJson.isEmpty() ? "{}" : headersJson);
                Iterator<String> it = o.keys();
                while (it.hasNext()) { String k = it.next(); String v = o.optString(k, ""); if (v.contains("{{KEY}}")) needKey = true; h.put(k, v); }
            } catch (Exception e) { deliver(id, -1, "", "请求头格式错误"); return null; }
            if (needKey) {
                String key = vault.get();
                if (key == null) { deliver(id, -5, "", "未设置 API Key"); return null; }
                String bound = vault.host(), host = AiHttp.hostOf(url);
                if (!bound.isEmpty() && !KeyPolicy.maySend(bound, host)) { deliver(id, -6, "", "API Key 绑定的是 " + bound + "，与当前地址 " + host + " 不一致，请在 AI 设置里重新保存"); return null; }
                for (Map.Entry<String, String> e : h.entrySet()) e.setValue(e.getValue().replace("{{KEY}}", key));
            }
            return h;
        }
        @JavascriptInterface public void httpCancel(int id) { http.cancel(id); }
        @JavascriptInterface public String keySet(String key, String baseUrl) { return vault.set(key, AiHttp.hostOf(baseUrl)); }
        @JavascriptInterface public boolean keyBind(String baseUrl) { return vault.bindHost(AiHttp.hostOf(baseUrl)); }
        @JavascriptInterface public String keyInfo() { return vault.info(); }
        @JavascriptInterface public void keyClear() { vault.clear(); }
        @JavascriptInterface public String urlCheck(String u) { String r = AiHttp.checkUrl(u); return r == null ? "" : r; }
    }

    void deliverChunk(int id, String text) {
        final String js = "window.__aiChunk&&window.__aiChunk(" + id + "," + AiHttp.jsQuote(text) + ")";
        ui.post(() -> { if (web != null) web.evaluateJavascript(js, null); });
    }

    void deliver(int id, int status, String body, String err) {
        final String js = "window.__aiNative&&window.__aiNative(" + id + "," + status + "," + AiHttp.jsQuote(body) + "," + AiHttp.jsQuote(err) + ")";
        ui.post(() -> { if (web != null) web.evaluateJavascript(js, null); });
    }

    // ---------------- 返回键 ----------------
    void handleBack() {
        if (exitDialog != null && exitDialog.isShowing()) return;
        if (web == null) { finish(); return; }
        if (backBusy) return;
        backBusy = true;
        web.evaluateJavascript("(function(){try{return !!(window.__game&&window.__game.back&&window.__game.back())}catch(e){return false}})()",
                v -> {
                    backBusy = false;
                    if (!"true".equals(v)) showExit();
                });
        ui.postDelayed(() -> backBusy = false, 800);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { handleBack(); } // Android 12 及以下

    private void showExit() {
        exitDialog = new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle("暂离仙门？")
                .setMessage("进度已自动保存。")
                .setPositiveButton("离开", (d, i) -> {
                    if (web != null) web.evaluateJavascript("window.__game&&window.__game.save&&window.__game.save()", null);
                    ui.postDelayed(this::finish, 150);
                })
                .setNegativeButton("留下", null)
                .setOnDismissListener(d -> immersive())
                .create();
        exitDialog.show();
    }

    // ---------------- 生命周期 ----------------
    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) {
            web.evaluateJavascript("try{window.__game&&window.__game.pause&&window.__game.pause(true)}catch(e){}", null);
            web.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        immersive();
        if (web != null) {
            web.onResume();
            web.evaluateJavascript("try{window.__game&&window.__game.pause&&window.__game.pause(false)}catch(e){}", null);
        }
    }

    @Override
    protected void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        http.shutdown();
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    // ---------------- 沉浸式 / 安全区 ----------------
    @SuppressWarnings("deprecation")
    private void immersive() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    private void readInsets(WindowInsets in) {
        float d = getResources().getDisplayMetrics().density;
        int t = 0, r = 0, b = 0, l = 0;
        if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets c = in.getInsetsIgnoringVisibility(WindowInsets.Type.displayCutout());
            t = c.top; r = c.right; b = c.bottom; l = c.left;
        } else if (Build.VERSION.SDK_INT >= 28) {
            DisplayCutout c = in.getDisplayCutout();
            if (c != null) { t = c.getSafeInsetTop(); r = c.getSafeInsetRight(); b = c.getSafeInsetBottom(); l = c.getSafeInsetLeft(); }
        }
        safe = new int[]{Math.round(t / d), Math.round(r / d), Math.round(b / d), Math.round(l / d)};
        pushInsets();
        if (Build.VERSION.SDK_INT >= 30) pushKeyboard(in.getInsets(WindowInsets.Type.ime()).bottom);
    }

    /** Android 10 及以下：全屏模式下 adjustResize 不生效，用可见区域推算软键盘高度 */
    private void checkKeyboardLegacy() {
        if (Build.VERSION.SDK_INT >= 30 || root == null) return;
        android.graphics.Rect r = new android.graphics.Rect();
        root.getWindowVisibleDisplayFrame(r);
        int h = root.getRootView().getHeight();
        int kb = h - r.bottom;
        pushKeyboard(kb > h * 0.15 ? kb : 0);
    }

    private void pushKeyboard(int px) {
        if (px == kbPx || web == null) return;
        kbPx = px;
        int css = Math.round(px / getResources().getDisplayMetrics().density);
        web.evaluateJavascript("(function(){document.documentElement.style.setProperty('--kbn','" + css + "px');window.__kbNative=" + css + ";window.dispatchEvent(new Event('kbchange'))})()", null);
    }

    private void pushInsets() {
        if (web == null) return;
        String js = "(function(){var s=document.documentElement.style;" +
                "s.setProperty('--sat','max(env(safe-area-inset-top,0px)," + safe[0] + "px)');" +
                "s.setProperty('--sar','max(env(safe-area-inset-right,0px)," + safe[1] + "px)');" +
                "s.setProperty('--sab','max(env(safe-area-inset-bottom,0px)," + safe[2] + "px)');" +
                "s.setProperty('--sal','max(env(safe-area-inset-left,0px)," + safe[3] + "px)');" +
                "window.dispatchEvent(new Event('resize'))})()";
        web.evaluateJavascript(js, null);
    }

    /** Android 13+ 预测性返回 */
    static final class Api33 {
        static void registerBack(MainActivity a) {
            a.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, a::handleBack);
        }
    }
}
