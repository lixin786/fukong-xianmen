"""本地转发：把游戏发往 http://127.0.0.1:PORT/v1/* 的请求转到 https://api.megaseek.dev/v1/*。
Key 不经过这里：沙箱出口代理在发往 api.megaseek.dev 时注入。去掉页面带来的 Authorization。记录 task 与耗时（不含 Key）。"""
import sys, json, re, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
UP = 'https://api.megaseek.dev'
LOG = []
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*'); self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'POST, GET, DELETE, OPTIONS')
    def do_OPTIONS(self): self.send_response(204); self.cors(); self.end_headers()
    def do_GET(self):
        b = json.dumps(LOG[-80:], ensure_ascii=False).encode(); self.send_response(200); self.cors(); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b)
    def do_DELETE(self):
        LOG.clear(); self.send_response(200); self.cors(); self.end_headers(); self.wfile.write(b'{}')
    def do_POST(self):
        n = int(self.headers.get('Content-Length') or 0); raw = self.rfile.read(n)
        try: req = json.loads(raw)
        except Exception: req = {}
        sysm = next((m.get('content', '') for m in req.get('messages', []) if m.get('role') == 'system'), '')
        m = re.search(r'#task=(\w+)', sysm); task = m.group(1) if m else '?'
        ent = {'task': task, 'stream': bool(req.get('stream')), 't0': time.time(), 'req': req}; LOG.append(ent)
        r = urllib.request.Request(UP + self.path, data=raw, method='POST', headers={'User-Agent': self.headers.get('User-Agent') or 'curl/8.5.0', 'Content-Type': 'application/json', 'Accept': self.headers.get('Accept', 'application/json')})
        try:
            resp = urllib.request.urlopen(r, timeout=120); code = resp.status
        except urllib.error.HTTPError as e:
            resp = e; code = e.code
        except Exception as e:
            ent['err'] = str(e); self.send_response(502); self.cors(); self.end_headers(); self.wfile.write(json.dumps({'error': {'message': str(e)}}).encode()); return
        self.send_response(code); self.cors(); self.send_header('Content-Type', resp.headers.get('Content-Type', 'application/json')); self.end_headers()
        body = b''; first = None
        try:
            while True:
                c = resp.read1(4096) if hasattr(resp, 'read1') else resp.read(4096)
                if not c: break
                if first is None: first = time.time() - ent['t0']
                body += c; self.wfile.write(c); self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            ent['aborted'] = True
        ent.update({'code': code, 'ms': int((time.time() - ent['t0']) * 1000), 'first_ms': int((first or 0) * 1000), 'resp': body.decode('utf-8', 'replace')[:20000]})
if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), H).serve_forever()
