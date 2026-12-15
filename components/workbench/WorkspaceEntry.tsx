import { WorkspaceShell } from '@/components/workbench/workspace/WorkspaceShell';
/** Integration seam for the independently landed workspace-shell slice. */
export function WorkspaceEntry({ githubUrl }: { readonly githubUrl?: string }) {
  return <WorkspaceShell githubUrl={githubUrl} />;
}
