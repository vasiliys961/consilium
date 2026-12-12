import {notFound} from 'next/navigation';import {LiveCameraPhone} from '../../components/live-camera';
export default function Page(){if(process.env.NEXT_PUBLIC_CONSILIUM_LC1A!=='1')notFound();return <LiveCameraPhone/>;}
