import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { statusFrom } from '../lib/filters';

/** A list's status filter, starting on the one a dashboard number asked for. */
export function useStatusParam<T extends string>(options: readonly { key: T | 'all' }[]) {
  const params = useLocalSearchParams<{ status?: string }>();
  return useState<T | 'all'>(() => statusFrom(params.status, options));
}
