'use client';
/** Describes the parsers in this Preview, rather than the broader standalone ECG Opus. */
export default function EcgFormatHelp({language}:{language:string}){
 const ru=language==='ru';
 const rows=ru?[
 ['CSV · .csv','Таблица числовых значений отведений I, II, V1–V6 или всех 12. Для расчёта временных показателей нужна частота записи, например sampling_rate,500, либо равномерная колонка time_ms / time_s. Остальные четыре отведения могут быть рассчитаны из I и II.'],
 ['EDF · .edf','Цифровая запись с обозначениями отведений и частотой. Читается поддерживаемая 16-битная структура; произвольная запись Холтера не гарантируется.'],
 ['MATLAB · .mat','Поддерживаемая структура MATLAB 5. Версия 7.3/HDF5 не поддерживается.'],
 ['SCP-ECG · .scp','Вариант без сжатия проверен тестом. В коде также предусмотрена стандартная таблица сжатия 19999; для выгрузки конкретного аппарата нужна проверка образца. Частные варианты не поддерживаются.'],
 ['XML · .xml','Открытая кривая с числовыми отсчётами, например HL7 aECG. Само расширение XML не гарантирует чтение.'],
 ['DICOM · .dcm, .dicom','Файл с цифровой кривой ЭКГ (ECG Waveform), с поддерживаемыми 16-битными данными и отведениями. PDF или картинка внутри DICOM не становятся цифровым сигналом.'],
 ['PDF, JPG/JPEG, PNG, WEBP','Лист или фото ЭКГ: для визуального разбора. Это не исходный цифровой сигнал для ECGFounder.'],
 ['WFDB · .hea + .dat','В самостоятельном ECG Opus был импорт пары в ZIP. В этой Preview такой импорт цифровой кривой пока не подтверждён; отдельные .hea/.dat не читаются.'],
 ]:[
 ['CSV · .csv','Numeric lead samples: I, II, V1–V6 or all twelve leads. For timing calculations include a sampling-rate header such as sampling_rate,500 or a regular time_ms / time_s column. Four limb leads may be derived from I and II.'],
 ['EDF · .edf','Supported 16-bit recording layout with lead labels and sampling rate. Arbitrary Holter recordings are not guaranteed.'],
 ['MATLAB · .mat','Supported MATLAB 5 layout; v7.3/HDF5 is not supported.'],
 ['SCP-ECG · .scp','Uncompressed layout is tested. The reader also implements standard compression table 19999; validate an export sample from the particular device. Private variants are not supported.'],
 ['XML · .xml','Open numerical waveform samples, such as HL7 aECG. The XML extension alone does not establish compatibility.'],
 ['DICOM · .dcm, .dicom','ECG Waveform with supported 16-bit samples and lead labels. An embedded PDF or image is not digital waveform data.'],
 ['PDF, JPG/JPEG, PNG, WEBP','ECG sheet or photograph for visual review, rather than raw waveform input for ECGFounder.'],
 ['WFDB · .hea + .dat','Standalone ECG Opus had paired ZIP import. Digital waveform import of this pair is not confirmed in this Preview; single .hea/.dat files are not read.'],
 ];
 return <details><summary>{ru?'Какие цифровые файлы ЭКГ можно загрузить?':'Which digital ECG files can I upload?'}</summary>
 <p>{ru?'В программе прибора выберите «Экспорт / Export / Save as». Для работы с цифровой кривой сохраняйте исходную запись, а не только PDF. Поддержка зависит от внутренней структуры файла.':'Choose Export / Save as in the device software. Export the original recording to work with numerical waveforms. Compatibility depends on the file layout.'}</p>
 <div style={{overflowX:'auto'}}><table><caption>{ru?'Форматы текущей Preview':'Current Preview formats'}</caption><thead><tr><th>{ru?'Файл':'File'}</th><th>{ru?'Что можно получить и ограничения':'What it provides and limitations'}</th></tr></thead><tbody>{rows.map(([name,help])=><tr key={name}><th scope="row">{name}</th><td>{help}</td></tr>)}</tbody></table></div>
 <p>{ru?'Пока не читаются: закрытые Contec .ecg и ZQECG, XML GE MUSE / Mindray / Mortara и сжатая кривая Philips PageWriter. В самостоятельном ECG Opus часть этих вариантов имела более широкий разбор; не все перенесены в Preview. Запросите открытый экспорт или загрузите PDF/фото для визуального разбора.':'Not currently read: proprietary Contec .ecg and ZQECG, GE MUSE / Mindray / Mortara XML, and compressed Philips PageWriter waveforms. Some standalone ECG Opus readers have not been ported to this Preview. Request an open export or use a PDF/photo for visual review.'}</p>
 <p>{ru?'Импорт показывает доступность кривой; он сам по себе не запускает нейросеть. Модель и внешняя обработка включаются отдельным действием. Если файл не прочитан, сохраните оригинал и посмотрите причину в модуле.':'Import establishes waveform readability; it does not itself run a model. External analysis is a separate action. Keep the original and read the module’s reason if a file cannot be opened.'}</p>
 </details>;
}
