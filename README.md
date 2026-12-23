# NvzTV

Samsung (Tizen) televizyonlar için kumandayla kullanılan bir ana ekran. Uygulamaların, IPTV listen, hava durumu ve HDMI'daki Xbox'ın tek yerde durur. Adını ve logosunu Nevzat adlı bir kediden alır.

![Ana ekran](docs/ana-ekran.jpg)

> **English:** NvzTV is a remote-friendly home screen for Samsung Tizen TVs: installed apps, your own IPTV playlist (Xtream or M3U), weather and an HDMI console in one place, plus a phone page for sending links and typing. The interface is Turkish only for now. No channels or content are included. Build with `npm run build` (Node 22.2+) and install `dist/NvzTV.wgt` with [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung).

## Neler yapar

- **Uygulamalar:** TV'de yüklü uygulamalar tek ekranda, son kullandığın başta.
- **Canlı TV, filmler, diziler:** Kendi IPTV listeni (Xtream hesabı ya da M3U adresi) açar. Program rehberi, izlerken kanal paneli, kaldığın yerden devam, sıradaki bölüme geçiş, altyazı ve ses dili seçimi var.
- **Telefon sayfası:** TV'deki karekodu okut; telefondan link gönder, film seç, TV'yi kumanda et, IPTV bilgini rahatça yaz. Telefona uygulama kurulmaz.
- **Home tuşu:** Samsung ekranı yerine NvzTV'ye döner. İstemezsen Ayarlar'dan kapatılır.
- **Hava durumu:** Arka plandaki gökyüzü saate ve havaya göre değişir.
- **Nevzat:** Saatin yanında oturur, seçtiğin kutuya bakar. Üzerinde durursan tam ekran bekleme ekranı olur.

| | |
|---|---|
| ![Canlı TV](docs/canli-tv.jpg) | ![Bekleme ekranı](docs/nevzat.jpg) |

Ekran görüntüleri bilgisayardaki deneme ortamından; kanallar uydurmadır.

> **NvzTV'nin içinde kanal, film ya da liste yoktur ve verilmez.** Yalnızca senin eklediğin listeyi oynatır. İzleme hakkın olan bir liste kullanmak senin sorumluluğundur.

## Hangi TV'lerde çalışır

Şimdiye kadar yalnızca **2022 model bir Q70B'de (Tizen 6.5)** denendi. Paket Tizen 5.0 ve üstünü kabul eder, ama öteki sürümlerde denenmedi. Başka bir modelde denersen sonucu [Issues](../../issues) bölümüne yazman çok işe yarar.

## Kurulum

Samsung mağazasında yok; TV'nin geliştirici moduyla yüklenir.

1. **TV'de geliştirici modunu aç.** Bilgisayarının ağ adresini TV'ye yazman ve TV'yi yeniden başlatman gerekir. Adımlar: [Apps2Samsung yardım sayfası](https://github.com/Apps2Samsung/Apps2Samsung/wiki/FAQ#-how-to-enable-developer-mode-on-your-tv).
2. **Paketi oluştur.** [Node.js](https://nodejs.org) 22.2 ya da üstü yeterli, başka bir şey kurulmaz:

   ```
   git clone https://github.com/YigitKa/NvzTV.git
   cd NvzTV
   npm run build
   ```

   `dist/NvzTV.wgt` oluşur.
3. **TV'ye yükle.** [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) paketi TV'n için imzalar ve kurar. Programda kendi `.wgt` dosyanı seçebilir ya da komut satırını kullanabilirsin:

   ```
   apps2samsung-cli install dist/NvzTV.wgt --tv 192.168.1.50 --tizen-cert public
   ```

   `192.168.1.50` yerine kendi TV'nin adresini yaz.
4. **Listeni ekle.** NvzTV'de Canlı TV sekmesini aç, karekodu telefonla okut, bilgilerini telefonda yaz.

**Sertifikanı sakla.** Güncelleme aynı sertifikayla imzalanmalı. Kaybolursa uygulamayı kaldırıp yeniden kurman gerekir, kayıtlı IPTV bilgin ve izleme geçmişin silinir.

## Kendine göre ayarla

- **Şehir:** Hava durumu Ankara'ya ayarlı. [`tv/js/weather.js`](tv/js/weather.js) dosyasının başındaki `PLACE` satırına kendi şehrinin adını ve koordinatlarını yaz, paketi yeniden oluştur. Türkiye dışındaysan aynı dosyadaki `Europe%2FIstanbul` ve `+03:00` değerlerini de değiştir.
- **Logolar:** Uygulamaların logosu TV'nin kendisinden gelir. Xbox ile Exxen, Tabii, Gain, MUBI, TV+, beIN Connect, IMDb gibi platform klasörlerinin logoları başkalarına ait olduğu için burada yok; yerlerinde ad yazar. Kendi kullanımın için `tv/logo/` klasörüne kare JPG koyabilirsin: `xbox.jpg`, `exxen.jpg`, `tabii.jpg`, `gain.jpg`, `mubi.jpg`, `tvplus.jpg`, `bein.jpg`, `imdb.jpg`, `reel.jpg`.

## Gizlilik

- IPTV bilgin ve izleme geçmişin yalnızca TV'de durur. NvzTV'nin bir sunucusu, hesabı ya da kullanım takibi yok.
- Telefon sayfasını TV'nin kendisi, ev ağında 8787 numaralı kapıdan sunar; karekoddaki anahtar olmadan komut kabul etmez. Bağlantı şifresizdir (HTTP): güvenmediğin bir ağda kullanma, bu kapıyı internete açma.
- İnternetten aldıkları: hava durumu [Open-Meteo](https://open-meteo.com), yeni bölümler [TVmaze](https://www.tvmaze.com), kanal logoları [tv-logo/tv-logos](https://github.com/tv-logo/tv-logos) (jsDelivr üzerinden), video başlıkları ve görselleri YouTube.

## Geliştirme

TV olmadan bilgisayarda çalışır:

```
npm run dev
```

- TV ekranı: http://localhost:8787/tv/ (ok tuşları, Enter, Esc)
- Telefon sayfası: komutun yazdığı adres
- Deneme listesi: sunucu `http://localhost:8787/fake`, kullanıcı `test`, şifre `gizli&1`

```
npm test
```

| Klasör | İçinde ne var |
|---|---|
| `tv/` | TV uygulaması; çerçeve ya da derleyici yok, düz JavaScript |
| `tv/service/` | TV'de arka planda çalışan servis: telefon sayfası, Home tuşu, TV komutları |
| `phone/` | Telefon sayfası |
| `dev/` | Deneme sunucusu, TV'ye yükleme ve TV'de hız ölçme araçları |
| `dev/nevzat/` | Nevzat'ın Blender modeli ve onu üreten betikler |
| `test/` | Testler |

TV'de hız ölçmek için: `TV=192.168.1.50 bash dev/tv/baglan.sh`, sonra `node dev/tv/titre.js <betik.js>`. TV, bilgisayardan çok daha yavaştır. Görsel bir değişikliği TV'de ölçmeden bitmiş sayma.

## Lisans

Kod ve Nevzat çizimleri [MIT](LICENSE) lisanslıdır. Pakettekilerden [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) yazı tipi SIL OFL 1.1, [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) MIT lisanslıdır.

NvzTV; Samsung, Microsoft, Netflix, YouTube ya da adı geçen başka bir şirketle bağlantılı değildir. Adlar ve logolar sahiplerine aittir, yalnızca ilgili uygulamayı göstermek için kullanılır.
