import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { callApi } from './client';
import type { TeamView } from './types';

const refreshEvery = 60_000;
const teamKey = (teamId: string) => ['team', teamId];

// Refreshes every minute while the page is visible, and when it becomes visible again,
// so an open page keeps in step with what others change.
export function useTeam(teamId: string) {
  return useQuery({
    queryKey: teamKey(teamId),
    queryFn: () => callApi<TeamView>('GET', `/api/teams/${teamId}`),
    refetchInterval: refreshEvery,
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (names: string[]) => callApi<TeamView>('POST', '/api/teams', { names }),
    onSuccess: (team) => queryClient.setQueryData(teamKey(team.id), team),
  });
}

// Saving the people of one queue also adds and removes them in the other.
export type PeopleQueue = 'weekly' | 'releases';

export function useChangePeople(teamId: string, queue: PeopleQueue) {
  const path = queue === 'weekly' ? `/api/teams/${teamId}` : `/api/teams/${teamId}/releases`;
  return useTeamChange(teamId, (names: string[]) => callApi<TeamView>('PUT', path, { names }));
}

export function useTakeTurn(teamId: string) {
  return useTeamChange(
    teamId,
    (name: string) => callApi<TeamView>('PUT', `/api/teams/${teamId}/presenter`, { name }),
    { refreshOnError: true },
  );
}

export function useTakeReleaseTurn(teamId: string) {
  return useTeamChange(
    teamId,
    (name: string) => callApi<TeamView>('PUT', `/api/teams/${teamId}/releases/next`, { name }),
    { refreshOnError: true },
  );
}

// Says who released, so a release someone else already recorded is refused rather than counted twice.
export function useRecordRelease(teamId: string) {
  return useTeamChange(
    teamId,
    (name: string) => callApi<TeamView>('POST', `/api/teams/${teamId}/releases`, { name }),
    { refreshOnError: true },
  );
}

// `refreshOnError`: the queue may have changed under us, so a refusal shows what it is now.
function useTeamChange<Input>(
  teamId: string,
  change: (input: Input) => Promise<TeamView>,
  { refreshOnError = false } = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: (team) => queryClient.setQueryData(teamKey(teamId), team),
    onError: () => (refreshOnError ? queryClient.invalidateQueries({ queryKey: teamKey(teamId) }) : undefined),
  });
}
