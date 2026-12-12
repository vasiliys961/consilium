'use client';
import Link from 'next/link';import {extensionCopy} from '@/packages/protocol-extension/copy';import {useWorkspaceLanguage} from './workspace-language';
export function ProtocolExtensionLink({caseId=''}:{caseId?:string}){const {language}=useWorkspaceLanguage();return <Link href={'/protocol/extended?'+new URLSearchParams({locale:language,...(caseId?{case:caseId,returnCase:caseId}:{})})} style={{display:'inline-block',margin:'10px 0',padding:'9px 14px',border:'1px solid #9cb6a6',borderRadius:7}}>{extensionCopy(language,'title')}</Link>;}
