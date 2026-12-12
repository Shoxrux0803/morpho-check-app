# SUYOMI va SMMI integratsiyasi

Branch: `feat/morphology-two-indices`.

Faol hisoblash, natija kartochkalari, admin/research eksportlari, vaqt bo‘yicha kuzatuv va PDF/DOCX hisobotlari SUYOMI hamda SMMI modeliga o‘tkazildi. WHO HAZ/WAZ/BAZ hisoblashlari va boshqa antropometrik funksiyalar saqlandi. Ish boshlanganda mavjud bo‘lgan lokal o‘zgartirishlar saqlandi; production deploy yoki haqiqiy bolalar ma’lumotlariga migratsiya bajarilmadi.

## Hisoblash va referens

`morphocheck_backend/services/morphology_indices.py` umumiy hisoblash manbasidir:

```text
LU = upper_arm_length_cm + forearm_length_cm
LL = thigh_length_cm + calf_length_cm
Q = (LU + LL) / height_cm
FFMI = ffm_kg / (height_cm / 100)^2
RL = LL / LU
RM = (right_leg_lean_kg + left_leg_lean_kg) / (right_arm_lean_kg + left_arm_lean_kg)
band = 6 * floor(age_months / 6)
SUYOMI = [Z(Q) - Z(FFMI)] / 1.3994092429106673
SMMI = [Z(RL) - Z(RM)] / 1.4064296398524372
```

Z qiymatlari bolaning yozib olingan jinsi va olti oylik qatlamidagi mean/SD orqali olinadi. Global scale SD va empirik kvantillar 2038 ishtirokchili to‘liq reference fitga tegishli. 95 sm filtri reference fitni o‘zgartirmaydi; u faqat yangi BIA so‘rovlari uchun cheklovdir. Hudud model tanlash uchun ishlatilmaydi. Hududiy statistika reference versiyalari bo‘yicha alohida guruhlanadi.

Hisoblash va tasniflash to‘liq aniqlikda bajariladi. Ekran va hisobotlarda qiymat uch xonada ko‘rsatiladi; XLSX ichidagi son yaxlitlanmaydi, faqat number format `0.000` bo‘ladi. P10 va P90 chegaralari markaziy oraliqqa kiradi. 0–100 shkalasi, clipping, klinik risk yoki davolash tavsiyasi qo‘llanmaydi.

Referens: `JIZ2038_MASTER_SUYOMI_SMMI_candidate_v1`.

Holati: `research_candidate_pending_author_release`.

JSON SHA256: `ff26962e559f401d101a4039ead020fa7c586409f29318f310df69e2a6f9c7ea`.

MASTER source SHA256: `c62808b3bd878764abf40fa797cac3f7d4f0a0a870cc780dd1be5e00ac2205bc`.

Qo‘llab-quvvatlanadigan aniq yosh `36 <= age_months < 81`; 81 oydan boshlab ekstrapolyatsiya yo‘q. Bo‘y 95 sm dan past bo‘lsa ikkala indeks unavailable. FFM yoki segmentar lean mass yetishmasa tegishli indeks alohida unavailable qaytadi. Nol, manfiy, NaN va Infinity qiymatlari hisoblashga kirmaydi. Qo‘l panjasi, oyoq panjasi, aylanalar va trunk lean yangi formulalarga kirmaydi.

## O‘lchovlar va API

Asosiy tahlilning mavjud uzunlik maydonlari yangi formulalarga moslangan:

| Formula maydoni | Asosiy tahlil | Research |
|---|---|---|
| upper arm | `shoulder_length` | `shoulder_length` |
| forearm | `arm_elbow_length` | `forearm_length` |
| thigh | `thigh_length` | `thigh_length` |
| calf | `calf_length` | `calf_length` |

BIA kirishi asosiy API uchun `bodyComposition`, research uchun `body_composition_raw` ichida uzatiladi. Qurilma o‘lchovlari quyidagicha saqlanadi:

```json
{
  "ffm_measured_kg": 14.2,
  "segmental_lean_mass": {
    "right_arm": 0.8,
    "left_arm": 0.8,
    "right_leg": 2.7,
    "left_leg": 2.7,
    "unit": "kg"
  },
  "source": "device_measured",
  "device_model": "Device model",
  "measurement_date": "2026-12-12",
  "measurement_method": "Measurement protocol"
}
```

Qabul qilinadigan manbalar: `measured`, `device_measured`, `device_derived`, `imported_device`. Qurilma modeli, sana va usul talab qilinadi. Taxminiy yoki manbasi tasdiqlanmagan qiymatlar yangi indekslarga kiritilmaydi. FFM SMM, TBW yoki tana vaznidan hosil qilinmaydi. Offline qayta tahrirlashda aniq qiymatlar va o‘lchov manbasi saqlanadi. XLSX import shablonida shu obyekt uchun alohida JSON katak mavjud.

