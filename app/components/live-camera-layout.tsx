'use client';
import {usePathname} from 'next/navigation';import type {ReactNode} from 'react';
export function LiveCameraLayout({phone,children}:{phone:ReactNode;children:ReactNode}){return usePathname().startsWith('/live-camera/phone')?<>{phone}</>:<>{children}</>;}
