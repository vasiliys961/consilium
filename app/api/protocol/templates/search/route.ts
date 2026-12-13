import {templateSearchPost} from '@/lib/protocol-template-search';
export const dynamic='force-dynamic';
export const maxDuration=120;
/** Metadata-only lookup: never accepts a patient note, institution name, file or arbitrary query. */
export const POST=(request:Request)=>templateSearchPost(request,process.env);
