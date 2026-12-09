import com.fukong.xianmen.AiHttp;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** 在 JVM 上单测原生 HTTP 通道（与 APK 内同一份 AiHttp.java）。usage: java AiHttpTest http://localhost:8790 */
public class AiHttpTest {
    static int pass = 0, fail = 0;
    static void ok(String n, boolean c, Object info) { if (c) pass++; else fail++; System.out.println((c ? "PASS " : "FAIL ") + n + " " + info); }
    static class R { int st; String body, err; long ms; }
    static R call(AiHttp h, String url, String auth, String model, int to, Integer cancelAfter) throws Exception {
        CountDownLatch l = new CountDownLatch(1); R r = new R(); long t0 = System.currentTimeMillis();
        Map<String, String> hd = new HashMap<>(); hd.put("Authorization", auth);
        int id = (int) (Math.random() * 1e6);
        h.post(id, url, hd, "{\"model\":\"" + model + "\",\"messages\":[{\"role\":\"system\",\"content\":\"#task=test\"}]}", to,
                (i, st, b, e) -> { r.st = st; r.body = b; r.err = e; r.ms = System.currentTimeMillis() - t0; l.countDown(); });
        if (cancelAfter != null) { Thread.sleep(cancelAfter); h.cancel(id); }
        l.await(30, TimeUnit.SECONDS); return r;
    }
    public static void main(String[] a) throws Exception {
        String base = a[0] + "/v1/chat/completions"; AiHttp h = new AiHttp();
        R r = call(h, base, "Bearer sk-x", "mock-ok", 10000, null);
        ok("native_post_ok", r.st == 200 && r.body.contains("choices"), r.st + " " + r.ms + "ms");
        r = call(h, base, "Bearer bad", "mock-ok", 10000, null);
        ok("native_401_body_read", r.st == 401 && r.body.contains("invalid_api_key"), r.st + " " + r.body + " " + r.err);
        r = call(h, base, "Bearer sk-x", "mock-slow", 3000, null);
        ok("native_timeout", r.st == -2 && r.ms < 4500, r.st + " " + r.ms + "ms " + r.err);
        r = call(h, base, "Bearer sk-x", "mock-slow", 20000, 500);
        ok("native_cancel", r.st == -3 && r.ms < 2500, r.st + " " + r.ms + "ms");
        r = call(h, "http://example.com/v1/chat/completions", "Bearer sk-x", "mock-ok", 5000, null);
        ok("native_public_http_blocked", r.st == -4 && r.err.contains("https"), r.err);
        ok("native_url_rules", AiHttp.checkUrl("https://api.deepseek.com/chat/completions") == null && AiHttp.checkUrl("http://192.168.1.5:11434/v1") == null
                && AiHttp.checkUrl("http://172.32.0.1/v1") != null && AiHttp.checkUrl("ftp://x/y") != null && AiHttp.checkUrl("http://10.0.2.2:8790/v1") == null, "ok");
        CountDownLatch l2 = new CountDownLatch(2); int[] sts = new int[2];
        for (int k = 0; k < 2; k++) { final int kk = k; Map<String, String> hd = new HashMap<>(); hd.put("Authorization", "Bearer sk-x");
            h.post(900 + k, base, hd, "{\"model\":\"mock-ok\",\"messages\":[]}", 8000, (i, st, b, e) -> { sts[kk] = st; l2.countDown(); }); }
        l2.await(20, TimeUnit.SECONDS);
        ok("native_two_parallel", sts[0] == 200 && sts[1] == 200, sts[0] + "," + sts[1]);
        System.out.println("JSQUOTE " + AiHttp.jsQuote("a\"b\\c\nd\u2028e</script>\u0001中文"));
        h.shutdown();
        System.out.println("SUMMARY " + pass + " / " + (pass + fail));
    }
}
