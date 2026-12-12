import labels from '../data/morphologyLabels.json';

export const morphologyText = (lang) => labels[lang] || labels.en;
export const formatMorphologyValue = (value) =>
  Number.isFinite(value) ? value.toFixed(3) : '—';

export function morphologyInfo(key, lang) {
  const text = morphologyText(lang);
  const name = key.toLowerCase();
  return {
    title: text[name],
    subtitle: '36–80 months · JIZ2038 candidate v1',
    formula:
      name === 'suyomi'
        ? 'SUYOMI = [Z(Q) − Z(FFMI)] / 1.3994092429106673'
        : 'SMMI = [Z(RL) − Z(RM)] / 1.4064296398524372',
    meaning:
      name === 'suyomi'
        ? lang === 'uz'
          ? 'Musbat: Qning standartlashtirilgan o‘rni FFMInikidan yuqori. Manfiy: aksincha. Nolga yaqin: ikki o‘rin yaqin.'
          : lang === 'ru'
            ? 'Положительное значение: стандартизированное положение Q выше FFMI. Отрицательное: наоборот. Около нуля: положения близки.'
            : 'Positive: Q has a higher standardized position than FFMI. Negative: the reverse. Near zero: similar positions.'
        : lang === 'uz'
          ? 'Musbat: RLning standartlashtirilgan o‘rni RMnikidan yuqori. Manfiy: aksincha. Nolga yaqin: ikki o‘rin yaqin.'
          : lang === 'ru'
            ? 'Положительное значение: стандартизированное положение RL выше RM. Отрицательное: наоборот. Около нуля: положения близки.'
            : 'Positive: RL has a higher standardized position than RM. Negative: the reverse. Near zero: similar positions.',
    deep: text.note,
    factors:
      name === 'suyomi'
        ? [
            'LU=upper arm+forearm (cm)',
            'LL=thigh+calf (cm)',
            'Q=(LU+LL)/H',
            'FFMI=FFM/(H/100)²',
          ]
        : [
            'RL=LL/LU',
            'RM=(right leg+left leg)/(right arm+left arm)',
            'Measured segmental lean (kg)',
          ],
    zones: [text.below, text.within, text.above],
  };
}

export function morphologyReason(reason, lang) {
  if (!reason) return '';
  const uz = {
    age_outside_reference_36_80_completed_months:
      'Referens 36 oydan 81 oygacha bo‘lgan yosh uchun mavjud.',
    missing_or_invalid_reference_sex:
      'Referens uchun jins ko‘rsatilishi kerak.',
    missing_or_invalid_height_cm: 'Bo‘yni santimetrda kiriting.',
    bia_height_below_95_cm: 'Bo‘y 95 sm dan past: BIA uchun protokol cheklovi.',
    missing_or_invalid_segment_lengths_cm:
      'Yelka, bilak, son va boldir uzunliklarini santimetrda kiriting.',
    measured_bia_source_and_device_provenance_required:
      'O‘lchangan BIA, qurilma modeli, sana va o‘lchov usuli kerak.',
    missing_or_invalid_ffm_kg:
      'Qurilmada o‘lchangan umumiy yog‘siz massa (FFM, kg) kerak.',
    missing_or_invalid_segmental_lean_kg:
      'Har ikki qo‘l va oyoqning o‘lchangan yog‘siz massasi (kg) kerak.',
    legacy_record: 'Tarixiy yozuvda yangi indeks natijasi saqlanmagan.',
  };
  const en = {
    age_outside_reference_36_80_completed_months:
      'Reference applies from 36 months up to, but excluding, 81 months.',
    missing_or_invalid_reference_sex: 'Recorded reference sex is required.',
    missing_or_invalid_height_cm: 'A valid height in cm is required.',
    bia_height_below_95_cm: 'Height below 95 cm: BIA protocol restriction.',
    missing_or_invalid_segment_lengths_cm:
      'Upper arm, forearm, thigh and calf lengths in cm are required.',
    measured_bia_source_and_device_provenance_required:
      'Measured BIA, device model, measurement date and method are required.',
    missing_or_invalid_ffm_kg:
      'Device-measured total fat-free mass (FFM, kg) is required.',
    missing_or_invalid_segmental_lean_kg:
      'Measured lean mass for both arms and both legs (kg) is required.',
    legacy_record: 'This historical record has no saved morphology indices.',
  };
  return (lang === 'uz' ? uz : en)[reason] || morphologyText(lang).unavailable;
}

export const SEGMENT_FIELDS = [
  ['right_arm', 'armRightLeanKg', 'Right arm / O‘ng qo‘l (kg)'],
  ['left_arm', 'armLeftLeanKg', 'Left arm / Chap qo‘l (kg)'],
  ['right_leg', 'legRightLeanKg', 'Right leg / O‘ng oyoq (kg)'],
  ['left_leg', 'legLeftLeanKg', 'Left leg / Chap oyoq (kg)'],
];

export function hydrateBiaFormFields(payload) {
  const raw = payload.bodyComposition || payload.body_composition_raw;
  if (!raw) return {};
  const get = (camel, snake) => raw[camel] ?? raw[snake] ?? '';
  const lean = raw.segmentalLeanMass || raw.segmental_lean_mass || {};
  return {
    ffmMeasuredKg: get('ffmMeasuredKg', 'ffm_measured_kg'),
    armRightLeanKg: lean.right_arm ?? '',
    armLeftLeanKg: lean.left_arm ?? '',
    legRightLeanKg: lean.right_leg ?? '',
    legLeftLeanKg: lean.left_leg ?? '',
    biaSource: raw.source || '',
    biaFfmSource: get('ffmSource', 'ffm_source'),
    biaSegmentalLeanSource:
      get('segmentalLeanSource', 'segmental_lean_source') || lean.source || '',
    biaDeviceModel: get('deviceModel', 'device_model'),
    biaDeviceManufacturer: get('deviceManufacturer', 'device_manufacturer'),
    biaMeasurementDate: get('measurementDate', 'measurement_date'),
    biaProtocol: get('measurementMethod', 'measurement_method'),
  };
}
