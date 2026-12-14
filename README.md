# KinoQuest

O‘zbekcha kino va multfilm katalogi. Har bir film ostida qisqa ta’rif, chiqish sanasi va qayerda tomosha qilishni tekshirish uchun TMDB / JustWatch havolasi bor. Mavjud platformalar mamlakatga qarab farq qiladi.

O‘yin studiyasida film asosida viktorina savollarini yaratish, tahrirlash, qo‘shish, o‘ynash va so‘nggi viktorinani shu brauzerda saqlash mumkin.

## Kompyuterda ishga tushirish

Python o‘rnatilgan bo‘lsa, loyiha papkasida quyidagi buyruqni bajaring.

```sh
python3 -m http.server 3000 --directory site
```

Brauzerda <http://localhost:3000> manzilini oching. Fayllarni yuklab olganingizda `site/index.html` sahifasini bevosita ochish ham mumkin.

## GitHub Pages’ga joylash

1. GitHub’da bo‘sh repozitoriy yarating. Loyiha fayllarini, shu jumladan yashirin `.github` papkasini ham `main` tarmog‘iga yuklang.
2. Repozitoriyda **Settings → Pages → Build and deployment → Source → GitHub Actions** ni tanlang.
3. **Actions → KinoQuest Pages → Run workflow** ni bosing. Sayt manzili workflow tayyor bo‘lganda **Deploy** natijasida ko‘rinadi.

Boshlang‘ich katalog loyiha bilan birga keladi. U tanlangan premyeralardan tuzilgan va saytda to‘plam sanasi ko‘rsatiladi.

## Katalogni avtomatik yangilash

1. [TMDB API sozlamalari](https://www.themoviedb.org/settings/api) sahifasidan **API Read Access Token** oling.
2. GitHub’da **Settings → Secrets and variables → Actions → New repository secret** orqali `TMDB_READ_TOKEN` nomli sir yarating. Qiymatiga tokenni kiriting.
3. **Actions → KinoQuest Pages → Run workflow** ni bosing. Keyingi yangilanishlar har kuni UTC bo‘yicha taxminan 05:33 da ishlaydi.

Workflow oxirgi 180 kun ichida chiqqan asarlarni TMDB’ning umumiy mashhurlik reytingidan oladi. Multfilmlar uchun alohida o‘rin ajratiladi. TMDB’da o‘zbekcha tarjima bo‘lsa, u chiqadi. Qolgan filmlarning ta’rifi inglizcha ko‘rinadi. Token brauzerga yuborilmaydi. API so‘rovi muvaffaqiyatsiz bo‘lsa, workflow yakunlanmaydi va oldingi nashr ishlashda davom etadi.

This product uses the TMDB API but is not endorsed or certified by TMDB. Watch-provider data is supplied by JustWatch through TMDB. Film details and poster images belong to their respective sources. The site banner is an original illustration.
