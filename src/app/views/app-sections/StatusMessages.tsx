import { MessageBar, MessageBarBody, MessageBarActions, MessageBarIntent, Button } from '@fluentui/react-components';
import { DismissRegular } from '@fluentui/react-icons';
import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store';
import { IQuery } from '../../../types/query-runner';
import { clearQueryStatus } from '../../services/slices/query-status.slice';
import { setSampleQuery } from '../../services/slices/sample-query.slice';
import { translateMessage } from '../../utils/translate-messages';
import MessageDisplay from '../common/message-display/MessageDisplay';

const intentMap: { [key: string]: MessageBarIntent } = {
  'info': 'info',
  'error': 'error',
  'warning': 'warning',
  'success': 'success'
};

export const ANNOUNCEMENT_DELAY_MS = 1000;

const StatusMessages = () => {
  const dispatch = useAppDispatch();
  const queryRunnerStatus = useAppSelector((state) => state.queryRunnerStatus);
  const sampleQuery = useAppSelector((state) => state.sampleQuery);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState('');
  const hasStatus = !!queryRunnerStatus?.status &&
    !(typeof queryRunnerStatus.status === 'string' && queryRunnerStatus.status.trim() === '');

  useEffect(() => {
    setAnnouncement('');
    if (!hasStatus) {
      return;
    }

    // Read the rendered message so links, translations and additional details match the visible text.
    const message = bodyRef.current?.textContent || '';
    // Insert after clearing, once focus changes (e.g. closing the feedback survey) have been spoken,
    // so screen readers don't drop the message and identical results are announced again.
    const timeout = setTimeout(() => setAnnouncement(message), ANNOUNCEMENT_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [queryRunnerStatus, hasStatus]);

  function setQuery(link: string) {
    const query: IQuery = { ...sampleQuery };
    link = link.replace(/\.$/, '');
    query.sampleUrl = link;
    query.selectedVerb = 'GET';
    dispatch(setSampleQuery(query));
  }

  const { messageBarType, statusText, status, duration, hint } = queryRunnerStatus || {};
  return (
    <>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}
      >
        {announcement}
      </div>
      {hasStatus && (
        <MessageBar intent={messageBarType ? intentMap[messageBarType] : undefined} politeness='polite'>
          <MessageBarBody ref={bodyRef}>
            <MessageDisplay message={`**${statusText} - **${status}`} onSetQuery={setQuery} />
            {duration && <> - {duration} {translateMessage('milliseconds')}</>}
            {status === 403 && <>
              {translateMessage('consent to scopes')}
              <span style={{ fontWeight: 600 }}>
                {translateMessage('modify permissions')}
              </span>
              {translateMessage('tab')}
            </>}
            {hint && <div>{hint}</div>}
          </MessageBarBody>
          <MessageBarActions
            containerAction={
              <Button
                onClick={() => dispatch(clearQueryStatus())}
                aria-label="dismiss"
                appearance="transparent"
                icon={<DismissRegular />}
              />
            }
          />
        </MessageBar>
      )}
    </>
  );
};

export default StatusMessages;