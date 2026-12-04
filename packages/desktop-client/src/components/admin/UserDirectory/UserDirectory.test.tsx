import { initServer } from '@actual-app/core/platform/client/connection';
import type { UserEntity } from '@actual-app/core/types/models';
import { act, fireEvent, render, screen } from '@testing-library/react';

import {
  configureTestAppStore,
  createTestQueryClient,
  TestProviders,
} from '#mocks';

import { UserDirectory } from './UserDirectory';

vi.mock(
  '@actual-app/core/platform/client/connection',
  () => import('#mocks/connection'),
);

// The server returns null for a display name or role that was never set.
type ServerUser = Omit<UserEntity, 'displayName' | 'role'> & {
  displayName: string | null;
  role: string | null;
};

function makeUser(
  user: Pick<ServerUser, 'userName'> & Partial<ServerUser>,
): ServerUser {
  return {
    id: user.userName,
    displayName: '',
    role: 'BASIC',
    enabled: true,
    owner: false,
    ...user,
  };
}

async function renderWithUsers(users: ServerUser[]) {
  // UserEntity types these fields as string, but the server sends null
  initServer({ 'users-get': async () => users as UserEntity[] });
  const store = configureTestAppStore({
    queryClient: createTestQueryClient(),
  });
  render(
    <TestProviders store={store}>
      <UserDirectory isModal={false} />
    </TestProviders>,
  );
  // Flush the users-get request kicked off on mount
  await act(() => Promise.resolve());
  await screen.findByText('alice');
}

function typeFilter(value: string) {
  fireEvent.change(screen.getByPlaceholderText('Filter users...'), {
    target: { value },
  });
}

describe('UserDirectory filter', () => {
  it('filters when a user has no display name', async () => {
    await renderWithUsers([
      makeUser({ userName: 'alice', displayName: 'Alice' }),
      makeUser({ userName: 'bob', displayName: null }),
    ]);

    typeFilter('bob');

    expect(screen.getByText('bob')).toBeInTheDocument();
    expect(screen.queryByText('alice')).not.toBeInTheDocument();
  });

  it('filters when a user has no role', async () => {
    await renderWithUsers([
      makeUser({ userName: 'alice', displayName: 'Alice' }),
      makeUser({ userName: 'carol', displayName: 'Carol', role: null }),
    ]);

    // Neither name of carol matches, so the filter has to check her role
    typeFilter('alice');

    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(screen.queryByText('carol')).not.toBeInTheDocument();
  });
});
