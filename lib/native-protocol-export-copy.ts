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
export function nativeProtocolExportCopy(locale:string){return copy[locale]??copy.en;}
