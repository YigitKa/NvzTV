# bash dev/tv/tur.sh '[["ad","css",1],...]'
node dev/tv-cdp.js "js:const_=0" >/dev/null 2>&1; node dev/tv-cdp.js "js:$(sed "s|of DENE|of $(printf '%s' "$1" | sed 's/[&|\\]/\\&/g')|" dev/tv/tur.js)" 2>&1 | grep -v '^\[log\]'
