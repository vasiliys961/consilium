import {caseDialogueRows} from './case-dialogue-i18n.ts';
import completedEnglish from './ui-completion/en.json' with {type:'json'};
import completedSpanish from './ui-completion/es.json' with {type:'json'};
import completedFrench from './ui-completion/fr.json' with {type:'json'};
import completedArabic from './ui-completion/ar.json' with {type:'json'};
import completedHindi from './ui-completion/hi.json' with {type:'json'};
import completedPortuguese from './ui-completion/pt-BR.json' with {type:'json'};
import completedIndonesian from './ui-completion/id.json' with {type:'json'};
import completedTurkish from './ui-completion/tr.json' with {type:'json'};
import completedChinese from './ui-completion/zh-CN.json' with {type:'json'};
import {billingNavigationLabels} from './billing/i18n.ts';
import {clinicalToolsRows,clinicalToolsEnglish} from './clinical-tools-i18n.ts';
import {stationUpdateRows,stationUpdateEnglish} from './station-update-i18n.ts';
import {moduleReturnRows} from './module-return-i18n.ts';
import {radiologySourceRows} from './radiology-source-i18n.ts';
import {bookTransferRows} from './book-transfer-i18n.ts';
import {medicationUiRows} from './medication-ui-i18n.ts';
import {consultWorkflowRows} from './consult-workflow-i18n.ts';
import {coordinatorLocales,coordinatorRows} from './copilot-workstation-i18n.ts';
import addedModuleEnglish from './added-module-english.json' with {type:'json'};
import libraryEnglish from './library-english.json' with {type:'json'};
import privacyEnglish from './privacy-english.json' with {type:'json'};
import helpEnglish from "./help-english.json" with {type:"json"};
import es from "./workspace-locales/es.json" with {type:"json"};
import fr from "./workspace-locales/fr.json" with {type:"json"};
import ar from "./workspace-locales/ar.json" with {type:"json"};
import hi from "./workspace-locales/hi.json" with {type:"json"};
import ptBR from "./workspace-locales/pt-BR.json" with {type:"json"};
import id from "./workspace-locales/id.json" with {type:"json"};
import tr from "./workspace-locales/tr.json" with {type:"json"};
import zhCN from "./workspace-locales/zh-CN.json" with {type:"json"};
export const WORKSPACE_LANGUAGES=[{code:'ru',name:'Русский'},{code:'en',name:'English'},{code:'es',name:'Español'},{code:'fr',name:'Français'},{code:'ar',name:'العربية'},{code:'hi',name:'हिन्दी'},{code:'pt-BR',name:'Português'},{code:'id',name:'Bahasa Indonesia'},{code:'tr',name:'Türkçe'},{code:'zh-CN',name:'简体中文'}] as const;
export type WorkspaceLanguage=(typeof WORKSPACE_LANGUAGES)[number]['code'];
export const english:Record<string,string>={
 "Добавьте наблюдение, файлы обследований или и то и другое.":"Add an observation, study files, or both.",
 "Файлы для разбора в динамике":"Files for longitudinal review",
 "Добавить в разбор и продолжить":"Add to the case and continue review",
 "Разбор в динамике":"Longitudinal review",

 "Результат добавлен в клинический случай.":"The result was added to the clinical case.",
 "Закрыть окно и вернуться к случаю":"Close window and return to case",
 "Остаться в модуле":"Stay in the module",

 "Дополнить случай или задать вопрос":"Update the case or ask a question",
 "Что изменилось или что нужно уточнить?":"What changed, or what would you like to clarify?",
 "Добавить файлы":"Add files",
 "Продолжить разбор":"Continue review",

  'Подтверждённое активное патологическое кровотечение':'Confirmed active pathological bleeding',
  'Включить учебный режим':'Switch to training mode',
  'Учебный режим → Клинический режим':'Training mode → Clinical mode',
  'Глубина клинического разбора':'Clinical review depth',
  'Стандартный · углублённый при сложном случае':'Standard · advanced for complex cases',
  'Углублённый · по моему выбору':'Advanced · my choice',
  'Учебный режим · Haiku 5.5. Те же сценарии станции; мнения консилиума — перспективы одной модели. Результат требует проверки врачом.':'Training mode · Haiku 5.5. The same workstation workflows; council opinions are perspectives from one model. Results require physician review.',

  'Действия со случаем': 'Case actions',
  'Экспорт и хранение': 'Export and storage',
  'Переместить случай в корзину': 'Move case to trash',
  'Препараты и взаимодействия': 'Medications and interactions',
  'Выбрать источник из библиотеки': 'Choose a library source',
  'Варианты разбора': 'Analysis options',
  'Ответ на вопрос': 'Answer to your question',
  'Предварительный текст': 'Provisional text',
  'Подготовка заключения': 'Preparing the conclusion',
  'Обработка материалов': 'Processing materials',
  'Фрагмент полного текста': 'Excerpt from full text',
  'Фрагмент источника': 'Source excerpt',
  'Аннотация': 'Abstract',
  'Библиографическая запись': 'Bibliographic record',
  'Абзац': 'Paragraph',
  'Лицензия': 'License',
'РАБОЧЕЕ ПРОСТРАНСТВО':'WORKSPACE','Клинические случаи':'Clinical cases','Модули анализа':'Analysis modules','Как это работает':'How it works','Локальное рабочее место':'Local workspace','Исследовательская версия':'Research version','Решение принимает врач':'The physician makes the decision','Расширенная станция ↗':'Advanced workstation ↗','Рабочее место врача':'Physician workspace','Закрыть уведомление':'Dismiss notification','КЛИНИЧЕСКАЯ ПРАКТИКА':'CLINICAL PRACTICE','Каждый случай — целиком.':'The whole clinical picture.','От первого вопроса до решения и наблюдения в динамике.':'From the first question to a decision and longitudinal follow-up.','＋ Новый случай':'＋ New case','ЕДИНОЕ КЛИНИЧЕСКОЕ ПРОСТРАНСТВО':'ONE CLINICAL WORKSPACE','Данные, второе мнение':'Data, a second opinion','и ваше решение.':'and your decision.','Соберите документы и исследования в одном случае.':'Bring documents and investigations into one case.','Задайте вопрос, сопоставьте выводы, сохраните ход лечения.':'Ask a question, compare findings and record the course of care.','Начать разбор':'Start analysis','ЭКГ':'ECG','Генетика':'Genetics','Документы':'Documents','Снимки':'Images','Активных случаев':'Active cases','Сохранённых разборов':'Saved analyses','Направлений в станции':'Workstation disciplines','Мои случаи':'My cases','Поиск случаев':'Search cases','Поиск по названию и контексту…':'Search by title and context…','Здесь начнётся история случая':'Your case history starts here','Создайте клинический случай и добавьте обезличенные материалы.':'Create a case and add de-identified materials.','Сохранённые случаи доступны в этом браузере.':'Saved cases are available in this browser.','Создать первый случай →':'Create your first case →','материалов ·':'files ·','разборов':'analyses','← Все случаи':'← All cases','СЛУЧАЙ ·':'CASE ·','Создан':'Created','↓ Экспорт':'↓ Export','Сохранить случай':'Save case','Разделы случая':'Case sections','Клинический контекст':'Clinical context','Используйте код случая вместо ФИО и других идентификаторов пациента.':'Use a case code instead of names or other patient identifiers.','Название случая':'Case title','Например: повторный приём · случай 024':'For example: follow-up · case 024','Жалобы, анамнез и данные осмотра':'Symptoms, history and examination','Возраст, симптомы и сроки, анамнез, препараты и дозы, аллергии, жизненные показатели…':'Age, symptoms and timing, history, medicines and doses, allergies, vital signs…','На какой вопрос нужно ответить?':'What question should be answered?','Дифференциальный диагноз, дополнительное обследование, варианты лечения и мониторинг…':'Differential diagnosis, further investigation, treatment options and monitoring…','Материалы случая':'Case materials','PDF, DOCX, XLSX, TXT, CSV, XML, JSON, VCF, JPG/PNG/WebP, TIFF, DICOM, ZIP, цифровая ЭКГ, короткое аудио и видео. До 8 МБ на файл, до 12 МБ на запрос.':'PDF, DOCX, XLSX, TXT, CSV, XML, JSON, VCF, JPG/PNG/WebP, TIFF, DICOM, ZIP, digital ECG, short audio and video. Up to 8 MB per file and 12 MB per request.','Извлекаем данные перед отправкой на разбор':'Preparing data before analysis','КБ ·':'KB ·','Библиотека врача · локальный поиск по тексту':'Physician library · local text retrieval','Руководства и статьи хранятся отдельно от данных пациента. Подходящие фрагменты будут переданы в модель только при разборе.':'Guidelines and articles are kept separate from patient data. Relevant excerpts are sent to the model only during analysis.','Добавить руководство или статью':'Add a guideline or article','Удалить':'Remove','DICOM, архивы, сигналы ЭКГ и видео:':'DICOM, archives, ECG signals and video:','расширенная станция ↗':'advanced workstation ↗','. В станции выберите сохранённый случай: его контекст перенесётся в разбор, а результат можно сохранить в случае.':'. Select a saved case in the workstation to transfer its context and return the analysis to the case.','Клинический разбор':'Clinical analysis','Версия разбора':'Analysis version','· версия':'· version','Разбор ещё не выполнен':'No analysis yet','Добавьте контекст и вопрос, затем запустите анализ.':'Add context and a question, then run analysis.','Консилиум: отдельные мнения':'Consilium: individual opinions','Источники для проверки':'Sources to verify','Ссылка показывает найденную публикацию, но не подтверждает автоматически каждое утверждение.':'A reference identifies a publication; it does not automatically support every statement.','Библиотека:':'Library:','документов,':'documents,','подходящих фрагментов. Внешний поиск:':'relevant excerpts. External search:','Подходящих источников не найдено.':'No relevant sources found.','Что обработано':'Processing coverage','Не оценено:':'Not assessed:','Контекст этой версии и расход':'This version’s context and cost','Вызовы:':'Calls:','Новая запись':'New entry','Добавить запись':'Add entry','Статус случая':'Case status','В работе':'Active','Завершён':'Closed','ВТОРОЕ МНЕНИЕ':'SECOND OPINION','Посмотреть шире':'See the wider picture','Разбор учитывает контекст, материалы и записи о динамике.':'Analysis uses the context, materials and follow-up entries.','Задача':'Task','Определить по вопросу':'Infer from the question','Разобрать материалы':'Interpret materials','Диагностический разбор':'Diagnostic reasoning','Лечебная тактика':'Management options','Поиск доказательств':'Evidence search','Разрешить поиск в публичных источниках, если он нужен для задачи':'Allow public-source search when needed for this task','Подключить консилиум':'Request a consilium','Материалы обезличены. Разрешаю отправить их внешним моделям и использовать контекст для поиска литературы.':'The materials are de-identified. I allow transmission to external models and use of the context for literature search.','Шлюз моделей не настроен. Инструкция — в разделе «Как это работает».':'The model gateway is not configured. See How it works.','Объём запроса превышает 12 МБ. Удалите часть материалов.':'The request exceeds 12 MB. Remove some materials.','Результат — черновик. Проверяйте диагнозы, дозы, противопоказания и ссылки.':'This is a draft. Verify diagnoses, doses, contraindications and references.','История остаётся у вас':'You keep the history','«Сохранить случай» записывает данные в этот браузер. Очистка данных браузера удалит их. Для переноса используйте экспорт.':'Save case stores data in this browser. Clearing browser data removes it. Use export to retain a readable report.','Облачной синхронизации и многопользовательского доступа пока нет.':'Cloud sync and multi-user access are not yet available.','ИНСТРУМЕНТЫ DOCTOR OPUS':'DOCTOR OPUS TOOLS','Одна задача. Разные инструменты.':'One question. Multiple tools.','Реальные возможности и границы подключённых компонентов.':'Actual capabilities and limits of connected components.','Открыть станцию ↗':'Open workstation ↗','Перейти к инструментам →':'Open tools →','РУКОВОДСТВО':'GUIDE','Врач ведёт случай.':'The physician leads the case.','Concilium помогает разобраться.':'Concilium helps interpret the evidence.','От вопроса до наблюдения':'From question to follow-up','Создайте случай, внесите обезличенный контекст и клинический вопрос.':'Create a case with de-identified context and a clinical question.','Загрузите материалы. Проверьте, что текст извлечён; сканы и сложные исследования откройте в расширенной станции.':'Upload materials and check the extraction. Use the advanced workstation for specialized studies.','Запустите разбор. Модель и поиск литературы получают переданные данные через внешние сервисы.':'Run analysis. Model processing and literature search use external services.','Проверьте источники, ограничения и отдельные мнения. Зафиксируйте собственное решение.':'Check references, limitations and individual opinions. Record your own decision.','Добавьте динамику и повторите разбор. Предыдущие версии сохраняются в случае. Нажмите «Сохранить случай» перед выходом.':'Add follow-up and repeat the analysis. Prior versions stay in the case. Save the case before leaving.','Подключение моделей':'Model connection','В локальном файле .env.local задайте POLZA_API_KEY или OPENROUTER_API_KEY и перезапустите npm run dev. Ключи остаются на сервере. Статус «Шлюз настроен» означает наличие ключа, а успешность вызова проверяется при разборе.':'Set POLZA_API_KEY or OPENROUTER_API_KEY in .env.local and restart npm run dev. Keys stay on the server. Gateway configured means a key is present, not that a model call has succeeded.','Что ещё предстоит':'Remaining work','Полный перенос отдельных станций, шифрование и резервное копирование, серверная база, права доступа и клиническая валидация. Эта версия предназначена для локальной работы с обезличенными исследовательскими случаями.':'Full integration of external workstations, encryption, backups, a server database, access control and clinical validation remain. This version is for local research with de-identified cases.','Как проверять качество':'How to evaluate quality','Сравнивать версии на одном наборе обезличенных кейсов с эталоном и независимой врачебной оценкой: полнота дифференциального ряда, обоснованность обследований, безопасность лечения, проверяемость ссылок, время и стоимость. Результаты сравнения с OpenEvidence и Doximity пока не получены.':'Compare identical de-identified cases against reference answers and independent physician review: differential coverage, investigation rationale, management safety, citation validity, time and cost. No comparative results against OpenEvidence or Doximity are available.','Расширенные инструменты и журнал обработки ↗':'Advanced tools and processing log ↗','Клиническое мышление с опорой на данные':'Clinical reasoning grounded in data','Диагностический и лечебный план':'Diagnostic and management plan','Клиническая задача':'Clinical problem','На чём основан разбор':'Evidence used','Дифференциальные гипотезы · проверить врачу':'Differential hypotheses · physician review required','За:':'Supporting:','Против:':'Opposing:','Уточнить:':'Clarify:','Что уточнить и зачем':'Further investigations and rationale','Лечебная тактика · варианты для решения врача':'Management options · for physician decision','Условия:':'Conditions:','Перед назначением:':'Before prescribing:','Контроль:':'Monitoring:','Вопросы, меняющие решение':'Questions that change the decision','Повторная оценка':'Reassessment','Границы разбора':'Analysis limitations','Помощник-оркестратор':'Workflow assistant','✳ ПОМОЩНИК СЛУЧАЯ':'✳ CASE ASSISTANT','Что уточнить у врача':'Questions for the physician','Телефон · камера · голос · видео':'Phone · camera · voice · video','QR для передачи с телефона':'Phone transfer QR code','Открыть страницу передачи':'Open transfer page',
'Обзор случая':'Case overview','Материалы':'Materials','Разбор':'Analysis','Динамика':'Follow-up','Решение врача':'Physician decision','Язык интерфейса':'Interface language','Язык ответа':'Answer language',
'Случаи':'Cases','Модули':'Modules','Руководство':'Guide','Проверяем подключение':'Checking connection','● Шлюз настроен':'● Gateway configured','○ ИИ не подключён':'○ AI not connected','Без названия':'Untitled','Новый клинический случай':'New clinical case','· НЕ СОХРАНЁН':'· UNSAVED','Читаем материалы…':'Reading materials…','＋ Выбрать файлы':'＋ Select files','Изображение':'Image','ЧЕРНОВИК · ПРОВЕРИТЬ ВРАЧУ':'DRAFT · PHYSICIAN REVIEW REQUIRED','КЛИНИЧЕСКИЙ РАЗБОР НЕ ПОЛУЧЕН':'CLINICAL ANALYSIS NOT RECEIVED','Наблюдение в динамике':'Longitudinal follow-up','Решение лечащего врача':'Treating physician’s decision','Выполняется разбор…':'Analysis in progress…','✳ Разобрать случай':'✳ Analyze case','Не оценено':'Not assessed','прочитано':'read','отклонено':'rejected','не оценено':'not assessed','выполнялся':'performed','не запрашивался':'not requested',
};
export function workspaceText(language:WorkspaceLanguage,value:string){
 if(language==='ru')return value;
 const catalog=language==='en'?english:workspaceCatalogs[language] as Record<string,string>;
 const exact=catalog[value]??english[value];if(exact)return exact;
 for(const {pattern,ids,key} of dynamicUiPatterns){
  const match=pattern.exec(value);if(!match)continue;
  const translated=catalog[key]??english[key];
  return translated.replace(/\{(\d+)\}/g,(_token,id)=>match[ids.indexOf(Number(id))+1]??'');
 }
 return value;
}
Object.assign(english,{
'Начнём с клинической задачи':'Start with the clinical question','Опишите вопрос или добавьте исследование. Вопрос «что здесь» допустим, если к нему прикреплён читаемый материал.':'Describe the question or attach a study. “What is here?” works when readable material is attached.','Описать задачу':'Describe the task','Добавить материалы':'Add materials','Материалы готовы к разбору':'Materials are ready','Выберите задачу: прочитать материалы, провести диагностический разбор, обсудить лечебную тактику или найти доказательства. Консилиум подключается отдельно.':'Choose interpretation, diagnostic reasoning, management options or evidence search. A consilium is optional.','Перейти к разбору':'Go to analysis','Веду разбор материалов':'Analyzing materials','Проверяю входные данные, читаю доступные материалы и формирую ответ по выбранной задаче. Не запускайте повторный запрос.':'Checking the input, interpreting available materials and answering the selected task. Please do not start a duplicate request.','Есть непрочитанные материалы':'Some materials were not interpreted','Проверить материалы':'Check materials','Посмотреть доступный ответ':'See the available answer','Данные изменились после разбора':'Data changed after analysis','Новый вопрос, материалы или записи динамики ещё не учтены в предыдущем заключении. Повторите разбор, чтобы сопоставить их.':'The latest question, materials or follow-up entries are not included in the previous analysis. Run analysis again to incorporate them.','К новому разбору':'New analysis','Итоговый ответ не получен':'Final answer unavailable','Проверить входные данные':'Check the input','Повторить разбор':'Retry analysis','Проверьте выводы и уточнения':'Review findings and clarifications','Сопоставьте заключение с исходными материалами и источниками. Затем зафиксируйте собственное решение; это не автоматическое назначение.':'Compare the draft with the original materials and sources, then record your decision. This is not an automatic prescription.','Проверить разбор':'Review analysis','Записать решение':'Record your decision','Следующий шаг — наблюдение':'Next: follow-up','Запишите новые результаты и ответ на выбранную тактику. Они войдут в следующий разбор. Сохраните случай перед выходом.':'Record new results and response to management. They enter the next analysis. Save the case before leaving.','Добавить динамику':'Add follow-up','Посмотреть решение':'View decision','Случай сохранён в этом браузере.':'Case saved in this browser.','Черновик готов. Проверьте источники и ограничения перед решением.':'Draft ready. Verify sources and limitations before deciding.','Наблюдение в динамике':'Longitudinal follow-up','Решение лечащего врача':'Treating physician decision','Новые симптомы, результаты обследований и ответ на лечение войдут в следующий разбор.':'New symptoms, test results and treatment response enter the next analysis.','Зафиксируйте принятый план, изменения к черновику и сроки контроля. Запись не является электронной подписью.':'Record your plan, changes to the draft and follow-up timing. This entry is not a digital signature.','Что изменилось с предыдущего визита?':'What changed since the previous visit?','Ваше решение и обоснование…':'Your decision and rationale…','НА РАССМОТРЕНИЕ':'FOR REVIEW','ТРЕБУЕТ ПРОВЕРКИ':'REQUIRES VERIFICATION','ОГРАНИЧЕНИЕ':'LIMITATION','ПРИ УСЛОВИИ':'CONDITIONAL','Источник не подтверждён · вывод модели':'Source not verified · model inference','Модель не ответила':'Model did not respond',
});
Object.assign(english,{
'ЭКГ':'ECG','CSV, XML и цифровые сигналы':'CSV, XML and digital signals','Просмотр 12 отведений и проверка входных данных. ECGFounder требует отдельного сервиса.':'Twelve-lead viewing and input checks. ECGFounder requires its separate runner.',
'Лучевая диагностика':'Radiology','DICOM и изображения':'DICOM and images','Просмотр, окна, серии и выбор кадров. Полная станция Opus Radiology пока не перенесена.':'Viewing, windows, series and frame selection. The full Opus Radiology workstation is not yet integrated.',
'Генетика':'Genetics','VCF, CPIC, ClinVar':'VCF, CPIC, ClinVar','Правила ACMG и фармакогенетика. Неполные данные не считаются отрицательным результатом.':'ACMG rules and pharmacogenetics. Incomplete data are not negative findings.',
'УЗИ':'Ultrasound','Кадры, клипы и протоколы':'Frames, clips and protocols','Проверка доступных проекций. Непросмотренные кадры не описываются как норма.':'Available-view checks. Unreviewed frames are not described as normal.',
'Документы и лаборатория':'Documents and laboratory','PDF, DOCX, XLSX, текст':'PDF, DOCX, XLSX and text','Извлечение доступного текста и значений. Скан без текстового слоя может не прочитаться.':'Extraction of available text and values. Scans depend on the local rendering path.',
'Медицинский перевод':'Medical translation','Текст и короткая запись':'Text and short audio','Сверка чисел, доз, отрицаний и терминов. Доступен в расширенной станции.':'Checks of numbers, doses, negations and terms. Available in the advanced workstation.',
'Сессия телефона недоступна или истекла. Откройте новую.':'The phone session is unavailable or expired. Open a new one.','Материал с телефона добавлен в текущий случай.':'Phone material added to this case.','Связь с телефоном прервалась. Повторяем подключение.':'Phone transfer interrupted. Retrying the connection.','Локальная сеть недоступна':'Local network unavailable','Откройте ссылку или QR на телефоне в той же Wi-Fi сети. Это ограниченный вход для передачи файлов, без доступа к клиническим случаям.':'Open the link or QR on a phone in the same Wi-Fi network. This restricted entrance accepts uploads but does not expose clinical cases.','Не удалось открыть передачу с телефона.':'Could not open phone transfer.',
});
Object.assign(english,{
'Таблица генетических вариантов':'Genetic variant table','Генетические варианты':'Genetic variants','Прочитано записей':'Records read','Сборка':'Genome build','Альтернативных аллелей':'Alternate alleles','Отсутствие критериев ACMG не является ошибкой чтения VCF. Присвоение класса и данные внешних баз показаны отдельно. Последствие варианта само по себе не доказывает патогенность.':'Missing ACMG criteria do not mean the VCF could not be read. Assigned classifications and database annotations are shown separately. A predicted consequence alone does not prove pathogenicity.','Поиск по гену или варианту':'Search by gene or variant','Вариант':'Variant','Ген':'Gene','Генотип':'Genotype','Последствие':'Consequence','Оценка ACMG':'ACMG classification','Сведения в файле':'File annotations','Не указан':'Not specified','Нет данных':'No data','Не аннотировано':'Not annotated','Не присвоена':'Not assigned','Назад':'Previous','Далее':'Next','Бланк DOCX':'DOCX form','Протокол осмотра':'Clinical visit note','Не удалось создать DOCX':'Could not create the DOCX file',
});

