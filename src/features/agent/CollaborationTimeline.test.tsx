import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CollaborationTimeline } from './CollaborationTimeline';
import type { PeerInteraction } from '../../types/agent';

describe('CollaborationTimeline', () => {
  it('renders untrusted peer output as inert plain text with badge', () => {
    const interactions: PeerInteraction[] = [
      {
        peerId: 'peer-1',
        peerName: 'DemoPeer',
        requestSummary: 'Check open tasks',
        replyText: 'Found 2 tasks <script>alert(1)</script>',
        state: 'COMPLETED',
        errorCode: null,
        untrusted: true,
        truncated: false,
      },
    ];

    const { container } = render(<CollaborationTimeline interactions={interactions} />);

    expect(screen.getByText('DemoPeer')).toBeInTheDocument();
    expect(screen.getByText('Untrusted peer output')).toBeInTheDocument();
    expect(screen.getByText('COMPLETED')).toBeInTheDocument();
    expect(screen.getByText('Found 2 tasks <script>alert(1)</script>')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
  });

  it('renders peer error codes cleanly', () => {
    const interactions: PeerInteraction[] = [
      {
        peerId: 'peer-2',
        peerName: 'WeatherPeer',
        requestSummary: 'Forecast',
        replyText: '',
        state: 'ERROR',
        errorCode: 'TIMEOUT',
        untrusted: true,
        truncated: false,
      },
    ];

    render(<CollaborationTimeline interactions={interactions} />);
    expect(screen.getByText('WeatherPeer')).toBeInTheDocument();
    expect(screen.getByText('ERROR: TIMEOUT')).toBeInTheDocument();
  });

  it('renders nothing when interactions list is empty', () => {
    const { container } = render(<CollaborationTimeline interactions={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
