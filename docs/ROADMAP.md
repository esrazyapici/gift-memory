# Gift Memory — Yol Haritası ve Mimari

> Son güncelleme: 20 Aralık 2026. Durum işaretleri: ✅ tamamlandı · 🟡 kısmen / demo modda · ⬜ başlanmadı · 🔒 kullanıcı müdahalesi gerekiyor

## 1. Mevcut durum analizi (başlangıç)

- **Teknoloji:** Expo SDK 58, React Native 0.88, React 19.3, Expo Router (dosya tabanlı rota, `src/app/`), TypeScript strict, React Compiler açık.
- **Başlangıç kodu:** Expo'nun hazır şablonu (Home/Explore sekmeleri). Backend, veri modeli, kimlik doğrulama, test altyapısı yoktu.
- **Eklenen ilk iş:** Premium karşılama ekranı, TR/EN dil sistemi, marka paleti.

## 2. Mimari kararlar

| Konu | Karar | Gerekçe |
|---|---|---|
| Backend | **Supabase** (Postgres + Auth + Row Level Security + Edge Functions + Storage) | Expo'nun resmi kılavuzu var; tek hizmetle auth, veritabanı, dosya, sunucu fonksiyonu; RLS ile kullanıcı verisi veritabanı seviyesinde izole. AB bölgesi seçilerek KVKK/GDPR uyumu kolaylaşır. |
| Oturum saklama | `expo-sqlite/localStorage` (native), tarayıcı `localStorage` (web) | Expo SDK 58 Supabase kılavuzunun önerisi. |
| Rota koruması | `Stack.Protected` (SDK 58) | Oturum yoksa uygulama ekranlarına erişim yok. |
| Veri erişimi | Depo (repository) arayüzü + iki uygulama: **Supabase** ve **Demo (yerel)** | Supabase anahtarları gelmeden önce de uygulama çalışıp test edilebilir; anahtarlar gelince kod değişmeden gerçek backend'e geçer. |
| Yapay zekâ | Supabase Edge Function üzerinden LLM çağrısı (anahtar sunucuda) | API anahtarı asla istemciye gömülmez; kullanım sınırı ve premium kontrolü sunucuda yapılır. |
| Abonelik | RevenueCat (App Store / Google Play / Stripe web) | Üç platformda tek abonelik durumu; mağaza kurallarına uygun. |
| Bildirimler | `expo-notifications` (yerel + push) | Doğum günü ve akıllı hatırlatmalar. |
| Çoklu dil | Kendi hafif i18n katmanımız (`src/i18n`) | TR/EN; ileride yeni dil eklemek tek dosya. |

### Demo modu

`EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` tanımlı değilse uygulama **Demo modunda** çalışır:
- Veriler yalnızca o cihazda/tarayıcıda saklanır, sunucuya gitmez.
- **Şifre saklanmaz ve doğrulanmaz** — demo hesabı yalnızca bir yerel profildir. Ekranda "Demo modu" etiketi görünür.
- Bu mod yalnızca geliştirme ve deneme içindir; yayın sürümünde Supabase zorunludur.

## 3. Veri modeli (Supabase — `supabase/migrations/`)

`profiles` (kullanıcı; saat dilimi, bildirim saati, varsayılan hatırlatmalar) · `people` (kişi profilleri; `interests text[]` çoklu seçim) · `memories` · `liked_items` (hediye fikirleri / beğenilen ürünler) · `gift_lists` + `gift_list_items` · `gifts_given` · `occasions` (kişi başına sınırsız özel gün: tür, ad, tarih, açıklama, tekrar, hatırlatma günleri) · `notifications` (uygulama içi bildirimler) · `notification_log` (tekrarsızlık kaydı) · `push_tokens` (iOS/Android) · `web_push_subscriptions` · `subscriptions` (sunucu tarafından yazılır).
Her tabloda `user_id` ve **yalnızca sahibine** okuma/yazma izni veren RLS politikaları vardır. Alt kayıtlar `(person_id, user_id)` bileşik yabancı anahtarıyla kişinin sahibine bağlanır.

