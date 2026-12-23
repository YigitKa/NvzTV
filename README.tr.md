# NvzTV: Samsung Tizen TV'ler için ana ekran ve IPTV oynatıcı

[English](README.md)

[![Canlı demo](https://img.shields.io/badge/▶%20demo-canl%C4%B1-2ea44f.svg)](https://yigitka.github.io/NvzTV/) ![License: MIT](https://img.shields.io/badge/license-MIT-green.svg) ![Platform: Samsung Tizen](https://img.shields.io/badge/platform-Samsung%20Tizen-1428A0.svg) ![Built with plain JavaScript](https://img.shields.io/badge/built%20with-plain%20JavaScript-f7df1e.svg) ![Runtime deps: none](https://img.shields.io/badge/runtime%20deps-none-brightgreen.svg)

NvzTV, **Tizen kullanan Samsung televizyonlar** için açık kaynaklı bir ana ekrandır. Yüklü uygulamaların, kendi IPTV listen (Xtream hesabı ya da M3U adresi), hava durumu ve HDMI'daki cihazların kumandaya göre yapılmış tek bir ekranda durur. Karekodu okutunca telefonun klavye, kumanda ve film seçici olur; telefona bir şey kurulmaz.

Düz JavaScript ile yazılmış bir web uygulaması ve arka planda çalışan küçük bir servistir: çerçeve, derleyici, sunucu, hesap ve kullanım takibi yok. İngilizce ve Türkçe hazır gelir, yeni bir dil tek bir JSON dosyasıdır.

**[▶ Canlı demoyu dene](https://yigitka.github.io/NvzTV/)** — tüm TV ekranı tarayıcında, örnek uygulamalar, kanallar ve filmlerle çalışır. TV, hesap ya da kurulum gerekmez. (Telefon bağlantısı gerçek bir TV ister, orada çalışmaz.)

![Ana ekran](docs/ana-ekran.jpg)

> **NvzTV'nin içinde kanal, film ya da liste yoktur ve verilmez.** Yalnızca senin eklediğin listeyi oynatır. İzleme hakkın olan bir liste kullanmak senin sorumluluğundur.

## Sana göre mi?

| Şunu istiyorsan uygun | Şunu arıyorsan değil |
|---|---|
| Samsung TV'de son kullandığın uygulamanın başta durduğu sade bir ana ekran | LG webOS, Android TV, Fire TV ya da Roku |
| Tizen'de program rehberi, dizi, kaldığın yerden devam ve altyazı destekli bir IPTV oynatıcı | Samsung mağazasından inen bir uygulama: bu, geliştirici moduyla kurulur |
| Telefondan yazı yazmak, link göndermek ve TV'yi kumanda etmek | Plex, Jellyfin ya da Emby istemcisi: [jellyfin-tizen](https://github.com/jellyfin/jellyfin-tizen) ya da kendi uygulamaları |
| Kendi Tizen TV uygulamanı yazarken bakacağın çalışan bir örnek | TV'nin sistem yazılımını değiştirmek: NvzTV sıradan bir uygulamadır |

## Neler yapar

- **Uygulamalar:** Liste ve simgeler TV'nden gelir, ayar gerekmez. Hangilerinin görüneceğini Ayarlar'dan seçersin. Kutularda, yüklü platformların yeni bölümleri görünür.
- **Canlı TV:** Tam ekran yayın üstünde program rehberi, izlerken açılan kanal paneli, kanal logoları, favoriler.
- **Filmler ve diziler:** Afişler, türler, iki dilde arama, kaldığın yerden devam, geri sayımla sonraki bölüm, yeni bölüm işareti, tercih ettiğin dilde altyazı ve ses. Kendi ülkenin yapımlarında altyazı kendiliğinden açılmaz.
- **Altyazı:** Videonun içindekiler (Samsung oynatıcısının göstermediği MP4 altyazıları dahil) ya da telefondan gönderdiğin `.srt`/`.vtt` dosyası.
- **Telefon ve bilgisayar sayfası:** Ev ağında TV'nin kendisi sunar. Link gönder, film seç, kumandayı, dokunmatik alanı ve klavyeyi kullan, IPTV bilgini yaz. Her cihaz TV'deki kodla bir kez eşleşir.
- **HDMI cihazları:** Konsolun ya da kutun kendi kutusunu alır. Ad verirsen logosu aranır.
- **Home tuşu:** Samsung ekranı yerine NvzTV'ye döner. İstemezsen kapatılır.
- **Hava durumu:** Seçtiğin şehir için. Arka plandaki gökyüzü oradaki saate ve havaya göre değişir.
- **Uyku zamanlayıcısı, kapatma ve yeniden başlatma** koltuktan kalkmadan.
- **Nevzat:** Saatin yanında oturan ve seçtiğin kutuya bakan bir kedi. Üzerinde durursan ekran koruyucu olur.

| | |
|---|---|
| ![Canlı TV](docs/canli-tv.jpg) | ![Ekran koruyucu](docs/nevzat.jpg) |

TV ekran görüntüsü almaya izin vermediği için resimler bilgisayarda, gerçek bir TV'nin uygulama simgeleriyle hazırlandı. Kanallar uydurmadır.

## Telefondan ya da bilgisayardan

TV'deki karekodu okut, ekranda çıkan 6 rakamlı kodu yaz, telefonun ikinci bir kumandaya dönüşsün — telefona hiçbir şey kurmadan. Link gönder, film seç, yazı yaz, dokunmatik alanı ve yön tuşlarını kullan, IPTV listeni ekle; hepsi tarayıcıdan.

| | | | |
|---|---|---|---|
| ![Link gönder](docs/telefon-gonder.jpg) | ![Film seç](docs/telefon-izle.jpg) | ![Kumanda ve klavye](docs/telefon-kumanda.jpg) | ![Listeni ekle](docs/telefon-ayarlar.jpg) |
| **Gönder** — link ya da arama | **İzle** — film seç | **Kumanda**, dokunmatik, klavye | **Ayarlar** — listeni ekle |

Bunlar telefon sayfasının tarayıcıda alınmış gerçek ekran görüntüleridir.

**Bilgisayarda** TV ile aynı ağdayken `http://nevzat.local:8787` adresini aç. Ağın bu adı bulamazsa TV'nin Telefon sayfasında yazan IP adresini kullan; iki adres ayrı ayrı, birer kez eşleştirilir. Karekod gerekmez: "Kodu TV'de göster"e bas, çıkan altı rakamı yaz. Geniş ekranda sayfa TV'ye benzer: filmler, diziler, kanallar ve uygulamaların raflarda durur, tıkladığın TV'de açılır. Aramak için herhangi bir yerde yazmaya başla; link yapıştır ya da altyazı dosyasını sayfaya bırak, TV'ye gitsin. Kumanda ve ayarlar yandan açılır; kumanda açıkken klavye de kumandadır: oklar, Tamam için Enter, Geri için Esc ya da Backspace.

**Eşleştirme** her cihazda bir kez yapılır. Kod 3 dakika geçerlidir, beş yanlış denemeden sonra eşleştirme 10 dakika kilitlenir. TV'nin Telefon sayfası eşleşmiş cihazları gösterir, Ayarlar → Eşleşmiş cihazlar hepsini listeler; sildiğin cihazın erişimi o anda biter.

**1.6 ya da öncesinden güncelliyorsan** bağlı telefonlar kendiliğinden geçer. Listede bir de Eski karekod linki satırı olur: o linki bilen biri hâlâ kodsuz bağlanabilir. Bütün telefonların geçince satırı sil. Herhangi bir cihazı silince de kapanır.

## Hangi TV'lerde çalışır

Şimdiye kadar **tek bir TV'de denendi: 2022 model QLED Q70B, Tizen 6.5**. Paket Tizen 5.0 ve üstünü kabul eder, ama öteki sürümlerde denenmedi. Başka bir modelde denersen, çalışsa da çalışmasa da sonucu [Issues](../../issues) bölümüne yaz.

## Kurulum

NvzTV Samsung mağazasında yok; TV'nin geliştirici moduyla kurulur.

1. **TV'de geliştirici modunu aç.** Bilgisayarının ağ adresini TV'ye yazar ve TV'yi yeniden başlatırsın. Adımlar: [Apps2Samsung yardım sayfası](https://github.com/Apps2Samsung/Apps2Samsung/wiki/FAQ#-how-to-enable-developer-mode-on-your-tv).
2. **Paketi oluştur.** [Node.js](https://nodejs.org) 22.2 ya da üstü yeterli:

   ```
   git clone https://github.com/YigitKa/NvzTV.git
   cd NvzTV
   npm run build
   ```

   `dist/NvzTV.wgt` oluşur.
3. **TV'ye kur.** [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) paketi TV'n için imzalar ve kurar. Programda `.wgt` dosyasını seç ya da kendi TV'nin adresiyle komut satırını kullan:

   ```
   apps2samsung-cli install dist/NvzTV.wgt --tv 192.168.1.50 --tizen-cert public
   ```
4. **Listeni ekle.** NvzTV'de Canlı TV'yi aç, karekodu okut, TV'de çıkan kodu gir ve bilgilerini telefonda yaz.

### Yapay zekâ asistanıyla kur

Elle uğraşmak istemiyor musun? Kod asistanına **[docs/ai-setup.tr.md](docs/ai-setup.tr.md)** içindeki hazır promptu ver. Projeyi okur, paketi derler, kurar; listeni, hava durumunu ve HDMI girişlerini seninle birlikte ayarlar — yalnızca kumanda gereken birkaç adımda durup sana bırakır.

**Sertifikanı sakla.** Güncelleme aynı sertifikayla imzalanmalı. Kaybolursa önce uygulamayı kaldırman gerekir; IPTV bilgin ve izleme geçmişin silinir.

## Gizlilik

IPTV bilgin ve izleme geçmişin TV'de durur. NvzTV'nin sunucusu, hesabı ya da kullanım takibi yok. Uygulama şu hizmetlerle doğrudan konuşur:

| Hizmet | Ne için | Ne gider |
|---|---|---|
| IPTV sağlayıcın | Kanallar, filmler, rehber | Her oynatıcıda olduğu gibi hesabın |
| [Open-Meteo](https://open-meteo.com) | Hava durumu, şehir arama | Şehir adı ve koordinatı. Şehir seçene kadar TV'nin saat diliminin şehri |
| [TVmaze](https://www.tvmaze.com) | Yeni bölümler, dizinin ülkesi | Açtığın dizilerin adı, TV'nin ülkesi |
| [Wikipedia](https://www.wikipedia.org) | Ararken filmin öteki dildeki adı | Arama yazın |
| Apple'ın mağaza araması (iTunes) | Platform klasörünün, HDMI cihazının ya da simgesiz uygulamanın logosu | O ad |
| [tv-logo/tv-logos](https://github.com/tv-logo/tv-logos), GitHub ve jsDelivr üzerinden | Kanal logoları | Hangi logoların göründüğü |
| YouTube | Gönderdiğin videoların başlığı ve resmi | Video adresi |

Bilgisayarda sayfa hava durumunu kendisi Open-Meteo'ya sorar, afişleri ve logoları da TV gibi listendeki adreslerden yükler. TV ona IPTV kullanıcı adını, şifreni ve yayın adreslerini hiç göndermez.

TV `nevzat.local` adını yalnızca ev ağında duyurur, dışarıdaki bir sunucuya sormaz.

Telefon sayfası TV'nin 8787 numaralı kapısından açılır ve yalnızca TV ekranındaki kodla eşleşmiş cihazlardan komut kabul eder. Her cihazın kendi anahtarı vardır; TV anahtarın yalnızca özetini saklar ve cihazı Ayarlar'dan sildiğinde anahtar işe yaramaz olur. Bağlantı şifresizdir (HTTP): güvenmediğin bir ağda kullanma, kapıyı internete açma.

## Kendi Tizen TV uygulamanı mı yazıyorsun?

Samsung'un belgeleri birçok şeyi deneme yanılmaya bırakıyor. Şu parçalar gerçek bir TV'de çalışıyor; tek başına okunabilir, MIT lisansıyla kullanılabilir:

| Sorun | Çözüldüğü yer |
|---|---|
| Yüklü uygulamaları almak, gerçekleri gizli sistem parçalarından ayırmak | [`tv/js/apps.js`](tv/js/apps.js) |
| Home tuşuna basılınca geri gelmek | [`tv/js/app.js`](tv/js/app.js), [`tv/service/index.js`](tv/service/index.js) içinde `HomeKey` |
| AVPlay: izler, tampon, donmalar, gelmeyen bitiş olayı | [`tv/js/player.js`](tv/js/player.js), [`tv/js/util.js`](tv/js/util.js) içinde `S.ending` |
| MP4 içindeki altyazıyı, MKV içindeki iz adlarını okumak | [`tv/js/subs.js`](tv/js/subs.js) |
| HDMI girişini uygulamanın içinde, düşmeden göstermek | [`tv/js/views.js`](tv/js/views.js) içinde `V.Plug` |
| Kumandayla gezinme ve binlerce satırlık listeler | [`tv/js/nav.js`](tv/js/nav.js) |
| Büyük Xtream ya da M3U listesini ayrı iş parçacığında okumak | [`tv/js/source.js`](tv/js/source.js) |
| TV'den telefona sayfa sunmak (Node 4) | [`tv/service/index.js`](tv/service/index.js) |
| Node 4'te, paketsiz, TV'ye ev ağında ad vermek (mDNS) | [`tv/service/mdns.js`](tv/service/mdns.js) |
| TV'ye kumanda tuşu göndermek, TV'yi kapatmak | [`tv/service/index.js`](tv/service/index.js) içinde `Remote` |
| Tizen Studio olmadan `.wgt` oluşturmak | [`build.js`](build.js) |
| TV olmadan geliştirmek | [`dev/server.js`](dev/server.js), [`dev/mock-tizen.js`](dev/mock-tizen.js) |

Ölçtüklerimiz ve TV'yi çökertenler **[Tizen notları](docs/tizen-notes.md)** sayfasında (İngilizce).

## Geliştirme

TV olmadan, bilgisayarda sahte bir TV ve uydurma bir listeyle çalışır:

```
npm run dev
npm test
```

- TV ekranı: http://localhost:8787/tv/ (ok tuşları, Enter, Esc). Dil denemek için sonuna `?dil=en` ya da `?dil=tr` ekle.
- Telefon sayfası: http://localhost:8787/. TV ekranını başka bir sekmede açık tut: eşleştirme kodu orada çıkar
- Deneme listesi: sunucu `http://localhost:8787/fake`, kullanıcı `test`, şifre `gizli&1`

| Klasör | İçinde ne var |
|---|---|
| `tv/` | TV uygulaması, olduğu gibi yüklenir |
| `tv/service/` | TV'de arka planda çalışan servis. Node 4'te çalışmak zorunda |
| `phone/` | Telefon sayfası |
| `lang/` | Diller |
| `dev/` | Deneme sunucusu, gerçek TV'ye kurma ve ölçme araçları |
| `test/` | Testler, paket gerekmez |

Kod kuralları [AGENTS.md](AGENTS.md) dosyasında; yapay zekâ araçları için yazıldı, insanlar için de geçerli. Türkçe ya da İngilizce yazabilirsin.

### Dil ekle

1. `lang/tr.json` dosyasını `lang/xx.json` olarak kopyala (`xx` iki harfli dil kodu). `name` ve `locale` değerlerini değiştir.
2. `texts` içindeki karşılıkları çevir. `{ayraçları}` olduğu gibi bırak. Anahtarda `|` işaretinden sonrası yalnızca iki anlamı ayırır.
3. `words` içine o dildeki sağlayıcıların tür ve klasör adlarını düzenli ifade olarak yaz (küçük harf, aksansız). `lands` içine resmî addan farklı yazılan ülkeleri ekle.
4. `npm run build` ve `npm test` çalıştır. Testler eksik metinleri ve bozulan ayraçları söyler.

Uygulama TV'nin menü dilini izler, dil Ayarlar'dan da seçilir. Sağdan sola yazılan diller henüz desteklenmiyor.

## Benzer projeler

- [AeroTizen](https://github.com/helalaou/AeroTizen): Samsung TV'ler için kendi kurulum aracı ve birçok modele ait uyumluluk tablosu olan bir ana ekran. Yalnızca ana ekran istiyorsan ona bak; NvzTV'de IPTV oynatıcı ve telefon sayfası da var.
- [TizenBrew](https://github.com/reisxd/TizenBrew): TV'de değiştirilmiş siteler ve küçük modüller çalıştırır.
- [jellyfin-tizen](https://github.com/jellyfin/jellyfin-tizen): Samsung TV'ler için Jellyfin istemcisi.

## Sorular

**Samsung'un ana ekranının yerini alır mı?**
Sistemde almaz. NvzTV çalışırken Home tuşu, Samsung ekranı yaklaşık yarım saniye göründükten sonra NvzTV'ye döner. TV'den açılışta kendisini başlatmasını istemez.

**Home tuşunu tamamen devralmıyor musun (native Home)?**
Bunun için bilgisayardan korumalı Tizen sistem ayarlarını yazmak gerekir; [AeroTizen](https://github.com/helalaou/AeroTizen) gibi araçların kullandığı yöntem. TV'yi kalıcı değiştirir, geri almak için yedek ister ve her modelde çalışmaz; 2022 Q70B sınıfı TV'lerde güncel yazılımla başarısız olur. NvzTV, TV'de hiçbir şeyi değiştirmeyen sıradan bir uygulama olarak kalır ve Home tuşu yaklaşık bir saniyede ona döner. Yine de native Home istiyorsan, yedek alıp geri yükleyebilen özel bir aracı kendi riskinle kullan.

**Root, TizenBrew ya da ücretli sertifika gerekir mi?**
Hayır. Geliştirici modu ve kendi TV'n için imzalanmış paket yeter.

**Netflix, Disney+ ya da YouTube oynatır mı?**
Onların kendi uygulamasını açar. Telefondan gönderdiğin YouTube linki doğrudan YouTube uygulamasında açılır.

**Hangi listeleri kabul eder?**
Xtream hesabı ve M3U adresi. M3U adresi bir Xtream hesabına aitse bunu anlar; filmler ve diziler düzenli gelir.

**Bir uygulama eksik ya da fazladan bir sistem parçası görünüyor.**
Ayarlar'daki Uygulamalar, TV'nin simgesiyle bildirdiği her şeyi listeler. Tamam tuşu gösterir ya da gizler.

**Sıcaklık Fahrenheit olur mu?**
Henüz hayır, yalnızca Celsius.

## Lisans

Kod ve Nevzat çizimleri: [MIT](LICENSE). Pakettekiler: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) yazı tipi (SIL OFL 1.1) ve [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). Yer adları [GeoNames](https://www.geonames.org) kaynaklıdır (CC BY 4.0).

NvzTV; Samsung, Netflix, YouTube, Apple ya da burada adı geçen başka bir şirketle bağlantılı değildir. Adlar ve logolar sahiplerine aittir, yalnızca ilgili uygulamayı göstermek için kullanılır.
