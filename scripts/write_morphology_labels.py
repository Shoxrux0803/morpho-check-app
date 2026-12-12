"""Keep report and UI morphology names identical in every supported language."""
import json
from pathlib import Path

LABELS = {
    "uz": ["Segmentar uzunlik–yog‘siz massa muvofiqligi indeksi (SUYOMI)", "Segmentar morfologiya–massa mutanosibligi indeksi (SMMI)", "Past", "Markaziy oraliq", "Yuqori", "Hisoblanmadi", "Tadqiqot referensi; muallif tasdig‘i kutilmoqda. Klinik tashxis yoki xavf bali emas."],
    "uz-Cyrl": ["Сегментар узунлик–ёғсиз масса мувофиқлиги индекси (СУЁМИ)", "Сегментар морфология–масса мутаносиблиги индекси (СММИ)", "Паст", "Марказий оралиқ", "Юқори", "Ҳисобланмади", "Тадқиқот референси; муаллиф тасдиғи кутилмоқда. Клиник ташхис ёки хавф бали эмас."],
    "ru": ["Индекс соответствия сегментарных длин и безжировой массы (SUYOMI)", "Индекс пропорциональности сегментарной морфологии и массы (SMMI)", "Ниже", "Центральный интервал", "Выше", "Недоступно", "Исследовательский референс; ожидается утверждение автора. Не диагноз и не оценка риска."],
    "en": ["Segmental length–fat-free mass concordance index (SUYOMI)", "Segmental morphology–mass proportionality index (SMMI)", "Below", "Central interval", "Above", "Unavailable", "Research reference pending author release. Not a clinical diagnosis or risk score."],
    "kz": ["Сегменттік ұзындық–майсыз масса сәйкестігі индексі (SUYOMI)", "Сегменттік морфология–масса пропорционалдық индексі (SMMI)", "Төмен", "Орталық аралық", "Жоғары", "Қолжетімсіз", "Зерттеу референсі; автордың бекітуі күтілуде. Клиникалық диагноз немесе қауіп балы емес."],
    "ky": ["Сегменттик узундук–майсыз масса шайкештик индекси (SUYOMI)", "Сегменттик морфология–масса пропорциялуулук индекси (SMMI)", "Төмөн", "Борбордук аралык", "Жогору", "Жеткиликсиз", "Изилдөө референси; автордун бекитүүсү күтүлүүдө. Клиникалык диагноз же тобокелдик упайы эмес."],
    "tg": ["Индекси мувофиқати дарозии сегментӣ ва массаи беравған (SUYOMI)", "Индекси мутаносибии морфология ва массаи сегментӣ (SMMI)", "Паст", "Фосилаи марказӣ", "Баланд", "Дастнорас", "Референси тадқиқотӣ; тасдиқи муаллиф интизор аст. Ташхиси клиникӣ ё баҳодиҳии хатар нест."],
    "tm": ["Segment uzynlygy–ýagsyz massa laýyklyk indeksi (SUYOMI)", "Segment morfologiýa–massa deňölçeglilik indeksi (SMMI)", "Pes", "Merkezi aralyk", "Ýokary", "Elýeterli däl", "Barlag referensi; awtoryň tassyklamagyna garaşylýar. Kliniki diagnoz ýa-da töwekgelçilik baly däl."],
    "tr": ["Segmental uzunluk–yağsız kütle uyum indeksi (SUYOMI)", "Segmental morfoloji–kütle orantılılık indeksi (SMMI)", "Altında", "Merkezi aralık", "Üstünde", "Kullanılamıyor", "Araştırma referansı; yazar onayı bekleniyor. Klinik tanı veya risk puanı değildir."],
}

if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    labels = {lang: dict(zip(("suyomi", "smmi", "below", "within", "above", "unavailable", "note"), values, strict=True)) for lang, values in LABELS.items()}
    labels["kg"] = labels["ky"]
    for path in (root / "src/data/morphologyLabels.json", root / "morphocheck_backend/data/morphology_labels.json"):
        path.write_text(json.dumps(labels, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