export const workspaceCatalogs={es,fr,ar,hi,'pt-BR':ptBR,id,tr,'zh-CN':zhCN};

Object.assign(english,{
  "Задача врача": "Clinical task",
  "Разбираем материалы…": "Interpreting materials…",
  "Библиотека врача · поиск по фрагментам": "Physician library · passage retrieval",
  "Загрузите PDF, DOCX, TXT или MD. Содержимое отделено от данных пациента. Название книги без файла не считается прочитанным источником.": "Upload PDF, DOCX, TXT or MD. Reference content is separate from patient data; a book title alone is not supporting content.",
  "Удалить": "Remove",
  "Параметры записи": "Acquisition details",
  "Обработка и стоимость": "Processing and cost",
  "Записать или выбрать видео": "Record or select video",
  "Добавить аудиозапись": "Add audio recording",
  "Микрофон в браузере требует HTTPS. Здесь можно выбрать готовую запись, фото или видео.": "Browser microphone recording requires HTTPS. You can select a recorded audio, photo or video file here."
});

Object.assign(english,helpEnglish);
Object.assign(english,{
'Разбирайте ЭКГ, снимки, документы, анализы и VCF; сопоставляйте данные случая, рассматривайте тактику и находите сведения в руководствах.':'Interpret ECGs, images, documents, laboratory results and VCF files; compare case data, consider management options and find information in guidelines.',
'Если разбор недоступен, откройте «Инструкцию для врача» и раздел «Если не получается начать».':'If analysis is unavailable, open Physician instructions and the section If you cannot get started.',
});

