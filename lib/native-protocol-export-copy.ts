const copy:Record<string,{title:string;print:string;back:string}>={
 ru:{title:'Протокол осмотра',print:'Печать / сохранить PDF',back:'Вернуться в редактор'},
 en:{title:'Clinical note',print:'Print / save PDF',back:'Return to editor'},
 es:{title:'Nota clínica',print:'Imprimir / guardar PDF',back:'Volver al editor'},
 fr:{title:'Compte rendu clinique',print:'Imprimer / enregistrer en PDF',back:'Retour à l’éditeur'},
 ar:{title:'مذكرة سريرية',print:'طباعة / حفظ PDF',back:'العودة إلى المحرر'},
 hi:{title:'नैदानिक नोट',print:'प्रिंट / PDF सहेजें',back:'संपादक पर लौटें'},
 'pt-BR':{title:'Nota clínica',print:'Imprimir / salvar PDF',back:'Voltar ao editor'},
 id:{title:'Catatan klinis',print:'Cetak / simpan PDF',back:'Kembali ke editor'},
 ms:{title:'Nota klinikal',print:'Cetak / simpan PDF',back:'Kembali ke penyunting'},
 tr:{title:'Klinik not',print:'Yazdır / PDF kaydet',back:'Düzenleyiciye dön'},
 'zh-CN':{title:'临床记录',print:'打印 / 保存 PDF',back:'返回编辑器'},
};
const downloadErrors:Record<string,string>={
 ru:'Не удалось скачать документ. Правка остаётся в редакторе.',
 en:'Download failed. The edited text remains in the editor.',
 es:'No se pudo descargar. El texto editado permanece en el editor.',
 fr:'Échec du téléchargement. Le texte modifié reste dans l’éditeur.',
 ar:'تعذر التنزيل. يبقى النص المعدل في المحرر.',
 hi:'डाउनलोड विफल रहा। संपादित पाठ संपादक में सुरक्षित है।',
 'pt-BR':'Falha no download. O texto editado permanece no editor.',
 id:'Unduhan gagal. Teks yang diedit tetap ada di editor.',
 ms:'Muat turun gagal. Teks yang disunting kekal dalam penyunting.',
 tr:'İndirme başarısız. Düzenlenen metin düzenleyicide kalır.',
 'zh-CN':'下载失败。编辑后的文本仍保留在编辑器中。',
};
export function nativeProtocolExportCopy(locale:string){return {...(copy[locale]??copy.en),downloadError:downloadErrors[locale]??downloadErrors.en};}
