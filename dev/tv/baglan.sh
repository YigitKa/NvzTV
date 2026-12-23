# İnceleme bağlantısını açar.  TV=<tv-ip> bash dev/tv/baglan.sh  (adres dev/tv/.ip dosyasına da yazılabilir)
rm -f dev/tv/insp.txt; (node dev/tv-inspect.js "${TV:-$(cat dev/tv/.ip)}" > dev/tv/insp.txt 2>&1 &)
for i in $(seq 1 20); do sleep 1; grep -qE "hazır|alınamadı|hatası|kapattı" dev/tv/insp.txt && break; done; tail -1 dev/tv/insp.txt; sleep 4