### Hatırlatma akışı (uygulama kapalıyken)
`pg_cron` (her 15 dk) → Edge Function `send-reminders` (secret key ile) → `claim_due_reminders()`: kullanıcının saat diliminde bildirim saati geçmiş ve `bugün + N gün` bir özel güne denk gelen hatırlatmaları bulur, `notification_log` birincil anahtarı (özel gün, tarih, kaç gün kala) sayesinde **her hatırlatmayı yalnızca bir kez** üretir → uygulama içi bildirim + Expo Push (iOS/Android) + Web Push (VAPID). Geçersiz cihaz kayıtları otomatik silinir.
Tekrar kuralları: yıllık (29 Şubat artık olmayan yılda 28 Şubat'ta), aylık (ay sonuna kırpılır), bir kez.

### Testler
`npm test` (birim: tarih/tekrar kuralları, öneriler, ilgi alanları, bildirim metinleri) · `npm run test:db` (bellekte gerçek Postgres/PGlite: RLS, kullanıcılar arası izolasyon, tekrarsız hatırlatma, kısıtlar — 63 test).

## 4. Aşamalar

### Aşama 0 — Temel ✅
- ✅ Karşılama ekranı, TR/EN, marka tasarımı
- ✅ Yol haritası ve mimari
- ✅ Test altyapısı (jest-expo) ve doğrulama birim testleri

### Aşama 1 — MVP çekirdeği
- 🟡 Kayıt / giriş / çıkış (ekranlar ve doğrulama hazır; gerçek hesaplar Supabase bağlanınca 🔒)
- 🟡 Kişi profilleri: listele, ekle, düzenle, sil (demo modda çalışıyor; Supabase deposu yazıldı, canlı test 🔒)
- ✅ Veritabanı şeması ve RLS politikaları (SQL hazır; uygulanması 🔒)
- ✅ Dil tercihini kalıcı saklama (cihaz dili algılama dahil)
- ⬜ Şifremi unuttum akışı (Supabase gerekli)

### Aşama 2 — Hafıza ve hediyeler (demo modunda uçtan uca test edildi; canlı Supabase 🔒)
- ✅ Kişiye bağlı anılar/notlar: tarihli, ekle/düzenle/sil, kişi sayfasında son 3 + tümü
- 🟡 Hediye fikirleri: kişiye bağlı ekle/kaldır, isteğe bağlı bağlantı (fiyat/görsel ⬜)
- ✅ Verilen hediye geçmişi: tarih, özel gün bağlantısı, fiyat + para birimi (TRY/USD/EUR/GBP), 1–5 puan, tepki notu
- ✅ Hediye listeleri: kişiye bağlı veya genel, bütçe ve aşım uyarısı, ürün ekle/kaldır, alındı işareti, "verildi olarak kaydet" ile geçmişe aktarım (aynı ürün iki kez kaydedilemez)
- ✅ Daha önce verilen hediyeler öneri listesinde tekrar çıkmaz (TR/EN karşılıkları dahil)
- Silme kuralları: kişi silinince anı ve hediye geçmişi silinir, listeleri "Genel"e düşer; liste/ürün veya özel gün silinince hediye kaydı korunur

### Aşama 3 — Zaman ve hatırlatma
- ✅ Kişi başına sınırsız özel gün (doğum günü, tanışma, evlilik yıl dönümü, mezuniyet, ilk buluşma, özel) — ekle/düzenle/sil; demo modda uçtan uca test edildi
- ✅ İlgi alanları çoklu seçim (17 hazır kategori + özel ilgi alanı)
- ✅ Hatırlatma tercihleri (özel gün başına 30/14/7/3/1 gün önce, gününde; varsayılan 7/3/1/gün) ve bildirim saati
- ✅ Uygulama içi bildirimler (okundu işaretleme); demo modda yerel üretim
- 🟡 Sunucu tarafı zamanlayıcı + Edge Function (SQL test edildi; pg_cron ve canlı çalışma 🔒 Supabase)
- 🟡 iOS/Android push (kod hazır; 🔒 EAS projectId, development build, Apple/Google hesapları)
- 🟡 Web Push (kod + service worker hazır; 🔒 VAPID anahtarları + Supabase)
- ✅ Yaklaşan özel gün ↔ hediye önerisi (7 gün kala; kayıtlı fikirler + ilgi alanları + özel gün türü, kurala dayalı)

### Aşama 4 — Yapay zekâ
- ⬜ Edge Function: kişi profili + notlar + bütçe → hediye önerileri
- ⬜ Kullanım kotası (ücretsiz / premium) — 🔒 LLM API anahtarı

### Aşama 5 — Premium abonelik
- ⬜ Ücretsiz/premium sınırları (ör. ücretsiz: 5 kişi, ayda 3 AI önerisi)
- ⬜ RevenueCat entegrasyonu — 🔒 mağaza hesapları ve ödeme ayarları

### Aşama 6 — Yayına hazırlık
- ⬜ Otomatik testler (birim + uçtan uca), hata izleme
- ⬜ Gizlilik politikası, kullanım şartları, hesap silme (Apple zorunluluğu), veri dışa aktarma (GDPR)
- ⬜ Uygulama ikonu, açılış ekranı, mağaza görselleri
- ⬜ EAS Build/Submit — 🔒 Expo, Apple, Google hesapları ve yayın onayı

## 5. Kullanıcıdan gerekecekler (🔒)

1. **Supabase projesi** (ücretsiz plan yeterli, AB bölgesi önerilir): Project URL ve *publishable* anahtar. Gizli (secret/service role) anahtarı veya veritabanı şifresini istemci tarafına koymuyoruz.
2. **Hatırlatmalar için**: Supabase Vault'a `project_url` ve `secret_key`; Edge Function sırları `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`; istemcide `EXPO_PUBLIC_VAPID_PUBLIC_KEY`; EAS `projectId` (iOS/Android push için).
3. Daha sonra: LLM sağlayıcı API anahtarı (sunucu tarafında saklanacak), Apple Developer ve Google Play hesapları, RevenueCat hesabı, Expo hesabı.

## 6. Güvenlik ve gizlilik ilkeleri

- Tüm tablolarda RLS; istemci yalnızca publishable anahtarı bilir.
- Gizli anahtarlar yalnızca Edge Function ortam değişkenlerinde.
- `.env*.local` git'e girmez.
- Kişi profillerindeki kişisel veriler (doğum tarihi, notlar) yalnızca sahibine görünür; analitiğe gönderilmez.
- Hesap silme tüm ilişkili verileri siler (`on delete cascade`).
