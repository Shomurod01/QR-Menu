import { useCallback } from 'react';
import { useT, type TKey } from '@/i18n';
import { ApiError } from './api';

const KNOWN = [
  'INVALID_CREDENTIALS',
  'INVALID_PIN',
  'PIN_TAKEN',
  'TABLE_NOT_FOUND',
  'TABLE_NOT_OPEN',
  'SESSION_CLOSED',
  'ITEM_UNAVAILABLE',
  'NOT_YOUR_TABLE',
  'INVALID_STATUS_TRANSITION',
  'ACTIVE_ORDERS',
  'UNDERPAID',
  'ORDER_LOCKED',
  'USERNAME_TAKEN',
  'TABLE_NUMBER_TAKEN',
  'TABLE_IN_USE',
  'CATEGORY_NOT_EMPTY',
  'ZONE_NOT_EMPTY',
  'ARRIVAL_TOO_SOON',
  'PREORDER_NOT_FOUND',
  'VALIDATION_ERROR',
  'CANNOT_DEMOTE_SELF',
  'UNSUPPORTED_FILE_TYPE',
  'FILE_TOO_LARGE',
  'RATE_LIMITED',
  'VAULT_LOCKED',
  'VAULT_PIN_IS_LOGIN_PIN',
] as const;

/** Maps API error codes to translated, human-friendly messages. */
export function useErrorMessage() {
  const t = useT();
  return useCallback(
    (e: unknown): string => {
      if (e instanceof ApiError) {
        if ((KNOWN as readonly string[]).includes(e.code)) return t(`errors.${e.code}` as TKey);
        if (e.status === 401) return t('errors.UNAUTHORIZED');
        if (e.status === 403) return t('errors.FORBIDDEN');
      }
      if (e instanceof TypeError) return t('errors.network');
      return t('errors.generic');
    },
    [t],
  );
}
