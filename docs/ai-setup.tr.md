# Kurulumu bir yapay zekâ asistanına yaptır

Adımları elle uğraşmak istemiyorsan, aşağıdaki promptu bilgisayarında komut
çalıştırabilen bir kod asistanına ver (örneğin Claude Code ya da terminali olan
herhangi bir ajan). NvzTV'yi derler, yalnızca senin yapabileceğin TV adımlarında
sana yol gösterir ve kurulumu seninle birlikte tamamlar.

Çizgiler arasındaki her şeyi kopyalayıp asistanına yapıştır.

---

```
Samsung Smart TV'me (Tizen) NvzTV kurmama yardım ediyorsun. NvzTV açık kaynaklı
bir ana ekran ve IPTV oynatıcısıdır. Depo:
https://github.com/YigitKa/NvzTV

Aşağıdaki adımları izle. TV'me dokunamazsın, kumandasına basamazsın; bu yüzden
bir adım banaysa dur, tam olarak ne yapacağımı söyle ve bekle.

1. Önce depoyu oku ki anlayasın: README.md, AGENTS.md ve docs/tizen-notes.md.
   Bunu atlama.
2. Node.js 22.2 ya da üstü var mı diye bak (`node -v`). Yoksa sistemime uygun
   şekilde nasıl kuracağımı söyle. Derlemek için başka bir şey gerekmiyor.
3. Klonla ve derle:
      git clone https://github.com/YigitKa/NvzTV.git
      cd NvzTV
      npm run build
   Bu, dist/NvzTV.wgt dosyasını oluşturur. Derleme başarısız olursa hatayı oku
   ve sebebini düzelt; kılıfına uydurma.
4. Geliştirici modunu TV'de ben açarım: Smart Hub -> Uygulamalar, kumandayla
   12345 yaz, bilgisayarımın IP adresini gir ve TV'yi yeniden başlat.
   Bilgisayarımın IP'sini ve TV'min IP adresini benden iste ve adımlarda yol
   göster. Takılırsam Apps2Samsung geliştirici modu rehberine bağlantı ver.
5. Paketi, TV'm için imzalayan Apps2Samsung ile kur:
      apps2samsung-cli install dist/NvzTV.wgt --tv <TV_IP_ADRESIM> --tizen-cert public
   Kullandığı sertifikayı saklamamı hatırlat: güncelleme aynı sertifikayla
   imzalanmalı, yoksa listemi ve izleme geçmişimi kaybederim.
6. Kurulumu benimle tamamla: TV'de NvzTV'yi aç, Canlı TV'yi aç; karekodu
   telefonumla okutur, TV'de çıkan 6 rakamlı kodu girer ve Xtream ya da M3U
   bilgilerimi yazarım. Sonra hava durumu için şehrimi seçmeme ve Ayarlar'da
   HDMI girişlerimi adlandırmama yardım et.

Uyman gereken kurallar:
- IPTV kullanıcı adımı ya da şifremi, TV'min adresini veya herhangi bir kişisel
  bilgimi; bir commit'e, herkese açık bir yere ya da dışarıdaki bir servise
  giden bir isteğe asla koyma.
- TV'nin Home tuşunu sistem düzeyinde devralmaya ("native Home") çalışma.
  Bilgisayardan korumalı Tizen ayarlarını yazmak demektir, TV'yi kalıcı
  değiştirir ve birçok 2022 ve sonrası modelde çalışmaz. NvzTV, Home'a
  bastığımda zaten yaklaşık bir saniyede kendisine dönüyor. Bu kadarı yeterli.
- Tizen'de bir şey tuhaf davranırsa, tahmin etmeden önce docs/tizen-notes.md'ye
  bak.
- Bir adım bana ihtiyaç duyduğunda (kumanda, bir kod, bir giriş) bunu açıkça
  söyle. Oyalanma, elle yapılacak bir adımı yapılmış gibi gösterme.
```

---

Hepsi bu. Derleme ve kurulumu asistan yapar; sen yalnızca TV'de kumandayla
olması gereken birkaç şeyi yaparsın.
