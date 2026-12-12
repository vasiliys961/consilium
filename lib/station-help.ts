/** Owner-approved instructional assets only. Empty registry produces no video block. */
export const approvedTaskVideos:ReadonlyArray<{task:'question'|'protocol'|'case'|'return';title:string;src:string}>=[];
export const stationHelpTasks=[
 {id:'question',title:'Спросить специалиста',href:'/consult',en:'Write a question. Add files if needed, select what to use and review before sending. A case is optional.',ru:'Задайте вопрос. При необходимости добавьте файлы, выберите нужные и проверьте перед отправкой. Случай не обязателен.'},
 {id:'protocol',title:'Протокол осмотра',href:'/protocol',en:'Open the editor in your interface language. Write or dictate, review and save. Unknown findings remain unknown.',ru:'Откройте редактор на языке интерфейса. Введите текст или продиктуйте, проверьте и сохраните. Неизвестные данные остаются неизвестными.'},
 {id:'case',title:'Клинические случаи',href:'/workspace',en:'Use a case for a complex review: studies, source excerpts, results and follow-up. Links alone do not establish source content.',ru:'Для сложного разбора соберите в случае исследования, фрагменты источников, результаты и динамику. Ссылка сама по себе не подтверждает содержание источника.'},
 {id:'return',title:'Сохранить результат в случай',href:'/workspace',en:'A tool opened from a case keeps its ID. Saving returns to that case and its saved results. Standalone work may be transferred later.',ru:'Инструмент из случая сохраняет его ID. После сохранения вы вернётесь к результатам того же случая. Самостоятельную работу можно перенести позже.'},
] as const;

export const stationHelpSections=[
 {title:'Модель ответа',en:'Choose Standard (Sonnet) or Advanced (Opus) before the first question. Answer length is separate. Training uses Haiku. Check the estimate and review outgoing materials before sending.',ru:'Выберите Standard (Sonnet) или Advanced (Opus) до первого вопроса. Длина ответа выбирается отдельно. В учебном режиме используется Haiku. Проверьте оценку стоимости и отправляемые материалы.'},
 {title:'Дополнить случай',en:'Save observations without analysis. Later select Analyze update without re-entering saved text.',ru:'Сохраните новые наблюдения без анализа. Позже нажмите «Разобрать обновление»: сохранённый текст не нужно вводить повторно.'},
 {title:'Итог разбора',en:'The completed analysis already contains its summary. New data or a failed attempt leave the earlier summary marked as previous. Summarizing the full history is a separate paid request.',ru:'Итог уже входит в завершённый разбор. После новых данных или неудачной попытки прежний итог отмечен как предыдущий. Сводка всей истории — отдельный платный запрос.'},
  {
    "title": "Самостоятельные инструменты",
    "en": "Open a tool from Home without creating a case. Home opens the start screen; Return to case returns without saving. To keep a result, choose Save and return.",
    "ru": "Откройте инструмент с главной без создания случая. «Главная» ведёт на стартовый экран, «Вернуться в случай» возвращает без сохранения. Для переноса результата выберите «Сохранить и вернуться»."
  },
  {
    "title": "Файлы и передача со смартфона",
    "en": "Choose Add file for TXT, PDF, JPG/PNG or the existing phone transfer. Check extraction status and remove unwanted files. A scanned PDF without OCR may have no readable text; adding a file does not send it to a model.",
    "ru": "Нажмите «Добавить файл» для TXT, PDF, JPG/PNG или передачи со смартфона. Проверьте извлечение текста и удалите лишние файлы. Сканированный PDF без OCR может остаться непрочитанным; добавление файла не отправляет его модели."
  },
  {
    "title": "Материалы и источники",
    "en": "In a case, keep studies separate from books, guidelines and links. A link alone has not been read. Check that an excerpt is attached and selected for analysis; a book without an excerpt will not be used.",
    "ru": "В случае исследования отделены от книг, руководств и ссылок. Одна ссылка не считается прочитанной. Проверьте, что фрагмент прикреплён и выбран для разбора; книга без фрагмента не будет использована."
  },
  {
    "title": "Режимы и проверка результата",
    "en": "Training mode uses only Haiku for supported requests. Council perspectives come from the same model. Some external tools are unavailable in training mode. Review limitations and unread files; a demo balance is not a payment receipt.",
    "ru": "В учебном режиме поддерживаемые запросы выполняет только Haiku. Ракурсы консилиума даёт одна модель. Некоторые внешние инструменты в учебном режиме недоступны. Проверяйте ограничения и непрочитанные файлы; тестовый баланс не является квитанцией."
  },
  {
    "title": "Диктовка и протокол",
    "en": "In Ask a specialist, local dictation adds editable text without starting analysis. In a case, read the audio-transfer consent before recording. Protocol opens directly: Russian uses RU, other interface languages use Global. Review text before saving.",
    "ru": "В «Спросить специалиста» локальная диктовка добавляет редактируемый текст без запуска разбора. В случае перед записью прочитайте согласие на передачу аудио. Протокол открывается сразу: русский — RU, остальные языки — Global. Проверьте текст перед сохранением."
  },
  {
    "title": "Проверка перед отправкой и хранение",
    "en": "Before sending, inspect the exact text and image copies, hide identifiers or exclude the material. Originals remain unchanged. Cases stay in this browser; use encrypted backups for transfer. The physician records the final decision separately.",
    "ru": "Перед отправкой осмотрите точные копии текста и снимков, скройте данные или исключите материал. Оригиналы не меняются. Случаи остаются в этом браузере; для переноса используйте зашифрованную копию. Окончательное решение врач записывает отдельно."
  }
] as const;
