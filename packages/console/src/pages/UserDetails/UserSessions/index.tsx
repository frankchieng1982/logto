import type { GetUserSessionsResponse } from '@logto/schemas';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useOutletContext } from 'react-router-dom';
import useSWR from 'swr';

import CopyToClipboard from '@/ds-components/CopyToClipboard';
import Table from '@/ds-components/Table';
import type { RequestError } from '@/hooks/use-api';
import useTenantPathname from '@/hooks/use-tenant-pathname';

import { normalizeActiveSessionRows, type UserActiveSessionTableRow } from '../UserSettings/UserSessions/utils';
import type { UserDetailsOutletContext } from '../types';

import styles from './index.module.scss';

const maxDisplayCount = 5;

const formatTimestamp = (value?: number) => {
  if (!value) {
    return '-';
  }

  const timestamp = value < 1_000_000_000_000 ? value * 1000 : value;

  return new Date(timestamp).toLocaleString();
};

function UserSessions() {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console',
  });

  const { user } = useOutletContext<UserDetailsOutletContext>();
  const { id: userId } = user;

  const { data, isLoading, error, mutate } = useSWR<GetUserSessionsResponse, RequestError>(
    `api/users/${userId}/sessions`
  );
  const { navigate } = useTenantPathname();

  const rowData = useMemo(() => {
    const allSessions = data?.sessions ?? [];
    const sortedSessions = [...allSessions].sort(
      (a, b) => (b.payload.loginTs ?? 0) - (a.payload.loginTs ?? 0)
    );
    const recentSessions = sortedSessions.slice(0, maxDisplayCount);
    return normalizeActiveSessionRows(recentSessions);
  }, [data?.sessions]);

  const hasRows = rowData.length > 0;

  return (
    <div className={styles.sessions}>
      {(isLoading || hasRows || error) && (
        <Table
          hasBorder
          isRowHoverEffectDisabled
          rowGroups={[{ key: 'sessions', data: rowData }]}
          rowIndexKey="sessionId"
          isLoading={isLoading}
          errorMessage={error?.body?.message ?? error?.message}
          columns={[
            {
              title: t('user_details.sessions.device_column'),
              dataIndex: 'device',
              colSpan: 6,
              render: ({ device, sessionId }) => (
                <button
                  type="button"
                  className={styles.deviceLink}
                  onClick={() => {
                    navigate(`/users/${userId}/sessions/${sessionId}`);
                  }}
                >
                  {device ?? '-'}
                </button>
              ),
            },
            {
              title: t('user_details.sessions.ip'),
              dataIndex: 'ip',
              colSpan: 5,
              render: ({ ip, sessionId }) => (
                <>
                  {ip ?? '-'}
                  {ip && <CopyToClipboard variant="icon" value={ip} />}
                </>
              ),
            },
            {
              title: t('user_details.sessions.last_active_at'),
              dataIndex: 'lastActiveAt',
              colSpan: 5,
              render: ({ lastActiveAt }) => formatTimestamp(lastActiveAt),
            },
          ]}
          onRetry={async () => mutate(undefined, true)}
        />
      )}
      {!isLoading && !error && !hasRows && (
        <div className={styles.empty}>
          {t('user_details.sessions.not_found')}
        </div>
      )}
    </div>
  );
}

export default UserSessions;
