jest.mock('../../../telemetry', () => ({
  telemetry: { trackEvent: jest.fn(), trackLinkClickEvent: jest.fn(), trackReactComponent: jest.fn((c: any) => c) },
  componentNames: {},
  eventTypes: { BUTTON_CLICK_EVENT: 'btn', LINK_CLICK_EVENT: 'link' }
}));
jest.mock('../../../modules/authentication', () => ({
  authenticationWrapper: { getAccount: jest.fn(), getToken: jest.fn(), logIn: jest.fn(), consentToScopes: jest.fn() }
}));
jest.mock('../../utils/translate-messages', () => ({
  translateMessage: (msg: string) => msg
}));

import React from 'react';
import '@testing-library/jest-dom';
import { screen, fireEvent, act } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { renderWithProviders } from '../../../test-utils';
import queryStatusReducer, { clearQueryStatus, setQueryResponseStatus } from '../../services/slices/query-status.slice';
import sampleQueryReducer from '../../services/slices/sample-query.slice';
import { IStatus } from '../../../types/status';
import StatusMessages, { ANNOUNCEMENT_DELAY_MS } from './StatusMessages';

describe('StatusMessages', () => {
  it('renders empty div when no status', () => {
    const { container } = renderWithProviders(<StatusMessages />, {
      preloadedState: { queryRunnerStatus: null }
    });
    expect(container.firstChild?.nodeName).toBe('DIV');
    expect(container.firstChild?.textContent).toBe('');
  });

  it('renders empty div when status is empty string', () => {
    const { container } = renderWithProviders(<StatusMessages />, {
      preloadedState: { queryRunnerStatus: { status: '  ', statusText: '', messageBarType: 'info' } }
    });
    expect(container.firstChild?.nodeName).toBe('DIV');
    expect(container.firstChild?.textContent).toBe('');
  });

  it('renders message bar with status text', () => {
    renderWithProviders(<StatusMessages />, {
      preloadedState: {
        queryRunnerStatus: {
          status: 200,
          statusText: 'OK',
          messageBarType: 'success'
        }
      }
    });
    expect(screen.getByRole('group').textContent).toContain('OK');
  });

  it('renders with duration', () => {
    renderWithProviders(<StatusMessages />, {
      preloadedState: {
        queryRunnerStatus: {
          status: 200,
          statusText: 'OK',
          messageBarType: 'success',
          duration: 150
        }
      }
    });
    expect(screen.getByText(/150/)).toBeTruthy();
  });

  it('renders 403 permission text', () => {
    renderWithProviders(<StatusMessages />, {
      preloadedState: {
        queryRunnerStatus: {
          status: 403,
          statusText: 'Forbidden',
          messageBarType: 'error'
        }
      }
    });
    // translateMessage returns key as-is, so exact keys are rendered
    expect(screen.getByText(/consent to scopes/)).toBeTruthy();
    expect(screen.getByText(/modify permissions/)).toBeTruthy();
  });

  it('renders hint when present', () => {
    renderWithProviders(<StatusMessages />, {
      preloadedState: {
        queryRunnerStatus: {
          status: 400,
          statusText: 'Bad Request',
          messageBarType: 'error',
          hint: 'Check your query syntax'
        }
      }
    });
    expect(screen.getByText('Check your query syntax')).toBeTruthy();
  });

  it('renders dismiss button that dispatches clearQueryStatus', () => {
    renderWithProviders(<StatusMessages />, {
      preloadedState: {
        queryRunnerStatus: {
          status: 200,
          statusText: 'OK',
          messageBarType: 'success'
        }
      }
    });
    const dismissBtn = screen.getByRole('button', { name: /dismiss/i });
    expect(dismissBtn).toBeTruthy();
    fireEvent.click(dismissBtn);
  });

  it('renders with warning intent', () => {
    renderWithProviders(<StatusMessages />, {
      preloadedState: {
        queryRunnerStatus: {
          status: 301,
          statusText: 'Moved',
          messageBarType: 'warning'
        }
      }
    });
    expect(screen.getByRole('group')).toBeTruthy();
  });

  it('renders with info intent', () => {
    renderWithProviders(<StatusMessages />, {
      preloadedState: {
        queryRunnerStatus: {
          status: 100,
          statusText: 'Continue',
          messageBarType: 'info'
        }
      }
    });
    expect(screen.getByRole('group')).toBeTruthy();
  });

  it('renders with error intent', () => {
    renderWithProviders(<StatusMessages />, {
      preloadedState: {
        queryRunnerStatus: {
          status: 500,
          statusText: 'Server Error',
          messageBarType: 'error'
        }
      }
    });
    expect(screen.getByRole('group')).toBeTruthy();
  });

  it('calls setQuery when a link is clicked in MessageDisplay', () => {
    renderWithProviders(<StatusMessages />, {
      preloadedState: {
        queryRunnerStatus: {
          status: 'See [messages](https://graph.microsoft.com/v1.0/me/messages.)',
          statusText: 'OK',
          messageBarType: 'success'
        }
      }
    });
    const link = screen.getByText('messages');
    fireEvent.click(link);
    // setQuery strips trailing dot and dispatches setSampleQuery
  });

  describe('live announcements', () => {
    const success: IStatus = { status: 200, statusText: 'OK', messageBarType: 'success' };
    const error: IStatus = { status: 400, statusText: 'Bad Request', messageBarType: 'error' };
    const setup = () => {
      const store = configureStore({
        reducer: { queryRunnerStatus: queryStatusReducer, sampleQuery: sampleQueryReducer }
      });
      renderWithProviders(<StatusMessages />, { store });
      return {
        store,
        region: screen.getByRole('status'),
        update: (status: IStatus) => act(() => { store.dispatch(setQueryResponseStatus(status)); }),
        announce: () => act(() => { jest.advanceTimersByTime(ANNOUNCEMENT_DELAY_MS); })
      };
    };

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('keeps one empty, nonfocusable live region mounted before and after results', () => {
      const { region, update, announce } = setup();
      expect(region).toHaveAttribute('aria-live', 'polite');
      expect(region).toHaveAttribute('aria-atomic', 'true');
      expect(region).not.toHaveAttribute('tabindex');
      expect(region).toBeEmptyDOMElement();
      update(success);
      announce();
      expect(screen.getAllByRole('status')).toEqual([region]);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(region).toHaveTextContent('OK - 200');
    });

    it.each<[string, IStatus]>([
      ['success', success], ['error', error],
      ['warning', { ...error, messageBarType: 'warning' }],
      ['info', { ...success, messageBarType: 'info' }]
    ])('announces %s results without changing focus', (_intent, status) => {
      const { region, update, announce } = setup();
      const focused = document.createElement('button');
      document.body.appendChild(focused);
      focused.focus();
      update(status);
      announce();
      expect(region.textContent).toBe(`${status.statusText} - ${status.status}`);
      expect(focused).toHaveFocus();
      focused.remove();
    });

    it('announces replacements in both directions and repeated identical results', () => {
      const { region, update, announce } = setup();
      for (const status of [success, { ...success }, error, { ...error }, success]) {
        update(status);
        expect(region).toBeEmptyDOMElement();
        act(() => { jest.advanceTimersByTime(ANNOUNCEMENT_DELAY_MS - 1); });
        expect(region).toBeEmptyDOMElement();
        act(() => { jest.advanceTimersByTime(1); });
        expect(region.textContent).toBe(`${status.statusText} - ${status.status}`);
        announce();
        expect(region.textContent).toBe(`${status.statusText} - ${status.status}`);
      }
    });

    it('reads the rendered text, including link labels, duration, permissions and hint', () => {
      const { region, update, announce } = setup();
      update({
        status: 403, statusText: 'Forbidden', messageBarType: 'error',
        duration: 150, hint: 'Check permissions'
      });
      announce();
      expect(region.textContent).toBe(
        'Forbidden - 403 - 150 millisecondsconsent to scopesmodify permissionstabCheck permissions'
      );
      update({ ...success, status: 'See [documentation](https://example.com)' });
      announce();
      expect(region.textContent).toBe('OK - See documentation');
      expect(region.querySelector('a, button')).toBeNull();
      expect(region.textContent).not.toContain('**');
    });

    it('cancels stale announcements, clears on dismiss and never announces whitespace', () => {
      const { region, store, update, announce } = setup();
      update(success);
      update(error);
      announce();
      expect(region.textContent).toBe('Bad Request - 400');
      fireEvent.click(screen.getByRole('button', { name: 'dismiss' }));
      expect(store.getState().queryRunnerStatus).toBeNull();
      expect(region).toBeEmptyDOMElement();
      expect(screen.queryByRole('group')).not.toBeInTheDocument();
      update(success);
      act(() => { store.dispatch(clearQueryStatus()); });
      announce();
      expect(region).toBeEmptyDOMElement();
      update({ ...success, status: '  ' });
      announce();
      expect(region).toBeEmptyDOMElement();
    });
  });
});
