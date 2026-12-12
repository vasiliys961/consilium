import {Suspense} from 'react';import {notFound} from 'next/navigation';import {LiveCameraDoctor} from '../components/live-camera';
export default function Page(){if(process.env.NEXT_PUBLIC_CONSILIUM_LC1A!=='1')notFound();return <Suspense fallback={null}><LiveCameraDoctor/></Suspense>;}
