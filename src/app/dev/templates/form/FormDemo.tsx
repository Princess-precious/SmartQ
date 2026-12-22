'use client';

import { useState } from 'react';
import { FormPage } from '@/components/student/templates';
import { Button } from '@/components/ui/Button';
import { ChoiceList } from '@/components/ui/ChoiceList';
import { Textarea } from '@/components/ui/Field';
import { SegmentedProgress } from '@/components/ui/SegmentedProgress';

/** Development-only preview of template T3 with realistic content. */
export function FormDemo() {
  const [category, setCategory] = useState<'health' | 'mobility'>();
  const [details, setDetails] = useState('');
  return (
    <FormPage
      back={{ href: '/dev/components', label: 'Gallery' }}
      title="Tell us about your needs"
      intro="This helps an administrator decide quickly. Only they will see it."
      meta={
        <SegmentedProgress total={4} done={1} showCurrent label="Application progress" valueText="Step 2 of 4">
          Step <b>2</b> of 4
        </SegmentedProgress>
      }
      actions={
        <>
          <Button size="lg" fullWidth>Continue</Button>
          <Button size="lg" variant="ghost" fullWidth>Save and finish later</Button>
        </>
      }
    >
      <ChoiceList
        legend="What makes the queue hard for you?"
        name="category"
        value={category}
        onChange={setCategory}
        options={[
          { value: 'health', label: 'A health condition', description: 'For example sickle cell, diabetes, pregnancy' },
          { value: 'mobility', label: 'Moving or standing', description: 'For example crutches, a wheelchair, recovery from surgery' },
        ]}
      />
      <Textarea label="Tell us more" maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} hint="A sentence or two is enough." />
    </FormPage>
  );
}
