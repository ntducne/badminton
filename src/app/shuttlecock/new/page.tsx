'use client';

import React from 'react';
import { FormRoute } from '@/components/FormPage';
import { BatchForm } from '@/components/shuttlecock/BatchForm';

const load = async () => null;

export default function BatchFormPage() {
  return (
    <FormRoute load={load} backHref="/shuttlecock">
      {(_, { close }) => <BatchForm onClose={close} />}
    </FormRoute>
  );
}
