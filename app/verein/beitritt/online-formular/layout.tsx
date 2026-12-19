import { Metadata } from 'next';
import { JSX, PropsWithChildren } from 'react';

import { SITE_TITLE } from '@/lib/constants';

export const metadata: Metadata = {
  title: `Online-Beitrittserklärung - Verein - ${SITE_TITLE}`,
};

function VereinBeitrittOnlineLayout({ children }: PropsWithChildren): JSX.Element {
  return <>{children}</>;
}

export default VereinBeitrittOnlineLayout;
