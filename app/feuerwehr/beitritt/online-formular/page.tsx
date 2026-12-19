import { JSX } from 'react';

import BeitrittFormContent from '@/features/BeitrittFormContent';

function FeuerwehrBeitrittOnlinePage(): JSX.Element {
  return (
    <article>
      <BeitrittFormContent backHref="/feuerwehr/beitritt/" />
    </article>
  );
}

export default FeuerwehrBeitrittOnlinePage;