Object.assign(english,{'Главная':'Home','Войти в рабочее пространство':'Enter workspace'});

Object.assign(english,privacyEnglish);

Object.assign(english,libraryEnglish);
Object.assign(english,{'На весь экран · панель вниз':'Full screen · panel below','Свернуть изображение · Esc':'Restore image · Esc'});

Object.assign(english,addedModuleEnglish);


// Post-analysis protocol handoff. Other UI locales fall back to these English strings.
Object.assign(english,{
 'Разбор завершён. Оформить протокол?':'Analysis complete. Prepare a protocol?',
 'Клинический разбор уже сохранён. Выбор языка откроет существующий модуль протокола с данными случая — повторного консилиума не будет.':'The clinical analysis is saved. Choose a language to open the existing protocol module with this case; the clinical analysis will not run again.',
 'Выбор языка протокола':'Protocol language',
 'Русский':'Russian',
 'Другие языки / несколько версий':'Other languages / multiple versions',
 'Выберите языки отдельных версий протокола':'Select languages for separate protocol versions',
 'Формирование текста в модуле может потребовать отдельного модельного запроса. Переключение языка само по себе платный анализ не запускает; клинические выводы не переводятся незаметно.':'Creating a protocol in the separate module may incur a model charge. Switching languages does not trigger paid analysis or silently translate clinical findings.',
 'Перейти к оформлению протокола':'Open protocol module',
 'Пока продолжить работу со случаем':'Keep working on this case',
 'Языковые версии протокола':'Protocol language versions',
 'Сохранённый клинический разбор повторно не запускается. Создавайте и сохраняйте отдельную версию в каждом языке; формирование текста в модуле может стоить денег.':'The saved clinical analysis is not repeated. Create and save a separate protocol in each language; text generation in the module may incur a charge.',
 'Сохранён':'Saved',
 'Не создан':'Not created'
});

