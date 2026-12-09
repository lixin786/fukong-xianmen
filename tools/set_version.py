"""Write the build version into the packaged game.js fallback (used when the Android host does not report one).
usage: set_version.py path/to/game.js 6.9.0"""
import re, sys
p, v = sys.argv[1], sys.argv[2]
if not re.fullmatch(r'\d+\.\d+\.\d+', v): sys.exit('bad version: ' + v)
s = open(p, encoding='utf-8').read()
s, n = re.subn(r"window\.__APP_VER\|\|'[0-9.]+'\}catch\(e\)\{return '[0-9.]+'\}", "window.__APP_VER||'%s'}catch(e){return '%s'}" % (v, v), s)
if n != 1: sys.exit('APP_VER pattern found %d times' % n)
open(p, 'w', encoding='utf-8').write(s)
