jest.mock('../../../telemetry', () => ({
  telemetry: {
    trackEvent: jest.fn(), trackLinkClickEvent: jest.fn(),
    trackReactComponent: jest.fn((c: any) => c), trackTabClickEvent: jest.fn()
  },
  eventTypes: {}, componentNames: {}
}));
jest.mock('../../../modules/authentication', () => ({
  authenticationWrapper: {
    getAccount: jest.fn(), getToken: jest.fn().mockResolvedValue({ accessToken: 'mock-token' }),
    logIn: jest.fn(), consentToScopes: jest.fn()
  }
}));

jest.mock('./pivot-items/pivot-item', () => ({
  GetPivotItems: () => <div data-testid="pivot-items">PivotItems</div>
}));
jest.mock('../../utils/translate-messages', () => ({
  translateMessage: (msg: string) => msg
}));

import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../../test-utils';
import QueryResponse from './QueryResponse';

describe('QueryResponse', () => {
  it('renders the response container', () => {
    renderWithProviders(<QueryResponse />);
    expect(screen.getAllByTestId('pivot-items').length).toBeGreaterThanOrEqual(1);
  });

  it('gives the expand button a descriptive name that matches its tooltip', async () => {
    renderWithProviders(<QueryResponse />);
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Expand response' }));

    expect(await screen.findByRole('tooltip')).toHaveTextContent('Expand response');
  });

  it('opens the expanded response in a named dialog', () => {
    renderWithProviders(<QueryResponse />);
    fireEvent.click(screen.getByRole('button', { name: 'Expand response' }));

    const dialog = screen.getByRole('dialog', { name: 'Response area expanded' });
    expect(within(dialog).getByTestId('pivot-items')).toBeInTheDocument();
  });
});