Object.assign(english,{'Не удалось сохранить черновик. Останьтесь на странице и сохраните материалы.':'The draft could not be saved. Stay on this page and save your material.'});

// Physician-facing workstation copy; other languages use the existing English fallback.
Object.assign(english,{
 'Служебные настройки':'Service settings',
 'Книги и руководства':'Books and guidelines',
 'Разбор цифровой ЭКГ и фотографий с сохранением заключения в случае.':'Review digital ECG recordings and photos, and save the report to the case.',
 'Руководства и клинические источники':'Guidelines and clinical sources',
 'Взаимодействия и ограничения терапии':'Interactions and treatment precautions',
 '● Разбор доступен':'● Analysis available',
 'Анализ сейчас недоступен. Можно продолжить работу с данными и сохранить случай.':'Analysis is currently unavailable. You can continue editing and save the case.',
 'Не удалось сохранить изменения. Останьтесь в случае и повторите сохранение.':'Changes could not be saved. Stay in this case and try saving again.',
 'Сведения о модели и расходах':'Model and cost details',
});

Object.assign(english,{
 'Помощник Doctor Opus':'Doctor Opus assistant',
 'Перенести случай · зашифрованный файл':'Transfer case · encrypted file',
 'Модели Doctor Opus и их задачи':'Doctor Opus models and their roles',
 'После этого разбора данные случая изменились. Учтите новые сведения перед решением; прежний ответ не пересчитывался.':'Case data changed after this analysis. Review the new information before deciding; the earlier answer has not been updated.',
});

