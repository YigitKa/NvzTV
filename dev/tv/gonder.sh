# bash dev/tv/gonder.sh <link>  → telefon sayfasının yaptığı isteği TV'ye yollar (önce bir kez: node dev/tv/baglanti.js)
k=$(cat dev/tv/.k); curl -s -m 20 -w ' [%{http_code}, %{time_total} sn]\n' -G "http://${TV:-$(cat dev/tv/.ip)}:8787/send" --data-urlencode "k=$k" --data-urlencode "u=$1"
