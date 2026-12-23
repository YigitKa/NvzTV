# Görünmez tarayıcıda TV ekranını açar (1920×1080).  bash dev/tv/pc.sh <port>
EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
nohup "$EDGE" --headless=new --disable-gpu --remote-debugging-port=$1 --hide-scrollbars --window-size=1944,1172 --autoplay-policy=no-user-gesture-required --no-first-run --user-data-dir="$(cygpath -w "$PWD/dev/nevzat/p$1")" "http://localhost:8787/tv/" >/dev/null 2>&1 </dev/null &
for i in $(seq 20); do curl -s -m 1 http://127.0.0.1:$1/json | grep -q 'localhost:8787' && break; sleep .4; done; echo hazır $i
