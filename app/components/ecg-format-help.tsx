'use client';
import {useWorkspaceLanguage} from './workspace-language';
/** Describes the installed Preview parsers; no compatibility claim for untested vendor exports. */
export default function EcgFormatHelp({language}:{language:string}){
 const {t}=useWorkspaceLanguage();
 return <section lang={language}><h3>{t('Форматы текущей Preview')}</h3><dl>
 <dt>CSV · EDF (16 bit) · MATLAB 5 · SCP-ECG · XML HL7 aECG · DICOM ECG Waveform</dt><dd>{t('Цифровой сигнал. Совместимость зависит от структуры файла, отведений и частоты дискретизации.')}</dd>
 <dt>PDF · JPG/JPEG · PNG · WEBP · {t('Видео')}</dt><dd>{t('Визуальное описание не является цифровыми измерениями.')}</dd>
 <dt>WFDB · .hea + .dat</dt><dd>{t('Поддержка WFDB ZIP в этой Preview не подтверждена. Отдельные .hea и .dat не читаются.')}</dd>
 </dl><p>{t('Для временных измерений нужны частота дискретизации или равномерная шкала времени.')}</p><code>sampling_rate,500 · time_ms · time_s</code>
 <p>{t('Закрытые форматы приборов могут не читаться. Запросите открытый экспорт или используйте фото/PDF для визуального описания.')}</p>
 <p>{t('Импорт файла не запускает анализ автоматически.')}</p></section>;
}
