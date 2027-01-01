'use client';

import StringTieFooter from '@/components/ui/string-tie-footer';
import { site } from '@/content/site';

export function Footer() {
  return (
    <StringTieFooter
      meta={['Maths With Swapnil', site.location, 'ADRE & Assam Exams']}
      title="Thank"
      titleAccent="You"
      tapes={['Concept-First Maths', 'Score Higher!']}
      email={site.email}
      phone={site.phone}
      links={[
        { label: 'All Courses', href: site.catalogue },
        { label: 'Student Login', href: site.dashboard },
        { label: 'YouTube', href: site.social.youtube },
        { label: 'Instagram', href: site.social.instagram },
        { label: 'Facebook', href: site.social.facebook },
      ]}
      regards="Warm Regards,"
      signatureText="Swapnil Boruah"
      signatureLabel="Signed, Swapnil Boruah"
      fontScript="var(--font-script), 'Snell Roundhand', 'Segoe Script', cursive"
      note={{
        kicker: `${site.location} · ${site.region}`,
        text: 'Concept-led mathematics for ADRE, Assam government exams, aptitude and quantitative mathematics.',
        cta: 'Write to Swapnil',
      }}
      paper="#f7f6f2"
      ink="#0d0d10"
      bodyInk="#eef0f3"
      accent="#ff0000"
      cord="#ff3b30"
      height="min(92svh, 820px)"
    />
  );
}
