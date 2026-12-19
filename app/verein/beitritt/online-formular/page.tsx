import { JSX } from 'react';

import BeitrittFormContent from '@/features/BeitrittFormContent';

function VereinBeitrittOnlinePage(): JSX.Element {
  return (
    <article>
      <BeitrittFormContent backHref="/verein/beitritt/" />
    </article>
  );
}

export default VereinBeitrittOnlinePage;
