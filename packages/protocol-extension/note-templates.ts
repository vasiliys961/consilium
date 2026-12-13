import {LIVE_LANGS} from '../../lib/live-camera/copy.ts';
import {extensionHeading} from './headings.ts';
import {EXTENSION_TEMPLATES,type ExtensionKind,type ExtensionSection,type ExtensionState} from './catalog.ts';
/** Original guidance informed by the owner's reference collection. Never includes example patient records. */
const titles={
 "complaint": [
  "Presenting complaints",
  "Жалобы",
  "Motivo de consulta",
  "Motif de consultation",
  "الشكوى الرئيسية",
  "मुख्य शिकायतें",
  "Queixas",
  "Keluhan utama",
  "Başvuru yakınmaları",
  "主诉"
 ],
 "illness": [
  "History of the current illness",
  "Анамнез заболевания",
  "Historia de la enfermedad actual",
  "Histoire de la maladie actuelle",
  "تاريخ المرض الحالي",
  "वर्तमान बीमारी का इतिहास",
  "História da doença atual",
  "Riwayat penyakit sekarang",
  "Mevcut hastalık öyküsü",
  "现病史"
 ],
 "background": [
  "Relevant medical and personal history",
  "Анамнез жизни",
  "Antecedentes relevantes",
  "Antécédents pertinents",
  "التاريخ الطبي والشخصي ذي الصلة",
  "संबंधित चिकित्सा और व्यक्तिगत इतिहास",
  "Antecedentes relevantes",
  "Riwayat medis dan pribadi terkait",
  "İlgili tıbbi ve kişisel öykü",
  "相关既往及个人史"
 ],
 "examination": [
  "Physical examination",
  "Объективный осмотр",
  "Exploración física",
  "Examen clinique",
  "الفحص السريري",
  "शारीरिक परीक्षण",
  "Exame físico",
  "Pemeriksaan fisik",
  "Fizik muayene",
  "体格检查"
 ],
 "assessment": [
  "Physician assessment and diagnosis",
  "Оценка врача и предварительный диагноз",
  "Evaluación y diagnóstico del médico",
  "Évaluation et diagnostic du médecin",
  "تقييم الطبيب والتشخيص",
  "चिकित्सक का आकलन और निदान",
  "Avaliação e diagnóstico do médico",
  "Penilaian dan diagnosis dokter",
  "Hekimin değerlendirmesi ve tanısı",
  "医生评估及诊断"
 ],
 "plan": [
  "Care plan",
  "План ведения",
  "Plan asistencial",
  "Plan de prise en charge",
  "خطة الرعاية",
  "देखभाल की योजना",
  "Plano de cuidados",
  "Rencana perawatan",
  "Bakım planı",
  "诊疗计划"
 ],
 "testsPlan": [
  "Planned investigations",
  "Назначенные обследования",
  "Pruebas solicitadas",
  "Examens prévus",
  "الفحوص المطلوبة",
  "नियोजित जाँच",
  "Exames solicitados",
  "Pemeriksaan yang direncanakan",
  "Planlanan tetkikler",
  "拟行检查"
 ],
 "treatment": [
  "Treatment and practical instructions",
  "Терапия и рекомендации",
  "Tratamiento e indicaciones",
  "Traitement et consignes",
  "العلاج والتعليمات",
  "उपचार और निर्देश",
  "Tratamento e orientações",
  "Terapi dan petunjuk",
  "Tedavi ve öneriler",
  "治疗及指导"
 ],
 "consent": [
  "Patient agreement",
  "Согласие пациента",
  "Consentimiento del paciente",
  "Consentement du patient",
  "موافقة المريض",
  "रोगी की सहमति",
  "Consentimento do paciente",
  "Persetujuan pasien",
  "Hasta onayı",
  "患者知情同意"
 ],
 "condition": [
  "Condition and destination at discharge",
  "Состояние и дальнейшее ведение при выписке",
  "Estado y destino al alta",
  "État et destination à la sortie",
  "الحالة والوجهة عند الخروج",
  "छुट्टी के समय स्थिति और गंतव्य",
  "Condição e destino na alta",
  "Kondisi dan tujuan saat pulang",
  "Taburculuk durumu ve yeri",
  "出院状况及去向"
 ],
 "medicationChanges": [
  "Medicines on discharge and changes",
  "Лекарства при выписке и изменения",
  "Medicación al alta y cambios",
  "Traitements de sortie et modifications",
  "أدوية الخروج والتغييرات",
  "छुट्टी की दवाएँ और बदलाव",
  "Medicamentos na alta e alterações",
  "Obat pulang dan perubahan",
  "Taburculuk ilaçları ve değişiklikler",
  "出院用药及调整"
 ],
 "currentMedicines": [
  "Medicines being taken",
  "Принимаемые лекарства",
  "Medicación en uso",
  "Médicaments pris",
  "الأدوية المستخدمة",
  "ली जा रही दवाएँ",
  "Medicamentos em uso",
  "Obat yang digunakan",
  "Kullanılan ilaçlar",
  "正在使用的药物"
 ],
 "newMedicines": [
  "New prescriptions",
  "Новые назначения",
  "Nuevas prescripciones",
  "Nouvelles prescriptions",
  "الوصفات الجديدة",
  "नई दवाओं के निर्देश",
  "Novas prescrições",
  "Resep baru",
  "Yeni reçeteler",
  "新增处方"
 ],
 "changedMedicines": [
  "Regimen changes",
  "Изменения схемы приёма",
  "Cambios de pauta",
  "Modifications du schéma",
  "تغييرات النظام العلاجي",
  "दवा योजना में बदलाव",
  "Alterações do esquema",
  "Perubahan regimen",
  "Tedavi düzeni değişiklikleri",
  "用药方案调整"
 ],
 "stoppedMedicines": [
  "Medicines stopped",
  "Отменённые препараты",
  "Medicamentos suspendidos",
  "Médicaments arrêtés",
  "الأدوية الموقوفة",
  "बंद की गई दवाएँ",
  "Medicamentos suspensos",
  "Obat yang dihentikan",
  "Bırakılan ilaçlar",
  "已停用药物"
 ],
 "discrepancies": [
  "Discrepancies and items to verify",
  "Расхождения и вопросы для сверки",
  "Discrepancias y puntos por verificar",
  "Écarts et points à vérifier",
  "الاختلافات ونقاط التحقق",
  "अंतर और सत्यापन के बिंदु",
  "Divergências e itens a verificar",
  "Perbedaan dan hal yang perlu diperiksa",
  "Farklar ve doğrulanacak noktalar",
  "差异及待核实事项"
 ],
 "results": [
  "Investigation results",
  "Результаты исследований",
  "Resultados de pruebas",
  "Résultats des examens",
  "نتائج الفحوص",
  "जाँच के परिणाम",
  "Resultados de exames",
  "Hasil pemeriksaan",
  "Tetkik sonuçları",
  "检查结果"
 ],
 "diagnoses": [
  "Discharge diagnoses",
  "Диагнозы при выписке",
  "Diagnósticos al alta",
  "Diagnostics de sortie",
  "تشخيصات الخروج",
  "छुट्टी के निदान",
  "Diagnósticos de alta",
  "Diagnosis saat pulang",
  "Taburculuk tanıları",
  "出院诊断"
 ]
} as const;
const guidance={
 "history": [
  "Write a connected clinical paragraph: symptoms, onset, sequence, severity, relevant exposures and response to earlier care. Preserve stated negative symptoms and the source of each report. Do not infer unmentioned symptoms.",
  "Связным абзацем: жалобы, начало и последовательность событий, выраженность симптомов, значимые обстоятельства, предыдущее лечение и его эффект. Сохраните сообщённые отрицательные симптомы и источник сведений; не дополняйте их от себя.",
  "Párrafo clínico: síntomas, inicio, evolución, intensidad y respuesta a medidas previas. Mantenga las negaciones expresadas y quién aporta la información; no complete síntomas ausentes.",
  "Paragraphe clinique : symptômes, début, chronologie, intensité et réponse aux soins antérieurs. Conservez les négations exprimées et leur source, sans compléter les symptômes absents.",
  "اكتب فقرة عن الأعراض وبدايتها وتسلسلها وشدتها والاستجابة للرعاية السابقة. احفظ النفي المذكور ومصدر المعلومات ولا تضف أعراضًا غير مذكورة.",
  "लक्षण, शुरुआत, घटनाक्रम, तीव्रता और पिछले उपचार की प्रतिक्रिया एक अनुच्छेद में लिखें। बताए गए नकारात्मक लक्षण और सूचना का स्रोत बनाए रखें।",
  "Parágrafo clínico: sintomas, início, evolução, intensidade e resposta aos cuidados prévios. Preserve negativas relatadas e a fonte; não complete sintomas ausentes.",
  "Tulis paragraf gejala, awal, urutan, beratnya, dan respons perawatan sebelumnya. Pertahankan penyangkalan yang dinyatakan serta sumbernya; jangan menambah gejala.",
  "Belirtileri, başlangıcı, seyri, şiddeti ve önceki bakıma yanıtı paragraf halinde yazın. Açıkça belirtilen olumsuzlukları ve bilgi kaynağını koruyun.",
  "连贯记录症状、起病、经过、程度及既往处理后的反应。保留明确的阴性症状及信息来源，不补写未提及症状。"
 ],
 "background": [
  "Include relevant established illnesses, operations, family history and living or occupational circumstances only when supplied. Separate past history from the current illness; retain stated dates.",
  "Укажите значимые перенесённые и хронические заболевания, операции, семейный анамнез и условия жизни или работы — только из предоставленного. Отделите прошлые события от текущего заболевания, сохраните указанные даты.",
  "Incluya enfermedades previas, cirugía, antecedentes familiares y contexto personal solo si se aportan. Separe el pasado del episodio actual y conserve fechas.",
  "Incluez les maladies antérieures, opérations, antécédents familiaux et contexte personnel fournis. Distinguez le passé de l’épisode actuel et conservez les dates.",
  "أدرج الأمراض السابقة والعمليات والتاريخ العائلي والظروف الشخصية المقدمة فقط. افصلها عن المرض الحالي واحفظ التواريخ المذكورة.",
  "दिए गए पुराने रोग, ऑपरेशन, पारिवारिक इतिहास और जीवन या कार्य की स्थिति लिखें। इन्हें वर्तमान बीमारी से अलग रखें और बताई तारीखें बनाए रखें।",
  "Inclua doenças prévias, cirurgias, história familiar e contexto pessoal apenas quando fornecidos. Separe do episódio atual e preserve datas.",
  "Cantumkan penyakit lama, operasi, riwayat keluarga dan keadaan pribadi yang tersedia. Pisahkan dari penyakit sekarang dan pertahankan tanggal.",
  "Yalnızca verilen geçmiş hastalıkları, ameliyatları, aile ve yaşam öyküsünü ekleyin. Güncel hastalıktan ayırın ve tarihleri koruyun.",
  "仅记录已提供的既往疾病、手术、家族史及生活或职业情况，与本次疾病区分并保留日期。"
 ],
 "medicines": [
  "For each supplied medicine retain name, dose and unit, route, frequency, duration and source when available. Keep current use, proposals, starts, dose changes and stops distinct; do not complete a missing regimen or resolve conflicting lists.",
  "Для каждого препарата сохраните название, дозу с единицами, путь, кратность, длительность и источник — если они указаны. Различайте фактический приём, предложение, начало, изменение и отмену. Не достраивайте схему и не устраняйте расхождения самостоятельно.",
  "Conserve nombre, dosis y unidad, vía, frecuencia, duración y fuente. Distinga uso actual, propuestas, inicio, cambios y suspensión; no complete pautas ni resuelva discrepancias.",
  "Conservez nom, dose et unité, voie, fréquence, durée et source. Distinguez prise actuelle, proposition, introduction, modification et arrêt ; ne complétez pas les schémas manquants.",
  "احفظ اسم الدواء والجرعة والوحدة والطريق والتكرار والمدة والمصدر. ميّز الاستخدام الحالي والمقترح والبدء والتغيير والإيقاف؛ لا تكمل النظام الناقص أو تحسم التعارض.",
  "दवा का नाम, खुराक और इकाई, मार्ग, आवृत्ति, अवधि और स्रोत बनाए रखें। वर्तमान सेवन, सुझाव, शुरुआत, बदलाव और बंद करना अलग रखें; अधूरी योजना न भरें।",
  "Preserve nome, dose e unidade, via, frequência, duração e fonte. Distinga uso atual, proposta, início, mudança e suspensão; não complete esquemas nem resolva divergências.",
  "Pertahankan nama, dosis dan satuan, rute, frekuensi, durasi, serta sumber. Bedakan pemakaian, usulan, mulai, perubahan dan penghentian; jangan melengkapi regimen yang tidak ada.",
  "İlaç adı, doz ve birim, yol, sıklık, süre ve kaynağı koruyun. Kullanım, öneri, başlama, değişiklik ve bırakmayı ayırın; eksik düzeni tamamlamayın.",
  "保留药名、剂量和单位、途径、频次、疗程及来源；区分正在使用、拟议、新增、调整和停用，不补全缺失方案或自行消除清单冲突。"
 ],
 "allergies": [
  "Record the supplied substance and reaction. An unknown allergy history is different from an explicitly reported absence of allergy.",
  "Запишите названный препарат или вещество и реакцию. Неизвестный аллергоанамнез не равен подтверждённому отсутствию аллергии.",
  "Anote sustancia y reacción aportadas. Historia desconocida no equivale a ausencia de alergia.",
  "Notez la substance et la réaction fournies. Une histoire inconnue ne signifie pas absence d’allergie.",
  "سجّل المادة والتفاعل المذكورين. التاريخ المجهول لا يعني عدم وجود حساسية.",
  "बताए पदार्थ और प्रतिक्रिया लिखें। अज्ञात इतिहास का अर्थ एलर्जी का अभाव नहीं है।",
  "Registre substância e reação informadas. História desconhecida não significa ausência de alergia.",
  "Catat zat dan reaksi yang disebutkan. Riwayat tidak diketahui bukan berarti tidak ada alergi.",
  "Bildirilen madde ve reaksiyonu yazın. Bilinmeyen öykü alerji yokluğu değildir.",
  "记录已提供的过敏物及反应；过敏史不详不等于无过敏。"
 ],
 "examination": [
  "Use measured findings only. Check the supplied general appearance, temperature, BP, pulse, respiratory rate, SpO₂, skin, heart, lungs, abdomen, edema and neurological findings. Include other systems if examined; never fill empty items with reassuring findings.",
  "Опишите только фактические данные: общее состояние; температура, АД, пульс, ЧДД, SpO₂; кожа и слизистые; лимфоузлы; сердце; лёгкие; живот, печень и селезёнка; почки; стул и диурез; отёки; неврологический статус. Не заполняйте пустые пункты благополучными находками.",
  "Use solo hallazgos medidos: estado general, temperatura, PA, pulso, FR, SpO₂, piel, corazón, pulmones, abdomen, edema y neurología. No rellene los vacíos con hallazgos tranquilizadores.",
  "Uniquement les constatations disponibles : état général, température, PA, pouls, FR, SpO₂, peau, cœur, poumons, abdomen, œdèmes et neurologie. Ne complétez pas les rubriques vides par des résultats rassurants.",
  "استخدم النتائج الفعلية فقط: الحالة العامة والحرارة والضغط والنبض والتنفس وSpO₂ والجلد والقلب والرئتين والبطن والوذمة والأعصاب. لا تملأ البنود الناقصة بنتائج مطمئنة.",
  "केवल वास्तविक निष्कर्ष: सामान्य स्थिति, तापमान, BP, नाड़ी, श्वसन दर, SpO₂, त्वचा, हृदय, फेफड़े, पेट, सूजन और तंत्रिका परीक्षण। खाली बिंदुओं में आश्वस्त करने वाले निष्कर्ष न भरें।",
  "Use apenas achados disponíveis: estado geral, temperatura, PA, pulso, FR, SpO₂, pele, coração, pulmões, abdome, edema e neurologia. Não preencha lacunas com achados tranquilizadores.",
  "Hanya temuan nyata: keadaan umum, suhu, tekanan darah, nadi, napas, SpO₂, kulit, jantung, paru, perut, edema dan neurologi. Jangan isi bagian kosong dengan temuan yang menenangkan.",
  "Yalnızca gerçek bulgular: genel durum, ateş, tansiyon, nabız, solunum, SpO₂, cilt, kalp, akciğer, karın, ödem ve nöroloji. Boşluklara güven verici bulgular eklemeyin.",
  "仅写实际检查结果：一般情况、体温、血压、脉搏、呼吸、SpO₂、皮肤、心肺、腹部、水肿及神经系统。不得用令人安心的描述填补空项。"
 ],
 "assessment": [
  "Present the physician’s supplied assessment by problem. Keep provisional and confirmed diagnoses distinct, preserve uncertainty and disagreement, and retain diagnostic codes only if provided. Do not generate a new diagnosis.",
  "Изложите оценку врача по проблемам. Разделяйте предварительный и подтверждённый диагноз, сохраняйте сомнения и расхождения. Код диагноза — только если дан врачом; новый диагноз не придумывайте.",
  "Exponga la valoración del médico por problemas. Distinga diagnóstico provisional y confirmado, mantenga dudas y códigos aportados; no cree diagnósticos.",
  "Présentez l’évaluation du médecin par problème. Distinguez hypothèses et diagnostics confirmés, conservez incertitudes et codes fournis, sans nouveau diagnostic.",
  "اعرض تقييم الطبيب بحسب المشكلة. ميّز التشخيص المحتمل والمؤكد واحفظ الشك والخلاف والرموز المقدمة فقط، دون تشخيص جديد.",
  "चिकित्सक का दिया आकलन समस्या के अनुसार लिखें। संभावित और पुष्ट निदान अलग रखें, अनिश्चितता और दिए कोड बचाएँ; नया निदान न बनाएँ।",
  "Apresente a avaliação médica por problema. Distinga hipóteses e diagnósticos confirmados, preserve dúvidas e códigos fornecidos; não crie diagnósticos.",
  "Sajikan penilaian dokter per masalah. Bedakan dugaan dan diagnosis pasti, pertahankan ketidakpastian dan kode yang diberikan; jangan buat diagnosis baru.",
  "Hekimin değerlendirmesini sorunlara göre yazın. Ön ve kesin tanıyı ayırın, belirsizliği ve verilen kodları koruyun; yeni tanı üretmeyin.",
  "按问题记录医生已给出的评估，区分初步与确诊，保留不确定性和分歧；编码仅在已提供时写入，不产生新诊断。"
 ],
 "plan": [
  "Use a numbered list of the physician’s actual decisions: investigations, treatment, monitoring or referral. Preserve indication, timing, doses and stated prerequisites. Separate work completed from orders and proposals; do not add advice.",
  "Нумерованным списком оформите решения врача: обследования, лечение, контроль или направление. Сохраните цель, сроки, дозы и названные условия. Различайте выполненное, назначенное и предложенное; новых рекомендаций не добавляйте.",
  "Enumere decisiones del médico: pruebas, tratamiento, control o derivación. Mantenga indicación, plazos, dosis y requisitos; distinga realizado, indicado y propuesto.",
  "Numérotez les décisions du médecin : examens, traitement, surveillance ou orientation. Conservez indication, délais, doses et conditions ; séparez réalisé, prescrit et proposé.",
  "رقّم قرارات الطبيب: فحوص أو علاج أو متابعة أو إحالة. احفظ السبب والتوقيت والجرعات والشروط وميّز المنفذ والمطلوب والمقترح، دون إضافة نصائح.",
  "चिकित्सक के निर्णय क्रमांकित करें: जाँच, उपचार, निगरानी या रेफरल। कारण, समय, खुराक और शर्तें बचाएँ; पूरा, आदेशित और प्रस्तावित अलग रखें।",
  "Numere decisões médicas: exames, tratamento, monitorização ou encaminhamento. Preserve indicação, prazo, doses e condições; separe realizado, prescrito e proposto.",
  "Nomori keputusan dokter: pemeriksaan, terapi, pemantauan atau rujukan. Pertahankan alasan, waktu, dosis dan syarat; bedakan selesai, diperintahkan dan diusulkan.",
  "Hekimin tetkik, tedavi, izlem ve sevk kararlarını numaralandırın. Amaç, zaman, doz ve koşulları koruyun; yapılanı, isteneni ve önerileni ayırın.",
  "将医生的检查、治疗、监测或转诊决定编号列出，保留目的、时间、剂量及条件；区分已完成、已医嘱和拟议，不新增建议。"
 ],
 "followup": [
  "Include the stated review date or interval, clinician responsible, pending results and communication plan. Keep unarranged follow-up distinct from a confirmed appointment.",
  "Укажите согласованный срок или дату контроля, ответственного врача, ожидаемые результаты и способ связи — если они названы. Планируемый визит не превращайте в подтверждённую запись.",
  "Incluya fecha o intervalo, profesional responsable, resultados pendientes y comunicación aportados. Una visita propuesta no es una cita confirmada.",
  "Indiquez date ou délai, responsable, résultats en attente et communication fournis. Un suivi envisagé n’est pas un rendez-vous confirmé.",
  "اذكر موعد المتابعة والمسؤول والنتائج المنتظرة وخطة التواصل إن توفرت. لا تحوّل الزيارة المقترحة إلى موعد مؤكد.",
  "बताई समीक्षा तिथि या अंतराल, जिम्मेदार चिकित्सक, लंबित परिणाम और संपर्क लिखें। प्रस्तावित मुलाकात को पक्का अपॉइंटमेंट न बनाएँ।",
  "Inclua data ou intervalo, responsável, resultados pendentes e contato fornecidos. Visita proposta não é consulta confirmada.",
  "Cantumkan tanggal atau interval, penanggung jawab, hasil tertunda dan komunikasi yang disebutkan. Rencana kunjungan bukan janji yang pasti.",
  "Belirtilen kontrol tarihi veya aralığı, sorumlu hekim, beklenen sonuç ve iletişimi yazın. Planlanan kontrolü kesin randevuya dönüştürmeyin.",
  "记录已给出的复诊日期或间隔、负责医生、待回报结果和联系方式；拟复诊不等于已预约。"
 ],
 "results": [
  "Group actual test results by clinical topic. Retain date, value, unit, reference interval and comparison when supplied. Describe trends only with matching observations; keep pending tests separate and do not infer urgency or a diagnosis.",
  "Сгруппируйте имеющиеся результаты по клиническим темам. Сохраните даты, значения, единицы, референсы и сравнение. Динамику показывайте только по сопоставимым данным; ожидаемые исследования — отдельно. Не выводите новую срочность или диагноз.",
  "Agrupe resultados por tema; conserve fecha, valor, unidad, referencia y comparación. Tendencias solo con datos comparables; pendientes aparte, sin inferir urgencia o diagnóstico.",
  "Regroupez les résultats par thème, avec date, valeur, unité, référence et comparaison. Tendances seulement sur données comparables ; examens en attente à part, sans déduire urgence ou diagnostic.",
  "جمّع النتائج حسب الموضوع مع التاريخ والقيمة والوحدة والمجال المرجعي والمقارنة. الاتجاهات من بيانات قابلة للمقارنة فقط؛ افصل المنتظر ولا تستنتج تشخيصًا أو استعجالًا.",
  "परिणाम विषयवार लिखें; तारीख, मान, इकाई, संदर्भ और तुलना बचाएँ। तुलनीय डेटा से ही प्रवृत्ति लिखें; लंबित जाँच अलग, नया निदान या तात्कालिकता नहीं।",
  "Agrupe resultados por tema; preserve data, valor, unidade, referência e comparação. Tendências apenas com dados comparáveis; pendências separadas, sem inferir urgência ou diagnóstico.",
  "Kelompokkan hasil menurut topik; pertahankan tanggal, nilai, satuan, acuan dan pembanding. Tren hanya dari data sebanding; hasil tertunda terpisah, tanpa diagnosis atau urgensi baru.",
  "Sonuçları konuya göre tarih, değer, birim, referans ve karşılaştırmayla yazın. Eğilimi yalnız karşılaştırılabilir verilerle belirtin; beklenenleri ayırın, aciliyet veya tanı çıkarmayın.",
  "按主题归类实际结果，保留日期、数值、单位、参考范围和对照。仅用可比数据描述趋势，待查项目另列，不推断新的诊断或紧急程度。"
 ],
 "interval": [
  "Start with what changed since the last review: symptoms, function, treatment response, tolerance and intervening events. Identify patient, family or staff reports only when the source is stated; avoid repeating unchanged history.",
  "Начните с изменений после предыдущего осмотра: симптомы, функция, ответ и переносимость лечения, новые события. Сообщения пациента, семьи и персонала различайте только при известном источнике. Не повторяйте весь прежний анамнез.",
  "Comience con cambios: síntomas, función, respuesta, tolerancia y eventos. Atribuya informes solo con fuente conocida; no repita toda la historia.",
  "Commencez par les changements : symptômes, fonction, réponse, tolérance et événements. Attribuez les propos seulement si leur source est connue ; évitez de répéter l’historique.",
  "ابدأ بالتغيرات في الأعراض والوظيفة والاستجابة والتحمل والأحداث الجديدة. انسب التقارير فقط إذا كان مصدرها معروفًا، ولا تكرر التاريخ كاملًا.",
  "पिछली समीक्षा से बदले लक्षण, कार्यक्षमता, प्रतिक्रिया, सहनशीलता और घटनाएँ पहले लिखें। स्रोत ज्ञात होने पर ही कथन का श्रेय दें; पुराना इतिहास न दोहराएँ।",
  "Comece pelas mudanças em sintomas, função, resposta, tolerância e eventos. Atribua relatos apenas com fonte conhecida; não repita toda a história.",
  "Awali perubahan gejala, fungsi, respons, toleransi dan kejadian baru. Atribusikan laporan hanya jika sumber jelas; jangan ulang seluruh riwayat.",
  "Önceki kontrolden beri belirti, işlev, yanıt, tolerans ve olay değişiklikleriyle başlayın. Kaynak biliniyorsa belirtin; tüm öyküyü tekrarlamayın.",
  "先写上次评估后的症状、功能、疗效、耐受性及事件变化。来源明确时才归属患者、家属或医护报告，避免重复全部旧史。"
 ],
 "course": [
  "Outline the episode chronologically and by problem: reason for care, key findings, treatments, procedures, consultations and response. Retain unresolved issues and pending results; do not invent a complication-free course.",
  "Кратко опишите течение по времени и проблемам: причина обращения или госпитализации, значимые находки, лечение, процедуры, консультации и эффект. Сохраните нерешённые вопросы и ожидаемые результаты; не утверждайте отсутствие осложнений без данных.",
  "Resuma por tiempo y problemas: motivo, hallazgos, tratamiento, procedimientos, consultas y respuesta. Mantenga problemas abiertos y resultados pendientes; no asuma ausencia de complicaciones.",
  "Résumez par chronologie et problèmes : motif, résultats, traitements, gestes, avis et réponse. Conservez les questions non résolues ; n’inventez pas l’absence de complications.",
  "لخّص التسلسل والمشكلات: سبب الرعاية والنتائج والعلاج والإجراءات والاستشارات والاستجابة. احفظ المسائل العالقة ولا تفترض عدم المضاعفات.",
  "कारण, मुख्य निष्कर्ष, उपचार, प्रक्रियाएँ, परामर्श और प्रतिक्रिया समय व समस्या के अनुसार लिखें। अनसुलझे मुद्दे बचाएँ; जटिलताएँ न होने का अनुमान न लगाएँ।",
  "Resuma por tempo e problema: motivo, achados, tratamentos, procedimentos, consultas e resposta. Preserve pendências; não presuma ausência de complicações.",
  "Ringkas urutan dan masalah: alasan, temuan, terapi, tindakan, konsultasi dan respons. Pertahankan persoalan belum selesai; jangan anggap tanpa komplikasi.",
  "Neden, önemli bulgular, tedavi, işlem, konsültasyon ve yanıtı zaman ve soruna göre özetleyin. Açık konuları koruyun; komplikasyonsuz seyir varsaymayın.",
  "按时间和问题概述就诊原因、主要发现、治疗、操作、会诊及反应，保留未解决问题和待回报结果，不假定无并发症。"
 ],
 "disposition": [
  "Use only the supplied clinical or functional condition, destination and remaining barriers. Do not infer stability or readiness for discharge.",
  "Укажите описанное клиническое или функциональное состояние, дальнейший маршрут и оставшиеся препятствия. Не выводите стабильность или готовность к выписке самостоятельно.",
  "Use solo estado clínico o funcional, destino y barreras aportados. No infiera estabilidad ni aptitud para el alta.",
  "Uniquement l’état clinique ou fonctionnel, l’orientation et les obstacles fournis. Ne déduisez pas stabilité ou aptitude à sortir.",
  "اذكر الحالة السريرية أو الوظيفية والوجهة والعوائق المقدمة فقط، دون افتراض الاستقرار أو الجاهزية للخروج.",
  "केवल बताई नैदानिक या कार्यात्मक स्थिति, गंतव्य और बाधाएँ लिखें। स्थिरता या छुट्टी की तैयारी न मानें।",
  "Use apenas estado clínico ou funcional, destino e barreiras fornecidos. Não infira estabilidade ou prontidão para alta.",
  "Hanya kondisi klinis atau fungsi, tujuan dan hambatan yang tersedia. Jangan simpulkan stabil atau siap pulang.",
  "Yalnız verilen klinik/işlevsel durumu, hedefi ve engelleri kullanın. Stabilite veya taburculuğa hazır olmayı çıkarmayın.",
  "仅记录已提供的临床或功能状况、去向与障碍，不推断病情稳定或适宜出院。"
 ],
 "administrative": [
  "Include only the supplied recipient, purpose, specific clinical question, requested action and available attachments. Use the physician’s local form when provided; add no insurance identifiers, legal assertions, urgency or contact details by default.",
  "Укажите только известного адресата, цель, конкретный клинический вопрос, запрошенное действие и реальные приложения. При наличии используйте местную форму врача. Страховые номера, юридические утверждения, срочность и контакты не добавляйте по умолчанию.",
  "Incluya solo destinatario, finalidad, pregunta, acción y adjuntos aportados. Respete el formulario local; no añada datos de seguros, afirmaciones legales, urgencia o contactos.",
  "Incluez seulement destinataire, objectif, question, action et pièces fournis. Respectez le formulaire local ; n’ajoutez ni identifiants d’assurance, ni affirmation juridique, urgence ou coordonnées.",
  "أدرج الجهة والغرض والسؤال والإجراء المطلوب والمرفقات المتاحة فقط. احترم النموذج المحلي ولا تضف أرقام تأمين أو ادعاءات قانونية أو استعجالًا أو اتصالات.",
  "केवल दिए प्राप्तकर्ता, उद्देश्य, प्रश्न, अनुरोध और संलग्नक लिखें। स्थानीय फ़ॉर्म रखें; बीमा पहचान, कानूनी दावे, तात्कालिकता या संपर्क न जोड़ें।",
  "Inclua apenas destinatário, objetivo, pergunta, ação e anexos fornecidos. Respeite o formulário local; não acrescente seguros, afirmações legais, urgência ou contatos.",
  "Hanya penerima, tujuan, pertanyaan, tindakan dan lampiran yang tersedia. Ikuti formulir lokal; jangan tambah identitas asuransi, klaim hukum, urgensi atau kontak.",
  "Yalnız verilen alıcı, amaç, soru, talep ve ekleri kullanın. Yerel forma uyun; sigorta kimliği, hukuki iddia, aciliyet veya iletişim eklemeyin.",
  "仅填写已提供的收件人、目的、具体临床问题、请求事项和实际附件。遵循医生的本地表单，默认不增添保险编号、法律断言、紧急程度或联系方式。"
 ],
 "patient": [
  "Address the patient with short sentences and everyday language. Explain only the supplied diagnosis and approved plan: what to do, how to take the listed medicines, agreed follow-up and warning signs actually discussed. Do not invent targets, recovery times or additional advice.",
  "Пишите для пациента короткими понятными фразами. Объясните только указанный диагноз и план врача: что делать, как принимать перечисленные лекарства, когда прийти на контроль и какие тревожные признаки уже обсуждены. Не добавляйте новые цели, сроки восстановления или советы.",
  "Diríjase al paciente con frases breves. Explique solo diagnóstico, plan, medicación, seguimiento y señales de alarma aportados. No invente objetivos, recuperación ni consejos.",
  "Adressez-vous au patient avec des phrases courtes. Expliquez seulement diagnostic, plan, médicaments, suivi et signes d’alerte fournis, sans nouveaux objectifs, délais ou conseils.",
  "خاطب المريض بجمل قصيرة ولغة سهلة. اشرح التشخيص والخطة والأدوية والمتابعة والعلامات التحذيرية المذكورة فقط، دون أهداف أو مدد تعافٍ أو نصائح إضافية.",
  "रोगी को छोटे सरल वाक्यों में दिया निदान, योजना, दवा, अनुवर्ती और बताए चेतावनी संकेत समझाएँ। नए लक्ष्य, स्वस्थ होने का समय या सुझाव न जोड़ें।",
  "Fale ao paciente com frases curtas. Explique somente diagnóstico, plano, medicamentos, seguimento e alertas fornecidos, sem novas metas, prazos de recuperação ou conselhos.",
  "Gunakan kalimat singkat dan bahasa awam untuk pasien. Jelaskan diagnosis, rencana, obat, kontrol dan tanda bahaya yang disebutkan saja; jangan tambah target, waktu pulih atau saran.",
  "Hastaya kısa ve sade cümlelerle verilen tanı, plan, ilaç, kontrol ve uyarıları anlatın. Yeni hedef, iyileşme süresi veya öneri eklemeyin.",
  "用简短易懂的语言面向患者，仅解释已给出的诊断、医生计划、用药、复诊和已讨论的警示症状，不新增目标、恢复时间或建议。"
 ],
 "correction": [
  "State the supplied purpose, the exact fact being added or corrected, relevant encounter/addendum dates and the documented consequence. Keep the original record distinct; do not invent an examination, supervision, participation or attestation.",
  "Укажите цель дополнения, какой именно факт добавлен или исправлен, даты исходной записи и дополнения — если даны — и зафиксированное последствие. Не переписывайте исходную запись; не приписывайте осмотр, участие, проверку или заверение.",
  "Indique motivo, hecho añadido o corregido, fechas y consecuencia aportadas. Distinga el registro original; no invente examen, supervisión o participación.",
  "Indiquez motif, fait ajouté ou corrigé, dates et conséquence fournis. Distinguez la note d’origine ; n’inventez pas examen, supervision ou participation.",
  "اذكر الغرض والحقيقة المضافة أو المصححة والتواريخ والنتيجة الموثقة. افصل السجل الأصلي ولا تختلق فحصًا أو إشرافًا أو مشاركة أو إقرارًا.",
  "उद्देश्य, जोड़ा या सुधारा तथ्य, दी तारीखें और दर्ज परिणाम लिखें। मूल रिकॉर्ड अलग रखें; परीक्षण, पर्यवेक्षण या सहभागिता न बनाएँ।",
  "Indique motivo, fato acrescentado ou corrigido, datas e consequência fornecidos. Distinga o registro original; não invente exame, supervisão ou participação.",
  "Tulis tujuan, fakta tambahan atau koreksi, tanggal dan dampak yang dicatat. Bedakan catatan asli; jangan buat pemeriksaan, supervisi atau partisipasi.",
  "Amaç, eklenen veya düzeltilen olgu, verilen tarihler ve kaydedilmiş sonucu yazın. İlk kaydı ayırın; muayene, gözetim veya katılım üretmeyin.",
  "写明补充目的、具体新增或更正事实、已给出的原记录及补记日期和记录中的影响。区分原记录，不虚构检查、监督、参与或证明。"
 ],
 "missing": [
  "List only concrete gaps or contradictory statements relevant to this document. Identify what needs clinician clarification without resolving it or adding a generic checklist.",
  "Кратко перечислите только конкретные пробелы и противоречия, значимые для этой записи. Обозначьте, что уточнить у врача, не устраняя расхождение самостоятельно и не добавляя общий чек-лист.",
  "Enumere solo vacíos o contradicciones relevantes y qué aclarar con el médico. No los resuelva ni añada una lista genérica.",
  "Listez seulement les lacunes ou contradictions pertinentes à clarifier avec le médecin, sans les résoudre ni ajouter une liste générique.",
  "اذكر النواقص أو التناقضات ذات الصلة وما يحتاج توضيح الطبيب فقط، دون حسمها أو إضافة قائمة عامة.",
  "केवल इस दस्तावेज़ से संबंधित कमी या विरोध और चिकित्सक से क्या पूछना है लिखें। स्वयं समाधान या सामान्य जाँचसूची न जोड़ें।",
  "Liste apenas lacunas ou contradições pertinentes e o que esclarecer com o médico, sem resolvê-las nem acrescentar lista genérica.",
  "Daftar hanya kekurangan atau pertentangan terkait dan apa yang perlu ditanyakan ke dokter. Jangan selesaikan sendiri atau tambah daftar umum.",
  "Yalnız bu belgeyle ilgili eksik ve çelişkileri, hekimden neyin açıklanacağını yazın. Kendiniz çözmeyin, genel liste eklemeyin.",
  "仅列与本文书有关的具体缺失或矛盾及需向医生核实的内容，不自行消除冲突或添加通用清单。"
 ],
 "consent": [
  "Include this section only if the physician supplied what was discussed and the patient’s actual response. A template does not establish agreement or a signature.",
  "Раздел включается, только если врач сообщил, что обсуждалось и какой ответ дал пациент. Наличие шаблона не подтверждает согласие или подпись.",
  "Incluya solo si constan lo discutido y la respuesta real del paciente. La plantilla no demuestra consentimiento ni firma.",
  "Incluez seulement si le contenu discuté et la réponse du patient sont fournis. Le modèle ne prouve ni accord ni signature.",
  "أدرجه فقط إذا ذُكر ما نوقش ورد المريض الفعلي. القالب لا يثبت موافقة أو توقيعًا.",
  "केवल तब जोड़ें जब चर्चा और रोगी की वास्तविक प्रतिक्रिया दी हो। टेम्पलेट सहमति या हस्ताक्षर का प्रमाण नहीं है।",
  "Inclua apenas se a discussão e a resposta real do paciente foram fornecidas. O modelo não comprova consentimento ou assinatura.",
  "Sertakan hanya jika pembahasan dan tanggapan nyata pasien diberikan. Templat bukan bukti persetujuan atau tanda tangan.",
  "Yalnız görüşülen konu ve hastanın gerçek yanıtı verilmişse ekleyin. Şablon onay veya imza kanıtı değildir.",
  "仅在医生提供讨论内容及患者实际答复时纳入；模板本身不代表知情同意或签名。"
 ]
} as const;

