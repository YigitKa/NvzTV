EDGE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; [ -f "$EDGE" ] || EDGE="/c/Program Files/Google/Chrome/Application/chrome.exe"
rm -f "$2"; "$EDGE" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --user-data-dir="$(cygpath -w "$PWD/dev/nevzat/profil")" --window-size=$3 --screenshot="$(cygpath -w "$PWD/$2")" "file:///$(cygpath -m "$PWD/$1")" >/dev/null 2>&1
for i in $(seq 40); do [ -s "$2" ] && break; sleep .25; done
