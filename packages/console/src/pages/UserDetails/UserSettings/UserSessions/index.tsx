import type { GetUserSessionsResponse } from '@logto/schemas';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import FormCard from '@/components/FormCard';
import CopyToClipboard from '@/ds-components/CopyToClipboard';
import FormField from '@/ds-components/FormField';
import Table from '@/ds-components/Table';
import { type RequestError } from '@/hooks/use-api';
import useTenantPathname from '@/hooks/use-tenant-pathname';

import styles from './index.module.scss';
import { getRecentSessions, normalizeActiveSessionRows } from './utils';

const maxDisplayCount = 5;

const formatTimestamp = (value?: number) => {
  if (!value) {
    return '-';
  }

  const timestamp = value < 1_000_000_000_000 ? value * 1000 : value;

  return new Date(timestamp).toLocaleString();
};

type Props = {
  readonly userId: string;
};

function UserSessions({ userId }: Props) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console',
  });

  const { data, isLoading, error, mutate } = useSWR<GetUserSessionsResponse, RequestError>(
    `api/users/${userId}/sessions`
  );
  const { navigate } = useTenantPathname();

  const rowData = useMemo(() => {
    const allSessions = data?.sessions ?? [];
    const recentSessions = getRecentSessions(allSessions, maxDisplayCount);
    return normalizeActiveSessionRows(recentSessions);
  }, [data?.sessions]);

  const hasRows = rowData.length > 0;

  return (
    <FormCard title="user_details.sessions.title" description="user_details.sessions.description">
      <FormField title="user_details.sessions.field_name">
        {!isLoading && !error && !hasRows && (
          <div className={styles.description}>{t('user_details.sessions.not_found')}</div>
        )}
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
                render: ({ ip }) => (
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
      </FormField>
    </FormCard>
  );
}

export default UserSessions;
