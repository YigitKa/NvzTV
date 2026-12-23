# NvzTV

**Samsung TV'ler için ana ekran ve IPTV oynatıcı. Bilgisayarını evin en iyi kumandasına çeviren bir web sayfasıyla birlikte gelir.**

[English](README.md) &nbsp; [Web arayüzü](#web-arayüzü) &nbsp; [Kurulum](#kurulum) &nbsp; [Gizlilik](#gizlilik) &nbsp; [Kendi Tizen uygulaman](#kendi-tizen-tv-uygulamanı-mı-yazıyorsun)

[![Canlı demo](https://img.shields.io/badge/▶%20demo-canl%C4%B1-2ea44f.svg)](https://yigitka.github.io/NvzTV/) ![License: MIT](https://img.shields.io/badge/license-MIT-green.svg) ![Platform: Samsung Tizen](https://img.shields.io/badge/platform-Samsung%20Tizen-1428A0.svg) ![Built with plain JavaScript](https://img.shields.io/badge/built%20with-plain%20JavaScript-f7df1e.svg) ![Runtime deps: none](https://img.shields.io/badge/runtime%20deps-none-brightgreen.svg)

![Ana ekrandan birkaç tuşla filme](docs/gezinti.webp)

Uygulamaların, kendi IPTV listen, hava durumu ve oyun konsolun tek ekranda, kumandanın ok tuşlarına göre yapılmış hâlde durur. TV'nin adresini bilgisayarda açınca aynı arşiv gerçek filtrelerle ve fareyle karşına gelir. Telefonda ise klavye, dokunmatik alan ve film seçici olur.

**Tizen kullanan Samsung televizyonlar** için sıradan bir uygulamadır ve düz JavaScript ile yazılmıştır: çerçeve, sunucu, hesap ve kullanım takibi yok. Türkçe ve İngilizce hazır gelir, yeni bir dil tek bir JSON dosyasıdır.

### [▶ Canlı demoyu dene](https://yigitka.github.io/NvzTV/)

Tüm TV ekranı tarayıcında örnek uygulamalar, kanallar ve filmlerle çalışır. Ok tuşlarını, Enter'ı ve Esc'yi kullan. GitHub linkleri aynı sekmede açar: bu sayfa açık kalsın istersen Ctrl'ye (Mac'te ⌘) basarak tıkla. Aşağıdaki web arayüzü gerçek bir TV ister, demoda yoktur.

> **NvzTV'nin içinde kanal, film ya da liste yoktur ve verilmez.** Yalnızca senin eklediğin listeyi oynatır. İzleme hakkın olan bir liste kullanmak senin sorumluluğundur.

## Web arayüzü

TV, ev ağına bir sayfa sunar. Bilgisayarda **`http://nevzat.local:8787`** adresini aç, "Kodu TV'de göster"e bas, altı rakamı bir kez yaz; hazırsın. Bir şey kurulmaz, arada bulut yoktur.

![Bilgisayarda film listesini filtreleyip TV'de başlatmak](docs/web-filtre.webp)

**Listene istediğini sor.** Tür, yıl, puan, süre, kalite, oyuncu ya da yönetmen, konusunda geçen bir söz, eklenme tarihi, izleyip izlemediğin: hepsini birlikte kullan. Her türün yanında kaç yapım kaldığı yazar, çubuklar nerede toplandıklarını gösterir. Bir türe bir kez basınca istersin, iki kez basınca dışarıda bırakırsın. Denediğimiz listede 25.000 kayıt var; bir filtre saniyenin beşte birinde yanıt veriyor.

**Kumanda hep yanında.** Kenarda durur, tepesinde o an oynayan görünür: ileri geri sar, duraklat, altyazıyı, sesi ve ses düzeyini değiştir. Kumandaya tıklayınca klavyen de kumanda olur: oklar, Tamam için Enter, Geri için Esc ya da Backspace. Sayfaya tıklayınca klavye yine senindir.

**Ne istersen bırak.** Aramak için herhangi bir yerde yazmaya başla. Link yapıştır, TV'de açılsın. `.srt` ya da `.vtt` dosyasını sayfaya bırak, filme altyazı gelsin.

| | |
|---|---|
| ![Bilgisayarda ana sayfa](docs/web-ana.jpg) | ![Bölümleriyle bir dizi](docs/web-dizi.jpg) |
| **Ana sayfa:** uygulamaların, hava durumu, yarım kalanlar | **Dizi:** bölümü seç, TV'de başlasın |

Ağın `nevzat.local` adını bulamazsa TV'nin Telefon sayfasında yazan IP adresini kullan; iki adres ayrı ayrı, birer kez eşleştirilir. Kumanda NvzTV'nin içinde gezer, ses düzeyini her yerde değiştirir; başka uygulamaların içinde yalnızca TV izin verirse çalışır.

### Telefonda

TV'deki karekodu okut, çıkan kodu yaz; telefonun ikinci kumandan olsun.

| | | | |
|---|---|---|---|
| ![Link gönder](docs/telefon-gonder.jpg) | ![Film seç](docs/telefon-izle.jpg) | ![Kumanda ve klavye](docs/telefon-kumanda.jpg) | ![Listeni ekle](docs/telefon-ayarlar.jpg) |
| **Gönder:** link ya da arama | **İzle:** film seç | **Kumanda,** dokunmatik alan, klavye | **Ayarlar:** listeni ekle |

**Eşleştirme** her cihazda bir kez yapılır. Kod 3 dakika geçerlidir, beş yanlış denemeden sonra eşleştirme 10 dakika kilitlenir. TV'de Ayarlar → Eşleşmiş cihazlar bütün cihazları listeler; sildiğin cihazın erişimi o anda biter.

## Hep bir sonraki var

![Jenerik akarken sonraki bölüm geri sayıyor](docs/sonraki-bolum.webp)

**Sonraki bölüm kendiliğinden başlar.** Bitime on saniye kala bir kart geri sayar. Hemen geçmek için Tamam'a bas ya da jeneriği izle. Bölüm listesi, video oynarken yanında açılır. Kumandaya hiç dokunmadan yedi bölüm geçerse NvzTV hâlâ orada mısın diye sorar.

**Film kara ekranla değil, öneriyle biter.** Önce devam filmleri, sonra kendi listenden az önce izlediğine benzeyenler gelir.

![Film bitince gelen öneriler](docs/oneriler.jpg)

**Her şey bıraktığın yerden sürer.** Filmler, bölümler ve diziler kaldığın yerden devam eder, yeni bölümler işaretlenir, altyazı ve ses tercih ettiğin dilde açılır. Kendi ülkenin yapımlarında altyazı kendiliğinden açılmaz.

## Ekranın geri kalanı

| | |
|---|---|
| ![Ana ekran](docs/ana-ekran.jpg) | ![Canlı TV](docs/canli-tv.jpg) |
| **Ana ekran.** Uygulamaların kendi simgeleriyle durur, son kullandığın başta gelir. Gökyüzü şehrindeki saate ve havaya göre değişir. | **Canlı TV.** Tam ekran yayının üstünde program rehberi, izlerken açılan kanal paneli, logolar ve favoriler. |

- **Uygulamalar:** Liste ve simgeler TV'nden gelir, ayar gerekmez. Kutularda, yüklü platformların yeni bölümleri görünür.
- **Arama:** Yazdıkça film, dizi ve kanal bulur; filmin öteki dildeki adını da tanır.
- **Altyazı:** Videonun içindekiler, Samsung oynatıcısının göstermediği MP4 altyazıları dahil; ya da telefondan veya bilgisayardan gönderdiğin dosya.
- **HDMI cihazları:** Konsolun ya da kutun kendi kutusunu alır. Ad verirsen logosu aranır.
- **Home tuşu:** Samsung ekranı yerine NvzTV'ye döner. İstemezsen kapatılır.
- **Uyku zamanlayıcısı, kapatma ve yeniden başlatma** koltuktan kalkmadan; uygulamaların kendi kumanda bağlantısını kullanmasına izin veren TV'lerde. Denediğimiz 2022 model izin vermiyor ([ayrıntısı](docs/tizen-notes.md#background-service)).

### Nevzat

![Ekran koruyucu Nevzat](docs/nevzat.webp)

Saatin yanındaki kedi. Seçtiğin kutuya bakar, sen bir şey yapmayınca sıkılır, üzerinde durursan ekran koruyucu olur. Gece uyuklar.

<sub>TV ekran görüntüsü almaya izin vermiyor; bu görüntüler bilgisayarda, gerçek bir TV'nin uygulama simgeleri ve uydurma bir listeyle hazırlandı. *Kuzey Feneri* filmi ve *Son Vagon* dizisi de ne yazık ki uydurma. Öteki afişler [TVmaze](https://www.tvmaze.com)'den.</sub>

## Sana göre mi?

| Şunu istiyorsan uygun | Şunu arıyorsan değil |
|---|---|
| Samsung TV'de son kullandığın uygulamanın başta durduğu sade bir ana ekran | LG webOS, Android TV, Fire TV ya da Roku |
| Tizen'de program rehberi, dizi, kaldığın yerden devam ve altyazı destekli bir IPTV oynatıcı | Samsung mağazasından inen bir uygulama: bu, geliştirici moduyla kurulur |
| Bilgisayardan ya da telefondan seçmek, yazmak ve TV'yi yönetmek | Plex, Jellyfin ya da Emby istemcisi: [jellyfin-tizen](https://github.com/jellyfin/jellyfin-tizen) ya da kendi uygulamaları |
| Kendi Tizen TV uygulamanı yazarken bakacağın çalışan bir örnek | TV'nin sistem yazılımını değiştirmek: NvzTV sıradan bir uygulamadır |

**Şimdiye kadar tek bir TV'de denendi: 2022 model QLED Q70B, Tizen 6.5.** Paket Tizen 5.0 ve üstünü kabul eder, ama öteki sürümlerde denenmedi. Başka bir modelde denersen, çalışsa da çalışmasa da sonucu [Issues](../../issues) bölümüne yaz.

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

Elle uğraşmak istemiyor musun? Kod asistanına **[docs/ai-setup.tr.md](docs/ai-setup.tr.md)** içindeki hazır promptu ver. Projeyi okur, paketi derler, kurar; listeni, hava durumunu ve HDMI girişlerini seninle birlikte ayarlar, kumanda gereken birkaç adımı sana bırakır.

**Sertifikanı sakla.** Güncelleme aynı sertifikayla imzalanmalı. Kaybolursa önce uygulamayı kaldırman gerekir; IPTV bilgin ve izleme geçmişin silinir.

**1.6 ya da öncesinden güncelliyorsan** bağlı telefonlar kendiliğinden geçer. Listede bir de Eski karekod linki satırı olur: o linki bilen biri hâlâ kodsuz bağlanabilir. Bütün telefonların geçince satırı sil. Herhangi bir cihazı silince de kapanır.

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

Web arayüzü TV'nin 8787 numaralı kapısından açılır ve yalnızca TV ekranındaki kodla eşleşmiş cihazlardan komut kabul eder. Her cihazın kendi anahtarı vardır; TV anahtarın yalnızca özetini saklar ve cihazı Ayarlar'dan sildiğinde anahtar işe yaramaz olur. Bağlantı şifresizdir (HTTP): güvenmediğin bir ağda kullanma, kapıyı internete açma.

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
| Telefon ya da bilgisayardan kumanda tuşları, TV'yi kapatmak | [`tv/service/index.js`](tv/service/index.js) içinde `/api/key` ve `Remote` |
| On binlerce yapımı, her seçeneğin yanında sayısıyla süzmek | [`tv/js/source.js`](tv/js/source.js) içinde `query` |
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
- Web arayüzü: http://localhost:8787/ (dar pencerede telefon sayfası gelir). TV ekranını başka bir sekmede açık tut: eşleştirme kodu orada çıkar.
- Deneme listesi: sunucu `http://localhost:8787/fake`, kullanıcı `test`, şifre `gizli&1`

| Klasör | İçinde ne var |
|---|---|
| `tv/` | TV uygulaması, olduğu gibi yüklenir |
| `tv/service/` | TV'de arka planda çalışan servis. Node 4'te çalışmak zorunda |
| `phone/`, `tv/web/` | Web arayüzü: sayfanın kendisi ve bilgisayardaki görünümü |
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

- [AeroTizen](https://github.com/helalaou/AeroTizen): Samsung TV'ler için kendi kurulum aracı ve birçok modele ait uyumluluk tablosu olan bir ana ekran. Yalnızca ana ekran istiyorsan ona bak; NvzTV'de IPTV oynatıcı ve web arayüzü de var.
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

Kod ve Nevzat çizimleri: [MIT](LICENSE). Pakettekiler: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) yazı tipi (SIL OFL 1.1) ve [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). Yer adları [GeoNames](https://www.geonames.org) kaynaklıdır (CC BY 4.0). Dizi bilgileri [TVmaze](https://www.tvmaze.com)'den gelir (CC BY-SA 4.0); görüntülerdeki afişler sahiplerine aittir.

NvzTV; Samsung, Netflix, YouTube, Apple ya da burada adı geçen başka bir şirketle bağlantılı değildir. Adlar ve logolar sahiplerine aittir, yalnızca ilgili uygulamayı göstermek için kullanılır.