type ExtraSection=keyof typeof titles;
type Section=ExtensionSection|ExtraSection;
const structures:Record<ExtensionKind,readonly Section[]>={
 initial:['complaint','illness','background','medicines','allergies','examination','assessment','testsPlan','treatment','followup','consent'],
 followup:['reason','interval','medicines','examination','results','assessment','plan','followup'],
 scribe:['history','examination','assessment','plan','followup'],
 progress:['interval','examination','results','assessment','plan','disposition'],
 discharge:['diagnoses','course','condition','medicationChanges','followup'],
 consultation:['question','history','examination','results','assessment','recommendations','followup'],
 referral:['recipient','question','history','results','medicines','urgency','attachments'],
 reconciliation:['currentMedicines','newMedicines','changedMedicines','stoppedMedicines','discrepancies','missing'],
 dischargeInstructions:['reason','medicationChanges','instructions','followup','warnings'],
 education:['topic','explanation','instructions','medicines','followup','warnings'],
 prechart:['reason','history','interval','results','medicines','plan','questions','missing'],
 results:['results','assessment','plan','followup','missing'],
 addendum:['reason','additionalFacts','correction','impact'],
 letter:['recipient','purpose','history','physicianDecision','requestedAction'],
};
const hintGroups:Partial<Record<Section,keyof typeof guidance>>={
 complaint:'history',illness:'history',history:'history',background:'background',
 medicines:'medicines',currentMedicines:'medicines',newMedicines:'medicines',changedMedicines:'medicines',stoppedMedicines:'medicines',medicationChanges:'medicines',
 allergies:'allergies',examination:'examination',assessment:'assessment',diagnoses:'assessment',
 testsPlan:'plan',treatment:'plan',plan:'plan',recommendations:'plan',physicianDecision:'plan',
 followup:'followup',results:'results',interval:'interval',course:'course',disposition:'disposition',condition:'disposition',
 recipient:'administrative',purpose:'administrative',question:'administrative',urgency:'administrative',attachments:'administrative',requestedAction:'administrative',
 instructions:'patient',warnings:'patient',topic:'patient',explanation:'patient',
 additionalFacts:'correction',correction:'correction',impact:'correction',discrepancies:'missing',missing:'missing',questions:'missing',consent:'consent',
};
const specificGuidance={
 "complaint": [
  "State the main reason for today’s visit and the complaints actually reported, in one short paragraph.",
  "Коротко укажите причину сегодняшнего обращения и фактически сообщённые жалобы, одним связным абзацем."
 ],
 "illness": [
  "Describe onset and progression, relevant positive and negative symptoms, prior tests or care and the reported response. Keep a single coherent chronology rather than a list of unrelated phrases.",
  "Опишите начало и развитие заболевания, существенные положительные и отрицательные симптомы, проведённые исследования или лечение и их эффект. Соблюдайте последовательность событий; текст — связным абзацем."
 ],
 "newMedicines": [
  "List only medicines the clinician explicitly started. Preserve the supplied dose, unit, route, frequency and duration. A possible future option is not a started medicine.",
  "Перечислите только препараты, которые врач явно назначил впервые. Сохраните сообщённые дозу, единицы, путь, кратность и длительность. Возможный вариант на будущее не является новым назначением."
 ],
 "currentMedicines": [
  "List medicines actually being taken and who supplied the list. Include the exact regimen when known; do not classify a medicine mentioned in a question as current treatment.",
  "Перечислите фактически принимаемые препараты и источник списка. Укажите точную схему, если она известна. Упоминание лекарства в вопросе не означает, что пациент его принимает."
 ],
 "changedMedicines": [
  "Show the supplied previous regimen → clinician’s new regimen, with the stated reason. Preserve unclear doses as unresolved; do not choose one from conflicting records.",
  "Покажите прежнюю схему → новую схему врача и указанную причину изменения. Неясные дозы оставьте неуточнёнными; не выбирайте одну из противоречащих записей."
 ],
 "stoppedMedicines": [
  "Include explicit discontinuation decisions and the supplied reason. Distinguish a clinician’s stop order from the patient reporting missed doses or nonuse.",
  "Укажите явные решения об отмене и названную причину. Отделите отмену врачом от сообщения пациента о пропусках или самостоятельном прекращении приёма."
 ],
 "medicationChanges": [
  "Separate continued, newly started, changed and stopped medicines. For changes retain the supplied old and new regimen. Do not invent discharge prescriptions or fill absent doses.",
  "Отдельно перечислите продолженные, впервые назначенные, изменённые и отменённые препараты. При изменении сохраните старую и новую схему. Не создавайте выписные назначения и не достраивайте дозировки."
 ],
 "discrepancies": [
  "Describe exactly which medication lists disagree, who reported adherence or adverse effects, and what still needs checking. Do not settle the discrepancy or make a treatment recommendation.",
  "Опишите, какие именно списки лекарств расходятся, кто сообщил о приёме или нежелательных явлениях и что ещё нужно сверить. Не устраняйте противоречие и не предлагайте новую терапию."
 ],
 "diagnoses": [
  "List the discharge diagnoses supplied by the clinician. Identify the principal diagnosis, complications and comorbidities only when their status is documented.",
  "Перечислите выписные диагнозы, указанные врачом. Основной диагноз, осложнения и сопутствующие заболевания выделяйте только при зафиксированном статусе."
 ],
 "testsPlan": [
  "Number the investigations actually ordered or proposed by the physician, with the supplied purpose and timing. Keep available results in their own section; do not add tests.",
  "Нумерованным списком приведите обследования, назначенные или предложенные врачом, с указанными целью и сроками. Имеющиеся результаты отделяйте от будущих обследований; новые исследования не добавляйте."
 ],
 "treatment": [
  "Number the physician’s treatment decisions. Preserve supplied drug names, dose and unit, route, frequency and duration; include activity, diet or other care only if stated. Do not generate additional medicines, brands or procedures.",
  "Нумерованным списком оформите назначения врача. Сохраните названия препаратов, дозы и единицы, путь, кратность и длительность; режим, питание и другие меры — если они даны. Дополнительные лекарства, торговые названия и процедуры не подбирайте."
 ],
 "question": [
  "State the specific reason for consultation or referral and the question the clinician wants answered. Do not replace it with a general specialty label.",
  "Укажите конкретную причину консультации или направления и вопрос, на который врач хочет получить ответ. Не заменяйте его одним названием специальности."
 ],
 "recipient": [
  "Use the supplied addressee, organisation or specialty and reference details. Leave unidentified recipients unspecified; do not invent names or contacts.",
  "Укажите известного адресата, организацию или специальность и необходимые реквизиты. Неизвестного адресата не придумывайте; ФИО и контакты не достраивайте."
 ],
 "urgency": [
  "Include urgency and the requested review interval only when the referring physician stated them. Do not assign a new urgent category.",
  "Срочность и срок консультации указывайте, только если их назвал направляющий врач. Новую категорию срочности не присваивайте."
 ],
 "attachments": [
  "List only the documents or studies the physician confirms are attached or available. A proposed investigation is not an existing attachment.",
  "Перечислите только документы или исследования, наличие которых врач подтвердил. Предложенное обследование не является уже имеющимся приложением."
 ],
 "recommendations": [
  "Separate the consultant’s supplied recommendations from work already completed. Keep the clinical question in focus; do not create recommendations on the consultant’s behalf.",
  "Отделите сообщённые рекомендации консультанта от уже выполненных действий. Сохраняйте связь с вопросом консультации; не создавайте рекомендации от имени специалиста."
 ],
 "warnings": [
  "Include only warning symptoms and the corresponding action that were actually explained by the clinician. Separate emergency help from a routine call only if that distinction was supplied.",
  "Включите только тревожные симптомы и действия, которые врач действительно объяснил. Разделяйте экстренную помощь и обычное обращение, только если такое разграничение дано."
 ],
 "additionalFacts": [
  "Record the exact newly supplied fact and identify its source or date when known. Keep it separate from what the original note already said.",
  "Запишите точный новый факт, его источник или дату — если известны. Отделите дополнение от того, что уже было в исходной записи."
 ],
 "correction": [
  "State what the earlier note said and the precise correction now supplied. Do not silently replace the original record or change its meaning.",
  "Укажите, что было записано ранее и какое точное исправление сообщил врач. Исходную запись не подменяйте молча и не меняйте её смысл."
 ],
 "impact": [
  "Include the clinician’s documented explanation of whether this correction changes the assessment or plan. Do not infer a new clinical consequence.",
  "Укажите сообщённое врачом влияние исправления на оценку или план. Новое клиническое последствие самостоятельно не выводите."
 ]
} as const;
export function noteSectionHeadings(kind:ExtensionKind,locale:string){const index=LIVE_LANGS.indexOf(locale as typeof LIVE_LANGS[number]),i=index<0?0:index;return structures[kind].map(id=>({id,title:Object.hasOwn(titles,id)?titles[id as ExtraSection][i]:extensionHeading(locale,id as ExtensionSection)}));}
export function detailedNoteTemplate(kind:ExtensionKind,locale:string){
 const index=LIVE_LANGS.indexOf(locale as typeof LIVE_LANGS[number]),i=index<0?0:index;
 return structures[kind].map(id=>{
  const heading=Object.hasOwn(titles,id)?titles[id as ExtraSection][i]:extensionHeading(locale,id as ExtensionSection);
  const specific=specificGuidance[id as keyof typeof specificGuidance];
  const group=id==='reason'?(kind==='addendum'?'correction':kind==='dischargeInstructions'?'patient':'history'):hintGroups[id]??'administrative';
  const hint=specific&&i<2?specific[i]:guidance[group][i];
  return heading+':\n('+hint+')';
 }).join('\n\n');
}
/** Only untouched old auto-generated scaffolds migrate; physician text, personal forms and generated notes remain verbatim. */
export function upgradeEmptyNoteTemplate(value:ExtensionState):ExtensionState{
 const old=EXTENSION_TEMPLATES[value.kind].map(id=>extensionHeading(value.locale,id)+':\n').join('\n');
 if(value.template!==old||value.notes.trim()||value.transcript.trim()||value.region||value.form||value.document.sourceSnapshot||value.document.sections.some(section=>section.text.trim()))return value;
 return {...value,template:detailedNoteTemplate(value.kind,value.locale)};
}
/** A pasted untouched template is structure, not encounter information and must not buy a model call. */
export function hasNoteEvidence(input:string,template:string,editableTemplate=false){
 const normalize=(line:string)=>line.trim().replace(/\s+/g,' ');
 const body=(text:string)=>text.split(/\r?\n/).map(normalize).filter(line=>line&&!/[:：]$/.test(line)&&!/^[_\s.:：…-]+$/.test(line));
 const current=body(input),original=body(template),scaffold=new Set(original);
 if(current.some(line=>!scaffold.has(line)))return true;
 return editableTemplate&&current.join('\n')!==original.join('\n')&&current.some(line=>line.length>3&&!/_+|\.\.\.|^\(.+\)$/.test(line));
}

/** Remove only unchanged helper lines from a pasted scaffold. Physician additions, including parenthesized clinical notes, remain intact. */
export function noteEvidence(input:string,template:string){
 const normalized=(line:string)=>line.trim().replace(/\s+/g,' '),helpers=new Set(template.split(/\r?\n/).map(normalized).filter(line=>/^\(.+\)$/.test(line)));
 return input.split(/\r?\n/).filter(line=>!helpers.has(normalized(line))).join('\n');
}