Object.assign(english,stationUpdateEnglish,clinicalToolsEnglish);
// Long reference help has an explicit English fallback until its local copy is reviewed.
for(const catalog of Object.values(workspaceCatalogs)){const entries=catalog as Record<string,string>;for(const [key,value] of Object.entries({...stationUpdateEnglish,...clinicalToolsEnglish}))if(!(key in entries))entries[key]=value;}
for(const row of [...clinicalToolsRows,...stationUpdateRows,...coordinatorRows,...consultWorkflowRows,...medicationUiRows,...bookTransferRows,...radiologySourceRows,...moduleReturnRows]){english[row[0]]=row[1];for(const [locale,catalog] of Object.entries(workspaceCatalogs)){const index=coordinatorLocales.indexOf(locale as typeof coordinatorLocales[number]);if(index>=0)(catalog as Record<string,string>)[row[0]]=row[index+1];}}

// Billing follows the same persisted interface language as the workstation.
english['Тариф и оплата']=billingNavigationLabels.en;
for(const [locale,catalog] of Object.entries(workspaceCatalogs))(catalog as Record<string,string>)['Тариф и оплата']=billingNavigationLabels[locale as WorkspaceLanguage];

// Reviewed static UI completion runs after older catalogs so an English fallback cannot override it.
Object.assign(english,completedEnglish);
for(const [locale,completion] of Object.entries({es:completedSpanish,fr:completedFrench,ar:completedArabic,hi:completedHindi,'pt-BR':completedPortuguese,id:completedIndonesian,tr:completedTurkish,'zh-CN':completedChinese}))Object.assign(workspaceCatalogs[locale as keyof typeof workspaceCatalogs],completion);
const dynamicUiPatterns=Object.keys(english).flatMap(key=>{
 if(!/\{\d+\}/.test(key))return [];
 const ids:number[]=[];
 const pattern=key.split(/(\{\d+\})/).map(part=>{
  if(/^\{\d+\}$/.test(part)){ids.push(Number(part.slice(1,-1)));return '(.*?)';}
  return part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 }).join('');
 return [{key,ids,pattern:new RegExp('^'+pattern+'$','s')}];
});

Object.assign(english,{'По кнопке разбора исследования обрабатываются внутри случая. Проверьте подготовленные материалы один раз перед отправкой. Для DICOM оцениваются только доступные кадры; ограничения будут в ответе.':'Analysis processes studies within this case. Review the prepared material once before sending. Only available DICOM frames are assessed; the answer will state the limitations.'});

for(const row of caseDialogueRows){english[row[0]]=row[1];for(const [locale,catalog] of Object.entries(workspaceCatalogs)){const index=coordinatorLocales.indexOf(locale as typeof coordinatorLocales[number]);if(index>=0)(catalog as Record<string,string>)[row[0]]=row[index+1];}}
