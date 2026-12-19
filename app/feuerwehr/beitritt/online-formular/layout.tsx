import { Metadata } from 'next';
import { JSX, PropsWithChildren } from 'react';

import { SITE_TITLE } from '@/lib/constants';

export const metadata: Metadata = {
  title: `Online-Beitrittserklärung - Feuerwehr - ${SITE_TITLE}`,
};

function FeuerwehrBeitrittOnlineLayout({ children }: PropsWithChildren): JSX.Element {
  return <>{children}</>;
}

export default FeuerwehrBeitrittOnlineLayout;
