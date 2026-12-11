export type HubServiceId='biomcp'|'amboss'|'doximity'|'openevidence'|'pubmed'|'trials'|'huggingface'|'dailymed'|'clinvar'|'cpic'|'bmj'|'uptodate'|'totalsegmentator'|'icobrain'|'qure'|'heidi'|'dorascribe'|'mdcalc'|'liverpool'|'aidoc'|'viz'|'pmcardio'|'visualdx';
export type HubTask='evidence'|'guidance'|'imaging'|'genetics'|'medicines'|'documentation'|'calculators'|'interactions'|'ecgAnalysis'|'skin';
export interface HubService {
 id:HubServiceId;name:string;task:HubTask;url:string;documentation:string;
 access:'open'|'personal'|'organization'|'model-dependent';
 route:'external'|'partner'|'model-dependent';
 integrationUrl?:string;
 description?:'scribeHelp'|'calculatorHelp'|'interactionHelp'|'enterpriseHelp'|'pmcardioHelp'|'visualdxHelp';
 verifiedOn:'2026-12-03';
}
/** Official destinations only. A documented API is not an implemented connector or clinical validation. */
export const HUB_SERVICES:readonly HubService[]=[
 {id:'biomcp',name:'BioMCP · Europe PMC',task:'evidence',url:'https://biomcp.org/',documentation:'https://biomcp.org/reference/source-licensing/',access:'open',route:'external',verifiedOn:'2026-12-03'},
 {id:'amboss',name:'AMBOSS · AI Mode / LiSA',task:'guidance',url:'https://www.amboss.com/',documentation:'https://www.amboss.com/int/healthcare-integrations',access:'personal',route:'partner',verifiedOn:'2026-12-03'},
 {id:'doximity',name:'Doximity · Ask',task:'guidance',url:'https://www.doximity.com/ask',documentation:'https://doximity-marketing.doximity.com/api/ask',access:'personal',route:'partner',verifiedOn:'2026-12-03'},
 {id:'openevidence',name:'OpenEvidence',task:'evidence',url:'https://www.openevidence.com/',documentation:'https://portal.openevidence.com/',access:'personal',route:'partner',verifiedOn:'2026-12-03'},
 {id:'pubmed',name:'PubMed · Europe PMC',task:'evidence',url:'https://europepmc.org/',documentation:'https://europepmc.org/RestfulWebService',access:'open',route:'external',verifiedOn:'2026-12-03'},
 {id:'trials',name:'ClinicalTrials.gov',task:'evidence',url:'https://clinicaltrials.gov/',documentation:'https://clinicaltrials.gov/data-api/about-api',access:'open',route:'external',verifiedOn:'2026-12-03'},
 {id:'huggingface',name:'Hugging Face',task:'imaging',url:'https://huggingface.co/',documentation:'https://huggingface.co/docs/inference-providers/index',access:'model-dependent',route:'model-dependent',verifiedOn:'2026-12-03'},
 {id:'dailymed',name:'DailyMed',task:'medicines',url:'https://dailymed.nlm.nih.gov/',documentation:'https://dailymed.nlm.nih.gov/dailymed/webservices-help/v2/spls_api.cfm',access:'open',route:'external',verifiedOn:'2026-12-03'},
 {id:'clinvar',name:'ClinVar · Ensembl VEP',task:'genetics',url:'https://www.ncbi.nlm.nih.gov/clinvar/',documentation:'https://rest.ensembl.org/documentation/info/vep_hgvs_get',access:'open',route:'external',verifiedOn:'2026-12-03'},
 {id:'cpic',name:'ClinPGx · CPIC',task:'genetics',url:'https://www.clinpgx.org/cpic/guidelines',documentation:'https://api.cpicpgx.org/',access:'open',route:'external',verifiedOn:'2026-12-03'},
 {id:'bmj',name:'BMJ Best Practice',task:'guidance',url:'https://bestpractice.bmj.com/',documentation:'https://bestpractice.bmj.com/info/integration/',access:'personal',route:'partner',verifiedOn:'2026-12-03'},
 {id:'uptodate',name:'UpToDate',task:'guidance',url:'https://www.uptodate.com/',documentation:'https://www.wolterskluwer.com/en/solutions/uptodate/about/ehr-integration',access:'personal',route:'partner',verifiedOn:'2026-12-03'},
 {id:'totalsegmentator',name:'TotalSegmentator',task:'imaging',url:'https://totalsegmentator.com/',documentation:'https://github.com/wasserth/TotalSegmentator',access:'model-dependent',route:'model-dependent',verifiedOn:'2026-12-03'},
 {id:'icobrain',name:'icobrain',task:'imaging',url:'https://www.icometrix.com/',documentation:'https://files.icometrix.com/Public-images/icobrain-MRI-workflow-and-guidelines.pdf',access:'organization',route:'partner',verifiedOn:'2026-12-03'},
 {id:'qure',name:'Qure.ai · qXR',task:'imaging',url:'https://www.qure.ai/us/product/qxr',documentation:'https://documentation.qure.ai/',access:'organization',route:'partner',verifiedOn:'2026-12-03'},
 {id:'heidi',name:'Heidi · Scribe',task:'documentation',description:'scribeHelp',url:'https://www.heidihealth.com/en-us/scribe',documentation:'https://support.heidihealth.com/en/articles/8885059-what-is-heidi',access:'personal',route:'external',verifiedOn:'2026-12-03'},
 {id:'dorascribe',name:'Dorascribe',task:'documentation',description:'scribeHelp',url:'https://dorascribe.ai/',documentation:'https://dorascribe.ai/',access:'personal',route:'external',verifiedOn:'2026-12-03'},
 {id:'mdcalc',name:'MDCalc',task:'calculators',description:'calculatorHelp',url:'https://www.mdcalc.com/',documentation:'https://www.mdcalc.com/about-us',access:'open',route:'external',verifiedOn:'2026-12-03'},
 {id:'liverpool',name:'Liverpool · HIV Drug Interactions',task:'interactions',description:'interactionHelp',url:'https://www.hiv-druginteractions.org/',documentation:'https://www.hiv-druginteractions.org/',access:'open',route:'external',verifiedOn:'2026-12-03'},
 {id:'aidoc',name:'Aidoc',task:'imaging',description:'enterpriseHelp',url:'https://www.aidoc.com/solutions/radiology/',documentation:'https://www.aidoc.com/platform/systems-integrations/',access:'organization',route:'partner',verifiedOn:'2026-12-03'},
 {id:'viz',name:'Viz.ai · Radiology',task:'imaging',description:'enterpriseHelp',url:'https://www.viz.ai/radiology',documentation:'https://www.viz.ai/',access:'organization',route:'partner',verifiedOn:'2026-12-03'},
 {id:'pmcardio',name:'PMcardio · Powerful Medical',task:'ecgAnalysis',description:'pmcardioHelp',url:'https://www.powerfulmedical.com/',documentation:'https://help.powerfulmedical.com/pmcardio-individuals/getting-started/how-to-start-using-pmcardio-for-individuals/',integrationUrl:'https://aidemo.pmcardio.com/',access:'personal',route:'partner',verifiedOn:'2026-12-03'},
 {id:'visualdx',name:'VisualDx · DermExpert',task:'skin',description:'visualdxHelp',url:'https://www.visualdx.com/solutions/derm-expert/',documentation:'https://www.visualdx.com/faq/what-is-dermexpert/',integrationUrl:'https://www.visualdx.com/solutions/api/',access:'personal',route:'partner',verifiedOn:'2026-12-03'},
];
export function hubService(id:string){return HUB_SERVICES.find(service=>service.id===id);}
export const HF_SETUP_LINKS={join:'https://huggingface.co/join',tokens:'https://huggingface.co/settings/tokens',guide:'https://huggingface.co/docs/hub/security-tokens',models:'https://huggingface.co/models?inference_provider=all'} as const;
export type DeviceFamily='ecg'|'spirometry'|'glucose'|'video'|'archive';
export const DEVICE_FAMILIES:readonly DeviceFamily[]=['ecg','spirometry','glucose','video','archive'];
export interface HubDeviceEnvironment {serial:boolean;usb:boolean;camera:boolean;secure:boolean}
export function hubDeviceEnvironment(value:{isSecureContext:boolean;navigator:{serial?:unknown;usb?:unknown;mediaDevices?:unknown}}):HubDeviceEnvironment {
 return {secure:value.isSecureContext,serial:value.isSecureContext&&Boolean(value.navigator.serial),usb:value.isSecureContext&&Boolean(value.navigator.usb),camera:value.isSecureContext&&Boolean(value.navigator.mediaDevices)};
}
/** A registered device route never implies physical compatibility or an installed driver. */
export function deviceSteps(family:DeviceFamily):readonly string[]{
 return family==='archive'?['identify','clinicAccess','connectionTest','receive','return']:family==='video'?['identify','permissions','videoInput','receive','return']:['identify','exportFile','component','permissions','connectionTest','receive','return'];
}
export function recommendHubServices(query:string):HubServiceId[]{
 if(/pmcardio|пм.?кардио|пмкардио/i.test(query))return ['pmcardio'];
 if(/visual.?dx|визуал.?д[хкс]|dermexpert/i.test(query))return ['visualdx'];
 if(/кож|сыпь|дермат|skin|rash|dermat|皮肤|皮疹/i.test(query))return ['visualdx'];
 if(/(?:анализ|расшифр|интерпрет|оцен|analy|interpret|评估).*(?:экг|ecg|心电)|(?:экг|ecg|心电).*(?:анализ|расшифр|интерпрет|оцен|analy|interpret|评估)/i.test(query)&&!/прибор|аппарат|электрокардиограф|device|machine/i.test(query))return ['pmcardio'];
 if(/heidi|хайди|хейди/i.test(query))return ['heidi'];
 if(/dorascribe|дораскрайб|дора.?скрайб/i.test(query))return ['dorascribe'];
 if(/mdcalc|мдкалк/i.test(query))return ['mdcalc'];
 if(/liverpool|ливерпул/i.test(query))return ['liverpool'];
 if(/aidoc|айдок/i.test(query))return ['aidoc'];
 if(/viz[ .]?ai|виз.?аи/i.test(query))return ['viz'];
 if(/icobrain|икобрейн/i.test(query))return ['icobrain'];
 if(/qure|кьюр|qxr/i.test(query))return ['qure'];
 if(/scribe|скрайб|запис[ьи].*(при[её]м|консультац)|протокол.*при[её]м|расшифров.*при[её]м|transcrib|visit note|dictat|听写|病历记录/i.test(query))return ['heidi','dorascribe'];
 if(/калькулятор|шкал[ауые]|calculator|risk score|评分|计算器/i.test(query))return ['mdcalc'];
 if(/взаимодейств.*(?:лекар|препарат)|drug interaction|药物相互作用/i.test(query))return ['liverpool','dailymed','cpic'];
 if(/биомсп|биомцп|biomcp/i.test(query))return ['biomcp'];
 if(/амбосс|amboss|lisa|лиза/i.test(query))return ['amboss'];
 if(/doximity|доксимити|doxgpt/i.test(query))return ['doximity'];
 if(/openevidence|опенэвиденс/i.test(query))return ['openevidence'];
 if(/hugging|хаг|хуг|нейросет|model|模型/i.test(query))return ['huggingface'];
 if(/ген|variant|genetic|基因/i.test(query))return ['clinvar','cpic'];
 if(/лекар|препарат|drug|medicine|药/i.test(query))return ['dailymed','cpic'];
 if(/объем|объём|volume/i.test(query))return ['totalsegmentator','icobrain'];
 if(/рентген|x.?ray|qxr/i.test(query))return ['qure'];
 if(/мозг|brain|мрт|mri/i.test(query))return ['icobrain','viz'];
 if(/кт|сним|imaging|scan|影像/i.test(query))return ['aidoc','viz','qure'];
 if(/trial|исследован.*участ|клиническ.*исслед|试验/i.test(query))return ['trials'];
 if(/руковод|тактик|guideline|recommend|指南/i.test(query))return ['amboss','bmj','uptodate'];
 return ['pubmed','amboss','openevidence'];
}

/** Pick a supported guide, never infer that a physical device is compatible. */
export function recommendHubDevice(query:string):DeviceFamily|null{
 const external=recommendHubServices(query);
 if(external[0]==='pmcardio'||external[0]==='visualdx')return null;
 if(/спирометр|spirom|肺功能|肺活量/i.test(query))return 'spirometry';
 if(/глюком|глюкоз|glucose|glucom|血糖/i.test(query))return 'glucose';
 if(/pacs|архив.*(?:клиник|сним|исслед)|影像档案/i.test(query))return 'archive';
 if(/видеов|камер|видеовыход|video|camera|摄像|视频/i.test(query))return 'video';
 if(/экг|ecg|ekg|электрокарди|心电/i.test(query))return 'ecg';
 return null;
}
