import {Suspense} from 'react';
import {ProtocolExtensionEditor} from '@/app/components/protocol-extension-editor';
export const dynamic='force-dynamic';
export default function Page(){return <Suspense><ProtocolExtensionEditor modelAvailable={Boolean(process.env.OPENROUTER_API_KEY?.trim())}/></Suspense>;}