Asosiy javob: `analysis.indices.morphology_indices`. Research javobida: `morphology_indices`. Har birida model/reference versiya va holati, SHA256, aniq yosh, reference sex, age band, birliklar, provenance, raw LU/LL/Q/FFMI/RL/RM, ikkala indeksning qiymati, P10/P50/P90, classification, status va reason mavjud. `smmi` shu namespace ichida bo‘lib, skelet mushak massasi indeksidan ajratilgan. Eksportlarda ikkala indeks to‘liq nomi bilan beriladi.

## Saqlash, migratsiya va rollback

Yangi nullable JSON ustunlari:

- `patient_analysis.morphology_indices`;
- `research_records.body_composition_raw`;
- `research_records.morphology_indices`.

Alembic revision: `a83f17c2d901`; parent: `e72e10b2c5d1`.

```powershell
cd morphocheck_backend
python -m alembic upgrade head
```

Mavjud startup schema yordamchisi ham shu ustunlarni idempotent tarzda qo‘sha oladi. Migratsiyada eski qatorlar qayta hisoblanmaydi va overwrite qilinmaydi. Yangi natijalar o‘z versiyasi bilan snapshot sifatida saqlanadi. Oldingi snapshoti yo‘q yozuvlar `legacy_record_without_morphology_snapshot` bo‘lib qoladi; hisobot eksporti ularga yangi indeks yasamaydi. Yozuvni foydalanuvchi ataylab tahrirlasa yangi o‘lchovlardan snapshot hisoblanadi.

Eski hisoblash modeli va uning JSON fayli `services/legacy/` hamda `data/legacy/` ichida tarixiy regressiya tekshiruvlari uchun saqlandi. Eski klinik sozlamalar bazadan o‘chirilmaydi; faol ro‘yxatdan yashirilgan va yozish uchun yopilgan.

Rollback zarur bo‘lsa, avval yangi snapshot va raw BIA ustunlarini zaxiralash, keyin oldingi ilova kodiga qaytish kerak. Shundan so‘ng:

```powershell
python -m alembic downgrade e72e10b2c5d1
```

Downgrade faqat uchta yangi ustunni olib tashlaydi. Eski qator va maydonlar saqlanadi. Yangi kod startupi ishlayotgan paytda downgrade qilinmasin: startup yordamchisi yangi ustunlarni qayta qo‘shadi.

## Release cheklovi

`APP_ENV=production` yoki `prod` bo‘lsa candidate hisoblash majburan yopiladi. Docker Compose uchun standart holat ham production/disabled. Lokal tadqiqot yoki staging sinovi:

```text
APP_ENV=staging
MORPHOLOGY_REFERENCE_MODE=research_candidate
```

Production uchun muallif tasdiqlagan reference/model release kerak. MASTER va V bobidagi P10/P50/P90 farqlari hal qilinmagan; ikkala to‘plam chegaralari aralashtirilmagan. 95 sm eligibility siyosati ham muallif tasdig‘ini kutadi.

Birlamchi MASTER workbook ushbu topshiriqqa berilmagan. Shu sabab 2038 × 2 natijaning asl workbook bilan qayta solishtirilgani mustaqil tasdiqlanmaydi; taqdim etilgan candidate ichidagi matching hisoblari metadata sifatida saqlangan. Workbook mavjud bo‘lganda quyidagi skript aggregate referensni qayta quradi va har bir saqlangan indeksni uch xonada tekshiradi:

```powershell
python morphocheck_backend/scripts/build_morphology_reference.py MASTER.xlsx --out reference_rebuilt.json
```

Skript individual ishtirokchi ma’lumotlarini eksport qilmaydi.

## Tekshiruvlar

Yakuniy natija: backend `503 passed`, frontend `57 passed` (15 suite), CI build `Compiled successfully`. Ruff va `git diff --check` xatosiz yakunlandi. Deprecation warninglar test muvaffaqiyatsizligi emas.

Backend testlari vaqtinchalik SQLite bazalarida, haqiqiy ma’lumotlarga tegmasdan bajarildi. Formula va barcha 16 qatlam, signed qiymatlar, aniq yosh chegaralari, percentile chegaralari, mustaqil availability, provenance, birliklar, production gate, cache versiyasi, API saqlash, XLSX qiymat/category/version, PDF/DOCX, tarixiy yozuvlar, WHO va migratsiya/rollback qamrab olingan.

Frontendda ikkala kartochka, nol qiymati, uch xonali ko‘rinish, unavailable sababi, reference bo‘yicha hududiy guruhlash va offline BIA tiklanishi tekshirildi. Build CI rejimida bajarildi. Sintetik PDF va DOCX fayllari English, Uzbek va Russian tillarida render qilinib ko‘rildi.

Sintetik interfeys ko‘rinishi: [morphology-two-indices-synthetic.png](morphology-two-indices-synthetic.png).

Qayta tekshirish:

```powershell
cd morphocheck_backend
..\venv\Scripts\python.exe -m pytest -q
cd ..
$env:CI='true'
npm test -- --watchAll=false --runInBand
npm run build
```
