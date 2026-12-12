import {LiveCameraLayout} from './components/live-camera-layout';
import {ModuleNavigation} from './components/module-navigation';
import {CaseSessionControls} from './components/case-session-guard';
import {CaseModuleConfirmation} from './components/case-module-confirmation';
import {GuidedTour} from './components/guided-tour';
import {LocalVault} from './components/local-vault';
import {PrivacyReview} from './components/privacy-review';
import {ApplicationMode} from './components/application-mode';
import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Doctor Opus",
  description: "Concilium — рабочее пространство врача для ведения клинических случаев.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{process.env.NEXT_PUBLIC_CONSILIUM_LC1A==='1'?<LiveCameraLayout phone={children}><LocalVault><PrivacyReview/><ApplicationMode/><CaseSessionControls/><ModuleNavigation/>{children}<CaseModuleConfirmation/><GuidedTour/></LocalVault></LiveCameraLayout>:<LocalVault><PrivacyReview/><ApplicationMode/><CaseSessionControls/><ModuleNavigation/>{children}<CaseModuleConfirmation/><GuidedTour/></LocalVault>}</body>
    </html>
  );
}
