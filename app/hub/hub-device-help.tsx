'use client';
import styles from './workbench.module.css';
const candidates=[
 {name:'EDAN SE-1201',url:'https://www.edan.com/Uploads/20200904105612_947738.pdf',ru:'ЭКГ → фирменное ПО / экспорт → PDF, XML, SCP или DICOM в зависимости от комплектации. PDF можно перенести как отчёт; цифровую кривую нужно проверить нашим считывателем на образце.',en:'ECG → vendor software / export → PDF, XML, SCP or DICOM depending on configuration. Transfer PDF as a report; validate waveform exports with our reader on a sample.'},
 {name:'ndd EasyOne Air / EasyOne Connect',url:'https://nddmed.com/products/spirometry-software/easyone-connect/',ru:'Спирометрия → EasyOne Connect → выбрать одно исследование → Report → Print → Export to → PDF. Также документирован экспорт XML. PDF переносится как отчёт; разбор кривой спирометрии из XML ещё требует адаптера.',en:'Spirometry → EasyOne Connect → select one test → Report → Print → Export to → PDF. XML export is also documented. Transfer PDF as a report; XML spirometry curve parsing still needs an adapter.'},
 {name:'MIR Minispir / Spirobank II Basic',url:'https://spirometry.com/en/software/',ru:'USB → ПО MIR на Windows → готовый отчёт. Производитель предлагает SDK для прямого обмена; он ещё не встроен в Hub. Для Mac возможен перенос выгруженного отчёта с другого компьютера.',en:'USB → MIR software on Windows → exported report. The manufacturer offers an SDK for direct exchange; Hub has not integrated it. On Mac, an exported report can be transferred from another computer.'},
 {name:'MIR Spirobank Smart',url:'https://spirometry.com/en/products/spirobank-smart/',ru:'Bluetooth → фирменное приложение iOS / Android → доступный экспорт результата. Мобильный SDK есть у производителя; прямое Bluetooth-подключение к Hub не реализовано.',en:'Bluetooth → vendor iOS / Android app → available result export. The manufacturer offers a mobile SDK; direct Bluetooth connection to Hub is not implemented.'},
 {name:'Видеовыход / Video output · Epiphan AV.io HD',url:'https://www.epiphan.com/products/avio-hd/tech-specs/',ru:'Документированный HDMI / DVI / VGA выход УЗИ, эндоскопа или другого аппарата → подходящий видеозахват → USB компьютера. AV.io HD определяется как UVC-камера. Это возможный путь получения кадра; захват изображения из такого источника в Hub ещё не реализован. Кадр с экрана не содержит исходную цифровую ЭКГ или полную серию DICOM.',en:'Documented HDMI / DVI / VGA output on ultrasound, endoscopy or other equipment → suitable capture device → computer USB. AV.io HD presents a UVC camera. This is a candidate frame-capture path; capture from this source is not implemented in Hub. A screen frame is not a raw ECG waveform or full DICOM series.'},
];
export default function HubDeviceHelp({language}:{language:string}){
 const ru=language==='ru';
 const steps=ru?[
 'Распакуйте opus-hub-bridge-macos-universal.zip и откройте Opus Hub Bridge.app. Для Windows распакуйте Windows ZIP и запустите OpusHubBridge.exe. Компонент должен оставаться открытым во время передачи.',
 'В окне Bridge появится восьмизначный код. В браузере откройте Hub → «Приборы и архивы», выберите тип прибора и укажите производителя и модель.',
 'Введите код в поле ниже и нажмите кнопку сопряжения. В окне Bridge подтвердите адрес именно вашего Hub. Код действует 5 минут; при необходимости получите новый в компоненте.',
 'В программе прибора сохраните результат обследования в файл на компьютере. В Hub нажмите «Получить экспорт прибора». Откроется системное окно выбора файла — выберите сохранённый результат.',
 'В Hub проверьте источник, файл и нужный клинический случай, затем сохраните результат. В самостоятельном режиме результат можно сохранить без случая и перенести позже.',
 'После работы нажмите «Отключить эту вкладку» или закройте Bridge. Разрешение подключения действует 15 минут и продлевается после передачи.',
 ]:[
 'Extract the macOS ZIP and open Opus Hub Bridge.app. On Windows extract the Windows ZIP and run OpusHubBridge.exe. Keep the component open during transfer.',
 'Bridge displays an eight-digit code. In Hub open Devices and archives, select the device type and enter its manufacturer and model.',
 'Enter the code below and pair. Approve your Hub website address in the Bridge window. The code lasts five minutes; request a fresh code in the component if needed.',
 'Export one examination to a local file using the device software. In Hub choose Receive device export, then select that file in the system picker.',
 'Review the source, file and target clinical case in Hub, then save. Standalone results can be saved without a case and transferred later.',
 'Disconnect this tab or close Bridge when finished. Access lasts 15 minutes and is extended after a transfer.',
 ];
 return <>
 <details open className={styles.panel}><summary>{ru?'Bridge: что даёт и как пользоваться':'Bridge: benefits and instructions'}</summary>
 <p>{ru?'Bridge соединяет окно Hub с системным выбором файлов на вашем компьютере. Он передаёт только выбранный вами файл, сохраняет источник и помогает доставить результат в случай. Для обычной ручной загрузки файла через браузер Bridge необязателен.':'Bridge links Hub to your computer’s system file picker. It transfers only your selected file, keeps its source and routes the result to a case. Ordinary browser file upload does not require Bridge.'}</p>
 <ol>{steps.map(text=><li key={text}><p>{text}</p></li>)}</ol>
 <p>{ru?'Сейчас: один файл до 8 МБ; PDF, TXT/MD, CSV, JSON, XML, DCM/DICOM, ZIP, PNG, JPG/JPEG, WEBP. Для EDF, MAT и SCP используйте обычную загрузку в модуле ЭКГ: текущая сборка Bridge эти расширения не принимает. Передача файла через Bridge не обращается к ИИ; анализ запускается отдельно.':'Current transfer: one file up to 8 MB; PDF, TXT/MD, CSV, JSON, XML, DCM/DICOM, ZIP, PNG, JPG/JPEG and WEBP. Upload EDF, MAT and SCP directly in the ECG module; the current Bridge build does not accept these extensions. Bridge transfer does not call AI; analysis is separate.'}</p>
 </details>
 <details className={styles.panel}><summary>{ru?'Какие приборы потенциально можно подключить и как':'Candidate devices and connection paths'}</summary>
 <p>{ru?'Это примеры документированных путей обмена, а не список испытанной совместимости с Hub. Пока ни одна физическая модель не прошла нашу сквозную проверку. Уточняйте точную модель, версию ПО, доступный экспорт и ОС.':'These are documented candidate paths, not verified Hub compatibility. No physical model has completed our end-to-end device test. Check the exact model, software version, export options and OS.'}</p>
 {candidates.map(device=><article key={device.name}><h3>{device.name}</h3><p>{ru?device.ru:device.en}</p><a href={device.url} target="_blank" rel="noreferrer">{ru?'Документация производителя':'Manufacturer documentation'} ↗</a></article>)}
 <p>{ru?'Чтобы проверить свой аппарат: сообщите его точную модель, способ соединения и доступные пункты экспорта. Начинайте с одного вымышленного или обезличенного файла. Наличие USB-разъёма само по себе не означает передачу измерений.':'To assess your equipment, identify its exact model, connection and export options. Start with one synthetic or de-identified file. A USB socket alone does not establish measurement transfer.'}</p>
 </details>
 </>;
}
