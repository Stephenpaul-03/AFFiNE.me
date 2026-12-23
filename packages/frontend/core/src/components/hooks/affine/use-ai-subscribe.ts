import { useCallback } from 'react';

export const useAISubscribe = () =>
  useCallback(async () => {
    throw new Error('AFFiNE AI subscriptions are not supported.');
  }, []);
